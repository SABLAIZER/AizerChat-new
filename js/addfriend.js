// =========================================================
// AIZERCHAT ADD FRIEND (Firestore Username or Serial Code)
// =========================================================

import {
    db,
    collection,
    doc,
    getDoc,
    getDocs,
    setDoc,
    query,
    where,
    limit,
    serverTimestamp,
    requireAuth,
    normalizeUsername,
    getChatIdForUsers,
    showToast
} from "./aizer-core.js";

const lookupInput = document.getElementById("friendLookup");
const addBtn = document.getElementById("addFriendBtn");
const feedbackEl = document.getElementById("addFriendFeedback");
const myUsernameLabel = document.getElementById("myUsernameLabel");
const mySerialLabel = document.getElementById("mySerialLabel");

let currentUser = null;

function setFeedback(message, isError = false) {
    if (!feedbackEl) return;
    feedbackEl.textContent = message;
    feedbackEl.style.color = isError ? "#ff6b6b" : "#25D366";
    feedbackEl.style.display = message ? "block" : "none";
}

async function initAddFriend() {
    const session = await requireAuth();
    if (!session) return;
    currentUser = session.profile;

    if (myUsernameLabel) myUsernameLabel.textContent = currentUser.username;
    if (mySerialLabel) mySerialLabel.textContent = currentUser.serialCode;
}

async function findUserByHandleOrCode(rawInput) {
    const trimmed = String(rawInput || "").trim();
    if (!trimmed) return null;

    const upper = trimmed.toUpperCase();
    if (upper.startsWith("AIZER-")) {
        const snap = await getDoc(doc(db, "serialCodes", upper));
        return snap.exists() ? snap.data() : null;
    }

    const handle = normalizeUsername(trimmed);
    const body = handle.startsWith("@") ? handle.slice(1) : handle;
    if (!body || !/^[a-z0-9_]+$/.test(body)) return null;
    const snap = await getDoc(doc(db, "usernames", body));
    return snap.exists() ? snap.data() : null;
}

async function handleAddFriend() {
    if (!currentUser) return;
    const raw = lookupInput ? lookupInput.value.trim() : "";

    if (!raw) {
        setFeedback("Please enter a @username or Serial Code (e.g. AIZER-4821).", true);
        lookupInput?.focus();
        return;
    }

    setFeedback("");
    if (addBtn) {
        addBtn.disabled = true;
        addBtn.textContent = "Searching...";
    }

    try {
        const friend = await findUserByHandleOrCode(raw);

        if (!friend) {
            setFeedback("User not found. Make sure your friend has created an AizerChat account.", true);
            return;
        }

        if (friend.uid === currentUser.uid) {
            setFeedback("That's your own account! Enter a friend's username or serial code.", true);
            return;
        }

        const chatId = getChatIdForUsers(currentUser.uid, friend.uid);
        const chatRef = doc(db, "chats", chatId);
        const existingChat = await getDoc(chatRef);
        const now = Date.now();

        const participantInfo = {
            [currentUser.uid]: {
                uid: currentUser.uid,
                name: currentUser.name,
                username: currentUser.username,
                serialCode: currentUser.serialCode,
                photo: currentUser.photo || ""
            },
            [friend.uid]: {
                uid: friend.uid,
                name: friend.name,
                username: friend.username,
                serialCode: friend.serialCode,
                photo: friend.photo || ""
            }
        };

        if (!existingChat.exists()) {
            await setDoc(chatRef, {
                id: chatId,
                isAdmin: false,
                pinned: false,
                participants: [currentUser.uid, friend.uid],
                participantInfo,
                lastMessage: `Connected with ${friend.username}`,
                lastMessageTime: "",
                lastMessageSenderId: currentUser.uid,
                lastMessageMode: "data",
                unreadCount: {
                    [currentUser.uid]: 0,
                    [friend.uid]: 0
                },
                favorite: false,
                group: false,
                createdAt: serverTimestamp(),
                createdAtMs: now,
                updatedAt: serverTimestamp(),
                updatedAtMs: now
            });
        } else {
            await setDoc(
                chatRef,
                { participantInfo },
                { merge: true }
            );
        }

        setFeedback(`Added ${friend.name} (${friend.username}) 🎉`, false);
        showToast(`${friend.name} added! Opening chat...`);

        localStorage.setItem("currentChat", friend.name);
        localStorage.setItem("currentChatId", chatId);
        localStorage.setItem("currentChatPartnerUid", friend.uid);

        setTimeout(() => {
            window.location.href = `chat.html?chatId=${encodeURIComponent(chatId)}`;
        }, 500);
    } catch (err) {
        console.error("Add friend error:", err);
        setFeedback("Error looking up user: " + (err?.message || "Please try again."), true);
    } finally {
        if (addBtn) {
            addBtn.disabled = false;
            addBtn.textContent = "Add Friend";
        }
    }
}

if (addBtn) {
    addBtn.addEventListener("click", handleAddFriend);
}

if (lookupInput) {
    lookupInput.addEventListener("keydown", (e) => {
        if (e.key === "Enter") {
            e.preventDefault();
            handleAddFriend();
        }
    });
}

initAddFriend();