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

export function uploadMediaBlobToStorage(path, blob, onProgress) {
    return new Promise((resolve, reject) => {
        const fileRef = storageRef(storage, path);
        const metadata = {
            ...(blob?.type ? { contentType: blob.type } : {}),
            cacheControl: "public, max-age=31536000"
        };
        const task = uploadBytesResumable(fileRef, blob, metadata);

        task.on(
            "state_changed",
            (snapshot) => {
                if (typeof onProgress === "function" && snapshot.totalBytes > 0) {
                    const pct = Math.min(100, Math.round((snapshot.bytesTransferred / snapshot.totalBytes) * 100));
                    onProgress(pct, snapshot.bytesTransferred, snapshot.totalBytes);
                }
            },
            (error) => {
                reject(error);
            },
            async () => {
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
