# SwiftBar — Universal Keyboard Command Palette

> Press `Alt+K` (customizable at `chrome://extensions/shortcuts`) anywhere to fuzzy-search tabs, bookmarks, history, run browser actions, and calculate inline.

**Manifest V3 (`v1.0.0`)** · Local-First · Zero Login · Zero Tracking

![SwiftBar Preview](docs/preview.png)

## What It Can Do (Screenshots)

| 1. Command Palette | 2. Inline Calculator |
| :---: | :---: |
| ![1. Command Palette](docs/01-overview.png)<br>_Zero-latency switcher showing open tabs & recent items._ | ![2. Inline Calculator](docs/02-action.png)<br>_Evaluates math expressions live right inside the search bar._ |

| 3. Quick Browser Actions (>) | 4. Fuzzy Tab Search |
| :---: | :---: |
| ![3. Quick Browser Actions (>)](docs/03-controls.png)<br>_Type > to mute tabs, clear cache, reload, or copy URLs._ | ![4. Fuzzy Tab Search](docs/04-result.png)<br>_Keyboard-driven fuzzy match across tabs, bookmarks, and history._ |

## Overview
Spotlight-style command palette to search tabs, bookmarks, history, actions, and inline math. Built using `Toolbar Action Popup, Background Service Worker` with `chrome.storage.local` persistence and zero external dependencies.

## Features
- Unified fuzzy search across Open Tabs, Bookmarks (`b:`), History (`h:`), and Recently Closed (`c:`) with MRU ranking
- Inline quick Mute/Unmute and Close buttons directly on open tab results
- 13 instant browser commands (`>` Pin, Mute, Duplicate, Close Others, Clean URL, Sleep Background Tabs, etc.)
- 100% CSP-safe recursive-descent inline math calculator supporting `+ - * / %` modulo & percentages (zero `eval()`)
- Persistent Dark/Light/Auto theme, Clear Search, Clear MRU History, and Reset Prefs
- Works on `chrome://` pages via seamless popup fallback with honest error feedback

## Reset & Data Controls
Dedicated recovery and reset actions are built into the UI so you can clear state cleanly at any point:

- `Clear MRU`
- `Reset`

## Keyboard Shortcuts
- `Alt+K` — Open SwiftBar Command Palette

_Shortcuts can be customized anytime at `chrome://extensions/shortcuts`._

## Permissions & Privacy
**Permissions declared in `manifest.json`:** `tabs, bookmarks, history, sessions, storage, activeTab`

- **`tabs`**: Reads/manages open browser tabs, URLs, or titles only when performing user-initiated tab actions.
- **`bookmarks`**: Searches or reads local Chrome bookmarks for fast navigation.
- **`history`**: Searches local browsing history inside the command bar without uploading data.
- **`sessions`**: Queries recently closed tabs and windows locally for quick recovery.
- **`storage`**: Persists user preferences, rules, and local data inside `chrome.storage` without external servers.
- **`activeTab`**: Grants temporary access to the currently active tab solely upon explicit toolbar or shortcut invocation.

All data stays inside your browser profile. See [PRIVACY.md](PRIVACY.md).

## Install Locally (Developer Mode)
1. Clone or download this repository:
   ```bash
   git clone https://github.com/parthwagh9999/swiftbar.git
   ```
2. Open Chrome and go to `chrome://extensions`.
3. Enable **Developer mode** in the top-right corner.
4. Click **Load unpacked** and select the cloned `swiftbar` folder.

## Project Structure
```text
swiftbar/
.gitignore
LICENSE.md
PRIVACY.md
README.md
background.js
manifest.json
docs/
  preview.png
  01-overview.png
  02-action.png
  03-controls.png
  04-result.png
icons/
  icon128.png
  icon16.png
  icon48.png
popup/
  popup.css
  popup.html
  popup.js
utils/
  safe_calc.js
```

## License
Source-Available for **Personal, Non-Commercial Use Only**. See [LICENSE.md](LICENSE.md).
