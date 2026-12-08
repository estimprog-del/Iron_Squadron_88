import Phaser from 'phaser';
import { audio } from '../audio/Chiptune';
import { GAME_HEIGHT, GAME_WIDTH } from '../constants';
import { Boss, type BossWorld } from '../entities/Boss';
import { Enemy, type EnemyKind, type EnemyWorld } from '../entities/Enemy';
import { Player } from '../entities/Player';
import { t } from '../i18n';
import { loadSave } from '../save';
import type { Difficulty, RunResult } from '../types';
import { OceanBackground } from '../ui/OceanBackground';
import { PixelButton } from '../ui/PixelButton';
import { COLORS, arcadeText, formatScore, panelPath } from '../ui/gfx';

interface WaveEvent {
  delay: number;
  spawn: () => void;
}

interface FormationState {
  remaining: number;
  kills: number;
  total: number;
  red: boolean;
}

const LIVES_BY_DIFFICULTY: Record<Difficulty, number> = { cadet: 4, pilot: 3, ace: 2 };
const POWER_KINDS = ['power_pow', 'power_double', 'power_fan', 'power_escort', 'power_bomb'] as const;
const POWER_WEIGHTS = [20, 26, 24, 15, 15];

export class GameScene extends Phaser.Scene {
  private difficulty: Difficulty = 'pilot';
  private ocean!: OceanBackground;
  private player!: Player;
  private enemies!: Phaser.Physics.Arcade.Group;
  private playerBullets!: Phaser.Physics.Arcade.Group;
  private enemyBullets!: Phaser.Physics.Arcade.Group;
  private powerups!: Phaser.Physics.Arcade.Group;
  private boss: Boss | null = null;
  private bossColliders: Phaser.Physics.Arcade.Collider[] = [];

  private score = 0;
  private highScore = 0;
  private wave = 0;
  private pendingSpawns = 0;
  private waveTransitioning = true;
  private gameEnding = false;
  private paused = false;
  private autoFire = true;

  private dragActive = false;
  private dragPointer = -1;
  private readonly dragPos = new Phaser.Math.Vector2();
  private readonly uiZones: Phaser.Geom.Rectangle[] = [];
  private cursors!: Phaser.Types.Input.Keyboard.CursorKeys;
  private keys!: Record<string, Phaser.Input.Keyboard.Key>;
  private fireHeld = false;

  private readonly formations = new Map<number, FormationState>();
  private formationSeq = 0;

  private scoreText!: Phaser.GameObjects.Text;
  private highText!: Phaser.GameObjects.Text;
  private waveText!: Phaser.GameObjects.Text;
  private weaponText!: Phaser.GameObjects.Text;
  private loopArc!: Phaser.GameObjects.Graphics;
  private loopLabel!: Phaser.GameObjects.Text;
  private bombArc!: Phaser.GameObjects.Graphics;
  private bombLabel!: Phaser.GameObjects.Text;
  private fireArc: Phaser.GameObjects.Graphics | null = null;
  private bossBar!: Phaser.GameObjects.Graphics;
  private bossBarLabel!: Phaser.GameObjects.Text;
  private readonly livesIcons: Phaser.GameObjects.Image[] = [];
  private pauseOverlay!: Phaser.GameObjects.Container;
  private hudMuteButton!: PixelButton;
  private pauseMuteButton!: PixelButton;

  private smoke!: Phaser.GameObjects.Particles.ParticleEmitter;
  private readonly explosionPool: Phaser.GameObjects.Sprite[] = [];

  private lastScore = -1;
  private lastLives = -1;
  private lastBombs = -1;
  private lastWeapon = -1;

  private enemyWorld!: EnemyWorld;
  private bossWorld!: BossWorld;

  constructor() {
    super('Game');
  }

  init(data: { difficulty?: Difficulty }): void {
    this.difficulty = data.difficulty ?? loadSave().difficulty;
  }

  create(): void {
    this.physics.resume();
    this.tweens.resumeAll();
    this.anims.resumeAll();
    this.time.paused = false;

    // Reset every field: Phaser reuses the scene instance after restart.
    this.score = 0;
    this.highScore = loadSave().highScores[0]?.score ?? 0;
    this.wave = 0;
    this.pendingSpawns = 0;
    this.waveTransitioning = true;
    this.gameEnding = false;
    this.paused = false;
    this.dragActive = false;
    this.dragPointer = -1;
    this.boss = null;
    this.bossColliders = [];
    this.formations.clear();
    this.formationSeq = 0;
    this.explosionPool.length = 0;
    this.uiZones.length = 0;
    this.livesIcons.length = 0;
    this.lastScore = -1;
    this.lastLives = -1;
    this.lastBombs = -1;
    this.lastWeapon = -1;
    this.fireHeld = false;
    this.fireArc = null;
    this.autoFire = loadSave().autoFire;
    this.registry.set('difficulty', this.difficulty);

    this.cameras.main.setBackgroundColor('#04101e');
    this.physics.world.setBounds(0, 0, GAME_WIDTH, GAME_HEIGHT);
    this.ocean = new OceanBackground(this, { speed: 1 });

    this.smoke = this.add
      .particles(0, 0, 'smoke', {
        speed: { min: 14, max: 70 },
        lifespan: 520,
        alpha: { start: 0.45, end: 0 },
        scale: { start: 0.9, end: 2.1 },
        emitting: false,
      })
      .setDepth(29);

    this.enemyWorld = {
      spawnEnemyBullet: (x, y, vx, vy, big) => this.spawnEnemyBullet(x, y, vx, vy, big),
      getPlayerPosition: () => (this.player?.alive ? { x: this.player.x, y: this.player.y } : null),
      isPaused: () => this.paused || this.gameEnding,
      onEnemyKilled: (enemy, x, y, kind, score, red, formationId) =>
        this.handleEnemyKilled(enemy, x, y, kind, score, red, formationId),
      onEnemyEscaped: (formationId) => this.handleEnemyEscaped(formationId),
    };

    this.bossWorld = {
      spawnEnemyBullet: (x, y, vx, vy, big) => this.spawnEnemyBullet(x, y, vx, vy, big),
      getPlayerPosition: () => (this.player?.alive ? { x: this.player.x, y: this.player.y } : null),
      onBossDefeated: (boss) => this.handleBossDefeated(boss),
      onTurretDestroyed: (x, y) => {
        this.spawnExplosion(x, y, true);
        this.smoke.explode(10, x, y);
        this.addScore(300, x, y);
        audio.playSfx('explosionBig');
      },
    };

    // Carrier sliding away while the player climbs out.
    const carrier = this.add.image(GAME_WIDTH / 2, GAME_HEIGHT + 20, 'carrier').setDepth(2);
    this.tweens.add({
      targets: carrier,
      y: GAME_HEIGHT + 260,
      duration: 3200,
      ease: 'Sine.easeIn',
      onComplete: () => carrier.destroy(),
    });

    this.playerBullets = this.physics.add.group({ maxSize: 90 });
    this.enemyBullets = this.physics.add.group({ maxSize: 140 });
    this.enemies = this.physics.add.group({ classType: Enemy, maxSize: 80 });
    this.powerups = this.physics.add.group({ maxSize: 8 });

    this.player = new Player(
      this,
      GAME_WIDTH / 2,
      GAME_HEIGHT - 170,
      { fire: (p) => this.firePlayer(p) },
      LIVES_BY_DIFFICULTY[this.difficulty],
    );
    this.player.invulnUntil = this.time.now + 2000;

    this.physics.add.overlap(this.playerBullets, this.enemies, this.onBulletHitsEnemy, undefined, this);
    this.physics.add.overlap(this.player, this.enemyBullets, this.onPlayerHitsBullet, undefined, this);
    this.physics.add.overlap(this.player, this.enemies, this.onPlayerHitsEnemy, undefined, this);
    this.physics.add.overlap(this.player, this.powerups, this.onPlayerCollectsPowerup, undefined, this);

    this.setupInput();
    this.createHud();
    this.createPauseOverlay();

    this.banner(`${t('waveIncoming')} 1`, undefined, '#ffd166');
    this.time.delayedCall(900, () => this.startWave(1));
  }

  update(time: number, delta: number): void {
    this.ocean.update(delta);
    if (this.paused || this.gameEnding) return;

    const intent = {
      left: this.cursors.left.isDown || this.keys['A'].isDown,
      right: this.cursors.right.isDown || this.keys['D'].isDown,
      up: this.cursors.up.isDown || this.keys['W'].isDown,
      down: this.cursors.down.isDown || this.keys['S'].isDown,
      pointer: this.dragActive ? { x: this.dragPos.x, y: this.dragPos.y } : null,
      autoFire: this.autoFire,
      fireHeld: this.fireHeld || this.keys['J'].isDown,
    };
    this.player.update(time, delta, intent);

    this.handleActionKeys();
    this.updateBoss(delta);
    this.updateProjectiles(delta, time);
    this.updateHud(time);
    this.advanceWaveIfClear();
  }

  /* -------------------------------------------------------------------------- */
  /* Input                                                                      */
  /* -------------------------------------------------------------------------- */

  private setupInput(): void {
    this.cursors = this.input.keyboard!.createCursorKeys();
    this.keys = this.input.keyboard!.addKeys('W,A,S,D,SPACE,Z,B,P,ESC,M,J') as Record<
      string,
      Phaser.Input.Keyboard.Key
    >;

    this.input.on('pointerdown', (pointer: Phaser.Input.Pointer) => {
      if (this.paused || this.gameEnding) return;
      if (this.isUiPoint(pointer.x, pointer.y)) return;
      this.dragActive = true;
      this.dragPointer = pointer.id;
      this.dragPos.set(pointer.x, pointer.y);
    });

    this.input.on('pointermove', (pointer: Phaser.Input.Pointer) => {
      if (!this.dragActive || pointer.id !== this.dragPointer || !pointer.isDown) return;
      this.dragPos.set(pointer.x, pointer.y);
    });

    const endDrag = (pointer: Phaser.Input.Pointer): void => {
      if (pointer.id !== this.dragPointer) return;
      this.dragActive = false;
      this.dragPointer = -1;
    };
    this.input.on('pointerup', endDrag);
    this.input.on('pointerupoutside', endDrag);

    this.input.keyboard?.on('keydown-P', () => this.togglePause());
    this.input.keyboard?.on('keydown-ESC', () => this.togglePause());
  }

  private handleActionKeys(): void {
    if (
      Phaser.Input.Keyboard.JustDown(this.keys['SPACE']) ||
      Phaser.Input.Keyboard.JustDown(this.keys['Z'])
    ) {
      this.tryLoop();
    }
    if (Phaser.Input.Keyboard.JustDown(this.keys['B'])) this.useBomb();
    if (Phaser.Input.Keyboard.JustDown(this.keys['M'])) this.toggleMute();
  }

  private isUiPoint(x: number, y: number): boolean {
    return this.uiZones.some((zone) => zone.contains(x, y));
  }

  /* -------------------------------------------------------------------------- */
  /* Combat                                                                     */
  /* -------------------------------------------------------------------------- */

  private firePlayer(player: Player): void {
    const x = player.x;
    const y = player.y - 22;
    if (player.weapon === 0) {
      this.spawnPlayerBullet(x, y, 0, -780);
    } else if (player.weapon === 1) {
      this.spawnPlayerBullet(x - 8, y, 0, -780);
      this.spawnPlayerBullet(x + 8, y, 0, -780);
    } else {
      this.spawnPlayerBullet(x, y - 4, 0, -800);
      this.spawnPlayerBullet(x - 10, y, -130, -750);
      this.spawnPlayerBullet(x + 10, y, 130, -750);
    }
    for (const escort of player.getEscortPositions()) {
      this.spawnPlayerBullet(escort.x, escort.y - 8, 0, -740);
    }
  }

  private spawnPlayerBullet(x: number, y: number, vx: number, vy: number): void {
    const bullet = this.playerBullets.get(x, y, 'bullet_player') as
      | Phaser.Physics.Arcade.Sprite
      | null;
    if (!bullet) return;
    bullet.enableBody(true, x, y, true, true);
    bullet.setTexture('bullet_player').setDepth(6).setData('dmg', 1);
    const body = bullet.body as Phaser.Physics.Arcade.Body;
    body.setAllowGravity(false);
    body.setSize(4, 12, true);
    bullet.setVelocity(vx, vy);
  }

  private spawnEnemyBullet(
    x: number,
    y: number,
    vx: number,
    vy: number,
    big = false,
  ): void {
    const texture = big ? 'bullet_enemy_big' : 'bullet_enemy';
    const bullet = this.enemyBullets.get(x, y, texture) as Phaser.Physics.Arcade.Sprite | null;
    if (!bullet) return;
    bullet.enableBody(true, x, y, true, true);
    bullet.setTexture(texture).setDepth(6);
    const body = bullet.body as Phaser.Physics.Arcade.Body;
    body.setAllowGravity(false);
    body.setSize(bullet.width * 0.65, bullet.height * 0.65, true);
    bullet.setVelocity(vx, vy);
  }

  private onBulletHitsEnemy: Phaser.Types.Physics.Arcade.ArcadePhysicsCallback = (
    bulletObject,
    enemyObject,
  ) => {
    const bullet = bulletObject as unknown as Phaser.Physics.Arcade.Sprite;
    const enemy = enemyObject as unknown as Enemy;
    if (!bullet.active || !enemy.active) return;
    this.disableBullet(bullet);
    const damage = (bullet.getData('dmg') as number | undefined) ?? 1;
    enemy.hit(damage);
    if (enemy.active && enemy.hp > 0 && enemy.kind === 'bomber') audio.playSfx('hit');
  };

  private onPlayerHitsBullet: Phaser.Types.Physics.Arcade.ArcadePhysicsCallback = (
    _playerObject,
    bulletObject,
  ) => {
    const bullet = bulletObject as unknown as Phaser.Physics.Arcade.Sprite;
    if (!bullet.active) return;
    this.disableBullet(bullet);
    this.damagePlayer();
  };

  private onPlayerHitsEnemy: Phaser.Types.Physics.Arcade.ArcadePhysicsCallback = (
    _playerObject,
    enemyObject,
  ) => {
    const enemy = enemyObject as unknown as Enemy;
    if (!enemy.active) return;
    this.damagePlayer();
    enemy.hit(99);
  };

  private onPlayerCollectsPowerup: Phaser.Types.Physics.Arcade.ArcadePhysicsCallback = (
    _playerObject,
    powerupObject,
  ) => {
    const powerup = powerupObject as unknown as Phaser.Physics.Arcade.Sprite;
    if (!powerup.active) return;
    const kind = powerup.getData('kind') as string;
    powerup.disableBody(true, true);
    this.applyPowerup(kind);
  };

  private onBulletHitsBoss: Phaser.Types.Physics.Arcade.ArcadePhysicsCallback = (
    bulletObject,
    partObject,
  ) => {
    const bullet = bulletObject as unknown as Phaser.Physics.Arcade.Sprite;
    const part = partObject as unknown as Phaser.Physics.Arcade.Sprite;
    if (!bullet.active || !part.active || !this.boss) return;
    this.disableBullet(bullet);
    this.boss.hit(part, (bullet.getData('dmg') as number | undefined) ?? 1);
  };

  private onPlayerHitsBoss: Phaser.Types.Physics.Arcade.ArcadePhysicsCallback = () => {
    this.damagePlayer();
  };

  private disableBullet(bullet: Phaser.Physics.Arcade.Sprite): void {
    bullet.disableBody(true, true);
  }

  private damagePlayer(): void {
    if (this.gameEnding) return;
    const result = this.player.hit(this.time.now);
    if (result === 'ignored') return;

    this.spawnExplosion(this.player.x, this.player.y, false);
    this.smoke.explode(10, this.player.x, this.player.y);
    this.cameras.main.shake(200, 0.006);
    audio.playSfx('explosion');

    if (result === 'damaged') {
      this.time.delayedCall(1100, () => {
        if (!this.gameEnding) this.player.respawn(this.time.now);
      });
    } else {
      this.gameEnding = true;
      this.physics.pause();
      this.time.delayedCall(1500, () => {
        audio.playSfx('gameover');
        const resultData: RunResult = { score: this.score, wave: this.wave };
        this.scene.start('GameOver', resultData);
      });
    }
  }

  private tryLoop(): void {
    if (this.paused || this.gameEnding || !this.player.alive) return;
    if (this.player.startLoop(this.time.now)) {
      audio.playSfx('loop');
      this.cameras.main.flash(120, 120, 220, 255);
    } else {
      audio.playSfx('ui');
    }
  }

  private useBomb(): void {
    if (this.paused || this.gameEnding || !this.player.alive || this.player.bombs <= 0) return;
    this.player.bombs -= 1;
    audio.playSfx('bomb');
    this.cameras.main.flash(180, 255, 255, 255);
    this.cameras.main.shake(340, 0.008);
    this.clearEnemyBullets();

    const bolts = this.add.graphics().setDepth(70);
    bolts.lineStyle(3, 0x9fe8ff, 1);
    for (let i = 0; i < 5; i += 1) {
      let x = Phaser.Math.Between(10, GAME_WIDTH - 10);
      bolts.beginPath();
      bolts.moveTo(x, 0);
      for (let y = 0; y < GAME_HEIGHT; y += 90) {
        x = Phaser.Math.Clamp(x + Phaser.Math.Between(-50, 50), 0, GAME_WIDTH);
        bolts.lineTo(x, y);
      }
      bolts.strokePath();
    }
    this.tweens.add({ targets: bolts, alpha: 0, duration: 480, onComplete: () => bolts.destroy() });

    const enemies = this.enemies.getChildren().slice() as Enemy[];
    for (const enemy of enemies) if (enemy.active) enemy.hit(5);
    if (this.boss) {
      for (const turret of this.boss.turrets) {
        if (turret.hp > 0 && this.boss) this.boss.hit(turret.sprite, 4);
      }
      if (this.boss) this.boss.hit(this.boss.bodySprite, 10);
    }
  }

  private clearEnemyBullets(): void {
    for (const child of this.enemyBullets.getChildren()) {
      const bullet = child as Phaser.Physics.Arcade.Sprite;
      if (bullet.active) bullet.disableBody(true, true);
    }
  }

  /* -------------------------------------------------------------------------- */
  /* Waves & spawning                                                           */
  /* -------------------------------------------------------------------------- */

  private startWave(wave: number): void {
    if (this.gameEnding) return;
    this.wave = wave;
    this.waveTransitioning = false;
    this.pendingSpawns = 0;
    this.clearEnemyBullets();
    this.ocean.setSpeed(1 + Math.min(0.6, wave * 0.05));

    if (wave % 3 === 0) {
      this.banner(t('bossIncoming'), undefined, '#ff5a4e');
      this.pendingSpawns += 1;
      this.time.delayedCall(1600, () => {
        if (this.gameEnding) return;
        this.pendingSpawns -= 1;
        this.spawnBoss();
      });
      return;
    }

    this.banner(`${t('waveIncoming')} ${wave}`, undefined, '#ffd166');
    audio.playSfx('wave');
    const events = this.buildWave(wave);
    this.pendingSpawns += events.length;
    for (const event of events) {
      this.time.delayedCall(event.delay + 700, () => {
        if (this.gameEnding) return;
        this.pendingSpawns -= 1;
        event.spawn();
      });
    }
  }

  private buildWave(wave: number): WaveEvent[] {
    const events: WaveEvent[] = [
      { delay: 0, spawn: () => this.spawnVFormation(270, -90, false) },
      { delay: 2300, spawn: () => this.spawnVFormation(150, -130, true) },
    ];
    if (wave >= 2) events.push({ delay: 4400, spawn: () => this.spawnInterceptors() });
    if (wave >= 3) events.push({ delay: 6100, spawn: () => this.spawnBomber() });
    if (wave >= 4) events.push({ delay: 7600, spawn: () => this.spawnAce() });
    if (wave >= 5) events.push({ delay: 9100, spawn: () => this.spawnVFormation(400, -110, false) });
    if (this.difficulty === 'ace') events.push({ delay: 10400, spawn: () => this.spawnInterceptors() });
    return events;
  }

  private spawnVFormation(cx: number, y: number, red: boolean): void {
    const offsets: Array<[number, number]> = [
      [0, -60],
      [-34, -22],
      [34, -22],
      [-68, 16],
      [68, 16],
    ];
    this.spawnFormation('zero', cx, y, offsets, red);
  }

  private spawnInterceptors(): void {
    this.spawnFormation('interceptor', 120, -80, [
      [0, 0],
      [150, 70],
      [300, 140],
    ], false);
  }

  private spawnBomber(): void {
    this.spawnFormation('bomber', 270, -90, [[0, 0]], false, 220);
  }

  private spawnAce(): void {
    this.spawnFormation('ace', 160, -70, [[0, 0]], false);
  }

  private spawnFormation(
    kind: EnemyKind,
    cx: number,
    y: number,
    offsets: Array<[number, number]>,
    red: boolean,
    targetY?: number,
  ): void {
    const formationId = ++this.formationSeq;
    let spawned = 0;
    offsets.forEach(([ox, oy], index) => {
      const enemy = this.enemies.get(cx + ox, y + oy) as Enemy | null;
      if (!enemy) return;
      enemy.spawn({
        kind,
        x: cx + ox,
        y: y + oy,
        world: this.enemyWorld,
        difficulty: this.difficulty,
        red,
        phase: index * 0.8,
        formationId,
        targetY,
        intensity: 1 + Math.min(0.8, Math.max(0, this.wave - 1) * 0.045),
      });
      spawned += 1;
    });
    if (spawned > 0) {
      this.formations.set(formationId, { remaining: spawned, kills: 0, total: spawned, red });
    }
  }

  private handleEnemyKilled(
    _enemy: Enemy,
    x: number,
    y: number,
    kind: EnemyKind,
    score: number,
    _red: boolean,
    formationId: number,
  ): void {
    const big = kind === 'bomber';
    this.spawnExplosion(x, y, big);
    this.smoke.explode(big ? 12 : 4, x, y);
    this.addScore(score, x, y);
    audio.playSfx(big ? 'explosionBig' : 'explosion');
    if (big) this.cameras.main.shake(120, 0.003);

    const formation = this.formations.get(formationId);
    if (!formation) return;
    formation.remaining -= 1;
    formation.kills += 1;
    if (formation.remaining <= 0) {
      if (formation.red && formation.kills === formation.total) this.dropPowerup(x, y);
      this.formations.delete(formationId);
    }
  }

  private handleEnemyEscaped(formationId: number): void {
    const formation = this.formations.get(formationId);
    if (!formation) return;
    formation.remaining -= 1;
    if (formation.remaining <= 0) this.formations.delete(formationId);
  }

  private advanceWaveIfClear(): void {
    if (this.waveTransitioning || this.pendingSpawns > 0 || this.boss) return;
    if (this.enemies.countActive(true) > 0) return;
    this.waveTransitioning = true;
    this.time.delayedCall(1500, () => {
      if (!this.gameEnding) this.startWave(this.wave + 1);
    });
  }

  /* -------------------------------------------------------------------------- */
  /* Boss                                                                       */
  /* -------------------------------------------------------------------------- */

  private spawnBoss(): void {
    if (this.gameEnding) return;
    audio.playSfx('alarm');
    this.cameras.main.shake(250, 0.004);
    this.boss = new Boss(this, this.bossWorld, this.difficulty, this.wave);
    this.bossBar.setVisible(true);
    this.bossBarLabel.setVisible(true);
    this.bossColliders.push(
      this.physics.add.overlap(this.playerBullets, this.boss.group, this.onBulletHitsBoss, undefined, this),
      this.physics.add.overlap(this.player, this.boss.group, this.onPlayerHitsBoss, undefined, this),
    );
  }

  private updateBoss(delta: number): void {
    if (!this.boss) return;
    this.boss.update(delta);
    if (this.boss.state !== 'dying' && this.boss.turrets.every((turret) => turret.hp <= 0)) {
      // All turrets gone: the core becomes angrier (visual telegraph only).
      this.boss.bodySprite.setTint(0xffdddd);
    }
  }

  private handleBossDefeated(boss: Boss): void {
    audio.playSfx('bossDown');
    this.cameras.main.shake(700, 0.01);
    this.bossBar.setVisible(false);
    this.bossBarLabel.setVisible(false);

    for (let i = 0; i < 9; i += 1) {
      this.time.delayedCall(i * 160, () => {
        if (!this.boss) return;
        const x = Phaser.Math.Clamp(boss.x + Phaser.Math.Between(-80, 80), 40, GAME_WIDTH - 40);
        const y = Phaser.Math.Clamp(boss.y + Phaser.Math.Between(-50, 60), 60, GAME_HEIGHT - 120);
        this.spawnExplosion(x, y, true);
        this.smoke.explode(8, x, y);
        audio.playSfx('explosion');
      });
    }

    this.time.delayedCall(1700, () => {
      if (!this.boss) return;
      const { x, y } = this.boss;
      this.spawnExplosion(x, y, true);
      this.spawnExplosion(x - 55, y + 24, true);
      this.spawnExplosion(x + 55, y + 24, true);
      this.smoke.explode(24, x, y);
      this.cameras.main.flash(260, 255, 220, 150);
      this.addScore(3000, x, y);
      this.dropPowerup(x - 30, y);
      this.dropPowerup(x + 34, y + 24);
      for (const collider of this.bossColliders) collider.destroy();
      this.bossColliders = [];
      this.boss?.dispose();
      this.boss = null;
    });
  }

  /* -------------------------------------------------------------------------- */
  /* Power-ups, FX                                                              */
  /* -------------------------------------------------------------------------- */

  private dropPowerup(x: number, y: number): void {
    let roll = Math.random() * POWER_WEIGHTS.reduce((a, b) => a + b, 0);
    let index = 0;
    for (let i = 0; i < POWER_WEIGHTS.length; i += 1) {
      roll -= POWER_WEIGHTS[i];
      if (roll <= 0) {
        index = i;
        break;
      }
    }
    const kind = POWER_KINDS[index];
    const sprite = this.powerups.get(x, y, kind) as Phaser.Physics.Arcade.Sprite | null;
    if (!sprite) return;
    sprite.enableBody(true, x, y, true, true);
    sprite.setTexture(kind).setDepth(7).setData('kind', kind);
    const body = sprite.body as Phaser.Physics.Arcade.Body;
    body.setAllowGravity(false);
    body.setSize(20, 20, true);
    sprite.setVelocity(0, 95);
  }

  private applyPowerup(kind: string): void {
    let message = '';
    switch (kind) {
      case 'power_pow':
        this.player.lives = Math.min(5, this.player.lives + 1);
        message = t('powerPow');
        break;
      case 'power_double':
        this.player.weapon = Math.max(1, this.player.weapon);
        message = t('powerDouble');
        break;
      case 'power_fan':
        this.player.weapon = 2;
        message = t('powerFan');
        break;
      case 'power_escort':
        this.player.addEscorts();
        message = t('powerEscort');
        break;
      case 'power_bomb':
        this.player.bombs = Math.min(3, this.player.bombs + 1);
        message = t('powerBomb');
        break;
      default:
        return;
    }
    audio.playSfx('powerup');
    this.showFloatingText(this.player.x, this.player.y - 44, message, '#7fffcf', 14);
  }

  private spawnExplosion(x: number, y: number, big: boolean): void {
    let sprite = this.explosionPool.find((s) => !s.active);
    if (!sprite) {
      if (this.explosionPool.length >= 32) return;
      sprite = this.add.sprite(x, y, big ? 'exp_big_0' : 'exp_small_0').setDepth(30);
      this.explosionPool.push(sprite);
    }
    sprite
      .setPosition(x, y)
      .setActive(true)
      .setVisible(true)
      .setAlpha(1)
      .setScale(1)
      .play(big ? 'explode-big' : 'explode-small', true);
    sprite.once(Phaser.Animations.Events.ANIMATION_COMPLETE, () => {
      sprite?.setActive(false).setVisible(false);
    });
  }

  private addScore(points: number, x?: number, y?: number): void {
    this.score += points;
    if (x !== undefined && y !== undefined) {
      this.showFloatingText(x, y, `+${points}`, '#ffd166', 13);
    }
  }

  private showFloatingText(x: number, y: number, message: string, color: string, size: number): void {
    const label = arcadeText(this, x, y, message, { size, color, align: 'center', depth: 60 });
    label.setOrigin(0.5, 1);
    this.tweens.add({
      targets: label,
      y: y - 48,
      alpha: 0,
      duration: 850,
      ease: 'Cubic.easeOut',
      onComplete: () => label.destroy(),
    });
  }

  private banner(title: string, subtitle: string | undefined, color: string): void {
    const main = arcadeText(this, GAME_WIDTH / 2, 390, title, {
      size: 34,
      color,
      align: 'center',
      depth: 80,
    })
      .setOrigin(0.5)
      .setScale(0.6)
      .setAlpha(0);
    this.tweens.add({ targets: main, alpha: 1, scale: 1, duration: 220, ease: 'Back.easeOut' });
    this.tweens.add({
      targets: main,
      alpha: 0,
      delay: 1200,
      duration: 320,
      onComplete: () => main.destroy(),
    });

    if (subtitle) {
      const sub = arcadeText(this, GAME_WIDTH / 2, 436, subtitle, {
        size: 14,
        color: '#cfe3ff',
        align: 'center',
        depth: 80,
      });
      this.tweens.add({
        targets: sub,
        alpha: 0,
        delay: 1200,
        duration: 320,
        onComplete: () => sub.destroy(),
      });
    }
  }

  /* -------------------------------------------------------------------------- */
  /* HUD                                                                        */
  /* -------------------------------------------------------------------------- */

  private createHud(): void {
    this.scoreText = arcadeText(this, 14, 8, '', { size: 16, color: '#ffd166', depth: 50 });
    this.highText = arcadeText(this, 14, 32, '', { size: 9, color: '#7fa6c9', depth: 50 });
    this.waveText = arcadeText(this, GAME_WIDTH - 14, 10, '', {
      size: 13,
      color: '#e8f1ff',
      align: 'right',
      depth: 50,
    });

    new PixelButton(this, 244, 30, {
      width: 36,
      height: 28,
      label: 'II',
      fontSize: 11,
      onClick: () => this.togglePause(),
    });
    this.hudMuteButton = new PixelButton(this, 288, 30, {
      width: 36,
      height: 28,
      label: audio.isMuted ? 'X' : '♪',
      fontSize: 13,
      onClick: () => this.toggleMute(),
    });
    this.uiZones.push(
      new Phaser.Geom.Rectangle(226, 16, 36, 28),
      new Phaser.Geom.Rectangle(270, 16, 36, 28),
    );

    this.bossBar = this.add.graphics().setDepth(50).setVisible(false);
    this.bossBarLabel = arcadeText(this, GAME_WIDTH / 2, 60, 'BOSS', {
      size: 9,
      color: '#ff8a93',
      align: 'center',
      depth: 50,
    }).setVisible(false);

    for (let i = 0; i < 5; i += 1) {
      this.livesIcons.push(
        this.add.image(24 + i * 24, 922, 'life_icon').setDepth(50).setScale(0.8).setVisible(false),
      );
    }
    this.weaponText = arcadeText(this, 14, 890, '', { size: 10, color: '#7fa6c9', depth: 50 });

    this.loopArc = this.add.graphics().setDepth(50);
    this.loopLabel = arcadeText(this, 470, 841, t('loop'), {
      size: 12,
      color: '#e8f1ff',
      align: 'center',
      depth: 51,
    });
    const loopZone = this.add.zone(470, 850, 96, 96).setInteractive({ useHandCursor: true });
    loopZone.on('pointerdown', () => this.tryLoop());
    this.uiZones.push(new Phaser.Geom.Rectangle(422, 802, 96, 96));

    this.bombArc = this.add.graphics().setDepth(50);
    this.bombLabel = arcadeText(this, 388, 896, '', {
      size: 11,
      color: '#ffd166',
      align: 'center',
      depth: 51,
    });
    const bombZone = this.add.zone(388, 908, 68, 60).setInteractive({ useHandCursor: true });
    bombZone.on('pointerdown', () => this.useBomb());
    this.uiZones.push(new Phaser.Geom.Rectangle(354, 878, 68, 60));

    if (!this.autoFire) {
      this.fireArc = this.add.graphics().setDepth(50);
      arcadeText(this, 310, 896, t('fire'), {
        size: 11,
        color: '#e8f1ff',
        align: 'center',
        depth: 51,
      });
      const fireZone = this.add.zone(310, 908, 68, 60).setInteractive({ useHandCursor: true });
      fireZone.on('pointerdown', () => {
        this.fireHeld = true;
      });
      fireZone.on('pointerup', () => {
        this.fireHeld = false;
      });
      fireZone.on('pointerout', () => {
        this.fireHeld = false;
      });
      this.uiZones.push(new Phaser.Geom.Rectangle(276, 878, 68, 60));
    }
  }

  private updateHud(time: number): void {
    if (this.score !== this.lastScore) {
      this.lastScore = this.score;
      this.scoreText.setText(formatScore(this.score));
      this.highText.setText(
        `${t('highScores')}: ${formatScore(Math.max(this.highScore, this.score))}`,
      );
    }
    this.waveText.setText(`${t('wave')} ${this.wave.toString().padStart(2, '0')}`);

    if (this.player.lives !== this.lastLives) {
      this.lastLives = this.player.lives;
      this.livesIcons.forEach((icon, i) => icon.setVisible(i < this.player.lives));
    }
    if (this.player.bombs !== this.lastBombs) {
      this.lastBombs = this.player.bombs;
      this.bombLabel.setText(`B x${this.player.bombs}`);
    }
    if (this.player.weapon !== this.lastWeapon || this.player.escorts > 0) {
      this.lastWeapon = this.player.weapon;
      this.weaponText.setText(
        `GUN LV.${this.player.weapon + 1}${this.player.escorts > 0 ? ' · WING' : ''}`,
      );
    }

    const loopRatio = Phaser.Math.Clamp(1 - (this.player.loopReadyAt - time) / 6000, 0, 1);
    this.loopArc.clear();
    this.loopArc.fillStyle(0x081426, 0.55);
    this.loopArc.fillCircle(470, 850, 42);
    this.loopArc.lineStyle(2, 0x2b4b6b, 0.9);
    this.loopArc.strokeCircle(470, 850, 42);
    if (loopRatio >= 1) {
      this.loopArc.lineStyle(4, 0x38e8ff, 0.95);
      this.loopArc.strokeCircle(470, 850, 42);
    } else {
      this.loopArc.lineStyle(5, 0xffb347, 0.9);
      this.loopArc.beginPath();
      this.loopArc.arc(470, 850, 42, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * loopRatio);
      this.loopArc.strokePath();
    }
    this.loopLabel.setAlpha(loopRatio >= 1 ? 1 : 0.55);

    this.bombArc.clear();
    this.bombArc.fillStyle(0x081426, 0.55);
    this.bombArc.fillCircle(388, 908, 26);
    this.bombArc.lineStyle(2, this.player.bombs > 0 ? 0xffb347 : 0x2b4b6b, 0.9);
    this.bombArc.strokeCircle(388, 908, 26);

    if (this.fireArc) {
      this.fireArc.clear();
      this.fireArc.fillStyle(0x081426, 0.55);
      this.fireArc.fillCircle(310, 908, 26);
      this.fireArc.lineStyle(2, 0x38e8ff, 0.9);
      this.fireArc.strokeCircle(310, 908, 26);
    }

    if (this.boss && this.boss.state !== 'dying') {
      const ratio = Phaser.Math.Clamp(this.boss.hp / this.boss.maxHp, 0, 1);
      this.bossBar.clear();
      this.bossBar.fillStyle(0x050b14, 0.8);
      this.bossBar.fillRect(90, 76, 360, 12);
      this.bossBar.fillStyle(0xff3b4e, 0.95);
      this.bossBar.fillRect(92, 78, 356 * ratio, 8);
      this.bossBar.lineStyle(1, 0x7fa6c9, 0.8);
      this.bossBar.strokeRect(90, 76, 360, 12);
    }
  }

  private toggleMute(): void {
    const muted = audio.toggleMute();
    this.hudMuteButton.setLabel(muted ? 'X' : '♪');
    this.pauseMuteButton.setLabel(`${t('sound')}: ${muted ? t('off') : t('on')}`);
  }

  /* -------------------------------------------------------------------------- */
  /* Pause overlay                                                              */
  /* -------------------------------------------------------------------------- */

  private createPauseOverlay(): void {
    this.pauseOverlay = this.add.container(0, 0).setDepth(1000).setVisible(false);
    const dim = this.add.rectangle(GAME_WIDTH / 2, GAME_HEIGHT / 2, GAME_WIDTH, GAME_HEIGHT, 0x02060c, 0.78);
    const panel = this.add.graphics();
    panel.fillStyle(0x0a1a2c, 0.98);
    panelPath(panel, 70, 280, 400, 400, 10);
    panel.fillPath();
    panel.lineStyle(2, COLORS.steel, 1);
    panelPath(panel, 70, 280, 400, 400, 10);
    panel.strokePath();
    panel.lineStyle(1, COLORS.cyan, 0.3);
    panelPath(panel, 76, 286, 388, 388, 6);
    panel.strokePath();

    const title = arcadeText(this, GAME_WIDTH / 2, 310, t('pause'), {
      size: 30,
      color: '#ffd166',
      align: 'center',
    }).setOrigin(0.5, 0);

    const resume = new PixelButton(this, GAME_WIDTH / 2, 392, {
      width: 280,
      height: 46,
      label: t('resume'),
      fontSize: 16,
      onClick: () => this.togglePause(),
    });
    const restart = new PixelButton(this, GAME_WIDTH / 2, 452, {
      width: 280,
      height: 46,
      label: t('restart'),
      fontSize: 16,
      onClick: () => this.restartRun(),
    });
    this.pauseMuteButton = new PixelButton(this, GAME_WIDTH / 2, 512, {
      width: 280,
      height: 46,
      label: `${t('sound')}: ${audio.isMuted ? t('off') : t('on')}`,
      fontSize: 14,
      onClick: () => this.toggleMute(),
    });
    const quit = new PixelButton(this, GAME_WIDTH / 2, 572, {
      width: 280,
      height: 46,
      label: t('quit'),
      fontSize: 14,
      border: COLORS.red,
      onClick: () => {
        this.exitPauseSystems();
        this.scene.start('Title');
      },
    });
    const hint = arcadeText(this, GAME_WIDTH / 2, 640, 'P / ESC', {
      size: 10,
      color: '#7fa6c9',
      align: 'center',
    }).setOrigin(0.5, 0);

    this.pauseOverlay.add([dim, panel, title, resume, restart, this.pauseMuteButton, quit, hint]);
  }

  private togglePause(): void {
    if (this.gameEnding) return;
    this.paused = !this.paused;
    if (this.paused) {
      this.physics.pause();
      this.tweens.pauseAll();
      this.anims.pauseAll();
      this.time.paused = true;
      this.dragActive = false;
      this.pauseOverlay.setVisible(true);
    } else {
      this.physics.resume();
      this.tweens.resumeAll();
      this.anims.resumeAll();
      this.time.paused = false;
      this.pauseOverlay.setVisible(false);
    }
  }

  private exitPauseSystems(): void {
    this.physics.resume();
    this.tweens.resumeAll();
    this.anims.resumeAll();
    this.time.paused = false;
    this.paused = false;
  }

  private restartRun(): void {
    this.exitPauseSystems();
    this.scene.restart({ difficulty: this.difficulty });
  }

  /* -------------------------------------------------------------------------- */
  /* Projectiles cleanup                                                        */
  /* -------------------------------------------------------------------------- */

  private updateProjectiles(delta: number, time: number): void {
    const out = (sprite: Phaser.Physics.Arcade.Sprite): boolean =>
      !sprite.active ||
      sprite.y < -40 ||
      sprite.y > GAME_HEIGHT + 40 ||
      sprite.x < -40 ||
      sprite.x > GAME_WIDTH + 40;

    for (const child of this.playerBullets.getChildren()) {
      const bullet = child as Phaser.Physics.Arcade.Sprite;
      if (out(bullet)) bullet.disableBody(true, true);
    }
    for (const child of this.enemyBullets.getChildren()) {
      const bullet = child as Phaser.Physics.Arcade.Sprite;
      if (out(bullet)) bullet.disableBody(true, true);
    }
    for (const child of this.powerups.getChildren()) {
      const powerup = child as Phaser.Physics.Arcade.Sprite;
      if (!powerup.active) continue;
      if (powerup.y > GAME_HEIGHT + 40) {
        powerup.disableBody(true, true);
        continue;
      }
      powerup.angle += delta * 0.06;
      powerup.setScale(1 + Math.sin(time * 0.006 + powerup.x) * 0.08);
    }
  }
}
