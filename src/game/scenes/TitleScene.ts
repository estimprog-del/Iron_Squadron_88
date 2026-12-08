import Phaser from 'phaser';
import { audio } from '../audio/Chiptune';
import { DEVELOPER_URL, DIFFICULTY_ORDER, GAME_WIDTH } from '../constants';
import { getLang, setLang, t } from '../i18n';
import { openExternal } from '../platform';
import { loadSave, persist } from '../save';
import type { Difficulty, Lang } from '../types';
import { OceanBackground } from '../ui/OceanBackground';
import { PixelButton } from '../ui/PixelButton';
import { COLORS, addPanel, arcadeText, formatScore } from '../ui/gfx';
import { getCachedVisits, hitVisit } from '../visits';

export class TitleScene extends Phaser.Scene {
  private ocean!: OceanBackground;
  private difficulty: Difficulty = loadSave().difficulty;
  private diffButtons: PixelButton[] = [];
  private soundButton!: PixelButton;
  private autoButton!: PixelButton;

  constructor() {
    super('Title');
  }

  create(): void {
    this.difficulty = loadSave().difficulty;
    this.ocean = new OceanBackground(this, { speed: 0.8, carrier: true });

    // Top utility strip.
    this.soundButton = new PixelButton(this, 70, 28, {
      width: 104,
      height: 28,
      label: `${t('sound')}: ${audio.isMuted ? t('off') : t('on')}`,
      fontSize: 11,
      onClick: () => this.toggleSound(),
    });
    this.langButton('ES', 430, 28, 'es');
    this.langButton('EN', 478, 28, 'en');
    arcadeText(this, GAME_WIDTH / 2, 20, 'ARCADE · 1988', {
      size: 10,
      color: '#7fa6c9',
      align: 'center',
    });

    this.add.image(GAME_WIDTH / 2, 208, 'logo');

    this.buildHighScores();

    arcadeText(this, GAME_WIDTH / 2, 536, t('difficulty').toUpperCase(), {
      size: 13,
      color: '#7fa6c9',
      align: 'center',
    });
    DIFFICULTY_ORDER.forEach((d, i) => {
      const btn = new PixelButton(this, 130 + i * 140, 580, {
        width: 128,
        height: 42,
        label: t(d).toUpperCase(),
        fontSize: 14,
        selected: d === this.difficulty,
        onClick: () => this.selectDifficulty(d),
      });
      this.diffButtons.push(btn);
    });

    const start = new PixelButton(this, GAME_WIDTH / 2, 654, {
      width: 320,
      height: 58,
      label: t('start'),
      fontSize: 22,
      fill: 0x14283d,
      border: COLORS.amber,
      textColor: '#ffd166',
      onClick: () => this.startGame(),
    });
    this.tweens.add({
      targets: start,
      scaleX: 1.025,
      scaleY: 1.025,
      duration: 900,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    });

    const coin = arcadeText(this, GAME_WIDTH / 2, 692, t('insertCoin'), {
      size: 12,
      color: '#ffb347',
      align: 'center',
    });
    this.tweens.add({ targets: coin, alpha: 0.15, duration: 700, yoyo: true, repeat: -1 });

    new PixelButton(this, 155, 752, {
      width: 216,
      height: 40,
      label: t('infoPrivacy'),
      fontSize: 13,
      onClick: () => this.scene.start('Info'),
    });
    new PixelButton(this, 385, 752, {
      width: 216,
      height: 40,
      label: `${t('developer')} ↗`,
      fontSize: 13,
      border: COLORS.cyan,
      onClick: () => void openExternal(DEVELOPER_URL),
    });

    this.autoButton = new PixelButton(this, 160, 808, {
      width: 216,
      height: 30,
      label: `${t('autoFire')}: ${loadSave().autoFire ? t('on') : t('off')}`,
      fontSize: 11,
      onClick: () => this.toggleAutoFire(),
    });
    new PixelButton(this, 382, 808, {
      width: 200,
      height: 30,
      label: `${t('sound')} / ${t('language')}`,
      fontSize: 11,
      onClick: () => this.toggleSound(),
    });

    this.buildVisitCounter();

    arcadeText(this, GAME_WIDTH / 2, 926, t('copyright'), {
      size: 9,
      color: '#4d7596',
      align: 'center',
      stroke: 0,
    });

    const keyboard = this.input.keyboard;
    keyboard?.on('keydown-ENTER', () => this.startGame());
    keyboard?.on('keydown-SPACE', () => this.startGame());
    keyboard?.on('keydown-M', () => this.toggleSound());

    this.cameras.main.fadeIn(300, 4, 10, 18);
  }

  update(_time: number, delta: number): void {
    this.ocean.update(delta);
  }

  private langButton(label: string, x: number, y: number, lang: Lang): void {
    new PixelButton(this, x, y, {
      width: 44,
      height: 28,
      label,
      fontSize: 11,
      selected: getLang() === lang,
      onClick: () => {
        if (getLang() === lang) return;
        setLang(lang);
        this.scene.restart();
      },
    });
  }

  private startGame(): void {
    audio.playSfx('wave');
    this.scene.start('Game', { difficulty: this.difficulty });
  }

  private selectDifficulty(d: Difficulty): void {
    this.difficulty = d;
    persist({ difficulty: d });
    this.diffButtons.forEach((b, i) => b.setSelected(DIFFICULTY_ORDER[i] === d));
  }

  private toggleSound(): void {
    const muted = audio.toggleMute();
    this.soundButton.setLabel(`${t('sound')}: ${muted ? t('off') : t('on')}`);
  }

  private toggleAutoFire(): void {
    const next = !loadSave().autoFire;
    persist({ autoFire: next });
    this.autoButton.setLabel(`${t('autoFire')}: ${next ? t('on') : t('off')}`);
  }

  /**
   * Anonymous visit counter (Abacus). Shows the last known total immediately
   * and refreshes it after the single per-session hit; stays hidden offline if
   * no cached value exists yet.
   */
  private buildVisitCounter(): void {
    const locale = getLang() === 'en' ? 'en-US' : 'es-ES';
    const label = (value: number): string => `${t('visits')} · ${value.toLocaleString(locale)}`;
    const cached = getCachedVisits();
    const text = arcadeText(this, GAME_WIDTH / 2, 870, cached === null ? '' : label(cached), {
      size: 10,
      color: '#4d7596',
      align: 'center',
      stroke: 0,
    });
    void hitVisit().then((value) => {
      if (value === null || !text.active) return;
      text.setText(label(value));
    });
  }

  private buildHighScores(): void {
    addPanel(this, 50, 330, 440, 178, 0x0a1a2c, COLORS.steel, 0.92);
    arcadeText(this, GAME_WIDTH / 2, 342, t('highScores'), {
      size: 12,
      color: '#ffb347',
      align: 'center',
    });

    const scores = loadSave().highScores.slice(0, 5);
    if (scores.length === 0) {
      arcadeText(this, GAME_WIDTH / 2, 405, t('noScores'), {
        size: 13,
        color: '#4d7596',
        align: 'center',
      });
      return;
    }

    scores.forEach((entry, i) => {
      const y = 372 + i * 25;
      const color = i === 0 ? '#ffd166' : '#cfe3ff';
      arcadeText(this, 72, y, `${i + 1}.`, { size: 14, color: '#7fa6c9' });
      arcadeText(this, 110, y, entry.name, { size: 14, color });
      arcadeText(this, 330, y, formatScore(entry.score), { size: 14, color, align: 'right' });
      arcadeText(this, 460, y, `${t('wave')} ${entry.wave}`, {
        size: 11,
        color: '#7fa6c9',
        align: 'right',
      });
    });
  }
}
