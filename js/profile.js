// =========================================================
// AIZERCHAT PROFILE — REAL GOOGLE/FIRESTORE ACCOUNT & SMS QUOTA
// =========================================================

import {
    auth,
    db,
    doc,
    updateDoc,
    signOut,
    requireAuth,
    getSmsQuota,
    buySmsBundle,
    getAdminChatId,
    saveUserToLocalCache,
    clearUserLocalCache,
    compressImageFile,
    showToast,
    ADMIN_PHOTO
} from "./aizer-core.js";

const profilePhotoImg = document.getElementById("profilePhotoImg");
const profileDisplayName = document.getElementById("profileDisplayName");
const profileEmailText = document.getElementById("profileEmailText");
const profileUsernameBadge = document.getElementById("profileUsernameBadge");
const profileSerialBadge = document.getElementById("profileSerialBadge");
const copyUsernameBtn = document.getElementById("copyUsernameBtn");
const copySerialBtn = document.getElementById("copySerialBtn");

const editPhotoBtn = document.getElementById("editPhotoBtn");
const profilePhotoInput = document.getElementById("profilePhotoInput");
const accountCard = document.getElementById("accountCard");
const modeQuotaCard = document.getElementById("modeQuotaCard");
const modeStatusTitle = document.getElementById("modeStatusTitle");
const smsBalanceLine = document.getElementById("smsBalanceLine");
const buySmsBtn = document.getElementById("buySmsBtn");
const helpFeedbackCard = document.getElementById("helpFeedbackCard");
const privacyCard = document.getElementById("privacyCard");
const themeToggleProfileBtn = document.getElementById("themeToggleProfileBtn");

const editNameModal = document.getElementById("editNameModal");
const editNameInput = document.getElementById("editNameInput");
const cancelEditNameBtn = document.getElementById("cancelEditNameBtn");
const saveEditNameBtn = document.getElementById("saveEditNameBtn");

const logoutBtn = document.getElementById("logoutBtn");
const logoutModal = document.getElementById("logoutModal");
const cancelLogoutBtn = document.getElementById("cancelLogoutBtn");
const confirmLogoutBtn = document.getElementById("confirmLogoutBtn");

let currentUser = null;

function renderProfileHeader() {
    if (!currentUser) return;
    if (profilePhotoImg) profilePhotoImg.src = currentUser.photo || ADMIN_PHOTO;
    if (profileDisplayName) profileDisplayName.textContent = currentUser.name || "AizerChat User";
    if (profileEmailText) profileEmailText.textContent = currentUser.email || "Verified AizerChat Account";
    if (profileUsernameBadge) profileUsernameBadge.textContent = currentUser.username || "@user";
    if (profileSerialBadge) profileSerialBadge.textContent = currentUser.serialCode || "AIZER-0000";
}

function renderModeUI() {
    const mode = localStorage.getItem("aizerChatMode") === "text" ? "text" : "data";
    if (modeStatusTitle) {
        modeStatusTitle.textContent = mode === "text"
            ? "Current Mode: 🟢 SMS (Green)"
            : "Current Mode: 🔵 Data (Blue)";
    }
}

async function refreshSmsQuota() {
    if (!currentUser || !smsBalanceLine) return;
    try {
        const quota = await getSmsQuota(currentUser.uid);
        smsBalanceLine.textContent = `${quota.freeRemaining}/10 free SMS left today • ${quota.paidBalance} paid SMS`;
    } catch {
        smsBalanceLine.textContent = "10 free SMS/day • 1₵ = 30 SMS";
    }
}

async function copyText(val, label) {
    if (!val) return;
    try {
        await navigator.clipboard.writeText(val);
        showToast(`${label} copied: ${val}`);
    } catch {
        showToast(`${label}: ${val}`);
    }
}

if (copyUsernameBtn) {
    copyUsernameBtn.addEventListener("click", () => copyText(currentUser?.username, "Username"));
}
if (copySerialBtn) {
    copySerialBtn.addEventListener("click", () => copyText(currentUser?.serialCode, "Serial Code"));
}

async function syncPublicLookupFields(fields) {
    if (!currentUser) return;
    const tasks = [];
    if (currentUser.username) {
        const body = currentUser.username.replace(/^@/, "").toLowerCase();
        if (body) {
            tasks.push(updateDoc(doc(db, "usernames", body), fields).catch(() => {}));
        }
    }
    if (currentUser.serialCode) {
        tasks.push(updateDoc(doc(db, "serialCodes", currentUser.serialCode), fields).catch(() => {}));
    }
    await Promise.all(tasks);
}

if (editPhotoBtn && profilePhotoInput) {
    editPhotoBtn.addEventListener("click", () => profilePhotoInput.click());
    profilePhotoInput.addEventListener("change", async () => {
        const file = profilePhotoInput.files && profilePhotoInput.files[0];
        if (!file || !currentUser) return;
        try {
            const compressed = await compressImageFile(file, 500, 0.78);
            await updateDoc(doc(db, "users", currentUser.uid), { photo: compressed });
            await syncPublicLookupFields({ photo: compressed });
            currentUser.photo = compressed;
            saveUserToLocalCache(currentUser);
            renderProfileHeader();
            showToast("Profile photo updated!");
        } catch {
            showToast("Could not update profile photo.");
        }
    });
}

if (accountCard && editNameModal) {
    accountCard.addEventListener("click", () => {
        if (editNameInput) editNameInput.value = currentUser?.name || "";
        editNameModal.style.display = "flex";
    });
}
if (cancelEditNameBtn && editNameModal) {
    cancelEditNameBtn.addEventListener("click", () => {
        editNameModal.style.display = "none";
    });
}
if (saveEditNameBtn) {
    saveEditNameBtn.addEventListener("click", async () => {
        if (!currentUser) return;
        const nextName = (editNameInput?.value || "").trim();
        if (nextName.length < 2) {
            showToast("Enter at least 2 characters.");
            return;
        }
        saveEditNameBtn.disabled = true;
        try {
            await updateDoc(doc(db, "users", currentUser.uid), { name: nextName });
            await syncPublicLookupFields({ name: nextName });
            currentUser.name = nextName;
            saveUserToLocalCache(currentUser);
            renderProfileHeader();
            editNameModal.style.display = "none";
            showToast("Name updated!");
        } catch {
            showToast("Failed to update name.");
        } finally {
            saveEditNameBtn.disabled = false;
        }
    });
}

if (modeQuotaCard) {
    modeQuotaCard.addEventListener("click", () => {
        const next = localStorage.getItem("aizerChatMode") === "text" ? "data" : "text";
        localStorage.setItem("aizerChatMode", next);
        renderModeUI();
        showToast(next === "text" ? "Switched to 🟢 SMS Mode (Text-only)" : "Switched to 🔵 Data Mode (Full features)");
    });
}

if (buySmsBtn) {
    buySmsBtn.addEventListener("click", async (e) => {
        e.stopPropagation();
        if (!currentUser) return;
        buySmsBtn.disabled = true;
        buySmsBtn.textContent = "Adding...";
        try {
            await buySmsBundle(currentUser.uid);
            await refreshSmsQuota();
            showToast("Added 30 SMS credits (1 cedi bundle)!");
        } catch {
            showToast("Could not add SMS bundle.");
        } finally {
            buySmsBtn.disabled = false;
            buySmsBtn.textContent = "1₵ = 30 SMS";
        }
    });
}

if (helpFeedbackCard) {
    helpFeedbackCard.addEventListener("click", () => {
        if (!currentUser) return;
        const adminChatId = getAdminChatId(currentUser.uid);
        localStorage.setItem("currentChat", "AizerChat");
        localStorage.setItem("currentChatId", adminChatId);
        localStorage.setItem("currentChatPartnerUid", "admin");
        window.location.href = `chat.html?chatId=${encodeURIComponent(adminChatId)}`;
    });
}

if (privacyCard) {
    privacyCard.addEventListener("click", () => {
        showToast(`Your account (${currentUser?.username || ""}) is protected by Google Sign-In.`);
    });
}

if (themeToggleProfileBtn) {
    themeToggleProfileBtn.addEventListener("click", () => {
        const nextDark = typeof window.toggleTheme === "function"
            ? window.toggleTheme()
            : (() => {
                const currentDark = localStorage.getItem("theme") !== "false";
                const updated = !currentDark;
                localStorage.setItem("theme", String(updated));
                document.documentElement.classList.toggle("light-mode", !updated);
                document.body.classList.toggle("light-mode", !updated);
                return updated;
            })();
        showToast(nextDark ? "Dark mode enabled" : "Light mode enabled");
    });
}

if (logoutBtn && logoutModal) {
    logoutBtn.addEventListener("click", () => {
        logoutModal.style.display = "flex";
    });
}
if (cancelLogoutBtn && logoutModal) {
    cancelLogoutBtn.addEventListener("click", () => {
        logoutModal.style.display = "none";
    });
}
if (confirmLogoutBtn) {
    confirmLogoutBtn.addEventListener("click", async () => {
        confirmLogoutBtn.disabled = true;
        try {
            await signOut(auth);
        } catch {
            // Proceed to clear cache anyway
        }
        clearUserLocalCache();
        window.location.href = "login.html";
    });
}

async function init() {
    renderModeUI();
    const authData = await requireAuth();
    if (!authData) return;
    currentUser = authData.profile;
    renderProfileHeader();
    refreshSmsQuota();
}

init();
