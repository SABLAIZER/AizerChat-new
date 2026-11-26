// =========================================================
// AIZERCHAT SIGN IN — Email/Username + Password, Google, Apple
// =========================================================

import {
    auth,
    GoogleAuthProvider,
    OAuthProvider,
    signInWithEmailAndPassword,
    sendPasswordResetEmail,
    signInWithPopup,
    signInWithRedirect,
    getRedirectResult,
    onAuthStateChanged,
    signOut,
    getUserProfile,
    isUsernameAvailable,
    createUserWithUsername,
    validateUsernameFormat,
    resolveEmailFromIdentifier,
    saveUserToLocalCache,
    clearUserLocalCache,
    ensureAdminChat,
    showToast
} from "./aizer-core.js";

const googleStepCard = document.getElementById("googleStepCard");
const usernameStepCard = document.getElementById("usernameStepCard");
const loginForm = document.getElementById("loginForm");
const loginIdentifier = document.getElementById("loginIdentifier");
const loginPassword = document.getElementById("loginPassword");
const showPasswordBtn = document.getElementById("showPassword");
const forgotPasswordBtn = document.getElementById("forgotPasswordBtn");
const emailLoginBtn = document.getElementById("emailLoginBtn");
const googleLoginBtn = document.getElementById("googleLoginBtn");
const appleLoginBtn = document.getElementById("appleLoginBtn");
const signupBtn = document.getElementById("signupBtn");
const authErrorMsg = document.getElementById("authErrorMsg");

const googleUserPhoto = document.getElementById("googleUserPhoto");
const googleUserName = document.getElementById("googleUserName");
const googleUserEmail = document.getElementById("googleUserEmail");
const usernameInput = document.getElementById("usernameInput");
const usernameStatusMsg = document.getElementById("usernameStatusMsg");
const completeSignupBtn = document.getElementById("completeSignupBtn");
const switchAccountBtn = document.getElementById("switchAccountBtn");

let activeFirebaseUser = null;
let availabilityTimer = null;

function showAuthNotice(msg, options = {}) {
    if (!authErrorMsg) return;
    if (!msg) {
        authErrorMsg.innerHTML = "";
        authErrorMsg.classList.remove("success");
        authErrorMsg.style.display = "none";
        return;
    }
    authErrorMsg.innerHTML = "";
    authErrorMsg.classList.toggle("success", Boolean(options.isSuccess));

    const textEl = document.createElement("div");
    textEl.textContent = msg;
    authErrorMsg.appendChild(textEl);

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
        authErrorMsg.appendChild(row);
    }

    authErrorMsg.style.display = "block";
}

function showUsernameStep(firebaseUser) {
    activeFirebaseUser = firebaseUser;
    if (googleStepCard) googleStepCard.style.display = "none";
    if (usernameStepCard) usernameStepCard.style.display = "block";
    if (googleUserPhoto && firebaseUser.photoURL) {
        googleUserPhoto.src = firebaseUser.photoURL;
    }
    if (googleUserName) {
        googleUserName.textContent = firebaseUser.displayName || "Welcome to AizerChat";
    }
    if (googleUserEmail) {
        googleUserEmail.textContent = firebaseUser.email || "";
    }
    if (usernameInput && !usernameInput.value) {
        const base = (firebaseUser.email?.split("@")[0] || firebaseUser.displayName || "user")
            .toLowerCase()
            .replace(/[^a-z0-9_]/g, "")
            .slice(0, 14);
        if (base.length >= 3) {
            usernameInput.value = "@" + base;
            checkUsernameLive();
        }
        usernameInput.focus();
    }
}

async function handleSignedInUser(firebaseUser) {
    if (!firebaseUser) {
        if (googleStepCard) googleStepCard.style.display = "block";
        if (usernameStepCard) usernameStepCard.style.display = "none";
        return;
    }

    try {
        const profile = await getUserProfile(firebaseUser.uid);
        if (profile && profile.username && profile.serialCode) {
            saveUserToLocalCache(profile);
            await ensureAdminChat(profile);
            window.location.href = "home.html";
            return;
        }
        showUsernameStep(firebaseUser);
    } catch (err) {
        console.warn("Profile verification notice:", err?.code || err?.message);
        showAuthNotice("Could not verify account: " + (err?.message || "Network error"));
    }
}

function renderFirebaseAuthError(err, providerLabel = "Sign-In") {
    const code = err?.code || "";
    if (code === "auth/unauthorized-domain") {
        showAuthNotice(
            "Add this domain in Firebase Console → Authentication → Settings → Authorized domains:",
            { showCopyDomain: true }
        );
    } else if (code === "auth/operation-not-allowed") {
        showAuthNotice(
            `${providerLabel} is not enabled yet in Firebase Console → Authentication → Sign-in method.`
        );
    } else if (code === "auth/invalid-credential" || code === "auth/wrong-password" || code === "auth/user-not-found") {
        showAuthNotice("Incorrect username/email or password.");
    } else if (code === "auth/invalid-email") {
        showAuthNotice("Please enter a valid email address or @username.");
    } else if (code === "auth/too-many-requests") {
        showAuthNotice("Too many attempts. Wait a moment or reset your password.");
    } else if (code === "auth/popup-closed-by-user") {
        showAuthNotice("Sign-in cancelled. Try again whenever you're ready.");
    } else if (code === "auth/network-request-failed") {
        showAuthNotice("Network error connecting to Firebase Auth. Check your internet connection.");
    } else {
        showAuthNotice(err?.message || `${providerLabel} failed. Please try again.`);
    }
}

async function startOAuthSignIn(provider, buttonEl, defaultLabel, providerLabel) {
    showAuthNotice("");
    const btnText = buttonEl ? buttonEl.querySelector("span") : null;
    if (buttonEl) buttonEl.disabled = true;
    if (btnText) btnText.textContent = `Connecting to ${providerLabel}...`;

    try {
        const result = await signInWithPopup(auth, provider);
        await handleSignedInUser(result.user);
    } catch (err) {
        console.warn(`${providerLabel} sign-in notice:`, err?.code || err?.message);
        if (err && (err.code === "auth/popup-blocked" || err.code === "auth/cancelled-popup-request" || err.code === "auth/operation-not-supported-in-this-environment")) {
            try {
                await signInWithRedirect(auth, provider);
                return;
            } catch (redirErr) {
                renderFirebaseAuthError(redirErr, providerLabel);
            }
        } else {
            renderFirebaseAuthError(err, providerLabel);
        }
    } finally {
        if (buttonEl) buttonEl.disabled = false;
        if (btnText) btnText.textContent = defaultLabel;
    }
}

if (loginForm) {
    loginForm.addEventListener("submit", async (e) => {
        e.preventDefault();
        showAuthNotice("");
        const identifier = (loginIdentifier?.value || "").trim();
        const password = loginPassword?.value || "";

        if (!identifier) {
            showAuthNotice("Enter your @username or email address.");
            loginIdentifier?.focus();
            return;
        }
        if (!password) {
            showAuthNotice("Enter your password.");
            loginPassword?.focus();
            return;
        }

        if (emailLoginBtn) {
            emailLoginBtn.disabled = true;
            emailLoginBtn.textContent = "Signing in...";
        }

        try {
            const resolvedEmail = await resolveEmailFromIdentifier(identifier);
            if (!resolvedEmail) {
                showAuthNotice("Account not found. Check your username/email or create an account.");
                return;
            }
            const cred = await signInWithEmailAndPassword(auth, resolvedEmail, password);
            await handleSignedInUser(cred.user);
        } catch (err) {
            console.warn("Email/username sign-in notice:", err?.code || err?.message);
            renderFirebaseAuthError(err, "Email/Password Sign-In");
        } finally {
            if (emailLoginBtn) {
                emailLoginBtn.disabled = false;
                emailLoginBtn.textContent = "Sign In";
            }
        }
    });
}

if (forgotPasswordBtn) {
    forgotPasswordBtn.addEventListener("click", async () => {
        showAuthNotice("");
        const identifier = (loginIdentifier?.value || "").trim();
        if (!identifier) {
            showAuthNotice("Enter your @username or email above first, then tap Forgot Password.");
            loginIdentifier?.focus();
            return;
        }
        forgotPasswordBtn.disabled = true;
        try {
            const resolvedEmail = await resolveEmailFromIdentifier(identifier);
            if (!resolvedEmail) {
                showAuthNotice("No account found for that username or email.");
                return;
            }
            await sendPasswordResetEmail(auth, resolvedEmail);
            showAuthNotice(`Password reset link sent to ${resolvedEmail}. Check your inbox.`, { isSuccess: true });
        } catch (err) {
            renderFirebaseAuthError(err, "Password Reset");
        } finally {
            forgotPasswordBtn.disabled = false;
        }
    });
}

if (showPasswordBtn && loginPassword) {
    showPasswordBtn.addEventListener("click", () => {
        const nextType = loginPassword.type === "password" ? "text" : "password";
        loginPassword.type = nextType;
        showPasswordBtn.textContent = nextType === "password" ? "👁" : "🙈";
    });
}

if (googleLoginBtn) {
    googleLoginBtn.addEventListener("click", () => {
        const provider = new GoogleAuthProvider();
        provider.setCustomParameters({ prompt: "select_account" });
        startOAuthSignIn(provider, googleLoginBtn, "Continue with Google", "Google");
    });
}

if (appleLoginBtn) {
    appleLoginBtn.addEventListener("click", () => {
        const provider = new OAuthProvider("apple.com");
        provider.addScope("email");
        provider.addScope("name");
        startOAuthSignIn(provider, appleLoginBtn, "Continue with Apple", "Apple");
    });
}

async function checkUsernameLive() {
    if (!usernameInput || !usernameStatusMsg) return;
    const raw = usernameInput.value.trim();
    if (!raw) {
        usernameStatusMsg.textContent = "Letters, numbers, and underscores only (3-20 chars)";
        usernameStatusMsg.style.color = "var(--sub)";
        return;
    }

    const fmt = validateUsernameFormat(raw);
    if (!fmt.valid) {
        usernameStatusMsg.textContent = fmt.error;
        usernameStatusMsg.style.color = "#ff6b6b";
        return;
    }

    usernameStatusMsg.textContent = "Checking availability...";
    usernameStatusMsg.style.color = "var(--sub)";

    try {
        const res = await isUsernameAvailable(raw);
        if (usernameInput.value.trim() !== raw) return;
        if (res.available) {
            usernameStatusMsg.textContent = `✓ ${res.username} is available`;
            usernameStatusMsg.style.color = "#25D366";
        } else {
            usernameStatusMsg.textContent = res.reason;
            usernameStatusMsg.style.color = "#ff6b6b";
        }
    } catch {
        usernameStatusMsg.textContent = "Could not check username right now.";
        usernameStatusMsg.style.color = "#ff6b6b";
    }
}

if (usernameInput) {
    usernameInput.addEventListener("input", () => {
        clearTimeout(availabilityTimer);
        availabilityTimer = setTimeout(checkUsernameLive, 350);
    });
    usernameInput.addEventListener("keydown", (e) => {
        if (e.key === "Enter" && completeSignupBtn) {
            completeSignupBtn.click();
        }
    });
}

if (completeSignupBtn) {
    completeSignupBtn.addEventListener("click", async () => {
        if (!activeFirebaseUser) {
            showAuthNotice("Please sign in first.");
            return;
        }
        const raw = usernameInput ? usernameInput.value.trim() : "";
        const fmt = validateUsernameFormat(raw);
        if (!fmt.valid) {
            if (usernameStatusMsg) {
                usernameStatusMsg.textContent = fmt.error;
                usernameStatusMsg.style.color = "#ff6b6b";
            }
            usernameInput?.focus();
            return;
        }

        completeSignupBtn.disabled = true;
        completeSignupBtn.textContent = "Creating your AizerChat ID...";

        try {
            const profile = await createUserWithUsername(activeFirebaseUser, raw);
            showToast(`Welcome ${profile.username}! Your ID: ${profile.serialCode}`);
            setTimeout(() => {
                window.location.href = "home.html";
            }, 500);
        } catch (err) {
            const msg = err?.message || "Could not create account.";
            if (usernameStatusMsg) {
                usernameStatusMsg.textContent = msg;
                usernameStatusMsg.style.color = "#ff6b6b";
            }
            showToast(msg);
            completeSignupBtn.disabled = false;
            completeSignupBtn.textContent = "Continue to AizerChat";
        }
    });
}

if (signupBtn) {
    signupBtn.addEventListener("click", () => {
        window.location.href = "signup.html";
    });
}

if (switchAccountBtn) {
    switchAccountBtn.addEventListener("click", async () => {
        await signOut(auth);
        clearUserLocalCache();
        activeFirebaseUser = null;
        if (usernameInput) usernameInput.value = "";
        if (usernameStepCard) usernameStepCard.style.display = "none";
        if (googleStepCard) googleStepCard.style.display = "block";
    });
}

getRedirectResult(auth).catch((err) => {
    if (err) {
        console.warn("Redirect sign-in notice:", err?.code || err?.message);
        renderFirebaseAuthError(err);
    }
});

onAuthStateChanged(auth, (user) => {
    if (user) {
        handleSignedInUser(user);
    }
});
