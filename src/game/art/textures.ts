import Phaser from 'phaser';
import { PixelCanvas, mirrorHalf, mulberry32 } from './PixelCanvas';
import { drawPixelText, drawPixelTextCentered } from './font';

type Palette = Record<string, string>;

function add(scene: Phaser.Scene, key: string, p: PixelCanvas, scale = 1): void {
  p.scaled(scale).addTo(scene, key);
}

function mirroredSprite(
  scene: Phaser.Scene,
  key: string,
  halfRows: string[],
  palette: Palette,
  scale = 1,
): void {
  const rows = mirrorHalf(halfRows);
  const p = new PixelCanvas(rows[0].length, rows.length);
  p.ascii(rows, palette);
  add(scene, key, p, scale);
}

/** Wobbly filled blob used for islands and clouds. */
function blob(
  p: PixelCanvas,
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  color: string,
  seed: number,
  wobble = 0.12,
): void {
  for (let y = Math.floor(cy - ry - 2); y <= Math.ceil(cy + ry + 2); y += 1) {
    for (let x = Math.floor(cx - rx - 2); x <= Math.ceil(cx + rx + 2); x += 1) {
      const nx = (x - cx) / Math.max(1, rx);
      const ny = (y - cy) / Math.max(1, ry);
      const d = Math.sqrt(nx * nx + ny * ny);
      const a = Math.atan2(ny, nx);
      const edge =
        1 +
        wobble * Math.sin(a * 5 + seed) +
        wobble * 0.6 * Math.sin(a * 9 - seed * 1.7) +
        wobble * 0.35 * Math.sin(a * 13 + seed * 0.4);
      if (d < edge) p.px(x, y, color);
    }
  }
}

/* ----------------------------------------------------------------------------
 * Aircraft
 * ------------------------------------------------------------------------- */

const PLAYER_HALF = [
  '...........d',
  '..........dd',
  '..........dg',
  '..........dg',
  '..........ds',
  '....dd....ds',
  '...dwwd...ds',
  '...dssd...ds',
  '...dssd...ds',
  '...dssd...ds',
  '..ddssddddss',
  '.dssssssssss',
  '.dsyssssssss',
  '.dssssssssss',
  '..ddsssddsss',
  '....dssd.dss',
  '....dssd..ds',
  '....dsrd..ds',
  '....dsrd..ds',
  '...ddssddddd',
  '...dsssdssss',
  '...ddddddddd',
  '............',
  '............',
];

const PLAYER_PALETTE: Palette = {
  d: '#0a1420',
  s: '#b9c9dc',
  w: '#eef6ff',
  g: '#7fe3ff',
  y: '#ffd166',
  r: '#e25555',
};

const ZERO_HALF = [
  '.......d',
  '......ds',
  '......ds',
  '..dd..ds',
  '.dssd.ds',
  '.dssd.ds',
  'dsssssds',
  'dsssssss',
  '.dssssss',
  '...dssss',
  '....dsss',
  '....dsss',
  '.....dgs',
  '.....dss',
  '......ds',
  '......dd',
];

const INTERCEPTOR_HALF = [
  '......d',
  '.....ds',
  '....dss',
  '...dsss',
  '...dsss',
  '..dssss',
  '.dsssss',
  'dssssss',
  'dssssss',
  '.dsssss',
  '..dssss',
  '...dsss',
  '....dgs',
  '.....dd',
];

const BOMBER_HALF = [
  '..........dd',
  '.........dss',
  '.....dd..dss',
  '....dssd.dss',
  '....dssd.dss',
  '....dssd.dss',
  '..dddssddsss',
  '.dssssssssss',
  'dsssssssssss',
  'dsssssssssss',
  '.dssssssssss',
  '..ddssssssss',
  '....dsssssss',
  '....dssssssg',
  '.....dssssss',
  '.....dssssss',
  '......dsssss',
  '......dsssss',
  '.......dssss',
  '.......dssss',
  '........dsss',
  '........dsss',
  '.........dss',
  '.........ddd',
];

const ACE_HALF = [
  '........d',
  '.......ds',
  '.....d.ds',
  '....ds.ds',
  '...dssdss',
  '..dssssss',
  '.dsssssss',
  'dssssssss',
  'dssssssss',
  '.dsssssss',
  '..dssssss',
  '...ddssss',
  '.....dsss',
  '.....dsss',
  '......dgs',
  '......dss',
  '.......ds',
  '.......dd',
];

const ESCORT = [
  '....dd....',
  '...dssd...',
  '.dddssddd.',
  'dssssssssd',
  '.dssssssd.',
  '..dssssd..',
  '...dssd...',
  '...dssd...',
  '..ddssdd..',
  '..dddddd..',
];

function generateAircraft(scene: Phaser.Scene): void {
  mirroredSprite(scene, 'player', PLAYER_HALF, PLAYER_PALETTE, 2);
  mirroredSprite(
    scene,
    'enemy_zero',
    ZERO_HALF,
    { d: '#2a0808', s: '#e8453c', w: '#ffd166', g: '#ffe9a8' },
    2,
  );
  mirroredSprite(
    scene,
    'enemy_red',
    ZERO_HALF,
    { d: '#2a0808', s: '#ff5a3c', w: '#ffe066', g: '#fff2b3' },
    2,
  );
  mirroredSprite(
    scene,
    'enemy_interceptor',
    INTERCEPTOR_HALF,
    { d: '#241a03', s: '#ffd23f', w: '#fff3c4', g: '#aef6ff' },
    2,
  );
  mirroredSprite(
    scene,
    'enemy_bomber',
    BOMBER_HALF,
    { d: '#0e1a0b', s: '#7fae5a', w: '#d7e8b8', g: '#ffb3b3' },
    2,
  );
  mirroredSprite(
    scene,
    'enemy_ace',
    ACE_HALF,
    { d: '#140a20', s: '#b47ae8', w: '#e9d5ff', g: '#9ff6ff' },
    2,
  );

  const escort = new PixelCanvas(10, 10);
  escort.ascii(ESCORT, PLAYER_PALETTE);
  add(scene, 'escort', escort, 2);

  const life = new PixelCanvas(24, 24);
  life.ascii(mirrorHalf(PLAYER_HALF), {
    d: '#3a2400',
    s: '#ffd166',
    w: '#fff3c4',
    g: '#7fe3ff',
    y: '#ff5a4e',
    r: '#c0392b',
  });
  add(scene, 'life_icon', life);
}

/* ----------------------------------------------------------------------------
 * Scenery
 * ------------------------------------------------------------------------- */

function generateSea(scene: Phaser.Scene): void {
  const sea = new PixelCanvas(64, 64);
  sea.fill('#062c4a');
  const rnd = mulberry32(88);
  for (let i = 0; i < 260; i += 1) {
    sea.px(Math.floor(rnd() * 64), Math.floor(rnd() * 64), rnd() < 0.5 ? '#073452' : '#05243d');
  }
  for (let i = 0; i < 24; i += 1) {
    const x = Math.floor(rnd() * 64);
    const y = Math.floor(rnd() * 64);
    sea.rect(x, y, 2 + Math.floor(rnd() * 3), 1, 'rgba(70,150,190,0.25)');
  }
  add(scene, 'sea', sea);

  const waves = new PixelCanvas(128, 64);
  const wr = mulberry32(1942);
  for (let i = 0; i < 22; i += 1) {
    const x = Math.floor(wr() * 128);
    const y = Math.floor(wr() * 64);
    const len = 6 + Math.floor(wr() * 20);
    const color = wr() < 0.5 ? 'rgba(120,215,255,0.20)' : 'rgba(160,235,255,0.14)';
    for (let k = 0; k < len; k += 1) waves.px((x + k) % 128, y, color);
    waves.px((x + Math.floor(len * 0.4)) % 128, y - 1, 'rgba(210,245,255,0.22)');
  }
  add(scene, 'waves', waves);

  const sprawl = new PixelCanvas(16, 6);
  sprawl.rect(0, 2, 4, 1, 'rgba(190,240,255,0.5)');
  sprawl.rect(6, 1, 6, 1, 'rgba(190,240,255,0.35)');
  sprawl.rect(14, 3, 2, 1, 'rgba(190,240,255,0.4)');
  add(scene, 'wake', sprawl);
}

function drawIsland(scene: Phaser.Scene, key: string, w: number, h: number, seed: number): void {
  const p = new PixelCanvas(w, h);
  const cx = w / 2;
  const cy = h / 2;
  blob(p, cx, cy + 2, w * 0.47, h * 0.36, 'rgba(140,230,255,0.38)', seed, 0.14);
  blob(p, cx, cy, w * 0.42, h * 0.3, '#d8c07c', seed + 1, 0.15);
  blob(p, cx - 2, cy - 2, w * 0.3, h * 0.2, '#efdca0', seed + 2, 0.2);
  blob(p, cx, cy - 1, w * 0.31, h * 0.21, '#2e6b3a', seed + 3, 0.2);
  blob(p, cx - 4, cy - 3, w * 0.16, h * 0.11, '#4d8a4a', seed + 4, 0.25);
  blob(p, cx + 5, cy + 2, w * 0.1, h * 0.07, '#1e4a2a', seed + 5, 0.3);

  const rnd = mulberry32(seed);
  for (let i = 0; i < 6; i += 1) {
    const px = Math.floor(cx + (rnd() - 0.5) * w * 0.36);
    const py = Math.floor(cy + (rnd() - 0.5) * h * 0.24);
    p.vline(px, py, 3 + Math.floor(rnd() * 2), '#5a3a22');
    p.disc(px, py - 1, 2, '#1e4a2a');
    p.px(px - 1, py - 2, '#3f7a3f');
  }
  add(scene, key, p, 2);
}

function generateScenery(scene: Phaser.Scene): void {
  drawIsland(scene, 'island_a', 80, 50, 1);
  drawIsland(scene, 'island_b', 60, 38, 7);
  drawIsland(scene, 'island_c', 100, 34, 13);

  const cloud = (w: number, h: number, seed: number): PixelCanvas => {
    const p = new PixelCanvas(w, h);
    blob(p, w * 0.5, h * 0.55, w * 0.38, h * 0.3, 'rgba(205,235,255,0.16)', seed, 0.18);
    blob(p, w * 0.42, h * 0.48, w * 0.28, h * 0.24, 'rgba(225,245,255,0.22)', seed + 1, 0.2);
    blob(p, w * 0.62, h * 0.58, w * 0.22, h * 0.18, 'rgba(190,225,250,0.18)', seed + 2, 0.22);
    blob(p, w * 0.5, h * 0.42, w * 0.18, h * 0.16, 'rgba(245,252,255,0.28)', seed + 3, 0.25);
    return p;
  };
  add(scene, 'cloud_a', cloud(90, 34, 21), 2);
  add(scene, 'cloud_b', cloud(60, 24, 33), 2);

  // Aircraft carrier seen from above.
  const c = new PixelCanvas(80, 120);
  c.poly(
    [[40, 2], [58, 10], [70, 30], [70, 104], [58, 116], [22, 116], [10, 104], [10, 30], [22, 10]],
    '#0a1420',
  );
  c.poly(
    [[40, 5], [55, 12], [66, 31], [66, 101], [55, 112], [25, 112], [14, 101], [14, 31], [25, 12]],
    '#3d4d5b',
  );
  c.poly(
    [[40, 8], [52, 14], [62, 32], [62, 99], [52, 107], [28, 107], [18, 99], [18, 32], [28, 14]],
    '#586b79',
  );
  c.rect(38, 20, 4, 78, '#2f3d48');
  for (let y = 22; y < 96; y += 8) c.rect(39, y, 2, 4, '#d8d8c0');
  c.rect(30, 14, 6, 3, '#d8d8c0');
  c.rect(44, 14, 6, 3, '#d8d8c0');
  c.rect(58, 30, 10, 38, '#26323c');
  c.rect(59, 32, 8, 10, '#4d6474');
  c.vline(63, 22, 10, '#9fb3c2');
  c.px(63, 21, '#ff5a4e');
  for (let i = 0; i < 3; i += 1) {
    c.rect(24 + i * 5, 55 + i * 8, 4, 6, '#ffd166');
    c.rect(25 + i * 5, 56 + i * 8, 2, 4, '#7fa6c9');
  }
  c.rect(30, 80, 16, 10, '#465966');
  c.rect(34, 86, 8, 2, '#d8d8c0');
  drawPixelText(c, '88', 33, 64, 2, '#d8d8c0');
  add(scene, 'carrier', c, 2);

  const prop = new PixelCanvas(12, 12);
  prop.disc(6, 6, 5, 'rgba(220,240,255,0.10)');
  prop.ring(6, 6, 5, 1, 'rgba(220,240,255,0.35)');
  prop.line(6, 6, 10, 8, 'rgba(230,245,255,0.65)');
  prop.line(6, 6, 2, 4, 'rgba(230,245,255,0.65)');
  prop.line(6, 6, 9, 3, 'rgba(230,245,255,0.4)');
  add(scene, 'prop', prop);
}

/* ----------------------------------------------------------------------------
 * Boss
 * ------------------------------------------------------------------------- */

function generateBoss(scene: Phaser.Scene): void {
  const p = new PixelCanvas(90, 60);
  // Tail fins.
  p.poly([[30, 0], [38, 0], [39, 14], [32, 18]], '#3d4d5b');
  p.poly([[60, 0], [52, 0], [51, 14], [58, 18]], '#3d4d5b');
  p.poly([[31, 0], [35, 0], [36, 12], [32, 14]], '#71889a');
  p.poly([[59, 0], [55, 0], [54, 12], [58, 14]], '#71889a');

  // Wings.
  p.poly(
    [[45, 8], [8, 14], [2, 28], [10, 40], [36, 48], [45, 50], [54, 48], [80, 40], [88, 28], [82, 14]],
    '#0a1420',
  );
  p.poly(
    [[45, 11], [12, 17], [7, 28], [14, 37], [37, 44], [45, 46], [53, 44], [76, 37], [83, 28], [78, 17]],
    '#5b6b7a',
  );
  p.poly([[45, 14], [18, 19], [14, 27], [20, 34], [38, 40], [45, 42]], '#6d7f8f');
  p.poly([[45, 14], [72, 19], [76, 27], [70, 34], [52, 40], [45, 42]], '#4d5d6b');

  // Fuselage.
  p.poly([[45, 2], [53, 8], [55, 44], [45, 58], [35, 44], [37, 8]], '#0a1420');
  p.poly([[45, 4], [51, 9], [53, 43], [45, 55], [37, 43], [39, 9]], '#8496a6');
  p.poly([[45, 4], [48, 7], [49, 45], [45, 55], [42, 45], [42, 7]], '#b3c3d1');

  // Engines with spinning props.
  const engines: Array<[number, number]> = [
    [20, 30],
    [33, 25],
    [57, 25],
    [70, 30],
  ];
  engines.forEach(([x, y], i) => {
    p.disc(x, y, 5, '#0a1420');
    p.disc(x, y, 4, '#3d4d5b');
    p.disc(x, y, 2, '#9fb3c2');
    p.line(x - 4, y, x + 4, y, i % 2 ? '#d7e8f2' : '#7fa6c9');
  });

  // Red markings.
  p.rect(14, 26, 4, 10, '#c0392b');
  p.rect(72, 26, 4, 10, '#c0392b');
  p.disc(23, 29, 5, '#c0392b');
  p.disc(23, 29, 3, '#ff6b5e');
  p.disc(67, 29, 5, '#c0392b');
  p.disc(67, 29, 3, '#ff6b5e');

  // Cockpit.
  p.ellipse(45, 48, 4, 6, '#0a1420');
  p.ellipse(45, 48, 3, 5, '#7fe3ff');
  p.px(44, 46, '#e8ffff');

  // Turret sockets.
  const sockets: Array<[number, number]> = [
    [28, 34],
    [62, 34],
    [45, 44],
  ];
  for (const [x, y] of sockets) {
    p.disc(x, y, 6, '#0a1420');
    p.disc(x, y, 5, '#2a3642');
    p.disc(x, y, 3, '#465966');
  }

  for (let x = 16; x < 80; x += 8) p.px(x, 22, '#3d4d5b');
  for (let x = 18; x < 78; x += 10) p.px(x, 38, '#34424f');
  add(scene, 'boss_body', p, 2);

  const turret = new PixelCanvas(14, 14);
  turret.disc(7, 7, 6, '#0a1420');
  turret.disc(7, 7, 5, '#5b6b7a');
  turret.ring(7, 7, 5, 1, '#9fb3c2');
  turret.rect(3, 8, 2, 5, '#2a3642');
  turret.rect(9, 8, 2, 5, '#2a3642');
  turret.disc(7, 7, 2, '#ff4d5e');
  turret.px(7, 6, '#ffd0d6');
  add(scene, 'boss_turret', turret, 2);
}

/* ----------------------------------------------------------------------------
 * FX & pickups
 * ------------------------------------------------------------------------- */

function generateExplosion(
  scene: Phaser.Scene,
  prefix: string,
  size: number,
  frames: number,
): void {
  for (let f = 0; f < frames; f += 1) {
    const p = new PixelCanvas(size, size);
    const rnd = mulberry32(size * 97 + f * 13);
    const t = f / (frames - 1);
    const cx = size / 2;
    const cy = size / 2;
    const maxR = size * 0.44;
    const r = maxR * Math.min(1, 0.18 + t * 1.05);
    const alpha = 1 - Math.pow(t, 2.2);

    for (let y = 0; y < size; y += 1) {
      for (let x = 0; x < size; x += 1) {
        const dx = x - cx + 0.5;
        const dy = y - cy + 0.5;
        const dist = Math.hypot(dx, dy);
        const ang = Math.atan2(dy, dx);
        const edge =
          r *
          (0.72 +
            0.22 * Math.sin(ang * 5 + f) +
            0.12 * Math.sin(ang * 11 - f * 0.7) +
            0.08 * Math.sin(ang * 17 + 2));
        if (dist > edge || edge <= 0) continue;
        const heat = 1 - dist / (edge + 1);
        let color: string;
        if (t < 0.22) {
          color = heat > 0.65 ? '#fffbe0' : heat > 0.35 ? '#ffe066' : '#ff9f3a';
        } else if (t < 0.55) {
          color = heat > 0.6 ? '#ffd23f' : heat > 0.3 ? '#ff7a2b' : '#d63b2f';
        } else {
          color = heat > 0.55 ? '#ff8a3d' : heat > 0.25 ? '#a8392b' : '#4a3434';
        }
        if (rnd() < 0.92 - t * 0.3) p.px(x, y, color);
      }
    }

    for (let i = 0; i < 10; i += 1) {
      const a = rnd() * Math.PI * 2;
      const d = r * (0.8 + rnd() * 0.45);
      p.px(cx + Math.cos(a) * d, cy + Math.sin(a) * d, t < 0.5 ? '#ffe066' : '#ff7a2b');
    }

    if (t > 0.45) {
      for (let i = 0; i < 26; i += 1) {
        const a = rnd() * Math.PI * 2;
        const d = r * (0.9 + rnd() * 0.6);
        p.px(cx + Math.cos(a) * d, cy + Math.sin(a) * d, `rgba(58,48,48,${(0.55 * alpha).toFixed(2)})`);
      }
    }
    add(scene, `${prefix}_${f}`, p);
  }
}

function generateFx(scene: Phaser.Scene): void {
  generateExplosion(scene, 'exp_small', 32, 6);
  generateExplosion(scene, 'exp_big', 72, 10);

  const spark = new PixelCanvas(4, 4);
  spark.rect(1, 0, 2, 4, '#ffe066');
  spark.rect(0, 1, 4, 2, '#fff7d6');

  const smoke = new PixelCanvas(8, 8);
  smoke.disc(4, 4, 3, 'rgba(70,60,60,0.5)');
  smoke.disc(3, 3, 2, 'rgba(110,100,100,0.4)');
  smoke.disc(5, 4, 1, 'rgba(40,34,34,0.5)');

  const muzzle = new PixelCanvas(8, 8);
  muzzle.disc(4, 4, 3, 'rgba(255,220,120,0.55)');
  muzzle.disc(4, 4, 2, '#ffd166');
  muzzle.px(4, 4, '#ffffff');

  const pBullet = new PixelCanvas(4, 14);
  pBullet.rect(1, 0, 2, 11, '#38e8ff');
  pBullet.rect(1, 0, 1, 8, '#c8fbff');
  pBullet.rect(0, 10, 4, 3, '#1a7fa8');
  pBullet.rect(1, 13, 2, 1, '#ffffff');

  const eBullet = new PixelCanvas(8, 8);
  eBullet.disc(4, 4, 3.4, '#7a1f1f');
  eBullet.disc(4, 4, 2.6, '#ff7a2b');
  eBullet.disc(4, 4, 1.4, '#ffe066');
  eBullet.px(4, 4, '#fff7d6');

  const eBulletBig = new PixelCanvas(12, 12);
  eBulletBig.disc(6, 6, 5.4, '#4a0f1a');
  eBulletBig.disc(6, 6, 4.4, '#b3122f');
  eBulletBig.disc(6, 6, 3, '#ff5a4e');
  eBulletBig.disc(6, 6, 1.7, '#ffe066');
  eBulletBig.px(6, 6, '#ffffff');

  const bossBullet = new PixelCanvas(10, 10);
  bossBullet.disc(5, 5, 4.4, '#2a0a3a');
  bossBullet.disc(5, 5, 3.4, '#9b3df0');
  bossBullet.disc(5, 5, 2, '#ff8ad9');
  bossBullet.px(5, 5, '#ffffff');

  const pixel = new PixelCanvas(1, 1);
  pixel.px(0, 0, '#ffffff');

  const glow = new PixelCanvas(48, 48);
  glow.ring(24, 24, 22, 2, 'rgba(120,230,255,0.55)');
  glow.ring(24, 24, 18, 1, 'rgba(120,230,255,0.3)');

  add(scene, 'spark', spark);
  add(scene, 'smoke', smoke);
  add(scene, 'muzzle', muzzle);
  add(scene, 'bullet_player', pBullet);
  add(scene, 'bullet_enemy', eBullet);
  add(scene, 'bullet_enemy_big', eBulletBig);
  add(scene, 'bullet_boss', bossBullet);
  add(scene, 'pixel', pixel);
  add(scene, 'shield_ring', glow);
}

/* ----------------------------------------------------------------------------
 * UI / pickups / logo
 * ------------------------------------------------------------------------- */

function generatePowerups(scene: Phaser.Scene): void {
  const make = (key: string, letter: string, main: string, dark: string, light: string): void => {
    const p = new PixelCanvas(24, 24);
    p.rect(5, 2, 14, 20, main);
    p.rect(2, 5, 20, 14, main);
    p.rect(4, 4, 16, 16, '#050b14');
    p.rect(5, 5, 14, 14, dark);
    p.hline(6, 5, 12, light);
    p.vline(5, 6, 12, light);
    p.hline(6, 18, 12, '#050b14');
    p.vline(18, 6, 12, '#050b14');
    drawPixelTextCentered(p, letter, 12, 5, 2, '#ffffff', { shadow: '#000000' });
    p.px(6, 6, '#ffffff');
    p.px(17, 17, light);
    add(scene, key, p);
  };
  make('power_pow', 'P', '#3ddc84', '#0d3b24', '#9dffc8');
  make('power_double', 'D', '#38e8ff', '#0a3340', '#c8fbff');
  make('power_fan', 'F', '#ffb347', '#402604', '#ffe0a3');
  make('power_escort', 'E', '#ff7ad9', '#3a0f2e', '#ffc8ef');
  make('power_bomb', 'B', '#ff4d5e', '#3d0912', '#ffb3ba');
}

function generateLogo(scene: Phaser.Scene): void {
  const p = new PixelCanvas(480, 210);
  const rnd = mulberry32(88);
  for (let i = 0; i < 90; i += 1) {
    p.px(rnd() * 480, rnd() * 210, rnd() < 0.6 ? '#163a5c' : '#7fa6c9');
  }

  p.poly([[240, 110], [150, 96], [110, 104], [150, 124], [210, 126]], '#12283f');
  p.poly([[240, 110], [330, 96], [370, 104], [330, 124], [270, 126]], '#12283f');
  p.poly([[240, 112], [160, 102], [124, 108], [158, 116], [210, 118]], '#1d4667');
  p.poly([[240, 112], [320, 102], [356, 108], [322, 116], [270, 118]], '#1d4667');
  p.line(110, 104, 240, 110, '#38e8ff');
  p.line(370, 104, 240, 110, '#38e8ff');

  drawPixelTextCentered(p, 'IRON', 240, 16, 3, '#dbe9ff', { outline: '#050b14', shadow: '#000000' });
  drawPixelTextCentered(p, 'SQUADRON', 240, 46, 5, '#ffb347', {
    outline: '#050b14',
    shadow: '#000000',
  });
  drawPixelTextCentered(p, '88', 240, 92, 10, '#ff3b4e', { outline: '#050b14', shadow: '#3a0008' });
  drawPixelTextCentered(p, 'PACIFIC AIR COMBAT', 240, 178, 1, '#7fa6c9');
  drawPixelTextCentered(p, 'EST. 1988', 240, 192, 1, '#4d7596');
  add(scene, 'logo', p);
}

/* ----------------------------------------------------------------------------
 * Entry points
 * ------------------------------------------------------------------------- */

export function generateTextures(scene: Phaser.Scene): void {
  generateAircraft(scene);
  generateSea(scene);
  generateScenery(scene);
  generateBoss(scene);
  generateFx(scene);
  generatePowerups(scene);
  generateLogo(scene);
}

export function createAnimations(scene: Phaser.Scene): void {
  if (!scene.anims.exists('explode-small')) {
    scene.anims.create({
      key: 'explode-small',
      frames: Array.from({ length: 6 }, (_, i) => ({ key: `exp_small_${i}` })),
      frameRate: 18,
      hideOnComplete: true,
    });
  }
  if (!scene.anims.exists('explode-big')) {
    scene.anims.create({
      key: 'explode-big',
      frames: Array.from({ length: 10 }, (_, i) => ({ key: `exp_big_${i}` })),
      frameRate: 14,
      hideOnComplete: true,
    });
  }
}
