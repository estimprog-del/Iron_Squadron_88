import { Capacitor } from '@capacitor/core';

/**
 * Registers the offline service worker for the web build only.
 * Capacitor already ships the whole bundle inside the APK/AAB, so a service
 * worker there would just be dead weight.
 */
export function registerServiceWorker(): void {
  if (!import.meta.env.PROD) return;
  if (!('serviceWorker' in navigator)) return;
  if (!location.protocol.startsWith('http')) return;
  if (Capacitor.isNativePlatform()) return;

  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').catch(() => {
      // Offline mode is an enhancement, never a blocker for the game.
    });
  });
}
