const DISCORD_CLIENT_ID = '1497585004874694857';
const API_URL = 'https://api.aida-bot.xyz';
const API_KEY = '__AIDA_API_KEY__';
const AUTO_LIMIT = 10;
const QUEUE_POLL_MS = 5000;
const SPINNER_FRAMES = ['|', '/', '-', '\\'];

const loginView   = document.getElementById('loginView');
const mainView    = document.getElementById('mainView');
const loginBtn    = document.getElementById('loginBtn');
const loginStatus = document.getElementById('loginStatus');
const logoutBtn   = document.getElementById('logoutBtn');
const userInfo    = document.getElementById('userInfo');
const playBtn     = document.getElementById('playBtn');
const autoToggle  = document.getElementById('autoToggle');
const autoCountEl = document.getElementById('autoCount');
const statusMsg   = document.getElementById('statusMessage');
const healthDot   = document.getElementById('healthDot');

let queuePollTimer = null;
let spinnerTimer = null;

function el(tag, opts = {}, ...children) {
    const node = document.createElement(tag);
    if (opts.class) node.className = opts.class;
    if (opts.text != null) node.textContent = opts.text;
    for (const child of children) if (child) node.appendChild(child);
    return node;
}

function showStatus(target, msg, cls = '') {
    target.textContent = msg;
    target.className = 'status-msg' + (cls ? ' ' + cls : '');
    if (cls) setTimeout(() => { target.textContent = ''; target.className = 'status-msg'; }, 3000);
}

function startSpinner(btn, label) {
    stopSpinner();
    let i = 0;
    const render = () => { btn.textContent = `[${SPINNER_FRAMES[i]}] ${label}`; i = (i + 1) % SPINNER_FRAMES.length; };
    render();
    spinnerTimer = setInterval(render, 120);
}

function stopSpinner() {
    if (spinnerTimer) { clearInterval(spinnerTimer); spinnerTimer = null; }
}

function renderAuto(autoMode, autoCount) {
    autoToggle.checked = !!autoMode;
    autoCountEl.textContent = `${autoCount ?? 0}/${AUTO_LIMIT}`;
    autoCountEl.style.color = autoMode ? '#00d4ff' : '#3a5a70';
}

function showMain(userId, username) {
    loginView.classList.add('hidden');
    mainView.classList.remove('hidden');
    userInfo.textContent = username || userId;
    if (!userId) {
        playBtn.disabled = true;
        autoToggle.disabled = true;
    }
    startQueuePolling();
    pingHealth();
}

function showLogin() {
    mainView.classList.add('hidden');
    loginView.classList.remove('hidden');
    stopQueuePolling();
}

async function pingHealth() {
    if (!healthDot) return;
    try {
        const res = await fetch(`${API_URL}/api/health`, { cache: 'no-store' });
        healthDot.className = res.ok ? 'health-dot online' : 'health-dot offline';
        healthDot.title = res.ok ? 'bot online' : `bot error ${res.status}`;
    } catch {
        healthDot.className = 'health-dot offline';
        healthDot.title = 'bot offline';
    }
}

function startQueuePolling() {
    stopQueuePolling();
    loadQueue();
    queuePollTimer = setInterval(loadQueue, QUEUE_POLL_MS);
}

function stopQueuePolling() {
    if (queuePollTimer) { clearInterval(queuePollTimer); queuePollTimer = null; }
}

// Init
chrome.storage.sync.get(['discordUserId', 'discordUsername'], (d) => {
    if (d.discordUserId) {
        showMain(d.discordUserId, d.discordUsername);
        chrome.storage.local.get(['autoMode', 'autoCount'], (l) => renderAuto(l.autoMode, l.autoCount));
    } else {
        showLogin();
    }
});

// Sync auto state from background
chrome.storage.onChanged.addListener((changes, area) => {
    if (area !== 'local') return;
    chrome.storage.local.get(['autoMode', 'autoCount'], (d) => {
        renderAuto(d.autoMode, d.autoCount);
        if (changes.autoMode?.newValue === false && changes.autoMode?.oldValue === true) {
            showStatus(statusMsg, `limit reached (${AUTO_LIMIT})`, 'text-error');
        }
    });
});

// Stop polling when popup closes (Chrome unloads anyway, but be explicit)
window.addEventListener('unload', () => { stopQueuePolling(); stopSpinner(); });

// Discord OAuth login
loginBtn.addEventListener('click', async () => {
    loginBtn.disabled = true;
    loginBtn.textContent = 'CONNECTING...';
    showStatus(loginStatus, '');

    try {
        const redirectUri = chrome.identity.getRedirectURL();
        const authUrl = new URL('https://discord.com/api/oauth2/authorize');
        authUrl.searchParams.set('client_id', DISCORD_CLIENT_ID);
        authUrl.searchParams.set('redirect_uri', redirectUri);
        authUrl.searchParams.set('response_type', 'token');
        authUrl.searchParams.set('scope', 'identify');

        const responseUrl = await new Promise((resolve, reject) => {
            chrome.identity.launchWebAuthFlow(
                { url: authUrl.toString(), interactive: true },
                (url) => {
                    if (chrome.runtime.lastError || !url) {
                        reject(new Error(chrome.runtime.lastError?.message || 'cancelled'));
                    } else {
                        resolve(url);
                    }
                }
            );
        });

        const fragment = new URL(responseUrl).hash.substring(1);
        const accessToken = new URLSearchParams(fragment).get('access_token');
        if (!accessToken) throw new Error('no token');

        const res = await fetch('https://discord.com/api/users/@me', {
            headers: { Authorization: `Bearer ${accessToken}` },
        });
        if (!res.ok) throw new Error('discord api error');
        const user = await res.json();

        await new Promise(r => chrome.storage.sync.set(
            { discordUserId: user.id, discordUsername: user.global_name || user.username }, r
        ));

        showMain(user.id, user.global_name || user.username);
        chrome.storage.local.get(['autoMode', 'autoCount'], (l) => renderAuto(l.autoMode, l.autoCount));
    } catch (err) {
        showStatus(loginStatus, err.message, 'text-error');
    } finally {
        loginBtn.disabled = false;
        loginBtn.innerHTML = `<svg width="18" height="18" viewBox="0 0 71 55" fill="none"><path d="M60.1 4.9A58.6 58.6 0 0 0 45.5.7a40.8 40.8 0 0 0-1.8 3.7 54.2 54.2 0 0 0-16.3 0A40.8 40.8 0 0 0 25.6.7 58.5 58.5 0 0 0 11 4.9C1.6 18.7-1 32.2.3 45.5a59 59 0 0 0 18 9.1 44.5 44.5 0 0 0 3.8-6.2 38.3 38.3 0 0 1-6-2.9l1.5-1.1a42 42 0 0 0 36 0l1.5 1.1a38.5 38.5 0 0 1-6 2.9 44.4 44.4 0 0 0 3.8 6.2 58.8 58.8 0 0 0 18-9.1c1.5-15.5-2.6-28.9-10.8-40.6ZM23.7 37.3c-3.5 0-6.4-3.2-6.4-7.2s2.8-7.2 6.4-7.2 6.5 3.2 6.4 7.2c0 4-2.8 7.2-6.4 7.2Zm23.6 0c-3.5 0-6.4-3.2-6.4-7.2s2.8-7.2 6.4-7.2 6.5 3.2 6.4 7.2c0 4-2.8 7.2-6.4 7.2Z" fill="currentColor"/></svg> LOGIN WITH DISCORD`;
    }
});

// Logout
logoutBtn.addEventListener('click', () => {
    chrome.storage.sync.remove(['discordUserId', 'discordUsername'], () => {
        chrome.storage.local.set({ autoMode: false, autoCount: 0 });
        showLogin();
    });
});

// Auto toggle
autoToggle.addEventListener('change', async () => {
    const turningOn = autoToggle.checked;

    if (turningOn) {
        const { discordUserId } = await new Promise(r => chrome.storage.sync.get(['discordUserId'], r));
        const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });

        if (tab?.url?.includes('youtube.com/watch') && discordUserId) {
            try {
                const res = await fetch(`${API_URL}/api/play`, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json', 'X-API-Key': API_KEY },
                    body: JSON.stringify({ url: tab.url, userId: discordUserId }),
                });
                const data = await res.json();
                if (res.ok) {
                    chrome.storage.local.set({ autoMode: true, autoCount: 1 }, () => renderAuto(true, 1));
                    showStatus(statusMsg, `▶ ${data.title}`, 'text-success');
                    return;
                }
            } catch { /* fall through */ }
        }

        chrome.storage.local.set({ autoMode: true, autoCount: 0 }, () => renderAuto(true, 0));
        showStatus(statusMsg, 'auto on', 'text-info');
    } else {
        chrome.storage.local.set({ autoMode: false, autoCount: 0 }, () => renderAuto(false, 0));
        showStatus(statusMsg, 'auto off', '');
    }
});

// Play button
playBtn.addEventListener('click', async () => {
    try {
        const { discordUserId } = await new Promise(r => chrome.storage.sync.get(['discordUserId'], r));
        if (!discordUserId) return;

        const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
        if (!tab?.url?.includes('youtube.com/')) throw new Error('not a youtube page');

        playBtn.className = 'btn-play';
        startSpinner(playBtn, 'SENDING');

        const response = await fetch(`${API_URL}/api/play`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', 'X-API-Key': API_KEY },
            body: JSON.stringify({ url: tab.url, userId: discordUserId }),
        });
        const data = await response.json();
        stopSpinner();
        if (!response.ok) throw new Error(data.error || `error ${response.status}`);

        playBtn.textContent = 'SENT ✓';
        playBtn.classList.add('success');
        showStatus(statusMsg, `▶ ${data.title}`, 'text-success');
        setTimeout(loadQueue, 1000);

    } catch (error) {
        stopSpinner();
        playBtn.textContent = 'FAILED';
        playBtn.classList.add('error');
        showStatus(statusMsg, error.message, 'text-error');
    } finally {
        setTimeout(() => {
            stopSpinner();
            playBtn.textContent = '▶ PLAY IN DISCORD';
            playBtn.className = 'btn-play';
        }, 3000);
    }
});

function renderTrack(track, opts = {}) {
    const wrap = el('div', { class: 'queue-track' });
    const icon = el('div', {
        class: 'queue-track-icon' + (opts.playing ? ' playing' : ''),
        text: opts.playing ? '▶' : String(opts.index),
    });
    const info = el('div', { class: 'queue-track-info' });
    info.appendChild(el('div', {
        class: 'queue-track-title' + (opts.playing ? ' playing' : ''),
        text: track.title || 'untitled',
    }));
    info.appendChild(el('div', {
        class: 'queue-track-dur',
        text: track.duration || '?',
    }));
    wrap.appendChild(icon);
    wrap.appendChild(info);
    return wrap;
}

async function loadQueue() {
    const { discordUserId } = await new Promise(r => chrome.storage.sync.get(['discordUserId'], r));
    if (!discordUserId) return;

    const queueSection = document.getElementById('queueSection');
    const queueList    = document.getElementById('queueList');
    const queueMeta    = document.getElementById('queueMeta');

    try {
        const res = await fetch(`${API_URL}/api/queue?userId=${discordUserId}`, {
            headers: { 'X-API-Key': API_KEY },
            cache: 'no-store',
        });
        if (!res.ok) {
            if (healthDot) { healthDot.className = 'health-dot offline'; healthDot.title = `api ${res.status}`; }
            return;
        }
        if (healthDot) { healthDot.className = 'health-dot online'; healthDot.title = 'bot online'; }
        const { currentTrack, tracks } = await res.json();

        if (!currentTrack && tracks.length === 0) {
            queueSection.classList.add('hidden');
            return;
        }

        queueList.replaceChildren();
        queueMeta.textContent = tracks.length ? `+${tracks.length}` : '';

        if (currentTrack) {
            queueList.appendChild(renderTrack(currentTrack, { playing: true }));
        }
        tracks.slice(0, 5).forEach((t, i) => {
            queueList.appendChild(renderTrack(t, { index: i + 1 }));
        });
        if (tracks.length > 5) {
            queueList.appendChild(el('div', { class: 'queue-empty', text: `+${tracks.length - 5} more` }));
        }

        queueSection.classList.remove('hidden');
    } catch {
        if (healthDot) { healthDot.className = 'health-dot offline'; healthDot.title = 'bot offline'; }
    }
}
