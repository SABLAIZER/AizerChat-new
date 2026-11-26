// =========================================================
// AIZERCHAT — REAL-TIME FIRESTORE HOME.JS
// Real Chats + Pinned AizerChat Admin + Search + Filters
// =========================================================

import {
    db,
    collection,
    doc,
    getDocs,
    updateDoc,
    query,
    where,
    onSnapshot,
    requireAuth,
    OperationType,
    handleFirestoreError,
    registerSnapshotCleanup,
    ADMIN_CHAT_NAME,
    ADMIN_PHOTO,
    escapeHTML
} from "./aizer-core.js";

let currentUser = null;
let homeChats = [];
let homeCurrentFilter = "All";
let homeIsLandscape = null;
let chatsUnsubscribe = null;

function resolvePartnerInfo(chatDoc, myUid) {
    if (chatDoc.isAdmin) {
        const adminInfo = chatDoc.participantInfo?.admin || {};
        return {
            uid: "admin",
            name: adminInfo.name || ADMIN_CHAT_NAME,
            username: adminInfo.username || "@aizerchat",
            photo: adminInfo.photo || ADMIN_PHOTO
        };
    }

    const participants = Array.isArray(chatDoc.participants) ? chatDoc.participants : [];
    const partnerUid = participants.find((id) => id !== myUid) || "";
    const pInfo = (chatDoc.participantInfo && chatDoc.participantInfo[partnerUid]) || {};
    return {
        uid: partnerUid,
        name: pInfo.name || pInfo.username || "AizerChat User",
        username: pInfo.username || "",
        serialCode: pInfo.serialCode || "",
        photo: pInfo.photo || `https://ui-avatars.com/api/?name=${encodeURIComponent(pInfo.name || "User")}&background=2563EB&color=fff`
    };
}

function mapChatDocToRow(docSnap) {
    const data = docSnap.data();
    const partner = resolvePartnerInfo(data, currentUser.uid);
    const unread = Number((data.unreadCount && data.unreadCount[currentUser.uid]) || 0);

    return {
        id: docSnap.id,
        isAdmin: data.isAdmin === true,
        pinned: data.pinned === true || data.isAdmin === true,
        partnerUid: partner.uid,
        name: partner.name,
        username: partner.username,
        image: partner.photo,
        message: data.lastMessage || "Tap to start chatting",
        time: data.lastMessageTime || "",
        unread,
        favorite: data.favorite === true || data.isAdmin === true,
        group: data.group === true,
        updatedAtMs: Number(data.updatedAtMs || 0),
        lastMessageSenderId: data.lastMessageSenderId || ""
    };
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

    // SMS Mode is 1-on-1 only (no groups)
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

function loadHomeChats(list = homeChats) {
    const chatList = document.getElementById("chatList");
    if (!chatList) return;

    chatList.innerHTML = "";

    if (!list || list.length === 0) {
        chatList.innerHTML = `
            <div class="emptyChats">
                <div>💬</div>
                <p>No chats found. Tap + Add Friend to connect!</p>
            </div>
        `;
        return;
    }

    list.forEach((chat) => {
        const card = document.createElement("div");
        card.className = "chatCard";
        card.dataset.chatId = chat.id;
        card.dataset.chatName = chat.name;

        const badgeLabel = chat.isAdmin
            ? ` <span style="font-size:10px;padding:2px 6px;border-radius:10px;background:var(--primary);color:#fff;margin-left:4px;">ADMIN</span>`
            : "";

        card.innerHTML = `
            <div class="avatar">
                <img
                    src="${escapeHTML(chat.image || ADMIN_PHOTO)}"
                    alt="${escapeHTML(chat.name)}"
                >
                <div class="onlineDot"></div>
            </div>

            <div class="chatInfo">
                <h3>${escapeHTML(chat.name)}${badgeLabel}</h3>
                <p>${escapeHTML(chat.message || "")}</p>
            </div>

            <div class="chatMeta">
                <span>${escapeHTML(chat.time || "")}</span>
                ${
                    Number(chat.unread) > 0
                        ? `<div class="badge">${Number(chat.unread)}</div>`
                        : ""
                }
            </div>
        `;

        card.addEventListener("click", () => {
            openHomeChat(chat);
        });

        chatList.appendChild(card);
    });
}

function openHomeChat(chat) {
    localStorage.setItem("currentChat", chat.name);
    localStorage.setItem("currentChatId", chat.id);
    localStorage.setItem("currentChatPartnerUid", chat.partnerUid || "");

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

function applyHomeSearch() {
    const searchInput = document.getElementById("searchInput");
    const searchValue = searchInput ? searchInput.value.toLowerCase().trim() : "";

    let results = [...homeChats];

    if (searchValue) {
        results = results.filter((chat) => {
            const name = String(chat.name || "").toLowerCase();
            const username = String(chat.username || "").toLowerCase();
            const message = String(chat.message || "").toLowerCase();
            return (
                name.includes(searchValue) ||
                username.includes(searchValue) ||
                message.includes(searchValue)
            );
        });
    }

    results = filterHomeChats(results);
    loadHomeChats(results);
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
        snap.forEach((mDoc) => {
            const d = mDoc.data();
            if (d.senderId && d.senderId !== myUid) {
                updateDoc(doc(db, "chats", chatId, "messages", mDoc.id), {
                    delivered: true
                }).catch(() => {});
            }
        });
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

    // Re-filter when Data/Text mode toggles
    const modePill = document.getElementById("mode-pill");
    if (modePill) {
        modePill.addEventListener("click", () => {
            setTimeout(applyHomeSearch, 50);
        });
    }

    subscribeToUserChats();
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
