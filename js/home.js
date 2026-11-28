// =========================================================
// AIZERCHAT — REAL-TIME FIRESTORE HOME.JS
// Features: Pinned, Online Now, Unread Badges, Ticks/Time,
// Monogram Avatars, Swipe Actions + Archive, Search + Tabs
// =========================================================

import {
    db,
    collection,
    doc,
    getDoc,
    getDocs,
    setDoc,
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
    ADMIN_CHAT_NAME,
    ADMIN_USERNAME,
    ADMIN_SERIAL,
    ADMIN_PHOTO,
    formatTimeShort,
    escapeHTML,
    showToast
} from "./aizer-core.js";

let currentUser = null;
let homeChats = [];
let homeCurrentFilter = "All";
let homeIsLandscape = null;
let chatsUnsubscribe = null;
let showArchivedSection = false;
let activeActionChat = null;
let pendingDeleteChat = null;
let openSwipeWrapper = null;
let isOnlineMiniMode = false;
let ignoreScrollCollapseUntil = 0;

const ONLINE_FRIENDS_CATALOG = [
    { slug: "kwame", name: "Kwame", username: "@kwame", phone: "+233 24 410 2211", serialCode: "AIZER-4102", color: "#2563EB", greeting: "Chale! Are you on Data or SMS mode today?" },
    { slug: "ama", name: "Ama", username: "@ama", phone: "+233 20 881 4409", serialCode: "AIZER-8814", color: "#E11D48", greeting: "Hey! Just checked your DayView update." },
    { slug: "yaw", name: "Yaw", username: "@yaw", phone: "+233 55 309 7714", serialCode: "AIZER-3097", color: "#D97706", greeting: "Yo, send me that Snap when you're free!" },
    { slug: "efua", name: "Efua", username: "@efua", phone: "+233 27 654 1182", serialCode: "AIZER-6541", color: "#7C3AED", greeting: "Good morning! Quick sync later?" },
    { slug: "kojo", name: "Kojo", username: "@kojo", phone: "+233 50 912 3305", serialCode: "AIZER-9123", color: "#0D9488", greeting: "Voice note coming through in a sec!" }
];

const AVATAR_PALETTE = [
    "#007AFF", "#2563EB", "#E11D48", "#D97706",
    "#7C3AED", "#0D9488", "#16A34A", "#DB2777"
];

function getStorageMap(prefix) {
    if (!currentUser?.uid) return {};
    try {
        return JSON.parse(localStorage.getItem(`${prefix}_${currentUser.uid}`) || "{}");
    } catch {
        return {};
    }
}

function setStorageMapFlag(prefix, chatId, value) {
    if (!currentUser?.uid || !chatId) return;
    const map = getStorageMap(prefix);
    if (value) {
        map[chatId] = true;
    } else {
        delete map[chatId];
    }
    localStorage.setItem(`${prefix}_${currentUser.uid}`, JSON.stringify(map));
}

function getAvatarInitial(name) {
    const clean = String(name || "A").trim();
    return clean ? clean.charAt(0).toUpperCase() : "A";
}

function getAvatarColor(name, isAdmin = false) {
    if (isAdmin) {
        return localStorage.getItem("textMode") === "true" ? "#25D366" : "#007AFF";
    }
    const lower = String(name || "").toLowerCase();
    const matched = ONLINE_FRIENDS_CATALOG.find((f) => f.name.toLowerCase() === lower);
    if (matched) return matched.color;

    let hash = 0;
    for (let i = 0; i < lower.length; i++) {
        hash = (hash * 31 + lower.charCodeAt(i)) >>> 0;
    }
    return AVATAR_PALETTE[hash % AVATAR_PALETTE.length];
}

function hasCustomUploadedPhoto(photoUrl, isAdmin = false) {
    if (!photoUrl) return false;
    const raw = String(photoUrl).trim();
    if (!raw) return false;
    if (raw.includes("ui-avatars.com")) return false;
    if (raw === ADMIN_PHOTO || raw.endsWith("/images/profile.jpg") || raw === "images/profile.jpg") {
        return false;
    }
    if (isAdmin && raw === ADMIN_PHOTO) return false;
    return true;
}

function formatChatListTime(updatedAtMs, fallbackTime) {
    const ts = Number(updatedAtMs || 0);
    if (ts > 0) {
        const msgDate = new Date(ts);
        const now = new Date();
        const startToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
        const startYesterday = startToday - 86400000;
        const startWeek = startToday - 6 * 86400000;

        if (ts >= startToday) {
            return format12HourTime(msgDate);
        }
        if (ts >= startYesterday) {
            return "Yesterday";
        }
        if (ts >= startWeek) {
            return msgDate.toLocaleDateString(undefined, { weekday: "short" });
        }
        return msgDate.toLocaleDateString(undefined, { month: "short", day: "numeric" });
    }

    const str = String(fallbackTime || "").trim();
    if (!str) return "";
    const match24 = /^(\d{1,2}):(\d{2})$/.exec(str);
    if (match24) {
        const h = Number(match24[1]);
        const m = Number(match24[2]);
        if (h >= 0 && h <= 23 && m >= 0 && m <= 59) {
            const d = new Date();
            d.setHours(h, m, 0, 0);
            return format12HourTime(d);
        }
    }
    return str;
}

function format12HourTime(dateObj) {
    let hours = dateObj.getHours();
    const mins = String(dateObj.getMinutes()).padStart(2, "0");
    const ampm = hours >= 12 ? "PM" : "AM";
    hours = hours % 12;
    if (hours === 0) hours = 12;
    return `${hours}:${mins} ${ampm}`;
}

function resolvePartnerInfo(chatDoc, myUid) {
    if (chatDoc.isAdmin) {
        const adminInfo = chatDoc.participantInfo?.admin || {};
        return {
            uid: "admin",
            name: adminInfo.name || ADMIN_CHAT_NAME,
            username: adminInfo.username || ADMIN_USERNAME,
            serialCode: adminInfo.serialCode || ADMIN_SERIAL,
            phone: "+233 30 200 0001",
            photo: adminInfo.photo || ADMIN_PHOTO
        };
    }

    const participants = Array.isArray(chatDoc.participants) ? chatDoc.participants : [];
    const partnerUid = participants.find((id) => id !== myUid) || "";
    const pInfo = (chatDoc.participantInfo && chatDoc.participantInfo[partnerUid]) || {};
    const catalogMatch = ONLINE_FRIENDS_CATALOG.find(
        (f) => f.name.toLowerCase() === String(pInfo.name || "").toLowerCase()
    );
    return {
        uid: partnerUid,
        name: pInfo.name || pInfo.username || "AizerChat User",
        username: pInfo.username || "",
        serialCode: pInfo.serialCode || catalogMatch?.serialCode || "",
        phone: pInfo.phone || catalogMatch?.phone || "",
        photo: pInfo.photo || ""
    };
}

function mapChatDocToRow(docSnap) {
    const data = docSnap.data();
    const partner = resolvePartnerInfo(data, currentUser.uid);
    const unread = Number((data.unreadCount && data.unreadCount[currentUser.uid]) || 0);
    const archivedMap = getStorageMap("aizer_archived");
    const mutedMap = getStorageMap("aizer_muted");

    const hasExplicitPinned = typeof data.pinned === "boolean";
    const pinned = hasExplicitPinned ? data.pinned : data.isAdmin === true;

    return {
        id: docSnap.id,
        isAdmin: data.isAdmin === true,
        pinned,
        muted: mutedMap[docSnap.id] === true,
        archived: archivedMap[docSnap.id] === true,
        partnerUid: partner.uid,
        name: partner.name,
        username: partner.username,
        serialCode: partner.serialCode,
        phone: partner.phone,
        image: partner.photo,
        message: data.lastMessage || "Tap to start chatting",
        time: formatChatListTime(data.updatedAtMs, data.lastMessageTime),
        unread,
        favorite: data.favorite === true || data.isAdmin === true,
        group: data.group === true,
        updatedAtMs: Number(data.updatedAtMs || 0),
        lastMessageSenderId: data.lastMessageSenderId || "",
        lastMessageDelivered: data.lastMessageDelivered === true,
        lastMessageRead: data.lastMessageRead === true,
        typingStatus: data.typingStatus || {},
        activeInChat: data.activeInChat || {}
    };
}

function isChatPartnerTyping(chat) {
    const pUid = chat.isAdmin ? "admin" : chat.partnerUid;
    if (!pUid || !chat.typingStatus) return false;
    const ts = Number(chat.typingStatus[pUid] || 0);
    return ts > 0 && (Date.now() - ts) < 6500;
}

function isChatPartnerInside(chat) {
    const pUid = chat.isAdmin ? "admin" : chat.partnerUid;
    if (!pUid || !chat.activeInChat) return false;
    const ts = Number(chat.activeInChat[pUid] || 0);
    return ts > 0 && (Date.now() - ts) < 50000;
}

function normalizePreviewText(rawMessage) {
    const cleaned = String(rawMessage || "").replace(/\s*\n+\s*/g, " ").trim();
    if (!cleaned) return "Tap to start chatting";
    if (cleaned === "🎙️ Voice message") return "🎤 Voice note";
    return cleaned;
}

function sortHomeChats(chats) {
    return [...chats].sort((a, b) => {
        if (a.pinned && !b.pinned) return -1;
        if (!a.pinned && b.pinned) return 1;
        return (b.updatedAtMs || 0) - (a.updatedAtMs || 0);
    });
}

function filterHomeChats(list) {
    const isTextMode = localStorage.getItem("textMode") === "true";
    let base = list;

    if (isTextMode) {
        base = base.filter((c) => c.group !== true);
    }

    if (homeCurrentFilter === "Unread") {
        return base.filter((chat) => Number(chat.unread) > 0);
    }
    if (homeCurrentFilter === "Favorites") {
        return base.filter((chat) => chat.favorite === true);
    }
    if (homeCurrentFilter === "Groups") {
        return base.filter((chat) => chat.group === true);
    }
    return base;
}

function buildAvatarHTML(name, photoUrl, isAdmin = false, sizeClass = "") {
    const initial = escapeHTML(getAvatarInitial(name));
    const color = getAvatarColor(name, isAdmin);
    const showPhoto = hasCustomUploadedPhoto(photoUrl, isAdmin);

    if (showPhoto) {
        return `
            <img src="${escapeHTML(photoUrl)}" alt="${escapeHTML(name)}" onerror="this.style.display='none';this.nextElementSibling.style.display='flex';">
            <div class="avatarInitial ${sizeClass}" style="display:none;background:${color};">${initial}</div>
        `;
    }
    return `<div class="avatarInitial ${sizeClass}" style="background:${color};">${initial}</div>`;
}

function renderMessageTicksHTML(chat) {
    if (!chat.lastMessageSenderId || chat.lastMessageSenderId !== currentUser?.uid) {
        return "";
    }
    if (chat.lastMessageRead) {
        return `<span class="listTick read" title="Seen" aria-label="Seen"><svg width="12" height="12" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M1.5 8.5l3 3 6-6"/><path d="M5.8 11.5l1.2 1 7.2-7"/></svg></span>`;
    }
    if (chat.lastMessageDelivered) {
        return `<span class="listTick delivered" title="Delivered" aria-label="Delivered"><svg width="12" height="12" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M1.5 8.5l3 3 6-6"/><path d="M5.8 11.5l1.2 1 7.2-7"/></svg></span>`;
    }
    return `<span class="listTick sent" title="Sent" aria-label="Sent"><svg width="12" height="12" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 8.5l3.2 3.2L13 4.8"/></svg></span>`;
}

function buildChatPreviewHTML(chat) {
    if (isChatPartnerTyping(chat)) {
        return `<span class="typingPreview">typing<span class="typingDots" aria-hidden="true"><span>.</span><span>.</span><span>.</span></span></span>`;
    }
    const cleanText = normalizePreviewText(chat.message);
    const isMine = Boolean(chat.lastMessageSenderId && chat.lastMessageSenderId === currentUser?.uid);
    const youPrefix = isMine ? `<span class="youPrefix">You: </span>` : "";
    return `<span class="chatPreviewText">${youPrefix}${escapeHTML(cleanText)}</span>`;
}

function setOnlineMiniMode(mini) {
    const nextState = Boolean(mini);
    if (isOnlineMiniMode === nextState) return;
    isOnlineMiniMode = nextState;
    document.body.classList.toggle("online-mini", nextState);

    const miniContainer = document.getElementById("headerMiniOnline");
    if (miniContainer) {
        miniContainer.setAttribute("aria-hidden", nextState ? "false" : "true");
    }
}

function renderOnlineNowRow() {
    const section = document.getElementById("onlineNowSection");
    const listEl = document.getElementById("onlineNowList");
    const miniContainer = document.getElementById("headerMiniOnline");
    const miniAvatarsEl = document.getElementById("miniOnlineAvatars");
    const miniExpandBtn = document.getElementById("miniOnlineExpandBtn");
    if (!section || !listEl) return;

    const friendsToShow = [];
    const seenNames = new Set();

    // Always put AizerChat ADMIN first if present (or link directly to admin_<uid>)
    const adminChat = homeChats.find((c) => c.isAdmin);
    friendsToShow.push({
        kind: "admin",
        chatId: adminChat ? adminChat.id : `admin_${currentUser.uid}`,
        name: ADMIN_CHAT_NAME,
        shortName: "AizerChat",
        photo: adminChat?.image || "",
        isAdmin: true
    });
    seenNames.add(ADMIN_CHAT_NAME.toLowerCase());

    // Add real Firestore friends added by the user
    homeChats.forEach((chat) => {
        if (chat.isAdmin || chat.group) return;
        const lower = String(chat.name || "").toLowerCase();
        if (!lower || seenNames.has(lower)) return;
        seenNames.add(lower);
        friendsToShow.push({
            kind: "real",
            chat,
            chatId: chat.id,
            name: chat.name,
            shortName: chat.name.split(" ")[0],
            photo: chat.image || "",
            isAdmin: false
        });
    });

    // Add Online Now dummy friends (Kwame, Ama, Yaw, Efua, Kojo)
    ONLINE_FRIENDS_CATALOG.forEach((friend) => {
        const lower = friend.name.toLowerCase();
        if (seenNames.has(lower)) return;
        seenNames.add(lower);
        friendsToShow.push({
            kind: "catalog",
            catalogFriend: friend,
            name: friend.name,
            shortName: friend.name,
            photo: "",
            isAdmin: false
        });
    });

    if (friendsToShow.length === 0) {
        section.style.display = "none";
        if (miniContainer) miniContainer.style.display = "none";
        return;
    }

    section.style.display = "block";
    if (miniContainer) miniContainer.style.display = "inline-flex";

    listEl.innerHTML = "";
    friendsToShow.forEach((item) => {
        const chip = document.createElement("button");
        chip.type = "button";
        chip.className = "onlineFriendChip";
        chip.title = `Chat with ${item.name}`;

        chip.innerHTML = `
            <div class="onlineAvatarWrap">
                ${buildAvatarHTML(item.name, item.photo, item.isAdmin, "onlineSize")}
                <span class="onlineDot"></span>
            </div>
            <span class="onlineFriendName">${escapeHTML(item.shortName)}${item.isAdmin ? " ★" : ""}</span>
        `;

        chip.addEventListener("click", () => {
            openOnlineFriend(item);
        });

        listEl.appendChild(chip);
    });

    // Render 3 overlapping 32px mini avatars in the header for scrolled state
    if (miniAvatarsEl) {
        miniAvatarsEl.innerHTML = "";
        const miniList = friendsToShow.slice(0, 3);
        miniList.forEach((item, index) => {
            const btn = document.createElement("button");
            btn.type = "button";
            btn.className = "miniOnlineAvatarBtn";
            btn.style.zIndex = String(3 - index);
            btn.title = `Chat with ${item.name}`;
            btn.innerHTML = `
                ${buildAvatarHTML(item.name, item.photo, item.isAdmin, "miniSize")}
                <span class="miniOnlineDot"></span>
            `;
            btn.addEventListener("click", (e) => {
                e.stopPropagation();
                openOnlineFriend(item);
            });
            miniAvatarsEl.appendChild(btn);
        });

        if (miniExpandBtn) {
            miniExpandBtn.textContent = `${miniList.length} Online`;
        }
    }
}

function setupOnlineScrollBehavior() {
    const scrollArea = document.getElementById("homeScrollArea");
    const expandBtn = document.getElementById("miniOnlineExpandBtn");
    if (!scrollArea) return;

    let touchStartX = 0;
    let touchStartY = 0;

    scrollArea.addEventListener("scroll", () => {
        if (Date.now() < ignoreScrollCollapseUntil) return;
        const y = scrollArea.scrollTop;
        if (y > 16 && !isOnlineMiniMode) {
            setOnlineMiniMode(true);
        } else if (y <= 4 && isOnlineMiniMode) {
            setOnlineMiniMode(false);
        }
    }, { passive: true });

    scrollArea.addEventListener("wheel", (e) => {
        if (e.deltaY > 14 && !isOnlineMiniMode) {
            setOnlineMiniMode(true);
        } else if (e.deltaY < -14 && scrollArea.scrollTop <= 4 && isOnlineMiniMode) {
            setOnlineMiniMode(false);
        }
    }, { passive: true });

    scrollArea.addEventListener("touchstart", (e) => {
        if (e.touches.length !== 1) return;
        touchStartX = e.touches[0].clientX;
        touchStartY = e.touches[0].clientY;
    }, { passive: true });

    scrollArea.addEventListener("touchmove", (e) => {
        if (e.touches.length !== 1 || Date.now() < ignoreScrollCollapseUntil) return;
        const dx = e.touches[0].clientX - touchStartX;
        const dy = e.touches[0].clientY - touchStartY;

        if (Math.abs(dy) <= Math.abs(dx) * 1.35) return;

        // Finger drags up -> scrolling down -> shrink to mini row
        if (dy < -22 && !isOnlineMiniMode) {
            setOnlineMiniMode(true);
        } else if (dy > 26 && scrollArea.scrollTop <= 2 && isOnlineMiniMode) {
            // Finger pulls down at top -> expand back to full row
            setOnlineMiniMode(false);
        }
    }, { passive: true });

    if (expandBtn) {
        expandBtn.addEventListener("click", (e) => {
            e.stopPropagation();
            ignoreScrollCollapseUntil = Date.now() + 450;
            setOnlineMiniMode(false);
            if (scrollArea.scrollTop > 0) {
                scrollArea.scrollTo({ top: 0, behavior: "smooth" });
            }
        });
    }
}

async function openOnlineFriend(item) {
    if (item.chat) {
        openHomeChat(item.chat);
        return;
    }

    if (item.kind === "admin") {
        openHomeChat({
            id: `admin_${currentUser.uid}`,
            name: ADMIN_CHAT_NAME,
            partnerUid: "admin",
            isAdmin: true
        });
        return;
    }

    const friend = item.catalogFriend;
    if (!friend || !currentUser?.uid) return;

    const chatId = `${currentUser.uid}_friend_${friend.slug}`;
    const existing = homeChats.find((c) => c.id === chatId);
    if (existing) {
        openHomeChat(existing);
        return;
    }

    const partnerKey = `friend_${friend.slug}`;
    const now = Date.now();
    try {
        const chatRef = doc(db, "chats", chatId);
        const snap = await getDoc(chatRef);
        if (!snap.exists()) {
            await setDoc(chatRef, {
                id: chatId,
                isAdmin: false,
                pinned: false,
                participants: [currentUser.uid, partnerKey],
                participantInfo: {
                    [currentUser.uid]: {
                        uid: currentUser.uid,
                        name: currentUser.name || "Me",
                        username: currentUser.username || "",
                        serialCode: currentUser.serialCode || "",
                        photo: currentUser.photo || ""
                    },
                    [partnerKey]: {
                        uid: partnerKey,
                        name: friend.name,
                        username: friend.username,
                        serialCode: friend.serialCode,
                        phone: friend.phone,
                        photo: ""
                    }
                },
                lastMessage: friend.greeting,
                lastMessageTime: formatTimeShort(now),
                lastMessageSenderId: currentUser.uid,
                lastMessageMode: "data",
                lastMessageDelivered: true,
                lastMessageRead: true,
                unreadCount: { [currentUser.uid]: 0 },
                favorite: false,
                group: false,
                createdAt: serverTimestamp(),
                createdAtMs: now,
                updatedAt: serverTimestamp(),
                updatedAtMs: now
            });
        }
        openHomeChat({
            id: chatId,
            name: friend.name,
            partnerUid: partnerKey,
            isAdmin: false
        });
    } catch (err) {
        console.error("Failed opening online friend chat:", err);
        showToast("Could not open chat right now.");
    }
}

function closeOpenSwipe(exceptWrapper = null) {
    if (openSwipeWrapper && openSwipeWrapper !== exceptWrapper) {
        const card = openSwipeWrapper.querySelector(".chatCard");
        if (card) {
            card.style.transition = "transform .22s ease";
            card.style.transform = "translateX(0px)";
        }
        openSwipeWrapper.classList.remove("reveal-left", "reveal-right");
        openSwipeWrapper.dataset.swipeOffset = "0";
        openSwipeWrapper = null;
    }
}

function attachChatGestures(wrapper, card, chat) {
    let startX = 0;
    let startY = 0;
    let currentOffset = 0;
    let baseOffset = 0;
    let swiping = false;
    let movedFar = false;
    let longPressTimer = null;
    let longPressTriggered = false;

    const clearLongPress = () => {
        if (longPressTimer) {
            clearTimeout(longPressTimer);
            longPressTimer = null;
        }
    };

    card.addEventListener("pointerdown", (e) => {
        if (e.button !== 0 && e.pointerType === "mouse") return;
        startX = e.clientX;
        startY = e.clientY;
        baseOffset = Number(wrapper.dataset.swipeOffset || 0);
        currentOffset = baseOffset;
        swiping = false;
        movedFar = false;
        longPressTriggered = false;

        closeOpenSwipe(wrapper);

        clearLongPress();
        longPressTimer = setTimeout(() => {
            if (!movedFar && !swiping) {
                longPressTriggered = true;
                openChatActionModal(chat);
            }
        }, 480);
    });

    card.addEventListener("pointermove", (e) => {
        const dx = e.clientX - startX;
        const dy = e.clientY - startY;

        if (Math.abs(dx) > 8 || Math.abs(dy) > 8) {
            movedFar = true;
            clearLongPress();
        }

        if (!swiping && Math.abs(dx) > 12 && Math.abs(dx) > Math.abs(dy) * 1.15) {
            swiping = true;
        }

        if (swiping) {
            const raw = baseOffset + dx;
            currentOffset = Math.max(-138, Math.min(138, raw));
            wrapper.classList.toggle("reveal-left", currentOffset > 2);
            wrapper.classList.toggle("reveal-right", currentOffset < -2);
            card.style.transition = "none";
            card.style.transform = `translateX(${currentOffset}px)`;
        }
    });

    const finishGesture = () => {
        clearLongPress();
        if (!swiping) return;

        let snapped = 0;
        if (currentOffset <= -56) {
            snapped = -132;
        } else if (currentOffset >= 56) {
            snapped = 132;
        }
        card.style.transition = "transform .22s ease";
        card.style.transform = `translateX(${snapped}px)`;
        wrapper.classList.toggle("reveal-left", snapped > 0);
        wrapper.classList.toggle("reveal-right", snapped < 0);
        wrapper.dataset.swipeOffset = String(snapped);
        openSwipeWrapper = snapped !== 0 ? wrapper : null;
    };

    card.addEventListener("pointerup", finishGesture);
    card.addEventListener("pointercancel", finishGesture);

    card.addEventListener("contextmenu", (e) => {
        e.preventDefault();
        clearLongPress();
        openChatActionModal(chat);
    });

    card.addEventListener("click", () => {
        if (longPressTriggered) {
            longPressTriggered = false;
            return;
        }
        const offset = Number(wrapper.dataset.swipeOffset || 0);
        if (offset !== 0) {
            closeOpenSwipe();
            card.style.transition = "transform .22s ease";
            card.style.transform = "translateX(0px)";
            wrapper.classList.remove("reveal-left", "reveal-right");
            wrapper.dataset.swipeOffset = "0";
            return;
        }
        if (!movedFar) {
            openHomeChat(chat);
        }
    });
}

function buildSwipeChatItem(chat) {
    const wrapper = document.createElement("div");
    wrapper.className = "chatSwipeItem";
    wrapper.dataset.chatId = chat.id;
    wrapper.dataset.swipeOffset = "0";

    const leftActions = document.createElement("div");
    leftActions.className = "chatSwipeActionsLeft";
    leftActions.innerHTML = `
        <button type="button" class="swipeActionBtn pin">${chat.pinned ? "Unpin" : "Pin"}</button>
        <button type="button" class="swipeActionBtn mute">${chat.muted ? "Unmute" : "Mute"}</button>
    `;

    const rightActions = document.createElement("div");
    rightActions.className = "chatSwipeActionsRight";
    rightActions.innerHTML = `
        <button type="button" class="swipeActionBtn archive">${chat.archived ? "Restore" : "Archive"}</button>
        <button type="button" class="swipeActionBtn delete">Delete</button>
    `;

    const isUnread = Number(chat.unread) > 0;
    const typingNow = isChatPartnerTyping(chat);
    const insideNow = !typingNow && isChatPartnerInside(chat);

    const card = document.createElement("div");
    card.className = isUnread ? "chatCard unread" : "chatCard";
    card.dataset.chatId = chat.id;
    card.dataset.chatName = chat.name;

    const adminBadge = chat.isAdmin
        ? `<span class="adminBadge">ADMIN</span>`
        : "";
    const onlineInsideTag = insideNow
        ? `<span class="insideChatTag"><span class="insideDot"></span>Online</span>`
        : "";
    const pinIcon = chat.pinned
        ? `<span class="pinMiniIcon" title="Pinned">📌</span>`
        : "";
    const muteIcon = chat.muted
        ? `<span class="muteMiniIcon" title="Muted">🔕</span>`
        : "";

    const ticksHtml = typingNow ? "" : renderMessageTicksHTML(chat);

    card.innerHTML = `
        <div class="avatar">
            ${buildAvatarHTML(chat.name, chat.image, chat.isAdmin)}
            <div class="onlineDot"></div>
        </div>

        <div class="chatInfo">
            <div class="chatTopRow">
                <h3><span class="chatTitleName">${escapeHTML(chat.name)}</span>${adminBadge}${onlineInsideTag}</h3>
                <div class="chatTimeRow">${pinIcon}${muteIcon}<span>${escapeHTML(chat.time || "")}</span></div>
            </div>
            <div class="chatBottomRow">
                <p class="chatPreviewLine">${buildChatPreviewHTML(chat)}</p>
                ${
                    ticksHtml || isUnread
                        ? `<div class="chatBottomRight">${ticksHtml}${isUnread ? `<div class="badge">${Number(chat.unread)}</div>` : ""}</div>`
                        : ""
                }
            </div>
        </div>
    `;

    leftActions.querySelector(".pin").addEventListener("click", (e) => {
        e.stopPropagation();
        closeOpenSwipe();
        togglePinChat(chat);
    });
    leftActions.querySelector(".mute").addEventListener("click", (e) => {
        e.stopPropagation();
        closeOpenSwipe();
        toggleMuteChat(chat);
    });
    rightActions.querySelector(".archive").addEventListener("click", (e) => {
        e.stopPropagation();
        closeOpenSwipe();
        toggleArchiveChat(chat);
    });
    rightActions.querySelector(".delete").addEventListener("click", (e) => {
        e.stopPropagation();
        closeOpenSwipe();
        promptDeleteChat(chat);
    });

    attachChatGestures(wrapper, card, chat);

    wrapper.appendChild(leftActions);
    wrapper.appendChild(rightActions);
    wrapper.appendChild(card);
    return wrapper;
}

function loadHomeChats(list = homeChats, searchValue = "") {
    const chatList = document.getElementById("chatList");
    if (!chatList) return;

    chatList.innerHTML = "";
    openSwipeWrapper = null;

    const activeChats = list.filter((c) => !c.archived);
    const archivedChats = list.filter((c) => c.archived);

    if (activeChats.length === 0 && archivedChats.length === 0) {
        if (searchValue) {
            chatList.innerHTML = `
                <div class="emptyChats emptySearchBox">
                    <div>🔎</div>
                    <p>No chats found for "${escapeHTML(searchValue)}"</p>
                    <button type="button" id="clearSearchBtn" class="clearSearchBtn">Clear Search</button>
                </div>
            `;
            const clearBtn = document.getElementById("clearSearchBtn");
            if (clearBtn) {
                clearBtn.addEventListener("click", clearHomeSearch);
            }
        } else {
            chatList.innerHTML = `
                <div class="emptyChats">
                    <div>💬</div>
                    <p>No chats in ${escapeHTML(homeCurrentFilter)}. Tap a friend above or + Add Friend!</p>
                </div>
            `;
        }
        return;
    }

    const pinnedChats = activeChats.filter((c) => c.pinned);
    const regularChats = activeChats.filter((c) => !c.pinned);

    if (pinnedChats.length > 0) {
        const pinnedHeader = document.createElement("div");
        pinnedHeader.className = "chatSectionTitle";
        pinnedHeader.innerHTML = `<span>📌 Pinned</span>`;
        chatList.appendChild(pinnedHeader);

        pinnedChats.forEach((chat) => {
            chatList.appendChild(buildSwipeChatItem(chat));
        });
    }

    if (regularChats.length > 0) {
        if (pinnedChats.length > 0) {
            const allHeader = document.createElement("div");
            allHeader.className = "chatSectionTitle";
            allHeader.innerHTML = `<span>All Chats</span>`;
            chatList.appendChild(allHeader);
        }
        regularChats.forEach((chat) => {
            chatList.appendChild(buildSwipeChatItem(chat));
        });
    }

    if (archivedChats.length > 0) {
        const archivedToggle = document.createElement("button");
        archivedToggle.type = "button";
        archivedToggle.className = "archivedToggleBtn";
        archivedToggle.innerHTML = `
            <span>📦 Archived (${archivedChats.length})</span>
            <strong>${showArchivedSection ? "Hide Archived" : "Show Archived"}</strong>
        `;
        archivedToggle.addEventListener("click", () => {
            showArchivedSection = !showArchivedSection;
            applyHomeSearch();
        });
        chatList.appendChild(archivedToggle);

        if (showArchivedSection) {
            archivedChats.forEach((chat) => {
                chatList.appendChild(buildSwipeChatItem(chat));
            });
        }
    }
}

async function togglePinChat(chat) {
    if (!chat) return;
    const nextPinned = !chat.pinned;
    chat.pinned = nextPinned;

    homeChats = sortHomeChats(homeChats);
    applyHomeSearch();

    try {
        await updateDoc(doc(db, "chats", chat.id), {
            pinned: nextPinned
        });
        showToast(nextPinned ? `${chat.name} pinned to top` : `${chat.name} unpinned`);
    } catch {
        showToast("Could not update pin state.");
    }
}

function toggleMuteChat(chat) {
    if (!chat) return;
    const nextMuted = !chat.muted;
    setStorageMapFlag("aizer_muted", chat.id, nextMuted);
    chat.muted = nextMuted;
    applyHomeSearch();
    showToast(nextMuted ? `${chat.name} muted` : `${chat.name} unmuted`);
}

function toggleArchiveChat(chat) {
    if (!chat) return;
    const nextArchived = !chat.archived;
    setStorageMapFlag("aizer_archived", chat.id, nextArchived);
    chat.archived = nextArchived;
    applyHomeSearch();
    showToast(nextArchived ? `${chat.name} moved to Archived` : `${chat.name} restored from Archived`);
}

function openChatActionModal(chat) {
    activeActionChat = chat;
    const modal = document.getElementById("chatActionModal");
    if (!modal) return;

    document.getElementById("actionSheetTitle").textContent = chat.name;
    document.getElementById("actionSheetSubtitle").textContent = chat.isAdmin ? "Official AizerChat Admin" : (chat.username || chat.phone || "Direct Chat");
    document.getElementById("actionPinBtn").textContent = chat.pinned ? "📌 Unpin Chat" : "📌 Pin Chat";
    document.getElementById("actionMuteBtn").textContent = chat.muted ? "🔔 Unmute Notifications" : "🔕 Mute Notifications";
    document.getElementById("actionArchiveBtn").textContent = chat.archived ? "📤 Unarchive Chat" : "📦 Archive Chat";

    const delBtn = document.getElementById("actionDeleteBtn");
    delBtn.style.display = chat.isAdmin ? "none" : "flex";

    modal.style.display = "flex";
}

function closeChatActionModal() {
    const modal = document.getElementById("chatActionModal");
    if (modal) modal.style.display = "none";
    activeActionChat = null;
}

function promptDeleteChat(chat) {
    if (!chat) return;
    if (chat.isAdmin) {
        showToast("AizerChat Official Admin chat cannot be deleted.");
        return;
    }
    pendingDeleteChat = chat;
    const modal = document.getElementById("deleteChatModal");
    const desc = document.getElementById("deleteChatDesc");
    if (desc) {
        desc.textContent = `Delete conversation with ${chat.name}?`;
    }
    if (modal) modal.style.display = "flex";
}

function closeDeleteModal() {
    const modal = document.getElementById("deleteChatModal");
    if (modal) modal.style.display = "none";
    pendingDeleteChat = null;
}

async function confirmDeleteChat() {
    const target = pendingDeleteChat;
    closeDeleteModal();
    if (!target || target.isAdmin) return;

    homeChats = homeChats.filter((c) => c.id !== target.id);
    setStorageMapFlag("aizer_archived", target.id, false);
    setStorageMapFlag("aizer_muted", target.id, false);
    applyHomeSearch();

    try {
        await deleteDoc(doc(db, "chats", target.id));
        showToast(`Deleted chat with ${target.name}`);
    } catch {
        showToast("Could not delete chat right now.");
    }
}

function setupHomeModals() {
    const actionModal = document.getElementById("chatActionModal");
    const deleteModal = document.getElementById("deleteChatModal");

    document.getElementById("actionPinBtn")?.addEventListener("click", () => {
        const c = activeActionChat;
        closeChatActionModal();
        togglePinChat(c);
    });
    document.getElementById("actionMuteBtn")?.addEventListener("click", () => {
        const c = activeActionChat;
        closeChatActionModal();
        toggleMuteChat(c);
    });
    document.getElementById("actionArchiveBtn")?.addEventListener("click", () => {
        const c = activeActionChat;
        closeChatActionModal();
        toggleArchiveChat(c);
    });
    document.getElementById("actionDeleteBtn")?.addEventListener("click", () => {
        const c = activeActionChat;
        closeChatActionModal();
        promptDeleteChat(c);
    });
    document.getElementById("actionCancelBtn")?.addEventListener("click", closeChatActionModal);

    actionModal?.addEventListener("click", (e) => {
        if (e.target === actionModal) closeChatActionModal();
    });

    document.getElementById("cancelDeleteChatBtn")?.addEventListener("click", closeDeleteModal);
    document.getElementById("confirmDeleteChatBtn")?.addEventListener("click", confirmDeleteChat);

    deleteModal?.addEventListener("click", (e) => {
        if (e.target === deleteModal) closeDeleteModal();
    });
}

function openHomeChat(chat) {
    localStorage.setItem("currentChat", chat.name);
    localStorage.setItem("currentChatId", chat.id);
    localStorage.setItem("currentChatPartnerUid", chat.partnerUid || "");

    // Clear unread badge immediately when opened
    if (Number(chat.unread) > 0 && currentUser?.uid) {
        chat.unread = 0;
        applyHomeSearch();
        updateDoc(doc(db, "chats", chat.id), {
            [`unreadCount.${currentUser.uid}`]: 0,
            lastMessageDelivered: true,
            lastMessageRead: true
        }).catch(() => {});
    }

    if (window.innerWidth > window.innerHeight) {
        const url = new URL(window.location.href);
        url.searchParams.set("chatId", chat.id);
        url.searchParams.set("chat", chat.name);
        window.history.replaceState(null, "", url);
        showLandscapeChat(chat.id, chat.name);
        return;
    }

    window.location.href = `chat.html?chatId=${encodeURIComponent(chat.id)}`;
}

function showLandscapeChat(chatId, name) {
    const conversationFrame = document.getElementById("conversationFrame");
    const conversationEmpty = document.getElementById("conversationEmpty");
    if (!conversationFrame || !conversationEmpty) return;

    conversationEmpty.hidden = true;
    conversationFrame.hidden = false;

    if (conversationFrame.dataset.chatId !== chatId) {
        conversationFrame.dataset.chatId = chatId;
        conversationFrame.dataset.chatName = name || "";
        conversationFrame.onload = () => {
            if (typeof window.applyTheme === "function") {
                window.applyTheme();
            }
        };
        conversationFrame.src = `chat.html?chatId=${encodeURIComponent(chatId)}`;
    }
}

function syncHomeOrientation() {
    const isLandscape = window.innerWidth > window.innerHeight;
    const previousOrientation = homeIsLandscape;

    homeIsLandscape = isLandscape;
    document.body.classList.toggle("landscape-layout", isLandscape);

    const params = new URLSearchParams(window.location.search);
    const selectedChatId = params.get("chatId");
    const selectedChat = params.get("chat");

    if (isLandscape) {
        if (selectedChatId) {
            localStorage.setItem("currentChatId", selectedChatId);
            if (selectedChat) localStorage.setItem("currentChat", selectedChat);
            showLandscapeChat(selectedChatId, selectedChat);
        }
        return;
    }

    if (previousOrientation === true && selectedChatId) {
        window.location.href = `chat.html?chatId=${encodeURIComponent(selectedChatId)}`;
        return;
    }

    const conversationFrame = document.getElementById("conversationFrame");
    const conversationEmpty = document.getElementById("conversationEmpty");
    if (conversationFrame) {
        conversationFrame.hidden = true;
        conversationFrame.removeAttribute("src");
        delete conversationFrame.dataset.chatId;
        delete conversationFrame.dataset.chatName;
    }
    if (conversationEmpty) {
        conversationEmpty.hidden = false;
    }
}

function clearHomeSearch() {
    const searchInput = document.getElementById("searchInput");
    if (searchInput) {
        searchInput.value = "";
        searchInput.focus();
    }
    applyHomeSearch();
}

function applyHomeSearch() {
    const searchInput = document.getElementById("searchInput");
    const rawSearch = searchInput ? searchInput.value.trim() : "";
    const searchValue = rawSearch.toLowerCase();

    let results = [...homeChats];

    if (searchValue) {
        results = results.filter((chat) => {
            const name = String(chat.name || "").toLowerCase();
            const username = String(chat.username || "").toLowerCase();
            const serial = String(chat.serialCode || "").toLowerCase();
            const phone = String(chat.phone || "").toLowerCase();
            const message = String(chat.message || "").toLowerCase();
            return (
                name.includes(searchValue) ||
                username.includes(searchValue) ||
                serial.includes(searchValue) ||
                phone.includes(searchValue) ||
                message.includes(searchValue)
            );
        });
    }

    results = filterHomeChats(results);
    loadHomeChats(results, rawSearch);
    renderOnlineNowRow();
}

function setupHomeTabs() {
    const tabs = document.querySelectorAll(".tabs button");
    tabs.forEach((button) => {
        button.addEventListener("click", function () {
            tabs.forEach((tab) => tab.classList.remove("active"));
            this.classList.add("active");
            homeCurrentFilter = this.textContent.trim();
            applyHomeSearch();
        });
    });
}

function setupHomeSearch() {
    const searchInput = document.getElementById("searchInput");
    if (!searchInput) return;
    searchInput.addEventListener("input", applyHomeSearch);
}

// Mark incoming messages as delivered when the recipient's Chats list receives an update
async function markIncomingDelivered(chatId, myUid) {
    try {
        const msgsRef = collection(db, "chats", chatId, "messages");
        const q = query(msgsRef, where("delivered", "==", false));
        const snap = await getDocs(q);
        let markedAny = false;
        snap.forEach((mDoc) => {
            const d = mDoc.data();
            if (d.senderId && d.senderId !== myUid) {
                markedAny = true;
                updateDoc(doc(db, "chats", chatId, "messages", mDoc.id), {
                    delivered: true,
                    deliveredAtMs: d.deliveredAtMs || Date.now()
                }).catch(() => {});
            }
        });
        if (markedAny) {
            updateDoc(doc(db, "chats", chatId), {
                lastMessageDelivered: true
            }).catch(() => {});
        }
    } catch {
        // Ignore silent delivery tick failures
    }
}

function subscribeToUserChats() {
    if (chatsUnsubscribe) chatsUnsubscribe();

    const q = query(
        collection(db, "chats"),
        where("participants", "array-contains", currentUser.uid)
    );

    chatsUnsubscribe = registerSnapshotCleanup(onSnapshot(
        q,
        (snapshot) => {
            const rows = [];
            snapshot.forEach((docSnap) => {
                const row = mapChatDocToRow(docSnap);
                rows.push(row);
                if (row.lastMessageSenderId && row.lastMessageSenderId !== currentUser.uid && !row.isAdmin) {
                    markIncomingDelivered(row.id, currentUser.uid);
                }
            });

            homeChats = sortHomeChats(rows);
            applyHomeSearch();
        },
        (err) => {
            console.error("Chats listener error:", err);
            try {
                handleFirestoreError(err, OperationType.LIST, "chats");
            } catch {
                // Error details logged cleanly
            }
        }
    ));
}

async function initializeHome() {
    const session = await requireAuth();
    if (!session) return;

    currentUser = session.profile;

    syncHomeOrientation();
    window.addEventListener("resize", syncHomeOrientation);

    setupHomeTabs();
    setupHomeSearch();
    setupHomeModals();
    setupOnlineScrollBehavior();

    // Re-filter and re-render badges/online colors when Data/Text or Theme toggles
    const modePill = document.getElementById("mode-pill");
    if (modePill) {
        modePill.addEventListener("click", () => {
            setTimeout(applyHomeSearch, 50);
        });
    }
    const themeBtn = document.getElementById("themeBtn");
    if (themeBtn) {
        themeBtn.addEventListener("click", () => {
            setTimeout(applyHomeSearch, 50);
        });
    }

    renderOnlineNowRow();
    subscribeToUserChats();

    const presenceTimer = setInterval(() => {
        const hasActiveIndicators = homeChats.some((c) => {
            const pUid = c.isAdmin ? "admin" : c.partnerUid;
            return (pUid && Number(c.typingStatus?.[pUid] || 0) > 0) ||
                (pUid && Number(c.activeInChat?.[pUid] || 0) > 0);
        });
        if (hasActiveIndicators) {
            applyHomeSearch();
        }
    }, 3000);

    window.addEventListener("pagehide", () => clearInterval(presenceTimer), { once: true });
    window.addEventListener("pageshow", (event) => {
        if (event.persisted && currentUser) {
            subscribeToUserChats();
        }
    });
}

if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initializeHome);
} else {
    initializeHome();
}
