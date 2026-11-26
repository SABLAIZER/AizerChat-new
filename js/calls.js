// =========================================================
// AIZERCHAT CALLS — REAL FIRESTORE CALL HISTORY & LAUNCHER
// =========================================================

import {
    db,
    collection,
    addDoc,
    query,
    where,
    onSnapshot,
    serverTimestamp,
    requireAuth,
    OperationType,
    handleFirestoreError,
    registerSnapshotCleanup,
    escapeHTML,
    showToast,
    ADMIN_PHOTO
} from "./aizer-core.js";

const callsListEl = document.getElementById("callsList");
const callsEmptyState = document.getElementById("callsEmptyState");
const searchInput = document.getElementById("searchCalls");
const tabs = document.querySelectorAll(".callTabs button");
const newCallBtn = document.getElementById("newCallBtn");
const openNewCallTopBtn = document.getElementById("openNewCallTopBtn");
const focusCallSearchBtn = document.getElementById("focusCallSearchBtn");

const newCallModal = document.getElementById("newCallModal");
const closeNewCallModal = document.getElementById("closeNewCallModal");
const callFriendList = document.getElementById("callFriendList");

let currentUser = null;
let allCalls = [];
let realFriends = [];
let activeFilter = "all";
let searchQuery = "";

function isTextMode() {
    return localStorage.getItem("aizerChatMode") === "text";
}

function formatCallDate(ms) {
    if (!ms) return "Just now";
    const d = new Date(ms);
    const now = new Date();
    const sameDay = d.toDateString() === now.toDateString();
    const timeStr = `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
    if (sameDay) return `Today ${timeStr}`;
    return `${d.toLocaleDateString()} ${timeStr}`;
}

function getPartnerFromCall(callDoc) {
    const isCaller = callDoc.callerId === currentUser.uid;
    return {
        uid: isCaller ? callDoc.receiverId : callDoc.callerId,
        name: isCaller ? (callDoc.receiverName || "Friend") : (callDoc.callerName || "Friend"),
        photo: isCaller ? (callDoc.receiverPhoto || ADMIN_PHOTO) : (callDoc.callerPhoto || ADMIN_PHOTO),
        direction: isCaller ? "outgoing" : (callDoc.status === "missed" ? "missed" : "incoming")
    };
}

function renderCalls() {
    if (!callsListEl) return;

    const existingCards = callsListEl.querySelectorAll(".callCard");
    existingCards.forEach((el) => el.remove());

    const filtered = allCalls.filter((c) => {
        const partner = getPartnerFromCall(c);
        if (activeFilter === "missed" && partner.direction !== "missed" && c.status !== "missed") {
            return false;
        }
        if (activeFilter === "video" && c.callType !== "video") {
            return false;
        }
        if (searchQuery) {
            return partner.name.toLowerCase().includes(searchQuery);
        }
        return true;
    });

    if (!filtered.length) {
        if (callsEmptyState) callsEmptyState.style.display = "flex";
        return;
    }

    if (callsEmptyState) callsEmptyState.style.display = "none";

    filtered.forEach((c) => {
        const partner = getPartnerFromCall(c);
        const card = document.createElement("div");
        card.className = "callCard";

        const directionLabel = partner.direction === "missed"
            ? "↙ Missed Call"
            : (partner.direction === "incoming" ? "↙ Incoming" : "↗ Outgoing");
        const typeLabel = c.callType === "video" ? " • Video" : "";

        card.innerHTML = `
            <img src="${escapeHTML(partner.photo)}" alt="">
            <div class="callInfo">
                <h3>${escapeHTML(partner.name)}</h3>
                <p>${escapeHTML(directionLabel + typeLabel)} • ${escapeHTML(formatCallDate(c.createdAtMs))}</p>
            </div>
            <button class="callBtn" type="button" title="${c.callType === "video" ? "Video call" : "Voice call"}">${c.callType === "video" ? "📹" : "☎"}</button>
        `;

        card.querySelector(".callBtn").addEventListener("click", () => {
            startCallWithFriend({
                uid: partner.uid,
                name: partner.name,
                photo: partner.photo,
                chatId: c.chatId || [currentUser.uid, partner.uid].sort().join("_")
            }, c.callType || "voice");
        });

        callsListEl.appendChild(card);
    });
}

async function startCallWithFriend(friend, callType = "voice") {
    if (isTextMode()) {
        showToast("SMS Mode: Switch to Data Mode to place voice/video calls.");
        return;
    }
    if (!currentUser || !friend?.uid) return;
    try {
        await addDoc(collection(db, "calls"), {
            chatId: friend.chatId,
            participants: [currentUser.uid, friend.uid],
            callerId: currentUser.uid,
            callerName: currentUser.name,
            callerPhoto: currentUser.photo || ADMIN_PHOTO,
            receiverId: friend.uid,
            receiverName: friend.name,
            receiverPhoto: friend.photo || ADMIN_PHOTO,
            callType,
            status: "outgoing",
            createdAt: serverTimestamp(),
            createdAtMs: Date.now()
        });
    } catch {
        // Proceed to chat even if call logging fails
    }
    localStorage.setItem("currentChat", friend.name);
    localStorage.setItem("currentChatId", friend.chatId);
    localStorage.setItem("currentChatPartnerUid", friend.uid);
    window.location.href = `chat.html?chatId=${encodeURIComponent(friend.chatId)}`;
}

function openFriendPicker() {
    if (!callFriendList || !newCallModal) return;
    callFriendList.innerHTML = "";

    if (!realFriends.length) {
        callFriendList.innerHTML = `
            <div style="text-align:center; padding:18px 10px; color:var(--sub); font-size:13px;">
                <p style="margin-bottom:12px;">You haven't added any friends yet.</p>
                <button type="button" id="callsAddFriendBtn" style="border:none;border-radius:14px;padding:10px 16px;background:var(--primary);color:#fff;font-weight:600;cursor:pointer;">+ Add Friend</button>
            </div>
        `;
        const btn = document.getElementById("callsAddFriendBtn");
        if (btn) btn.addEventListener("click", () => { window.location.href = "addfriend.html"; });
    } else {
        realFriends.forEach((friend) => {
            const row = document.createElement("div");
            row.className = "callFriendRow";
            row.innerHTML = `
                <img src="${escapeHTML(friend.photo || ADMIN_PHOTO)}" alt="">
                <div class="callFriendMeta">
                    <h4>${escapeHTML(friend.name)}</h4>
                    <small>${escapeHTML(friend.username || friend.serialCode || "")}</small>
                </div>
                <div class="callFriendActions">
                    <button type="button" class="voicePickBtn" title="Voice call">☎</button>
                    <button type="button" class="videoPickBtn" title="Video call">📹</button>
                </div>
            `;
            row.querySelector(".voicePickBtn").addEventListener("click", () => {
                newCallModal.style.display = "none";
                startCallWithFriend(friend, "voice");
            });
            row.querySelector(".videoPickBtn").addEventListener("click", () => {
                newCallModal.style.display = "none";
                startCallWithFriend(friend, "video");
            });
            callFriendList.appendChild(row);
        });
    }
    newCallModal.style.display = "flex";
}

if (newCallBtn) newCallBtn.addEventListener("click", openFriendPicker);
if (openNewCallTopBtn) openNewCallTopBtn.addEventListener("click", openFriendPicker);
if (closeNewCallModal) closeNewCallModal.addEventListener("click", () => {
    if (newCallModal) newCallModal.style.display = "none";
});
if (newCallModal) {
    newCallModal.addEventListener("click", (e) => {
        if (e.target === newCallModal) newCallModal.style.display = "none";
    });
}
if (focusCallSearchBtn && searchInput) {
    focusCallSearchBtn.addEventListener("click", () => searchInput.focus());
}

if (searchInput) {
    searchInput.addEventListener("input", () => {
        searchQuery = searchInput.value.trim().toLowerCase();
        renderCalls();
    });
}

tabs.forEach((tab) => {
    tab.addEventListener("click", () => {
        tabs.forEach((t) => t.classList.remove("active"));
        tab.classList.add("active");
        activeFilter = tab.dataset.filter || "all";
        renderCalls();
    });
});

let callsUnsub = null;
let callsFriendsUnsub = null;

function subscribeCallsAndFriends() {
    if (callsUnsub) callsUnsub();
    if (callsFriendsUnsub) callsFriendsUnsub();

    const callsQuery = query(
        collection(db, "calls"),
        where("participants", "array-contains", currentUser.uid)
    );
    callsUnsub = registerSnapshotCleanup(onSnapshot(callsQuery, (snap) => {
        const items = [];
        snap.forEach((docSnap) => {
            items.push({ id: docSnap.id, ...docSnap.data() });
        });
        items.sort((a, b) => Number(b.createdAtMs || 0) - Number(a.createdAtMs || 0));
        allCalls = items;
        renderCalls();
    }, (err) => {
        try {
            handleFirestoreError(err, OperationType.LIST, "calls");
        } catch {
            // Error details logged cleanly
        }
        renderCalls();
    }));

    const chatsQuery = query(
        collection(db, "chats"),
        where("participants", "array-contains", currentUser.uid)
    );
    callsFriendsUnsub = registerSnapshotCleanup(onSnapshot(chatsQuery, (snap) => {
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

async function init() {
    const isDarkMode = localStorage.getItem("theme") !== "false";
    document.body.classList.toggle("light-mode", !isDarkMode);

    const authData = await requireAuth();
    if (!authData) return;
    currentUser = authData.profile;
    subscribeCallsAndFriends();
    window.addEventListener("pageshow", (event) => {
        if (event.persisted && currentUser) {
            subscribeCallsAndFriends();
        }
    });
}

init();
