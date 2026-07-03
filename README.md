# Aida あいだ — Chrome Extension

[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)
![Manifest V3](https://img.shields.io/badge/Manifest-V3-4285F4?logo=googlechrome&logoColor=white)

A Chrome (Manifest V3) extension that sends the YouTube tab you're watching to the
**Aida** Discord music bot with one click or a keyboard shortcut (`Ctrl+Shift+P`).

## How it works

- Reads the active YouTube tab's URL and POSTs it to the bot's REST API.
- Optional Discord OAuth login (implicit flow) to identify which voice channel
  to play in. The access token is used once to fetch your user info, then
  discarded — it is never stored or sent to our server.

## Files

| File | Purpose |
|---|---|
| `manifest.json` | MV3 manifest (permissions, host permissions, commands) |
| `background.js` | Service worker — handles the keyboard command + auto-mode |
| `popup.js` / `popup.html` / `popup.css` | Popup UI |
| `icons/` | Extension icons |

## API key — build step

The extension authenticates to the bot API with an `X-API-Key` header.
The key is **not** stored in this repo — the source ships with a placeholder:

```js
const API_KEY = '__AIDA_API_KEY__';
```

Before packaging, replace `__AIDA_API_KEY__` in **both** `background.js` and
`popup.js` with your bot's actual `API_KEY`, then zip the folder and upload it
to the Chrome Web Store Developer Dashboard.

> Note: any published browser extension can be unzipped, so a key baked into the
> build is readable by end users. For this hobby bot that is acceptable — the
> API key only exists to stop drive-by abuse, not to defeat a determined attacker.
> Don't put high-value secrets in extension source.

## Config to keep in sync

The API base URL is hardcoded in three places — they must match:

- `background.js` → `API_URL`
- `popup.js` → `API_URL`
- `manifest.json` → `host_permissions`

When changing the domain, update all three, bump `version` in `manifest.json`,
then re-zip and re-upload.

## Load locally for development

1. `chrome://extensions` → enable **Developer mode**
2. **Load unpacked** → select this folder
3. (For real API calls, replace the `__AIDA_API_KEY__` placeholder first.)

## Related repositories

Part of the **Aida** project:

- 🤖 [aida-discord-bot](https://github.com/mumuhrk/aida-discord-bot) — the Discord music bot + REST API
- 🌐 [aida-website](https://github.com/mumuhrk/aida-website) — landing page, privacy & terms
- 🧩 **aida-extension** — this repo (Chrome extension)

## License

[MIT](LICENSE)
