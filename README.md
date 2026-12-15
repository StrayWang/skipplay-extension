<div align="center">
  <a href="https://skipplay.app?utm_source=github&utm_medium=readme&utm_campaign=oss_extension">
    <img src="store-assets/promo-marquee-1400x560.jpg" alt="SkipPlay — Free Open-Source Ad-Free Player & Focus Extension for YouTube" width="100%" />
  </a>

  <h1>SkipPlay — Ad-Free Player &amp; Focus Extension for YouTube™</h1>

  <p>
    <strong>SkipPlay</strong> (<a href="https://skipplay.app?utm_source=github&utm_medium=readme">skipplay.app</a>) is a free, open-source Manifest V3 browser extension for <strong>Chrome, Edge, Brave, Opera, Vivaldi, and Firefox</strong> that blocks YouTube™ ads, hides Shorts, and opens any video or YouTube Music™ track in the clean <a href="https://skipplay.app?utm_source=github&utm_medium=readme">SkipPlay web player</a> with one click.
  </p>

  <p>
    <a href="https://skipplay.app?utm_source=github&utm_medium=badge"><img src="https://img.shields.io/badge/Web%20App-skipplay.app-4759FC?style=for-the-badge" alt="SkipPlay Web App" /></a>
    <a href="https://skipplay.app/chrome-extension?utm_source=github&utm_medium=badge"><img src="https://img.shields.io/badge/Manifest-V3%20Ready-22D3A7?style=for-the-badge" alt="Manifest V3" /></a>
    <a href="LICENSE"><img src="https://img.shields.io/badge/License-MIT-slate?style=for-the-badge" alt="MIT License" /></a>
    <a href="https://buymeacoffee.com/skipplay?utm_source=github&utm_medium=readme"><img src="https://img.shields.io/badge/Support-Buy%20Me%20a%20Coffee-FFB95C?style=for-the-badge" alt="Buy Me a Coffee" /></a>
  </p>

  <p>
    <a href="https://skipplay.app?utm_source=github&utm_medium=nav">Open Web Player</a> ·
    <a href="https://skipplay.app/chrome-extension?utm_source=github&utm_medium=nav">Download Extension</a> ·
    <a href="https://skipplay.app/youtube-music-without-ads?utm_source=github&utm_medium=nav">YouTube Music Background Play</a> ·
    <a href="https://skipplay.app/about?utm_source=github&utm_medium=nav">Why We Built SkipPlay</a>
  </p>
</div>

---

## Why SkipPlay? (3-Layer Shield + 1-Click Clean Player)

Traditional ad blockers often trigger YouTube™ anti-adblock warnings or break after player script updates, while redirect-only extensions force you to leave YouTube™ for every video. **SkipPlay** gives you both in one lightweight, transparent, 100% local package:

1. **Scoped MV3 Network Layer (`rules/youtube-ad-rules.json`)**: Uses Chrome/Firefox `declarativeNetRequest` rules restricted strictly to YouTube™ initiator domains—never interfering with unrelated websites.
2. **MAIN-World JSON Pruner (`page-interceptor.js`)**: Strips `adPlacements`, `playerAds`, `adSlots`, and enforcement dialogs from YouTube™ player responses at `document_start`, with a 0-second fast-forward fallback that **restores your original mute state and playback speed**.
3. **Zero-FOUC Cosmetic & Shorts Cleaner (`styles.css` + `content.js`)**: Hides promoted feed cards, masthead banners, sidebar ads, and YouTube™ Shorts across Home, Search, Channels, and Navigation.
4. **1-Click SkipPlay Handoff (With Timestamp Resume)**: Injects clean inline `SkipPlay` badges on YouTube™ and YouTube Music™ cards plus a Watch page pill button that opens `https://skipplay.app/watch?v=...&t=...` right where you left off.
5. **100% Local Privacy & Creator Whitelist**: Zero analytics, zero remote code, zero login required. Inspect every line of code in this repository.

---

## Screenshots

| Kinetic Studio Control Panel | 1-Click Inline Badges & Watch Bar | Privacy, YouTube Music & Whitelist |
| :---: | :---: | :---: |
| ![Kinetic Studio Popup](store-assets/screenshot-1-kinetic-studio.jpg) | ![1-Click Inline Badges](store-assets/screenshot-2-inline-badges.jpg) | ![Privacy and Focus](store-assets/screenshot-3-privacy-music.jpg) |

---

## Go Further with the Free SkipPlay.app Web Suite

The browser extension handles desktop Chromium and Firefox seamlessly. Pair it with the full **[SkipPlay.app Web Player](https://skipplay.app?utm_source=github&utm_medium=ecosystem)** for features no browser extension alone can offer:

| Feature / Capability | SkipPlay Extension (This Repo) | [SkipPlay.app Web Suite](https://skipplay.app?utm_source=github&utm_medium=table) | Standard Ad Blockers | YouTube Premium (\$13.99/mo) |
| :--- | :---: | :---: | :---: | :---: |
| **Price** | **Free (MIT)** | **Free (No Login)** | Free | \$167.88 / year |
| **Ad-Free YouTube™ & YT Music™** | Yes (3-Layer MV3) | Yes (Clean Frame) | Frequent Warnings | Yes |
| **Hide YouTube™ Shorts** | Yes (1-Click Toggle) | Yes (Distraction-Free) | Manual Filters | No |
| **SponsorBlock Auto-Skip** | Via 1-Click Handoff | **Built-in Free** | Separate Extension | No |
| **iPhone & Android Lockscreen Audio** | Desktop Only | **Yes (PWA MediaSession)** | No (Blocked on iOS) | Yes |
| **AI Video Summaries & Chapters** | Via 1-Click Handoff | **Built-in Free** | No | No |
| **Sleep Timer, DJ Dual Mixer & Live TV** | Via 1-Click Handoff | **Built-in Free** | No | No |
| **Zero Tracking / Local Privacy** | **100% Verifiable OSS** | **Zero Account Needed** | Varies | Google Linked |

> **Tip (No-Install URL Trick):** On any device—including iPhone, iPad, Android, or Smart TV—replace `youtube.com` with **`skipplay.app`** in the address bar (works on `/watch`, `/shorts/`, `/live/`, `/embed/`, and `/playlist`) to play instantly without ads.

Explore more free tools on **SkipPlay.app**:
- **[Watch Ad-Free YouTube](https://skipplay.app?utm_source=github&utm_medium=links)** — Paste any link for clean playback & SponsorBlock
- **[YouTube Music Without Ads](https://skipplay.app/youtube-music-without-ads?utm_source=github&utm_medium=links)** — Continuous background audio on mobile & desktop
- **[Focus Study & AI Summaries](https://skipplay.app/watch?utm_source=github&utm_medium=links)** — Extract key takeaways & clickable timestamps from long lectures
- **[DJ Dual Mixer Deck](https://skipplay.app/dj?utm_source=github&utm_medium=links)** — Crossfade two YouTube tracks side by side
- **[Ad-Free Live TV](https://skipplay.app/live-tv?utm_source=github&utm_medium=links)** — Global news, music, and live channels without pre-roll commercials

---

## Quick Installation

### Option 1: Official Stores & Direct Downloads
- Visit **[skipplay.app/chrome-extension](https://skipplay.app/chrome-extension?utm_source=github&utm_medium=install)** for direct **Chrome / Edge / Brave / Opera / Vivaldi** and **Firefox** packages.

### Option 2: Load Unpacked from Source (Zero Build Step)
All source files are plain, human-readable JavaScript, HTML, and CSS—no bundler or minification required:

1. Clone this repository or download the latest ZIP from Releases.
2. Open `chrome://extensions/` (or `edge://extensions/`, `brave://extensions/`, `opera://extensions/`, `vivaldi://extensions/`).
3. Enable **Developer mode** (top right) and click **Load unpacked**.
4. Select this directory and pin **SkipPlay** to your toolbar.

### Build Distribution Packages (Chromium + Firefox)
```powershell
# Windows PowerShell
.\pack.ps1 -Firefox

# Cross-platform Node.js
node scripts/pack.mjs --firefox
```

---

## Frequently Asked Questions (FAQ)

### Is SkipPlay really free and open-source?
Yes. This browser extension is released under the MIT License with 100% readable source code, and the core **[SkipPlay.app](https://skipplay.app?utm_source=github&utm_medium=faq)** web player is free with no login wall.

### Does SkipPlay collect or sell my browsing history?
No. Every toggle, blocked-ad counter, and creator whitelist entry is stored locally inside your browser (`chrome.storage` / `browser.storage`). No analytics scripts or remote code exist in this extension. See our [Privacy Policy](https://skipplay.app/privacy).

### How do I watch YouTube without ads on iPhone or Android?
Mobile browsers restrict extensions, so use **[skipplay.app](https://skipplay.app/youtube-without-ads-iphone?utm_source=github&utm_medium=faq)** directly in Safari or Chrome and tap **Add to Home Screen** for lockscreen background playback.

### How is SkipPlay maintained?
SkipPlay is built and maintained independently by one developer—never funded by selling user data. Read the full story on **[skipplay.app/about](https://skipplay.app/about?utm_source=github&utm_medium=faq)**. If SkipPlay saves you time, you can optionally support server costs on **[Buy Me a Coffee](https://buymeacoffee.com/skipplay?utm_source=github&utm_medium=faq)**.

---

## Disclaimer
SkipPlay is an independent open-source utility and is not affiliated with, endorsed by, or sponsored by Google LLC or YouTube™.
