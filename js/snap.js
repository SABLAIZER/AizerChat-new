// =========================================================
// AIZERCHAT SNAP — CAPTURE, POST TO DAYVIEW, OR SEND PHOTO
// =========================================================

import {
    db,
    collection,
    doc,
    getDoc,
    addDoc,
    updateDoc,
    query,
    where,
    onSnapshot,
    serverTimestamp,
    requireAuth,
    OperationType,
    handleFirestoreError,
    registerSnapshotCleanup,
    formatTimeShort,
    getDateLabelFromMs,
    compressImageFile,
    showToast,
    ADMIN_PHOTO
} from "./aizer-core.js";

const DAY_MS = 24 * 60 * 60 * 1000;

const video = document.getElementById("camera");
const captureBtn = document.querySelector(".captureBtn");
const closeBtn = document.getElementById("closeCamera");
const switchBtn = document.getElementById("switchCamera");
const filterButtons = document.querySelectorAll(".filters button");
const cameraFallback = document.getElementById("cameraFallback");
const snapGalleryInput = document.getElementById("snapGalleryInput");

const snapPreviewImg = document.getElementById("snapPreviewImg");
const snapPreviewActions = document.getElementById("snapPreviewActions");
const retakeSnapBtn = document.getElementById("retakeSnapBtn");
const postSnapDayviewBtn = document.getElementById("postSnapDayviewBtn");
const sendSnapFriendBtn = document.getElementById("sendSnapFriendBtn");

const snapFriendModal = document.getElementById("snapFriendModal");
const closeSnapFriendModal = document.getElementById("closeSnapFriendModal");
const snapFriendList = document.getElementById("snapFriendList");
const snapModeNotice = document.getElementById("snapModeNotice");

let currentUser = null;
let realFriends = [];
let stream = null;
let facingMode = "user";
let currentFilter = "none";
let capturedDataUrl = "";

const filterList = [
    "none",
    "brightness(1.3)",
    "grayscale(1)",
    "sepia(1)",
    "saturate(2)"
];

function isTextMode() {
    return localStorage.getItem("aizerChatMode") === "text";
}

async function startCamera() {
    if (stream) {
        stream.getTracks().forEach((track) => track.stop());
    }
    try {
        stream = await navigator.mediaDevices.getUserMedia({
            video: { facingMode },
            audio: false
        });
        if (video) {
            video.srcObject = stream;
            await video.play();
            video.removeAttribute("controls");
            video.controls = false;
        }
        if (cameraFallback) cameraFallback.style.display = "none";
    } catch {
        if (cameraFallback) cameraFallback.style.display = "flex";
    }
}

function showPreview(dataUrl) {
    capturedDataUrl = dataUrl;
    if (snapPreviewImg) {
        snapPreviewImg.src = dataUrl;
        snapPreviewImg.style.display = "block";
    }
    if (snapPreviewActions) snapPreviewActions.style.display = "flex";
    if (captureBtn) captureBtn.style.display = "none";
}

function clearPreview() {
    capturedDataUrl = "";
    if (snapPreviewImg) {
        snapPreviewImg.style.display = "none";
        snapPreviewImg.removeAttribute("src");
    }
    if (snapPreviewActions) snapPreviewActions.style.display = "none";
    if (captureBtn) captureBtn.style.display = "block";
}

if (switchBtn) {
    switchBtn.addEventListener("click", () => {
        facingMode = facingMode === "user" ? "environment" : "user";
        startCamera();
    });
}

filterButtons.forEach((btn, idx) => {
    btn.addEventListener("click", () => {
        currentFilter = filterList[idx] || "none";
        if (video) video.style.filter = currentFilter;
    });
});

if (captureBtn) {
    captureBtn.addEventListener("click", () => {
        if (!video || !video.videoWidth || !video.videoHeight) {
            showToast("Camera not ready — pick a photo from gallery.");
            return;
        }
        const scale = Math.min(1, 900 / Math.max(video.videoWidth, video.videoHeight));
        const canvas = document.createElement("canvas");
        canvas.width = Math.max(1, Math.round(video.videoWidth * scale));
        canvas.height = Math.max(1, Math.round(video.videoHeight * scale));
        const ctx = canvas.getContext("2d");
        if (!ctx) return;
        ctx.filter = currentFilter;
        ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
        const image = canvas.toDataURL("image/jpeg", 0.78);
        showPreview(image);
    });
}

if (snapGalleryInput) {
    snapGalleryInput.addEventListener("change", async () => {
        const file = snapGalleryInput.files && snapGalleryInput.files[0];
        if (!file) return;
        try {
            const compressed = await compressImageFile(file, 900, 0.75);
            showPreview(compressed);
        } catch {
            showToast("Could not load photo.");
        }
    });
}

if (retakeSnapBtn) {
    retakeSnapBtn.addEventListener("click", clearPreview);
}

if (postSnapDayviewBtn) {
    postSnapDayviewBtn.addEventListener("click", async () => {
        if (!currentUser || !capturedDataUrl) return;
        postSnapDayviewBtn.disabled = true;
        postSnapDayviewBtn.textContent = "Posting...";
        try {
            const now = Date.now();
            await addDoc(collection(db, "statuses"), {
                uid: currentUser.uid,
                name: currentUser.name,
                username: currentUser.username,
                userPhoto: currentUser.photo || ADMIN_PHOTO,
                text: "",
                image: capturedDataUrl,
                createdAt: serverTimestamp(),
                createdAtMs: now,
                expiresAtMs: now + DAY_MS
            });
            showToast("Snap posted to DayView for 24 hours!");
            clearPreview();
        } catch {
            showToast("Failed to post to DayView.");
        } finally {
            postSnapDayviewBtn.disabled = false;
            postSnapDayviewBtn.textContent = "Post DayView";
        }
    });
}

if (sendSnapFriendBtn) {
    sendSnapFriendBtn.addEventListener("click", () => {
        if (isTextMode()) {
            if (snapModeNotice) {
                snapModeNotice.textContent = "SMS Mode only supports text messages. Sending a photo will deliver as a Data Mode message.";
                snapModeNotice.style.display = "block";
            }
        } else if (snapModeNotice) {
            snapModeNotice.style.display = "none";
        }
        renderFriendPicker();
        if (snapFriendModal) snapFriendModal.style.display = "flex";
    });
}

function renderFriendPicker() {
    if (!snapFriendList) return;
    snapFriendList.innerHTML = "";
    if (!realFriends.length) {
        snapFriendList.innerHTML = `
            <div style="text-align:center; padding:16px; color:var(--sub); font-size:13px;">
                <p style="margin-bottom:10px;">Add a friend first to send snaps.</p>
                <button type="button" id="snapGoAddFriend" style="border:none;border-radius:12px;padding:9px 14px;background:#2563EB;color:#fff;font-weight:600;cursor:pointer;">+ Add Friend</button>
            </div>
        `;
        const btn = document.getElementById("snapGoAddFriend");
        if (btn) btn.addEventListener("click", () => { window.location.href = "addfriend.html"; });
        return;
    }

    realFriends.forEach((friend) => {
        const row = document.createElement("div");
        row.className = "snapFriendRow";

        const img = document.createElement("img");
        img.src = friend.photo || ADMIN_PHOTO;
        img.alt = "";

        const meta = document.createElement("div");
        const title = document.createElement("div");
        title.style.color = "var(--text)";
        title.style.fontSize = "14px";
        title.style.fontWeight = "600";
        title.textContent = friend.name;
        const sub = document.createElement("div");
        sub.style.color = "var(--sub)";
        sub.style.fontSize = "12px";
        sub.textContent = friend.username || friend.serialCode || "";
        meta.appendChild(title);
        meta.appendChild(sub);

        const sendBtn = document.createElement("button");
        sendBtn.type = "button";
        sendBtn.textContent = "Send";
        sendBtn.addEventListener("click", async () => {
            if (!capturedDataUrl || !currentUser) return;
            sendBtn.disabled = true;
            sendBtn.textContent = "Sending...";
            try {
                const now = Date.now();
                const timeStr = formatTimeShort(now);
                const chatRef = doc(db, "chats", friend.chatId);
                const chatSnap = await getDoc(chatRef);
                const unread = Object.assign({}, (chatSnap.exists() ? chatSnap.data().unreadCount : {}) || {});
                unread[currentUser.uid] = 0;
                unread[friend.uid] = Number(unread[friend.uid] || 0) + 1;

                await addDoc(collection(db, "chats", friend.chatId, "messages"), {
                    senderId: currentUser.uid,
                    senderName: currentUser.name,
                    type: "image",
                    image: capturedDataUrl,
                    text: "",
                    mode: "data",
                    time: timeStr,
                    date: getDateLabelFromMs(now),
                    delivered: false,
                    read: false,
                    createdAt: serverTimestamp(),
                    createdAtMs: now
                });

                await updateDoc(chatRef, {
                    lastMessage: "📷 Photo",
                    lastMessageTime: timeStr,
                    lastMessageSenderId: currentUser.uid,
                    lastMessageMode: "data",
                    unreadCount: unread,
                    updatedAt: serverTimestamp(),
                    updatedAtMs: now
                });

                if (snapFriendModal) snapFriendModal.style.display = "none";
                clearPreview();
                showToast(`Snap sent to ${friend.name}!`);
            } catch {
                showToast("Could not send snap.");
                sendBtn.disabled = false;
                sendBtn.textContent = "Send";
            }
        });

        row.appendChild(img);
        row.appendChild(meta);
        row.appendChild(sendBtn);
        snapFriendList.appendChild(row);
    });
}

if (closeSnapFriendModal && snapFriendModal) {
    closeSnapFriendModal.addEventListener("click", () => {
        snapFriendModal.style.display = "none";
    });
}

if (closeBtn) {
    closeBtn.addEventListener("click", () => {
        if (stream) {
            stream.getTracks().forEach((track) => track.stop());
        }
        if (window.history.length > 1) {
            history.back();
        } else {
            window.location.href = "home.html";
        }
    });
}

async function init() {
    startCamera();
    const authData = await requireAuth();
    if (!authData) return;
    currentUser = authData.profile;

    const chatsQuery = query(
        collection(db, "chats"),
        where("participants", "array-contains", currentUser.uid)
    );
    registerSnapshotCleanup(onSnapshot(chatsQuery, (snap) => {
        const friends = [];
        snap.forEach((docSnap) => {
            const data = docSnap.data();
            if (data.isAdmin || data.group) return;
            const partnerUid = (data.participants || []).find((id) => id !== currentUser.uid);
            if (!partnerUid || partnerUid === "admin") return;
            const info = (data.participantInfo && data.participantInfo[partnerUid]) || {};
            friends.push({
                chatId: docSnap.id,
                uid: partnerUid,
                name: info.name || "Friend",
                username: info.username || "",
                serialCode: info.serialCode || "",
                photo: info.photo || ADMIN_PHOTO
            });
        });
        realFriends = friends;
    }, (err) => {
        try {
            handleFirestoreError(err, OperationType.LIST, "chats");
        } catch {
            // Error details logged cleanly
        }
    }));
}

init();
