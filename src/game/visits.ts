import { VISITS_API, VISITS_KEY, VISITS_NAMESPACE } from './constants';

/**
 * Anonymous visit counter backed by Abacus (abacus.jasoncameron.dev).
 *
 * The game is offline-first, so this module never throws and never blocks:
 * - One `/hit` per app session (module-level promise, shared by scene restarts).
 * - The last known value is cached in localStorage so the title screen can
 *   show it while offline.
 * - Network errors, timeouts, rate limits or bad payloads fall back to the
 *   cached value.
 */

const CACHE_KEY = 'is88.visits.v1';
const HIT_TIMEOUT_MS = 5000;

let pendingHit: Promise<number | null> | null = null;

export function getCachedVisits(): number | null {
  try {
    const raw = localStorage.getItem(CACHE_KEY);
    if (!raw) return null;
    const value = Number.parseInt(raw, 10);
    return Number.isFinite(value) && value >= 0 ? value : null;
  } catch {
    return null;
  }
}

export function hitVisit(): Promise<number | null> {
  pendingHit ??= requestHit();
  return pendingHit;
}

async function requestHit(): Promise<number | null> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), HIT_TIMEOUT_MS);
  try {
    const url = `${VISITS_API}/hit/${encodeURIComponent(VISITS_NAMESPACE)}/${encodeURIComponent(VISITS_KEY)}`;
    const response = await fetch(url, {
      signal: controller.signal,
      cache: 'no-store',
      headers: { Accept: 'application/json' },
    });
    if (!response.ok) return getCachedVisits();
    const data: unknown = await response.json();
    const value = (data as { value?: unknown } | null)?.value;
    if (typeof value !== 'number' || !Number.isFinite(value) || value < 0) {
      return getCachedVisits();
    }
    const visits = Math.floor(value);
    cacheVisits(visits);
    return visits;
  } catch {
    return getCachedVisits();
  } finally {
    clearTimeout(timer);
  }
}

function cacheVisits(value: number): void {
  try {
    localStorage.setItem(CACHE_KEY, String(value));
  } catch {
    // Private mode / quota: the counter is cosmetic, keep playing.
  }
}
