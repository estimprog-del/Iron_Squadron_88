import Phaser from 'phaser';
import { GAME_WIDTH } from '../constants';
import type { Difficulty } from '../types';

export interface BossWorld {
  spawnEnemyBullet(x: number, y: number, vx: number, vy: number, big?: boolean): void;
  getPlayerPosition(): { x: number; y: number } | null;
  onBossDefeated(boss: Boss): void;
  onTurretDestroyed(x: number, y: number): void;
}

interface BossTurret {
  sprite: Phaser.Physics.Arcade.Sprite;
  offsetX: number;
  offsetY: number;
  hp: number;
  maxHp: number;
}

/** Giant four-engine bomber with two destructible wing turrets and a nose gun. */
export class Boss {
  readonly group: Phaser.Physics.Arcade.Group;
  readonly bodySprite: Phaser.Physics.Arcade.Sprite;
  readonly turrets: BossTurret[] = [];
  hp: number;
  maxHp: number;
  state: 'entering' | 'fighting' | 'dying' = 'entering';
  x = GAME_WIDTH / 2;
  y = -150;

  private readonly world: BossWorld;
  private readonly difficulty: Difficulty;
  private t = 0;
  private fireTimer = 1200;
  private aimedTimer = 2200;
  private turretTimer = 1400;

  constructor(scene: Phaser.Scene, world: BossWorld, difficulty: Difficulty, wave: number) {
    this.world = world;
    this.difficulty = difficulty;
    this.maxHp = 70 + wave * 18;
    this.hp = this.maxHp;

    this.group = scene.physics.add.group({ immovable: true, allowGravity: false });

    const body = this.group.create(this.x, this.y, 'boss_body') as Phaser.Physics.Arcade.Sprite;
    body.setDepth(12).setData('part', 'core').setData('boss', this);
    const bodyPhysics = body.body as Phaser.Physics.Arcade.Body;
    bodyPhysics.setAllowGravity(false);
    bodyPhysics.setImmovable(true);
    bodyPhysics.setSize(126, 82);
    bodyPhysics.setOffset(27, 19);
    this.bodySprite = body;

    const turretOffsets: Array<[number, number]> = [
      [-34, 8],
      [34, 8],
      [0, 28],
    ];
    turretOffsets.forEach(([ox, oy], index) => {
      const sprite = this.group.create(
        this.x + ox,
        this.y + oy,
        'boss_turret',
      ) as Phaser.Physics.Arcade.Sprite;
      sprite.setDepth(13).setData('part', 'turret').setData('boss', this).setData('turretIndex', index);
      const body2 = sprite.body as Phaser.Physics.Arcade.Body;
      body2.setAllowGravity(false);
      body2.setImmovable(true);
      body2.setCircle(11, 3, 3);
      this.turrets.push({ sprite, offsetX: ox, offsetY: oy, hp: 7, maxHp: 7 });
    });
  }

  update(delta: number): void {
    if (this.state === 'dying') return;
    const dt = Math.min(delta, 50) / 1000;
    this.t += dt;

    if (this.state === 'entering') {
      this.y += 92 * dt;
      if (this.y >= 150) {
        this.y = 150;
        this.state = 'fighting';
      }
    } else {
      this.x = GAME_WIDTH / 2 + Math.sin(this.t * 0.7) * 140;
      this.y = 150 + Math.sin(this.t * 1.4) * 14;
      this.updateFiring(delta);
    }

    this.bodySprite.setPosition(this.x, this.y);
    for (const turret of this.turrets) {
      if (turret.hp > 0 && turret.sprite.active) {
        turret.sprite.setPosition(this.x + turret.offsetX, this.y + turret.offsetY);
      }
    }
  }

  private updateFiring(delta: number): void {
    const rate = this.difficulty === 'cadet' ? 1.35 : this.difficulty === 'ace' ? 0.72 : 1;

    this.fireTimer -= delta;
    if (this.fireTimer <= 0) {
      this.fireTimer = 1500 * rate;
      for (let i = -2; i <= 2; i += 1) {
        const angle = Math.PI / 2 + i * 0.22;
        this.world.spawnEnemyBullet(this.x, this.y + 46, Math.cos(angle) * 210, Math.sin(angle) * 210);
      }
    }

    this.aimedTimer -= delta;
    if (this.aimedTimer <= 0) {
      this.aimedTimer = 2300 * rate;
      const target = this.world.getPlayerPosition();
      if (target) {
        const base = Math.atan2(target.y - this.y, target.x - this.x);
        for (const off of [-0.12, 0, 0.12]) {
          this.world.spawnEnemyBullet(
            this.x,
            this.y + 30,
            Math.cos(base + off) * 260,
            Math.sin(base + off) * 260,
            true,
          );
        }
      }
    }

    this.turretTimer -= delta;
    if (this.turretTimer <= 0) {
      this.turretTimer = 1700 * rate;
      const target = this.world.getPlayerPosition();
      for (const turret of this.turrets) {
        if (turret.hp <= 0 || !turret.sprite.active) continue;
        const sx = turret.sprite.x;
        const sy = turret.sprite.y + 10;
        if (target) {
          const angle = Math.atan2(target.y - sy, target.x - sx);
          this.world.spawnEnemyBullet(sx, sy, Math.cos(angle) * 240, Math.sin(angle) * 240);
        } else {
          this.world.spawnEnemyBullet(sx, sy, 0, 240);
        }
      }
    }
  }

  hit(sprite: Phaser.Physics.Arcade.Sprite, damage: number): void {
    if (this.state === 'dying') return;
    const part = sprite.getData('part') as 'core' | 'turret';
    this.flash(sprite);

    if (part === 'core') {
      this.hp -= damage;
      if (this.hp <= 0) {
        this.hp = 0;
        this.state = 'dying';
        this.world.onBossDefeated(this);
      }
      return;
    }

    const index = sprite.getData('turretIndex') as number;
    const turret = this.turrets[index];
    if (!turret || turret.hp <= 0) return;
    turret.hp -= damage;
    if (turret.hp <= 0) {
      const { x, y } = turret.sprite;
      turret.sprite.disableBody(true, true);
      this.world.onTurretDestroyed(x, y);
    }
  }

  private flash(sprite: Phaser.Physics.Arcade.Sprite): void {
    sprite.setTintFill(0xffffff);
    sprite.scene.time.delayedCall(60, () => {
      if (sprite.active) sprite.clearTint();
    });
  }

  dispose(): void {
    for (const turret of this.turrets) {
      if (turret.sprite.active) turret.sprite.destroy();
    }
    this.bodySprite.destroy();
    this.group.destroy(false);
  }
}
