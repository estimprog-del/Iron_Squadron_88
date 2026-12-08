import Phaser from 'phaser';
import { GAME_HEIGHT, GAME_WIDTH } from '../constants';
import type { Difficulty } from '../types';

export type EnemyKind = 'zero' | 'interceptor' | 'bomber' | 'ace';
type Pattern = 'straight' | 'dive' | 'hover' | 'weave';

interface EnemyConfig {
  texture: string;
  hp: number;
  score: number;
  speed: number;
  fireDelay: number;
  pattern: Pattern;
  bodyRadius: number;
}

const CONFIG: Record<EnemyKind, EnemyConfig> = {
  zero: { texture: 'enemy_zero', hp: 1, score: 100, speed: 125, fireDelay: 2300, pattern: 'straight', bodyRadius: 12 },
  interceptor: { texture: 'enemy_interceptor', hp: 1, score: 150, speed: 270, fireDelay: 2100, pattern: 'dive', bodyRadius: 10 },
  bomber: { texture: 'enemy_bomber', hp: 6, score: 300, speed: 60, fireDelay: 2600, pattern: 'hover', bodyRadius: 18 },
  ace: { texture: 'enemy_ace', hp: 3, score: 250, speed: 150, fireDelay: 1700, pattern: 'weave', bodyRadius: 14 },
};

export interface EnemyWorld {
  spawnEnemyBullet(x: number, y: number, vx: number, vy: number, big?: boolean): void;
  getPlayerPosition(): { x: number; y: number } | null;
  isPaused(): boolean;
  onEnemyKilled(
    enemy: Enemy,
    x: number,
    y: number,
    kind: EnemyKind,
    score: number,
    red: boolean,
    formationId: number,
  ): void;
  onEnemyEscaped(formationId: number): void;
}

export interface EnemySpawnOptions {
  kind: EnemyKind;
  x: number;
  y: number;
  world: EnemyWorld;
  difficulty: Difficulty;
  red?: boolean;
  phase?: number;
  formationId?: number;
  targetY?: number;
  /** Scales fire rate and bullet speed as waves progress. */
  intensity?: number;
}

/** Pooled enemy fighter with per-kind movement and firing patterns. */
export class Enemy extends Phaser.Physics.Arcade.Sprite {
  kind: EnemyKind = 'zero';
  hp = 1;
  maxHp = 1;
  scoreValue = 100;
  red = false;
  formationId = -1;

  private world!: EnemyWorld;
  private difficulty: Difficulty = 'pilot';
  private pattern: Pattern = 'straight';
  private speed = 120;
  private fireDelay = 2000;
  private fireTimer = 0;
  private t = 0;
  private phase = 0;
  private baseX = 0;
  private targetY = 200;
  private dir = 1;
  private intensity = 1;

  constructor(scene: Phaser.Scene, x = 0, y = 0) {
    super(scene, x, y, 'enemy_zero');
    this.setDepth(9);
  }

  spawn(opts: EnemySpawnOptions): void {
    const cfg = CONFIG[opts.kind];
    this.kind = opts.kind;
    this.world = opts.world;
    this.difficulty = opts.difficulty;
    this.pattern = cfg.pattern;
    this.speed = cfg.speed;
    this.intensity = opts.intensity ?? 1;
    this.fireDelay = cfg.fireDelay / this.intensity;
    this.scoreValue = cfg.score;
    this.maxHp = cfg.hp;
    this.hp = cfg.hp;
    this.red = opts.red ?? false;
    this.formationId = opts.formationId ?? -1;
    this.phase = opts.phase ?? Math.random() * Math.PI * 2;
    this.baseX = opts.x;
    this.targetY = opts.targetY ?? 220;
    this.t = 0;
    this.fireTimer = 700 + Math.random() * 900;
    this.dir = opts.x < GAME_WIDTH / 2 ? 1 : -1;

    this.enableBody(true, opts.x, opts.y, true, true);
    this.setTexture(this.red ? 'enemy_red' : cfg.texture);
    this.clearTint();
    this.setAlpha(1);

    const body = this.body as Phaser.Physics.Arcade.Body;
    body.setAllowGravity(false);
    body.setCircle(
      cfg.bodyRadius,
      this.width / 2 - cfg.bodyRadius,
      this.height / 2 - cfg.bodyRadius,
    );

    if (this.red) {
      this.maxHp += 1;
      this.hp = this.maxHp;
      this.scoreValue += 50;
    }
  }

  preUpdate(time: number, delta: number): void {
    super.preUpdate(time, delta);
    if (!this.active || this.world.isPaused()) return;

    const dt = Math.min(delta, 50) / 1000;
    this.t += dt;
    const speedScale = this.difficulty === 'cadet' ? 0.9 : this.difficulty === 'ace' ? 1.12 : 1;

    switch (this.pattern) {
      case 'straight':
        this.y += this.speed * speedScale * dt;
        this.x = this.baseX + Math.sin(this.t * 2.4 + this.phase) * 14;
        break;
      case 'dive': {
        this.y += this.speed * speedScale * dt;
        const target = this.world.getPlayerPosition();
        if (target && this.y < 720) {
          const dx = target.x - this.x;
          this.x += Math.sign(dx) * Math.min(Math.abs(dx), 80 * dt);
        }
        break;
      }
      case 'weave':
        this.y += this.speed * 0.62 * speedScale * dt;
        this.x = this.baseX + Math.sin(this.t * 2.6 + this.phase) * 72;
        break;
      case 'hover':
        if (this.y < this.targetY) {
          this.y += this.speed * dt;
        } else if (this.t < 8) {
          this.x += this.dir * 62 * dt;
          this.y += 14 * dt;
          if (this.x < 64) this.dir = 1;
          else if (this.x > GAME_WIDTH - 64) this.dir = -1;
        } else {
          this.y += this.speed * 1.4 * dt;
        }
        break;
    }

    this.x = Phaser.Math.Clamp(this.x, 26, GAME_WIDTH - 26);

    if (this.y > GAME_HEIGHT + 90) {
      this.escape();
      return;
    }

    this.updateFiring(delta);
  }

  private updateFiring(delta: number): void {
    this.fireTimer -= delta;
    if (this.fireTimer > 0 || this.y < 60 || this.y > GAME_HEIGHT - 130) return;

    const rate = this.difficulty === 'cadet' ? 1.35 : this.difficulty === 'ace' ? 0.75 : 1;
    this.fireTimer = this.fireDelay * rate * (0.8 + Math.random() * 0.5);
    const target = this.world.getPlayerPosition();
    const speed = (200 + (this.difficulty === 'ace' ? 50 : 0)) * (1 + (this.intensity - 1) * 0.5);

    switch (this.kind) {
      case 'zero':
        this.world.spawnEnemyBullet(this.x, this.y + 14, 0, speed);
        break;
      case 'interceptor':
        if (target) {
          const angle = Math.atan2(target.y - this.y, target.x - this.x);
          this.world.spawnEnemyBullet(this.x, this.y + 12, Math.cos(angle) * speed, Math.sin(angle) * speed);
        } else {
          this.world.spawnEnemyBullet(this.x, this.y + 12, 0, speed);
        }
        break;
      case 'bomber':
        for (const spread of [-0.32, 0, 0.32]) {
          this.world.spawnEnemyBullet(
            this.x,
            this.y + 20,
            Math.sin(spread) * speed,
            Math.cos(spread) * speed,
            true,
          );
        }
        break;
      case 'ace':
        if (target) {
          const base = Math.atan2(target.y - this.y, target.x - this.x);
          for (const spread of [-0.18, 0.18]) {
            this.world.spawnEnemyBullet(
              this.x,
              this.y + 16,
              Math.cos(base + spread) * (speed + 40),
              Math.sin(base + spread) * (speed + 40),
            );
          }
        }
        break;
    }
  }

  hit(damage: number): void {
    if (!this.active) return;
    this.hp -= damage;
    this.setTintFill(0xffffff);
    this.scene.time.delayedCall(60, () => {
      if (this.active) this.clearTint();
    });
    if (this.hp <= 0) this.die();
  }

  private die(): void {
    this.world.onEnemyKilled(this, this.x, this.y, this.kind, this.scoreValue, this.red, this.formationId);
    this.disableBody(true, true);
  }

  private escape(): void {
    this.world.onEnemyEscaped(this.formationId);
    this.disableBody(true, true);
  }
}
