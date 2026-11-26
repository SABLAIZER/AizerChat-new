// =========================================================
// AIZERCHAT SIGN UP — Email/Password, Google, Apple + Unique Username
// =========================================================

import {
    auth,
    GoogleAuthProvider,
    OAuthProvider,
    createUserWithEmailAndPassword,
    updateProfile,
    signInWithPopup,
    signInWithRedirect,
    getRedirectResult,
    onAuthStateChanged,
    signOut,
    getUserProfile,
    isUsernameAvailable,
    createUserWithUsername,
    validateUsernameFormat,
    saveUserToLocalCache,
    clearUserLocalCache,
    ensureAdminChat,
    showToast
} from "./aizer-core.js";

const signupGoogleCard = document.getElementById("signupGoogleCard");
const signupUsernameCard = document.getElementById("signupUsernameCard");

const emailSignupForm = document.getElementById("emailSignupForm");
const emailSignupUsername = document.getElementById("emailSignupUsername");
const emailSignupUsernameStatus = document.getElementById("emailSignupUsernameStatus");
const signupEmail = document.getElementById("signupEmail");
const signupPassword = document.getElementById("signupPassword");
const toggleSignupPassword = document.getElementById("toggleSignupPassword");
const createEmailAccountBtn = document.getElementById("createEmailAccountBtn");

const googleSignupBtn = document.getElementById("googleSignupBtn");
const appleSignupBtn = document.getElementById("appleSignupBtn");
const signupErrorMsg = document.getElementById("signupErrorMsg");

const signupGooglePhoto = document.getElementById("signupGooglePhoto");
const signupGoogleName = document.getElementById("signupGoogleName");
const signupGoogleEmail = document.getElementById("signupGoogleEmail");
const usernameInput = document.getElementById("signupUsername");
const usernameStatus = document.getElementById("signupUsernameStatus");
const createBtn = document.getElementById("createBtn");
const signupSwitchBtn = document.getElementById("signupSwitchBtn");

let currentUser = null;
let checkTimer = null;
let emailCheckTimer = null;
let isCreatingEmailAccount = false;

function showErr(msg, options = {}) {
    if (!signupErrorMsg) return;
    if (!msg) {
        signupErrorMsg.innerHTML = "";
        signupErrorMsg.style.display = "none";
        return;
    }
    signupErrorMsg.innerHTML = "";
    const textEl = document.createElement("div");
    textEl.textContent = msg;
    signupErrorMsg.appendChild(textEl);

    if (options.showCopyDomain) {
        const host = window.location.hostname;
        const row = document.createElement("div");
        row.style.cssText = "margin-top:8px;display:flex;align-items:center;justify-content:center;gap:6px;flex-wrap:wrap;";
        const codeEl = document.createElement("code");
        codeEl.textContent = host;
        codeEl.style.cssText = "background:rgba(0,0,0,0.3);padding:3px 7px;border-radius:6px;font-size:11px;color:#fff;word-break:break-all;";
        const copyBtn = document.createElement("button");
        copyBtn.type = "button";
        copyBtn.textContent = "Copy Domain";
        copyBtn.style.cssText = "border:none;border-radius:8px;padding:4px 10px;background:#2563EB;color:#fff;font-size:11px;font-weight:600;cursor:pointer;";
        copyBtn.addEventListener("click", async () => {
            try {
                await navigator.clipboard.writeText(host);
                showToast("Domain copied! Add it in Firebase Authentication → Authorized domains.");
            } catch {
                showToast(host);
            }
        });
        row.appendChild(codeEl);
        row.appendChild(copyBtn);
        signupErrorMsg.appendChild(row);
    }

    signupErrorMsg.style.display = "block";
}

function renderSignupAuthError(err, providerLabel = "Sign-Up") {
    const code = err?.code || "";
    if (code === "auth/unauthorized-domain") {
        showErr(
            "Add this domain in Firebase Console → Authentication → Settings → Authorized domains:",
            { showCopyDomain: true }
        );
    } else if (code === "auth/operation-not-allowed") {
        showErr(`${providerLabel} is not enabled yet in Firebase Console → Authentication → Sign-in method.`);
    } else if (code === "auth/email-already-in-use") {
        showErr("That email is already registered. Try signing in instead.");
    } else if (code === "auth/invalid-email") {
        showErr("Please enter a valid email address.");
    } else if (code === "auth/weak-password") {
        showErr("Password must be at least 6 characters.");
    } else if (code === "auth/popup-closed-by-user") {
        showErr("Sign-up cancelled. Tap the button again whenever you're ready.");
    } else if (code === "auth/network-request-failed") {
        showErr("Network error connecting to Firebase Auth. Check your internet connection.");
    } else {
        showErr(err?.message || `${providerLabel} failed. Please try again.`);
    }
}

async function checkAvailabilityForInput(inputEl, statusEl, defaultHint) {
    if (!inputEl || !statusEl) return;
    const raw = inputEl.value.trim();
    if (!raw) {
        statusEl.textContent = defaultHint;
        statusEl.style.color = "var(--sub)";
        return;
    }
    const fmt = validateUsernameFormat(raw);
    if (!fmt.valid) {
        statusEl.textContent = fmt.error;
        statusEl.style.color = "#ff6b6b";
        return;
    }
    statusEl.textContent = "Checking availability...";
    statusEl.style.color = "var(--sub)";
    try {
        const res = await isUsernameAvailable(raw);
        if (inputEl.value.trim() !== raw) return;
        if (res.available) {
            statusEl.textContent = `✓ ${res.username} is available`;
            statusEl.style.color = "#25D366";
        } else {
            statusEl.textContent = res.reason;
            statusEl.style.color = "#ff6b6b";
        }
    } catch {
        statusEl.textContent = "Could not check username right now.";
        statusEl.style.color = "#ff6b6b";
    }
}

async function handleAuthUser(firebaseUser) {
    if (!firebaseUser || isCreatingEmailAccount) return;
    try {
        const existing = await getUserProfile(firebaseUser.uid);
        if (existing && existing.username && existing.serialCode) {
            saveUserToLocalCache(existing);
            await ensureAdminChat(existing);
            window.location.href = "home.html";
            return;
        }
        currentUser = firebaseUser;
        if (signupGoogleCard) signupGoogleCard.style.display = "none";
        if (signupUsernameCard) signupUsernameCard.style.display = "block";
        if (signupGooglePhoto && firebaseUser.photoURL) signupGooglePhoto.src = firebaseUser.photoURL;
        if (signupGoogleName) signupGoogleName.textContent = firebaseUser.displayName || "Welcome to AizerChat";
        if (signupGoogleEmail) signupGoogleEmail.textContent = firebaseUser.email || "";

        if (usernameInput && !usernameInput.value) {
            const base = (firebaseUser.email?.split("@")[0] || firebaseUser.displayName || "user")
                .toLowerCase()
                .replace(/[^a-z0-9_]/g, "")
                .slice(0, 14);
            if (base.length >= 3) {
                usernameInput.value = "@" + base;
                checkAvailabilityForInput(
                    usernameInput,
                    usernameStatus,
                    "A unique Serial Code (e.g. AIZER-4821) is auto-generated"
                );
            }
            usernameInput.focus();
        }
    } catch (err) {
        console.warn("Signup auth check notice:", err?.code || err?.message);
        showErr(err?.message || "Could not verify account.");
    }
}

if (toggleSignupPassword && signupPassword) {
    toggleSignupPassword.addEventListener("click", () => {
        const nextType = signupPassword.type === "password" ? "text" : "password";
        signupPassword.type = nextType;
        toggleSignupPassword.textContent = nextType === "password" ? "👁" : "🙈";
    });
}

if (emailSignupUsername) {
    emailSignupUsername.addEventListener("input", () => {
        clearTimeout(emailCheckTimer);
        emailCheckTimer = setTimeout(() => {
            checkAvailabilityForInput(
                emailSignupUsername,
                emailSignupUsernameStatus,
                "Must be unique (letters, numbers, underscores)"
            );
        }, 350);
    });
}

if (emailSignupForm) {
    emailSignupForm.addEventListener("submit", async (e) => {
        e.preventDefault();
        showErr("");

        const rawUsername = (emailSignupUsername?.value || "").trim();
        const email = (signupEmail?.value || "").trim().toLowerCase();
        const password = signupPassword?.value || "";

        const fmt = validateUsernameFormat(rawUsername);
        if (!fmt.valid) {
            showErr(fmt.error);
            emailSignupUsername?.focus();
            return;
        }
        if (!email || !email.includes("@") || !email.includes(".")) {
            showErr("Please enter a valid email address.");
            signupEmail?.focus();
            return;
        }
        if (password.length < 6) {
            showErr("Password must be at least 6 characters.");
            signupPassword?.focus();
            return;
        }

        if (createEmailAccountBtn) {
            createEmailAccountBtn.disabled = true;
            createEmailAccountBtn.textContent = "Checking username...";
        }

        try {
            const avail = await isUsernameAvailable(rawUsername);
            if (!avail.available) {
                showErr(avail.reason);
                if (emailSignupUsernameStatus) {
                    emailSignupUsernameStatus.textContent = avail.reason;
                    emailSignupUsernameStatus.style.color = "#ff6b6b";
                }
                emailSignupUsername?.focus();
                return;
            }

            if (createEmailAccountBtn) createEmailAccountBtn.textContent = "Creating account...";
            isCreatingEmailAccount = true;
            const cred = await createUserWithEmailAndPassword(auth, email, password);
            await updateProfile(cred.user, { displayName: fmt.body }).catch(() => {});

            const profile = await createUserWithUsername(cred.user, rawUsername, {
                email,
                name: fmt.body
            });

            showToast(`Welcome ${profile.username}! ID: ${profile.serialCode}`);
            setTimeout(() => {
                window.location.href = "home.html";
            }, 500);
        } catch (err) {
            console.warn("Email signup notice:", err?.code || err?.message);
            renderSignupAuthError(err, "Email/Password Sign-Up");
        } finally {
            isCreatingEmailAccount = false;
            if (createEmailAccountBtn) {
                createEmailAccountBtn.disabled = false;
                createEmailAccountBtn.textContent = "Create Account";
            }
        }
    });
}

async function startOAuthSignup(provider, buttonEl, defaultLabel, providerLabel) {
    showErr("");
    const label = buttonEl ? buttonEl.querySelector("span") : null;
    if (buttonEl) buttonEl.disabled = true;
    if (label) label.textContent = `Connecting to ${providerLabel}...`;

    try {
        const res = await signInWithPopup(auth, provider);
        await handleAuthUser(res.user);
    } catch (err) {
        console.warn(`${providerLabel} sign-up notice:`, err?.code || err?.message);
        if (err && (err.code === "auth/popup-blocked" || err.code === "auth/cancelled-popup-request" || err.code === "auth/operation-not-supported-in-this-environment")) {
            try {
                await signInWithRedirect(auth, provider);
                return;
            } catch (redirErr) {
                renderSignupAuthError(redirErr, providerLabel);
            }
        } else {
            renderSignupAuthError(err, providerLabel);
        }
    } finally {
        if (buttonEl) buttonEl.disabled = false;
        if (label) label.textContent = defaultLabel;
    }
}

if (googleSignupBtn) {
    googleSignupBtn.addEventListener("click", () => {
        const provider = new GoogleAuthProvider();
        provider.setCustomParameters({ prompt: "select_account" });
        startOAuthSignup(provider, googleSignupBtn, "Continue with Google", "Google");
    });
}

if (appleSignupBtn) {
    appleSignupBtn.addEventListener("click", () => {
        const provider = new OAuthProvider("apple.com");
        provider.addScope("email");
        provider.addScope("name");
        startOAuthSignup(provider, appleSignupBtn, "Continue with Apple", "Apple");
    });
}

if (usernameInput) {
    usernameInput.addEventListener("input", () => {
        clearTimeout(checkTimer);
        checkTimer = setTimeout(() => {
            checkAvailabilityForInput(
                usernameInput,
                usernameStatus,
                "A unique Serial Code (e.g. AIZER-4821) is auto-generated"
            );
        }, 350);
    });
}

if (createBtn) {
    createBtn.addEventListener("click", async () => {
        if (!currentUser) {
            showErr("Please sign in first.");
            return;
        }
        const raw = usernameInput ? usernameInput.value.trim() : "";
        const fmt = validateUsernameFormat(raw);
        if (!fmt.valid) {
            if (usernameStatus) {
                usernameStatus.textContent = fmt.error;
                usernameStatus.style.color = "#ff6b6b";
            }
            usernameInput?.focus();
            return;
        }
        createBtn.disabled = true;
        createBtn.textContent = "Creating account...";
        try {
            const profile = await createUserWithUsername(currentUser, raw);
            showToast(`Account created! ${profile.username} • ${profile.serialCode}`);
            setTimeout(() => {
                window.location.href = "home.html";
            }, 500);
        } catch (err) {
            const msg = err?.message || "Could not create account.";
            if (usernameStatus) {
                usernameStatus.textContent = msg;
                usernameStatus.style.color = "#ff6b6b";
            }
            showToast(msg);
            createBtn.disabled = false;
            createBtn.textContent = "Continue to AizerChat";
        }
    });
}

if (signupSwitchBtn) {
    signupSwitchBtn.addEventListener("click", async () => {
        await signOut(auth);
        clearUserLocalCache();
        currentUser = null;
        if (usernameInput) usernameInput.value = "";
        if (signupUsernameCard) signupUsernameCard.style.display = "none";
        if (signupGoogleCard) signupGoogleCard.style.display = "block";
    });
}

getRedirectResult(auth).catch((err) => {
    if (err) {
        console.warn("Redirect sign-up notice:", err?.code || err?.message);
        renderSignupAuthError(err);
    }
});

onAuthStateChanged(auth, (user) => {
    if (user) handleAuthUser(user);
});
