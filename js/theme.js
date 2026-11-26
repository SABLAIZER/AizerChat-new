(function () {
    function getStoredDarkMode() {
        try {
            return localStorage.getItem("theme") !== "false";
        } catch {
            return true;
        }
    }

    function applyImmediateTheme() {
        const isDark = getStoredDarkMode();
        const root = document.documentElement;
        if (root) {
            root.classList.toggle("light-mode", !isDark);
            root.style.colorScheme = isDark ? "dark" : "light";
        }
        if (document.body) {
            document.body.classList.toggle("light-mode", !isDark);
        }
    }

    applyImmediateTheme();

    document.addEventListener("DOMContentLoaded", applyImmediateTheme);
    window.addEventListener("pageshow", applyImmediateTheme);
    window.addEventListener("storage", function (event) {
        if (event.key === "theme") {
            applyImmediateTheme();
        }
    });
    window.addEventListener("message", function (event) {
        if (event.data && event.data.type === "aizer-theme") {
            applyImmediateTheme();
        }
    });
})();
