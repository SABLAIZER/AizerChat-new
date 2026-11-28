// =========================================================
// AIZERCHAT — SHARED FIREBASE CORE
// Auth + Unique Username + Serial Code + Admin Chat + SMS Quota
// =========================================================

import {
    app,
    auth,
    db,
    storage,
    storageRef,
    uploadBytesResumable,
    getDownloadURL,
    uploadMediaBlobToStorage,
    isStorageBucketReady,
    registerSnapshotCleanup
} from "./firebase.js";
import {
    GoogleAuthProvider,
    OAuthProvider,
    createUserWithEmailAndPassword,
    signInWithEmailAndPassword,
    sendPasswordResetEmail,
    updateProfile,
    signInWithPopup,
    signInWithRedirect,
    getRedirectResult,
    onAuthStateChanged,
    signOut
} from "https://www.gstatic.com/firebasejs/12.16.0/firebase-auth.js";
import {
    collection,
    doc,
    getDoc,
    getDocs,
    setDoc,
    addDoc,
    updateDoc,
    deleteDoc,
    query,
    where,
    orderBy,
    limit,
    onSnapshot,
    runTransaction,
    serverTimestamp,
    increment,
    enableNetwork
} from "https://www.gstatic.com/firebasejs/12.16.0/firebase-firestore.js";

export {
    app,
    auth,
    db,
    storage,
    storageRef,
    uploadBytesResumable,
    getDownloadURL,
    uploadMediaBlobToStorage,
    isStorageBucketReady,
    registerSnapshotCleanup,
    GoogleAuthProvider,
    OAuthProvider,
    createUserWithEmailAndPassword,
    signInWithEmailAndPassword,
    sendPasswordResetEmail,
    updateProfile,
    signInWithPopup,
    signInWithRedirect,
    getRedirectResult,
    onAuthStateChanged,
    signOut,
    collection,
    doc,
    getDoc,
    getDocs,
    setDoc,
    addDoc,
    updateDoc,
    deleteDoc,
    query,
    where,
    orderBy,
    limit,
    onSnapshot,
    runTransaction,
    serverTimestamp,
    increment
};

export const ADMIN_CHAT_NAME = "AizerChat";
export const ADMIN_USERNAME = "@aizerchat";
export const ADMIN_SERIAL = "AIZER-0001";
export const ADMIN_PHOTO = "images/profile.jpg";
export const FREE_SMS_PER_DAY = 10;
export const BUNDLE_SMS_COUNT = 30; // 1 cedi = 30 SMS

export const OperationType = {
    CREATE: "create",
    UPDATE: "update",
    DELETE: "delete",
    LIST: "list",
    GET: "get",
    WRITE: "write"
};

export function handleFirestoreError(error, operationType, path) {
    const errInfo = {
        error: error instanceof Error ? error.message : String(error),
        authInfo: {
            userId: auth.currentUser?.uid || null,
            email: auth.currentUser?.email || null,
            emailVerified: auth.currentUser?.emailVerified ?? null,
            isAnonymous: auth.currentUser?.isAnonymous ?? null,
            tenantId: auth.currentUser?.tenantId || null,
            providerInfo: (auth.currentUser?.providerData || []).map((provider) => ({
                providerId: provider.providerId || null,
                email: provider.email || null
            }))
        },
        operationType,
        path
    };
    console.error("Firestore Error: ", JSON.stringify(errInfo));
    throw new Error(JSON.stringify(errInfo));
}

export function getTodayKey() {
    const now = new Date();
    const y = now.getFullYear();
    const m = String(now.getMonth() + 1).padStart(2, "0");
    const d = String(now.getDate()).padStart(2, "0");
    return `${y}-${m}-${d}`;
}

export function formatTimeShort(ms = Date.now()) {
    const d = new Date(ms);
    return `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
}

export function getDateLabelFromMs(ms = Date.now()) {
    const d = new Date(ms);
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, "0");
    const day = String(d.getDate()).padStart(2, "0");
    return `${y}-${m}-${day}`;
}

export function escapeHTML(text) {
    const div = document.createElement("div");
    div.textContent = text == null ? "" : String(text);
    return div.innerHTML;
}

export function showToast(message, duration = 2800) {
    let toast = document.getElementById("aizerToast");
    if (!toast) {
        toast = document.createElement("div");
        toast.id = "aizerToast";
        toast.style.cssText = [
            "position:fixed",
            "bottom:92px",
            "left:50%",
            "transform:translateX(-50%)",
            "max-width:90vw",
            "background:rgba(17,27,33,0.95)",
            "color:#fff",
            "padding:11px 18px",
            "border-radius:22px",
            "border:1px solid rgba(255,255,255,0.14)",
            "box-shadow:0 10px 28px rgba(0,0,0,0.35)",
            "font-size:13px",
            "font-weight:500",
            "text-align:center",
            "z-index:100000",
            "pointer-events:none",
            "opacity:0",
            "transition:opacity .2s ease"
        ].join(";");
        document.body.appendChild(toast);
    }
    toast.textContent = message;
    toast.style.opacity = "1";
    clearTimeout(toast._hideTimer);
    toast._hideTimer = setTimeout(() => {
        toast.style.opacity = "0";
    }, duration);
}

export function normalizeUsername(raw) {
    if (!raw) return "";
    let cleaned = String(raw).trim().toLowerCase().replace(/\s+/g, "");
    if (!cleaned.startsWith("@")) {
        cleaned = "@" + cleaned;
    }
    return cleaned;
}

export function validateUsernameFormat(username) {
    const normalized = normalizeUsername(username);
    const body = normalized.slice(1);
    if (body.length < 3 || body.length > 20) {
        return { valid: false, error: "Username must be 3 to 20 characters." };
    }
    if (!/^[a-z0-9_]+$/.test(body)) {
        return { valid: false, error: "Use only letters, numbers, and underscores." };
    }
    if (body === "aizerchat" || body === "admin") {
        return { valid: false, error: "That username is reserved." };
    }
    return { valid: true, username: normalized, body };
}

export function getChatIdForUsers(uidA, uidB) {
    return [String(uidA), String(uidB)].sort().join("_");
}

export function getAdminChatId(uid) {
    return `admin_${uid}`;
}

export function saveUserToLocalCache(profile) {
    if (!profile) return;
    localStorage.setItem("aizerLoggedIn", "true");
    localStorage.setItem("aizerUid", profile.uid || "");
    localStorage.setItem("aizerUserName", profile.name || "");
    localStorage.setItem("profileName", profile.name || "");
    localStorage.setItem("aizerUserEmail", profile.email || "");
    localStorage.setItem("aizerUsername", profile.username || "");
    localStorage.setItem("aizerSerialCode", profile.serialCode || "");
    localStorage.setItem("aizerPhoto", profile.photo || ADMIN_PHOTO);
}

export function clearUserLocalCache() {
    [
        "aizerLoggedIn",
        "aizerUid",
        "aizerUserName",
        "profileName",
        "aizerUserEmail",
        "aizerUsername",
        "aizerSerialCode",
        "aizerPhoto",
        "currentChat",
        "currentChatId",
        "currentChatPartnerUid"
    ].forEach((k) => localStorage.removeItem(k));
}

export function getCachedUser() {
    return {
        uid: localStorage.getItem("aizerUid") || "",
        name: localStorage.getItem("aizerUserName") || "",
        email: localStorage.getItem("aizerUserEmail") || "",
        username: localStorage.getItem("aizerUsername") || "",
        serialCode: localStorage.getItem("aizerSerialCode") || "",
        photo: localStorage.getItem("aizerPhoto") || ADMIN_PHOTO
    };
}

function isTransientOfflineError(error) {
    const code = error?.code || "";
    const msg = String(error?.message || error || "").toLowerCase();
    return code === "unavailable" || msg.includes("offline") || msg.includes("unavailable");
}

export async function getUserProfile(uid) {
    if (!uid) return null;
    const path = `users/${uid}`;
    const userRef = doc(db, "users", uid);
    for (let attempt = 0; attempt < 3; attempt++) {
        try {
            const snap = await getDoc(userRef);
            return snap.exists() ? snap.data() : null;
        } catch (error) {
            if (attempt < 2 && isTransientOfflineError(error)) {
                await enableNetwork(db).catch(() => {});
                await new Promise((r) => setTimeout(r, 700 * (attempt + 1)));
                continue;
            }
            if (isTransientOfflineError(error)) {
                throw error;
            }
            handleFirestoreError(error, OperationType.GET, path);
        }
    }
    return null;
}

export async function isUsernameAvailable(rawUsername) {
    const check = validateUsernameFormat(rawUsername);
    if (!check.valid) return { available: false, reason: check.error };

    const usernameDoc = await getDoc(doc(db, "usernames", check.body));
    if (usernameDoc.exists()) {
        return { available: false, reason: "Username already taken, choose another" };
    }
    return { available: true, username: check.username, body: check.body };
}

async function pickUniqueSerialCode() {
    for (let attempt = 0; attempt < 20; attempt++) {
        const num = Math.floor(1000 + Math.random() * 9000);
        const code = `AIZER-${num}`;
        const existingCode = await getDoc(doc(db, "serialCodes", code));
        if (!existingCode.exists()) return code;
    }
    const fallbackNum = Math.floor(10000 + Math.random() * 90000);
    return `AIZER-${fallbackNum}`;
}

export async function resolveEmailFromIdentifier(rawIdentifier) {
    const trimmed = String(rawIdentifier || "").trim();
    if (!trimmed) return "";

    // Email format check (contains @ and domain dot after @)
    const atIdx = trimmed.indexOf("@");
    if (atIdx > 0 && trimmed.slice(atIdx + 1).includes(".")) {
        return trimmed.toLowerCase();
    }

    const normalized = normalizeUsername(trimmed);
    const body = normalized.slice(1);
    if (!body || !/^[a-z0-9_]+$/.test(body)) {
        return "";
    }
    const snap = await getDoc(doc(db, "usernames", body));
    if (!snap.exists()) return "";
    return (snap.data().email || "").toLowerCase();
}

export async function createUserWithUsername(firebaseUser, rawUsername, options = {}) {
    const check = validateUsernameFormat(rawUsername);
    if (!check.valid) {
        throw new Error(check.error);
    }

    const serialCode = await pickUniqueSerialCode();
    const today = getTodayKey();
    const resolvedEmail = (options.email || firebaseUser.email || "").toLowerCase();
    const displayName = options.name || firebaseUser.displayName || check.body;
    const photoUrl = firebaseUser.photoURL || `https://ui-avatars.com/api/?name=${encodeURIComponent(displayName)}&background=2563EB&color=fff`;

    const userProfile = {
        uid: firebaseUser.uid,
        name: displayName,
        email: resolvedEmail,
        username: check.username,
        usernameLower: check.username,
        serialCode,
        photo: photoUrl,
        createdAt: serverTimestamp(),
        createdAtMs: Date.now(),
        smsFreeDate: today,
        smsFreeUsedToday: 0,
        smsPaidBalance: 0
    };

    const usernameLookupDoc = {
        uid: firebaseUser.uid,
        name: displayName,
        email: resolvedEmail,
        username: check.username,
        serialCode,
        photo: photoUrl,
        createdAt: serverTimestamp()
    };

    const serialLookupDoc = {
        uid: firebaseUser.uid,
        name: displayName,
        username: check.username,
        serialCode,
        photo: photoUrl,
        createdAt: serverTimestamp()
    };

    await runTransaction(db, async (tx) => {
        const usernameRef = doc(db, "usernames", check.body);
        const serialRef = doc(db, "serialCodes", serialCode);
        const userRef = doc(db, "users", firebaseUser.uid);

        const usernameSnap = await tx.get(usernameRef);
        if (usernameSnap.exists() && usernameSnap.data().uid !== firebaseUser.uid) {
            throw new Error("Username already taken, choose another");
        }

        const serialSnap = await tx.get(serialRef);
        if (serialSnap.exists() && serialSnap.data().uid !== firebaseUser.uid) {
            throw new Error("Serial code collision, please try again.");
        }

        tx.set(usernameRef, usernameLookupDoc);
        tx.set(serialRef, serialLookupDoc);
        tx.set(userRef, userProfile, { merge: true });
    });

    await ensureAdminChat(userProfile);
    saveUserToLocalCache(userProfile);
    return userProfile;
}

export async function ensureAdminChat(userProfile) {
    if (!userProfile || !userProfile.uid) return null;
    const adminChatId = getAdminChatId(userProfile.uid);
    const chatPath = `chats/${adminChatId}`;
    const chatRef = doc(db, "chats", adminChatId);

    let chatSnap;
    try {
        chatSnap = await getDoc(chatRef);
    } catch (error) {
        handleFirestoreError(error, OperationType.GET, chatPath);
    }

    if (!chatSnap.exists()) {
        const now = Date.now();
        const welcome1 = `Welcome to AizerChat, ${userProfile.name || "Friend"}! Your unique handle is ${userProfile.username} and your Serial Code is ${userProfile.serialCode}. Share either with friends so they can add you.`;
        const welcome2 = `🔵 Data Mode vs 🟢 SMS Mode:\n• Data Mode (Blue): Full multimedia — text, photos, voice notes, files, View Once & reactions.\n• SMS Mode (Green): Text-only 1-on-1 messaging (no photos, voice, or groups). Includes 10 Free SMS/day, then 1 cedi = 30 SMS.`;
        const welcome3 = `Need help? Reply right here anytime to reach the AizerChat Admin team (${ADMIN_USERNAME} • ${ADMIN_SERIAL}).`;

        try {
            await setDoc(chatRef, {
                id: adminChatId,
                isAdmin: true,
                pinned: true,
                participants: [userProfile.uid],
                participantInfo: {
                    admin: {
                        uid: "admin",
                        name: ADMIN_CHAT_NAME,
                        username: ADMIN_USERNAME,
                        serialCode: ADMIN_SERIAL,
                        photo: ADMIN_PHOTO,
                        status: "Official Admin • Always here"
                    }
                },
                lastMessage: welcome3,
                lastMessageTime: formatTimeShort(now),
                lastMessageSenderId: "admin",
                lastMessageMode: "data",
                unreadCount: { [userProfile.uid]: 3 },
                favorite: true,
                group: false,
                createdAt: serverTimestamp(),
                createdAtMs: now,
                updatedAt: serverTimestamp(),
                updatedAtMs: now
            });
        } catch (error) {
            handleFirestoreError(error, OperationType.CREATE, chatPath);
        }

        const msgsCol = collection(db, "chats", adminChatId, "messages");
        const dateLabel = getDateLabelFromMs(now);
        const seedMessages = [
            { text: welcome1, offset: 0 },
            { text: welcome2, offset: 1 },
            { text: welcome3, offset: 2 }
        ];
        for (const item of seedMessages) {
            const ts = now + item.offset;
            try {
                await addDoc(msgsCol, {
                    senderId: "admin",
                    senderName: ADMIN_CHAT_NAME,
                    type: "text",
                    text: item.text,
                    mode: "data",
                    time: formatTimeShort(ts),
                    date: dateLabel,
                    delivered: true,
                    read: false,
                    createdAt: serverTimestamp(),
                    createdAtMs: ts
                });
            } catch (error) {
                handleFirestoreError(error, OperationType.CREATE, `${chatPath}/messages`);
            }
        }
    }
    return adminChatId;
}

export function requireAuth() {
    return new Promise((resolve) => {
        const unsub = onAuthStateChanged(auth, async (firebaseUser) => {
            unsub();
            if (!firebaseUser) {
                clearUserLocalCache();
                window.location.href = "login.html";
                resolve(null);
                return;
            }
            try {
                let profile = await getUserProfile(firebaseUser.uid);
                if (!profile || !profile.username || !profile.serialCode) {
                    window.location.href = "login.html?setup=username";
                    resolve(null);
                    return;
                }
                saveUserToLocalCache(profile);
                try {
                    await ensureAdminChat(profile);
                } catch (adminErr) {
                    console.warn("Admin chat sync deferred:", adminErr?.message || adminErr);
                }
                resolve({ firebaseUser, profile });
            } catch (err) {
                const cached = getCachedUser();
                if (cached.uid === firebaseUser.uid && cached.username) {
                    console.warn("Using cached user profile while reconnecting:", err?.message || err);
                    resolve({ firebaseUser, profile: cached });
                } else {
                    console.error("Auth profile check failed:", err);
                    window.location.href = "login.html";
                    resolve(null);
                }
            }
        });
    });
}

export async function getSmsQuota(uid) {
    const profile = await getUserProfile(uid);
    const today = getTodayKey();
    if (!profile) {
        return { freeRemaining: FREE_SMS_PER_DAY, paidBalance: 0, freeUsedToday: 0 };
    }
    const sameDay = profile.smsFreeDate === today;
    const used = sameDay ? Number(profile.smsFreeUsedToday || 0) : 0;
    const freeRemaining = Math.max(0, FREE_SMS_PER_DAY - used);
    const paidBalance = Number(profile.smsPaidBalance || 0);
    return { freeRemaining, paidBalance, freeUsedToday: used };
}

export async function consumeSmsCredit(uid) {
    const userRef = doc(db, "users", uid);
    const today = getTodayKey();

    return runTransaction(db, async (tx) => {
        const snap = await tx.get(userRef);
        const data = snap.exists() ? snap.data() : {};
        const sameDay = data.smsFreeDate === today;
        const usedToday = sameDay ? Number(data.smsFreeUsedToday || 0) : 0;
        const paidBalance = Number(data.smsPaidBalance || 0);

        if (usedToday < FREE_SMS_PER_DAY) {
            const nextUsed = usedToday + 1;
            tx.set(
                userRef,
                { smsFreeDate: today, smsFreeUsedToday: nextUsed },
                { merge: true }
            );
            return {
                ok: true,
                source: "free",
                freeRemaining: FREE_SMS_PER_DAY - nextUsed,
                paidBalance
            };
        }

        if (paidBalance > 0) {
            const nextPaid = paidBalance - 1;
            tx.set(
                userRef,
                { smsFreeDate: today, smsFreeUsedToday: usedToday, smsPaidBalance: nextPaid },
                { merge: true }
            );
            return {
                ok: true,
                source: "paid",
                freeRemaining: 0,
                paidBalance: nextPaid
            };
        }

        return { ok: false, freeRemaining: 0, paidBalance: 0 };
    });
}

export async function buySmsBundle(uid) {
    const userRef = doc(db, "users", uid);
    await updateDoc(userRef, {
        smsPaidBalance: increment(BUNDLE_SMS_COUNT)
    });
    return getSmsQuota(uid);
}

async function decodeImageSource(file) {
    if (typeof createImageBitmap === "function") {
        try {
            return await createImageBitmap(file);
        } catch {
            // Fall through to FileReader + Image
        }
    }
    return new Promise((resolve, reject) => {
        const objectUrl = URL.createObjectURL(file);
        const img = new Image();
        img.onload = () => {
            URL.revokeObjectURL(objectUrl);
            resolve(img);
        };
        img.onerror = () => {
            URL.revokeObjectURL(objectUrl);
            reject(new Error("Invalid image"));
        };
        img.src = objectUrl;
    });
}

export async function compressImageToBlob(file, maxSize = 1440, quality = 0.8) {
    const source = await decodeImageSource(file);
    try {
        const srcW = source.width || 1;
        const srcH = source.height || 1;
        const scale = Math.min(1, maxSize / Math.max(srcW, srcH));
        const canvas = document.createElement("canvas");
        canvas.width = Math.max(1, Math.round(srcW * scale));
        canvas.height = Math.max(1, Math.round(srcH * scale));
        const ctx = canvas.getContext("2d");
        if (!ctx) {
            throw new Error("Canvas unavailable");
        }
        ctx.drawImage(source, 0, 0, canvas.width, canvas.height);

        const blob = await new Promise((resolve) => {
            canvas.toBlob((b) => resolve(b), "image/jpeg", quality);
        });
        if (blob) return blob;

        // Fallback if canvas.toBlob returns null
        const dataUrl = canvas.toDataURL("image/jpeg", quality);
        const res = await fetch(dataUrl);
        return await res.blob();
    } finally {
        if (typeof source?.close === "function") {
            source.close();
        }
    }
}

export async function compressImageFile(file, maxSize = 900, quality = 0.72) {
    const source = await decodeImageSource(file);
    try {
        const srcW = source.width || 1;
        const srcH = source.height || 1;
        const scale = Math.min(1, maxSize / Math.max(srcW, srcH));
        const canvas = document.createElement("canvas");
        canvas.width = Math.max(1, Math.round(srcW * scale));
        canvas.height = Math.max(1, Math.round(srcH * scale));
        const ctx = canvas.getContext("2d");
        if (!ctx) {
            throw new Error("Canvas unavailable");
        }
        ctx.drawImage(source, 0, 0, canvas.width, canvas.height);
        return canvas.toDataURL("image/jpeg", quality);
    } finally {
        if (typeof source?.close === "function") {
            source.close();
        }
    }
}
