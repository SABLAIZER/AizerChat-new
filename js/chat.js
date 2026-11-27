// =========================================================
// AIZERCHAT — REAL-TIME FIRESTORE CHAT SYSTEM
// 2-Phone Instant Sync + Ticks (Sent/Delivered/Read)
// Data Mode (Blue) + SMS Mode (Green: 10 free/day, 1₵ = 30 SMS)
// Text + Photo + Voice + File + View Once + Reply + React + Forward
// =========================================================

import {
    db,
    collection,
    doc,
    getDoc,
    getDocs,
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
    getAdminChatId,
    formatTimeShort,
    getDateLabelFromMs,
    escapeHTML,
    showToast,
    getSmsQuota,
    consumeSmsCredit,
    buySmsBundle,
    compressImageFile,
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
let voiceRecordingStart = 0;
let voiceRecordingTimer = null;
let currentVoiceAudio = null;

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

function createMessageMeta(msg, inline = false) {
    const mine = isSentByMe(msg);
    let ticksHtml = "";
    if (mine) {
        if (msg.read) {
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
                    return `
                        <button class="reactionBadge" data-reaction="${escapeHTML(reaction)}" type="button">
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
async function refreshSmsQuotaUI() {
    if (!currentUser || !smsQuotaText) return;
    try {
        const quota = await getSmsQuota(currentUser.uid);
        smsQuotaText.textContent = `🟢 SMS Mode: ${quota.freeRemaining}/10 free today • ${quota.paidBalance} paid SMS`;
        if (smsModalDesc) {
            smsModalDesc.textContent = `Free today: ${quota.freeRemaining}/10 • Paid SMS balance: ${quota.paidBalance}. Top up: 1 cedi = 30 SMS.`;
        }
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

    const statusText = chatMeta?.isAdmin
        ? "Official Admin • Always here"
        : isTextMode()
            ? "SMS Mode (1-on-1)"
            : "Online";
    if (contactStatus) contactStatus.textContent = statusText;
    if (profileStatus) profileStatus.textContent = statusText;
}

function isMessagesNearBottom(threshold = 80) {
    if (!messagesEl) return true;
    const distance = messagesEl.scrollHeight - messagesEl.scrollTop - messagesEl.clientHeight;
    return distance <= threshold;
}

function updateNewMessagesFab() {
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
                    const mediaTag = isVideo && !item.thumb && item.url
                        ? `<video src="${escapeHTML(item.url)}" muted playsinline preload="metadata"></video>`
                        : `<img src="${escapeHTML(thumbSrc)}" alt="Shared media ${cellIdx + 1}" draggable="false">`;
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
            const videoContent = poster
                ? `<img src="${escapeHTML(poster)}" alt="Shared video" draggable="false">`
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
            wrapper.innerHTML = `
                ${forwarded}
                ${replyInside}
                <div class="chatImageBox">
                    <img src="${escapeHTML(msg.image || "")}" class="chatImage" alt="Shared image" draggable="false">
                </div>
                ${captionHtml}
                ${createReactionDisplay(msg)}
                ${createMessageMeta(msg)}
            `;
            const image = wrapper.querySelector(".chatImage");
            if (image) {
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
                fileBox.addEventListener("click", (e) => {
                    e.stopPropagation();
                    const a = document.createElement("a");
                    a.href = msg.fileData;
                    a.download = msg.fileName || "file";
                    a.click();
                });
            }
            messagesEl.appendChild(wrapper);
            return;
        }

        if (msg.type === "audio") {
            wrapper.innerHTML = `
                ${forwarded}
                ${replyInside}
                <div class="voiceMessage">
                    <button class="voicePlayBtn" type="button">▶</button>
                    <div class="voiceWave">
                        <span></span><span></span><span></span><span></span><span></span><span></span><span></span>
                    </div>
                    <span class="voiceDuration">${escapeHTML(msg.duration || "0:00")}</span>
                </div>
                ${createReactionDisplay(msg)}
                ${createMessageMeta(msg)}
            `;
            const voiceButton = wrapper.querySelector(".voicePlayBtn");
            if (voiceButton) {
                voiceButton.addEventListener("click", (e) => {
                    e.stopPropagation();
                    playVoiceMessage(msg.audio, voiceButton);
                });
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
}

// =========================================================
// CORE FIRESTORE MESSAGE DISPATCH
// =========================================================
async function persistMessageToChat(targetChatId, payload, recipientUid) {
    const now = Date.now();
    const resolvedMode = payload.mode === "text" || payload.mode === "data"
        ? payload.mode
        : (isTextMode() ? "text" : "data");
    const docPayload = {
        ...payload,
        mode: resolvedMode,
        senderId: currentUser.uid,
        senderName: currentUser.name,
        time: payload.time || formatTimeShort(now),
        date: payload.date || getDateLabelFromMs(now),
        delivered: targetChatId === getAdminChatId(currentUser.uid),
        read: false,
        createdAt: serverTimestamp(),
        createdAtMs: now
    };

    await addDoc(collection(db, "chats", targetChatId, "messages"), docPayload);

    const isAdminChat = targetChatId === getAdminChatId(currentUser.uid);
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

    await updateDoc(doc(db, "chats", targetChatId), chatUpdate);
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
        await addDoc(collection(db, "chats", chatId, "messages"), {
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
        });
        await updateDoc(doc(db, "chats", chatId), {
            lastMessage: reply,
            lastMessageTime: formatTimeShort(now),
            lastMessageSenderId: "admin",
            lastMessageDelivered: true,
            lastMessageRead: true,
            [`typingStatus.admin`]: 0,
            updatedAt: serverTimestamp(),
            updatedAtMs: now
        });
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
            await refreshSmsQuotaUI();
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
    if (Array.isArray(existing)) {
        const hasMine = existing.includes(currentUser.uid);
        const updatedArr = hasMine
            ? existing.filter((u) => u !== currentUser.uid)
            : [...existing, currentUser.uid];
        if (updatedArr.length === 0) delete reactions[reaction];
        else reactions[reaction] = updatedArr;
    } else {
        reactions[reaction] = [currentUser.uid];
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
        const img = new Image();
        img.onload = () => {
            const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
            const w = Math.max(1, Math.round(img.width * scale));
            const h = Math.max(1, Math.round(img.height * scale));
            const canvas = document.createElement("canvas");
            canvas.width = w;
            canvas.height = h;
            const ctx = canvas.getContext("2d");
            if (!ctx) {
                resolve("");
                return;
            }
            ctx.drawImage(img, 0, 0, w, h);
            resolve(canvas.toDataURL("image/jpeg", 0.65));
        };
        img.onerror = () => resolve("");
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
function openMessageActions(index) {
    const msg = chatHistory[index];
    if (!msg) return;
    closeMessageMenu();

    const menu = document.createElement("div");
    menu.id = "messageActionMenu";
    menu.className = "messageActionMenu";

    const canEdit = isSentByMe(msg) && !!msg.text;
    const canDelete = isSentByMe(msg);

    menu.innerHTML = `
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
            if (action === "react") openReactionPicker(index);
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

if (messagesEl) {
    messagesEl.addEventListener("contextmenu", (e) => {
        const message = e.target.closest(".message");
        if (!message) return;
        e.preventDefault();
        openReactionPicker(Number(message.dataset.index));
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
                openReactionPicker(Number(gestureMessage.dataset.index));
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

if (galleryInput) {
    galleryInput.addEventListener("change", function () {
        const files = Array.from(this.files || []).filter(
            (f) => f.type.startsWith("image/") || f.type.startsWith("video/")
        );
        if (files.length === 0) {
            if (this.files && this.files.length > 0) {
                showToast("Please select photos or videos.");
            }
            this.value = "";
            return;
        }
        if (files.length === 1) {
            if (files[0].type.startsWith("video/")) {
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
        if (file.size > 650 * 1024) {
            showToast("File must be under 650 KB for instant sync.");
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

function extractVideoMetaAndThumb(file) {
    return new Promise((resolve) => {
        const objectUrl = URL.createObjectURL(file);
        const video = document.createElement("video");
        video.preload = "metadata";
        video.muted = true;
        video.playsInline = true;

        const finish = (durationStr, thumbUrl) => {
            URL.revokeObjectURL(objectUrl);
            resolve({ duration: durationStr, thumb: thumbUrl });
        };

        video.onloadedmetadata = () => {
            const durationStr = formatVideoDurationSec(video.duration);
            const seekTo = Math.min(0.4, Math.max(0, (video.duration || 0) / 3));
            video.currentTime = seekTo;
            video.onseeked = () => {
                try {
                    const maxDim = 480;
                    const scale = Math.min(1, maxDim / Math.max(video.videoWidth || 1, video.videoHeight || 1));
                    const w = Math.max(1, Math.round((video.videoWidth || 320) * scale));
                    const h = Math.max(1, Math.round((video.videoHeight || 240) * scale));
                    const canvas = document.createElement("canvas");
                    canvas.width = w;
                    canvas.height = h;
                    const ctx = canvas.getContext("2d");
                    if (ctx) {
                        ctx.drawImage(video, 0, 0, w, h);
                        finish(durationStr, canvas.toDataURL("image/jpeg", 0.7));
                        return;
                    }
                } catch {
                    // Fallback below
                }
                finish(durationStr, "");
            };
        };

        video.onerror = () => finish("0:00", "");
        video.src = objectUrl;
    });
}

async function prepareImageAttachment(file) {
    try {
        const compressed = await compressImageFile(file, 900, 0.72);
        pendingAttachment = {
            type: "image",
            image: compressed,
            fileName: file.name,
            fileSize: formatFileSize(file.size)
        };
        showAttachmentPreview();
    } catch {
        showToast("Could not prepare this image.");
    }
}

async function prepareVideoAttachment(file) {
    if (file.size > 680 * 1024) {
        showToast("Video must be under 680 KB for instant sync.");
        if (galleryInput) galleryInput.value = "";
        return;
    }
    try {
        const [meta, videoUrl] = await Promise.all([
            extractVideoMetaAndThumb(file),
            readFileAsDataUrl(file)
        ]);
        pendingAttachment = {
            type: "video",
            video: videoUrl,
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

async function prepareMediaGroupAttachment(files) {
    try {
        const limited = files.slice(0, 12);
        const mediaItems = [];
        let totalSize = 0;

        for (const file of limited) {
            totalSize += file.size;
            if (file.type.startsWith("video/")) {
                if (file.size > 600 * 1024) {
                    showToast(`Skipped ${file.name} (videos in a batch must be under 600 KB).`);
                    continue;
                }
                const [meta, videoUrl] = await Promise.all([
                    extractVideoMetaAndThumb(file),
                    readFileAsDataUrl(file)
                ]);
                mediaItems.push({
                    kind: "video",
                    url: videoUrl,
                    thumb: meta.thumb,
                    duration: meta.duration,
                    fileName: file.name
                });
            } else {
                const maxDim = limited.length > 4 ? 520 : 680;
                const q = limited.length > 4 ? 0.58 : 0.66;
                const compressed = await compressImageFile(file, maxDim, q);
                mediaItems.push({
                    kind: "image",
                    url: compressed,
                    fileName: file.name
                });
            }
        }

        if (mediaItems.length === 0) {
            if (galleryInput) galleryInput.value = "";
            return;
        }
        if (mediaItems.length === 1) {
            const single = mediaItems[0];
            pendingAttachment = single.kind === "video"
                ? {
                    type: "video",
                    video: single.url,
                    thumb: single.thumb,
                    duration: single.duration,
                    fileName: single.fileName,
                    fileSize: formatFileSize(totalSize)
                }
                : {
                    type: "image",
                    image: single.url,
                    fileName: single.fileName,
                    fileSize: formatFileSize(totalSize)
                };
        } else {
            pendingAttachment = {
                type: "mediaGroup",
                mediaItems,
                fileName: `${mediaItems.length} photos/videos`,
                fileSize: formatFileSize(totalSize)
            };
        }
        showAttachmentPreview();
    } catch {
        showToast("Could not prepare selected media.");
    }
}

function prepareFileAttachment(file) {
    const reader = new FileReader();
    reader.onload = (e) => {
        pendingAttachment = {
            type: "file",
            fileName: file.name,
            fileSize: formatFileSize(file.size),
            fileData: e.target.result
        };
        showAttachmentPreview();
    };
    reader.onerror = () => showToast("Could not read this file.");
    reader.readAsDataURL(file);
}

function showAttachmentPreview() {
    if (!attachmentPreview || !pendingAttachment) return;
    if (attachmentPreviewContent) {
        if (pendingAttachment.type === "image") {
            attachmentPreviewContent.innerHTML = `<img src="${escapeHTML(pendingAttachment.image)}" alt="Selected image" class="attachmentPreviewImage">`;
        } else if (pendingAttachment.type === "video") {
            attachmentPreviewContent.innerHTML = `<video src="${escapeHTML(pendingAttachment.video)}" poster="${escapeHTML(pendingAttachment.thumb || "")}" controls playsinline class="attachmentPreviewImage"></video>`;
        } else if (pendingAttachment.type === "mediaGroup") {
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

function closeAttachmentPreviewBox() {
    attachmentPreview?.classList.remove("show");
    if (attachmentCaption) attachmentCaption.value = "";
    pendingAttachment = null;
}

if (cancelAttachment) cancelAttachment.onclick = closeAttachmentPreviewBox;
if (closeAttachmentPreview) closeAttachmentPreview.onclick = closeAttachmentPreviewBox;

if (sendAttachment) {
    sendAttachment.addEventListener("click", async (e) => {
        e.preventDefault();
        if (!pendingAttachment || !currentUser) return;
        if (isTextMode()) {
            blockMediaInSmsMode(e);
            closeAttachmentPreviewBox();
            return;
        }

        const allowViewOnce = pendingAttachment.type === "image" || pendingAttachment.type === "file";
        const isViewOnce = allowViewOnce && viewOnceCheck && viewOnceCheck.checked;
        const caption = attachmentCaption ? attachmentCaption.value.trim() : "";

        const payload = {
            type: isViewOnce ? "viewOnce" : pendingAttachment.type,
            mode: "data",
            fileName: pendingAttachment.fileName || "",
            fileSize: pendingAttachment.fileSize || ""
        };

        if (caption) payload.text = caption;

        if (pendingAttachment.type === "image") {
            payload.image = pendingAttachment.image;
        } else if (pendingAttachment.type === "video") {
            payload.video = pendingAttachment.video;
            if (pendingAttachment.thumb) payload.thumb = pendingAttachment.thumb;
            if (pendingAttachment.duration) payload.duration = pendingAttachment.duration;
        } else if (pendingAttachment.type === "mediaGroup") {
            payload.mediaItems = pendingAttachment.mediaItems;
        } else {
            payload.fileData = pendingAttachment.fileData;
        }
        if (isViewOnce) payload.opened = false;

        if (replyingTo) {
            payload.replyTo = replyingTo.id;
            payload.replyText = replyingTo.preview;
            if (replyingTo.senderName) payload.replySenderName = replyingTo.senderName;
            if (replyingTo.mediaType) payload.replyMediaType = replyingTo.mediaType;
            if (replyingTo.thumb) payload.replyThumb = replyingTo.thumb;
        }

        const btn = sendAttachment;
        btn.disabled = true;
        btn.textContent = "Sending...";

        try {
            const payloadApproxSize = JSON.stringify(payload).length;
            if (payloadApproxSize > 940000) {
                showToast("Media is too large for chat sync. Try fewer items or smaller files.");
                return;
            }
            await persistMessageToChat(chatId, payload, partnerInfo.uid);
            closeAttachmentPreviewBox();
            if (galleryInput) galleryInput.value = "";
            if (fileInput) fileInput.value = "";
            if (cameraInput) cameraInput.value = "";
            cancelReply();
        } catch (err) {
            try {
                handleFirestoreError(err, OperationType.CREATE, `chats/${chatId}/messages`);
            } catch {
                // Structured error already logged
            }
            showToast("Failed to send attachment (try smaller files).");
        } finally {
            btn.disabled = false;
            btn.textContent = "➤ Send";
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
        const mediaMarkup = item.kind === "video"
            ? `<video src="${escapeHTML(item.url)}" poster="${escapeHTML(item.thumb || "")}" controls autoplay playsinline class="imageViewerImage"></video>`
            : `<img src="${escapeHTML(item.url)}" class="imageViewerImage" alt="Shared media">`;
        const navMarkup = items.length > 1
            ? `<button class="imageViewerNavBtn prev" type="button" aria-label="Previous">‹</button><button class="imageViewerNavBtn next" type="button" aria-label="Next">›</button>`
            : "";

        viewer.innerHTML = `
            <div class="imageViewerTop">
                <span class="imageViewerCounter">${items.length > 1 ? `${currentIdx + 1} / ${items.length}` : ""}</span>
                <div class="imageViewerTopActions">
                    <a class="imageViewerDownload" href="${escapeHTML(item.url)}" download="${escapeHTML(item.fileName || "aizerchat-media")}" aria-label="Download" title="Download">⬇</a>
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
        const options = MediaRecorder.isTypeSupported("audio/webm;codecs=opus")
            ? { mimeType: "audio/webm;codecs=opus", audioBitsPerSecond: 24000 }
            : undefined;
        voiceRecorder = options ? new MediaRecorder(stream, options) : new MediaRecorder(stream);
        voiceAudioChunks = [];
        voiceRecording = true;
        voiceRecordingStart = Date.now();

        voiceRecorder.ondataavailable = (e) => {
            if (e.data && e.data.size > 0) voiceAudioChunks.push(e.data);
        };

        voiceRecorder.onstop = () => {
            const elapsed = Math.max(1, Math.floor((Date.now() - voiceRecordingStart) / 1000));
            const duration = `${Math.floor(elapsed / 60)}:${String(elapsed % 60).padStart(2, "0")}`;
            const mimeType = voiceRecorder?.mimeType || "audio/webm";
            const blob = new Blob(voiceAudioChunks, { type: mimeType });

            stream.getTracks().forEach((t) => t.stop());
            voiceRecorder = null;
            voiceAudioChunks = [];

            if (blob.size === 0) return;
            if (blob.size > 650 * 1024) {
                showToast("Voice note too long for instant sync. Keep it shorter.");
                return;
            }

            const reader = new FileReader();
            reader.onload = async () => {
                await persistMessageToChat(
                    chatId,
                    { type: "audio", audio: reader.result, duration, mode: "data" },
                    partnerInfo.uid
                );
            };
            reader.readAsDataURL(blob);
        };

        voiceRecorder.start();
        voiceRecordingTimer = setInterval(() => {
            if (sendBtn && voiceRecording) {
                const sec = Math.floor((Date.now() - voiceRecordingStart) / 1000);
                sendBtn.title = `Recording ${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, "0")}`;
            }
        }, 500);
        updateSendButton();
    } catch {
        voiceRecording = false;
        voiceRecorder = null;
        updateSendButton();
        showToast("Microphone permission is needed for voice messages.");
    }
}

function stopVoiceRecording() {
    if (!voiceRecorder || !voiceRecording) return;
    voiceRecording = false;
    clearInterval(voiceRecordingTimer);
    voiceRecordingTimer = null;
    updateSendButton();
    if (voiceRecorder.state !== "inactive") {
        voiceRecorder.stop();
    }
}

function playVoiceMessage(audioData, button) {
    if (!audioData) return;
    if (currentVoiceAudio && !currentVoiceAudio.paused) {
        currentVoiceAudio.pause();
        currentVoiceAudio.currentTime = 0;
        document.querySelectorAll(".voicePlayBtn").forEach((b) => (b.textContent = "▶"));
    }
    if (currentVoiceAudio && currentVoiceAudio.src === audioData) {
        currentVoiceAudio = null;
        return;
    }
    const audio = new Audio(audioData);
    currentVoiceAudio = audio;
    if (button) button.textContent = "⏸";
    audio.onended = () => {
        if (button) button.textContent = "▶";
        currentVoiceAudio = null;
    };
    audio.play().catch(() => {
        if (button) button.textContent = "▶";
        currentVoiceAudio = null;
    });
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
    for (const d of docsToMark) {
        updateDoc(doc(db, "chats", chatId, "messages", d.id), {
            delivered: true,
            read: true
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

    messagesUnsub = registerSnapshotCleanup(onSnapshot(qMsgs, (snapshot) => {
        const list = [];
        const toMarkRead = [];

        snapshot.forEach((docSnap) => {
            const data = docSnap.data();
            const msg = { id: docSnap.id, ...data };
            list.push(msg);

            if (data.senderId !== currentUser.uid && (!data.read || !data.delivered)) {
                toMarkRead.push(docSnap);
            }
        });

        const wasNearBottom = isMessagesNearBottom();
        const prevScrollTop = messagesEl ? messagesEl.scrollTop : 0;
        const newlyArrived = hasInitialMessagesLoaded
            ? list.filter((m) => !knownMessageIds.has(m.id))
            : [];
        const sentNewByMe = newlyArrived.some((m) => isSentByMe(m));
        const shouldAutoScroll = !hasInitialMessagesLoaded || sentNewByMe || wasNearBottom;

        knownMessageIds = new Set(list.map((m) => m.id));
        chatHistory = list;

        loadMessages({
            autoScroll: shouldAutoScroll,
            preserveScroll: shouldAutoScroll ? null : prevScrollTop
        });

        if (!hasInitialMessagesLoaded || sentNewByMe || wasNearBottom) {
            pendingNewMessagesCount = 0;
        } else if (newlyArrived.length > 0) {
            pendingNewMessagesCount += newlyArrived.length;
        }
        hasInitialMessagesLoaded = true;
        updateNewMessagesFab();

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
        syncActiveInChat(document.visibilityState === "visible");
    });

    subscribeToChat();
}

initChat();
