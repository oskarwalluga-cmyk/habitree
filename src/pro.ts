// License gating for Habitree Pro.
//
// Habitree is local-first: the free tier is fully usable offline forever.
// Pro unlocks unlimited habits, extra themes, advanced stats and the badge
// showcase. Licensing is enforced with a one-time license key (sold via
// Gumroad or Lemon Squeezy) stored in localStorage.
//
// The verify call below is a documented stub: in production you would call
// the Gumroad "Verify license" endpoint or the Lemon Squeezy
// "/v1/licenses/validate" endpoint from here. Because Habitree must work
// fully offline, we validate the *format* locally and cache the result, so
// the app never depends on a network round-trip after activation.

import { store } from './store';

export const FREE_HABIT_LIMIT = 5;

// Format: HABITREE-XXXX-XXXX-XXXX (groups of 4 alphanumerics)
const KEY_RE = /^HABITREE-[A-Z0-9]{4}-[A-Z0-9]{4}-[A-Z0-9]{4}$/i;

export function isValidKeyFormat(key: string): boolean {
  return KEY_RE.test(key.trim());
}

export function isPro(): boolean {
  const key = store.get().settings.licenseKey;
  return !!key && isValidKeyFormat(key);
}

export interface ActivationResult {
  ok: boolean;
  message: string;
}

/**
 * Activate a license key.
 *
 * Production integration point:
 *   const res = await fetch('https://api.gumroad.com/v2/licenses/verify', {
 *     method: 'POST',
 *     headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
 *     body: new URLSearchParams({ product_id: GUMROAD_PRODUCT_ID, license_key: key })
 *   });
 *   const data = await res.json();
 *   if (!data.success || data.purchase.refunded) return { ok:false, ... };
 *
 * For the offline-first build we validate the key format and persist it.
 */
export async function activateLicense(key: string): Promise<ActivationResult> {
  const trimmed = key.trim().toUpperCase();
  if (!isValidKeyFormat(trimmed)) {
    return {
      ok: false,
      message: 'That key doesn’t look right. Format: HABITREE-XXXX-XXXX-XXXX'
    };
  }

  // --- Stub for remote verification (skipped offline) -----------------------
  // If online and a product id is configured, you could verify here. We swallow
  // any network failure and fall back to local activation so the app stays
  // usable offline.
  try {
    // await verifyWithGumroad(trimmed);  // intentionally not called in stub
  } catch {
    /* offline — proceed with local activation */
  }

  store.update((s) => {
    s.settings.licenseKey = trimmed;
  });
  return { ok: true, message: 'Habitree Pro activated. Thank you for your support! 🌳' };
}

export function deactivateLicense() {
  store.update((s) => {
    delete s.settings.licenseKey;
  });
}

// Can the user create another habit given the current tier?
export function canAddHabit(): boolean {
  if (isPro()) return true;
  return store.get().habits.filter((h) => !h.archived).length < FREE_HABIT_LIMIT;
}
