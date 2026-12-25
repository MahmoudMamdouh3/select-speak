# SelectSpeak

A Brave / Chromium Manifest V3 extension that reads any selected English or Arabic text aloud on any webpage using studio-grade neural TTS voices.

## Features

- **Works on any webpage:** Uses a Shadow DOM floating speaker pill (isolated from page CSS) plus a right-click context menu and keyboard shortcuts that work even on strict-CSP pages (GitHub, Gmail, Reddit, X) and Brave's built-in PDF viewer.
- **English and Arabic only (with mixed-text switching):** Automatically detects English and Arabic text, splits mixed English/Arabic selections into per-language segments, and chunks long selections on sentence boundaries with next-chunk prefetching.
- **CSP-independent playback:** Synthesizes in the background service worker and plays in an MV3 offscreen document with pitch-preserved speed controls (`0.75×` – `1.5×`), pause/resume, and stop controls.
- **Modular neural TTS engines:**
  - **Local Neural HD (default, free, no API key):** Local loopback server (`server/tts_server.py`) powered by Microsoft Azure Neural HD voices via `edge-tts` (`en-US-AndrewMultilingualNeural`, `ar-EG-ShakirNeural`, `ar-SA-HamedNeural`, and more) with a 250-entry in-memory LRU cache.
  - **OpenAI TTS (optional):** `gpt-4o-mini-tts` and `tts-1-hd` via your API key.
  - **ElevenLabs (optional):** `eleven_multilingual_v2` and `eleven_flash_v2_5` via your API key.

## Project Structure

```text
.
├── extension/
│   ├── manifest.json               # Manifest V3 configuration
│   ├── icons/                      # 16, 48, 128px PNG icons
│   ├── shared/
│   │   ├── constants.js            # Voice catalogs, defaults, message types
│   │   └── language.js             # English/Arabic detection and mixed-text chunking
│   ├── background/
│   │   ├── providers.js            # Local Neural HD, OpenAI, and ElevenLabs providers
│   │   └── service-worker.js       # Context menu, shortcuts, prefetch queue, offscreen manager
│   ├── offscreen/
│   │   ├── offscreen.html          # MV3 offscreen audio host
│   │   └── offscreen.js            # Pitch-preserved HTMLAudioElement playback
│   ├── content/
│   │   └── content.js              # Shadow DOM selection pill and floating playback bar
│   └── popup/
│       ├── popup.html              # Extension popup settings UI
│       ├── popup.css               # Light/dark aware popup styles
│       └── popup.js                # Settings, health status, and voice test controls
├── server/
│   └── tts_server.py               # Loopback HTTP neural TTS server (127.0.0.1:8787)
├── scripts/
│   ├── generate_icons.py           # Generates extension PNG icons
│   └── install_service.sh          # Installs Linux systemd --user service (no sudo)
└── requirements.txt
```

## Setup

### 1. Start the Local Neural TTS Engine (Linux / Fedora)

Install and enable the user-level systemd service so it runs silently on login (no `sudo` required):

```bash
./scripts/install_service.sh
```

Or run it manually on any OS:

```bash
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
python3 server/tts_server.py
```

*(If you prefer using an OpenAI or ElevenLabs API key directly, skip step 1 and select your provider in the extension popup.)*

### 2. Load the Extension in Brave

1. Open `brave://extensions` in Brave.
2. Enable **Developer mode** (top right).
3. Click **Load unpacked** and select the `extension/` folder inside this repository.
4. Pin **SelectSpeak** to the toolbar, open the popup, verify the status shows **HD Ready**, and click **Test English** / **تجربة العربي**.

## Usage

- **Highlight any English or Arabic text** on any page and click the floating **Listen** button.
- **Right-click** selected text anywhere (including PDFs) → **Read aloud with SelectSpeak (EN / AR)**.
- **Keyboard shortcuts:**
  - `Alt+Shift+S` — Speak current selection
  - `Alt+Shift+P` — Pause / Resume
  - `Alt+Shift+X` — Stop playback
