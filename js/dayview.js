// =========================================================
// AIZERCHAT DAYVIEW — REAL 24-HOUR FIRESTORE STORIES
// =========================================================

import {
    db,
    collection,
    doc,
    getDoc,
    setDoc,
    addDoc,
    updateDoc,
    deleteDoc,
    query,
    where,
    onSnapshot,
    serverTimestamp,
    requireAuth,
    OperationType,
    handleFirestoreError,
    registerSnapshotCleanup,
    getChatIdForUsers,
    formatTimeShort,
    getDateLabelFromMs,
    compressImageFile,
    showToast,
    ADMIN_PHOTO
} from "./aizer-core.js";

const DAY_MS = 24 * 60 * 60 * 1000;

const dayAvatar = document.getElementById("dayAvatar");
const dayName = document.getElementById("dayName");
const dayTime = document.getElementById("dayTime");
const dayImage = document.getElementById("dayImage");
const dayText = document.getElementById("dayText");
const progressEl = document.getElementById("progress");
const dayEmptyState = document.getElementById("dayEmptyState");
const dayReplyBar = document.getElementById("dayReplyBar");
const dayReplyInput = document.getElementById("dayReplyInput");
const dayReplySendBtn = document.getElementById("dayReplySendBtn");
const deleteDayBtn = document.getElementById("deleteDayBtn");
const openPostDayBtn = document.getElementById("openPostDayBtn");
const emptyPostDayBtn = document.getElementById("emptyPostDayBtn");

const postDayModal = document.getElementById("postDayModal");
const closePostDayModal = document.getElementById("closePostDayModal");
const statusTextInput = document.getElementById("statusTextInput");
const statusImageInput = document.getElementById("statusImageInput");
const statusImagePreviewWrap = document.getElementById("statusImagePreviewWrap");
const statusImagePreview = document.getElementById("statusImagePreview");
const removeStatusImageBtn = document.getElementById("removeStatusImageBtn");
const submitStatusBtn = document.getElementById("submitStatusBtn");

let currentUser = null;
let statuses = [];
let index = 0;
let progress = 0;
let timer = null;
let selectedImageData = "";
let unsubStatuses = null;
let isPaused = false;

function formatRelativeTime(createdAtMs) {
    const diff = Math.max(0, Date.now() - Number(createdAtMs || Date.now()));
    const mins = Math.floor(diff / 60000);
    if (mins < 1) return "Just now";
    if (mins < 60) return `${mins}m ago`;
    const hours = Math.floor(mins / 60);
    if (hours < 24) return `${hours}h ago`;
    return "Expiring soon";
}

function clearProgress() {
    clearInterval(timer);
    timer = null;
}

function startProgress() {
    clearProgress();
    if (!statuses.length) {
        if (progressEl) progressEl.style.width = "0%";
        return;
    }
    if (isPaused) return;
    timer = setInterval(() => {
        if (isPaused) return;
        progress += 1;
        if (progressEl) progressEl.style.width = `${progress}%`;
        if (progress >= 100) {
            nextStatus();
        }
    }, 55);
}

function renderEmptyState() {
    clearProgress();
    if (progressEl) progressEl.style.width = "0%";
    if (dayAvatar) dayAvatar.src = currentUser?.photo || ADMIN_PHOTO;
    if (dayName) dayName.textContent = "DayView";
    if (dayTime) dayTime.textContent = "24h stories";
    if (dayImage) {
        dayImage.style.display = "none";
        dayImage.removeAttribute("src");
    }
    if (dayText) dayText.textContent = "";
    if (dayEmptyState) dayEmptyState.style.display = "flex";
    if (dayReplyBar) dayReplyBar.style.display = "none";
    if (deleteDayBtn) deleteDayBtn.style.display = "none";
}

function loadStatus() {
    const now = Date.now();
    statuses = statuses.filter((s) => Number(s.expiresAtMs || 0) > now);

    if (!statuses.length) {
        renderEmptyState();
        return;
    }

    if (index >= statuses.length) index = 0;
    if (index < 0) index = 0;

    const status = statuses[index];
    if (dayEmptyState) dayEmptyState.style.display = "none";

    if (dayAvatar) dayAvatar.src = status.userPhoto || ADMIN_PHOTO;
    if (dayName) {
        dayName.textContent = status.uid === currentUser.uid
            ? "You"
            : (status.name || status.username || "Friend");
    }
    if (dayTime) {
        const countLabel = statuses.length > 1 ? ` • ${index + 1}/${statuses.length}` : "";
        dayTime.textContent = formatRelativeTime(status.createdAtMs) + countLabel;
    }

    if (status.image) {
        dayImage.src = status.image;
        dayImage.style.display = "block";
    } else {
        dayImage.style.display = "none";
        dayImage.removeAttribute("src");
    }

    if (dayText) {
        dayText.textContent = status.text || "";
        dayText.style.display = status.text ? "block" : "none";
    }

    const isMine = status.uid === currentUser.uid;
    if (deleteDayBtn) deleteDayBtn.style.display = isMine ? "flex" : "none";
    if (dayReplyBar) dayReplyBar.style.display = isMine ? "none" : "flex";

    progress = 0;
    if (progressEl) progressEl.style.width = "0%";
    startProgress();
}

function nextStatus() {
    if (!statuses.length) return;
    if (index < statuses.length - 1) {
        index++;
        loadStatus();
    } else {
        index = 0;
        loadStatus();
    }
}

function previousStatus() {
    if (!statuses.length) return;
    if (index > 0) {
        index--;
        loadStatus();
    } else {
        progress = 0;
        if (progressEl) progressEl.style.width = "0%";
    }
}

function openPostModal() {
    isPaused = true;
    clearProgress();
    if (postDayModal) postDayModal.style.display = "flex";
    if (statusTextInput) statusTextInput.focus();
}

function closePostModal() {
    if (postDayModal) postDayModal.style.display = "none";
    if (statusTextInput) statusTextInput.value = "";
    selectedImageData = "";
    if (statusImageInput) statusImageInput.value = "";
    if (statusImagePreviewWrap) statusImagePreviewWrap.style.display = "none";
    isPaused = false;
    if (statuses.length) startProgress();
}

if (openPostDayBtn) openPostDayBtn.addEventListener("click", openPostModal);
if (emptyPostDayBtn) emptyPostDayBtn.addEventListener("click", openPostModal);
if (closePostDayModal) closePostDayModal.addEventListener("click", closePostModal);

if (postDayModal) {
    postDayModal.addEventListener("click", (e) => {
        if (e.target === postDayModal) closePostModal();
    });
}

if (statusImageInput) {
    statusImageInput.addEventListener("change", async () => {
        const file = statusImageInput.files && statusImageInput.files[0];
        if (!file) return;
        try {
            selectedImageData = await compressImageFile(file, 900, 0.72);
            statusImagePreview.src = selectedImageData;
            statusImagePreviewWrap.style.display = "block";
        } catch {
            showToast("Could not load photo.");
        }
    });
}

if (removeStatusImageBtn) {
    removeStatusImageBtn.addEventListener("click", () => {
        selectedImageData = "";
        if (statusImageInput) statusImageInput.value = "";
        if (statusImagePreviewWrap) statusImagePreviewWrap.style.display = "none";
    });
}

if (submitStatusBtn) {
    submitStatusBtn.addEventListener("click", async () => {
        if (!currentUser) return;
        const text = (statusTextInput?.value || "").trim();
        if (!text && !selectedImageData) {
            showToast("Add text or a photo to post your DayView.");
            return;
        }
        submitStatusBtn.disabled = true;
        submitStatusBtn.textContent = "Posting...";
        try {
            const now = Date.now();
            await addDoc(collection(db, "statuses"), {
                uid: currentUser.uid,
                name: currentUser.name,
                username: currentUser.username,
                userPhoto: currentUser.photo || ADMIN_PHOTO,
                text,
                image: selectedImageData || "",
                createdAt: serverTimestamp(),
                createdAtMs: now,
                expiresAtMs: now + DAY_MS
            });
            closePostModal();
            index = 0;
            showToast("Posted to DayView for 24 hours!");
        } catch (err) {
            console.error("Status post failed:", err);
            showToast("Could not post status. Check connection.");
        } finally {
            submitStatusBtn.disabled = false;
            submitStatusBtn.textContent = "Post 24h Story";
        }
    });
}

if (deleteDayBtn) {
    deleteDayBtn.addEventListener("click", async () => {
        const status = statuses[index];
        if (!status || status.uid !== currentUser?.uid) return;
        try {
            await deleteDoc(doc(db, "statuses", status.id));
            showToast("Status deleted.");
        } catch (err) {
            console.error("Delete status error:", err);
            showToast("Failed to delete status.");
        }
    });
}

async function sendStatusReply() {
    const status = statuses[index];
    if (!status || !currentUser || status.uid === currentUser.uid) return;
    const text = (dayReplyInput?.value || "").trim();
    if (!text) return;

    dayReplySendBtn.disabled = true;
    try {
        const chatId = getChatIdForUsers(currentUser.uid, status.uid);
        const chatRef = doc(db, "chats", chatId);
        const chatSnap = await getDoc(chatRef);
        const now = Date.now();
        const timeStr = formatTimeShort(now);
        const replyPrefix = status.text ? `Replied to DayView ("${status.text.slice(0, 32)}"): ${text}` : `Replied to your DayView photo: ${text}`;

        if (!chatSnap.exists()) {
            await setDoc(chatRef, {
                id: chatId,
                isAdmin: false,
                pinned: false,
                participants: [currentUser.uid, status.uid],
                participantInfo: {
                    [currentUser.uid]: {
                        uid: currentUser.uid,
                        name: currentUser.name,
                        username: currentUser.username,
                        serialCode: currentUser.serialCode,
                        photo: currentUser.photo || ADMIN_PHOTO
                    },
                    [status.uid]: {
                        uid: status.uid,
                        name: status.name || "Friend",
                        username: status.username || "",
                        photo: status.userPhoto || ADMIN_PHOTO
                    }
                },
                lastMessage: replyPrefix,
                lastMessageTime: timeStr,
                lastMessageSenderId: currentUser.uid,
                lastMessageMode: "data",
                unreadCount: {
                    [currentUser.uid]: 0,
                    [status.uid]: 1
                },
                createdAt: serverTimestamp(),
                createdAtMs: now,
                updatedAt: serverTimestamp(),
                updatedAtMs: now
            });
        } else {
            const chatData = chatSnap.data() || {};
            const unread = Object.assign({}, chatData.unreadCount || {});
            unread[currentUser.uid] = 0;
            unread[status.uid] = Number(unread[status.uid] || 0) + 1;
            await updateDoc(chatRef, {
                lastMessage: replyPrefix,
                lastMessageTime: timeStr,
                lastMessageSenderId: currentUser.uid,
                lastMessageMode: "data",
                unreadCount: unread,
                updatedAt: serverTimestamp(),
                updatedAtMs: now
            });
        }

        await addDoc(collection(db, "chats", chatId, "messages"), {
            senderId: currentUser.uid,
            senderName: currentUser.name,
            type: "text",
            text: replyPrefix,
            mode: "data",
            time: timeStr,
            date: getDateLabelFromMs(now),
            delivered: false,
            read: false,
            createdAt: serverTimestamp(),
            createdAtMs: now
        });

        dayReplyInput.value = "";
        showToast(`Reply sent to ${status.name || status.username}!`);
    } catch (err) {
        console.error("DayView reply error:", err);
        showToast("Could not send reply.");
    } finally {
        dayReplySendBtn.disabled = false;
    }
}

if (dayReplySendBtn) dayReplySendBtn.addEventListener("click", sendStatusReply);
if (dayReplyInput) {
    dayReplyInput.addEventListener("focus", () => {
        isPaused = true;
        clearProgress();
    });
    dayReplyInput.addEventListener("blur", () => {
        isPaused = false;
        if (statuses.length && postDayModal?.style.display === "none") startProgress();
    });
    dayReplyInput.addEventListener("keydown", (e) => {
        if (e.key === "Enter") {
            e.preventDefault();
            sendStatusReply();
        }
    });
}

// TAP NAVIGATION
const dayContentArea = document.getElementById("dayContentArea");
if (dayContentArea) {
    dayContentArea.addEventListener("click", (e) => {
        if (!statuses.length) return;
        if (e.target.closest("button")) return;
        const rect = dayContentArea.getBoundingClientRect();
        if (e.clientX - rect.left < rect.width / 2) {
            previousStatus();
        } else {
            nextStatus();
        }
    });
}

// HOLD TO PAUSE
const dayViewEl = document.querySelector(".dayView");
if (dayViewEl) {
    dayViewEl.addEventListener("touchstart", () => {
        isPaused = true;
        clearProgress();
    }, { passive: true });
    dayViewEl.addEventListener("touchend", () => {
        if (postDayModal?.style.display === "none") {
            isPaused = false;
            if (statuses.length) startProgress();
        }
    });
}

// CLOSE BUTTON
const closeDay = document.getElementById("closeDay");
if (closeDay) {
    closeDay.addEventListener("click", () => {
        if (window.history.length > 1) {
            history.back();
        } else {
            window.location.href = "home.html";
        }
    });
}

function subscribeStatuses() {
    const now = Date.now();
    // Single-field inequality query (no composite index needed); sort in JS
    const q = query(
        collection(db, "statuses"),
        where("expiresAtMs", ">", now)
    );

    if (unsubStatuses) unsubStatuses();
    unsubStatuses = registerSnapshotCleanup(onSnapshot(q, (snapshot) => {
        const currentTime = Date.now();
        const active = [];
        snapshot.forEach((docSnap) => {
            const data = docSnap.data();
            if (Number(data.expiresAtMs || 0) > currentTime) {
                active.push({ id: docSnap.id, ...data });
            } else if (data.uid === currentUser?.uid) {
                deleteDoc(doc(db, "statuses", docSnap.id)).catch(() => {});
            }
        });
        active.sort((a, b) => Number(b.createdAtMs || 0) - Number(a.createdAtMs || 0));

        const prevId = statuses[index]?.id;
        statuses = active;
        if (!statuses.length) {
            index = 0;
            renderEmptyState();
            return;
        }
        const matchedIdx = prevId ? statuses.findIndex((s) => s.id === prevId) : 0;
        index = matchedIdx >= 0 ? matchedIdx : 0;
        loadStatus();
    }, (err) => {
        try {
            handleFirestoreError(err, OperationType.LIST, "statuses");
        } catch {
            // Error details logged cleanly
        }
        renderEmptyState();
    }));
}

async function init() {
    const authData = await requireAuth();
    if (!authData) return;
    currentUser = authData.profile;
    subscribeStatuses();

    // Auto-expire statuses if page stays open past 24h boundary
    setInterval(() => {
        const now = Date.now();
        const before = statuses.length;
        statuses = statuses.filter((s) => Number(s.expiresAtMs || 0) > now);
        if (before !== statuses.length) {
            if (!statuses.length) renderEmptyState();
            else loadStatus();
        }
    }, 30000);
}

init();
