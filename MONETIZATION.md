# Monetization — Habitree

Habitree is a **local-first** habit tracker: zero backend, zero hosting cost,
zero per-user marginal cost. That makes a one-time "lifetime" price both viable
and attractive — the same model that has worked for HabitKit and other
local-only habit apps that sell a one-time tier alongside subscriptions.

## Target customer

- Privacy-conscious people who don't want their habit/health data on someone
  else's servers.
- Minimalists and "calm tech" fans tired of subscription fatigue and noisy apps.
- Users who already pay one-time for tools like HabitKit, Things, or Bear.
- Cross-platform users (phone + laptop) served by a single PWA + Tauri build.

## Pricing

| Plan | Price | What you get |
|---|---|---|
| **Free** | €0 | Up to 5 habits, full tracking, heatmaps, streaks, calendar, light/dark, backup. |
| **Pro (lifetime)** | **€29 one-time** | Everything below, forever. |
| **Pro (monthly)** | **€3.99 / month** | Same features, for people who prefer to rent. |

**Pro unlocks**
- ♾️ Unlimited habits (Free is capped at 5)
- 🎨 Extra color themes (Midnight, Sakura, Ocean)
- 📊 Advanced stats — monthly trends + per-habit breakdown table
- 🏅 Full badge showcase
- ☁️ Cloud sync — **roadmap** (optional, end-to-end encrypted)

The lifetime price anchors above an impulse buy but well under "expensive,"
which converts best for one-time productivity tools. The monthly option captures
users who won't commit up front and tends to net out higher LTV for a subset.

## How licensing is enforced

Licensing is a **one-time license key**, sold via **Gumroad** or **Lemon
Squeezy**, validated and cached locally so the app keeps working offline.

Integration points live in [`src/pro.ts`](src/pro.ts):

- `isValidKeyFormat(key)` — local format check (`HABITREE-XXXX-XXXX-XXXX`).
- `activateLicense(key)` — the documented integration point. In production it
  calls the vendor's verify endpoint, then persists the key:

  ```ts
  // Gumroad
  const res = await fetch('https://api.gumroad.com/v2/licenses/verify', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      product_id: GUMROAD_PRODUCT_ID,
      license_key: key
    })
  });
  const data = await res.json();
  if (!data.success || data.purchase.refunded) throw new Error('invalid');

  // Lemon Squeezy alternative
  // POST https://api.lemonsqueezy.com/v1/licenses/validate { license_key }
  ```

- `isPro()` gates every Pro feature; the UI shows a tasteful upsell otherwise.

Because Habitree is offline-first, verification runs **once at activation** and
the result is cached in `localStorage` — the app never depends on a network
round-trip afterward. (A periodic re-validation can be added for the monthly
tier.)

> Demo key for testing the flow: `HABITREE-TEST-1234-DEMO`

## Distribution channels

1. **Web / PWA** — the primary channel. Host the `dist/` build on any static host
   (Netlify, Cloudflare Pages, GitHub Pages). Users "Add to Home Screen" to
   install. Near-zero hosting cost.
2. **Microsoft Store + Mac App Store** — via the Tauri 2 desktop bundles built in
   CI (`.github/workflows/release.yml`). Also distribute signed installers as
   **direct downloads** from the website / GitHub Releases.
3. **Gumroad / Lemon Squeezy** — handles checkout, VAT/sales tax, and license-key
   issuance for the Pro tier across all channels.

## 3-step launch plan

1. **Ship the free PWA.** Publish the web build, submit to a few
   "local-first / privacy app" directories, and post a clean landing page with
   the hero pitch and screenshots. Goal: collect installs + feedback.
2. **Turn on Pro.** Create the Gumroad/Lemon Squeezy product (€29 lifetime +
   €3.99/mo), wire `activateLicense()` to the verify endpoint, and flip the
   upgrade CTA live. Add a launch post on Reddit (r/productivity,
   r/selfhosted-adjacent privacy communities) and a Product Hunt launch.
3. **Expand reach.** Ship the desktop bundles to the Microsoft Store and Mac App
   Store, add an App Store screenshot set, and start light content marketing
   ("why local-first beats subscription habit apps"). Layer in the cloud-sync
   roadmap item as a future paid add-on.
