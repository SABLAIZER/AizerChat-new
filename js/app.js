/* =========================================================
   AIZERCHAT V3
   GLOBAL APP.JS
   Theme + Data/Text Mode
   ========================================================= */


/* =========================================================
   GLOBAL STATE
   ========================================================= */

let isDarkMode = true;

let textMode =
    localStorage.getItem("textMode") === "true";


/* =========================================================
   APPLY DATA / TEXT MODE
   ========================================================= */

function applyAppMode() {

    textMode =
        localStorage.getItem("textMode") === "true";


    document.body.classList.remove(
        "dataMode",
        "textMode"
    );


    if (textMode) {

        document.body.classList.add("textMode");

        document.documentElement.style.setProperty(
            "--primary",
            "#25D366"
        );

        document.documentElement.style.setProperty(
            "--primary-dark",
            "#1DA851"
        );

        document.documentElement.style.setProperty(
            "--primary-glow",
            "rgba(37,211,102,.42)"
        );

    } else {

        document.body.classList.add("dataMode");

        document.documentElement.style.setProperty(
            "--primary",
            "#007AFF"
        );

        document.documentElement.style.setProperty(
            "--primary-dark",
            "#005ECB"
        );

        document.documentElement.style.setProperty(
            "--primary-glow",
            "rgba(0,122,255,.42)"
        );

    }


    updateModeButtons();
}


/* =========================================================
   UPDATE ALL MODE BUTTONS
   ========================================================= */

function updateModeButtons() {

    const buttons =
        document.querySelectorAll(
            "#mode-pill, .mode-pill"
        );


    buttons.forEach(function(button) {

        const icon =
            button.querySelector(
                "span:first-child"
            );

        const label =
            button.querySelector(
                "span:last-child"
            );


        if (textMode) {

            button.classList.remove("data");
            button.classList.add("text");


            if (icon) {
                icon.textContent = "🟢";
            }


            if (label) {
                label.textContent = "Text";
            }

        } else {

            button.classList.remove("text");
            button.classList.add("data");


            if (icon) {
                icon.textContent = "🔵";
            }


            if (label) {
                label.textContent = "Data";
            }

        }

    });

}


/* =========================================================
   TOGGLE DATA / TEXT MODE
   ========================================================= */

function toggleAppMode() {

    textMode = !textMode;


    localStorage.setItem(
        "textMode",
        textMode
    );


    applyAppMode();
}


/* =========================================================
   SETUP MODE BUTTONS
   ========================================================= */

function setupModeButtons() {

    const buttons =
        document.querySelectorAll(
            "#mode-pill, .mode-pill"
        );


    buttons.forEach(function(button) {

        if (
            button.dataset.modeReady === "true"
        ) {
            return;
        }


        button.dataset.modeReady = "true";


        button.addEventListener(
            "click",
            toggleAppMode
        );

    });

}


/* =========================================================
   THEME
   ========================================================= */

const themeBroadcast =
    typeof BroadcastChannel !== "undefined"
        ? new BroadcastChannel("aizerchat_theme")
        : null;

function syncThemeToFrames(darkMode) {

    const frames = document.querySelectorAll("iframe");

    frames.forEach(function (frame) {
        try {
            if (frame.contentDocument) {
                frame.contentDocument.documentElement.classList.toggle("light-mode", !darkMode);
                frame.contentDocument.documentElement.style.colorScheme = darkMode ? "dark" : "light";
                if (frame.contentDocument.body) {
                    frame.contentDocument.body.classList.toggle("light-mode", !darkMode);
                }
            }
        } catch {
            // Cross-origin frame ignored
        }

        try {
            if (frame.contentWindow) {
                frame.contentWindow.postMessage(
                    { type: "aizer-theme", isDarkMode: darkMode },
                    "*"
                );
            }
        } catch {
            // Ignore unreachable frame window
        }
    });
}

function applyTheme() {

    const savedTheme =
        localStorage.getItem("theme");


    isDarkMode =
        savedTheme !== "false";


    document.documentElement.classList.toggle(
        "light-mode",
        !isDarkMode
    );

    document.documentElement.style.colorScheme =
        isDarkMode ? "dark" : "light";


    if (document.body) {
        document.body.classList.toggle(
            "light-mode",
            !isDarkMode
        );
    }


    updateThemeButtons();
    syncThemeToFrames(isDarkMode);
}


/* =========================================================
   UPDATE THEME BUTTONS
   ========================================================= */

function updateThemeButtons() {

    const buttons =
        document.querySelectorAll(
            "#themeBtn, .themeBtn, #themeToggleProfileBtn"
        );


    buttons.forEach(function(button) {

        button.textContent =
            isDarkMode
            ? "🌙"
            : "☀️";

        button.title =
            isDarkMode
            ? "Switch to Light Mode"
            : "Switch to Dark Mode";

        button.setAttribute(
            "aria-label",
            button.title
        );

    });

}


/* =========================================================
   TOGGLE THEME
   ========================================================= */

function toggleTheme() {

    isDarkMode = !isDarkMode;


    localStorage.setItem(
        "theme",
        String(isDarkMode)
    );


    applyTheme();


    /*
       Re-apply Data/Text mode after
       theme changes so the correct
       blue/green accent remains active.
    */

    applyAppMode();


    if (themeBroadcast) {
        try {
            themeBroadcast.postMessage({ isDarkMode });
        } catch {
            // Ignore closed channel
        }
    }

    return isDarkMode;
}

window.applyTheme = applyTheme;
window.toggleTheme = toggleTheme;


/* =========================================================
   SETUP THEME BUTTONS
   ========================================================= */

function setupThemeButtons() {

    const buttons =
        document.querySelectorAll(
            "#themeBtn, .themeBtn"
        );


    buttons.forEach(function(button) {

        if (
            button.dataset.themeReady === "true"
        ) {
            return;
        }


        button.dataset.themeReady = "true";


        button.addEventListener(
            "click",
            toggleTheme
        );

    });

}


/* =========================================================
   GLOBAL APP INITIALIZATION
   ========================================================= */

function initializeApp() {

    /*
       Theme first
    */

    applyTheme();


    /*
       Then Data/Text mode
    */

    applyAppMode();


    /*
       Setup global controls
    */

    setupThemeButtons();

    setupModeButtons();

    window.addEventListener("storage", function(event) {

        if (event.key === "theme") {
            applyTheme();
            applyAppMode();
        } else if (event.key === "textMode") {
            applyAppMode();
        }

    });

    window.addEventListener("pageshow", function() {
        applyTheme();
        applyAppMode();
    });

    document.addEventListener("visibilitychange", function() {
        if (!document.hidden) {
            applyTheme();
            applyAppMode();
        }
    });

    window.addEventListener("message", function(event) {
        if (event.data && event.data.type === "aizer-theme") {
            applyTheme();
            applyAppMode();
        }
    });

    if (themeBroadcast) {
        themeBroadcast.addEventListener("message", function() {
            applyTheme();
            applyAppMode();
        });
    }

}


/* =========================================================
   START APP
   ========================================================= */

if (
    document.readyState === "loading"
) {

    document.addEventListener(
        "DOMContentLoaded",
        initializeApp
    );

} else {

    initializeApp();

}

