import { Capacitor } from '@capacitor/core';
import { Browser } from '@capacitor/browser';

export function isNative(): boolean {
  return Capacitor.isNativePlatform();
}

/** Opens an external URL (developer page, store links...) in the right surface. */
export async function openExternal(url: string): Promise<void> {
  if (isNative()) {
    try {
      await Browser.open({ url, presentationStyle: 'fullscreen' });
      return;
    } catch {
      // Fall through to a plain window.open when the plugin is unavailable.
    }
  }
  window.open(url, '_blank', 'noopener,noreferrer');
}

/** Opens a bundled HTML page (privacy / terms). */
export function openLocalPage(path: string): void {
  if (isNative()) {
    window.location.href = path;
  } else {
    window.open(path, '_blank', 'noopener');
  }
}

export function vibrate(ms: number): void {
  try {
    navigator.vibrate?.(ms);
  } catch {
    // Vibration is a nice-to-have; ignore unsupported browsers.
  }
}
