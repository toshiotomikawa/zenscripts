# ZenScripts

Userscripts and small Windows tools for calmer, cleaner computing.

## Userscripts

Install [Tampermonkey](https://www.tampermonkey.net/) or [Violentmonkey](https://violentmonkey.github.io/), then click a script's name. Installed scripts update from this repository.

A script's `@name` and `@namespace` must never change: userscript managers recognise an installed script by that pair, so a new one installs a duplicate instead of an update.

### Discord

| Script | What it does |
|---|---|
| [discord-copy-username](https://raw.githubusercontent.com/toshiotomikawa/zenscripts/main/discord-copy-username/discord-copy-username.user.js) | Copies a member's username from the moderator view |

### Instagram

| Script | What it does |
|---|---|
| [instagram-download-images-button](https://raw.githubusercontent.com/toshiotomikawa/zenscripts/main/instagram-download-images-button/instagram-download-images-button.user.js) | Saves a post's photo at highest available quality |

### Reddit

| Script | What it does |
|---|---|
| [old-reddit-screenshot-button](https://raw.githubusercontent.com/toshiotomikawa/zenscripts/main/old-reddit-screenshot-button/old-reddit-screenshot-button.user.js) | Saves a clean, evenly padded picture of a post or comment to Downloads and copies it |
| [reddit-screenshot-button](https://raw.githubusercontent.com/toshiotomikawa/zenscripts/main/reddit-screenshot-button/reddit-screenshot-button.user.js) | Does the same for a post or comment on the new design |

### WhatsApp

| Script | What it does |
|---|---|
| [whatsapp-toggle-sidebar](https://raw.githubusercontent.com/toshiotomikawa/zenscripts/main/whatsapp-toggle-sidebar/whatsapp-toggle-sidebar.user.js) | Adds a button that hides or shows the chat list |

### Wikipedia

| Script | What it does |
|---|---|
| [wikipedia-seamless-background](https://raw.githubusercontent.com/toshiotomikawa/zenscripts/main/wikipedia-seamless-background/wikipedia-seamless-background.user.js) | Fixes Wikipedia's mismatched background colors |

### X

| Script | What it does |
|---|---|
| [x-clean-left-sidebar](https://raw.githubusercontent.com/toshiotomikawa/zenscripts/main/x-clean-left-sidebar/x-clean-left-sidebar.user.js) | Hides `Calls`, `Creator Studio`, and `Premium` |
| [x-copy-content-button](https://raw.githubusercontent.com/toshiotomikawa/zenscripts/main/x-copy-content-button/x-copy-content-button.user.js) | Copies a post's text and images from its header |
| [x-copy-link-button](https://raw.githubusercontent.com/toshiotomikawa/zenscripts/main/x-copy-link-button/x-copy-link-button.user.js) | Copies a post's link from its header |
| [x-download-images-button](https://raw.githubusercontent.com/toshiotomikawa/zenscripts/main/x-download-images-button/x-download-images-button.user.js) | Saves a post's images at original quality, also with `D` |
| [x-download-videos-button](https://raw.githubusercontent.com/toshiotomikawa/zenscripts/main/x-download-videos-button/x-download-videos-button.user.js) | Saves a post's videos at source quality, also with `D` |
| [x-hide-analytics-banner](https://raw.githubusercontent.com/toshiotomikawa/zenscripts/main/x-hide-analytics-banner/x-hide-analytics-banner.user.js) | Hides the `Access your post analytics` banner |
| [x-hide-creator-subscribe-button](https://raw.githubusercontent.com/toshiotomikawa/zenscripts/main/x-hide-creator-subscribe-button/x-hide-creator-subscribe-button.user.js) | Hides creator `Subscribe` buttons |
| [x-hide-floating-chat-button](https://raw.githubusercontent.com/toshiotomikawa/zenscripts/main/x-hide-floating-chat-button/x-hide-floating-chat-button.user.js) | Hides the floating `Chat` button |
| [x-hide-floating-grok-button](https://raw.githubusercontent.com/toshiotomikawa/zenscripts/main/x-hide-floating-grok-button/x-hide-floating-grok-button.user.js) | Hides the floating `Grok` button |
| [x-hide-get-verified-button](https://raw.githubusercontent.com/toshiotomikawa/zenscripts/main/x-hide-get-verified-button/x-hide-get-verified-button.user.js) | Hides the `Get verified` pill on profiles |
| [x-hide-grok-button](https://raw.githubusercontent.com/toshiotomikawa/zenscripts/main/x-hide-grok-button/x-hide-grok-button.user.js) | Hides `Grok` from the left sidebar and each post |
| [x-hide-not-verified-banner](https://raw.githubusercontent.com/toshiotomikawa/zenscripts/main/x-hide-not-verified-banner/x-hide-not-verified-banner.user.js) | Hides the `not verified yet` banner on profiles |
| [x-hide-subscribe-button](https://raw.githubusercontent.com/toshiotomikawa/zenscripts/main/x-hide-subscribe-button/x-hide-subscribe-button.user.js) | Hides the Premium card in the sidebar |
| [x-hide-whats-happening](https://raw.githubusercontent.com/toshiotomikawa/zenscripts/main/x-hide-whats-happening/x-hide-whats-happening.user.js) | Hides the trending box in the sidebar |
| [x-screenshot-button](https://raw.githubusercontent.com/toshiotomikawa/zenscripts/main/x-screenshot-button/x-screenshot-button.user.js) | Saves a clean, evenly padded picture of a post, or of a Trending story's headline and summary, to Downloads and copies it, from its header |

### YouTube

| Script | What it does |
|---|---|
| [youtube-no-translate-button](https://raw.githubusercontent.com/toshiotomikawa/zenscripts/main/youtube-no-translate-button/youtube-no-translate-button.user.js) | Removes the translate button from comments |

### Any website

| Script | What it does |
|---|---|
| [page-download-markdown](https://raw.githubusercontent.com/toshiotomikawa/zenscripts/main/page-download-markdown/page-download-markdown.user.js) | Saves any page as a Markdown file for AI agents, from the script manager's menu or with `Alt+Shift+M` (overrides the page's own) |

### Every site at once

| Script | What it does |
|---|---|
| [zen-scripts-full](https://raw.githubusercontent.com/toshiotomikawa/zenscripts/main/zen-scripts-full/zen-scripts-full.user.js) | Bundles every site-specific userscript in this repository into one script |

## Firefox

- [Download Tab Images](https://github.com/toshiotomikawa/zenscripts/releases/download/firefox-tab-download-images-v0.2.0/Download-Tab-Images-0.2.0.xpi) adds `Download Images` to the tab menu and `Alt+Shift+D`, which save the images open in the selected tabs. Pages and other tabs are skipped. It updates itself.

## AutoHotkey

Run with [AutoHotkey v2](https://www.autohotkey.com/).

- [`ExplorerPasteIntoSelectedFolder.ahk`](autohotkey/ExplorerPasteIntoSelectedFolder.ahk) pastes into the selected folder in File Explorer; `Ctrl+V` works as usual otherwise.

## License

[MIT](LICENSE)
