import Phaser from 'phaser';
import { createAnimations, generateTextures } from '../art/textures';

/** Generates every texture and animation procedurally, then starts the title. */
export class BootScene extends Phaser.Scene {
  constructor() {
    super('Boot');
  }

  create(): void {
    generateTextures(this);
    createAnimations(this);

    const splash = document.getElementById('boot-splash');
    if (splash) {
      splash.classList.add('boot-done');
      window.setTimeout(() => splash.remove(), 450);
    }
    this.scene.start('Title');
  }
}
