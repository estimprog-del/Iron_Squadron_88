import Phaser from 'phaser';
import './style.css';
import { gameConfig } from './game/config';
import { registerServiceWorker } from './pwa';
import { audio } from './game/audio/Chiptune';

// The WebAudio context can only start from a real user gesture (mobile
// browsers + Android WebView). These listeners stay attached: init() is
// idempotent and also resumes a context suspended by the OS.
const unlock = (): void => {
  audio.init();
};
window.addEventListener('pointerdown', unlock, { passive: true, capture: true });
window.addEventListener('touchstart', unlock, { passive: true, capture: true });
window.addEventListener('keydown', unlock, { capture: true });

const game = new Phaser.Game(gameConfig);

// Dev-only handle used for automated play-testing and scene inspection.
if (import.meta.env.DEV) {
  (window as Window & { __IS88_GAME__?: Phaser.Game }).__IS88_GAME__ = game;
}

registerServiceWorker();
