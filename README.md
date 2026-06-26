<div align="center">

# 🌳 Habitree

### Grow your habits with a calm, private, offline tracker.

Streaks, heatmaps, and gentle gamification — all on your device.

[![Build](https://github.com/oskarwalluga-cmyk/habitree/actions/workflows/release.yml/badge.svg)](https://github.com/oskarwalluga-cmyk/habitree/actions)
&nbsp;·&nbsp; Local-first &nbsp;·&nbsp; Offline &nbsp;·&nbsp; PWA + Desktop

</div>

---

## What & why

Most habit trackers either lock your data behind a login or nickel-and-dime you
with subscriptions. **Habitree** is different: it's **local-first** — every habit,
streak and stat lives in your browser's storage and **never leaves your device**.
No account, no servers, no tracking. Works fully offline, installs to your phone
or desktop, and is a joy to use.

It's built for people who want a beautiful, calm place to grow good habits without
giving up their privacy.

![Habitree screenshot](docs/screenshot.png)

> _`docs/screenshot.png` is a placeholder — drop a real screenshot here._

## Features

- **🌱 Flexible habits** — name, emoji, color, frequency (daily · X times per week ·
  specific weekdays), an optional daily target count, and notes.
- **✅ Today view** — one-tap completion with a satisfying micro-interaction;
  increment counts for counted habits.
- **🟩 GitHub-style heatmaps** — a per-habit heatmap (last ~16–26 weeks) plus an
  overall activity heatmap. Tap any cell to toggle that day.
- **🔥 Streaks & rates** — current streak, longest streak and completion rate %,
  per habit and overall.
- **📊 Stats dashboard** — weekly trend, best day of the week, total completions
  and hand-rolled SVG charts (no chart library).
- **🎮 Gentle gamification** — earn XP per completion (more for streaks), level up
  through nature-themed tiers, and unlock badges (7-day streak, 30-day, 100
  completions and more).
- **📅 Calendar** — month view with per-habit completion dots.
- **🔔 Reminders** — optional local notifications via the Notification API; a gentle
  daily nudge that degrades gracefully where unsupported.
- **💾 Backup** — export and import all your data as a single JSON file.
- **🌙 Light & dark mode** — respects your system preference with a manual toggle,
  plus extra color themes in Pro.

## Free vs Pro

| | Free | Pro |
|---|---|---|
| Habits | up to 5 | **unlimited** |
| Core tracking, heatmaps, streaks | ✅ | ✅ |
| Extra color themes | – | ✅ |
| Advanced stats (monthly trends, per-habit breakdown) | – | ✅ |
| Full badge showcase | – | ✅ |
| Cloud sync | – | roadmap |

Pro is a **one-time €29 purchase** (or €3.99/month). See
[MONETIZATION.md](MONETIZATION.md).

## Tech stack

- **Vite** + **vanilla TypeScript** (no UI framework)
- **vite-plugin-pwa** — installable, offline-capable PWA with auto-update
- Hand-rolled SVG for heatmaps and charts — zero chart dependencies
- **localStorage** for all persistence — truly local-first
- **Tauri 2** for cross-platform desktop builds

## Getting started

```bash
npm install
npm run dev      # http://localhost:5173
npm run build    # production build -> dist/
npm run preview  # preview the production build
```

## Desktop build (Tauri)

Habitree ships a Tauri 2 scaffold under `src-tauri/`. With the
[Tauri prerequisites](https://tauri.app/start/prerequisites/) and Rust installed:

```bash
npm install -g @tauri-apps/cli
npm run build           # build the web app first
tauri build             # produces native installers
```

CI (`.github/workflows/release.yml`) builds Windows, macOS and Linux bundles
automatically when you push a `v*` tag.

## Privacy

Habitree makes **no network requests** to run. Your data stays in your browser's
local storage. Use **Settings → Export JSON** to back up or move your data.

## License

[MIT](LICENSE) © 2026 Oskar Walluga

---

Made by **Oskar Walluga**.
