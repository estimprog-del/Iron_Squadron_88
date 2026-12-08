import Phaser from 'phaser';

export const FONT_FAMILY = '"Courier New", ui-monospace, monospace';

export const COLORS = {
  ink: 0x050b14,
  navy: 0x081426,
  panel: 0x0d1e33,
  steel: 0x2b4b6b,
  cyan: 0x38e8ff,
  amber: 0xffb347,
  red: 0xff3b4e,
  green: 0x3ddc84,
  paper: 0xe8f1ff,
  muted: 0x7fa6c9,
} as const;

/** Traces an arcade panel: rectangle with 45° cut corners. */
export function panelPath(
  g: Phaser.GameObjects.Graphics,
  x: number,
  y: number,
  w: number,
  h: number,
  notch = 8,
): void {
  g.beginPath();
  g.moveTo(x + notch, y);
  g.lineTo(x + w - notch, y);
  g.lineTo(x + w, y + notch);
  g.lineTo(x + w, y + h - notch);
  g.lineTo(x + w - notch, y + h);
  g.lineTo(x + notch, y + h);
  g.lineTo(x, y + h - notch);
  g.lineTo(x, y + notch);
  g.closePath();
}

export function drawPanel(
  g: Phaser.GameObjects.Graphics,
  x: number,
  y: number,
  w: number,
  h: number,
  fill: number = COLORS.panel,
  border: number = COLORS.steel,
  alpha = 1,
  notch = 8,
): void {
  g.fillStyle(fill, alpha);
  panelPath(g, x, y, w, h, notch);
  g.fillPath();
  g.lineStyle(2, border, 1);
  panelPath(g, x, y, w, h, notch);
  g.strokePath();
  g.lineStyle(1, 0x7fa6c9, 0.25);
  panelPath(g, x + 3, y + 3, w - 6, h - 6, Math.max(2, notch - 3));
  g.strokePath();
}

export function addPanel(
  scene: Phaser.Scene,
  x: number,
  y: number,
  w: number,
  h: number,
  fill: number = COLORS.panel,
  border: number = COLORS.steel,
  alpha = 1,
  depth = 0,
): Phaser.GameObjects.Graphics {
  const g = scene.add.graphics().setDepth(depth);
  drawPanel(g, x, y, w, h, fill, border, alpha);
  return g;
}

interface TextOptions {
  size?: number;
  color?: string;
  align?: 'left' | 'center' | 'right';
  stroke?: number;
  shadow?: boolean;
  depth?: number;
}

export function arcadeText(
  scene: Phaser.Scene,
  x: number,
  y: number,
  text: string,
  opts: TextOptions = {},
): Phaser.GameObjects.Text {
  const style: Phaser.Types.GameObjects.Text.TextStyle = {
    fontFamily: FONT_FAMILY,
    fontSize: `${opts.size ?? 18}px`,
    fontStyle: 'bold',
    color: opts.color ?? '#e8f1ff',
    align: opts.align ?? 'left',
  };
  if (opts.stroke !== 0) {
    style.stroke = '#050b14';
    style.strokeThickness = opts.stroke ?? 4;
  }
  const textObject = scene.add.text(x, y, text, style);
  if (opts.align === 'center') textObject.setOrigin(0.5, 0);
  else if (opts.align === 'right') textObject.setOrigin(1, 0);
  if (opts.shadow) textObject.setShadow(2, 2, '#000000', 0, true, true);
  if (opts.depth !== undefined) textObject.setDepth(opts.depth);
  return textObject;
}

export function formatScore(score: number): string {
  return Math.max(0, Math.floor(score)).toString().padStart(7, '0');
}
