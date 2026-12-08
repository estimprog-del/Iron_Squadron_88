import Phaser from 'phaser';
import { audio } from '../audio/Chiptune';
import { COLORS, FONT_FAMILY, panelPath } from './gfx';

export interface PixelButtonOptions {
  width: number;
  height: number;
  label: string;
  onClick: () => void;
  fontSize?: number;
  fill?: number;
  border?: number;
  textColor?: string;
  selected?: boolean;
}

/** Chunky arcade button with cut corners, hover and selected states. */
export class PixelButton extends Phaser.GameObjects.Container {
  private readonly bg: Phaser.GameObjects.Graphics;
  private readonly text: Phaser.GameObjects.Text;
  private readonly buttonWidth: number;
  private readonly buttonHeight: number;
  private readonly onClick: () => void;
  private readonly baseFill: number;
  private readonly baseBorder: number;
  private readonly baseTextColor: string;
  private selected: boolean;
  private hovered = false;

  constructor(scene: Phaser.Scene, x: number, y: number, opts: PixelButtonOptions) {
    super(scene, x, y);
    this.buttonWidth = opts.width;
    this.buttonHeight = opts.height;
    this.onClick = opts.onClick;
    this.baseFill = opts.fill ?? COLORS.navy;
    this.baseBorder = opts.border ?? COLORS.steel;
    this.baseTextColor = opts.textColor ?? '#e8f1ff';
    this.selected = opts.selected ?? false;

    this.bg = scene.add.graphics();
    this.add(this.bg);
    this.text = scene.add
      .text(0, 0, opts.label, {
        fontFamily: FONT_FAMILY,
        fontSize: `${opts.fontSize ?? 16}px`,
        fontStyle: 'bold',
        color: this.baseTextColor,
        align: 'center',
      })
      .setOrigin(0.5);
    this.add(this.text);
    this.redraw();

    this.setSize(this.buttonWidth, this.buttonHeight);
    this.setInteractive(
      new Phaser.Geom.Rectangle(-this.buttonWidth / 2, -this.buttonHeight / 2, this.buttonWidth, this.buttonHeight),
      Phaser.Geom.Rectangle.Contains,
    );
    if (this.input) this.input.cursor = 'pointer';

    this.on('pointerover', () => {
      this.hovered = true;
      this.redraw();
    });
    this.on('pointerout', () => {
      this.hovered = false;
      this.redraw();
    });
    this.on('pointerdown', () => {
      audio.playSfx('ui');
      this.onClick();
    });

    scene.add.existing(this);
  }

  setLabel(label: string): void {
    this.text.setText(label);
  }

  setSelected(selected: boolean): void {
    if (this.selected === selected) return;
    this.selected = selected;
    this.redraw();
  }

  private redraw(): void {
    const w = this.buttonWidth;
    const h = this.buttonHeight;
    const active = this.selected || this.hovered;
    const fill = active ? 0x143252 : this.baseFill;
    const border = active ? COLORS.cyan : this.baseBorder;

    this.bg.clear();
    this.bg.fillStyle(fill, 0.96);
    panelPath(this.bg, -w / 2, -h / 2, w, h, 6);
    this.bg.fillPath();
    this.bg.lineStyle(active ? 2 : 1, border, 1);
    panelPath(this.bg, -w / 2, -h / 2, w, h, 6);
    this.bg.strokePath();

    if (this.selected) {
      this.bg.fillStyle(COLORS.amber, 1);
      this.bg.fillRect(-w / 2 + 8, h / 2 - 5, w - 16, 2);
    }

    this.text.setColor(active ? '#ffffff' : this.baseTextColor);
  }
}
