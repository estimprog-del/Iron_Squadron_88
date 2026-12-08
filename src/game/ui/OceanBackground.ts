import Phaser from 'phaser';
import { GAME_HEIGHT, GAME_WIDTH } from '../constants';

interface OceanOptions {
  speed?: number;
  carrier?: boolean;
}

/**
 * Parallax Pacific backdrop: tiled ocean + wave streaks + drifting islands and
 * clouds. All layers are recycled in place (no allocations per frame).
 */
export class OceanBackground {
  private readonly sea: Phaser.GameObjects.TileSprite;
  private readonly waves: Phaser.GameObjects.TileSprite;
  private readonly islands: Phaser.GameObjects.Image[] = [];
  private readonly clouds: Phaser.GameObjects.Image[] = [];
  private speed: number;

  constructor(private readonly scene: Phaser.Scene, opts: OceanOptions = {}) {
    this.speed = opts.speed ?? 1;
    this.sea = scene.add
      .tileSprite(GAME_WIDTH / 2, GAME_HEIGHT / 2, GAME_WIDTH, GAME_HEIGHT, 'sea')
      .setDepth(-30);
    this.waves = scene.add
      .tileSprite(GAME_WIDTH / 2, GAME_HEIGHT / 2, GAME_WIDTH, GAME_HEIGHT, 'waves')
      .setDepth(-29)
      .setAlpha(0.9);

    for (let i = 0; i < 4; i += 1) {
      this.islands.push(
        scene.add
          .image(Phaser.Math.Between(40, GAME_WIDTH - 40), Phaser.Math.Between(-300, GAME_HEIGHT), i % 2 ? 'island_b' : 'island_a')
          .setDepth(-26)
          .setAlpha(0.95)
          .setScale(Phaser.Math.FloatBetween(0.7, 1.15)),
      );
    }

    for (let i = 0; i < 6; i += 1) {
      this.clouds.push(
        scene.add
          .image(Phaser.Math.Between(0, GAME_WIDTH), Phaser.Math.Between(-300, GAME_HEIGHT), i % 2 ? 'cloud_b' : 'cloud_a')
          .setDepth(-24)
          .setAlpha(Phaser.Math.FloatBetween(0.5, 0.85))
          .setScale(Phaser.Math.FloatBetween(0.8, 1.4)),
      );
    }

    if (opts.carrier) {
      scene.add.image(GAME_WIDTH / 2, GAME_HEIGHT + 40, 'carrier').setDepth(-25).setAlpha(0.95);
    }
  }

  setSpeed(speed: number): void {
    this.speed = speed;
  }

  update(deltaMs: number): void {
    const dt = Math.min(deltaMs, 50) / 1000;
    this.sea.tilePositionY -= 9 * dt * this.speed;
    this.waves.tilePositionY -= 26 * dt * this.speed;

    for (const island of this.islands) {
      island.y += 16 * dt * this.speed;
      if (island.y > GAME_HEIGHT + 160) {
        island.y = -180;
        island.x = Phaser.Math.Between(40, GAME_WIDTH - 40);
        island.setScale(Phaser.Math.FloatBetween(0.7, 1.15));
      }
    }

    for (const cloud of this.clouds) {
      cloud.y += 38 * dt * this.speed;
      if (cloud.y > GAME_HEIGHT + 120) {
        cloud.y = -140;
        cloud.x = Phaser.Math.Between(0, GAME_WIDTH);
        cloud.setScale(Phaser.Math.FloatBetween(0.8, 1.4));
      }
    }
  }

  destroy(): void {
    this.scene.children.removeAll();
  }
}
