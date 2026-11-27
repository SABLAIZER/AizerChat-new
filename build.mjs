import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const outDir = path.join(__dirname, "dist");

fs.rmSync(outDir, { recursive: true, force: true });
fs.mkdirSync(outDir, { recursive: true });

// Copy all root HTML entry pages
for (const entry of fs.readdirSync(__dirname, { withFileTypes: true })) {
    if (entry.isFile() && entry.name.endsWith(".html")) {
        fs.copyFileSync(path.join(__dirname, entry.name), path.join(outDir, entry.name));
    }
}

// Copy Firebase runtime configuration loaded by js/firebase.js
const firebaseConfig = path.join(__dirname, "firebase-applet-config.json");
if (fs.existsSync(firebaseConfig)) {
    fs.copyFileSync(firebaseConfig, path.join(outDir, "firebase-applet-config.json"));
}

// Copy public assets (e.g., uploaded wallpapers in public/assets)
const publicDir = path.join(__dirname, "public");
if (fs.existsSync(publicDir)) {
    fs.cpSync(publicDir, outDir, { recursive: true });
}

// Copy static asset directories
for (const dirName of ["css", "js", "images"]) {
    const srcDir = path.join(__dirname, dirName);
    if (fs.existsSync(srcDir)) {
        fs.cpSync(srcDir, path.join(outDir, dirName), { recursive: true });
    }
}

console.log("Built static bundle into dist/");
