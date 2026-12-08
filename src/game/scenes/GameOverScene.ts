import Phaser from 'phaser';
import { audio } from '../audio/Chiptune';
import { DEVELOPER_URL, GAME_WIDTH } from '../constants';
import { t } from '../i18n';
import { openExternal } from '../platform';
import { addHighScore, loadSave, qualifiesForBoard } from '../save';
import type { RunResult } from '../types';
import { OceanBackground } from '../ui/OceanBackground';
import { PixelButton } from '../ui/PixelButton';
import { COLORS, addPanel, arcadeText, formatScore } from '../ui/gfx';

const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';

export class GameOverScene extends Phaser.Scene {
  private ocean!: OceanBackground;
  private result: RunResult = { score: 0, wave: 1 };
  private initials = ['A', 'C', 'E'];
  private selected = 0;
  private slotTexts: Phaser.GameObjects.Text[] = [];
  private tableTexts: Phaser.GameObjects.Text[] = [];
  private saved = false;
  private entryVisible = false;
  private saveButton: PixelButton | null = null;

  constructor() {
    super('GameOver');
  }

  init(data: RunResult): void {
    this.result = { score: data?.score ?? 0, wave: data?.wave ?? 1 };
  }

  create(): void {
    this.saved = false;
    this.selected = 0;
    this.initials = ['A', 'C', 'E'];
    this.slotTexts = [];
    this.tableTexts = [];
    this.saveButton = null;
    this.entryVisible = qualifiesForBoard(this.result.score);

    this.ocean = new OceanBackground(this, { speed: 0.55 });
    this.add.rectangle(GAME_WIDTH / 2, 480, GAME_WIDTH, 960, 0x02060c, 0.38);

    arcadeText(this, GAME_WIDTH / 2, 74, t('gameOver'), {
      size: 44,
      color: '#ff3b4e',
      align: 'center',
      depth: 5,
    }).setOrigin(0.5, 0);

    addPanel(this, 90, 150, 360, 108, 0x0a1a2c, COLORS.steel, 0.94);
    arcadeText(this, GAME_WIDTH / 2, 164, t('finalScore'), {
      size: 11,
      color: '#7fa6c9',
      align: 'center',
    });
    arcadeText(this, GAME_WIDTH / 2, 184, formatScore(this.result.score), {
      size: 32,
      color: '#ffd166',
      align: 'center',
    });
    arcadeText(this, GAME_WIDTH / 2, 228, `${t('reachedWave')}: ${this.result.wave}`, {
      size: 11,
      color: '#cfe3ff',
      align: 'center',
    });

    if (this.entryVisible) this.buildEntry();
    this.buildTable(this.entryVisible ? 500 : 330);
    this.buildActions();
    this.bindKeys();
    this.cameras.main.fadeIn(250, 2, 6, 12);
  }

  update(_time: number, delta: number): void {
    this.ocean.update(delta);
  }

  private buildEntry(): void {
    addPanel(this, 90, 290, 360, 180, 0x0a1a2c, COLORS.amber, 0.96);
    arcadeText(this, GAME_WIDTH / 2, 302, t('newRecord'), {
      size: 15,
      color: '#ffd166',
      align: 'center',
    });
    arcadeText(this, GAME_WIDTH / 2, 326, t('enterInitials'), {
      size: 9,
      color: '#7fa6c9',
      align: 'center',
    });

    for (let i = 0; i < 3; i += 1) {
      const slot = arcadeText(this, 195 + i * 75, 350, this.initials[i], {
        size: 34,
        color: '#e8f1ff',
        align: 'center',
        depth: 6,
      })
        .setOrigin(0.5, 0)
        .setInteractive({ useHandCursor: true });
      slot.on('pointerdown', () => {
        this.selected = i;
        this.cycleLetter(1);
      });
      this.slotTexts.push(slot);
      this.add.rectangle(195 + i * 75, 402, 52, 2, 0x38e8ff).setDepth(5);
    }

    new PixelButton(this, 145, 428, {
      width: 44,
      height: 30,
      label: '◀',
      fontSize: 12,
      onClick: () => this.moveSelection(-1),
    });
    new PixelButton(this, 195, 428, {
      width: 44,
      height: 30,
      label: '▲',
      fontSize: 12,
      onClick: () => this.cycleLetter(1),
    });
    new PixelButton(this, 245, 428, {
      width: 44,
      height: 30,
      label: '▼',
      fontSize: 12,
      onClick: () => this.cycleLetter(-1),
    });
    new PixelButton(this, 295, 428, {
      width: 44,
      height: 30,
      label: '▶',
      fontSize: 12,
      onClick: () => this.moveSelection(1),
    });
    this.saveButton = new PixelButton(this, 395, 428, {
      width: 70,
      height: 30,
      label: t('saveScore'),
      fontSize: 10,
      border: COLORS.green,
      onClick: () => this.saveScore(),
    });
  }

  private buildTable(top: number): void {
    this.tableTexts.forEach((text) => text.destroy());
    this.tableTexts = [];
    addPanel(this, 70, top, 400, 168, 0x0a1a2c, COLORS.steel, 0.92);
    this.tableTexts.push(
      arcadeText(this, GAME_WIDTH / 2, top + 10, t('highScores'), {
        size: 11,
        color: '#ffb347',
        align: 'center',
        depth: 5,
      }),
    );
    const scores = loadSave().highScores.slice(0, 5);
    if (scores.length === 0) {
      this.tableTexts.push(
        arcadeText(this, GAME_WIDTH / 2, top + 66, t('noScores'), {
          size: 12,
          color: '#4d7596',
          align: 'center',
          depth: 5,
        }),
      );
      return;
    }
    scores.forEach((entry, i) => {
      const y = top + 38 + i * 24;
      const color = i === 0 ? '#ffd166' : '#cfe3ff';
      this.tableTexts.push(
        arcadeText(this, 92, y, `${i + 1}.`, { size: 12, color: '#7fa6c9', depth: 5 }),
        arcadeText(this, 122, y, entry.name, { size: 12, color, depth: 5 }),
        arcadeText(this, 350, y, formatScore(entry.score), {
          size: 12,
          color,
          align: 'right',
          depth: 5,
        }),
        arcadeText(this, 440, y, `W${entry.wave}`, {
          size: 10,
          color: '#7fa6c9',
          align: 'right',
          depth: 5,
        }),
      );
    });
  }

  private buildActions(): void {
    new PixelButton(this, GAME_WIDTH / 2, 724, {
      width: 300,
      height: 48,
      label: t('playAgain'),
      fontSize: 17,
      border: COLORS.amber,
      textColor: '#ffd166',
      onClick: () => this.scene.start('Game', { difficulty: loadSave().difficulty }),
    });
    new PixelButton(this, GAME_WIDTH / 2, 784, {
      width: 300,
      height: 42,
      label: t('backToTitle'),
      fontSize: 14,
      onClick: () => this.scene.start('Title'),
    });
    new PixelButton(this, GAME_WIDTH / 2, 846, {
      width: 300,
      height: 34,
      label: `${t('developer')} ↗`,
      fontSize: 12,
      border: COLORS.cyan,
      onClick: () => void openExternal(DEVELOPER_URL),
    });
    arcadeText(this, GAME_WIDTH / 2, 916, t('copyright'), {
      size: 9,
      color: '#4d7596',
      align: 'center',
      stroke: 0,
    });
  }

  private bindKeys(): void {
    const keyboard = this.input.keyboard;
    keyboard?.on('keydown-LEFT', () => this.moveSelection(-1));
    keyboard?.on('keydown-RIGHT', () => this.moveSelection(1));
    keyboard?.on('keydown-UP', () => this.cycleLetter(1));
    keyboard?.on('keydown-DOWN', () => this.cycleLetter(-1));
    keyboard?.on('keydown-ENTER', () => {
      if (this.entryVisible && !this.saved) this.saveScore();
      else this.scene.start('Game', { difficulty: loadSave().difficulty });
    });
    keyboard?.on('keydown-ESC', () => this.scene.start('Title'));
  }

  private moveSelection(direction: number): void {
    if (this.saved) return;
    this.selected = Phaser.Math.Wrap(this.selected + direction, 0, 3);
    this.refreshSlots();
  }

  private cycleLetter(direction: number): void {
    if (this.saved) return;
    const current = ALPHABET.indexOf(this.initials[this.selected]);
    const next = Phaser.Math.Wrap(current + direction, 0, ALPHABET.length);
    this.initials[this.selected] = ALPHABET[next];
    audio.playSfx('ui');
    this.refreshSlots();
  }

  private refreshSlots(): void {
    this.slotTexts.forEach((slot, i) => {
      slot.setText(this.initials[i]);
      slot.setColor(i === this.selected ? '#ffd166' : '#e8f1ff');
    });
  }

  private saveScore(): void {
    if (this.saved || !this.entryVisible) return;
    this.saved = true;
    addHighScore({ name: this.initials.join(''), score: this.result.score, wave: this.result.wave });
    audio.playSfx('powerup');
    this.saveButton?.setLabel(t('saved'));
    this.saveButton?.disableInteractive();
    this.slotTexts.forEach((slot) => slot.setColor('#7fa6c9'));
    this.buildTable(500);
  }
}
