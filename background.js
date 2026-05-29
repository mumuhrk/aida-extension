const API_URL = 'https://api.aida-bot.xyz';
const API_KEY = '__AIDA_API_KEY__';
const AUTO_LIMIT = 10;

const lastSentByTab = new Map();

function setBadge(text, color) {
    chrome.action.setBadgeText({ text: String(text) });
    if (color) chrome.action.setBadgeBackgroundColor({ color });
}

function getVideoId(url) {
    try {
        const u = new URL(url);
        if (!u.hostname.includes('youtube.com')) return null;
        if (!u.pathname.startsWith('/watch')) return null;
        return u.searchParams.get('v');
    } catch {
        return null;
    }
}

function notify(title, message) {
    try {
        chrome.notifications.create({
            type: 'basic',
            iconUrl: 'icons/icon128.png',
            title,
            message,
            silent: true,
            priority: 0,
        });
    } catch { /* notifications permission missing — ignore */ }
}

async function sendToBot(url, userId) {
    const res = await fetch(`${API_URL}/api/play`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-API-Key': API_KEY },
        body: JSON.stringify({ url, userId }),
    });
    let data = null;
    try { data = await res.json(); } catch { /* non-json */ }
    return { ok: res.ok, status: res.status, data };
}

async function handleNavigation(tabId, url) {
    const videoId = getVideoId(url);
    if (!videoId) return;

    const lastVideo = lastSentByTab.get(tabId);
    if (lastVideo === videoId) return;
    lastSentByTab.set(tabId, videoId);

    const local = await chrome.storage.local.get(['autoMode', 'autoCount']);
    if (!local.autoMode) return;

    const sync = await chrome.storage.sync.get(['discordUserId']);
    if (!sync.discordUserId) return;

    const count = local.autoCount || 0;
    if (count >= AUTO_LIMIT) {
        chrome.storage.local.set({ autoMode: false, autoCount: 0 });
        setBadge('', null);
        return;
    }

    try {
        const { ok, data } = await sendToBot(url, sync.discordUserId);
        if (!ok) return;

        const newCount = count + 1;
        if (newCount >= AUTO_LIMIT) {
            chrome.storage.local.set({ autoMode: false, autoCount: 0 });
            setBadge('OFF', '#ff2d78');
            setTimeout(() => setBadge('', null), 3000);
            notify('Aida — auto stopped', `reached ${AUTO_LIMIT}-track limit`);
        } else {
            chrome.storage.local.set({ autoCount: newCount });
            setBadge(`${newCount}`, '#00d4ff');
            if (data?.title) notify(`Aida — ${newCount}/${AUTO_LIMIT}`, `▶ ${data.title}`);
        }
    } catch (err) {
        console.error('[Aida] fetch error:', err.message);
    }
}

chrome.tabs.onUpdated.addListener((tabId, changeInfo) => {
    if (!changeInfo.url) return;
    if (!changeInfo.url.includes('youtube.com/watch')) return;
    handleNavigation(tabId, changeInfo.url);
});

chrome.tabs.onRemoved.addListener(tabId => {
    lastSentByTab.delete(tabId);
});

// Keyboard shortcut: Ctrl/Cmd+Shift+P → send current tab
chrome.commands.onCommand.addListener(async (command) => {
    if (command !== 'play-current-tab') return;

    const sync = await chrome.storage.sync.get(['discordUserId']);
    if (!sync.discordUserId) {
        notify('Aida — not logged in', 'Open the popup and log in with Discord first');
        return;
    }

    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    if (!tab?.url?.includes('youtube.com/watch')) {
        notify('Aida — not a YouTube video', 'Open a youtube.com/watch tab and try again');
        return;
    }

    try {
        const { ok, status, data } = await sendToBot(tab.url, sync.discordUserId);
        if (ok) {
            notify('Aida — queued', `▶ ${data?.title || 'sent'}`);
        } else {
            notify('Aida — failed', data?.error || `error ${status}`);
        }
    } catch (err) {
        notify('Aida — failed', err.message);
    }
});
