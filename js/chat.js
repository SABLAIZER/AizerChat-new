// =========================================================
// AIZERCHAT — REAL-TIME FIRESTORE CHAT SYSTEM
// 2-Phone Instant Sync + Ticks (Sent/Delivered/Read)
// Data Mode (Blue) + SMS Mode (Green: 10 free/day, 1₵ = 30 SMS)
// Text + Photo + Voice + File + View Once + Reply + React + Forward
// =========================================================

import {
    getNextVoiceSpeed,
    formatSpeedLabel,
    getStoredVoiceSpeed,
    setStoredVoiceSpeed,
    formatVoiceTime,
    getOfflineQueueKey,
    loadOfflineQueue,
    upsertOfflineQueueItem,
    removeOfflineQueueItem
} from "./aizer-chat-shared.js";

import {
    db,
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
    onSnapshot,
    serverTimestamp,
    increment,
    requireAuth,
    OperationType,
    handleFirestoreError,
    registerSnapshotCleanup,
    uploadMediaBlobToStorage,
    isStorageBucketReady,
    getAdminChatId,
    formatTimeShort,
    getDateLabelFromMs,
    escapeHTML,
    showToast,
    getSmsQuota,
    consumeSmsCredit,
    buySmsBundle,
    compressImageToBlob,
    ADMIN_CHAT_NAME,
    ADMIN_USERNAME,
    ADMIN_PHOTO
} from "./aizer-core.js";

// =========================================================
// ELEMENTS
// =========================================================
const messagesEl = document.getElementById("messages");
const newMessagesFab = document.getElementById("newMessagesFab");
const newMessagesFabCount = document.getElementById("newMessagesFabCount");
const messageInput = document.getElementById("messageInput");
const sendBtn = document.getElementById("sendBtn");
const backBtn = document.getElementById("backBtn");
const contactNameBox = document.getElementById("contactName");
const contactStatus = document.getElementById("contactStatus");
const contactAvatar = document.getElementById("contactAvatar");
const contactProfileBtn = document.getElementById("contactProfileBtn");

const attachBtn = document.getElementById("attachBtn");
const attachMenu = document.getElementById("attachMenu");
const galleryBtn = document.getElementById("galleryBtn");
const galleryInput = document.getElementById("galleryInput");
const fileBtn = document.getElementById("fileBtn");
const fileInput = document.getElementById("fileInput");
const cameraBtn = document.getElementById("cameraBtn");
const cameraInput = document.getElementById("cameraInput");

const chatSearchBtn = document.getElementById("chatSearchBtn");
const chatSearchBar = document.getElementById("chatSearchBar");
const chatSearchInput = document.getElementById("chatSearchInput");
const chatSearchCount = document.getElementById("chatSearchCount");
const chatSearchPrev = document.getElementById("chatSearchPrev");
const chatSearchNext = document.getElementById("chatSearchNext");
const closeChatSearch = document.getElementById("closeChatSearch");

const contactProfile = document.getElementById("contactProfile");
const closeContactProfile = document.getElementById("closeContactProfile");
const profileAvatar = document.getElementById("profileAvatar");
const profileName = document.getElementById("profileName");
const profileHandle = document.getElementById("profileHandle");
const profileStatus = document.getElementById("profileStatus");
const profileMediaBtn = document.getElementById("profileMediaBtn");
const profileNotificationsBtn = document.getElementById("profileNotificationsBtn");
const profileWallpaperBtn = document.getElementById("profileWallpaperBtn");
const profileFilesBtn = document.getElementById("profileFilesBtn");

const profileMediaScreen = document.getElementById("profileMediaScreen");
const closeProfileMedia = document.getElementById("closeProfileMedia");
const profileMediaContent = document.getElementById("profileMediaContent");

const attachmentPreview = document.getElementById("attachmentPreview");
const attachmentPreviewContent = document.getElementById("attachmentPreviewContent");
const attachmentFileName = document.getElementById("attachmentFileName");
const attachmentFileSize = document.getElementById("attachmentFileSize");
const attachmentCaption = document.getElementById("attachmentCaption");
const viewOnceOptionRow = document.getElementById("viewOnceOptionRow");
const viewOnceCheck = document.getElementById("viewOnceCheck");
const sendAttachment = document.getElementById("sendAttachment");
const cancelAttachment = document.getElementById("cancelAttachment");
const closeAttachmentPreview = document.getElementById("closeAttachmentPreview");

const callBtn = document.getElementById("callBtn");
const callScreen = document.getElementById("callScreen");
const closeCallScreen = document.getElementById("closeCallScreen");
const callAvatar = document.getElementById("callAvatar");
const callName = document.getElementById("callName");
const callStatus = document.getElementById("callStatus");
const callTimer = document.getElementById("callTimer");
const muteCallBtn = document.getElementById("muteCallBtn");
const speakerCallBtn = document.getElementById("speakerCallBtn");
const endCallBtn = document.getElementById("endCallBtn");

const smsQuotaText = document.getElementById("smsQuotaText");
const smsTopupOpenBtn = document.getElementById("smsTopupOpenBtn");
const smsTopupModal = document.getElementById("smsTopupModal");
const smsModalDesc = document.getElementById("smsModalDesc");
const smsModalCancel = document.getElementById("smsModalCancel");
const smsModalBuy = document.getElementById("smsModalBuy");

const mediaUploadProgressBar = document.getElementById("mediaUploadProgressBar");
const mediaUploadProgressText = document.getElementById("mediaUploadProgressText");
const mediaUploadProgressPct = document.getElementById("mediaUploadProgressPct");
const mediaUploadProgressFill = document.getElementById("mediaUploadProgressFill");
const mediaUploadResumeBtn = document.getElementById("mediaUploadResumeBtn");
const mediaUploadDismissBtn = document.getElementById("mediaUploadDismissBtn");
const storageSetupGuide = document.getElementById("storageSetupGuide");
const storageSetupDismissBtn = document.getElementById("storageSetupDismissBtn");
const uploadLimitsHint = document.getElementById("uploadLimitsHint");

const networkStatusBanner = document.getElementById("networkStatusBanner");
const networkStatusIcon = document.getElementById("networkStatusIcon");
const networkStatusText = document.getElementById("networkStatusText");

const typingIndicatorEl = document.getElementById("typingIndicator");
const typingTextEl = document.getElementById("typingText");

const messageBarEl = document.getElementById("messageBar");
const voiceRecordingBarEl = document.getElementById("voiceRecordingBar");
const voiceRecTimerEl = document.getElementById("voiceRecTimer");
const voiceRecWaveformEl = document.getElementById("voiceRecWaveform");
const voiceDiscardBtn = document.getElementById("voiceDiscardBtn");
const voicePauseResumeBtn = document.getElementById("voicePauseResumeBtn");
const voiceSendBtn = document.getElementById("voiceSendBtn");
const voiceRecPreviewRowEl = document.getElementById("voiceRecPreviewRow");
const voiceRecPreviewBtn = document.getElementById("voiceRecPreviewBtn");
const voiceRecPreviewTrackEl = document.getElementById("voiceRecPreviewTrack");
const voiceRecPreviewFillEl = document.getElementById("voiceRecPreviewFill");
const voiceRecPreviewDotEl = document.getElementById("voiceRecPreviewDot");
const voiceRecPreviewTimeEl = document.getElementById("voiceRecPreviewTime");

const messageInfoModal = document.getElementById("messageInfoModal");
const closeMessageInfoModal = document.getElementById("closeMessageInfoModal");
const messageInfoPreview = document.getElementById("messageInfoPreview");
const messageInfoRows = document.getElementById("messageInfoRows");
const messageInfoReactions = document.getElementById("messageInfoReactions");
const messageInfoActions = document.getElementById("messageInfoActions");

const MAX_SINGLE_VIDEO_BYTES = 200 * 1024 * 1024;
const MAX_VIDEO_BATCH_TOTAL_BYTES = 200 * 1024 * 1024;
const MAX_IMAGE_BYTES = 20 * 1024 * 1024;
const MAX_GENERIC_FILE_BYTES = 20 * 1024 * 1024;
const TARGET_COMPRESSED_VIDEO_BYTES = 50 * 1024 * 1024;
const MAX_VIDEO_BYTES_PER_MINUTE = 15 * 1024 * 1024;

// =========================================================
// STATE
// =========================================================
let currentUser = null;
let chatId = "";
let chatMeta = null;
let partnerInfo = {
    uid: "",
    name: ADMIN_CHAT_NAME,
    username: ADMIN_USERNAME,
    photo: ADMIN_PHOTO,
    status: "Online"
};
let chatHistory = [];
let replyingTo = null;
let forwardingMessage = null;
let selectedMessages = new Set();

let voiceRecorder = null;
let voiceAudioChunks = [];
let voiceRecording = false;
let voiceRecPaused = false;
let voiceRecDiscardRequested = false;
let voiceRecordingStart = 0;
let voiceRecAccumMs = 0;
let voiceRecordingTimer = null;
let voiceRecStream = null;
let voiceRecSourceNode = null;
let voiceRecAnalyser = null;
let voiceRecTimeData = null;
let voiceRecRafId = 0;
let voiceRecLastSampleMs = 0;
let voiceRecBars = [];
const VOICE_REC_BAR_COUNT = 42;
let currentVoiceAudio = null;
let voicePlaybackRate = getStoredVoiceSpeed();
let voiceRecPreviewAudio = null;
let voiceRecPreviewUrl = "";
let voiceRecPreviewRaf = 0;

let searchMatches = [];
let searchPosition = 0;
let pendingAttachment = null;

let callTimerInterval = null;
let callSeconds = 0;
let callMuted = false;
let callSpeaker = false;

let messagesUnsub = null;
let chatDocUnsub = null;

let pendingNewMessagesCount = 0;
let hasInitialMessagesLoaded = false;
let knownMessageIds = new Set();
const pendingOptimisticMessages = new Map();
const failedOptimisticMessages = new Map();
const pendingWriteTimers = new Map();
const previousReactionCounts = new Map();
const recentlyAnimatedReactions = new Set();
const reactionAnimTimers = new Map();
let networkState = navigator.onLine ? "online" : "offline";
let networkReconnectFlashTimer = 0;
let storageBucketUnavailable = false;
let storageGuideDismissed = false;
const BASE_DOC_TITLE = "AizerChat Chat";
const resolvedChunkMediaCache = new Map();
let pausedUploadSession = null;
let activeUploadRunning = false;
let sharedCompressionAudioCtx = null;

function unlockCompressionAudioContext() {
    if (typeof window === "undefined") return null;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return null;
    try {
        if (!sharedCompressionAudioCtx || sharedCompressionAudioCtx.state === "closed") {
            sharedCompressionAudioCtx = new AudioCtx();
        }
        if (sharedCompressionAudioCtx.state === "suspended") {
            sharedCompressionAudioCtx.resume().catch(() => {});
        }
        return sharedCompressionAudioCtx;
    } catch {
        return null;
    }
}

// =========================================================
// HELPERS
// =========================================================
function isTextMode() {
    return localStorage.getItem("textMode") === "true";
}

function getMessagePreview(msg) {
    if (!msg) return "";
    if (msg.type === "audio") {
        const dur = msg.duration || "";
        return dur ? `🎤 Voice note (${dur})` : "🎤 Voice note";
    }
    if (msg.type === "image") return msg.text ? `📷 ${msg.text}` : "📷 Photo";
    if (msg.type === "video") return msg.text ? `🎥 ${msg.text}` : "🎥 Video";
    if (msg.type === "mediaGroup") {
        const count = Array.isArray(msg.mediaItems) ? msg.mediaItems.length : 2;
        return msg.text ? `🖼️ ${count} media: ${msg.text}` : `🖼️ ${count} photos/videos`;
    }
    if (msg.type === "viewOnce") return "👁️ View Once";
    if (msg.type === "file") {
        const fName = String(msg.fileName || "").toLowerCase();
        if (/\.(mp4|mov|webm|m4v|avi|mkv)$/.test(fName)) {
            return "🎥 Video";
        }
        return "📄 " + (msg.fileName || "File");
    }
    return msg.text || "";
}

function formatDate(dateString) {
    if (!dateString) return "Today";
    const parts = String(dateString).split("-");
    if (parts.length !== 3) return dateString;
    const date = new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
    const today = new Date();
    const yesterday = new Date();
    yesterday.setDate(yesterday.getDate() - 1);

    const sameDay = (a, b) =>
        a.getFullYear() === b.getFullYear() &&
        a.getMonth() === b.getMonth() &&
        a.getDate() === b.getDate();

    if (sameDay(date, today)) return "Today";
    if (sameDay(date, yesterday)) return "Yesterday";
    return date.toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" });
}

function formatFileSize(bytes) {
    if (!bytes) return "0 B";
    const units = ["B", "KB", "MB", "GB"];
    let size = bytes;
    let index = 0;
    while (size >= 1024 && index < units.length - 1) {
        size /= 1024;
        index++;
    }
    return size.toFixed(index === 0 ? 0 : 1) + " " + units[index];
}

function isSentByMe(msg) {
    return msg && currentUser && msg.senderId === currentUser.uid;
}

function isPoorNetworkConnection() {
    if (!navigator.onLine) return true;
    const conn = navigator.connection || navigator.mozConnection || navigator.webkitConnection;
    if (!conn) return false;
    const type = String(conn.effectiveType || "").toLowerCase();
    return type === "slow-2g" || type === "2g" || (typeof conn.downlink === "number" && conn.downlink > 0 && conn.downlink < 0.35);
}

function updateNetworkStatusBanner(overrideState = "") {
    if (!networkStatusBanner) return;
    if (overrideState === "reconnecting") {
        networkStatusBanner.hidden = false;
        networkStatusBanner.className = "networkStatusBanner is-reconnecting";
        if (networkStatusIcon) networkStatusIcon.textContent = "✓";
        if (networkStatusText) networkStatusText.textContent = "Back online — syncing pending messages";
        return;
    }

    const pendingCount = pendingOptimisticMessages.size;
    const failedCount = failedOptimisticMessages.size;
    const hasSlowPending = Array.from(pendingOptimisticMessages.values()).some((entry) => entry.slowWarning);

    if (!navigator.onLine || networkState === "offline") {
        networkStatusBanner.hidden = false;
        networkStatusBanner.className = "networkStatusBanner is-offline";
        if (networkStatusIcon) networkStatusIcon.textContent = "📡";
        if (networkStatusText) {
            networkStatusText.textContent = pendingCount > 0
                ? `No internet — ${pendingCount} message${pendingCount === 1 ? " hasn't" : "s haven't"} sent yet`
                : "Offline — messages will send once you're back online";
        }
        return;
    }

    if (failedCount > 0) {
        networkStatusBanner.hidden = false;
        networkStatusBanner.className = "networkStatusBanner";
        if (networkStatusIcon) networkStatusIcon.textContent = "⚠";
        if (networkStatusText) {
            networkStatusText.textContent = `${failedCount} message${failedCount === 1 ? "" : "s"} not sent due to poor network — tap Retry`;
        }
        return;
    }

    if (hasSlowPending || networkState === "slow" || isPoorNetworkConnection()) {
        networkStatusBanner.hidden = false;
        networkStatusBanner.className = "networkStatusBanner";
        if (networkStatusIcon) networkStatusIcon.textContent = "⚠";
        if (networkStatusText) {
            networkStatusText.textContent = hasSlowPending
                ? "Poor network — your message has not been sent yet"
                : "Slow connection — sending may take a moment";
        }
        return;
    }

    networkStatusBanner.hidden = true;
    networkStatusBanner.className = "networkStatusBanner";
}

function evaluateNetworkState() {
    if (!navigator.onLine) {
        networkState = "offline";
    } else if (isPoorNetworkConnection()) {
        networkState = "slow";
    } else {
        networkState = "online";
    }
    updateNetworkStatusBanner();
}

window.addEventListener("offline", () => {
    networkState = "offline";
    updateNetworkStatusBanner();
});

window.addEventListener("online", () => {
    networkState = isPoorNetworkConnection() ? "slow" : "online";
    clearTimeout(networkReconnectFlashTimer);
    if (pendingOptimisticMessages.size > 0 || failedOptimisticMessages.size > 0) {
        updateNetworkStatusBanner("reconnecting");
        retryAllFailedMessages();
        networkReconnectFlashTimer = window.setTimeout(() => updateNetworkStatusBanner(), 2800);
    } else {
        updateNetworkStatusBanner();
    }
});

if (navigator.connection?.addEventListener) {
    navigator.connection.addEventListener("change", evaluateNetworkState);
}
evaluateNetworkState();

function updateDocumentUnreadTitle() {
    const count = pendingNewMessagesCount;
    document.title = count > 0 ? `(${count > 99 ? "99+" : count}) ${BASE_DOC_TITLE}` : BASE_DOC_TITLE;
}

function updateStorageSetupGuideVisibility(forceShow = false) {
    if (!storageSetupGuide) return;
    if (storageGuideDismissed && !forceShow) {
        storageSetupGuide.hidden = true;
        return;
    }
    const shouldShow = forceShow || storageBucketUnavailable;
    storageSetupGuide.hidden = !shouldShow;
}

if (storageSetupDismissBtn) {
    storageSetupDismissBtn.addEventListener("click", () => {
        storageGuideDismissed = true;
        if (storageSetupGuide) storageSetupGuide.hidden = true;
    });
}

function createMessageMeta(msg, inline = false) {
    const mine = isSentByMe(msg);
    let ticksHtml = "";
    if (mine) {
        if (msg._failed) {
            ticksHtml = `<button class="messageRetryBtn" type="button" data-retry-id="${escapeHTML(msg.id || "")}" title="Not sent — tap to retry" aria-label="Retry sending message">! Retry</button>`;
        } else if (msg._pending) {
            ticksHtml = `<span class="messageTicks pending" title="Waiting for network — not sent yet" aria-label="Sending pending"><svg width="11" height="11" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="8" cy="8" r="6"/><path d="M8 4.8V8l2.2 1.6"/></svg></span>`;
        } else if (msg.read) {
            ticksHtml = `<span class="messageTicks read" title="Read" aria-label="Read"><svg width="11" height="11" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M1.5 8.5l3 3 6-6"/><path d="M5.8 11.5l1.2 1 7.2-7"/></svg></span>`;
        } else if (msg.delivered) {
            ticksHtml = `<span class="messageTicks" title="Delivered" aria-label="Delivered"><svg width="11" height="11" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M1.5 8.5l3 3 6-6"/><path d="M5.8 11.5l1.2 1 7.2-7"/></svg></span>`;
        } else {
            ticksHtml = `<span class="messageTicks" title="Sent" aria-label="Sent"><svg width="11" height="11" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 8.5l3.2 3.2L13 4.8"/></svg></span>`;
        }
    }
    const tag = inline ? "span" : "div";
    const cls = inline ? "messageMeta messageMetaInline" : "messageMeta";
    return `<${tag} class="${cls}"><span class="messageTime">${escapeHTML(msg.time || "")}</span>${ticksHtml}</${tag}>`;
}

function createReplyInside(msg) {
    if (!msg.replyTo) return "";

    if (msg.replyMediaType === "image" || msg.replyMediaType === "video") {
        const mediaLabel = msg.replyMediaType === "video" ? "🎥 Video" : "🖼️ Photo";
        const senderLabel = msg.replySenderName || "Contact";
        const thumbHtml = msg.replyThumb
            ? `<img src="${escapeHTML(msg.replyThumb)}" class="replyInsideThumb" alt="Replied media" draggable="false">`
            : "";
        return `
            <div class="replyInside replyInsideMedia" data-reply-id="${escapeHTML(msg.replyTo)}">
                <div class="replyInsideMeta">
                    <strong class="replyInsideName">${escapeHTML(senderLabel)}</strong>
                    <span class="replyInsideMediaLabel">${mediaLabel}</span>
                </div>
                ${thumbHtml}
            </div>
        `;
    }

    return `
        <div class="replyInside" data-reply-id="${escapeHTML(msg.replyTo)}">
            <strong class="replyInsideName">${escapeHTML(msg.replySenderName || "↩ Reply")}</strong>
            <span>${escapeHTML(msg.replyText || "")}</span>
        </div>
    `;
}

function createForwardedLabel(msg) {
    if (!msg.forwarded) return "";
    return `<div class="forwardedLabel">↗ Forwarded</div>`;
}

function createEditedLabel(msg) {
    if (!msg.edited) return "";
    return `<span class="editedLabel">edited</span>`;
}

const reactionOptions = ["👍", "❤️", "😂", "😮", "😢", "🙏"];

function getReactionAnimKey(msgId, reaction) {
    return `${msgId || ""}::${reaction}`;
}

function markReactionPopIn(msgId, reaction) {
    if (!msgId || !reaction) return;
    const key = getReactionAnimKey(msgId, reaction);
    recentlyAnimatedReactions.add(key);
    const prevTimer = reactionAnimTimers.get(key);
    if (prevTimer) clearTimeout(prevTimer);
    reactionAnimTimers.set(key, window.setTimeout(() => {
        recentlyAnimatedReactions.delete(key);
        reactionAnimTimers.delete(key);
    }, 450));
}

function createReactionDisplay(msg) {
    if (!msg.reactions || Object.keys(msg.reactions).length === 0) return "";
    return `
        <div class="messageReactions">
            ${Object.keys(msg.reactions)
                .map((reaction) => {
                    const count = Array.isArray(msg.reactions[reaction])
                        ? msg.reactions[reaction].length
                        : Number(msg.reactions[reaction] || 0);
                    if (count <= 0) return "";
                    const isPopping = recentlyAnimatedReactions.has(getReactionAnimKey(msg.id, reaction));
                    return `
                        <button class="reactionBadge${isPopping ? " is-popping" : ""}" data-reaction="${escapeHTML(reaction)}" type="button">
                            ${reaction} <span>${count}</span>
                        </button>
                    `;
                })
                .join("")}
        </div>
    `;
}

// =========================================================
// SMS QUOTA & MODE ENFORCEMENT
// =========================================================
function applySmsQuotaUI(quota) {
    if (!quota || !smsQuotaText) return;
    smsQuotaText.textContent = `🟢 SMS Mode: ${quota.freeRemaining}/10 free today • ${quota.paidBalance} paid SMS`;
    if (smsModalDesc) {
        smsModalDesc.textContent = `Free today: ${quota.freeRemaining}/10 • Paid SMS balance: ${quota.paidBalance}. Top up: 1 cedi = 30 SMS.`;
    }
}

async function refreshSmsQuotaUI() {
    if (!currentUser || !smsQuotaText) return;
    try {
        const quota = await getSmsQuota(currentUser.uid);
        applySmsQuotaUI(quota);
    } catch {
        // Ignore silent quota refresh errors
    }
}

function openSmsTopupModal(reason) {
    if (!smsTopupModal) return;
    if (reason && smsModalDesc) {
        smsModalDesc.textContent = reason;
    } else {
        refreshSmsQuotaUI();
    }
    smsTopupModal.classList.add("show");
}

function closeSmsTopupModal() {
    if (smsTopupModal) smsTopupModal.classList.remove("show");
}

if (smsTopupOpenBtn) {
    smsTopupOpenBtn.addEventListener("click", () => openSmsTopupModal());
}
if (smsModalCancel) {
    smsModalCancel.addEventListener("click", closeSmsTopupModal);
}
if (smsModalBuy) {
    smsModalBuy.addEventListener("click", async () => {
        if (!currentUser) return;
        smsModalBuy.disabled = true;
        smsModalBuy.textContent = "Adding 30 SMS...";
        try {
            const quota = await buySmsBundle(currentUser.uid);
            await refreshSmsQuotaUI();
            showToast(`30 SMS added! Balance: ${quota.paidBalance} paid SMS`);
            closeSmsTopupModal();
        } catch (err) {
            showToast("Could not add SMS bundle: " + (err?.message || "Error"));
        } finally {
            smsModalBuy.disabled = false;
            smsModalBuy.textContent = "Buy 30 SMS (1₵)";
        }
    });
}

function updateModeControls() {
    const txt = isTextMode();
    ["attachBtn", "cameraBtn"].forEach((id) => {
        const el = document.getElementById(id);
        if (el) {
            el.style.opacity = txt ? "0.32" : "1";
            el.style.pointerEvents = txt ? "none" : "auto";
        }
    });
    if (messageInput) {
        messageInput.placeholder = txt
            ? "SMS Mode (text only, 1-on-1)..."
            : "Message...";
    }
    updateSendButton();
}

function blockMediaInSmsMode(e) {
    if (!isTextMode()) return false;
    if (e) {
        e.preventDefault();
        e.stopPropagation();
        e.stopImmediatePropagation();
    }
    if (attachMenu) attachMenu.classList.remove("show");
    showToast("SMS Mode: Text only (1-on-1). Switch to Data Mode for photos, files & voice.");
    return true;
}

// =========================================================
// INLINE PROMPT / CONFIRM MODAL (NO NATIVE ALERT/PROMPT)
// =========================================================
function openPromptModal(title, initialValue, onConfirm) {
    const old = document.getElementById("aizerPromptModal");
    if (old) old.remove();

    const backdrop = document.createElement("div");
    backdrop.id = "aizerPromptModal";
    backdrop.className = "smsModalBackdrop show";
    backdrop.innerHTML = `
        <div class="smsModalCard" style="text-align:left;">
            <h3 style="margin-bottom:10px;">${escapeHTML(title)}</h3>
            <input id="aizerPromptInput" type="text" style="width:100%;height:44px;padding:0 12px;border-radius:12px;border:1px solid var(--line);background:var(--header);color:var(--text);margin-bottom:14px;outline:none;">
            <div class="smsModalActions">
                <button id="aizerPromptCancel" class="smsModalCancel" type="button">Cancel</button>
                <button id="aizerPromptOk" class="smsModalBuy" style="background:var(--primary);" type="button">Save</button>
            </div>
        </div>
    `;
    document.body.appendChild(backdrop);
    const input = document.getElementById("aizerPromptInput");
    input.value = initialValue || "";
    input.focus();

    document.getElementById("aizerPromptCancel").onclick = () => backdrop.remove();
    document.getElementById("aizerPromptOk").onclick = () => {
        const val = input.value;
        backdrop.remove();
        onConfirm(val);
    };
}

// =========================================================
// CONTACT UI SYNC
// =========================================================
function syncPartnerUI() {
    if (contactNameBox) contactNameBox.textContent = partnerInfo.name;
    if (profileName) profileName.textContent = partnerInfo.name;
    if (callName) callName.textContent = partnerInfo.name;

    if (profileHandle) {
        profileHandle.textContent = partnerInfo.username
            ? `${partnerInfo.username}${partnerInfo.serialCode ? " • " + partnerInfo.serialCode : ""}`
            : "";
    }

    const avatarSrc = partnerInfo.photo || ADMIN_PHOTO;
    if (contactAvatar) contactAvatar.src = avatarSrc;
    if (profileAvatar) profileAvatar.src = avatarSrc;
    if (callAvatar) callAvatar.src = avatarSrc;

    const isTyping = Boolean(partnerInfo.isTyping);
    const statusText = isTyping
        ? "typing..."
        : chatMeta?.isAdmin
            ? "Official Admin • Always here"
            : isTextMode()
                ? "SMS Mode (1-on-1)"
                : (partnerInfo.status || "Online");
    if (contactStatus) {
        contactStatus.textContent = statusText;
        contactStatus.classList.toggle("is-typing", isTyping);
    }
    if (profileStatus) profileStatus.textContent = statusText;

    if (typingIndicatorEl) {
        typingIndicatorEl.classList.toggle("show", isTyping);
        if (typingTextEl && isTyping) {
            typingTextEl.textContent = `${partnerInfo.name || "Contact"} is typing...`;
        }
    }
}

function isMessagesNearBottom(threshold = 80) {
    if (!messagesEl) return true;
    const distance = messagesEl.scrollHeight - messagesEl.scrollTop - messagesEl.clientHeight;
    return distance <= threshold;
}

function updateNewMessagesFab() {
    updateDocumentUnreadTitle();
    if (!newMessagesFab) return;
    const shouldShow = pendingNewMessagesCount > 0 && !isMessagesNearBottom();
    if (shouldShow) {
        if (newMessagesFabCount) {
            newMessagesFabCount.textContent = pendingNewMessagesCount > 99 ? "99+" : String(pendingNewMessagesCount);
        }
        newMessagesFab.hidden = false;
        requestAnimationFrame(() => newMessagesFab.classList.add("show"));
    } else {
        newMessagesFab.classList.remove("show");
        newMessagesFab.hidden = true;
    }
}

function scrollMessagesToBottom(smooth = true) {
    if (!messagesEl) return;
    messagesEl.scrollTo({
        top: messagesEl.scrollHeight,
        behavior: smooth ? "smooth" : "auto"
    });
    pendingNewMessagesCount = 0;
    updateNewMessagesFab();
}

if (messagesEl) {
    messagesEl.addEventListener("scroll", () => {
        if (isMessagesNearBottom()) {
            if (pendingNewMessagesCount !== 0) {
                pendingNewMessagesCount = 0;
            }
            updateNewMessagesFab();
        }
    });
}

if (newMessagesFab) {
    newMessagesFab.addEventListener("click", () => {
        scrollMessagesToBottom(true);
    });
}

// =========================================================
// LOAD & RENDER MESSAGES FROM FIRESTORE
// =========================================================
function loadMessages(options = {}) {
    if (!messagesEl) return;
    const { autoScroll = true, preserveScroll = null } = options;

    messagesEl.innerHTML = "";

    if (chatHistory.length === 0) {
        messagesEl.innerHTML = `
            <div class="emptyChat">
                <div class="emptyChatIcon">💬</div>
                <p>No messages yet</p>
            </div>
        `;
        return;
    }

    let lastDate = "";

    chatHistory.forEach((msg, index) => {
        const messageDate = msg.date || getDateLabelFromMs(msg.createdAtMs || Date.now());

        if (messageDate !== lastDate) {
            const sep = document.createElement("div");
            sep.className = "dateSeparator";
            sep.textContent = formatDate(messageDate);
            messagesEl.appendChild(sep);
            lastDate = messageDate;
        }

        const mine = isSentByMe(msg);
        const wrapper = document.createElement("div");
        const msgMode = msg.mode === "text" ? "text" : "data";
        const modeClass = mine
            ? (msgMode === "text" ? "textMessage" : "dataMessage")
            : "";

        wrapper.className = `message ${mine ? "sent" : "received"} ${modeClass}`;
        wrapper.dataset.index = index;
        wrapper.dataset.messageId = msg.id || "";
        wrapper.dataset.mode = msgMode;

        const forwarded = createForwardedLabel(msg);
        const replyInside = createReplyInside(msg);

        if (msg.type === "viewOnce") {
            if (msg.opened) {
                wrapper.classList.add("viewOnceOpenedBubble");
                wrapper.innerHTML = `
                    <div class="viewOnceOpenedPill">
                        <span class="viewOnceOpenedIcon" aria-hidden="true">
                            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round">
                                <path d="M3 12a9 9 0 1 0 3-6.7L3 8"/>
                                <path d="M3 3v5h5"/>
                                <path d="M12 7v5l3 2"/>
                            </svg>
                        </span>
                        <span class="viewOnceOpenedText">Opened</span>
                        ${createMessageMeta(msg, true)}
                    </div>
                `;
            } else {
                wrapper.innerHTML = `
                    ${forwarded}
                    ${replyInside}
                    <button class="viewOnceButton" type="button">👁️ <span>View Once</span></button>
                    ${createReactionDisplay(msg)}
                    ${createMessageMeta(msg)}
                `;
                const btn = wrapper.querySelector(".viewOnceButton");
                if (btn) {
                    btn.addEventListener("click", (e) => {
                        e.stopPropagation();
                        openViewOnce(index);
                    });
                }
            }
            messagesEl.appendChild(wrapper);
            return;
        }

        if (msg.type === "mediaGroup" && Array.isArray(msg.mediaItems) && msg.mediaItems.length > 0) {
            const total = msg.mediaItems.length;
            const visibleItems = msg.mediaItems.slice(0, 4);
            const overflowCount = Math.max(0, total - 4);
            const gridHtml = visibleItems
                .map((item, cellIdx) => {
                    const isOverflow = cellIdx === 3 && overflowCount > 0;
                    const isVideo = item.kind === "video";
                    const thumbSrc = item.thumb || item.url || "";
                    const isChunkedSrc = isChunkedMediaUrl(thumbSrc);
                    const safeThumbSrc = isChunkedSrc ? (resolvedChunkMediaCache.get(thumbSrc) || "") : thumbSrc;
                    const mediaTag = isVideo && !item.thumb && safeThumbSrc
                        ? `<video src="${escapeHTML(safeThumbSrc)}" muted playsinline preload="metadata"></video>`
                        : `<img src="${escapeHTML(safeThumbSrc)}" data-chunk-src="${isChunkedSrc ? escapeHTML(thumbSrc) : ""}" alt="Shared media ${cellIdx + 1}" draggable="false">`;
                    const videoOverlay = isVideo && !isOverflow
                        ? `<span class="mediaVideoPlayBtn" aria-hidden="true"><svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor"><path d="M8 5v14l11-7z"/></svg></span><span class="mediaVideoDuration">${escapeHTML(item.duration || "0:00")}</span>`
                        : "";
                    const overflowOverlay = isOverflow
                        ? `<div class="mediaOverflowOverlay">+${overflowCount}</div>`
                        : "";
                    return `<div class="mediaGridCell${isOverflow ? " is-overflow" : ""}" data-cell-index="${cellIdx}">${mediaTag}${videoOverlay}${overflowOverlay}</div>`;
                })
                .join("");

            const captionHtml = msg.text
                ? `<div class="mediaCaptionText">${escapeHTML(msg.text)}</div>`
                : "";

            wrapper.innerHTML = `
                ${forwarded}
                ${replyInside}
                <div class="mediaGrid count-${Math.min(total, 4)}">${gridHtml}</div>
                ${captionHtml}
                ${createReactionDisplay(msg)}
                ${createMessageMeta(msg)}
            `;
            wrapper.querySelectorAll("img[data-chunk-src]").forEach((imgEl) => {
                const rawSrc = imgEl.getAttribute("data-chunk-src");
                if (rawSrc) {
                    resolveChunkedMediaUrl(rawSrc).then((url) => {
                        if (url) imgEl.src = url;
                    }).catch(() => {});
                }
            });
            wrapper.querySelectorAll(".mediaGridCell").forEach((cell) => {
                cell.addEventListener("click", (e) => {
                    e.stopPropagation();
                    openMediaGroupViewer(index, Number(cell.dataset.cellIndex || 0));
                });
            });
            messagesEl.appendChild(wrapper);
            return;
        }

        if (msg.type === "video") {
            const poster = msg.thumb || "";
            const isChunkedVideo = isChunkedMediaUrl(msg.video);
            const videoContent = poster
                ? `<img src="${escapeHTML(poster)}" alt="Shared video" draggable="false">`
                : isChunkedVideo
                    ? `<div style="width:220px;height:150px;background:#0d1821;border-radius:10px;"></div>`
                    : `<video src="${escapeHTML(msg.video || "")}" muted playsinline preload="metadata"></video>`;
            const captionHtml = msg.text
                ? `<div class="mediaCaptionText">${escapeHTML(msg.text)}</div>`
                : "";
            wrapper.innerHTML = `
                ${forwarded}
                ${replyInside}
                <div class="mediaSingleVideo">
                    ${videoContent}
                    <span class="mediaVideoPlayBtn" aria-hidden="true"><svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor"><path d="M8 5v14l11-7z"/></svg></span>
                    <span class="mediaVideoDuration">${escapeHTML(msg.duration || "0:00")}</span>
                </div>
                ${captionHtml}
                ${createReactionDisplay(msg)}
                ${createMessageMeta(msg)}
            `;
            const vBox = wrapper.querySelector(".mediaSingleVideo");
            if (vBox) {
                vBox.addEventListener("click", (e) => {
                    e.stopPropagation();
                    openMediaGroupViewer(index, 0);
                });
            }
            messagesEl.appendChild(wrapper);
            return;
        }

        if (msg.type === "image") {
            const captionHtml = msg.text
                ? `<div class="mediaCaptionText">${escapeHTML(msg.text)}</div>`
                : "";
            const initialImgSrc = isChunkedMediaUrl(msg.image) ? "" : (msg.image || "");
            wrapper.innerHTML = `
                ${forwarded}
                ${replyInside}
                <div class="chatImageBox">
                    <img src="${escapeHTML(initialImgSrc)}" class="chatImage" alt="Shared image" draggable="false">
                </div>
                ${captionHtml}
                ${createReactionDisplay(msg)}
                ${createMessageMeta(msg)}
            `;
            const image = wrapper.querySelector(".chatImage");
            if (image) {
                if (isChunkedMediaUrl(msg.image)) {
                    resolveChunkedMediaUrl(msg.image).then((url) => {
                        if (url) image.src = url;
                    }).catch(() => {});
                }
                image.addEventListener("click", (e) => {
                    e.stopPropagation();
                    openImagePreview(index);
                });
            }
            messagesEl.appendChild(wrapper);
            return;
        }

        if (msg.type === "file") {
            wrapper.innerHTML = `
                ${forwarded}
                ${replyInside}
                <div class="fileMessage" style="cursor:pointer;">
                    <div class="fileIcon">📄</div>
                    <div>
                        <strong>${escapeHTML(msg.fileName || "File")}</strong>
                        <small>${escapeHTML(msg.fileSize || "")}</small>
                    </div>
                </div>
                ${createReactionDisplay(msg)}
                ${createMessageMeta(msg)}
            `;
            const fileBox = wrapper.querySelector(".fileMessage");
            if (fileBox && msg.fileData) {
                fileBox.addEventListener("click", async (e) => {
                    e.stopPropagation();
                    const href = await resolveChunkedMediaUrl(msg.fileData);
                    const a = document.createElement("a");
                    a.href = href;
                    a.download = msg.fileName || "file";
                    a.click();
                });
            }
            messagesEl.appendChild(wrapper);
            return;
        }

        if (msg.type === "audio") {
            const restingHeights = [8, 16, 11, 22, 17, 10, 20, 24, 13, 18, 12, 21, 15, 9, 17, 11, 19, 12];
            const isPendingAudio = Boolean(msg._pending && !msg._failed);
            const isActiveThis = currentVoiceAudio && currentVoiceAudio.datasetSrc === msg.audio;
            const savedPct = isActiveThis && Number.isFinite(currentVoiceAudio.duration) && currentVoiceAudio.duration > 0
                ? Math.min(100, Math.max(0, (currentVoiceAudio.currentTime / currentVoiceAudio.duration) * 100))
                : 0;
            const isPlayingThis = isActiveThis && !currentVoiceAudio.paused;
            const mine = isSentByMe(msg);
            const senderAvatar = mine
                ? (currentUser?.photo || `https://ui-avatars.com/api/?name=${encodeURIComponent(currentUser?.name || "Me")}&background=0A84FF&color=fff`)
                : (partnerInfo.photo || ADMIN_PHOTO);
            const micBadgeSvg = `<svg width="9" height="9" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 14a3 3 0 0 0 3-3V6a3 3 0 0 0-6 0v5a3 3 0 0 0 3 3zm5-3a1 1 0 1 0-2 0 3 3 0 0 1-6 0 1 1 0 1 0-2 0 5 5 0 0 0 4 4.9V19H9a1 1 0 1 0 0 2h6a1 1 0 1 0 0-2h-2v-3.1A5 5 0 0 0 17 11z"/></svg>`;
            const waveBarsHtml = restingHeights
                .map((h, i) => {
                    const barStart = (i / restingHeights.length) * 100;
                    const barEnd = ((i + 1) / restingHeights.length) * 100;
                    const cls = isPlayingThis && savedPct >= barStart && savedPct < barEnd
                        ? "is-active"
                        : savedPct >= barEnd
                            ? "is-played"
                            : "";
                    return `<span class="${cls}" style="height:${h}px" data-base-height="${h}"></span>`;
                })
                .join("");
            const displayFooterLeft = isPendingAudio
                ? (msg.fileSize || msg.duration || "0:00")
                : (isActiveThis && currentVoiceAudio.currentTime > 0
                    ? `${formatVoiceSeconds(currentVoiceAudio.currentTime)}`
                    : (msg.duration || "0:00"));
            const actionBtnHtml = isPendingAudio
                ? `<button class="voiceCancelBtn" type="button" data-cancel-voice-id="${escapeHTML(msg.id || "")}" aria-label="Cancel voice note upload" title="Cancel sending">✕</button>`
                : `<button class="voicePlayBtn" type="button" aria-label="${isPlayingThis ? "Pause voice note" : "Play voice note"}">${isPlayingThis ? "⏸" : "▶"}</button>`;
            const trackHtml = isPendingAudio
                ? `<div class="voiceWaveWrap voicePendingWrap" title="Not sent yet — waiting for internet connection">
                        <div class="voicePendingTrack">
                            <div class="voicePendingTrackFill" style="width:0%"></div>
                            <span class="voiceScrubDot" style="left:0%"></span>
                        </div>
                   </div>`
                : `<div class="voiceWaveWrap">
                        <div class="voiceWave ${isPlayingThis ? "is-playing" : ""}" role="slider" aria-label="Seek voice note" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${Math.round(savedPct)}" tabindex="0">${waveBarsHtml}</div>
                        <span class="voiceScrubDot" style="left:${savedPct}%"></span>
                   </div>`;
            const speedBtnHtml = isPendingAudio
                ? ""
                : `<button class="voiceSpeedBtn" type="button" aria-label="Playback speed ${escapeHTML(formatSpeedLabel(voicePlaybackRate))}" title="Change playback speed">${escapeHTML(formatSpeedLabel(voicePlaybackRate))}</button>`;
            wrapper.innerHTML = `
                ${forwarded}
                ${replyInside}
                <div class="voiceMessage${isPendingAudio ? " is-pending" : ""}" data-msg-id="${escapeHTML(msg.id || "")}">
                    <div class="voiceAvatarWrap">
                        <img class="voiceAvatarImg" src="${escapeHTML(senderAvatar)}" alt="" draggable="false">
                        <span class="voiceMicBadge" aria-hidden="true">${micBadgeSvg}</span>
                    </div>
                    ${actionBtnHtml}
                    <div class="voiceBodyCol">
                        ${trackHtml}
                        <div class="voiceFooterRow">
                            <span class="voiceFooterLeft">
                                <span class="voiceDuration" data-total-duration="${escapeHTML(msg.duration || "0:00")}">${escapeHTML(displayFooterLeft)}</span>
                                ${speedBtnHtml}
                            </span>
                            ${createMessageMeta(msg, true)}
                        </div>
                    </div>
                </div>
                ${createReactionDisplay(msg)}
            `;
            const cancelBtn = wrapper.querySelector(".voiceCancelBtn");
            if (cancelBtn) {
                cancelBtn.addEventListener("click", (e) => {
                    e.stopPropagation();
                    const idToCancel = cancelBtn.dataset.cancelVoiceId || "";
                    if (!idToCancel) return;
                    const t = pendingWriteTimers.get(idToCancel);
                    if (t) {
                        clearTimeout(t);
                        pendingWriteTimers.delete(idToCancel);
                    }
                    pendingOptimisticMessages.delete(idToCancel);
                    failedOptimisticMessages.delete(idToCancel);
                    removeOfflineQueueItem(getOfflineQueueKey(currentUser?.uid, chatId), idToCancel);
                    chatHistory = chatHistory.filter((m) => m.id !== idToCancel);
                    loadMessages({ autoScroll: false });
                    updateNetworkStatusBanner();
                    showToast("Voice note canceled.");
                });
            }
            const pendingClock = wrapper.querySelector(".messageTicks.pending");
            if (pendingClock) {
                pendingClock.addEventListener("click", (e) => {
                    e.stopPropagation();
                    showToast(!navigator.onLine
                        ? "Not sent yet — no internet connection."
                        : "Waiting for network — voice note has not been sent yet.");
                });
            }
            const voiceButton = wrapper.querySelector(".voicePlayBtn");
            const waveEl = wrapper.querySelector(".voiceWave");
            const durationEl = wrapper.querySelector(".voiceDuration");
            const speedBtn = wrapper.querySelector(".voiceSpeedBtn");
            if (speedBtn) {
                speedBtn.addEventListener("click", (e) => {
                    e.stopPropagation();
                    voicePlaybackRate = setStoredVoiceSpeed(getNextVoiceSpeed(voicePlaybackRate));
                    const label = formatSpeedLabel(voicePlaybackRate);
                    document.querySelectorAll(".voiceSpeedBtn").forEach((b) => {
                        b.textContent = label;
                        b.setAttribute("aria-label", `Playback speed ${label}`);
                    });
                    if (currentVoiceAudio) {
                        currentVoiceAudio.playbackRate = voicePlaybackRate;
                    }
                    showToast(`Voice speed: ${label}`);
                });
            }
            if (voiceButton) {
                voiceButton.addEventListener("click", (e) => {
                    e.stopPropagation();
                    playVoiceMessage(msg.audio, voiceButton, waveEl, durationEl, msg.id || "");
                });
            }
            if (waveEl) {
                let scrubbing = false;
                const computeRatio = (clientX) => {
                    const rect = waveEl.getBoundingClientRect();
                    if (!rect.width) return 0;
                    return Math.min(1, Math.max(0, (clientX - rect.left) / rect.width));
                };
                waveEl.addEventListener("pointerdown", (e) => {
                    e.stopPropagation();
                    scrubbing = true;
                    waveEl.classList.add("is-scrubbing");
                    try { waveEl.setPointerCapture(e.pointerId); } catch {}
                    seekVoiceWave(msg.audio, computeRatio(e.clientX), voiceButton, waveEl, durationEl);
                });
                waveEl.addEventListener("pointermove", (e) => {
                    if (!scrubbing) return;
                    e.stopPropagation();
                    seekVoiceWave(msg.audio, computeRatio(e.clientX), voiceButton, waveEl, durationEl);
                });
                const endScrub = (e) => {
                    if (!scrubbing) return;
                    scrubbing = false;
                    waveEl.classList.remove("is-scrubbing");
                    try { waveEl.releasePointerCapture(e.pointerId); } catch {}
                };
                waveEl.addEventListener("pointerup", endScrub);
                waveEl.addEventListener("pointercancel", endScrub);
            }
            messagesEl.appendChild(wrapper);
            return;
        }

        wrapper.innerHTML = `
            ${forwarded}
            ${replyInside}
            <div class="messageBodyInline"><span class="messageText">${escapeHTML(msg.text || "")}${createEditedLabel(msg)}</span>${createMessageMeta(msg, true)}</div>
            ${createReactionDisplay(msg)}
        `;

        messagesEl.appendChild(wrapper);
    });

    // Attach click handlers on reaction badges
    messagesEl.querySelectorAll(".reactionBadge").forEach((badge) => {
        badge.addEventListener("click", (e) => {
            e.stopPropagation();
            const msgEl = badge.closest(".message");
            if (!msgEl) return;
            toggleReaction(Number(msgEl.dataset.index), badge.dataset.reaction);
        });
    });

    if (autoScroll) {
        messagesEl.scrollTop = messagesEl.scrollHeight;
    } else if (typeof preserveScroll === "number") {
        messagesEl.scrollTop = preserveScroll;
    }
    restoreSelection();
}

function restoreSelection() {
    if (selectedMessages.size === 0) return;
    document.querySelectorAll(".message").forEach((message) => {
        const index = Number(message.dataset.index);
        if (selectedMessages.has(index)) {
            message.classList.add("selectedMessage");
        }
    });

    messagesEl.querySelectorAll(".messageRetryBtn").forEach((btn) => {
        btn.addEventListener("click", (e) => {
            e.stopPropagation();
            const retryId = btn.dataset.retryId || "";
            if (retryId) retryFailedMessage(retryId);
        });
    });
}

// =========================================================
// CORE FIRESTORE MESSAGE DISPATCH
// =========================================================
async function retryFailedMessage(msgId) {
    const failed = failedOptimisticMessages.get(msgId);
    if (!failed) return;
    failedOptimisticMessages.delete(msgId);
    chatHistory = chatHistory.filter((m) => m.id !== msgId);
    try {
        await persistMessageToChat(failed.targetChatId, failed.payload, failed.recipientUid, msgId);
    } catch {
        // Error state already reflected in message bubble & network banner
    }
}

async function retryAllFailedMessages() {
    const ids = Array.from(failedOptimisticMessages.keys());
    for (const id of ids) {
        await retryFailedMessage(id);
    }
}

async function persistMessageToChat(targetChatId, payload, recipientUid, preAllocatedMsgId = "") {
    const now = Date.now();
    const resolvedMode = payload.mode === "text" || payload.mode === "data"
        ? payload.mode
        : (isTextMode() ? "text" : "data");
    const isAdminChat = targetChatId === getAdminChatId(currentUser.uid);
    const msgRef = preAllocatedMsgId
        ? doc(db, "chats", targetChatId, "messages", preAllocatedMsgId)
        : doc(collection(db, "chats", targetChatId, "messages"));
    const docPayload = {
        ...payload,
        mode: resolvedMode,
        senderId: currentUser.uid,
        senderName: currentUser.name,
        time: payload.time || formatTimeShort(now),
        date: payload.date || getDateLabelFromMs(now),
        delivered: isAdminChat,
        ...(isAdminChat ? { deliveredAtMs: now } : {}),
        read: false,
        createdAt: serverTimestamp(),
        createdAtMs: now
    };

    const chatUpdate = {
        lastMessage: getMessagePreview(docPayload),
        lastMessageTime: docPayload.time,
        lastMessageSenderId: currentUser.uid,
        lastMessageMode: resolvedMode,
        lastMessageDelivered: isAdminChat,
        lastMessageRead: false,
        [`typingStatus.${currentUser.uid}`]: 0,
        updatedAt: serverTimestamp(),
        updatedAtMs: now
    };

    if (recipientUid && recipientUid !== "admin" && recipientUid !== currentUser.uid) {
        chatUpdate[`unreadCount.${recipientUid}`] = increment(1);
    }

    const showOptimistic = targetChatId === chatId;
    if (showOptimistic) {
        const localMsg = {
            ...docPayload,
            id: msgRef.id,
            createdAtMs: now,
            _pending: true,
            _failed: false
        };
        pendingOptimisticMessages.set(msgRef.id, { chatId: targetChatId, msg: localMsg, addedAt: now, slowWarning: false });
        knownMessageIds.add(msgRef.id);
        if (!chatHistory.some((m) => m.id === msgRef.id)) {
            chatHistory = [...chatHistory, localMsg];
            loadMessages({ autoScroll: true });
        }
        pendingNewMessagesCount = 0;
        updateNewMessagesFab();

        const existingTimer = pendingWriteTimers.get(msgRef.id);
        if (existingTimer) clearTimeout(existingTimer);
        pendingWriteTimers.set(msgRef.id, window.setTimeout(() => {
            const entry = pendingOptimisticMessages.get(msgRef.id);
            if (entry) {
                entry.slowWarning = true;
                updateNetworkStatusBanner();
            }
        }, !navigator.onLine ? 120 : 3500));
        updateNetworkStatusBanner();
    }

    const queueKey = getOfflineQueueKey(currentUser?.uid, targetChatId);
    const shouldQueuePersist = (() => {
        const type = docPayload.type || "text";
        if (type === "text") return true;
        if (type === "audio" && typeof docPayload.audio === "string" && docPayload.audio.length <= 1200000) return true;
        return false;
    })();
    if (shouldQueuePersist) {
        upsertOfflineQueueItem(queueKey, {
            id: msgRef.id,
            targetChatId,
            recipientUid: recipientUid || "",
            payload: { ...payload, mode: resolvedMode, time: docPayload.time, date: docPayload.date },
            createdAtMs: now
        });
    }

    try {
        await Promise.all([
            setDoc(msgRef, docPayload),
            updateDoc(doc(db, "chats", targetChatId), chatUpdate)
        ]);
        const t = pendingWriteTimers.get(msgRef.id);
        if (t) {
            clearTimeout(t);
            pendingWriteTimers.delete(msgRef.id);
        }
        failedOptimisticMessages.delete(msgRef.id);
        removeOfflineQueueItem(queueKey, msgRef.id);
        updateNetworkStatusBanner();
    } catch (err) {
        const t = pendingWriteTimers.get(msgRef.id);
        if (t) {
            clearTimeout(t);
            pendingWriteTimers.delete(msgRef.id);
        }
        if (showOptimistic) {
            pendingOptimisticMessages.delete(msgRef.id);
            failedOptimisticMessages.set(msgRef.id, { targetChatId, payload, recipientUid });
            chatHistory = chatHistory.map((m) =>
                m.id === msgRef.id ? { ...m, _pending: false, _failed: true } : m
            );
            loadMessages({ autoScroll: false });
            updateNetworkStatusBanner();
            showToast(!navigator.onLine ? "No internet — message saved for resend." : "Poor network — message not sent yet. Tap Retry.");
        }
        throw err;
    }
}

async function maybeSendAdminAutoReply(userText) {
    if (!chatMeta?.isAdmin) return;
    const lower = String(userText || "").toLowerCase();
    let reply = `Thanks for messaging AizerChat Admin! Your handle is ${currentUser.username} and Serial Code is ${currentUser.serialCode}.`;
    if (lower.includes("sms") || lower.includes("text") || lower.includes("cedi")) {
        reply = "🟢 SMS Mode gives you 10 Free SMS every day, then 1 cedi = 30 SMS. It supports 1-on-1 text messages only.";
    } else if (lower.includes("data") || lower.includes("photo") || lower.includes("voice")) {
        reply = "🔵 Data Mode (blue bubbles) unlocks full multimedia: photos, voice notes, files, View Once, and reactions.";
    } else if (lower.includes("friend") || lower.includes("add") || lower.includes("code")) {
        reply = `To add a friend, tap "+ Add Friend" on Chats and enter their @username or Serial Code (like ${currentUser.serialCode}).`;
    }

    // Broadcast Admin typing indicator before reply arrives
    updateDoc(doc(db, "chats", chatId), {
        [`typingStatus.admin`]: Date.now()
    }).catch(() => {});

    setTimeout(async () => {
        const now = Date.now();
        await Promise.all([
            addDoc(collection(db, "chats", chatId, "messages"), {
                senderId: "admin",
                senderName: ADMIN_CHAT_NAME,
                type: "text",
                text: reply,
                mode: "data",
                time: formatTimeShort(now),
                date: getDateLabelFromMs(now),
                delivered: true,
                read: true,
                createdAt: serverTimestamp(),
                createdAtMs: now
            }),
            updateDoc(doc(db, "chats", chatId), {
                lastMessage: reply,
                lastMessageTime: formatTimeShort(now),
                lastMessageSenderId: "admin",
                lastMessageDelivered: true,
                lastMessageRead: true,
                [`typingStatus.admin`]: 0,
                updatedAt: serverTimestamp(),
                updatedAtMs: now
            })
        ]);
    }, 1100);
}

// =========================================================
// SEND TEXT MESSAGE
// =========================================================
async function sendMessage() {
    if (!messageInput || !currentUser || !chatId) return;
    const text = messageInput.value.trim();
    if (!text) return;

    const mode = isTextMode() ? "text" : "data";

    if (mode === "text") {
        if (chatMeta?.group) {
            showToast("SMS Mode supports 1-on-1 chats only. Switch to Data Mode for groups.");
            return;
        }
        try {
            const credit = await consumeSmsCredit(currentUser.uid);
            applySmsQuotaUI(credit);
            if (!credit.ok) {
                openSmsTopupModal("Daily 10 free SMS used! Top up 1 cedi = 30 SMS to keep texting in SMS Mode.");
                return;
            }
        } catch (err) {
            showToast("Could not verify SMS quota: " + (err?.message || "Error"));
            return;
        }
    }

    const payload = {
        type: "text",
        text,
        mode
    };

    if (replyingTo) {
        payload.replyTo = replyingTo.id;
        payload.replyText = replyingTo.preview;
        if (replyingTo.senderName) payload.replySenderName = replyingTo.senderName;
        if (replyingTo.mediaType) payload.replyMediaType = replyingTo.mediaType;
        if (replyingTo.thumb) payload.replyThumb = replyingTo.thumb;
    }

    messageInput.value = "";
    messageInput.style.height = "42px";
    messageInput.style.overflowY = "hidden";
    localStorage.removeItem("draft_" + chatId);
    cancelReply();
    updateSendButton();

    try {
        await persistMessageToChat(chatId, payload, partnerInfo.uid);
        if (chatMeta?.isAdmin) {
            maybeSendAdminAutoReply(text);
        }
    } catch (err) {
        console.error("Send message failed:", err);
        showToast("Failed to send message. Check connection.");
    }
}

// =========================================================
// SEND / VOICE BUTTON & INPUT
// =========================================================
if (sendBtn) {
    sendBtn.addEventListener("click", (e) => {
        e.preventDefault();
        if (voiceRecording) {
            stopVoiceRecording();
            return;
        }
        if (messageInput && messageInput.value.trim()) {
            sendMessage();
        } else {
            if (isTextMode()) {
                blockMediaInSmsMode(e);
                return;
            }
            toggleVoiceRecording();
        }
    });
}

function updateSendButton() {
    if (!sendBtn) return;
    const txt = isTextMode();
    if (voiceRecording) {
        sendBtn.innerHTML = "⏹️";
        sendBtn.setAttribute("aria-label", "Stop recording");
        sendBtn.title = "Stop recording";
        return;
    }
    if (messageInput && messageInput.value.trim()) {
        sendBtn.innerHTML = "➤";
        sendBtn.setAttribute("aria-label", "Send message");
        sendBtn.title = "Send message";
        return;
    }
    if (txt) {
        sendBtn.innerHTML = "➤";
        sendBtn.setAttribute("aria-label", "Send SMS message");
        sendBtn.title = "SMS Mode: text only";
    } else {
        sendBtn.innerHTML = "🎙️";
        sendBtn.setAttribute("aria-label", "Voice message");
        sendBtn.title = "Voice message";
    }
}

let typingIdleTimer = null;
let lastTypingSentMs = 0;

function publishTypingState(active) {
    if (!currentUser?.uid || !chatId) return;
    const now = Date.now();
    if (active && now - lastTypingSentMs < 1800) return;
    lastTypingSentMs = active ? now : 0;
    updateDoc(doc(db, "chats", chatId), {
        [`typingStatus.${currentUser.uid}`]: active ? now : 0
    }).catch(() => {});
}

if (messageInput) {
    messageInput.addEventListener("input", function () {
        this.style.height = "42px";
        this.style.height = Math.min(this.scrollHeight, 180) + "px";
        this.style.overflowY = this.scrollHeight > 180 ? "auto" : "hidden";
        if (chatId) localStorage.setItem("draft_" + chatId, this.value);
        updateSendButton();

        if (this.value.trim()) {
            publishTypingState(true);
            clearTimeout(typingIdleTimer);
            typingIdleTimer = setTimeout(() => publishTypingState(false), 3200);
        } else {
            clearTimeout(typingIdleTimer);
            publishTypingState(false);
        }
    });

    messageInput.addEventListener("blur", () => {
        clearTimeout(typingIdleTimer);
        publishTypingState(false);
    });

    messageInput.addEventListener("keydown", function (e) {
        if (e.key === "Enter" && !e.shiftKey) {
            e.preventDefault();
            if (this.value.trim()) {
                sendMessage();
            }
        }
    });
}

// =========================================================
// REACTIONS (SYNCED TO FIRESTORE)
// =========================================================
async function toggleReaction(index, reaction) {
    const msg = chatHistory[index];
    if (!msg || !msg.id) return;

    const reactions = { ...(msg.reactions || {}) };
    const existing = reactions[reaction];
    let didAdd = false;
    if (Array.isArray(existing)) {
        const hasMine = existing.includes(currentUser.uid);
        const updatedArr = hasMine
            ? existing.filter((u) => u !== currentUser.uid)
            : [...existing, currentUser.uid];
        if (!hasMine) didAdd = true;
        if (updatedArr.length === 0) delete reactions[reaction];
        else reactions[reaction] = updatedArr;
    } else {
        reactions[reaction] = [currentUser.uid];
        didAdd = true;
    }

    if (didAdd) {
        markReactionPopIn(msg.id, reaction);
    }

    try {
        await updateDoc(doc(db, "chats", chatId, "messages", msg.id), { reactions });
    } catch (err) {
        console.error("Reaction update failed:", err);
    }
}

function openReactionPicker(index) {
    closeReactionPicker();
    closeMessageMenu();
    const msg = chatHistory[index];
    const myUid = currentUser?.uid || "";
    const msgReactions = msg?.reactions || {};

    const picker = document.createElement("div");
    picker.id = "reactionPicker";
    picker.className = "reactionPicker";
    picker.innerHTML =
        reactionOptions
            .map((r) => {
                const isMine = Array.isArray(msgReactions[r]) && msgReactions[r].includes(myUid);
                return `<button class="reactionOption${isMine ? " active" : ""}" data-reaction="${r}" type="button" aria-label="React ${r}">${r}</button>`;
            })
            .join("") +
        `<button class="reactionMoreBtn" type="button" aria-label="More message actions" title="More">⋯</button>`;

    document.body.appendChild(picker);

    const msgEl = document.querySelector(`.message[data-index="${index}"]`);
    if (msgEl) {
        const rect = msgEl.getBoundingClientRect();
        const pickerRect = picker.getBoundingClientRect();
        const isSent = msgEl.classList.contains("sent");
        const desiredTop = rect.top - pickerRect.height - 6;
        const clampedTop = desiredTop >= 8 ? desiredTop : Math.min(window.innerHeight - pickerRect.height - 8, rect.bottom + 6);
        const rawLeft = isSent ? rect.right - pickerRect.width : rect.left;
        const clampedLeft = Math.max(8, Math.min(window.innerWidth - pickerRect.width - 8, rawLeft));
        picker.style.top = `${clampedTop}px`;
        picker.style.left = `${clampedLeft}px`;
    }

    picker.querySelectorAll(".reactionOption").forEach((btn) => {
        btn.addEventListener("click", (e) => {
            e.stopPropagation();
            toggleReaction(index, btn.dataset.reaction);
            closeReactionPicker();
        });
    });

    const moreBtn = picker.querySelector(".reactionMoreBtn");
    if (moreBtn) {
        moreBtn.addEventListener("click", (e) => {
            e.stopPropagation();
            closeReactionPicker();
            openMessageActions(index);
        });
    }

    if (window._reactionDismissHandler) {
        document.removeEventListener("pointerdown", window._reactionDismissHandler);
    }
    window._reactionDismissHandler = (e) => {
        if (e.target.closest("#reactionPicker")) return;
        closeReactionPicker();
    };
    setTimeout(() => {
        document.addEventListener("pointerdown", window._reactionDismissHandler);
    }, 0);
}

function closeReactionPicker() {
    if (window._reactionDismissHandler) {
        document.removeEventListener("pointerdown", window._reactionDismissHandler);
        window._reactionDismissHandler = null;
    }
    const picker = document.getElementById("reactionPicker");
    if (picker) picker.remove();
}

// =========================================================
// REPLY
// =========================================================
function createTinyThumbFromDataUrl(dataUrl, maxDim = 96) {
    return new Promise((resolve) => {
        if (!dataUrl) {
            resolve("");
            return;
        }
        const fallbackUrl = /^https?:\/\//i.test(dataUrl) ? dataUrl : "";
        const img = new Image();
        if (fallbackUrl) img.crossOrigin = "anonymous";
        img.onload = () => {
            try {
                const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
                const w = Math.max(1, Math.round(img.width * scale));
                const h = Math.max(1, Math.round(img.height * scale));
                const canvas = document.createElement("canvas");
                canvas.width = w;
                canvas.height = h;
                const ctx = canvas.getContext("2d");
                if (!ctx) {
                    resolve(fallbackUrl);
                    return;
                }
                ctx.drawImage(img, 0, 0, w, h);
                resolve(canvas.toDataURL("image/jpeg", 0.65));
            } catch {
                resolve(fallbackUrl);
            }
        };
        img.onerror = () => resolve(fallbackUrl);
        img.src = dataUrl;
    });
}

async function startReply(index) {
    const msg = chatHistory[index];
    if (!msg) return;

    const senderName = isSentByMe(msg) ? "You" : (partnerInfo.name || "Contact");
    let mediaType = "";
    let rawThumb = "";

    if (msg.type === "image" && msg.image) {
        mediaType = "image";
        rawThumb = msg.image;
    } else if (msg.type === "video") {
        mediaType = "video";
        rawThumb = msg.thumb || "";
    } else if (msg.type === "mediaGroup" && Array.isArray(msg.mediaItems) && msg.mediaItems.length > 0) {
        const first = msg.mediaItems[0];
        mediaType = first.kind === "video" ? "video" : "image";
        rawThumb = first.thumb || first.url || "";
    }

    const tinyThumb = rawThumb ? await createTinyThumbFromDataUrl(rawThumb, 96) : "";

    replyingTo = {
        id: msg.id,
        preview: getMessagePreview(msg),
        senderName,
        mediaType: mediaType || undefined,
        thumb: tinyThumb || undefined
    };

    const preview = document.getElementById("replyPreview");
    const title = document.getElementById("replyPreviewTitle");
    const text = document.getElementById("replyPreviewText");
    if (title) title.textContent = `Replying to ${senderName}`;
    if (text) text.textContent = replyingTo.preview;
    if (preview) preview.classList.add("show");
    messageInput?.focus();
}

function cancelReply() {
    replyingTo = null;
    const preview = document.getElementById("replyPreview");
    if (preview) preview.classList.remove("show");
}

const replyPreviewClose = document.getElementById("replyPreviewClose");
if (replyPreviewClose) replyPreviewClose.onclick = cancelReply;

if (messagesEl) {
    messagesEl.addEventListener("click", (e) => {
        const replyBox = e.target.closest(".replyInside");
        if (!replyBox) return;
        const originalId = replyBox.dataset.replyId;
        const original = messagesEl.querySelector(`[data-message-id="${originalId}"]`);
        if (!original) return;
        original.scrollIntoView({ behavior: "smooth", block: "center" });
        original.classList.add("replyHighlight");
        setTimeout(() => original.classList.remove("replyHighlight"), 1000);
    });
}

// =========================================================
// EDIT & DELETE (FIRESTORE)
// =========================================================
function editMessage(index) {
    const msg = chatHistory[index];
    if (!msg || !isSentByMe(msg) || !msg.text) return;

    openPromptModal("Edit message", msg.text, async (newText) => {
        const clean = (newText || "").trim();
        if (!clean || clean === msg.text) return;
        try {
            await updateDoc(doc(db, "chats", chatId, "messages", msg.id), {
                text: clean,
                edited: true,
                editedAt: formatTimeShort(Date.now())
            });
            if (index === chatHistory.length - 1) {
                await updateDoc(doc(db, "chats", chatId), { lastMessage: clean });
            }
        } catch (err) {
            showToast("Could not edit message.");
        }
    });
}

async function deleteMessage(index) {
    const msg = chatHistory[index];
    if (!msg || !msg.id) return;
    try {
        await deleteDoc(doc(db, "chats", chatId, "messages", msg.id));
        const remaining = chatHistory.filter((_, i) => i !== index);
        const last = remaining[remaining.length - 1];
        await updateDoc(doc(db, "chats", chatId), {
            lastMessage: last ? getMessagePreview(last) : "No messages yet",
            lastMessageTime: last ? last.time : ""
        });
    } catch (err) {
        showToast("Could not delete message.");
    }
}

// =========================================================
// MESSAGE ACTION MENU & GESTURES
// =========================================================
function formatExactDateTime(ms) {
    if (!ms || !Number.isFinite(Number(ms))) return "";
    const d = new Date(Number(ms));
    const today = new Date();
    const yesterday = new Date();
    yesterday.setDate(yesterday.getDate() - 1);
    const sameDay = (a, b) =>
        a.getFullYear() === b.getFullYear() &&
        a.getMonth() === b.getMonth() &&
        a.getDate() === b.getDate();

    const dayLabel = sameDay(d, today)
        ? "Today"
        : sameDay(d, yesterday)
            ? "Yesterday"
            : d.toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" });
    const timeLabel = d.toLocaleTimeString([], {
        hour: "numeric",
        minute: "2-digit",
        second: "2-digit"
    });
    return `${dayLabel}, ${timeLabel}`;
}

function closeMessageInfoModalUI() {
    messageInfoModal?.classList.remove("show");
    if (messageInfoModal) messageInfoModal.setAttribute("aria-hidden", "true");
}

if (closeMessageInfoModal) closeMessageInfoModal.onclick = closeMessageInfoModalUI;
if (messageInfoModal) {
    messageInfoModal.addEventListener("click", (e) => {
        if (e.target === messageInfoModal) closeMessageInfoModalUI();
    });
}

function openMessageInfoModal(index) {
    const msg = chatHistory[index];
    if (!msg || !messageInfoModal) return;
    closeReactionPicker();
    closeMessageMenu();

    const msgMode = msg.mode === "text" ? "text" : "data";
    const previewText = msg.text || getMessagePreview(msg) || "Message";
    if (messageInfoPreview) {
        messageInfoPreview.className = `messageInfoPreview${msgMode === "text" ? " is-text-mode" : ""}`;
        messageInfoPreview.innerHTML = `
            <span>${escapeHTML(previewText)}</span>
            <span class="messageInfoPreviewMeta">${escapeHTML(msg.time || formatTimeShort(msg.createdAtMs || Date.now()))}</span>
        `;
    }

    const readText = msg.readAtMs
        ? formatExactDateTime(msg.readAtMs)
        : msg.read
            ? "Read"
            : "Not read yet";
    const deliveredText = msg.deliveredAtMs
        ? formatExactDateTime(msg.deliveredAtMs)
        : msg.delivered
            ? "Delivered"
            : "Pending";
    const sentText = msg.createdAtMs ? formatExactDateTime(msg.createdAtMs) : (msg.time || "Sent");

    const doubleTickSvg = `<svg width="13" height="13" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M1.5 8.5l3 3 6-6"/><path d="M5.8 11.5l1.2 1 7.2-7"/></svg>`;
    const singleTickSvg = `<svg width="13" height="13" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 8.5l3.2 3.2L13 4.8"/></svg>`;

    if (messageInfoRows) {
        messageInfoRows.innerHTML = `
            <div class="messageInfoRow">
                <div class="messageInfoRowLeft">
                    <span class="messageInfoTickIcon${msg.read ? " is-read" : ""}">${doubleTickSvg}</span>
                    <span class="messageInfoRowLabel">Read</span>
                </div>
                <span class="messageInfoRowTime">${escapeHTML(readText)}</span>
            </div>
            <div class="messageInfoRow">
                <div class="messageInfoRowLeft">
                    <span class="messageInfoTickIcon${msg.delivered ? " is-delivered" : ""}">${doubleTickSvg}</span>
                    <span class="messageInfoRowLabel">Delivered</span>
                </div>
                <span class="messageInfoRowTime">${escapeHTML(deliveredText)}</span>
            </div>
            <div class="messageInfoRow">
                <div class="messageInfoRowLeft">
                    <span class="messageInfoTickIcon">${singleTickSvg}</span>
                    <span class="messageInfoRowLabel">Sent</span>
                </div>
                <span class="messageInfoRowTime">${escapeHTML(sentText)}</span>
            </div>
        `;
    }

    const myUid = currentUser?.uid || "";
    const msgReactions = msg.reactions || {};
    if (messageInfoReactions) {
        messageInfoReactions.innerHTML = reactionOptions
            .map((r) => {
                const isMine = Array.isArray(msgReactions[r]) && msgReactions[r].includes(myUid);
                return `<button type="button" class="messageInfoReactBtn${isMine ? " active" : ""}" data-info-react="${r}" aria-label="React ${r}">${r}</button>`;
            })
            .join("");
        messageInfoReactions.querySelectorAll("[data-info-react]").forEach((btn) => {
            btn.onclick = () => {
                toggleReaction(index, btn.getAttribute("data-info-react"));
                closeMessageInfoModalUI();
            };
        });
    }

    const canEdit = isSentByMe(msg) && !!msg.text;
    const canDelete = isSentByMe(msg);
    if (messageInfoActions) {
        messageInfoActions.innerHTML = `
            <button type="button" data-info-act="reply">↩️ Reply</button>
            <button type="button" data-info-act="forward">📤 Forward</button>
            ${canEdit ? `<button type="button" data-info-act="edit">✏️ Edit</button>` : ""}
            ${canDelete ? `<button type="button" data-info-act="delete" class="danger">🗑️ Delete</button>` : ""}
        `;
        messageInfoActions.querySelectorAll("[data-info-act]").forEach((btn) => {
            btn.onclick = () => {
                const act = btn.getAttribute("data-info-act");
                closeMessageInfoModalUI();
                if (act === "reply") startReply(index);
                else if (act === "forward") openForward(index);
                else if (act === "edit") editMessage(index);
                else if (act === "delete") deleteMessage(index);
            };
        });
    }

    messageInfoModal.classList.add("show");
    messageInfoModal.setAttribute("aria-hidden", "false");
}

function openMessageActions(index) {
    const msg = chatHistory[index];
    if (!msg) return;
    closeMessageMenu();

    const menu = document.createElement("div");
    menu.id = "messageActionMenu";
    menu.className = "messageActionMenu";

    const mine = isSentByMe(msg);
    const canEdit = mine && !!msg.text;
    const canDelete = mine;

    menu.innerHTML = `
        ${mine ? `<button data-action="info" type="button">ℹ️ Info</button>` : ""}
        <button data-action="react" type="button">❤️ React</button>
        <button data-action="reply" type="button">↩️ Reply</button>
        <button data-action="forward" type="button">📤 Forward</button>
        <button data-action="select" type="button">☑️ Select</button>
        ${canEdit ? `<button data-action="edit" type="button">✏️ Edit</button>` : ""}
        ${canDelete ? `<button data-action="delete" class="dangerAction" type="button">🗑️ Delete</button>` : ""}
    `;
    document.body.appendChild(menu);

    menu.querySelectorAll("button").forEach((btn) => {
        btn.addEventListener("click", (e) => {
            e.stopPropagation();
            const action = btn.dataset.action;
            closeMessageMenu();
            if (action === "info") openMessageInfoModal(index);
            else if (action === "react") openReactionPicker(index);
            else if (action === "reply") startReply(index);
            else if (action === "forward") openForward(index);
            else if (action === "select") enterSelectionMode(index);
            else if (action === "edit") editMessage(index);
            else if (action === "delete") deleteMessage(index);
        });
    });
}

function closeMessageMenu() {
    const menu = document.getElementById("messageActionMenu");
    if (menu) menu.remove();
}

let gestureMessage = null;
let gestureStartX = 0;
let gestureStartY = 0;
let gestureDragging = false;
let gestureLongPressTimer = null;
const SWIPE_TRIGGER = 42;
const MAX_SWIPE = 78;
const LONG_PRESS_TIME = 450;

function handleLongPressAction(index) {
    const msg = chatHistory[index];
    if (!msg) return;
    if (isSentByMe(msg)) {
        openMessageInfoModal(index);
    } else {
        openReactionPicker(index);
    }
}

if (messagesEl) {
    messagesEl.addEventListener("contextmenu", (e) => {
        const message = e.target.closest(".message");
        if (!message) return;
        e.preventDefault();
        handleLongPressAction(Number(message.dataset.index));
    });

    messagesEl.addEventListener("pointerdown", (e) => {
        const message = e.target.closest(".message");
        if (!message || selectedMessages.size > 0) return;
        if (e.target.closest("button, a")) return;
        gestureMessage = message;
        gestureStartX = e.clientX;
        gestureStartY = e.clientY;
        gestureDragging = false;
        message.style.transition = "none";
        clearTimeout(gestureLongPressTimer);
        gestureLongPressTimer = setTimeout(() => {
            if (gestureMessage && !gestureDragging) {
                handleLongPressAction(Number(gestureMessage.dataset.index));
                gestureMessage.style.transform = "translateX(0)";
                gestureMessage = null;
            }
        }, LONG_PRESS_TIME);
    });

    messagesEl.addEventListener("pointermove", (e) => {
        if (!gestureMessage) return;
        const dx = e.clientX - gestureStartX;
        const dy = e.clientY - gestureStartY;
        if (Math.abs(dx) > 7 || Math.abs(dy) > 7) clearTimeout(gestureLongPressTimer);
        if (Math.abs(dy) > Math.abs(dx)) return;
        if (Math.abs(dx) > 5) gestureDragging = true;
        const limitedX = Math.max(-MAX_SWIPE, Math.min(MAX_SWIPE, dx));
        gestureMessage.style.transform = `translateX(${limitedX}px)`;
    });

    messagesEl.addEventListener("pointerup", finishGesture);
    messagesEl.addEventListener("pointercancel", finishGesture);
}

function finishGesture(e) {
    clearTimeout(gestureLongPressTimer);
    if (!gestureMessage) return;
    const message = gestureMessage;
    const dx = e.clientX - gestureStartX;
    const dy = Math.abs(e.clientY - gestureStartY);
    const index = Number(message.dataset.index);
    message.style.transition = "transform .18s ease";

    if (dx >= SWIPE_TRIGGER && dy < 65) {
        message.style.transform = "translateX(55px)";
        setTimeout(() => {
            startReply(index);
            message.style.transform = "translateX(0)";
        }, 120);
    } else if (dx <= -SWIPE_TRIGGER && dy < 65) {
        message.style.transform = "translateX(-55px)";
        setTimeout(() => {
            openForward(index);
            message.style.transform = "translateX(0)";
        }, 120);
    } else {
        message.style.transform = "translateX(0)";
    }

    gestureMessage = null;
    gestureDragging = false;
}

// =========================================================
// SELECTION MODE & REAL FORWARD TO FIRESTORE FRIENDS
// =========================================================
function enterSelectionMode(index) {
    selectedMessages.clear();
    selectedMessages.add(index);
    renderSelectionMode();
}

function renderSelectionMode() {
    document.querySelectorAll(".message").forEach((message) => {
        const index = Number(message.dataset.index);
        message.classList.toggle("selectedMessage", selectedMessages.has(index));
        message.onclick = (e) => {
            e.stopPropagation();
            toggleMessageSelection(index);
        };
    });
    showSelectionBar();
}

function toggleMessageSelection(index) {
    if (selectedMessages.has(index)) selectedMessages.delete(index);
    else selectedMessages.add(index);
    if (selectedMessages.size === 0) {
        exitSelectionMode();
        return;
    }
    renderSelectionMode();
}

function showSelectionBar() {
    let bar = document.getElementById("selectionBar");
    if (bar) bar.remove();
    bar = document.createElement("div");
    bar.id = "selectionBar";
    bar.className = "selectionBar";
    bar.innerHTML = `
        <button id="cancelSelection" type="button">✕</button>
        <strong>${selectedMessages.size} selected</strong>
        <div>
            <button id="selectForward" type="button">📤</button>
            <button id="selectDelete" type="button">🗑️</button>
        </div>
    `;
    document.body.appendChild(bar);
    document.getElementById("cancelSelection").onclick = exitSelectionMode;
    document.getElementById("selectDelete").onclick = deleteSelectedMessages;
    document.getElementById("selectForward").onclick = forwardSelectedMessages;
}

function exitSelectionMode() {
    selectedMessages.clear();
    document.querySelectorAll(".message").forEach((message) => {
        message.classList.remove("selectedMessage");
        message.onclick = null;
    });
    const bar = document.getElementById("selectionBar");
    if (bar) bar.remove();
}

async function deleteSelectedMessages() {
    const indices = Array.from(selectedMessages);
    for (const idx of indices) {
        const msg = chatHistory[idx];
        if (msg && msg.id && isSentByMe(msg)) {
            await deleteDoc(doc(db, "chats", chatId, "messages", msg.id)).catch(() => {});
        }
    }
    exitSelectionMode();
}

async function getForwardableFriends() {
    const q = query(collection(db, "chats"), where("participants", "array-contains", currentUser.uid));
    const snap = await getDocs(q);
    const list = [];
    snap.forEach((d) => {
        const data = d.data();
        if (data.isAdmin) {
            list.push({ chatId: d.id, uid: "admin", name: ADMIN_CHAT_NAME });
        } else {
            const pUid = (data.participants || []).find((p) => p !== currentUser.uid) || "";
            const pInfo = (data.participantInfo && data.participantInfo[pUid]) || {};
            list.push({ chatId: d.id, uid: pUid, name: pInfo.name || pInfo.username || "Friend" });
        }
    });
    return list;
}

function buildForwardedPayload(msg) {
    const allowed = ["image", "video", "mediaGroup", "file", "audio", "viewOnce"];
    const copy = {
        type: allowed.includes(msg.type) ? msg.type : "text",
        mode: isTextMode() ? "text" : "data",
        forwarded: true
    };
    if (msg.text) copy.text = msg.text;
    if (msg.image) copy.image = msg.image;
    if (msg.video) copy.video = msg.video;
    if (msg.thumb) copy.thumb = msg.thumb;
    if (Array.isArray(msg.mediaItems)) copy.mediaItems = msg.mediaItems;
    if (msg.fileName) copy.fileName = msg.fileName;
    if (msg.fileSize) copy.fileSize = msg.fileSize;
    if (msg.fileData) copy.fileData = msg.fileData;
    if (msg.audio) copy.audio = msg.audio;
    if (msg.duration) copy.duration = msg.duration;
    if (msg.type === "viewOnce") copy.opened = false;
    return copy;
}

async function openForwardPanel(msgs) {
    closeForward();
    const friends = await getForwardableFriends();

    const panel = document.createElement("div");
    panel.id = "forwardPanel";
    panel.className = "forwardPanel";
    panel.innerHTML = `
        <div class="forwardHeader">
            <button id="closeForward" type="button">✕</button>
            <strong>Forward ${msgs.length > 1 ? msgs.length + " messages" : "message"}</strong>
        </div>
        <div class="forwardMessagePreview">
            ${msgs.map((m) => `<div>${escapeHTML(getMessagePreview(m))}</div>`).join("")}
        </div>
        <div class="forwardContacts">
            ${friends.map((f) => `
                <button class="forwardContact" data-chat-id="${escapeHTML(f.chatId)}" data-uid="${escapeHTML(f.uid)}" data-name="${escapeHTML(f.name)}" type="button">
                    👤 <span>${escapeHTML(f.name)}</span>
                </button>
            `).join("")}
        </div>
    `;
    document.body.appendChild(panel);
    requestAnimationFrame(() => panel.classList.add("show"));

    document.getElementById("closeForward").onclick = () => {
        closeForward();
        exitSelectionMode();
    };

    panel.querySelectorAll(".forwardContact").forEach((btn) => {
        btn.onclick = async () => {
            const targetChatId = btn.dataset.chatId;
            const targetUid = btn.dataset.uid;
            const targetName = btn.dataset.name;
            for (const m of msgs) {
                if (isTextMode() && m.type !== "text") {
                    showToast("SMS Mode can only forward text messages.");
                    continue;
                }
                await persistMessageToChat(targetChatId, buildForwardedPayload(m), targetUid);
            }
            closeForward();
            exitSelectionMode();
            showToast(`Forwarded to ${targetName}`);
        };
    });
}

function openForward(index) {
    const msg = chatHistory[index];
    if (!msg) return;
    forwardingMessage = msg;
    openForwardPanel([msg]);
}

function forwardSelectedMessages() {
    if (selectedMessages.size === 0) return;
    const selected = Array.from(selectedMessages)
        .sort((a, b) => a - b)
        .map((i) => chatHistory[i])
        .filter(Boolean);
    openForwardPanel(selected);
}

function closeForward() {
    const panel = document.getElementById("forwardPanel");
    if (panel) panel.remove();
    forwardingMessage = null;
}

document.addEventListener("click", (e) => {
    const messageMenu = document.getElementById("messageActionMenu");
    if (selectedMessages.size > 0 && !e.target.closest(".message") && !e.target.closest("#selectionBar")) {
        exitSelectionMode();
        return;
    }
    if (messageMenu && !e.target.closest("#messageActionMenu")) {
        closeMessageMenu();
    }
    if (attachMenu && attachBtn && !attachMenu.contains(e.target) && !attachBtn.contains(e.target)) {
        attachMenu.classList.remove("show");
    }
});

// =========================================================
// ATTACHMENTS (DATA MODE ONLY)
// =========================================================
if (attachBtn) {
    attachBtn.addEventListener("click", (e) => {
        if (blockMediaInSmsMode(e)) return;
        e.preventDefault();
        attachMenu?.classList.toggle("show");
    });
}

if (galleryBtn) {
    galleryBtn.addEventListener("click", (e) => {
        if (blockMediaInSmsMode(e)) return;
        e.preventDefault();
        galleryInput?.click();
        attachMenu?.classList.remove("show");
    });
}

if (cameraBtn) {
    cameraBtn.addEventListener("click", (e) => {
        if (blockMediaInSmsMode(e)) return;
        e.preventDefault();
        cameraInput?.click();
    });
}

if (fileBtn) {
    fileBtn.addEventListener("click", (e) => {
        if (blockMediaInSmsMode(e)) return;
        e.preventDefault();
        fileInput?.click();
        attachMenu?.classList.remove("show");
    });
}

const wallpaperBtn = document.getElementById("wallpaperBtn");
if (wallpaperBtn) {
    wallpaperBtn.addEventListener("click", (e) => {
        e.preventDefault();
        attachMenu?.classList.remove("show");
        openWallpaperPicker();
    });
}

function isVideoFile(file) {
    if (!file) return false;
    if (file.type && file.type.startsWith("video/")) return true;
    return /\.(mp4|mov|webm|m4v|3gp|mkv|avi|ogv|mts|m2ts)$/i.test(file.name || "");
}

function isImageFile(file) {
    if (!file) return false;
    if (file.type && file.type.startsWith("image/")) return true;
    return /\.(jpg|jpeg|png|gif|webp|bmp|heic|heif|avif)$/i.test(file.name || "");
}

if (galleryInput) {
    galleryInput.addEventListener("change", function () {
        const files = Array.from(this.files || []).filter(
            (f) => isImageFile(f) || isVideoFile(f)
        );
        if (files.length === 0) {
            if (this.files && this.files.length > 0) {
                showToast("Please select photos or videos.");
            }
            this.value = "";
            return;
        }
        if (files.length === 1) {
            if (isVideoFile(files[0])) {
                prepareVideoAttachment(files[0]);
            } else {
                prepareImageAttachment(files[0]);
            }
            return;
        }
        prepareMediaGroupAttachment(files);
    });
}

if (cameraInput) {
    cameraInput.addEventListener("change", function () {
        const file = this.files && this.files[0];
        if (!file) return;
        if (!file.type.startsWith("image/")) {
            showToast("Please select an image.");
            this.value = "";
            return;
        }
        prepareImageAttachment(file);
    });
}

if (fileInput) {
    fileInput.addEventListener("change", function () {
        const file = this.files && this.files[0];
        if (!file) return;
        if (file.type.startsWith("video/")) {
            if (file.size > MAX_SINGLE_VIDEO_BYTES) {
                showToast("Video too long, trim?");
                this.value = "";
                return;
            }
            prepareVideoAttachment(file);
            return;
        }
        if (file.size > MAX_GENERIC_FILE_BYTES) {
            showToast("File must be under 20 MB.");
            this.value = "";
            return;
        }
        prepareFileAttachment(file);
    });
}

function handlePastedImageEvent(e) {
    const items = e.clipboardData && e.clipboardData.items;
    if (!items || !items.length) return;

    for (let i = 0; i < items.length; i += 1) {
        const item = items[i];
        if (item && item.type && item.type.startsWith("image/")) {
            e.preventDefault();
            if (isTextMode()) {
                blockMediaInSmsMode(e);
                return;
            }
            const blob = item.getAsFile();
            if (!blob) return;
            const ext = (item.type.split("/")[1] || "png").replace(/[^a-z0-9]/gi, "");
            const namedFile = blob.name
                ? blob
                : new File([blob], `pasted-image-${Date.now()}.${ext}`, { type: item.type });
            prepareImageAttachment(namedFile);
            return;
        }
    }
}

if (messageInput) {
    messageInput.addEventListener("paste", handlePastedImageEvent);
}
document.addEventListener("paste", (e) => {
    if (e.target === messageInput) return;
    if (attachmentPreview?.classList.contains("show")) return;
    handlePastedImageEvent(e);
});

function formatVideoDurationSec(seconds) {
    if (!Number.isFinite(seconds) || seconds < 0) return "0:00";
    const whole = Math.max(0, Math.round(seconds));
    const mins = Math.floor(whole / 60);
    const secs = whole % 60;
    return `${mins}:${String(secs).padStart(2, "0")}`;
}

function readFileAsDataUrl(file) {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result));
        reader.onerror = () => reject(new Error("Could not read file"));
        reader.readAsDataURL(file);
    });
}

function dataUrlToBlob(dataUrl) {
    const parts = String(dataUrl).split(",");
    const mimeMatch = parts[0]?.match(/:(.*?);/);
    const mime = mimeMatch ? mimeMatch[1] : "image/jpeg";
    const bin = atob(parts[1] || "");
    const arr = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i += 1) {
        arr[i] = bin.charCodeAt(i);
    }
    return new Blob([arr], { type: mime });
}

function setMediaUploadProgress(visible, text = "", pct = 0, options = {}) {
    if (!mediaUploadProgressBar) return;
    if (!visible) {
        mediaUploadProgressBar.hidden = true;
        mediaUploadProgressBar.classList.remove("is-error");
        if (mediaUploadResumeBtn) {
            mediaUploadResumeBtn.hidden = true;
            mediaUploadResumeBtn.disabled = false;
        }
        if (mediaUploadDismissBtn) mediaUploadDismissBtn.hidden = true;
        updateStorageSetupGuideVisibility(false);
        return;
    }
    const isError = Boolean(options.isError);
    const showResume = Boolean(options.showResume);
    mediaUploadProgressBar.hidden = false;
    mediaUploadProgressBar.classList.toggle("is-error", isError);
    if (mediaUploadProgressText) mediaUploadProgressText.textContent = text;
    const clampedPct = Math.max(0, Math.min(100, Math.round(pct)));
    if (mediaUploadProgressPct) mediaUploadProgressPct.textContent = `${clampedPct}%`;
    if (mediaUploadProgressFill) mediaUploadProgressFill.style.width = `${clampedPct}%`;
    if (mediaUploadResumeBtn) {
        mediaUploadResumeBtn.hidden = !showResume;
        mediaUploadResumeBtn.textContent = options.resumeLabel || "Resume";
        mediaUploadResumeBtn.disabled = false;
    }
    if (mediaUploadDismissBtn) {
        mediaUploadDismissBtn.hidden = !showResume;
    }
    updateStorageSetupGuideVisibility(Boolean(options.showStorageGuide));
}

function sanitizeStorageName(name) {
    return String(name || "media").replace(/[^a-zA-Z0-9._-]/g, "_").slice(0, 80);
}

function isChunkedMediaUrl(url) {
    return typeof url === "string" && url.startsWith("aizer-chunked://");
}

function blobSliceToBase64(slice) {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => {
            const res = String(reader.result || "");
            const commaIdx = res.indexOf(",");
            resolve(commaIdx >= 0 ? res.slice(commaIdx + 1) : res);
        };
        reader.onerror = () => reject(new Error("Could not encode media chunk"));
        reader.readAsDataURL(slice);
    });
}

function base64ToUint8Array(b64) {
    const bin = atob(b64 || "");
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i += 1) {
        bytes[i] = bin.charCodeAt(i);
    }
    return bytes;
}

async function resolveChunkedMediaUrl(url) {
    if (!isChunkedMediaUrl(url)) return url || "";
    if (resolvedChunkMediaCache.has(url)) {
        return resolvedChunkMediaCache.get(url);
    }
    try {
        const parsed = new URL(url.replace("aizer-chunked://", "https://aizer.local/"));
        const parts = parsed.pathname.split("/").filter(Boolean);
        const targetChatId = decodeURIComponent(parts[0] || chatId);
        const targetMsgId = decodeURIComponent(parts[1] || "");
        const mimeType = parsed.searchParams.get("mime") || "video/mp4";
        const prefix = parsed.searchParams.get("prefix") || "";
        if (!targetChatId || !targetMsgId) return "";

        const snap = await getDocs(
            query(
                collection(db, "chats", targetChatId, "messages", targetMsgId, "chunks"),
                orderBy("index", "asc")
            )
        );
        const byteParts = [];
        snap.forEach((docSnap) => {
            if (prefix && !docSnap.id.startsWith(prefix)) return;
            const d = docSnap.data();
            if (d && d.data) {
                byteParts.push(base64ToUint8Array(d.data));
            }
        });
        if (byteParts.length === 0) return "";
        const blob = new Blob(byteParts, { type: mimeType });
        const objectUrl = URL.createObjectURL(blob);
        resolvedChunkMediaCache.set(url, objectUrl);
        return objectUrl;
    } catch (err) {
        console.error("Failed to load chunked media:", err);
        return "";
    }
}

function isStorageFatalError(err) {
    const code = String(err?.code || "").toLowerCase();
    const msg = String(err?.message || "").toLowerCase();
    return (
        code.includes("bucket-not-found") ||
        code.includes("project-not-found") ||
        code.includes("unauthorized") ||
        code.includes("unauthenticated") ||
        code.includes("retry-limit-exceeded") ||
        code.includes("unknown") ||
        msg.includes("404") ||
        msg.includes("not found")
    );
}

function delayMs(ms) {
    return new Promise((resolve) => setTimeout(resolve, ms));
}

async function syncExistingChunksFromFirestore(messageId, uploadedChunks, chunkPrefix = "") {
    if (!messageId || !chatId) return;
    try {
        const snap = await getDocs(collection(db, "chats", chatId, "messages", messageId, "chunks"));
        snap.forEach((docSnap) => {
            if (chunkPrefix && !docSnap.id.startsWith(chunkPrefix)) return;
            const d = docSnap.data();
            if (d && Number.isInteger(d.index) && d.index >= 0) {
                uploadedChunks.add(d.index);
            }
        });
    } catch {
        // Best-effort sync; in-memory uploadedChunks still tracks completed indices
    }
}

async function uploadChunkedBlobToFirestore(blob, messageId, onProgress, chunkPrefix = "", resumeState = null) {
    if (!blob || blob.size === 0) {
        throw new Error("Empty media blob");
    }
    const MAX_CHUNKED_FALLBACK_BYTES = 35 * 1024 * 1024;
    if (blob.size > MAX_CHUNKED_FALLBACK_BYTES) {
        throw new Error("STORAGE_CHUNK_LIMIT");
    }

    const CHUNK_RAW_BYTES = 480 * 1024; // ~640 KB base64 per chunk (< 750 KB rule limit)
    const totalChunks = Math.max(1, Math.ceil(blob.size / CHUNK_RAW_BYTES));
    const mimeType = String(blob.type || "video/mp4").slice(0, 80);
    const now = Date.now();

    const uploadedChunks = resumeState?.uploadedChunks instanceof Set
        ? resumeState.uploadedChunks
        : new Set();
    if (resumeState) {
        resumeState.uploadedChunks = uploadedChunks;
        resumeState.totalChunks = totalChunks;
    }

    if (resumeState?.needsServerSync) {
        await syncExistingChunksFromFirestore(messageId, uploadedChunks, chunkPrefix);
        resumeState.needsServerSync = false;
    }

    const reportCurrentProgress = () => {
        if (typeof onProgress !== "function") return;
        const rawPct = Math.round((uploadedChunks.size / totalChunks) * 100);
        const pct = Math.max(uploadedChunks.size > 0 ? rawPct : 2, Math.min(100, rawPct));
        onProgress(pct, Math.min(blob.size, uploadedChunks.size * CHUNK_RAW_BYTES), blob.size);
    };

    reportCurrentProgress();

    const remainingIndices = [];
    for (let idx = 0; idx < totalChunks; idx += 1) {
        if (!uploadedChunks.has(idx)) {
            remainingIndices.push(idx);
        }
    }

    if (remainingIndices.length > 0) {
        try {
            await mapWithConcurrency(remainingIndices, 5, async (idx) => {
                if (uploadedChunks.has(idx)) return;
                const slice = blob.slice(idx * CHUNK_RAW_BYTES, Math.min(blob.size, (idx + 1) * CHUNK_RAW_BYTES));
                const b64 = await blobSliceToBase64(slice);
                const chunkDocId = `${chunkPrefix}${idx}`;
                const chunkRef = doc(db, "chats", chatId, "messages", messageId, "chunks", chunkDocId);

                let lastChunkErr = null;
                for (let attempt = 1; attempt <= 3; attempt += 1) {
                    try {
                        await setDoc(chunkRef, {
                            senderId: currentUser.uid,
                            index: idx,
                            data: b64,
                            mimeType,
                            createdAt: serverTimestamp(),
                            createdAtMs: now + idx
                        });
                        lastChunkErr = null;
                        break;
                    } catch (chunkErr) {
                        lastChunkErr = chunkErr;
                        // Check whether the write actually landed before an ACK drop (update rule forbids overwriting existing doc)
                        await syncExistingChunksFromFirestore(messageId, uploadedChunks, chunkPrefix);
                        if (uploadedChunks.has(idx)) {
                            lastChunkErr = null;
                            break;
                        }
                        if (attempt < 3) {
                            await delayMs(attempt === 1 ? 450 : 1200);
                        }
                    }
                }
                if (lastChunkErr) {
                    throw lastChunkErr;
                }
                uploadedChunks.add(idx);
                reportCurrentProgress();
            });
        } catch (err) {
            if (resumeState) {
                resumeState.needsServerSync = true;
            }
            const wrapped = err instanceof Error ? err : new Error(String(err || "Chunk upload failed"));
            wrapped.remainingChunks = Math.max(0, totalChunks - uploadedChunks.size);
            wrapped.totalChunks = totalChunks;
            throw wrapped;
        }
    }

    const prefixQuery = chunkPrefix ? `&prefix=${encodeURIComponent(chunkPrefix)}` : "";
    const markerUrl = `aizer-chunked://${encodeURIComponent(chatId)}/${encodeURIComponent(messageId)}?count=${totalChunks}&mime=${encodeURIComponent(mimeType)}${prefixQuery}`;
    resolvedChunkMediaCache.set(markerUrl, URL.createObjectURL(blob));
    return markerUrl;
}

async function uploadMediaBlob(blob, folder, fileName, onProgress, messageId = "", chunkPrefix = "", resumeState = null) {
    if (!storageBucketUnavailable) {
        const bucketReady = await isStorageBucketReady();
        if (!bucketReady) {
            storageBucketUnavailable = true;
            updateStorageSetupGuideVisibility(false);
        }
    }

    if (!storageBucketUnavailable) {
        const path = `chats/${chatId}/${folder}/${currentUser.uid}_${Date.now()}_${Math.random().toString(36).slice(2, 7)}_${sanitizeStorageName(fileName)}`;
        try {
            const res = await uploadMediaBlobToStorage(path, blob, onProgress);
            return res.url;
        } catch (storageErr) {
            if (isStorageFatalError(storageErr)) {
                storageBucketUnavailable = true;
            } else {
                throw storageErr;
            }
            if (blob.size <= 620 * 1024) {
                return readFileAsDataUrl(blob);
            }
            if (messageId) {
                return uploadChunkedBlobToFirestore(blob, messageId, onProgress, chunkPrefix, resumeState);
            }
            throw storageErr;
        }
    }

    if (blob.size <= 620 * 1024) {
        if (typeof onProgress === "function") onProgress(100, blob.size, blob.size);
        return readFileAsDataUrl(blob);
    }
    if (messageId) {
        return uploadChunkedBlobToFirestore(blob, messageId, onProgress, chunkPrefix, resumeState);
    }
    throw new Error("Storage unavailable and no messageId provided");
}

async function uploadMediaBlobWithRetry(blob, folder, fileName, onProgress, messageId = "", chunkPrefix = "", resumeState = null) {
    let lastErr = null;
    for (let attempt = 1; attempt <= 2; attempt += 1) {
        try {
            return await uploadMediaBlob(blob, folder, fileName, onProgress, messageId, chunkPrefix, resumeState);
        } catch (err) {
            lastErr = err;
            if (err?.message === "STORAGE_CHUNK_LIMIT" || err?.message === "VIDEO_TOO_LONG_TRIM") {
                throw err;
            }
            if (resumeState) {
                resumeState.needsServerSync = true;
            }
            if (attempt < 2) {
                await delayMs(900);
            }
        }
    }
    throw lastErr;
}

function extractVideoMetaAndThumb(file) {
    return new Promise((resolve) => {
        const objectUrl = URL.createObjectURL(file);
        const video = document.createElement("video");
        video.preload = "metadata";
        video.muted = true;
        video.playsInline = true;

        let settled = false;
        let timeoutId = 0;

        const finish = (durationStr, durationSec, width, height, thumbUrl) => {
            if (settled) return;
            settled = true;
            clearTimeout(timeoutId);
            try {
                video.removeAttribute("src");
                video.load();
            } catch {
                // Ignore cleanup error
            }
            URL.revokeObjectURL(objectUrl);
            resolve({
                duration: durationStr,
                durationSec,
                width,
                height,
                thumb: thumbUrl
            });
        };

        timeoutId = setTimeout(() => {
            const dur = Number.isFinite(video.duration) ? video.duration : 0;
            finish(formatVideoDurationSec(dur), dur, video.videoWidth || 0, video.videoHeight || 0, "");
        }, 4000);

        video.onloadedmetadata = () => {
            const durationSec = Number.isFinite(video.duration) ? video.duration : 0;
            const durationStr = formatVideoDurationSec(durationSec);
            const rawW = video.videoWidth || 320;
            const rawH = video.videoHeight || 240;
            const seekTo = Math.min(0.15, Math.max(0, durationSec / 4));
            video.currentTime = seekTo;
            video.onseeked = () => {
                try {
                    const maxDim = 320;
                    const scale = Math.min(1, maxDim / Math.max(rawW, rawH));
                    const w = Math.max(1, Math.round(rawW * scale));
                    const h = Math.max(1, Math.round(rawH * scale));
                    const canvas = document.createElement("canvas");
                    canvas.width = w;
                    canvas.height = h;
                    const ctx = canvas.getContext("2d");
                    if (ctx) {
                        ctx.drawImage(video, 0, 0, w, h);
                        finish(durationStr, durationSec, rawW, rawH, canvas.toDataURL("image/jpeg", 0.6));
                        return;
                    }
                } catch {
                    // Fallback below
                }
                finish(durationStr, durationSec, rawW, rawH, "");
            };
        };

        video.onerror = () => finish("0:00", 0, 0, 0, "");
        video.src = objectUrl;
    });
}

async function compressVideoFile(file, meta, onCompressProgress, options = {}) {
    const maxDim = Number(options.maxDim || 1280);
    const maxMinDim = Number(options.maxMinDim || 720);
    const captureFps = Number(options.fps || 30);
    const bitrateFactor = Number(options.bitrateFactor || 1);
    const allowAudio = options.allowAudio !== false;
    const throwOnStall = Boolean(options.throwOnStall);

    let effectiveDurationSec = Math.max(1, Number(meta?.durationSec || 0));
    const srcW = Number(meta?.width || 0);
    const srcH = Number(meta?.height || 0);

    // 4 MB floor avoids slow 1x re-encoding on short 1-10s clips while keeping >15 MB/min & 50 MB caps for longer videos
    const maxBytesByDuration = Math.min(
        TARGET_COMPRESSED_VIDEO_BYTES,
        Math.max(4 * 1024 * 1024, (effectiveDurationSec / 60) * MAX_VIDEO_BYTES_PER_MINUTE)
    );
    const exceeds720p = srcW > 0 && srcH > 0 && (Math.max(srcW, srcH) > maxDim || Math.min(srcW, srcH) > maxMinDim);
    const knownMetaComplete = Number(meta?.durationSec || 0) > 0 && srcW > 0 && srcH > 0;
    const exceedsTargetSize = file.size > maxBytesByDuration || file.size > TARGET_COMPRESSED_VIDEO_BYTES;

    if (knownMetaComplete && !exceeds720p && !exceedsTargetSize) {
        if (file.size > MAX_SINGLE_VIDEO_BYTES) {
            throw new Error("VIDEO_TOO_LONG_TRIM");
        }
        return file;
    }

    if (typeof MediaRecorder === "undefined") {
        if (file.size > MAX_SINGLE_VIDEO_BYTES) {
            throw new Error("VIDEO_TOO_LONG_TRIM");
        }
        return file;
    }

    const objectUrl = URL.createObjectURL(file);
    const useDirectCaptureStream = Boolean(options.useDirectCaptureStream);
    try {
        const resultBlob = await new Promise((resolve, reject) => {
            const video = document.createElement("video");
            // Keep unmuted when Web Audio / captureStream captures sound;
            // muting <video> causes captureStream / MediaElementSource to output silence on Chrome/Android.
            video.muted = !allowAudio;
            video.volume = 1;
            video.playsInline = true;
            video.setAttribute("playsinline", "");
            video.setAttribute("webkit-playsinline", "");
            video.preload = "auto";
            video.style.cssText = "position:fixed;left:-9999px;top:-9999px;width:2px;height:2px;opacity:0.001;pointer-events:none;";
            document.body.appendChild(video);

            let recorder = null;
            let activeStream = null;
            let audioSourceNode = null;
            let audioDestNode = null;
            let analyserNode = null;
            let analyserBuf = null;
            let silentGainNode = null;
            let preWiredAudioTracks = [];
            let capturedAudioSignal = false;
            let peakAudioDecodedBytes = 0;
            let rafId = 0;
            let vfcId = 0;
            let safetyTimer = 0;
            let watchdogTimer = 0;
            let stopFallbackTimer = 0;
            let recorderStopping = false;
            let settled = false;

            const wireWebAudioBeforeSrc = async () => {
                if (!allowAudio || useDirectCaptureStream) return;
                try {
                    const audioCtx = unlockCompressionAudioContext();
                    if (!audioCtx) return;
                    if (audioCtx.state === "suspended") {
                        await audioCtx.resume().catch(() => {});
                    }
                    if (audioCtx.state === "running") {
                        audioSourceNode = audioCtx.createMediaElementSource(video);
                        audioDestNode = audioCtx.createMediaStreamDestination();
                        analyserNode = audioCtx.createAnalyser();
                        analyserNode.fftSize = 256;
                        analyserBuf = new Uint8Array(analyserNode.fftSize);
                        silentGainNode = audioCtx.createGain();
                        silentGainNode.gain.value = 0;
                        audioSourceNode.connect(audioDestNode);
                        audioSourceNode.connect(analyserNode);
                        audioSourceNode.connect(silentGainNode);
                        silentGainNode.connect(audioCtx.destination);
                        preWiredAudioTracks = audioDestNode.stream.getAudioTracks();
                    }
                } catch {
                    preWiredAudioTracks = [];
                }
            };

            const stopAllTracks = () => {
                if (!activeStream) return;
                try {
                    activeStream.getTracks().forEach((t) => {
                        try {
                            t.stop();
                        } catch {
                            // Ignore
                        }
                    });
                } catch {
                    // Ignore
                }
            };

            const cancelFrameLoop = () => {
                cancelAnimationFrame(rafId);
                if (vfcId && typeof video.cancelVideoFrameCallback === "function") {
                    try {
                        video.cancelVideoFrameCallback(vfcId);
                    } catch {
                        // Ignore
                    }
                }
                rafId = 0;
                vfcId = 0;
            };

            const cleanup = () => {
                clearTimeout(safetyTimer);
                clearInterval(watchdogTimer);
                clearTimeout(stopFallbackTimer);
                cancelFrameLoop();
                stopAllTracks();
                try {
                    audioSourceNode?.disconnect();
                } catch {
                    // Ignore
                }
                try {
                    analyserNode?.disconnect();
                } catch {
                    // Ignore
                }
                try {
                    silentGainNode?.disconnect();
                } catch {
                    // Ignore
                }
                try {
                    audioDestNode?.disconnect();
                    audioDestNode?.stream?.getTracks().forEach((t) => {
                        try {
                            t.stop();
                        } catch {
                            // Ignore
                        }
                    });
                } catch {
                    // Ignore
                }
                try {
                    video.pause();
                    video.removeAttribute("src");
                    video.load();
                    video.remove();
                } catch {
                    // Ignore
                }
                URL.revokeObjectURL(objectUrl);
            };

            const failOrFallback = (code) => {
                if (settled) return;
                settled = true;
                cleanup();
                if (throwOnStall) {
                    reject(new Error(code));
                } else {
                    resolve(file);
                }
            };

            const resetSafetyTimer = (durSec) => {
                clearTimeout(safetyTimer);
                safetyTimer = setTimeout(() => {
                    failOrFallback("VIDEO_COMPRESSION_STALLED");
                }, Math.max(15000, durSec * 1500 + 8000));
            };

            resetSafetyTimer(effectiveDurationSec);

            video.onerror = () => {
                if (settled) return;
                settled = true;
                cleanup();
                reject(new Error("VIDEO_COMPRESSION_FAILED"));
            };

            video.onloadedmetadata = async () => {
                try {
                    const w0 = video.videoWidth || 1280;
                    const h0 = video.videoHeight || 720;
                    if (Number.isFinite(video.duration) && video.duration > 0) {
                        effectiveDurationSec = Math.max(0.5, video.duration);
                        resetSafetyTimer(effectiveDurationSec);
                    }

                    const realExceeds720p = Math.max(w0, h0) > maxDim || Math.min(w0, h0) > maxMinDim;
                    const realMaxBytesByDuration = Math.min(
                        TARGET_COMPRESSED_VIDEO_BYTES,
                        Math.max(4 * 1024 * 1024, (effectiveDurationSec / 60) * MAX_VIDEO_BYTES_PER_MINUTE)
                    );
                    if (!realExceeds720p && file.size <= realMaxBytesByDuration && file.size <= TARGET_COMPRESSED_VIDEO_BYTES) {
                        settled = true;
                        cleanup();
                        resolve(file);
                        return;
                    }

                    const scale = Math.min(1, maxDim / Math.max(w0, h0), maxMinDim / Math.min(w0, h0));
                    const outW = Math.max(2, Math.floor((w0 * scale) / 2) * 2);
                    const outH = Math.max(2, Math.floor((h0 * scale) / 2) * 2);

                    const canvas = document.createElement("canvas");
                    canvas.width = outW;
                    canvas.height = outH;
                    const ctx = canvas.getContext("2d");
                    if (!ctx || typeof canvas.captureStream !== "function") {
                        settled = true;
                        cleanup();
                        resolve(file);
                        return;
                    }

                    const canvasStream = canvas.captureStream(captureFps);
                    const combinedTracks = [...canvasStream.getVideoTracks()];
                    let hasAudioTrack = false;
                    let usedWebAudioCapture = false;

                    if (allowAudio && preWiredAudioTracks.length > 0) {
                        hasAudioTrack = true;
                        usedWebAudioCapture = true;
                        preWiredAudioTracks.forEach((t) => combinedTracks.push(t));
                    }

                    // Fallback path: direct video.captureStream() audio track (no createMediaElementSource)
                    if (allowAudio && !hasAudioTrack) {
                        try {
                            const vStream = typeof video.captureStream === "function"
                                ? video.captureStream()
                                : typeof video.mozCaptureStream === "function"
                                    ? video.mozCaptureStream()
                                    : null;
                            if (vStream) {
                                const audioTracks = vStream.getAudioTracks();
                                if (audioTracks.length > 0) {
                                    hasAudioTrack = true;
                                    audioTracks.forEach((t) => combinedTracks.push(t));
                                }
                            }
                        } catch {
                            // Ignore cross/unsupported audio track extraction
                        }
                    }

                    const mimeCandidates = hasAudioTrack
                        ? [
                            "video/webm;codecs=vp8,opus",
                            "video/webm;codecs=vp9,opus",
                            "video/webm",
                            "video/mp4"
                        ]
                        : [
                            "video/webm;codecs=vp8",
                            "video/webm",
                            "video/mp4"
                        ];
                    const mimeType = mimeCandidates.find((m) => MediaRecorder.isTypeSupported(m)) || "";

                    const maxDirectBytes = storageBucketUnavailable ? 35 * 1024 * 1024 : TARGET_COMPRESSED_VIDEO_BYTES;
                    const isWebmAudioMuxable = hasAudioTrack && (!mimeType || mimeType.includes("webm"));
                    if (allowAudio && !isWebmAudioMuxable && file.size <= maxDirectBytes) {
                        settled = true;
                        cleanup();
                        resolve(file);
                        return;
                    }

                    activeStream = new MediaStream(combinedTracks);
                    const maxBpsByMin = Math.floor((MAX_VIDEO_BYTES_PER_MINUTE * 8) / 60);
                    const maxBpsBy50Mb = Math.floor(((TARGET_COMPRESSED_VIDEO_BYTES * 0.94) * 8) / Math.max(1, effectiveDurationSec));
                    const targetTotalBps = Math.max(400_000, Math.min(maxBpsByMin, maxBpsBy50Mb) * bitrateFactor);
                    const audioBitsPerSecond = hasAudioTrack ? 128_000 : 0;
                    const videoBitsPerSecond = Math.max(280_000, Math.round(targetTotalBps - audioBitsPerSecond));

                    const recOptions = mimeType
                        ? (hasAudioTrack
                            ? { mimeType, videoBitsPerSecond, audioBitsPerSecond }
                            : { mimeType, videoBitsPerSecond })
                        : (hasAudioTrack
                            ? { videoBitsPerSecond, audioBitsPerSecond }
                            : { videoBitsPerSecond });
                    recorder = new MediaRecorder(activeStream, recOptions);
                    const chunks = [];
                    recorder.ondataavailable = (ev) => {
                        if (ev.data && ev.data.size > 0) chunks.push(ev.data);
                    };

                    const sampleAudioActivity = () => {
                        if (typeof video.webkitAudioDecodedByteCount === "number") {
                            peakAudioDecodedBytes = Math.max(peakAudioDecodedBytes, video.webkitAudioDecodedByteCount);
                        }
                        if (analyserNode && analyserBuf && !capturedAudioSignal) {
                            analyserNode.getByteTimeDomainData(analyserBuf);
                            for (let k = 0; k < analyserBuf.length; k += 1) {
                                if (Math.abs(analyserBuf[k] - 128) > 1) {
                                    capturedAudioSignal = true;
                                    break;
                                }
                            }
                        }
                    };

                    const finalizeRecordedChunks = () => {
                        if (settled) return;
                        settled = true;
                        sampleAudioActivity();
                        const sourceHasAudio = Boolean(
                            video.mozHasAudio ||
                            (video.audioTracks && video.audioTracks.length > 0) ||
                            peakAudioDecodedBytes > 0
                        );
                        const webAudioDroppedSound = Boolean(
                            allowAudio &&
                            usedWebAudioCapture &&
                            sourceHasAudio &&
                            !capturedAudioSignal
                        );
                        cleanup();

                        if (webAudioDroppedSound) {
                            if (file.size <= maxDirectBytes) {
                                resolve(file);
                                return;
                            }
                            reject(new Error("VIDEO_AUDIO_SILENT"));
                            return;
                        }

                        const outBlob = new Blob(chunks, { type: recorder?.mimeType || "video/webm" });
                        if (outBlob.size === 0) {
                            if (throwOnStall) {
                                reject(new Error("VIDEO_COMPRESSION_FAILED"));
                            } else {
                                resolve(file);
                            }
                        } else if (outBlob.size > file.size && file.size <= maxDirectBytes) {
                            resolve(file);
                        } else {
                            resolve(outBlob);
                        }
                    };

                    recorder.onstop = finalizeRecordedChunks;
                    recorder.onerror = () => {
                        failOrFallback("VIDEO_COMPRESSION_STALLED");
                    };

                    const triggerRecorderStop = () => {
                        if (settled || recorderStopping) return;
                        recorderStopping = true;
                        cancelFrameLoop();
                        try {
                            ctx.drawImage(video, 0, 0, outW, outH);
                        } catch {
                            // Ignore final frame draw error
                        }
                        if (recorder && recorder.state !== "inactive") {
                            try {
                                recorder.stop();
                            } catch {
                                finalizeRecordedChunks();
                                return;
                            }
                            stopFallbackTimer = setTimeout(() => {
                                finalizeRecordedChunks();
                            }, 2000);
                        } else {
                            finalizeRecordedChunks();
                        }
                    };

                    const useVfc = typeof video.requestVideoFrameCallback === "function";
                    const drawFrame = () => {
                        if (settled || recorderStopping) return;
                        if (video.ended) {
                            triggerRecorderStop();
                            return;
                        }
                        if (!video.paused) {
                            ctx.drawImage(video, 0, 0, outW, outH);
                            sampleAudioActivity();
                            if (typeof onCompressProgress === "function" && effectiveDurationSec > 0) {
                                onCompressProgress(Math.min(99, Math.round((video.currentTime / effectiveDurationSec) * 100)));
                            }
                            if (useVfc) {
                                vfcId = video.requestVideoFrameCallback(drawFrame);
                            } else {
                                rafId = requestAnimationFrame(drawFrame);
                            }
                        }
                    };

                    video.onended = triggerRecorderStop;

                    let lastTime = -1;
                    let stallSeconds = 0;
                    watchdogTimer = setInterval(() => {
                        if (settled || recorderStopping) return;
                        sampleAudioActivity();
                        if (video.ended || (effectiveDurationSec > 0 && video.currentTime >= effectiveDurationSec - 0.05 && stallSeconds >= 1)) {
                            triggerRecorderStop();
                            return;
                        }
                        if (video.paused && !video.ended) {
                            video.play().then(drawFrame).catch(() => {});
                        }
                        if (Math.abs(video.currentTime - lastTime) < 0.01) {
                            stallSeconds += 1;
                            if (stallSeconds >= 5) {
                                if (chunks.length > 0 && video.currentTime >= effectiveDurationSec * 0.85) {
                                    triggerRecorderStop();
                                } else {
                                    failOrFallback("VIDEO_COMPRESSION_STALLED");
                                }
                            }
                        } else {
                            lastTime = video.currentTime;
                            stallSeconds = 0;
                        }
                    }, 1000);

                    await video.play();
                    ctx.drawImage(video, 0, 0, outW, outH);
                    recorder.start(250);
                    drawFrame();
                } catch {
                    failOrFallback("VIDEO_COMPRESSION_FAILED");
                }
            };

            wireWebAudioBeforeSrc().finally(() => {
                if (!settled) {
                    video.src = objectUrl;
                }
            });
        });

        if (resultBlob.size > MAX_SINGLE_VIDEO_BYTES) {
            throw new Error("VIDEO_TOO_LONG_TRIM");
        }
        return resultBlob;
    } catch (err) {
        if (err?.message === "VIDEO_TOO_LONG_TRIM") throw err;
        if (throwOnStall) throw err;
        if (file.size > MAX_SINGLE_VIDEO_BYTES) {
            throw new Error("VIDEO_TOO_LONG_TRIM");
        }
        return file;
    }
}

async function compressVideoWithRetry(file, meta, onCompressProgress, stepLabel = "Sending 1/1...", onStatusLabel = null) {
    const maxDirectBytes = storageBucketUnavailable ? 35 * 1024 * 1024 : TARGET_COMPRESSED_VIDEO_BYTES;
    const presets = [
        { maxDim: 1280, maxMinDim: 720, fps: 30, bitrateFactor: 1.0, allowAudio: true, throwOnStall: true },
        { maxDim: 854, maxMinDim: 480, fps: 24, bitrateFactor: 0.72, allowAudio: true, throwOnStall: true },
        { maxDim: 854, maxMinDim: 480, fps: 24, bitrateFactor: 0.58, allowAudio: true, throwOnStall: true }
    ];

    let lastErr = null;
    for (let idx = 0; idx < presets.length; idx += 1) {
        const attempt = idx + 1;
        if (attempt === 3 && file.size <= maxDirectBytes) {
            // Preserve original file + sound if 2 compression attempts stalled and file already fits upload limit
            return file;
        }
        if (attempt > 1) {
            const backoffMs = attempt === 2 ? 600 : 1400;
            if (typeof onStatusLabel === "function") {
                onStatusLabel(`${stepLabel} Retrying compression (${attempt}/3)...`, 10);
            }
            await delayMs(backoffMs);
        }
        try {
            return await compressVideoFile(file, meta, onCompressProgress, presets[idx]);
        } catch (err) {
            lastErr = err;
            if (err?.message === "VIDEO_TOO_LONG_TRIM") {
                throw err;
            }
            if (err?.message === "VIDEO_AUDIO_SILENT" && presets[idx + 1]) {
                presets[idx + 1] = { ...presets[idx + 1], useDirectCaptureStream: true };
            }
        }
    }

    if (file.size <= maxDirectBytes) {
        return file;
    }
    if (file.size > MAX_SINGLE_VIDEO_BYTES) {
        throw new Error("VIDEO_TOO_LONG_TRIM");
    }
    throw lastErr || new Error("VIDEO_COMPRESSION_FAILED");
}

async function prepareImageAttachment(file) {
    if (file.size > MAX_IMAGE_BYTES) {
        showToast("Image must be under 20 MB.");
        if (galleryInput) galleryInput.value = "";
        return;
    }
    try {
        const blob = await compressImageToBlob(file, 1600, 0.82);
        const previewUrl = URL.createObjectURL(blob);
        pendingAttachment = {
            type: "image",
            image: previewUrl,
            imageBlob: blob,
            rawFile: file,
            fileName: file.name,
            fileSize: formatFileSize(file.size)
        };
        showAttachmentPreview();
    } catch {
        showToast("Could not prepare this image.");
    }
}

async function prepareVideoAttachment(file) {
    if (file.size > MAX_SINGLE_VIDEO_BYTES) {
        showToast("Video too long, trim?");
        if (galleryInput) galleryInput.value = "";
        return;
    }
    try {
        const meta = await extractVideoMetaAndThumb(file);
        const previewUrl = URL.createObjectURL(file);
        pendingAttachment = {
            type: "video",
            rawFile: file,
            videoPreviewUrl: previewUrl,
            meta,
            thumb: meta.thumb,
            duration: meta.duration,
            fileName: file.name,
            fileSize: formatFileSize(file.size)
        };
        showAttachmentPreview();
    } catch {
        showToast("Could not prepare this video.");
    }
}

async function mapWithConcurrency(items, concurrency, mapper) {
    const results = new Array(items.length);
    let nextIdx = 0;
    const worker = async () => {
        while (nextIdx < items.length) {
            const i = nextIdx++;
            results[i] = await mapper(items[i], i);
        }
    };
    const count = Math.min(concurrency, items.length);
    await Promise.all(Array.from({ length: count }, worker));
    return results;
}

async function prepareMediaGroupAttachment(files) {
    try {
        const validFiles = [];
        for (const file of files) {
            if (isVideoFile(file) && file.size > MAX_SINGLE_VIDEO_BYTES) {
                showToast("Video too long, trim?");
                if (galleryInput) galleryInput.value = "";
                return;
            }
            if (isImageFile(file) && file.size > MAX_IMAGE_BYTES) {
                showToast(`${file.name} exceeds 20 MB image limit.`);
                continue;
            }
            validFiles.push(file);
        }

        if (validFiles.length === 0) {
            if (galleryInput) galleryInput.value = "";
            return;
        }

        const totalSize = validFiles.reduce((sum, f) => sum + f.size, 0);
        const maxDim = validFiles.length > 4 ? 1080 : 1440;

        // Bound concurrency to 2 decoders so mobile hardware decoders never stall on 5+ videos
        const prepared = await mapWithConcurrency(validFiles, 2, async (file) => {
            if (isVideoFile(file)) {
                const meta = await extractVideoMetaAndThumb(file);
                const objectUrl = URL.createObjectURL(file);
                return {
                    entry: {
                        kind: "video",
                        file,
                        meta,
                        previewUrl: objectUrl,
                        thumb: meta.thumb,
                        duration: meta.duration,
                        fileName: file.name
                    },
                    preview: {
                        kind: "video",
                        url: objectUrl,
                        thumb: meta.thumb,
                        duration: meta.duration,
                        fileName: file.name
                    }
                };
            }
            const imgBlob = await compressImageToBlob(file, maxDim, 0.78);
            const objectUrl = URL.createObjectURL(imgBlob);
            return {
                entry: {
                    kind: "image",
                    file,
                    compressedBlob: imgBlob,
                    previewUrl: objectUrl,
                    fileName: file.name
                },
                preview: {
                    kind: "image",
                    url: objectUrl,
                    fileName: file.name
                }
            };
        });

        const rawEntries = prepared.map((p) => p.entry);
        const previewItems = prepared.map((p) => p.preview);
        const hasVideos = rawEntries.some((entry) => entry.kind === "video");

        if (rawEntries.length === 1) {
            const single = rawEntries[0];
            if (single.kind === "video") {
                pendingAttachment = {
                    type: "video",
                    rawFile: single.file,
                    videoPreviewUrl: single.previewUrl,
                    meta: single.meta,
                    thumb: single.thumb,
                    duration: single.duration,
                    fileName: single.fileName,
                    fileSize: formatFileSize(totalSize)
                };
            } else {
                pendingAttachment = {
                    type: "image",
                    image: single.previewUrl,
                    imageBlob: single.compressedBlob,
                    rawFile: single.file,
                    fileName: single.fileName,
                    fileSize: formatFileSize(totalSize)
                };
            }
        } else if (hasVideos) {
            // Sequential one-by-one queue for video batches (never all at once)
            pendingAttachment = {
                type: "videoBatch",
                entries: rawEntries,
                mediaItems: previewItems,
                fileName: `${rawEntries.length} videos / media selected`,
                fileSize: formatFileSize(totalSize)
            };
        } else {
            pendingAttachment = {
                type: "mediaGroup",
                entries: rawEntries,
                mediaItems: previewItems,
                fileName: `${rawEntries.length} photos`,
                fileSize: formatFileSize(totalSize)
            };
        }
        showAttachmentPreview();
    } catch {
        showToast("Could not prepare selected media.");
    }
}

function prepareFileAttachment(file) {
    if (file.size <= 500 * 1024) {
        const reader = new FileReader();
        reader.onload = (e) => {
            pendingAttachment = {
                type: "file",
                rawFile: file,
                fileName: file.name,
                fileSize: formatFileSize(file.size),
                fileData: e.target.result
            };
            showAttachmentPreview();
        };
        reader.onerror = () => showToast("Could not read this file.");
        reader.readAsDataURL(file);
        return;
    }

    pendingAttachment = {
        type: "file",
        rawFile: file,
        fileName: file.name,
        fileSize: formatFileSize(file.size)
    };
    showAttachmentPreview();
}

function showAttachmentPreview() {
    if (!attachmentPreview || !pendingAttachment) return;
    if (attachmentPreviewContent) {
        if (pendingAttachment.type === "image") {
            attachmentPreviewContent.innerHTML = `<img src="${escapeHTML(pendingAttachment.image)}" alt="Selected image" class="attachmentPreviewImage">`;
        } else if (pendingAttachment.type === "video") {
            const vSrc = pendingAttachment.videoPreviewUrl || pendingAttachment.video || "";
            attachmentPreviewContent.innerHTML = `<video src="${escapeHTML(vSrc)}" poster="${escapeHTML(pendingAttachment.thumb || "")}" controls playsinline class="attachmentPreviewImage"></video>`;
        } else if (pendingAttachment.type === "mediaGroup" || pendingAttachment.type === "videoBatch") {
            const items = pendingAttachment.mediaItems.slice(0, 4);
            const overflow = Math.max(0, pendingAttachment.mediaItems.length - 4);
            attachmentPreviewContent.innerHTML = `<div class="attachmentPreviewGrid">${items.map((item, i) => {
                const src = item.thumb || item.url;
                const badge = item.kind === "video"
                    ? `<span class="mediaVideoDuration">${escapeHTML(item.duration || "0:00")}</span>`
                    : "";
                const over = i === 3 && overflow > 0
                    ? `<div class="mediaOverflowOverlay">+${overflow}</div>`
                    : "";
                return `<div class="attachmentPreviewCell"><img src="${escapeHTML(src)}" alt="Preview">${badge}${over}</div>`;
            }).join("")}</div>`;
        } else {
            attachmentPreviewContent.innerHTML = `<div class="attachmentFileIcon">📄</div>`;
        }
    }
    if (attachmentFileName) attachmentFileName.textContent = pendingAttachment.fileName || "";
    if (attachmentFileSize) attachmentFileSize.textContent = pendingAttachment.fileSize || "";
    if (uploadLimitsHint) {
        const isVideo = pendingAttachment.type === "video" ||
            (Array.isArray(pendingAttachment.entries) && pendingAttachment.entries.some((e) => e.kind === "video"));
        if (storageBucketUnavailable && isVideo) {
            uploadLimitsHint.textContent = "Cloud Storage not enabled: Videos capped at 35 MB (Firestore fallback). Enable Build → Storage in Firebase Console for 200 MB.";
            uploadLimitsHint.classList.add("is-warning");
        } else {
            uploadLimitsHint.textContent = storageBucketUnavailable
                ? "Images: 20 MB • Videos: 35 MB max (enable Cloud Storage for 200 MB)"
                : "Images: 20 MB • Videos: 200 MB max (auto-compressed to 720p)";
            uploadLimitsHint.classList.toggle("is-warning", false);
        }
    }
    if (attachmentCaption) {
        attachmentCaption.value = "";
        attachmentCaption.style.display = pendingAttachment.type === "file" ? "none" : "block";
    }
    if (viewOnceCheck) viewOnceCheck.checked = false;
    if (viewOnceOptionRow) {
        viewOnceOptionRow.style.display =
            pendingAttachment.type === "image" || pendingAttachment.type === "file" ? "flex" : "none";
    }
    attachmentPreview.classList.add("show");
}

function revokeAttachmentUrls(att) {
    if (!att) return;
    if (att.image && att.image.startsWith("blob:")) {
        URL.revokeObjectURL(att.image);
    }
    if (att.videoPreviewUrl) {
        URL.revokeObjectURL(att.videoPreviewUrl);
    }
    if (Array.isArray(att.entries)) {
        att.entries.forEach((entry) => {
            if (entry.previewUrl) URL.revokeObjectURL(entry.previewUrl);
        });
    }
}

function closeAttachmentPreviewBox(keepMediaUrls = false) {
    attachmentPreview?.classList.remove("show");
    if (attachmentCaption) attachmentCaption.value = "";
    if (!keepMediaUrls) {
        revokeAttachmentUrls(pendingAttachment);
    }
    pendingAttachment = null;
}

if (cancelAttachment) cancelAttachment.onclick = () => closeAttachmentPreviewBox(false);
if (closeAttachmentPreview) closeAttachmentPreview.onclick = () => closeAttachmentPreviewBox(false);

function buildReplyFields() {
    if (!replyingTo) return {};
    const fields = {
        replyTo: replyingTo.id,
        replyText: replyingTo.preview
    };
    if (replyingTo.senderName) fields.replySenderName = replyingTo.senderName;
    if (replyingTo.mediaType) fields.replyMediaType = replyingTo.mediaType;
    if (replyingTo.thumb) fields.replyThumb = replyingTo.thumb;
    return fields;
}

function createUploadSessionFromPending(pendingAtt, caption, replyFields) {
    const entries = pendingAtt.type === "videoBatch"
        ? (pendingAtt.entries || [])
        : [
            {
                kind: "video",
                file: pendingAtt.rawFile,
                meta: pendingAtt.meta,
                thumb: pendingAtt.thumb,
                duration: pendingAtt.duration,
                fileName: pendingAtt.fileName
            }
        ];

    return {
        id: `session_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        attachment: pendingAtt,
        caption,
        replyFields,
        targetChatId: chatId,
        targetPartnerUid: partnerInfo.uid,
        cumulativeVideoBytes: 0,
        lastPct: 5,
        items: entries.map((entry, idx) => ({
            index: idx,
            kind: entry.kind,
            entry,
            status: "pending",
            compressedBlob: null,
            messageId: "",
            uploadedChunks: new Set(),
            totalChunks: 0,
            needsServerSync: false
        }))
    };
}

function dismissPausedUploadSession() {
    if (pausedUploadSession?.attachment) {
        revokeAttachmentUrls(pausedUploadSession.attachment);
    }
    pausedUploadSession = null;
    setMediaUploadProgress(false);
}

async function runVideoUploadSession(session) {
    if (!session || activeUploadRunning) return;
    activeUploadRunning = true;
    pausedUploadSession = null;

    const queue = session.items || [];
    const total = queue.length;
    const compressionJobs = new Map();

    const startCompressionJob = (idx, reportProgress = false) => {
        if (idx < 0 || idx >= total) return null;
        const segment = queue[idx];
        if (!segment || segment.kind !== "video" || segment.status === "sent") return null;
        if (segment.compressedBlob) return Promise.resolve(segment.compressedBlob);
        if (compressionJobs.has(idx)) return compressionJobs.get(idx);

        const stepLabel = `Sending ${idx + 1}/${total}...`;
        const job = compressVideoWithRetry(
            segment.entry.file,
            segment.entry.meta,
            reportProgress
                ? (pct) => {
                    const mappedPct = Math.round(pct * 0.45);
                    session.lastPct = mappedPct;
                    setMediaUploadProgress(true, `${stepLabel} Compressing (720p)`, mappedPct);
                }
                : undefined,
            stepLabel,
            reportProgress
                ? (statusText, pctVal) => {
                    session.lastPct = pctVal;
                    setMediaUploadProgress(true, statusText, pctVal);
                }
                : null
        ).then((blob) => {
            segment.compressedBlob = blob;
            return blob;
        });
        compressionJobs.set(idx, job);
        return job;
    };

    try {
        for (let i = 0; i < total; i += 1) {
            const segment = queue[i];
            if (!segment || segment.status === "sent") continue;
            const entry = segment.entry;
            const stepLabel = `Sending ${i + 1}/${total}...`;

            if (segment.kind === "video") {
                let compressedBlob = segment.compressedBlob;
                if (!compressedBlob) {
                    session.lastPct = 5;
                    setMediaUploadProgress(true, `${stepLabel} Preparing video`, 5);
                    try {
                        compressedBlob = await startCompressionJob(i, true);
                    } catch (vidErr) {
                        if (vidErr?.message === "VIDEO_TOO_LONG_TRIM") {
                            showToast("Video too long, trim?");
                            pausedUploadSession = null;
                            revokeAttachmentUrls(session.attachment);
                            setMediaUploadProgress(false);
                            return;
                        }
                        throw Object.assign(vidErr instanceof Error ? vidErr : new Error("Compression failed"), {
                            failedIndex: i,
                            stage: "compression"
                        });
                    }
                }

                if (compressedBlob.size > MAX_SINGLE_VIDEO_BYTES || session.cumulativeVideoBytes + compressedBlob.size > MAX_VIDEO_BATCH_TOTAL_BYTES) {
                    showToast("Video too long, trim?");
                    pausedUploadSession = null;
                    revokeAttachmentUrls(session.attachment);
                    setMediaUploadProgress(false);
                    return;
                }

                // Pre-compress next pending video in queue while current video uploads
                for (let nextIdx = i + 1; nextIdx < total; nextIdx += 1) {
                    if (queue[nextIdx].kind === "video" && queue[nextIdx].status !== "sent" && !queue[nextIdx].compressedBlob) {
                        startCompressionJob(nextIdx, false)?.catch(() => {});
                        break;
                    }
                }

                if (!segment.messageId) {
                    segment.messageId = doc(collection(db, "chats", session.targetChatId, "messages")).id;
                }

                const resumePct = segment.totalChunks > 0
                    ? 45 + Math.round((segment.uploadedChunks.size / segment.totalChunks) * 55)
                    : 46;
                session.lastPct = resumePct;
                setMediaUploadProgress(true, `${stepLabel} Uploading...`, resumePct);

                let videoUrl;
                try {
                    videoUrl = await uploadMediaBlobWithRetry(
                        compressedBlob,
                        "videos",
                        entry.fileName,
                        (pct) => {
                            const mapped = 45 + Math.round(pct * 0.55);
                            session.lastPct = mapped;
                            setMediaUploadProgress(true, `${stepLabel} Uploading...`, mapped);
                        },
                        segment.messageId,
                        "",
                        segment
                    );
                } catch (upErr) {
                    throw Object.assign(upErr instanceof Error ? upErr : new Error("Upload failed"), {
                        failedIndex: i,
                        stage: "upload"
                    });
                }

                const safeThumb = entry.thumb && entry.thumb.length <= 280000 ? entry.thumb : "";
                const msgPayload = {
                    type: "video",
                    mode: "data",
                    video: videoUrl,
                    fileName: String(entry.fileName || "video.mp4").slice(0, 180),
                    fileSize: formatFileSize(compressedBlob.size),
                    ...(safeThumb ? { thumb: safeThumb } : {}),
                    ...(entry.duration ? { duration: String(entry.duration).slice(0, 24) } : {}),
                    ...(i === 0 && session.caption ? { text: session.caption } : {}),
                    ...(i === 0 ? session.replyFields : {})
                };
                await persistMessageToChat(session.targetChatId, msgPayload, session.targetPartnerUid, segment.messageId);
                session.cumulativeVideoBytes += compressedBlob.size;
                segment.status = "sent";
                segment.compressedBlob = null;
            } else {
                session.lastPct = 25;
                setMediaUploadProgress(true, `${stepLabel} Uploading...`, 25);
                const imgBlob = entry.compressedBlob || dataUrlToBlob(entry.compressed);
                if (!segment.messageId) {
                    segment.messageId = doc(collection(db, "chats", session.targetChatId, "messages")).id;
                }
                let imgUrl;
                try {
                    imgUrl = await uploadMediaBlobWithRetry(
                        imgBlob,
                        "images",
                        entry.fileName,
                        (pct) => {
                            const mapped = 25 + Math.round(pct * 0.75);
                            session.lastPct = mapped;
                            setMediaUploadProgress(true, `${stepLabel} Uploading...`, mapped);
                        },
                        segment.messageId,
                        "",
                        segment
                    );
                } catch (upErr) {
                    throw Object.assign(upErr instanceof Error ? upErr : new Error("Upload failed"), {
                        failedIndex: i,
                        stage: "upload"
                    });
                }
                const msgPayload = {
                    type: "image",
                    mode: "data",
                    image: imgUrl,
                    fileName: String(entry.fileName || "image.jpg").slice(0, 180),
                    fileSize: formatFileSize(entry.file?.size || imgBlob.size),
                    ...(i === 0 && session.caption ? { text: session.caption } : {}),
                    ...(i === 0 ? session.replyFields : {})
                };
                await persistMessageToChat(session.targetChatId, msgPayload, session.targetPartnerUid, segment.messageId);
                segment.status = "sent";
            }
        }

        // All items completed cleanly
        pausedUploadSession = null;
        revokeAttachmentUrls(session.attachment);
        setMediaUploadProgress(false);
    } catch (err) {
        try {
            handleFirestoreError(err, OperationType.CREATE, `chats/${session.targetChatId}/messages`);
        } catch {
            // Structured error already logged
        }
        if (err?.message === "STORAGE_CHUNK_LIMIT") {
            pausedUploadSession = null;
            revokeAttachmentUrls(session.attachment);
            setMediaUploadProgress(true, "Over 35 MB — trim or enable Cloud Storage", 100, {
                isError: true,
                showResume: false,
                showStorageGuide: true
            });
            if (mediaUploadDismissBtn) mediaUploadDismissBtn.hidden = false;
            showToast("Video is over 35 MB without Cloud Storage. Trim shorter or enable Firebase Storage.");
            return;
        }

        const failedIdx = Number.isInteger(err?.failedIndex)
            ? err.failedIndex
            : Math.max(0, queue.findIndex((it) => it.status !== "sent"));
        const failedSegment = queue[failedIdx];
        if (failedSegment) {
            failedSegment.status = "failed";
            failedSegment.needsServerSync = true;
        }
        pausedUploadSession = session;

        const remainingItems = queue.filter((it) => it.status !== "sent").length;
        const remainingChunks = failedSegment && failedSegment.totalChunks > 0
            ? Math.max(0, failedSegment.totalChunks - failedSegment.uploadedChunks.size)
            : 0;
        const pauseLabel = err?.stage === "compression"
            ? `Stopped on ${failedIdx + 1}/${total} (compression stalled) — Tap Resume`
            : remainingChunks > 0
                ? `Stopped on ${failedIdx + 1}/${total} (${remainingChunks} chunk${remainingChunks === 1 ? "" : "s"} left) — Tap Resume`
                : `Stopped (${remainingItems} remaining) — Tap Resume`;

        setMediaUploadProgress(true, pauseLabel, session.lastPct || 45, {
            isError: true,
            showResume: true,
            resumeLabel: "Resume"
        });
        showToast("Upload paused. Tap Resume to retry remaining segments.");
    } finally {
        activeUploadRunning = false;
    }
}

if (mediaUploadResumeBtn) {
    mediaUploadResumeBtn.addEventListener("click", () => {
        if (!pausedUploadSession || activeUploadRunning) return;
        unlockCompressionAudioContext();
        runVideoUploadSession(pausedUploadSession);
    });
}

if (mediaUploadDismissBtn) {
    mediaUploadDismissBtn.addEventListener("click", () => {
        if (activeUploadRunning) return;
        dismissPausedUploadSession();
    });
}

if (sendAttachment) {
    sendAttachment.addEventListener("click", async (e) => {
        e.preventDefault();
        if (!pendingAttachment || !currentUser) return;
        if (isTextMode()) {
            blockMediaInSmsMode(e);
            closeAttachmentPreviewBox(false);
            return;
        }
        unlockCompressionAudioContext();

        if (pausedUploadSession && !activeUploadRunning) {
            dismissPausedUploadSession();
        }

        const currentPending = pendingAttachment;
        const allowViewOnce = currentPending.type === "image" || currentPending.type === "file";
        const isViewOnce = Boolean(allowViewOnce && viewOnceCheck && viewOnceCheck.checked);
        const caption = attachmentCaption ? attachmentCaption.value.trim() : "";
        const replyFields = buildReplyFields();

        closeAttachmentPreviewBox(true);
        if (galleryInput) galleryInput.value = "";
        if (fileInput) fileInput.value = "";
        if (cameraInput) cameraInput.value = "";
        cancelReply();

        if (currentPending.type === "videoBatch" || currentPending.type === "video") {
            const session = createUploadSessionFromPending(currentPending, caption, replyFields);
            await runVideoUploadSession(session);
            return;
        }

        try {
            if (currentPending.type === "mediaGroup") {
                const entries = (currentPending.entries || []).slice(0, 12);
                const blobs = entries.map((entry) => entry.compressedBlob || dataUrlToBlob(entry.compressed));
                const totalBytes = Math.max(1, blobs.reduce((sum, b) => sum + b.size, 0));
                const uploadedBytes = new Array(entries.length).fill(0);
                setMediaUploadProgress(true, `Sending ${entries.length} photos...`, 8);

                const msgRef = doc(collection(db, "chats", chatId, "messages"));
                const uploadedItems = await Promise.all(
                    entries.map(async (entry, idx) => {
                        const imgBlob = blobs[idx];
                        const resumeState = { uploadedChunks: new Set(), totalChunks: 0, needsServerSync: false };
                        const url = await uploadMediaBlobWithRetry(imgBlob, "images", entry.fileName, (_pct, bytesTransferred) => {
                            uploadedBytes[idx] = Number(bytesTransferred || 0);
                            const sumLoaded = uploadedBytes.reduce((a, b) => a + b, 0);
                            const overallPct = Math.max(8, Math.min(99, Math.round((sumLoaded / totalBytes) * 100)));
                            setMediaUploadProgress(true, `Sending ${entries.length} photos...`, overallPct);
                        }, msgRef.id, `p${idx}_`, resumeState);
                        return {
                            kind: "image",
                            url,
                            fileName: String(entry.fileName || "image.jpg").slice(0, 180)
                        };
                    })
                );

                const payload = {
                    type: "mediaGroup",
                    mode: "data",
                    mediaItems: uploadedItems,
                    fileName: `${uploadedItems.length} photos`,
                    fileSize: currentPending.fileSize || "",
                    ...(caption ? { text: caption } : {}),
                    ...replyFields
                };
                await persistMessageToChat(chatId, payload, partnerInfo.uid, msgRef.id);
            } else if (currentPending.type === "image") {
                setMediaUploadProgress(true, "Sending image...", 20);
                const imgBlob = currentPending.imageBlob || dataUrlToBlob(currentPending.image);
                const msgRef = doc(collection(db, "chats", chatId, "messages"));
                const resumeState = { uploadedChunks: new Set(), totalChunks: 0, needsServerSync: false };
                const imageUrl = imgBlob.size > 480 * 1024
                    ? await uploadMediaBlobWithRetry(imgBlob, "images", currentPending.fileName, (pct) => {
                        setMediaUploadProgress(true, "Sending image...", 20 + Math.round(pct * 0.8));
                    }, msgRef.id, "", resumeState)
                    : await readFileAsDataUrl(imgBlob);

                const payload = {
                    type: isViewOnce ? "viewOnce" : "image",
                    mode: "data",
                    image: imageUrl,
                    fileName: String(currentPending.fileName || "image.jpg").slice(0, 180),
                    fileSize: currentPending.fileSize || "",
                    ...(isViewOnce ? { opened: false } : {}),
                    ...(caption ? { text: caption } : {}),
                    ...replyFields
                };
                await persistMessageToChat(chatId, payload, partnerInfo.uid, msgRef.id);
            } else {
                setMediaUploadProgress(true, "Sending file...", 20);
                const msgRef = doc(collection(db, "chats", chatId, "messages"));
                const resumeState = { uploadedChunks: new Set(), totalChunks: 0, needsServerSync: false };
                const fileDataUrl = currentPending.fileData
                    ? currentPending.fileData
                    : await uploadMediaBlobWithRetry(currentPending.rawFile, "files", currentPending.fileName, (pct) => {
                        setMediaUploadProgress(true, "Sending file...", 20 + Math.round(pct * 0.8));
                    }, msgRef.id, "", resumeState);

                const payload = {
                    type: isViewOnce ? "viewOnce" : "file",
                    mode: "data",
                    fileData: fileDataUrl,
                    fileName: String(currentPending.fileName || "file").slice(0, 180),
                    fileSize: currentPending.fileSize || "",
                    ...(isViewOnce ? { opened: false } : {}),
                    ...replyFields
                };
                await persistMessageToChat(chatId, payload, partnerInfo.uid, msgRef.id);
            }
        } catch (err) {
            try {
                handleFirestoreError(err, OperationType.CREATE, `chats/${chatId}/messages`);
            } catch {
                // Structured error already logged
            }
            if (err?.message === "VIDEO_TOO_LONG_TRIM") {
                showToast("Video too long, trim?");
            } else if (err?.message === "STORAGE_CHUNK_LIMIT") {
                showToast("Video is over 35 MB without Cloud Storage. Trim shorter or enable Firebase Storage.");
            } else {
                showToast("Failed to send attachment. Check connection and retry.");
            }
        } finally {
            revokeAttachmentUrls(currentPending);
            setMediaUploadProgress(false);
        }
    });
}

// =========================================================
// IMAGE, MEDIA GROUP & VIEW ONCE VIEWERS
// =========================================================
function ensureViewerStyles() {
    if (document.getElementById("imgViewerStyle")) return;
    const st = document.createElement("style");
    st.id = "imgViewerStyle";
    st.textContent = `
        .imageViewer{position:fixed;inset:0;z-index:99999;background:rgba(0,0,0,.96);display:flex;flex-direction:column;align-items:center;justify-content:center;opacity:0;transition:.22s}
        .imageViewer.show{opacity:1}
        .imageViewerTop{position:absolute;top:0;left:0;right:0;display:flex;align-items:center;justify-content:space-between;gap:10px;padding:14px;z-index:5}
        .imageViewerCounter{color:rgba(255,255,255,.85);font-size:13px;font-weight:600;padding-left:6px}
        .imageViewerTopActions{display:flex;gap:10px}
        .imageViewerClose,.imageViewerDownload{width:40px;height:40px;border-radius:50%;border:none;background:rgba(255,255,255,.15);color:#fff;font-size:18px;cursor:pointer;display:flex;align-items:center;justify-content:center;text-decoration:none}
        .imageViewerBox{position:relative;width:100%;height:100%;display:flex;align-items:center;justify-content:center;padding:60px 10px 90px}
        .imageViewerImage{max-width:100%;max-height:100%;object-fit:contain;border-radius:10px}
        .imageViewerNavBtn{position:absolute;top:50%;transform:translateY(-50%);width:42px;height:42px;border-radius:50%;border:none;background:rgba(255,255,255,.18);color:#fff;font-size:20px;cursor:pointer;display:flex;align-items:center;justify-content:center;z-index:6}
        .imageViewerNavBtn.prev{left:12px}
        .imageViewerNavBtn.next{right:12px}
        .imageViewerBottom{position:absolute;bottom:0;left:0;right:0;display:flex;justify-content:center;gap:22px;padding:18px;background:linear-gradient(to top,rgba(0,0,0,.7),transparent);z-index:5}
        .ivBtn{display:flex;flex-direction:column;align-items:center;gap:4px;background:none;border:none;color:#fff;font-size:12px;cursor:pointer}
        .ivBtn span:first-child{width:52px;height:52px;border-radius:50%;background:rgba(255,255,255,.15);display:flex;align-items:center;justify-content:center;font-size:22px}
    `;
    document.head.appendChild(st);
}

function openMediaGroupViewer(index, startIndex = 0) {
    const msg = chatHistory[index];
    if (!msg) return;

    const items = msg.type === "mediaGroup" && Array.isArray(msg.mediaItems)
        ? msg.mediaItems
        : msg.type === "video"
            ? [{ kind: "video", url: msg.video || "", thumb: msg.thumb || "", duration: msg.duration || "0:00", fileName: msg.fileName || "video.mp4" }]
            : msg.image
                ? [{ kind: "image", url: msg.image, fileName: msg.fileName || "aizerchat-image.jpg" }]
                : [];

    if (items.length === 0) return;

    const old = document.getElementById("imageViewer");
    if (old) old.remove();
    ensureViewerStyles();

    let currentIdx = Math.max(0, Math.min(startIndex, items.length - 1));
    const viewer = document.createElement("div");
    viewer.id = "imageViewer";
    viewer.className = "imageViewer";

    const renderCurrent = () => {
        const item = items[currentIdx];
        const isChunked = isChunkedMediaUrl(item.url);
        const directUrl = isChunked ? (resolvedChunkMediaCache.get(item.url) || "") : item.url;
        const mediaMarkup = item.kind === "video"
            ? `<video src="${escapeHTML(directUrl)}" poster="${escapeHTML(item.thumb || "")}" controls ${directUrl ? "autoplay" : ""} playsinline class="imageViewerImage"></video>`
            : `<img src="${escapeHTML(directUrl)}" class="imageViewerImage" alt="Shared media">`;
        const navMarkup = items.length > 1
            ? `<button class="imageViewerNavBtn prev" type="button" aria-label="Previous">‹</button><button class="imageViewerNavBtn next" type="button" aria-label="Next">›</button>`
            : "";

        viewer.innerHTML = `
            <div class="imageViewerTop">
                <span class="imageViewerCounter">${items.length > 1 ? `${currentIdx + 1} / ${items.length}` : ""}</span>
                <div class="imageViewerTopActions">
                    <a class="imageViewerDownload" href="${escapeHTML(directUrl || "#")}" download="${escapeHTML(item.fileName || "aizerchat-media")}" aria-label="Download" title="Download">⬇</a>
                    <button class="imageViewerClose" type="button" aria-label="Close">✕</button>
                </div>
            </div>
            <div class="imageViewerBox">
                ${navMarkup}
                ${mediaMarkup}
            </div>
            <div class="imageViewerBottom">
                <button class="ivBtn" data-act="react" type="button"><span>😊</span><b>React</b></button>
                <button class="ivBtn" data-act="reply" type="button"><span>↩️</span><b>Reply</b></button>
                <button class="ivBtn" data-act="forward" type="button"><span>↗️</span><b>Forward</b></button>
            </div>
        `;

        const activeMediaEl = viewer.querySelector(".imageViewerImage");
        if (item.kind === "video" && activeMediaEl) {
            activeMediaEl.muted = false;
            activeMediaEl.volume = 1;
            if (directUrl && typeof activeMediaEl.play === "function") {
                activeMediaEl.play().catch(() => {});
            }
        }

        if (isChunked && !directUrl) {
            const targetIdx = currentIdx;
            resolveChunkedMediaUrl(item.url).then((resolved) => {
                if (!resolved || !document.body.contains(viewer) || currentIdx !== targetIdx) return;
                const mediaEl = viewer.querySelector(".imageViewerImage");
                if (mediaEl) {
                    mediaEl.src = resolved;
                    if (item.kind === "video") {
                        mediaEl.muted = false;
                        mediaEl.volume = 1;
                        if (typeof mediaEl.play === "function") {
                            mediaEl.play().catch(() => {});
                        }
                    }
                }
                const dlEl = viewer.querySelector(".imageViewerDownload");
                if (dlEl) dlEl.href = resolved;
            }).catch(() => {});
        }

        viewer.querySelector(".imageViewerClose").onclick = close;
        const prevBtn = viewer.querySelector(".imageViewerNavBtn.prev");
        const nextBtn = viewer.querySelector(".imageViewerNavBtn.next");
        if (prevBtn) {
            prevBtn.onclick = (e) => {
                e.stopPropagation();
                currentIdx = (currentIdx - 1 + items.length) % items.length;
                renderCurrent();
            };
        }
        if (nextBtn) {
            nextBtn.onclick = (e) => {
                e.stopPropagation();
                currentIdx = (currentIdx + 1) % items.length;
                renderCurrent();
            };
        }
        viewer.querySelectorAll("[data-act]").forEach((btn) => {
            btn.addEventListener("click", (e) => {
                e.stopPropagation();
                const act = btn.getAttribute("data-act");
                close();
                if (act === "react") openReactionPicker(index);
                if (act === "reply") startReply(index);
                if (act === "forward") openForward(index);
            });
        });
    };

    const onKey = (e) => {
        if (e.key === "Escape") close();
        if (e.key === "ArrowLeft" && items.length > 1) {
            currentIdx = (currentIdx - 1 + items.length) % items.length;
            renderCurrent();
        }
        if (e.key === "ArrowRight" && items.length > 1) {
            currentIdx = (currentIdx + 1) % items.length;
            renderCurrent();
        }
    };
    const close = () => {
        document.removeEventListener("keydown", onKey);
        viewer.remove();
    };

    document.body.appendChild(viewer);
    renderCurrent();
    requestAnimationFrame(() => viewer.classList.add("show"));
    document.addEventListener("keydown", onKey);
    viewer.addEventListener("click", (e) => {
        if (e.target === viewer || e.target.classList.contains("imageViewerBox")) close();
    });
}

function openImagePreview(index, fromProfile = false) {
    const msg = chatHistory[index];
    if (!msg || !msg.image) return;
    if (!fromProfile) {
        openMediaGroupViewer(index, 0);
        return;
    }
    const old = document.getElementById("imageViewer");
    if (old) old.remove();
    ensureViewerStyles();

    const viewer = document.createElement("div");
    viewer.id = "imageViewer";
    viewer.className = "imageViewer";
    viewer.innerHTML = `
        <div class="imageViewerTop">
            <span class="imageViewerCounter"></span>
            <div class="imageViewerTopActions">
                <a class="imageViewerDownload" href="${escapeHTML(msg.image)}" download="${escapeHTML(msg.fileName || "aizerchat-image.jpg")}" aria-label="Download image" title="Download">⬇</a>
                <button class="imageViewerClose" type="button" aria-label="Close image">✕</button>
            </div>
        </div>
        <div class="imageViewerBox">
            <img src="${escapeHTML(msg.image)}" class="imageViewerImage" alt="Shared image">
        </div>
    `;
    document.body.appendChild(viewer);
    requestAnimationFrame(() => viewer.classList.add("show"));

    const onEsc = (e) => {
        if (e.key === "Escape") close();
    };
    const close = () => {
        document.removeEventListener("keydown", onEsc);
        viewer.remove();
    };
    document.addEventListener("keydown", onEsc);
    viewer.querySelector(".imageViewerClose").onclick = close;
    viewer.addEventListener("click", (e) => {
        if (e.target === viewer || e.target.classList.contains("imageViewerBox")) close();
    });
}

async function openViewOnce(index) {
    const msg = chatHistory[index];
    if (!msg || msg.type !== "viewOnce" || msg.opened) return;

    await updateDoc(doc(db, "chats", chatId, "messages", msg.id), { opened: true }).catch(() => {});

    const viewer = document.createElement("div");
    viewer.className = "imageViewer show viewOnceProtectedViewer";
    viewer.style.cssText = "position:fixed;inset:0;z-index:99999;background:rgba(0,0,0,.97);display:flex;flex-direction:column;align-items:center;justify-content:center;";
    viewer.innerHTML = `
        <div class="viewOncePrivacyShield">View Once hidden for privacy</div>
        <button class="imageViewerClose" style="position:absolute;top:16px;right:16px;width:40px;height:40px;border-radius:50%;border:none;background:rgba(255,255,255,.15);color:#fff;font-size:20px;z-index:25;" type="button" aria-label="Close View Once">✕</button>
        ${msg.image
            ? `<img src="${escapeHTML(msg.image)}" alt="View Once photo" draggable="false" style="max-width:92%;max-height:80vh;border-radius:12px;">`
            : `<div style="color:#fff;text-align:center;">📄<br><small>View Once File</small></div>`
        }
        <div style="position:absolute;bottom:22px;color:rgba(255,255,255,.65);font-size:12px;">🔒 Screenshots blocked • View Once</div>
    `;

    const preventContext = (e) => e.preventDefault();
    const blockCaptureKeys = (e) => {
        const key = String(e.key || "").toLowerCase();
        if (
            key === "printscreen" ||
            ((e.ctrlKey || e.metaKey) && (key === "s" || key === "p" || key === "u")) ||
            ((e.ctrlKey || e.metaKey) && e.shiftKey && ["s", "3", "4", "5"].includes(key))
        ) {
            e.preventDefault();
            viewer.classList.add("is-blurred");
            showToast("Screenshots are blocked for View Once media.");
            setTimeout(() => viewer.classList.remove("is-blurred"), 1200);
        }
        if (key === "escape") cleanup();
    };
    const onBlurOrHidden = () => {
        if (document.hidden || !document.hasFocus()) {
            viewer.classList.add("is-blurred");
        } else {
            viewer.classList.remove("is-blurred");
        }
    };

    const cleanup = () => {
        document.removeEventListener("keydown", blockCaptureKeys);
        window.removeEventListener("blur", onBlurOrHidden);
        window.removeEventListener("focus", onBlurOrHidden);
        document.removeEventListener("visibilitychange", onBlurOrHidden);
        viewer.remove();
    };

    viewer.addEventListener("contextmenu", preventContext);
    viewer.addEventListener("dragstart", preventContext);
    document.addEventListener("keydown", blockCaptureKeys);
    window.addEventListener("blur", onBlurOrHidden);
    window.addEventListener("focus", onBlurOrHidden);
    document.addEventListener("visibilitychange", onBlurOrHidden);

    document.body.appendChild(viewer);
    viewer.querySelector(".imageViewerClose").onclick = cleanup;
}

// =========================================================
// VOICE RECORDING & PLAYBACK (DATA MODE)
// =========================================================
function setVoiceRecordingBarVisible(visible) {
    if (voiceRecordingBarEl) voiceRecordingBarEl.hidden = !visible;
    if (messageBarEl) messageBarEl.style.display = visible ? "none" : "";
}

function getVoiceRecordingElapsedMs() {
    if (!voiceRecording) return 0;
    if (voiceRecPaused) return voiceRecAccumMs;
    return voiceRecAccumMs + Math.max(0, Date.now() - voiceRecordingStart);
}

function updateVoiceRecordingTimerUI() {
    if (!voiceRecTimerEl) return;
    const sec = Math.floor(getVoiceRecordingElapsedMs() / 1000);
    voiceRecTimerEl.textContent = `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, "0")}`;
}

function syncVoicePauseBtnUI() {
    if (!voicePauseResumeBtn) return;
    voicePauseResumeBtn.classList.toggle("is-paused", voiceRecPaused);
    voicePauseResumeBtn.setAttribute("aria-label", voiceRecPaused ? "Resume recording" : "Pause recording");
    voicePauseResumeBtn.title = voiceRecPaused ? "Resume recording" : "Pause recording";
    voicePauseResumeBtn.innerHTML = voiceRecPaused
        ? `<svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 14a3 3 0 0 0 3-3V6a3 3 0 0 0-6 0v5a3 3 0 0 0 3 3zm5-3a1 1 0 1 0-2 0 3 3 0 0 1-6 0 1 1 0 1 0-2 0 5 5 0 0 0 4 4.9V19H9a1 1 0 1 0 0 2h6a1 1 0 1 0 0-2h-2v-3.1A5 5 0 0 0 17 11z"/></svg>`
        : `<svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><rect x="6" y="4" width="4" height="16" rx="1.5"/><rect x="14" y="4" width="4" height="16" rx="1.5"/></svg>`;
    if (voiceRecWaveformEl) {
        voiceRecWaveformEl.classList.toggle("is-paused", voiceRecPaused);
    }
}

function renderVoiceRecWaveformBars() {
    if (!voiceRecWaveformEl) return;
    if (voiceRecWaveformEl.childElementCount !== VOICE_REC_BAR_COUNT) {
        voiceRecWaveformEl.innerHTML = Array.from({ length: VOICE_REC_BAR_COUNT })
            .map(() => `<span style="height:4px"></span>`)
            .join("");
    }
    const spans = voiceRecWaveformEl.querySelectorAll("span");
    for (let i = 0; i < spans.length; i += 1) {
        const h = voiceRecBars[i] ?? 4;
        spans[i].style.height = `${h}px`;
    }
}

function stopVoiceRecAnalyser() {
    if (voiceRecRafId) {
        cancelAnimationFrame(voiceRecRafId);
        voiceRecRafId = 0;
    }
    try {
        voiceRecSourceNode?.disconnect();
        voiceRecAnalyser?.disconnect();
    } catch {
        // Ignore audio graph cleanup errors
    }
    voiceRecSourceNode = null;
    voiceRecAnalyser = null;
    voiceRecTimeData = null;
}

function startVoiceRecAnalyser(stream) {
    stopVoiceRecAnalyser();
    voiceRecBars = Array.from({ length: VOICE_REC_BAR_COUNT }, () => 4);
    voiceRecLastSampleMs = 0;
    renderVoiceRecWaveformBars();

    const audioCtx = unlockCompressionAudioContext();
    if (!audioCtx) return;
    try {
        if (audioCtx.state === "suspended") {
            audioCtx.resume().catch(() => {});
        }
        voiceRecSourceNode = audioCtx.createMediaStreamSource(stream);
        voiceRecAnalyser = audioCtx.createAnalyser();
        voiceRecAnalyser.fftSize = 256;
        voiceRecTimeData = new Uint8Array(voiceRecAnalyser.fftSize);
        voiceRecSourceNode.connect(voiceRecAnalyser);
    } catch {
        stopVoiceRecAnalyser();
        return;
    }

    const tickRecWave = (ts) => {
        if (!voiceRecording) {
            voiceRecRafId = 0;
            return;
        }
        if (!voiceRecPaused && voiceRecAnalyser && voiceRecTimeData && ts - voiceRecLastSampleMs >= 75) {
            voiceRecLastSampleMs = ts;
            voiceRecAnalyser.getByteTimeDomainData(voiceRecTimeData);
            let sumSq = 0;
            for (let i = 0; i < voiceRecTimeData.length; i += 1) {
                const v = (voiceRecTimeData[i] - 128) / 128;
                sumSq += v * v;
            }
            const rms = Math.sqrt(sumSq / voiceRecTimeData.length);
            const scaled = Math.min(1, rms * 4.4);
            const barH = Math.max(4, Math.min(30, Math.round(4 + scaled * 26)));
            voiceRecBars.push(barH);
            if (voiceRecBars.length > VOICE_REC_BAR_COUNT) {
                voiceRecBars.shift();
            }
            renderVoiceRecWaveformBars();
        }
        voiceRecRafId = requestAnimationFrame(tickRecWave);
    };
    voiceRecRafId = requestAnimationFrame(tickRecWave);
}

function clearVoiceRecPreview() {
    if (voiceRecPreviewRaf) {
        cancelAnimationFrame(voiceRecPreviewRaf);
        voiceRecPreviewRaf = 0;
    }
    if (voiceRecPreviewAudio) {
        try {
            voiceRecPreviewAudio.pause();
            voiceRecPreviewAudio.src = "";
        } catch {
            // Ignore cleanup error
        }
        voiceRecPreviewAudio = null;
    }
    if (voiceRecPreviewUrl) {
        try {
            URL.revokeObjectURL(voiceRecPreviewUrl);
        } catch {
            // Ignore revoke error
        }
        voiceRecPreviewUrl = "";
    }
    if (voiceRecPreviewRowEl) voiceRecPreviewRowEl.hidden = true;
    if (voiceRecPreviewBtn) {
        voiceRecPreviewBtn.textContent = "▶";
        voiceRecPreviewBtn.setAttribute("aria-label", "Preview recording");
    }
    if (voiceRecPreviewFillEl) voiceRecPreviewFillEl.style.width = "0%";
    if (voiceRecPreviewDotEl) voiceRecPreviewDotEl.style.left = "0%";
    if (voiceRecPreviewTrackEl) voiceRecPreviewTrackEl.setAttribute("aria-valuenow", "0");
    if (voiceRecPreviewTimeEl) voiceRecPreviewTimeEl.textContent = "0:00";
}

function showVoiceRecPreview() {
    clearVoiceRecPreview();
    if (!voiceRecPreviewRowEl || !voiceAudioChunks.length) return;
    const mimeType = voiceRecorder?.mimeType || "audio/webm";
    const previewBlob = new Blob(voiceAudioChunks, { type: mimeType });
    if (!previewBlob.size) return;
    voiceRecPreviewUrl = URL.createObjectURL(previewBlob);
    voiceRecPreviewAudio = new Audio(voiceRecPreviewUrl);
    voiceRecPreviewAudio.playbackRate = voicePlaybackRate;
    const fallbackSec = Math.max(0, Math.floor(voiceRecAccumMs / 1000));
    if (voiceRecPreviewTimeEl) {
        voiceRecPreviewTimeEl.textContent = formatVoiceTime(fallbackSec);
    }
    voiceRecPreviewAudio.onended = () => {
        if (voiceRecPreviewRaf) {
            cancelAnimationFrame(voiceRecPreviewRaf);
            voiceRecPreviewRaf = 0;
        }
        if (voiceRecPreviewBtn) {
            voiceRecPreviewBtn.textContent = "▶";
            voiceRecPreviewBtn.setAttribute("aria-label", "Preview recording");
        }
        if (voiceRecPreviewFillEl) voiceRecPreviewFillEl.style.width = "0%";
        if (voiceRecPreviewDotEl) voiceRecPreviewDotEl.style.left = "0%";
        if (voiceRecPreviewTrackEl) voiceRecPreviewTrackEl.setAttribute("aria-valuenow", "0");
        if (voiceRecPreviewTimeEl) voiceRecPreviewTimeEl.textContent = formatVoiceTime(fallbackSec);
    };
    voiceRecPreviewRowEl.hidden = false;
}

function tickVoiceRecPreview() {
    if (!voiceRecPreviewAudio || voiceRecPreviewAudio.paused || voiceRecPreviewAudio.ended) {
        voiceRecPreviewRaf = 0;
        return;
    }
    const dur = Number.isFinite(voiceRecPreviewAudio.duration) && voiceRecPreviewAudio.duration > 0
        ? voiceRecPreviewAudio.duration
        : Math.max(1, voiceRecAccumMs / 1000);
    const pct = Math.min(100, Math.max(0, (voiceRecPreviewAudio.currentTime / dur) * 100));
    if (voiceRecPreviewFillEl) voiceRecPreviewFillEl.style.width = `${pct}%`;
    if (voiceRecPreviewDotEl) voiceRecPreviewDotEl.style.left = `${pct}%`;
    if (voiceRecPreviewTrackEl) voiceRecPreviewTrackEl.setAttribute("aria-valuenow", String(Math.round(pct)));
    if (voiceRecPreviewTimeEl) voiceRecPreviewTimeEl.textContent = formatVoiceTime(voiceRecPreviewAudio.currentTime);
    voiceRecPreviewRaf = requestAnimationFrame(tickVoiceRecPreview);
}

function toggleVoiceRecPause() {
    if (!voiceRecorder || !voiceRecording) return;
    try {
        if (!voiceRecPaused && voiceRecorder.state === "recording") {
            voiceRecAccumMs += Math.max(0, Date.now() - voiceRecordingStart);
            voiceRecPaused = true;
            try { voiceRecorder.requestData?.(); } catch {}
            voiceRecorder.pause();
            window.setTimeout(() => {
                if (voiceRecording && voiceRecPaused) showVoiceRecPreview();
            }, 80);
        } else if (voiceRecPaused && voiceRecorder.state === "paused") {
            clearVoiceRecPreview();
            voiceRecordingStart = Date.now();
            voiceRecPaused = false;
            voiceRecorder.resume();
        }
        syncVoicePauseBtnUI();
        updateVoiceRecordingTimerUI();
    } catch {
        // Browser may not support MediaRecorder pause/resume
    }
}

function discardVoiceRecording() {
    if (!voiceRecording && !voiceRecorder) return;
    clearVoiceRecPreview();
    voiceRecDiscardRequested = true;
    stopVoiceRecording();
}

async function toggleVoiceRecording() {
    if (isTextMode()) {
        blockMediaInSmsMode();
        return;
    }
    if (voiceRecording) {
        stopVoiceRecording();
        return;
    }
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia || typeof MediaRecorder === "undefined") {
        showToast("Voice recording is not supported on this browser.");
        return;
    }

    try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        voiceRecStream = stream;
        const supportedMimes = [
            "audio/webm;codecs=opus",
            "audio/webm",
            "audio/mp4",
            "audio/ogg;codecs=opus"
        ];
        const chosenMime = supportedMimes.find((mime) => {
            try {
                return MediaRecorder.isTypeSupported(mime);
            } catch {
                return false;
            }
        }) || "";
        const options = chosenMime
            ? { mimeType: chosenMime, audioBitsPerSecond: 32000 }
            : undefined;
        voiceRecorder = options ? new MediaRecorder(stream, options) : new MediaRecorder(stream);
        voiceAudioChunks = [];
        voiceRecording = true;
        voiceRecPaused = false;
        voiceRecDiscardRequested = false;
        voiceRecAccumMs = 0;
        voiceRecordingStart = Date.now();

        setVoiceRecordingBarVisible(true);
        syncVoicePauseBtnUI();
        updateVoiceRecordingTimerUI();
        startVoiceRecAnalyser(stream);

        voiceRecorder.ondataavailable = (e) => {
            if (e.data && e.data.size > 0) voiceAudioChunks.push(e.data);
        };

        voiceRecorder.onstop = async () => {
            stopVoiceRecAnalyser();
            const totalMs = voiceRecPaused
                ? voiceRecAccumMs
                : voiceRecAccumMs + Math.max(0, Date.now() - voiceRecordingStart);
            const elapsed = Math.max(1, Math.round(totalMs / 1000));
            const duration = `${Math.floor(elapsed / 60)}:${String(elapsed % 60).padStart(2, "0")}`;
            const mimeType = voiceRecorder?.mimeType || chosenMime || "audio/webm";
            const wasDiscarded = voiceRecDiscardRequested;
            const blob = new Blob(voiceAudioChunks, { type: mimeType });

            (voiceRecStream || stream).getTracks().forEach((t) => t.stop());
            voiceRecStream = null;
            voiceRecorder = null;
            voiceAudioChunks = [];
            voiceRecPaused = false;
            voiceRecDiscardRequested = false;
            voiceRecAccumMs = 0;
            clearVoiceRecPreview();
            setVoiceRecordingBarVisible(false);

            if (wasDiscarded || blob.size === 0) return;
            if (blob.size > MAX_GENERIC_FILE_BYTES) {
                showToast("Voice note must be under 20 MB.");
                return;
            }

            try {
                const msgRef = doc(collection(db, "chats", chatId, "messages"));
                const ext = mimeType.includes("mp4") ? "m4a" : mimeType.includes("ogg") ? "ogg" : "webm";
                const fileSize = formatFileSize(blob.size);
                const audioUrl = blob.size > 480 * 1024
                    ? await uploadMediaBlobWithRetry(
                        blob,
                        "audio",
                        `voice-${Date.now()}.${ext}`,
                        undefined,
                        msgRef.id,
                        "aud",
                        { uploadedChunks: [], needsServerSync: false }
                    )
                    : await readFileAsDataUrl(blob);
                await persistMessageToChat(
                    chatId,
                    { type: "audio", audio: audioUrl, duration, fileSize, mode: "data" },
                    partnerInfo.uid,
                    msgRef.id
                );
            } catch {
                showToast("Failed to send voice note.");
            }
        };

        voiceRecorder.start(250);
        voiceRecordingTimer = setInterval(() => {
            if (voiceRecording) {
                updateVoiceRecordingTimerUI();
            }
        }, 250);
        updateSendButton();
    } catch {
        stopVoiceRecAnalyser();
        setVoiceRecordingBarVisible(false);
        voiceRecording = false;
        voiceRecPaused = false;
        voiceRecorder = null;
        updateSendButton();
        showToast("Microphone permission is needed for voice messages.");
    }
}

const handleVoiceAction = toggleVoiceRecording;

if (voiceRecPreviewBtn) {
    voiceRecPreviewBtn.addEventListener("click", async () => {
        if (!voiceRecPreviewAudio) {
            showVoiceRecPreview();
        }
        if (!voiceRecPreviewAudio) return;
        if (!voiceRecPreviewAudio.paused) {
            voiceRecPreviewAudio.pause();
            if (voiceRecPreviewRaf) {
                cancelAnimationFrame(voiceRecPreviewRaf);
                voiceRecPreviewRaf = 0;
            }
            voiceRecPreviewBtn.textContent = "▶";
            voiceRecPreviewBtn.setAttribute("aria-label", "Preview recording");
        } else {
            stopActiveVoicePlayback();
            voiceRecPreviewAudio.playbackRate = voicePlaybackRate;
            try {
                await voiceRecPreviewAudio.play();
                voiceRecPreviewBtn.textContent = "⏸";
                voiceRecPreviewBtn.setAttribute("aria-label", "Pause preview");
                voiceRecPreviewRaf = requestAnimationFrame(tickVoiceRecPreview);
            } catch {
                showToast("Could not play recording preview.");
            }
        }
    });
}
if (voiceRecPreviewTrackEl) {
    let previewScrubbing = false;
    const seekPreview = (clientX) => {
        if (!voiceRecPreviewAudio) return;
        const rect = voiceRecPreviewTrackEl.getBoundingClientRect();
        if (!rect.width) return;
        const ratio = Math.min(1, Math.max(0, (clientX - rect.left) / rect.width));
        const dur = Number.isFinite(voiceRecPreviewAudio.duration) && voiceRecPreviewAudio.duration > 0
            ? voiceRecPreviewAudio.duration
            : Math.max(1, voiceRecAccumMs / 1000);
        voiceRecPreviewAudio.currentTime = ratio * dur;
        const pct = ratio * 100;
        if (voiceRecPreviewFillEl) voiceRecPreviewFillEl.style.width = `${pct}%`;
        if (voiceRecPreviewDotEl) voiceRecPreviewDotEl.style.left = `${pct}%`;
        voiceRecPreviewTrackEl.setAttribute("aria-valuenow", String(Math.round(pct)));
        if (voiceRecPreviewTimeEl) voiceRecPreviewTimeEl.textContent = formatVoiceTime(voiceRecPreviewAudio.currentTime);
    };
    voiceRecPreviewTrackEl.addEventListener("pointerdown", (e) => {
        previewScrubbing = true;
        try { voiceRecPreviewTrackEl.setPointerCapture(e.pointerId); } catch {}
        seekPreview(e.clientX);
    });
    voiceRecPreviewTrackEl.addEventListener("pointermove", (e) => {
        if (!previewScrubbing) return;
        seekPreview(e.clientX);
    });
    const endPreviewScrub = (e) => {
        if (!previewScrubbing) return;
        previewScrubbing = false;
        try { voiceRecPreviewTrackEl.releasePointerCapture(e.pointerId); } catch {}
    };
    voiceRecPreviewTrackEl.addEventListener("pointerup", endPreviewScrub);
    voiceRecPreviewTrackEl.addEventListener("pointercancel", endPreviewScrub);
}
if (voiceDiscardBtn) {
    voiceDiscardBtn.addEventListener("click", discardVoiceRecording);
}
if (voicePauseResumeBtn) {
    voicePauseResumeBtn.addEventListener("click", toggleVoiceRecPause);
}
if (voiceSendBtn) {
    voiceSendBtn.addEventListener("click", () => {
        clearVoiceRecPreview();
        voiceRecDiscardRequested = false;
        stopVoiceRecording();
    });
}

function stopVoiceRecording() {
    if (!voiceRecorder || !voiceRecording) return;
    voiceRecording = false;
    clearInterval(voiceRecordingTimer);
    voiceRecordingTimer = null;
    stopVoiceRecAnalyser();
    updateSendButton();
    if (voiceRecorder.state !== "inactive") {
        voiceRecorder.stop();
    }
}

let voicePlaybackRafId = 0;
let activeVoiceNodes = null;

function canAnalyzeVoiceUrl(url) {
    if (!url) return false;
    if (url.startsWith("data:") || url.startsWith("blob:")) return true;
    try {
        return new URL(url, window.location.href).origin === window.location.origin;
    } catch {
        return false;
    }
}

function resetVoiceWaveBars(waveEl) {
    if (!waveEl) return;
    waveEl.classList.remove("is-playing");
    waveEl.querySelectorAll("span").forEach((bar) => {
        const baseH = bar.dataset.baseHeight || "12";
        bar.style.height = `${baseH}px`;
        bar.classList.remove("is-played", "is-active");
    });
    const dot = waveEl.closest(".voiceWaveWrap")?.querySelector(".voiceScrubDot");
    if (dot) {
        dot.style.left = "0%";
    }
}

function formatVoiceSeconds(seconds) {
    if (!Number.isFinite(seconds) || seconds < 0) return "0:00";
    const whole = Math.max(0, Math.floor(seconds));
    return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, "0")}`;
}

function updateVoiceWaveVisuals(waveEl, barEls, progressPct, analyser, freqData, animateHeights = false) {
    if (!waveEl) return;
    const barCount = barEls.length;
    if (barCount === 0) return;

    if (animateHeights && analyser && freqData) {
        analyser.getByteFrequencyData(freqData);
    }
    const usableBins = freqData ? Math.max(barCount, Math.min(freqData.length, 40)) : 0;

    for (let i = 0; i < barCount; i += 1) {
        const bar = barEls[i];
        const barStart = (i / barCount) * 100;
        const barEnd = ((i + 1) / barCount) * 100;
        bar.classList.toggle("is-active", animateHeights && progressPct >= barStart && progressPct < barEnd);
        bar.classList.toggle("is-played", progressPct >= barEnd);

        if (animateHeights && analyser && freqData) {
            const startBin = Math.floor((i / barCount) * usableBins);
            const endBin = Math.max(startBin + 1, Math.floor(((i + 1) / barCount) * usableBins));
            let sum = 0;
            for (let b = startBin; b < endBin && b < freqData.length; b += 1) {
                sum += freqData[b];
            }
            const avgNorm = sum / ((endBin - startBin) * 255);
            const shaped = Math.min(1, Math.pow(avgNorm * (1 + i * 0.03), 0.78));
            const baseH = Number(bar.dataset.baseHeight || 12);
            const liveH = Math.round(5 + shaped * 23);
            const blended = Math.max(5, Math.min(28, Math.round(baseH * 0.25 + liveH * 0.75)));
            bar.style.height = `${blended}px`;
        }
    }
    waveEl.setAttribute("aria-valuenow", String(Math.round(progressPct)));
    const dot = waveEl.closest(".voiceWaveWrap")?.querySelector(".voiceScrubDot");
    if (dot) {
        dot.style.left = `${progressPct}%`;
    }
}

function restoreVoiceRestingHeights(waveEl) {
    if (!waveEl) return;
    waveEl.classList.remove("is-playing");
    waveEl.querySelectorAll("span").forEach((bar) => {
        const baseH = bar.dataset.baseHeight || "12";
        bar.style.height = `${baseH}px`;
        bar.classList.remove("is-active");
    });
}

function pauseActiveVoicePlayback() {
    if (voicePlaybackRafId) {
        cancelAnimationFrame(voicePlaybackRafId);
        voicePlaybackRafId = 0;
    }
    if (currentVoiceAudio && !currentVoiceAudio.paused) {
        currentVoiceAudio.pause();
    }
    if (activeVoiceNodes?.waveEl) {
        restoreVoiceRestingHeights(activeVoiceNodes.waveEl);
    }
    if (activeVoiceNodes?.button) {
        activeVoiceNodes.button.textContent = "▶";
        activeVoiceNodes.button.setAttribute("aria-label", "Resume voice note");
    }
}

function stopActiveVoicePlayback() {
    if (voicePlaybackRafId) {
        cancelAnimationFrame(voicePlaybackRafId);
        voicePlaybackRafId = 0;
    }
    if (activeVoiceNodes) {
        try {
            activeVoiceNodes.sourceNode?.disconnect();
            activeVoiceNodes.analyser?.disconnect();
        } catch {
            // Ignore audio graph cleanup errors
        }
        resetVoiceWaveBars(activeVoiceNodes.waveEl);
        if (activeVoiceNodes.durationEl?.dataset.totalDuration) {
            activeVoiceNodes.durationEl.textContent = activeVoiceNodes.durationEl.dataset.totalDuration;
        }
        activeVoiceNodes = null;
    }
    if (currentVoiceAudio) {
        try {
            currentVoiceAudio.pause();
            currentVoiceAudio.currentTime = 0;
        } catch {
            // Ignore reset error
        }
    }
    document.querySelectorAll(".voicePlayBtn").forEach((b) => {
        b.textContent = "▶";
        b.setAttribute("aria-label", "Play voice note");
    });
    document.querySelectorAll(".voiceWave").forEach((wave) => resetVoiceWaveBars(wave));
}

function startVoiceTickLoop(audio, button, waveEl, durationEl, analyser, freqData) {
    if (voicePlaybackRafId) {
        cancelAnimationFrame(voicePlaybackRafId);
        voicePlaybackRafId = 0;
    }
    const barEls = waveEl ? Array.from(waveEl.querySelectorAll("span")) : [];
    const tickWave = () => {
        if (currentVoiceAudio !== audio || audio.paused || audio.ended) {
            voicePlaybackRafId = 0;
            return;
        }
        const duration = Number.isFinite(audio.duration) && audio.duration > 0 ? audio.duration : 1;
        const progressPct = Math.min(100, Math.max(0, (audio.currentTime / duration) * 100));
        updateVoiceWaveVisuals(waveEl, barEls, progressPct, analyser, freqData, true);
        if (durationEl) {
            durationEl.textContent = formatVoiceSeconds(audio.currentTime);
        }
        voicePlaybackRafId = requestAnimationFrame(tickWave);
    };
    if (button) {
        button.textContent = "⏸";
        button.setAttribute("aria-label", "Pause voice note");
    }
    if (waveEl) {
        waveEl.classList.add("is-playing");
    }
    voicePlaybackRafId = requestAnimationFrame(tickWave);
}

async function ensureVoiceAudioLoaded(audioData, button, waveEl, durationEl) {
    if (currentVoiceAudio && currentVoiceAudio.datasetSrc === audioData) {
        if (activeVoiceNodes) {
            activeVoiceNodes.button = button || activeVoiceNodes.button;
            activeVoiceNodes.waveEl = waveEl || activeVoiceNodes.waveEl;
            activeVoiceNodes.durationEl = durationEl || activeVoiceNodes.durationEl;
        }
        return currentVoiceAudio;
    }

    stopActiveVoicePlayback();
    currentVoiceAudio = null;

    const resolvedUrl = await resolveChunkedMediaUrl(audioData);
    if (!resolvedUrl) return null;
    const audio = new Audio(resolvedUrl);
    audio.datasetSrc = audioData;
    currentVoiceAudio = audio;

    let sourceNode = null;
    let analyser = null;
    let freqData = null;

    if (canAnalyzeVoiceUrl(resolvedUrl)) {
        const audioCtx = unlockCompressionAudioContext();
        if (audioCtx) {
            try {
                if (audioCtx.state === "suspended") {
                    await audioCtx.resume().catch(() => {});
                }
                sourceNode = audioCtx.createMediaElementSource(audio);
                analyser = audioCtx.createAnalyser();
                analyser.fftSize = 128;
                analyser.smoothingTimeConstant = 0.72;
                freqData = new Uint8Array(analyser.frequencyBinCount);
                sourceNode.connect(analyser);
                analyser.connect(audioCtx.destination);
            } catch {
                try {
                    sourceNode?.disconnect();
                    analyser?.disconnect();
                } catch {
                    // Ignore fallback error
                }
                sourceNode = null;
                analyser = null;
                freqData = null;
            }
        }
    }

    activeVoiceNodes = { sourceNode, analyser, freqData, waveEl, button, durationEl, msgId: button?.closest(".voiceMessage")?.dataset.msgId || "" };
    audio.playbackRate = voicePlaybackRate;

    audio.onended = () => {
        if (currentVoiceAudio === audio) {
            const endedMsgId = activeVoiceNodes?.msgId || "";
            const endedSrc = audio.datasetSrc || "";
            stopActiveVoicePlayback();
            currentVoiceAudio = null;
            playNextVoiceMessageAfter(endedMsgId, endedSrc);
        }
    };

    audio.onerror = () => {
        if (currentVoiceAudio === audio) {
            stopActiveVoicePlayback();
            currentVoiceAudio = null;
        }
    };

    return audio;
}

function playNextVoiceMessageAfter(endedMsgId, endedSrc) {
    const idx = chatHistory.findIndex((m) =>
        m.type === "audio" && !m._pending && !m._failed && ((endedMsgId && m.id === endedMsgId) || (endedSrc && m.audio === endedSrc))
    );
    if (idx < 0) return;
    for (let i = idx + 1; i < chatHistory.length; i += 1) {
        const nextMsg = chatHistory[i];
        if (nextMsg && nextMsg.type === "audio" && nextMsg.audio && !nextMsg._pending && !nextMsg._failed) {
            const nextBox = Array.from(document.querySelectorAll(".voiceMessage")).find(
                (el) => el.dataset.msgId === nextMsg.id
            );
            const nextBtn = nextBox?.querySelector(".voicePlayBtn") || null;
            const nextWave = nextBox?.querySelector(".voiceWave") || null;
            const nextDur = nextBox?.querySelector(".voiceDuration") || null;
            if (nextBox) {
                nextBox.scrollIntoView({ behavior: "smooth", block: "nearest" });
            }
            playVoiceMessage(nextMsg.audio, nextBtn, nextWave, nextDur, nextMsg.id);
            break;
        }
    }
}

async function seekVoiceWave(audioData, ratio, button, waveEl, durationEl) {
    if (!audioData || !waveEl) return;
    const clamped = Math.min(1, Math.max(0, ratio));
    const barEls = Array.from(waveEl.querySelectorAll("span"));
    updateVoiceWaveVisuals(waveEl, barEls, clamped * 100, null, null, false);

    try {
        const audio = await ensureVoiceAudioLoaded(audioData, button, waveEl, durationEl);
        if (!audio) return;
        const applySeek = () => {
            if (Number.isFinite(audio.duration) && audio.duration > 0) {
                audio.currentTime = clamped * audio.duration;
                if (durationEl) {
                    durationEl.textContent = formatVoiceSeconds(audio.currentTime);
                }
            }
        };
        if (audio.readyState >= 1) {
            applySeek();
        } else {
            audio.addEventListener("loadedmetadata", applySeek, { once: true });
        }
        updateVoiceWaveVisuals(
            waveEl,
            barEls,
            clamped * 100,
            activeVoiceNodes?.analyser || null,
            activeVoiceNodes?.freqData || null,
            !audio.paused
        );
    } catch {
        // Ignore seek failure
    }
}

async function playVoiceMessage(audioData, button, waveElArg = null, durationElArg = null, msgIdArg = "") {
    if (!audioData) return;
    const voiceBox = button?.closest(".voiceMessage");
    const waveEl = waveElArg || voiceBox?.querySelector(".voiceWave") || null;
    const durationEl = durationElArg || voiceBox?.querySelector(".voiceDuration") || null;
    const resolvedMsgId = msgIdArg || voiceBox?.dataset.msgId || "";

    if (currentVoiceAudio && currentVoiceAudio.datasetSrc === audioData) {
        if (!currentVoiceAudio.paused) {
            pauseActiveVoicePlayback();
            return;
        }
        try {
            const audioCtx = unlockCompressionAudioContext();
            if (audioCtx && audioCtx.state === "suspended") {
                await audioCtx.resume().catch(() => {});
            }
            if (activeVoiceNodes) {
                activeVoiceNodes.button = button || activeVoiceNodes.button;
                activeVoiceNodes.waveEl = waveEl || activeVoiceNodes.waveEl;
                activeVoiceNodes.durationEl = durationEl || activeVoiceNodes.durationEl;
                activeVoiceNodes.msgId = resolvedMsgId || activeVoiceNodes.msgId;
            }
            currentVoiceAudio.playbackRate = voicePlaybackRate;
            await currentVoiceAudio.play();
            startVoiceTickLoop(
                currentVoiceAudio,
                button,
                waveEl,
                durationEl,
                activeVoiceNodes?.analyser || null,
                activeVoiceNodes?.freqData || null
            );
        } catch {
            stopActiveVoicePlayback();
            currentVoiceAudio = null;
        }
        return;
    }

    try {
        const audio = await ensureVoiceAudioLoaded(audioData, button, waveEl, durationEl);
        if (!audio) return;
        if (activeVoiceNodes && resolvedMsgId) activeVoiceNodes.msgId = resolvedMsgId;
        audio.playbackRate = voicePlaybackRate;
        await audio.play();
        startVoiceTickLoop(
            audio,
            button,
            waveEl,
            durationEl,
            activeVoiceNodes?.analyser || null,
            activeVoiceNodes?.freqData || null
        );
    } catch {
        stopActiveVoicePlayback();
        currentVoiceAudio = null;
    }
}

// =========================================================
// CONTACT PROFILE, MEDIA, WALLPAPER, SEARCH, CALLS
// =========================================================
if (contactProfileBtn) contactProfileBtn.addEventListener("click", () => contactProfile?.classList.add("show"));
if (closeContactProfile) closeContactProfile.addEventListener("click", () => contactProfile?.classList.remove("show"));
if (profileMediaBtn) profileMediaBtn.addEventListener("click", () => { renderProfileMedia(); profileMediaScreen?.classList.add("show"); });
if (profileFilesBtn) profileFilesBtn.addEventListener("click", () => { renderProfileMedia(); profileMediaScreen?.classList.add("show"); });
if (closeProfileMedia) closeProfileMedia.addEventListener("click", () => profileMediaScreen?.classList.remove("show"));

function renderProfileMedia() {
    if (!profileMediaContent) return;
    const media = chatHistory.filter((m) => m.type === "image");
    const files = chatHistory.filter((m) => m.type === "file");
    const links = chatHistory.filter((m) => m.text && /https?:\/\/|www\./i.test(m.text));

    const activeBtn = document.querySelector(".mediaTab.active");
    const txt = activeBtn ? activeBtn.textContent.toLowerCase() : "media";
    const active = txt.includes("file") ? "files" : txt.includes("link") ? "links" : "media";

    if (active === "files") {
        profileMediaContent.innerHTML = files.length
            ? files.map((m) => `<div class="profileFileItem"><div>📄</div><div><strong>${escapeHTML(m.fileName || "File")}</strong><br><small>${escapeHTML(m.fileSize || "")}</small></div></div>`).join("")
            : `<div class="profileEmpty">📁<br>No files yet</div>`;
        return;
    }
    if (active === "links") {
        profileMediaContent.innerHTML = links.length
            ? links.map((m) => `<div class="profileFileItem"><div>🔗</div><div><strong style="word-break:break-all">${escapeHTML(m.text)}</strong></div></div>`).join("")
            : `<div class="profileEmpty">🔗<br>No links yet</div>`;
        return;
    }
    profileMediaContent.innerHTML = `
        <div class="mediaGrid">
            ${media.length
                ? media.map((msg) => `<img src="${escapeHTML(msg.image || "")}" data-real="${chatHistory.indexOf(msg)}" class="profileMediaImage" loading="lazy">`).join("")
                : `<div class="profileEmpty">🖼️<br>No photos yet</div>`}
        </div>`;
    profileMediaContent.querySelectorAll(".profileMediaImage").forEach((img) => {
        img.onclick = () => openImagePreview(Number(img.dataset.real), true);
    });
}

document.querySelectorAll(".mediaTab").forEach((btn) => {
    btn.addEventListener("click", () => {
        document.querySelectorAll(".mediaTab").forEach((b) => b.classList.remove("active"));
        btn.classList.add("active");
        renderProfileMedia();
    });
});

if (profileNotificationsBtn) {
    profileNotificationsBtn.addEventListener("click", () => {
        const key = `notif_${chatId}`;
        const off = localStorage.getItem(key) === "off";
        localStorage.setItem(key, off ? "on" : "off");
        showToast(off ? "Notifications turned on" : "Notifications muted for this chat");
    });
}

const DEFAULT_WALLPAPER_URL = "/assets/aistudio/image_e05992d2.png";

const WALLPAPER_PRESETS = [
    {
        id: "default",
        label: "Aizer Doodle",
        style: `background-color:#0E2346; background-image:url('${DEFAULT_WALLPAPER_URL}'); background-size:cover; background-position:center;`,
        swatchStyle: `background-color:#0E2346; background-image:url('${DEFAULT_WALLPAPER_URL}'); background-size:130%; background-position:center;`,
        isDefault: true
    },
    {
        id: "grid",
        label: "Midnight Grid",
        style: "background-color:#0B141A; background-image:linear-gradient(rgba(255,255,255,0.045) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.045) 1px, transparent 1px); background-size:24px 24px;",
        swatchStyle: "background-color:#0B141A; background-image:linear-gradient(rgba(255,255,255,0.09) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.09) 1px, transparent 1px); background-size:14px 14px;"
    },
    {
        id: "diamonds",
        label: "Soft Diamonds",
        style: "background-color:#0D1821; background-image:repeating-linear-gradient(45deg, rgba(255,255,255,0.04) 0px, rgba(255,255,255,0.04) 1px, transparent 1px, transparent 16px), repeating-linear-gradient(-45deg, rgba(255,255,255,0.04) 0px, rgba(255,255,255,0.04) 1px, transparent 1px, transparent 16px);",
        swatchStyle: "background-color:#0D1821; background-image:repeating-linear-gradient(45deg, rgba(255,255,255,0.09) 0px, rgba(255,255,255,0.09) 1px, transparent 1px, transparent 10px), repeating-linear-gradient(-45deg, rgba(255,255,255,0.09) 0px, rgba(255,255,255,0.09) 1px, transparent 1px, transparent 10px);"
    },
    {
        id: "dots",
        label: "Dot Matrix",
        style: "background-color:#0B131A; background-image:radial-gradient(rgba(255,255,255,0.085) 1.2px, transparent 1.2px); background-size:18px 18px;",
        swatchStyle: "background-color:#0B131A; background-image:radial-gradient(rgba(255,255,255,0.18) 1.2px, transparent 1.2px); background-size:10px 10px;"
    },
    {
        id: "rings",
        label: "Geo Waves",
        style: "background-color:#0F1A24; background-image:repeating-radial-gradient(circle at 0 0, rgba(42,127,255,0.06) 0, rgba(42,127,255,0.06) 1px, transparent 1px, transparent 22px);",
        swatchStyle: "background-color:#0F1A24; background-image:repeating-radial-gradient(circle at 0 0, rgba(42,127,255,0.16) 0, rgba(42,127,255,0.16) 1px, transparent 1px, transparent 12px);"
    },
    {
        id: "clean",
        label: "Clean Slate",
        style: "background-color:var(--bg); background-image:none;",
        swatchStyle: "background-color:#111B21; background-image:none;"
    }
];

function getWallpaperConfig() {
    const raw = localStorage.getItem(`wallpaper_v2_${chatId}`);
    if (!raw) return { type: "preset", id: "default" };
    try {
        const parsed = JSON.parse(raw);
        if (parsed && parsed.type) return parsed;
    } catch {
        // Fallback to default
    }
    return { type: "preset", id: "default" };
}

function saveWallpaperConfig(cfg) {
    localStorage.setItem(`wallpaper_v2_${chatId}`, JSON.stringify(cfg));
    applyWallpaper();
}

function applyWallpaper() {
    const bgLayer = document.getElementById("chatWallpaperBg");
    if (!bgLayer) return;

    const cfg = getWallpaperConfig();
    if (cfg.type === "gallery" && cfg.dataUrl) {
        bgLayer.classList.add("is-custom");
        bgLayer.style.cssText = `background-color:#0B141A; background-image:url("${cfg.dataUrl}"); background-size:cover; background-position:center; background-repeat:no-repeat;`;
        return;
    }

    const preset = WALLPAPER_PRESETS.find((p) => p.id === cfg.id) || WALLPAPER_PRESETS[0];
    if (preset.isDefault) {
        bgLayer.classList.remove("is-custom");
        bgLayer.style.cssText = "";
    } else {
        bgLayer.classList.add("is-custom");
        bgLayer.style.cssText = preset.style;
    }
}

const wallpaperModal = document.getElementById("wallpaperModal");
const wallpaperPresetGrid = document.getElementById("wallpaperPresetGrid");
const closeWallpaperModal = document.getElementById("closeWallpaperModal");
const wallpaperGalleryBtn = document.getElementById("wallpaperGalleryBtn");
const wallpaperResetBtn = document.getElementById("wallpaperResetBtn");
const wallpaperGalleryInput = document.getElementById("wallpaperGalleryInput");

function renderWallpaperGrid() {
    if (!wallpaperPresetGrid) return;
    const active = getWallpaperConfig();
    wallpaperPresetGrid.innerHTML = WALLPAPER_PRESETS.map((preset) => {
        const isSelected = active.type === "preset" && active.id === preset.id;
        return `
            <button type="button" class="wallpaperOption${isSelected ? " active" : ""}" data-wp-id="${preset.id}">
                <div class="wallpaperSwatch" style="${preset.swatchStyle}"></div>
                <span class="wallpaperLabel">${escapeHTML(preset.label)}</span>
            </button>
        `;
    }).join("");

    wallpaperPresetGrid.querySelectorAll("[data-wp-id]").forEach((btn) => {
        btn.addEventListener("click", () => {
            saveWallpaperConfig({ type: "preset", id: btn.getAttribute("data-wp-id") });
            renderWallpaperGrid();
        });
    });
}

function openWallpaperPicker() {
    renderWallpaperGrid();
    wallpaperModal?.classList.add("show");
}

function closeWallpaperPicker() {
    wallpaperModal?.classList.remove("show");
}

if (closeWallpaperModal) closeWallpaperModal.onclick = closeWallpaperPicker;
if (wallpaperModal) {
    wallpaperModal.addEventListener("click", (e) => {
        if (e.target === wallpaperModal) closeWallpaperPicker();
    });
}
if (wallpaperResetBtn) {
    wallpaperResetBtn.addEventListener("click", () => {
        saveWallpaperConfig({ type: "preset", id: "default" });
        renderWallpaperGrid();
        showToast("Default wallpaper restored");
    });
}
if (wallpaperGalleryBtn) {
    wallpaperGalleryBtn.addEventListener("click", () => {
        wallpaperGalleryInput?.click();
    });
}
if (wallpaperGalleryInput) {
    wallpaperGalleryInput.addEventListener("change", async function () {
        const file = this.files && this.files[0];
        if (!file) return;
        if (!file.type.startsWith("image/")) {
            showToast("Please choose an image file.");
            this.value = "";
            return;
        }
        try {
            const compressed = await compressImageFile(file, 1280, 0.8);
            saveWallpaperConfig({ type: "gallery", dataUrl: compressed });
            renderWallpaperGrid();
            closeWallpaperPicker();
            showToast("Chat wallpaper updated");
        } catch {
            showToast("Could not load wallpaper image.");
        } finally {
            this.value = "";
        }
    });
}

if (profileWallpaperBtn) {
    profileWallpaperBtn.addEventListener("click", () => {
        openWallpaperPicker();
    });
}

// Search
if (chatSearchBtn) chatSearchBtn.addEventListener("click", () => { chatSearchBar?.classList.add("show"); chatSearchInput?.focus(); });
if (closeChatSearch) closeChatSearch.addEventListener("click", () => { chatSearchBar?.classList.remove("show"); if (chatSearchInput) chatSearchInput.value = ""; clearSearch(); });
if (chatSearchInput) chatSearchInput.addEventListener("input", function () { performSearch(this.value); });

function performSearch(qStr) {
    const clean = qStr.trim().toLowerCase();
    searchMatches = [];
    searchPosition = 0;
    if (!clean) {
        clearSearch();
        return;
    }
    chatHistory.forEach((msg, i) => {
        if (getMessagePreview(msg).toLowerCase().includes(clean)) searchMatches.push(i);
    });
    updateSearchCount();
    highlightSearchResult();
}

function updateSearchCount() {
    if (!chatSearchCount) return;
    chatSearchCount.textContent = searchMatches.length === 0 ? "0/0" : `${searchPosition + 1}/${searchMatches.length}`;
}

function highlightSearchResult() {
    document.querySelectorAll(".currentSearchMatch").forEach((el) => el.classList.remove("currentSearchMatch"));
    if (searchMatches.length === 0) return;
    const idx = searchMatches[searchPosition];
    const msgEl = document.querySelector(`.message[data-index="${idx}"]`);
    if (!msgEl) return;
    msgEl.classList.add("currentSearchMatch");
    msgEl.scrollIntoView({ behavior: "smooth", block: "center" });
}

function clearSearch() {
    searchMatches = [];
    searchPosition = 0;
    document.querySelectorAll(".currentSearchMatch").forEach((el) => el.classList.remove("currentSearchMatch"));
    updateSearchCount();
}

if (chatSearchNext) chatSearchNext.addEventListener("click", () => {
    if (!searchMatches.length) return;
    searchPosition = (searchPosition + 1) % searchMatches.length;
    updateSearchCount();
    highlightSearchResult();
});
if (chatSearchPrev) chatSearchPrev.addEventListener("click", () => {
    if (!searchMatches.length) return;
    searchPosition = (searchPosition - 1 + searchMatches.length) % searchMatches.length;
    updateSearchCount();
    highlightSearchResult();
});

// Calls (logged to Firestore)
async function logCallRecord(callType = "voice") {
    if (!currentUser || !partnerInfo.uid || partnerInfo.uid === "admin") return;
    try {
        await addDoc(collection(db, "calls"), {
            participants: [currentUser.uid, partnerInfo.uid],
            callerId: currentUser.uid,
            callerName: currentUser.name,
            callerPhoto: currentUser.photo || "",
            receiverId: partnerInfo.uid,
            receiverName: partnerInfo.name,
            receiverPhoto: partnerInfo.photo || "",
            callType,
            status: "outgoing",
            createdAt: serverTimestamp(),
            createdAtMs: Date.now()
        });
    } catch {
        // Ignore silent call log failures
    }
}

const callDropdownWrap = document.getElementById("callDropdownWrap");
const callDropdownMenu = document.getElementById("callDropdownMenu");
const voiceCallOption = document.getElementById("voiceCallOption");
const videoCallOption = document.getElementById("videoCallOption");

function closeCallDropdown() {
    if (callDropdownMenu) {
        callDropdownMenu.classList.remove("show");
    }
    if (callBtn) {
        callBtn.setAttribute("aria-expanded", "false");
    }
}

function startCall(callType = "voice") {
    closeCallDropdown();
    if (isTextMode()) {
        showToast("SMS Mode: Switch to Data Mode on Home to place voice/video calls.");
        return;
    }
    if (!callScreen) return;
    syncPartnerUI();
    if (callStatus) {
        callStatus.textContent = callType === "video" ? "Video calling..." : "Calling...";
    }
    callSeconds = 0;
    if (callTimer) callTimer.textContent = "00:00";
    clearInterval(callTimerInterval);
    callTimerInterval = setInterval(() => {
        callSeconds++;
        if (callTimer) {
            callTimer.textContent = `${String(Math.floor(callSeconds / 60)).padStart(2, "0")}:${String(callSeconds % 60).padStart(2, "0")}`;
        }
        if (callSeconds === 2 && callStatus) {
            callStatus.textContent = callType === "video" ? "Video ringing..." : "Ringing...";
        }
    }, 1000);
    callScreen.classList.add("show");
    logCallRecord(callType);
}

if (callBtn) {
    callBtn.addEventListener("click", (e) => {
        e.preventDefault();
        e.stopPropagation();
        if (!callDropdownMenu) {
            startCall("voice");
            return;
        }
        const willOpen = !callDropdownMenu.classList.contains("show");
        callDropdownMenu.classList.toggle("show", willOpen);
        callBtn.setAttribute("aria-expanded", willOpen ? "true" : "false");
    });
}

if (voiceCallOption) {
    voiceCallOption.addEventListener("click", (e) => {
        e.stopPropagation();
        startCall("voice");
    });
}

if (videoCallOption) {
    videoCallOption.addEventListener("click", (e) => {
        e.stopPropagation();
        startCall("video");
    });
}

document.addEventListener("click", (e) => {
    if (callDropdownWrap && !callDropdownWrap.contains(e.target)) {
        closeCallDropdown();
    }
});

function endCall() {
    clearInterval(callTimerInterval);
    callTimerInterval = null;
    if (callStatus) callStatus.textContent = "Call ended";
    setTimeout(() => callScreen?.classList.remove("show"), 300);
}
if (closeCallScreen) closeCallScreen.addEventListener("click", endCall);
if (endCallBtn) endCallBtn.addEventListener("click", endCall);
if (muteCallBtn) {
    muteCallBtn.addEventListener("click", () => {
        callMuted = !callMuted;
        muteCallBtn.classList.toggle("active", callMuted);
        const span = muteCallBtn.querySelector("span");
        if (span) span.textContent = callMuted ? "Unmute" : "Mute";
    });
}
if (speakerCallBtn) {
    speakerCallBtn.addEventListener("click", () => {
        callSpeaker = !callSpeaker;
        speakerCallBtn.classList.toggle("active", callSpeaker);
        const span = speakerCallBtn.querySelector("span");
        if (span) span.textContent = callSpeaker ? "Speaker On" : "Speaker";
    });
}

// Back button
if (backBtn) {
    if (window.self !== window.top) {
        backBtn.style.display = "none";
    }
    backBtn.addEventListener("click", (e) => {
        e.preventDefault();
        if (contactProfile?.classList.contains("show")) return contactProfile.classList.remove("show");
        if (profileMediaScreen?.classList.contains("show")) return profileMediaScreen.classList.remove("show");
        if (callScreen?.classList.contains("show")) return endCall();
        window.location.href = "home.html";
    });
}

// =========================================================
// REAL-TIME FIRESTORE CHAT SUBSCRIPTION
// =========================================================
async function markMessagesRead(docsToMark) {
    if (!currentUser || !chatId) return;
    const now = Date.now();
    for (const d of docsToMark) {
        const data = typeof d.data === "function" ? d.data() : {};
        updateDoc(doc(db, "chats", chatId, "messages", d.id), {
            delivered: true,
            deliveredAtMs: data.deliveredAtMs || now,
            read: true,
            readAtMs: data.readAtMs || now
        }).catch(() => {});
    }
    const chatReadUpdate = {
        [`unreadCount.${currentUser.uid}`]: 0
    };
    if (docsToMark.length > 0) {
        chatReadUpdate.lastMessageDelivered = true;
        chatReadUpdate.lastMessageRead = true;
    }
    updateDoc(doc(db, "chats", chatId), chatReadUpdate).catch(() => {});
}

function syncActiveInChat(inside) {
    if (!currentUser?.uid || !chatId) return;
    updateDoc(doc(db, "chats", chatId), {
        [`activeInChat.${currentUser.uid}`]: inside ? Date.now() : 0,
        ...(inside ? {} : { [`typingStatus.${currentUser.uid}`]: 0 })
    }).catch(() => {});
}

function subscribeToChat() {
    if (chatDocUnsub) chatDocUnsub();
    if (messagesUnsub) messagesUnsub();

    hasInitialMessagesLoaded = false;
    knownMessageIds = new Set();
    pendingNewMessagesCount = 0;
    updateNewMessagesFab();

    syncActiveInChat(true);

    const chatRef = doc(db, "chats", chatId);
    chatDocUnsub = registerSnapshotCleanup(onSnapshot(chatRef, (snap) => {
        if (!snap.exists()) return;
        chatMeta = snap.data();

        const now = Date.now();
        if (chatMeta.isAdmin) {
            const adminInfo = chatMeta.participantInfo?.admin || {};
            const adminTypingMs = Number(chatMeta.typingStatus?.admin || 0);
            const isAdminTyping = adminTypingMs > 0 && (now - adminTypingMs) < 6500;
            partnerInfo = {
                uid: "admin",
                name: adminInfo.name || ADMIN_CHAT_NAME,
                username: adminInfo.username || ADMIN_USERNAME,
                serialCode: adminInfo.serialCode || "AIZER-0001",
                photo: adminInfo.photo || ADMIN_PHOTO,
                isTyping: isAdminTyping,
                status: isAdminTyping ? "typing..." : "Official Admin • Always here"
            };
        } else {
            const pUid = (chatMeta.participants || []).find((id) => id !== currentUser.uid) || "";
            const pInfo = (chatMeta.participantInfo && chatMeta.participantInfo[pUid]) || {};
            const pTypingMs = Number((chatMeta.typingStatus && chatMeta.typingStatus[pUid]) || 0);
            const pActiveMs = Number((chatMeta.activeInChat && chatMeta.activeInChat[pUid]) || 0);
            const isPartnerTyping = pTypingMs > 0 && (now - pTypingMs) < 6500;
            const isPartnerInside = pActiveMs > 0 && (now - pActiveMs) < 50000;
            partnerInfo = {
                uid: pUid,
                name: pInfo.name || pInfo.username || "AizerChat User",
                username: pInfo.username || "",
                serialCode: pInfo.serialCode || "",
                photo: pInfo.photo || `https://ui-avatars.com/api/?name=${encodeURIComponent(pInfo.name || "User")}&background=2563EB&color=fff`,
                isTyping: isPartnerTyping,
                status: isPartnerTyping ? "typing..." : (isPartnerInside ? "Online • Inside chat" : "Online")
            };
        }
        syncPartnerUI();
    }, (err) => {
        try {
            handleFirestoreError(err, OperationType.GET, `chats/${chatId}`);
        } catch {
            // Error details logged cleanly
        }
    }));

    const qMsgs = query(
        collection(db, "chats", chatId, "messages"),
        orderBy("createdAtMs", "asc")
    );

    messagesUnsub = registerSnapshotCleanup(onSnapshot(qMsgs, { includeMetadataChanges: true }, (snapshot) => {
        const list = [];
        const toMarkRead = [];
        const serverIds = new Set();

        snapshot.forEach((docSnap) => {
            const data = docSnap.data();
            const isPendingWrite = Boolean(docSnap.metadata?.hasPendingWrites);
            const msg = { id: docSnap.id, ...data, ...(isPendingWrite ? { _pending: true } : {}) };
            list.push(msg);
            serverIds.add(docSnap.id);

            if (!isPendingWrite) {
                const t = pendingWriteTimers.get(docSnap.id);
                if (t) {
                    clearTimeout(t);
                    pendingWriteTimers.delete(docSnap.id);
                }
                pendingOptimisticMessages.delete(docSnap.id);
                failedOptimisticMessages.delete(docSnap.id);
                removeOfflineQueueItem(getOfflineQueueKey(currentUser?.uid, chatId), docSnap.id);
            }

            if (data.senderId !== currentUser.uid && (!data.read || !data.delivered)) {
                toMarkRead.push(docSnap);
            }
        });

        const queueKey = getOfflineQueueKey(currentUser?.uid, chatId);
        const persistedQueue = loadOfflineQueue(queueKey);
        persistedQueue.forEach((entry) => {
            if (!entry || !entry.id) return;
            if (serverIds.has(entry.id)) {
                removeOfflineQueueItem(queueKey, entry.id);
                return;
            }
            if (!pendingOptimisticMessages.has(entry.id) && !failedOptimisticMessages.has(entry.id)) {
                failedOptimisticMessages.set(entry.id, {
                    targetChatId: entry.targetChatId || chatId,
                    payload: entry.payload,
                    recipientUid: entry.recipientUid || ""
                });
                list.push({
                    ...entry.payload,
                    id: entry.id,
                    senderId: currentUser.uid,
                    senderName: currentUser.name,
                    createdAtMs: Number(entry.createdAtMs || Date.now()),
                    _pending: !navigator.onLine,
                    _failed: navigator.onLine
                });
            }
        });

        const nowMs = Date.now();
        pendingOptimisticMessages.forEach((entry, id) => {
            if (serverIds.has(id) || (nowMs - entry.addedAt) > 60000) {
                pendingOptimisticMessages.delete(id);
            } else if (entry.chatId === chatId && !list.some((m) => m.id === id)) {
                list.push(entry.msg);
            }
        });
        failedOptimisticMessages.forEach((entry, id) => {
            if (!serverIds.has(id) && entry.targetChatId === chatId && !list.some((m) => m.id === id)) {
                const existing = chatHistory.find((m) => m.id === id);
                if (existing) {
                    list.push({ ...existing, _pending: false, _failed: true });
                } else if (entry.payload) {
                    list.push({
                        ...entry.payload,
                        id,
                        senderId: currentUser.uid,
                        senderName: currentUser.name,
                        createdAtMs: Number(entry.createdAtMs || Date.now()),
                        _pending: false,
                        _failed: true
                    });
                }
            }
        });
        list.sort((a, b) => Number(a.createdAtMs || 0) - Number(b.createdAtMs || 0));

        const wasNearBottom = isMessagesNearBottom();
        const prevScrollTop = messagesEl ? messagesEl.scrollTop : 0;
        const newlyArrived = hasInitialMessagesLoaded
            ? list.filter((m) => !knownMessageIds.has(m.id))
            : [];
        const sentNewByMe = newlyArrived.some((m) => isSentByMe(m));
        const shouldAutoScroll = !hasInitialMessagesLoaded || sentNewByMe || wasNearBottom;

        // Detect newly added or incremented reactions after initial load
        const nextReactionCounts = new Map();
        list.forEach((m) => {
            if (!m?.id || !m.reactions) return;
            Object.keys(m.reactions).forEach((emoji) => {
                const count = Array.isArray(m.reactions[emoji])
                    ? m.reactions[emoji].length
                    : Number(m.reactions[emoji] || 0);
                if (count <= 0) return;
                const key = getReactionAnimKey(m.id, emoji);
                nextReactionCounts.set(key, count);
                if (hasInitialMessagesLoaded) {
                    const prevCount = previousReactionCounts.get(key) || 0;
                    if (count > prevCount) {
                        markReactionPopIn(m.id, emoji);
                    }
                }
            });
        });
        previousReactionCounts.clear();
        nextReactionCounts.forEach((v, k) => previousReactionCounts.set(k, v));

        knownMessageIds = new Set(list.map((m) => m.id));
        chatHistory = list;

        loadMessages({
            autoScroll: shouldAutoScroll,
            preserveScroll: shouldAutoScroll ? null : prevScrollTop
        });

        if (!hasInitialMessagesLoaded || sentNewByMe || (wasNearBottom && !document.hidden)) {
            pendingNewMessagesCount = 0;
        } else if (newlyArrived.length > 0) {
            pendingNewMessagesCount += newlyArrived.length;
        }
        hasInitialMessagesLoaded = true;
        updateNewMessagesFab();
        updateNetworkStatusBanner();

        if (toMarkRead.length > 0 || (chatMeta?.unreadCount && chatMeta.unreadCount[currentUser.uid] > 0)) {
            markMessagesRead(toMarkRead);
        }
    }, (err) => {
        try {
            handleFirestoreError(err, OperationType.LIST, `chats/${chatId}/messages`);
        } catch {
            // Error details logged cleanly
        }
    }));
}

// =========================================================
// INITIALIZE CHAT
// =========================================================
async function initChat() {
    const session = await requireAuth();
    if (!session) return;
    currentUser = session.profile;

    const params = new URLSearchParams(window.location.search);
    const paramChatId = params.get("chatId");
    const cachedChatId = localStorage.getItem("currentChatId");
    const cachedChatName = localStorage.getItem("currentChat");

    if (paramChatId) {
        chatId = paramChatId;
    } else if (cachedChatId) {
        chatId = cachedChatId;
    } else if (cachedChatName === ADMIN_CHAT_NAME || !cachedChatName) {
        chatId = getAdminChatId(currentUser.uid);
    } else {
        chatId = getAdminChatId(currentUser.uid);
    }

    // Verify chat exists; fallback to Admin chat if missing
    const chatSnap = await getDoc(doc(db, "chats", chatId));
    if (!chatSnap.exists()) {
        chatId = getAdminChatId(currentUser.uid);
    }

    localStorage.setItem("currentChatId", chatId);

    const draft = localStorage.getItem("draft_" + chatId);
    if (draft && messageInput) {
        messageInput.value = draft;
        messageInput.style.height = Math.min(messageInput.scrollHeight, 180) + "px";
    }

    applyWallpaper();
    updateModeControls();
    refreshSmsQuotaUI();

    window.addEventListener("storage", (e) => {
        if (e.key === "textMode") {
            const txt = e.newValue === "true";
            document.body.classList.toggle("textMode", txt);
            document.body.classList.toggle("dataMode", !txt);
            updateModeControls();
            syncPartnerUI();
            refreshSmsQuotaUI();
        }
    });

    window.addEventListener("pagehide", () => syncActiveInChat(false));
    document.addEventListener("visibilitychange", () => {
        const visible = document.visibilityState === "visible";
        syncActiveInChat(visible);
        if (visible && isMessagesNearBottom()) {
            pendingNewMessagesCount = 0;
            updateNewMessagesFab();
        }
    });

    subscribeToChat();
}

initChat();
