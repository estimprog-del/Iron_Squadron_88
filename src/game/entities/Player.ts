import Phaser from 'phaser';
import { GAME_HEIGHT, GAME_WIDTH } from '../constants';

export interface PlayerWorld {
  fire: (player: Player) => void;
}

export interface MoveIntent {
  left: boolean;
  right: boolean;
  up: boolean;
  down: boolean;
  pointer: { x: number; y: number } | null;
  autoFire: boolean;
  fireHeld: boolean;
}

export type HitResult = 'ignored' | 'damaged' | 'destroyed';

/**
 * Player P-38. The arcade body is a centred circle of radius 17 on a 48px
 * sprite: ~71% of the sprite size, i.e. a hitbox ~30% smaller than the art,
 * the usual fairness standard for shmups.
 */
export class Player extends Phaser.Physics.Arcade.Sprite {
  lives: number;
  weapon = 0;
  bombs = 1;
  escorts = 0;
  alive = true;
  invulnUntil = 0;
  loopReadyAt = 0;

  private readonly world: PlayerWorld;
  private readonly props: Phaser.GameObjects.Image[] = [];
  private readonly escortSprites: Phaser.GameObjects.Image[] = [];
  private readonly shield: Phaser.GameObjects.Image;
  private lastFireAt = -1000;
  private looping = false;
  private bankAngle = 0;

  constructor(scene: Phaser.Scene, x: number, y: number, world: PlayerWorld, lives: number) {
    super(scene, x, y, 'player');
    this.world = world;
    this.lives = lives;

    scene.add.existing(this);
    scene.physics.add.existing(this);
    this.setDepth(20);
    this.setCollideWorldBounds(false);

    const body = this.body as Phaser.Physics.Arcade.Body;
    body.setAllowGravity(false);
    body.setCircle(17, 7, 7);

    this.props.push(
      scene.add.image(x - 10, y - 10, 'prop').setDepth(21),
      scene.add.image(x + 10, y - 10, 'prop').setDepth(21),
    );
    this.shield = scene.add.image(x, y, 'shield_ring').setDepth(19).setVisible(false).setAlpha(0.5);
  }

  isInvulnerable(time: number): boolean {
    return time < this.invulnUntil;
  }

  getEscortPositions(): Array<{ x: number; y: number }> {
    if (this.escorts <= 0) return [];
    return [
      { x: this.x - 52, y: this.y + 16 },
      { x: this.x + 52, y: this.y + 16 },
    ];
  }

  addEscorts(): void {
    this.escorts = 2;
    while (this.escortSprites.length < 2) {
      this.escortSprites.push(this.scene.add.image(this.x, this.y, 'escort').setDepth(19));
    }
    for (const sprite of this.escortSprites) sprite.setVisible(true);
  }

  update(time: number, delta: number, intent: MoveIntent): void {
    if (!this.alive) {
      this.hideExtras();
      return;
    }

    const dt = Math.min(delta, 50) / 1000;
    const prevX = this.x;

    if (intent.pointer) {
      // Finger never covers the plane: the target sits 60px above the touch.
      const tx = Phaser.Math.Clamp(intent.pointer.x, 26, GAME_WIDTH - 26);
      const ty = Phaser.Math.Clamp(intent.pointer.y - 60, 110, GAME_HEIGHT - 90);
      const dx = tx - this.x;
      const dy = ty - this.y;
      const dist = Math.hypot(dx, dy);
      if (dist > 0.4) {
        const step = Math.min(dist, 900 * dt);
        this.x += (dx / dist) * step;
        this.y += (dy / dist) * step;
      }
    } else {
      const vx = (intent.right ? 1 : 0) - (intent.left ? 1 : 0);
      const vy = (intent.down ? 1 : 0) - (intent.up ? 1 : 0);
      if (vx !== 0 || vy !== 0) {
        const len = Math.hypot(vx, vy);
        this.x += (vx / len) * 430 * dt;
        this.y += (vy / len) * 430 * dt;
      }
    }

    this.x = Phaser.Math.Clamp(this.x, 26, GAME_WIDTH - 26);
    this.y = Phaser.Math.Clamp(this.y, 110, GAME_HEIGHT - 90);

    const moved = this.x - prevX;
    if (!this.looping) {
      const target = Phaser.Math.Clamp(moved * 4, -12, 12);
      this.bankAngle = Phaser.Math.Linear(this.bankAngle, target, 0.22);
      this.setAngle(this.bankAngle);
    }

    for (const prop of this.props) {
      prop.x = this.x + (prop === this.props[0] ? -10 : 10);
      prop.y = this.y - 10;
      prop.angle += delta * 2.2;
      prop.setAlpha(this.alpha);
    }

    this.escortSprites.forEach((sprite, i) => {
      const side = i === 0 ? -1 : 1;
      sprite.x = Phaser.Math.Linear(sprite.x, this.x + side * 52, 0.18);
      sprite.y = Phaser.Math.Linear(sprite.y, this.y + 18, 0.18);
      sprite.setVisible(this.escorts > 0);
      sprite.setAlpha(this.alpha);
    });

    this.shield.setPosition(this.x, this.y).setVisible(this.isInvulnerable(time));
    this.shield.angle += delta * 0.15;

    if ((intent.autoFire || intent.fireHeld) && time - this.lastFireAt >= 140) {
      this.lastFireAt = time;
      this.world.fire(this);
    }
  }

  startLoop(time: number): boolean {
    if (!this.alive || this.looping || time < this.loopReadyAt) return false;
    this.looping = true;
    this.invulnUntil = time + 1500;
    this.loopReadyAt = time + 6000;
    const from = this.angle;
    this.scene.tweens.addCounter({
      from: 0,
      to: 360,
      duration: 520,
      ease: 'Cubic.easeInOut',
      onUpdate: (tween) => this.setAngle(from + (tween.getValue() ?? 0)),
      onComplete: () => {
        this.setAngle(0);
        this.bankAngle = 0;
        this.looping = false;
      },
    });
    return true;
  }

  hit(time: number): HitResult {
    if (!this.alive || this.isInvulnerable(time)) return 'ignored';
    this.lives -= 1;
    this.weapon = Math.max(0, this.weapon - 1);
    this.alive = false;
    this.disableBody(true, true);
    this.hideExtras();
    return this.lives <= 0 ? 'destroyed' : 'damaged';
  }

  respawn(time: number): void {
    this.enableBody(true, GAME_WIDTH / 2, GAME_HEIGHT - 150, true, true);
    this.alive = true;
    this.invulnUntil = time + 2500;
    this.setAlpha(1);
    this.setAngle(0);
    this.bankAngle = 0;
    this.scene.tweens.add({
      targets: this,
      alpha: 0.35,
      duration: 110,
      yoyo: true,
      repeat: 9,
      onComplete: () => this.setAlpha(1),
    });
    this.escortSprites.forEach((sprite) => {
      sprite.setPosition(this.x, this.y + 18);
      sprite.setVisible(this.escorts > 0);
    });
  }

  private hideExtras(): void {
    for (const prop of this.props) prop.setVisible(false);
    for (const sprite of this.escortSprites) sprite.setVisible(false);
    this.shield.setVisible(false);
  }
}
