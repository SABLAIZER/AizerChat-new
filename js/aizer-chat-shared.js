// Shared AizerChat utilities — first step toward a unified chat core

export const VOICE_SPEEDS = [1, 1.5, 2];
const VOICE_SPEED_KEY = "aizer_voice_speed";

export function formatVoiceTime(seconds) {
    if (!Number.isFinite(seconds) || seconds < 0) return "0:00";
    const whole = Math.max(0, Math.floor(seconds));
    return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, "0")}`;
}

export function normalizeVoiceSpeed(rate) {
    const n = Number(rate);
    return VOICE_SPEEDS.includes(n) ? n : 1;
}

export function getNextVoiceSpeed(current) {
    const norm = normalizeVoiceSpeed(current);
    const idx = VOICE_SPEEDS.indexOf(norm);
    return VOICE_SPEEDS[(idx + 1) % VOICE_SPEEDS.length];
}

export function formatSpeedLabel(rate) {
    const norm = normalizeVoiceSpeed(rate);
    return `${norm}x`;
}

export function getStoredVoiceSpeed() {
    try {
        return normalizeVoiceSpeed(localStorage.getItem(VOICE_SPEED_KEY));
    } catch {
        return 1;
    }
}

export function setStoredVoiceSpeed(rate) {
    const norm = normalizeVoiceSpeed(rate);
    try {
        localStorage.setItem(VOICE_SPEED_KEY, String(norm));
    } catch {
        // Ignore storage errors
    }
    return norm;
}

export function getOfflineQueueKey(uid, targetChatId) {
    const safeUid = String(uid || "anon").replace(/[^a-zA-Z0-9_-]/g, "_");
    const safeChat = String(targetChatId || "default").replace(/[^a-zA-Z0-9_-]/g, "_");
    return `aizer_offline_queue_${safeUid}_${safeChat}`;
}

export function loadOfflineQueue(key) {
    if (!key) return [];
    try {
        const raw = localStorage.getItem(key);
        if (!raw) return [];
        const parsed = JSON.parse(raw);
        return Array.isArray(parsed) ? parsed : [];
    } catch {
        return [];
    }
}

export function saveOfflineQueue(key, items) {
    if (!key) return false;
    const list = Array.isArray(items) ? items : [];
    try {
        if (list.length === 0) {
            localStorage.removeItem(key);
            return true;
        }
        // Keep queue bounded so localStorage stays healthy
        const trimmed = list.slice(-25);
        localStorage.setItem(key, JSON.stringify(trimmed));
        return true;
    } catch {
        // Quota exceeded — drop oldest entries and retry once
        try {
            const smaller = list.slice(-5);
            if (smaller.length === 0) {
                localStorage.removeItem(key);
                return false;
            }
            localStorage.setItem(key, JSON.stringify(smaller));
            return true;
        } catch {
            return false;
        }
    }
}

export function upsertOfflineQueueItem(key, entry) {
    if (!key || !entry || !entry.id) return false;
    const current = loadOfflineQueue(key);
    const idx = current.findIndex((item) => item && item.id === entry.id);
    if (idx >= 0) {
        current[idx] = entry;
    } else {
        current.push(entry);
    }
    return saveOfflineQueue(key, current);
}

export function removeOfflineQueueItem(key, id) {
    if (!key || !id) return;
    const current = loadOfflineQueue(key);
    const next = current.filter((item) => item && item.id !== id);
    if (next.length !== current.length) {
        saveOfflineQueue(key, next);
    }
}
