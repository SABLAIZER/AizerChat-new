// =========================================
// AIZERCHAT — FIREBASE SDK INITIALIZATION
// =========================================

import { initializeApp } from
    "https://www.gstatic.com/firebasejs/12.16.0/firebase-app.js";

import { getAuth } from
    "https://www.gstatic.com/firebasejs/12.16.0/firebase-auth.js";

import {
    initializeFirestore,
    doc,
    getDocFromServer,
    enableNetwork,
    setLogLevel
} from
    "https://www.gstatic.com/firebasejs/12.16.0/firebase-firestore.js";

import {
    getStorage,
    ref as storageRef,
    uploadBytesResumable,
    getDownloadURL
} from
    "https://www.gstatic.com/firebasejs/12.16.0/firebase-storage.js";

// Prevent noisy 1-time transient WebChannel probe console errors on slow 3G/page navigation;
// structured errors still surface via handleFirestoreError() and testConnection().
setLogLevel("silent");

// Load provisioned configuration from firebase-applet-config.json
const configUrl = new URL("../firebase-applet-config.json", import.meta.url);
const response = await fetch(configUrl);
if (!response.ok) {
    throw new Error("Could not load firebase-applet-config.json");
}
const firebaseConfig = await response.json();

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);

// Auto-detect WebChannel/long-polling transport cleanly across Wi-Fi, 3G, Safari, and iframes
const firestoreSettings = {
    experimentalAutoDetectLongPolling: true
};
const db = firebaseConfig.firestoreDatabaseId
    ? initializeFirestore(app, firestoreSettings, firebaseConfig.firestoreDatabaseId)
    : initializeFirestore(app, firestoreSettings);

const storage = getStorage(app);
storage.maxUploadRetryTime = 8000;
storage.maxOperationRetryTime = 8000;

const activeUnsubs = new Set();

export function registerSnapshotCleanup(unsub) {
    if (typeof unsub !== "function") return unsub;
    activeUnsubs.add(unsub);
    return () => {
        activeUnsubs.delete(unsub);
        unsub();
    };
}

function cleanupAllSnapshots() {
    activeUnsubs.forEach((unsub) => {
        try {
            unsub();
        } catch {
            // Ignore cleanup errors during unload
        }
    });
    activeUnsubs.clear();
}

if (typeof window !== "undefined") {
    window.addEventListener("pagehide", cleanupAllSnapshots);
    window.addEventListener("online", () => {
        enableNetwork(db).catch(() => {});
    });
    window.addEventListener("pageshow", (event) => {
        if (event.persisted) {
            enableNetwork(db).catch(() => {});
        }
    });
}

// Validate connection to Firestore after Auth state initializes (only when browser is online)
async function testConnection() {
    if (typeof navigator !== "undefined" && navigator.onLine === false) {
        return;
    }
    try {
        if (typeof auth.authStateReady === "function") {
            await auth.authStateReady();
        }
        await getDocFromServer(doc(db, "test", "connection"));
    } catch (error) {
        const msg = String(error?.message || error || "");
        if (error?.code === "unavailable" || msg.includes("the client is offline")) {
            // Brief retry on cold mobile TLS/WebChannel handshake before warning
            await new Promise((r) => setTimeout(r, 1200));
            try {
                await getDocFromServer(doc(db, "test", "connection"));
            } catch (retryError) {
                const retryMsg = String(retryError?.message || retryError || "");
                if (retryMsg.includes("the client is offline") && navigator.onLine !== false) {
                    console.warn("Please check your Firebase configuration:", retryMsg);
                }
            }
        }
    }
}
testConnection();

const STORAGE_PROBE_CACHE_KEY = "aizer_storage_bucket_probe_v1";
const STORAGE_PROBE_TTL_MS = 120000;
let bucketProbePromise = null;

export async function isStorageBucketReady() {
    if (!firebaseConfig?.storageBucket) return false;
    try {
        const raw = sessionStorage.getItem(STORAGE_PROBE_CACHE_KEY);
        if (raw) {
            const parsed = JSON.parse(raw);
            if (parsed && typeof parsed.ok === "boolean" && Date.now() - Number(parsed.ts || 0) < STORAGE_PROBE_TTL_MS) {
                return parsed.ok;
            }
        }
    } catch {
        // Ignore sessionStorage read errors
    }

    if (!bucketProbePromise) {
        bucketProbePromise = (async () => {
            const controller = typeof AbortController !== "undefined" ? new AbortController() : null;
            const timer = setTimeout(() => controller?.abort(), 2500);
            try {
                const probeUrl = `https://firebasestorage.googleapis.com/v0/b/${encodeURIComponent(firebaseConfig.storageBucket)}/o?maxResults=1`;
                const res = await fetch(probeUrl, {
                    method: "GET",
                    ...(controller ? { signal: controller.signal } : {})
                });
                const ok = res.status !== 404;
                try {
                    sessionStorage.setItem(STORAGE_PROBE_CACHE_KEY, JSON.stringify({ ok, ts: Date.now() }));
                } catch {
                    // Ignore sessionStorage write errors
                }
                return ok;
            } catch {
                // Unknown network state: let uploadMediaBlobToStorage try with stall timeout
                return true;
            } finally {
                clearTimeout(timer);
                bucketProbePromise = null;
            }
        })();
    }
    return bucketProbePromise;
}

export function uploadMediaBlobToStorage(path, blob, onProgress) {
    return new Promise((resolve, reject) => {
        const fileRef = storageRef(storage, path);
        const metadata = {
            ...(blob?.type ? { contentType: blob.type } : {}),
            cacheControl: "public, max-age=31536000"
        };
        const task = uploadBytesResumable(fileRef, blob, metadata);
        let settled = false;
        let lastBytes = -1;
        let stallTimer = 0;

        const clearStallTimer = () => {
            if (stallTimer) {
                clearTimeout(stallTimer);
                stallTimer = 0;
            }
        };

        const armStallTimer = (ms) => {
            clearStallTimer();
            stallTimer = setTimeout(() => {
                if (settled) return;
                settled = true;
                try {
                    task.cancel();
                } catch {
                    // Ignore cancel error
                }
                const err = new Error("Storage upload stalled before transferring bytes");
                err.code = "storage/retry-limit-exceeded";
                reject(err);
            }, ms);
        };

        armStallTimer(6000);

        task.on(
            "state_changed",
            (snapshot) => {
                if (settled) return;
                if (snapshot.bytesTransferred > lastBytes) {
                    lastBytes = snapshot.bytesTransferred;
                    armStallTimer(snapshot.bytesTransferred > 0 ? 18000 : 6000);
                }
                if (typeof onProgress === "function" && snapshot.totalBytes > 0) {
                    const pct = Math.min(100, Math.round((snapshot.bytesTransferred / snapshot.totalBytes) * 100));
                    onProgress(pct, snapshot.bytesTransferred, snapshot.totalBytes);
                }
            },
            (error) => {
                if (settled) return;
                settled = true;
                clearStallTimer();
                reject(error);
            },
            async () => {
                if (settled) return;
                settled = true;
                clearStallTimer();
                try {
                    const url = await getDownloadURL(task.snapshot.ref);
                    resolve({
                        url,
                        bytesTransferred: task.snapshot.totalBytes,
                        totalBytes: task.snapshot.totalBytes
                    });
                } catch (err) {
                    reject(err);
                }
            }
        );
    });
}

export {
    app,
    auth,
    db,
    storage,
    storageRef,
    uploadBytesResumable,
    getDownloadURL,
    firebaseConfig
};
