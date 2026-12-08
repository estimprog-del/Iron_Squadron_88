#!/usr/bin/env node
/**
 * Generates every icon for Iron Squadron 88 from code:
 *  - Web/PWA: favicon.ico, favicon-32.png, apple-touch-icon.png, icon-192, icon-512, maskable
 *  - Android: legacy + round launcher icons, adaptive foreground/background/monochrome
 *    for every mipmap density, plus the adaptive-icon XML.
 *  - Store: a 512x512 Play Store icon.
 *
 * No dependencies: a tiny RGBA rasterizer, a PNG encoder (zlib) and an ICO writer.
 */
import { deflateSync } from 'node:zlib';
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';

/* -------------------------------------------------------------------------- */
/* PNG / ICO encoding                                                         */
/* -------------------------------------------------------------------------- */

const CRC_TABLE = new Uint32Array(256);
for (let n = 0; n < 256; n += 1) {
  let c = n;
  for (let k = 0; k < 8; k += 1) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  CRC_TABLE[n] = c >>> 0;
}

function crc32(buffer) {
  let c = 0xffffffff;
  for (const byte of buffer) c = CRC_TABLE[(c ^ byte) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function pngChunk(type, data) {
  const length = Buffer.alloc(4);
  length.writeUInt32BE(data.length, 0);
  const typeBuffer = Buffer.from(type, 'ascii');
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(Buffer.concat([typeBuffer, data])), 0);
  return Buffer.concat([length, typeBuffer, data, crc]);
}

function encodePNG(width, height, rgba) {
  const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  const stride = width * 4;
  const raw = Buffer.alloc((stride + 1) * height);
  for (let y = 0; y < height; y += 1) {
    raw[y * (stride + 1)] = 0; // filter: none
    rgba.copy(raw, y * (stride + 1) + 1, y * stride, (y + 1) * stride);
  }
  return Buffer.concat([
    signature,
    pngChunk('IHDR', ihdr),
    pngChunk('IDAT', deflateSync(raw, { level: 9 })),
    pngChunk('IEND', Buffer.alloc(0)),
  ]);
}

function encodeICO(images) {
  const header = Buffer.alloc(6);
  header.writeUInt16LE(0, 0);
  header.writeUInt16LE(1, 2);
  header.writeUInt16LE(images.length, 4);
  let offset = 6 + 16 * images.length;
  const entries = [];
  for (const image of images) {
    const entry = Buffer.alloc(16);
    entry[0] = image.size >= 256 ? 0 : image.size;
    entry[1] = image.size >= 256 ? 0 : image.size;
    entry.writeUInt16LE(1, 4);
    entry.writeUInt16LE(32, 6);
    entry.writeUInt32LE(image.png.length, 8);
    entry.writeUInt32LE(offset, 12);
    entries.push(entry);
    offset += image.png.length;
  }
  return Buffer.concat([header, ...entries, ...images.map((image) => image.png)]);
}

/* -------------------------------------------------------------------------- */
/* Tiny rasterizer                                                            */
/* -------------------------------------------------------------------------- */

const rgb = (r, g, b, a = 255) => [r, g, b, a];

function mix(a, b, k) {
  return [
    Math.round(a[0] + (b[0] - a[0]) * k),
    Math.round(a[1] + (b[1] - a[1]) * k),
    Math.round(a[2] + (b[2] - a[2]) * k),
    Math.round((a[3] ?? 255) + ((b[3] ?? 255) - (a[3] ?? 255)) * k),
  ];
}

class Raster {
  constructor(size) {
    this.size = size;
    this.data = Buffer.alloc(size * size * 4);
  }

  blend(x, y, color) {
    x = Math.round(x);
    y = Math.round(y);
    if (x < 0 || y < 0 || x >= this.size || y >= this.size) return;
    const i = (y * this.size + x) * 4;
    const sa = (color[3] ?? 255) / 255;
    if (sa <= 0) return;
    const da = this.data[i + 3] / 255;
    const oa = sa + da * (1 - sa);
    if (oa <= 0) return;
    this.data[i] = Math.round((color[0] * sa + this.data[i] * da * (1 - sa)) / oa);
    this.data[i + 1] = Math.round((color[1] * sa + this.data[i + 1] * da * (1 - sa)) / oa);
    this.data[i + 2] = Math.round((color[2] * sa + this.data[i + 2] * da * (1 - sa)) / oa);
    this.data[i + 3] = Math.round(oa * 255);
  }

  px(x, y, color) {
    this.blend(x, y, color);
  }

  hline(x, y, w, color) {
    for (let i = 0; i < w; i += 1) this.blend(x + i, y, color);
  }

  rect(x, y, w, h, color) {
    for (let yy = 0; yy < h; yy += 1) {
      for (let xx = 0; xx < w; xx += 1) this.blend(x + xx, y + yy, color);
    }
  }

  circle(cx, cy, radius, color) {
    for (let y = Math.floor(cy - radius); y <= Math.ceil(cy + radius); y += 1) {
      for (let x = Math.floor(cx - radius); x <= Math.ceil(cx + radius); x += 1) {
        const dx = x - cx;
        const dy = y - cy;
        if (dx * dx + dy * dy <= radius * radius) this.blend(x, y, color);
      }
    }
  }

  ellipse(cx, cy, rx, ry, color) {
    for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y += 1) {
      for (let x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x += 1) {
        const nx = (x - cx) / rx;
        const ny = (y - cy) / ry;
        if (nx * nx + ny * ny <= 1) this.blend(x, y, color);
      }
    }
  }

  line(x0, y0, x1, y1, color, width = 1) {
    let x = Math.round(x0);
    let y = Math.round(y0);
    const tx = Math.round(x1);
    const ty = Math.round(y1);
    const dx = Math.abs(tx - x);
    const dy = -Math.abs(ty - y);
    const sx = x < tx ? 1 : -1;
    const sy = y < ty ? 1 : -1;
    let err = dx + dy;
    for (;;) {
      if (width <= 1) this.blend(x, y, color);
      else this.circle(x, y, width / 2, color);
      if (x === tx && y === ty) break;
      const e2 = 2 * err;
      if (e2 >= dy) {
        err += dy;
        x += sx;
      }
      if (e2 <= dx) {
        err += dx;
        y += sy;
      }
    }
  }

  poly(points, color) {
    let minY = Infinity;
    let maxY = -Infinity;
    for (const [, y] of points) {
      minY = Math.min(minY, y);
      maxY = Math.max(maxY, y);
    }
    for (let y = Math.floor(minY); y <= Math.ceil(maxY); y += 1) {
      const crossings = [];
      for (let i = 0; i < points.length; i += 1) {
        const [x1, y1] = points[i];
        const [x2, y2] = points[(i + 1) % points.length];
        if ((y1 <= y && y2 > y) || (y2 <= y && y1 > y)) {
          crossings.push(x1 + ((y - y1) / (y2 - y1)) * (x2 - x1));
        }
      }
      crossings.sort((a, b) => a - b);
      for (let i = 0; i + 1 < crossings.length; i += 2) {
        for (let x = Math.ceil(crossings[i]); x <= Math.floor(crossings[i + 1]); x += 1) {
          this.blend(x, y, color);
        }
      }
    }
  }

  maskCircle(radiusFactor = 0.5) {
    const c = this.size / 2;
    const r = this.size * radiusFactor;
    for (let y = 0; y < this.size; y += 1) {
      for (let x = 0; x < this.size; x += 1) {
        const dx = x - c;
        const dy = y - c;
        if (dx * dx + dy * dy > r * r) this.data[(y * this.size + x) * 4 + 3] = 0;
      }
    }
  }

  vignette(strength = 0.35) {
    const c = this.size / 2;
    for (let y = 0; y < this.size; y += 1) {
      for (let x = 0; x < this.size; x += 1) {
        const dx = (x - c) / c;
        const dy = (y - c) / c;
        const d = Math.min(1, Math.sqrt(dx * dx + dy * dy));
        const alpha = Math.round(255 * strength * d * d);
        if (alpha > 0) this.blend(x, y, rgb(0, 0, 0, alpha));
      }
    }
  }

  toPNG() {
    return encodePNG(this.size, this.size, this.data);
  }
}

/* -------------------------------------------------------------------------- */
/* Artwork                                                                    */
/* -------------------------------------------------------------------------- */

const SKY_TOP = rgb(5, 12, 26);
const SKY_HORIZON = rgb(18, 56, 94);
const SEA_TOP = rgb(10, 74, 114);
const SEA_BOTTOM = rgb(4, 32, 52);
const SUN = rgb(240, 160, 96);
const SUN_LIGHT = rgb(255, 198, 122);
const OUTLINE = rgb(7, 14, 24);
const SILVER = rgb(196, 214, 230);
const SILVER_LIGHT = rgb(240, 247, 255);
const SILVER_DARK = rgb(122, 150, 174);
const NAVY = rgb(52, 84, 112);
const RED = rgb(226, 74, 74);
const GLASS = rgb(127, 227, 255);

function drawSkyAndSea(r) {
  const s = r.size;
  const horizon = Math.round(s * 0.62);
  for (let y = 0; y < s; y += 1) {
    const color =
      y < horizon
        ? mix(SKY_TOP, SKY_HORIZON, y / horizon)
        : mix(SEA_TOP, SEA_BOTTOM, (y - horizon) / (s - horizon));
    r.hline(0, y, s, color);
  }

  // Retro striped sun.
  const sunX = s * 0.68;
  const sunY = s * 0.33;
  const sunR = s * 0.13;
  for (let dy = -sunR; dy <= sunR; dy += 1) {
    const half = Math.sqrt(Math.max(0, sunR * sunR - dy * dy));
    if (Math.floor((sunY + dy) / (s * 0.018)) % 3 === 0) continue;
    r.hline(sunX - half, sunY + dy, half * 2, dy < 0 ? SUN_LIGHT : SUN);
  }

  // Distant islands.
  const island = (cx, baseY, rx, ry, color) => {
    for (let x = -rx; x <= rx; x += 1) {
      const k = 1 - Math.abs(x) / rx;
      const h = ry * Math.sqrt(Math.max(0, k)) * (0.72 + 0.28 * Math.sin(x * 0.17 + cx));
      for (let y = 0; y < h; y += 1) r.px(cx + x, baseY - y, color);
    }
  };
  island(s * 0.18, horizon + 1, s * 0.2, s * 0.055, rgb(10, 42, 40));
  island(s * 0.85, horizon + 1, s * 0.16, s * 0.04, rgb(10, 42, 40));

  // Horizon glow + waves.
  r.hline(0, horizon - 1, s, rgb(130, 210, 240, 90));
  for (let i = 0; i < 30; i += 1) {
    const y = horizon + Math.round((i / 30) * (s - horizon - 2)) + 2;
    const x = s * (((i * 53) % 100) / 100);
    const w = s * (0.03 + ((i * 37) % 16) / 100);
    r.hline(x, y, w, rgb(130, 210, 240, 70));
  }
  r.vignette(0.28);
}

function drawPlane(r, { scale = 1, cy = 0.5, shadow = false, monochrome = false } = {}) {
  const s = r.size;
  const U = s / 100;
  const cx = s / 2;
  const centerY = s * cy;
  const point = (x, y) => [cx + (x - 50) * U * scale, centerY + (y - 50) * U * scale];
  const poly = (pts, color) => r.poly(pts.map(([x, y]) => point(x, y)), color);
  const rect = (x, y, w, h, color) => {
    const [px, py] = point(x, y);
    r.rect(px, py, w * U * scale, h * U * scale, color);
  };
  const ellipse = (x, y, rx, ry, color) => {
    const [px, py] = point(x, y);
    r.ellipse(px, py, rx * U * scale, ry * U * scale, color);
  };
  const circle = (x, y, radius, color) => {
    const [px, py] = point(x, y);
    r.circle(px, py, radius * U * scale, color);
  };

  if (shadow) {
    const [sx, sy] = point(50, 74);
    r.ellipse(sx, sy, 30 * U * scale, 6 * U * scale, rgb(0, 6, 12, 90));
  }

  const wingOuter = [
    [50, 34], [13, 46], [10, 57], [42, 63], [50, 65],
    [58, 63], [90, 57], [87, 46], [50, 34],
  ];
  const wingInner = [
    [50, 38], [19, 48], [17, 55], [44, 59], [50, 61],
    [56, 59], [83, 55], [81, 48], [50, 38],
  ];
  const stabilizerOuter = [
    [34, 71], [17, 75], [17, 80], [50, 82], [83, 80], [83, 75], [66, 71],
  ];
  const stabilizerInner = [
    [36, 73], [21, 77], [21, 79], [50, 80], [79, 79], [79, 77], [64, 73],
  ];
  const podOuter = [[50, 14], [43, 26], [42, 62], [50, 71], [58, 62], [57, 26]];
  const podInner = [[50, 18], [46, 28], [45, 61], [50, 68], [55, 61], [54, 28]];

  if (monochrome) {
    poly(wingOuter, rgb(255, 255, 255));
    poly(stabilizerOuter, rgb(255, 255, 255));
    rect(32, 25, 10, 55, rgb(255, 255, 255));
    rect(58, 25, 10, 55, rgb(255, 255, 255));
    poly(podOuter, rgb(255, 255, 255));
    return;
  }

  // Wings.
  poly(wingOuter, OUTLINE);
  poly(wingInner, SILVER);
  poly([
    [50, 38], [19, 48], [17, 55], [44, 59], [50, 61],
  ], SILVER_LIGHT);
  poly([
    [50, 38], [81, 48], [83, 55], [56, 59], [50, 61],
  ], SILVER_DARK);

  // Tail stabilizer.
  poly(stabilizerOuter, OUTLINE);
  poly(stabilizerInner, SILVER_DARK);

  // Booms.
  rect(31, 24, 12, 57, OUTLINE);
  rect(57, 24, 12, 57, OUTLINE);
  rect(33, 25, 8, 54, SILVER);
  rect(59, 25, 8, 54, SILVER_DARK);
  rect(33, 25, 2, 54, SILVER_LIGHT);

  // Tail fins.
  rect(31, 66, 12, 13, OUTLINE);
  rect(57, 66, 12, 13, OUTLINE);
  rect(33, 68, 8, 9, SILVER);
  rect(59, 68, 8, 9, SILVER_DARK);
  rect(32, 70, 10, 4, RED);
  rect(58, 70, 10, 4, RED);

  // Central pod + canopy.
  poly(podOuter, OUTLINE);
  poly(podInner, SILVER);
  poly([[50, 18], [46, 28], [45, 61], [50, 68]], SILVER_LIGHT);
  poly([[50, 18], [55, 61], [50, 68]], SILVER_DARK);
  ellipse(50, 45, 3.2, 6.4, OUTLINE);
  ellipse(50, 45, 2.4, 5.2, GLASS);
  r.px(...point(49, 41), rgb(235, 255, 255));

  // Wing markings and panel lines.
  poly([[15, 52], [22, 50], [22, 55], [16, 57]], RED);
  poly([[78, 50], [85, 52], [84, 57], [78, 55]], RED);
  const [lx1, ly1] = point(24, 52);
  const [lx2, ly2] = point(76, 52);
  r.line(lx1, ly1, lx2, ly2, rgb(40, 60, 78, 140));
  const [bx1, by1] = point(37, 30);
  const [bx2, by2] = point(37, 64);
  r.line(bx1, by1, bx2, by2, rgb(240, 247, 255, 120));
  const [rx1, ry1] = point(63, 30);
  const [rx2, ry2] = point(63, 64);
  r.line(rx1, ry1, rx2, ry2, rgb(40, 60, 78, 120));

  // Nose guns.
  rect(47.5, 9, 1.6, 7, OUTLINE);
  rect(51, 9, 1.6, 7, OUTLINE);
  rect(40, 57, 1.6, 4, OUTLINE);
  rect(58.4, 57, 1.6, 4, OUTLINE);

  // Propeller discs.
  for (const px of [37, 63]) {
    circle(px, 23, 5.4, rgb(220, 240, 255, 38));
    circle(px, 23, 4.2, rgb(220, 240, 255, 22));
    const [ax, ay] = point(px - 4, 21);
    const [bx, by] = point(px + 4, 26);
    r.line(ax, ay, bx, by, rgb(230, 245, 255, 120));
    const [cx2, cy2] = point(px + 4, 21);
    const [dx, dy] = point(px - 4, 26);
    r.line(cx2, cy2, dx, dy, rgb(230, 245, 255, 90));
  }
}

function renderIcon(size, kind) {
  const r = new Raster(size);
  if (kind !== 'foreground' && kind !== 'monochrome') drawSkyAndSea(r);
  if (kind === 'monochrome') {
    drawPlane(r, { scale: 0.68, cy: 0.5, monochrome: true });
  } else if (kind === 'foreground') {
    drawPlane(r, { scale: 0.68, cy: 0.5 });
  } else if (kind === 'maskable') {
    drawPlane(r, { scale: 0.84, cy: 0.48, shadow: true });
  } else if (kind === 'background') {
    // full-bleed scenery only
  } else {
    drawPlane(r, { scale: 1, cy: 0.48, shadow: true });
  }
  if (kind === 'round') r.maskCircle(0.5);
  return r.toPNG();
}

/* -------------------------------------------------------------------------- */
/* Output                                                                     */
/* -------------------------------------------------------------------------- */

const root = process.cwd();
const webIcons = path.join(root, 'public', 'icons');
const storeDir = path.join(root, 'store-assets-and-docs');
const androidRes = path.join(root, 'android', 'app', 'src', 'main', 'res');

mkdirSync(webIcons, { recursive: true });
mkdirSync(storeDir, { recursive: true });

writeFileSync(path.join(webIcons, 'icon-192.png'), renderIcon(192, 'composed'));
writeFileSync(path.join(webIcons, 'icon-512.png'), renderIcon(512, 'composed'));
writeFileSync(path.join(webIcons, 'icon-maskable-512.png'), renderIcon(512, 'maskable'));
writeFileSync(path.join(webIcons, 'apple-touch-icon.png'), renderIcon(180, 'composed'));
writeFileSync(path.join(webIcons, 'favicon-32.png'), renderIcon(32, 'composed'));
writeFileSync(
  path.join(webIcons, 'favicon.ico'),
  encodeICO(
    [16, 32, 48].map((size) => ({ size, png: renderIcon(size, 'composed') })),
  ),
);
writeFileSync(path.join(storeDir, 'icon-512.png'), renderIcon(512, 'composed'));
console.log('✓ web/PWA icons written to public/icons');

if (existsSync(androidRes)) {
  const densities = [
    ['mdpi', 1],
    ['hdpi', 1.5],
    ['xhdpi', 2],
    ['xxhdpi', 3],
    ['xxxhdpi', 4],
  ];

  for (const [density, factor] of densities) {
    const dir = path.join(androidRes, `mipmap-${density}`);
    mkdirSync(dir, { recursive: true });
    const legacy = Math.round(48 * factor);
    const adaptive = Math.round(108 * factor);
    writeFileSync(path.join(dir, 'ic_launcher.png'), renderIcon(legacy, 'composed'));
    writeFileSync(path.join(dir, 'ic_launcher_round.png'), renderIcon(legacy, 'round'));
    writeFileSync(path.join(dir, 'ic_launcher_foreground.png'), renderIcon(adaptive, 'foreground'));
    writeFileSync(path.join(dir, 'ic_launcher_background.png'), renderIcon(adaptive, 'background'));
    writeFileSync(path.join(dir, 'ic_launcher_monochrome.png'), renderIcon(adaptive, 'monochrome'));
  }

  const anydpi = path.join(androidRes, 'mipmap-anydpi-v26');
  mkdirSync(anydpi, { recursive: true });
  const adaptiveXml = `<?xml version="1.0" encoding="utf-8"?>
<adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android">
    <background android:drawable="@mipmap/ic_launcher_background" />
    <foreground android:drawable="@mipmap/ic_launcher_foreground" />
</adaptive-icon>
`;
  writeFileSync(path.join(anydpi, 'ic_launcher.xml'), adaptiveXml);
  writeFileSync(path.join(anydpi, 'ic_launcher_round.xml'), adaptiveXml);

  const anydpi33 = path.join(androidRes, 'mipmap-anydpi-v33');
  mkdirSync(anydpi33, { recursive: true });
  const monochromeXml = `<?xml version="1.0" encoding="utf-8"?>
<adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android">
    <background android:drawable="@mipmap/ic_launcher_background" />
    <foreground android:drawable="@mipmap/ic_launcher_foreground" />
    <monochrome android:drawable="@mipmap/ic_launcher_monochrome" />
</adaptive-icon>
`;
  writeFileSync(path.join(anydpi33, 'ic_launcher.xml'), monochromeXml);
  writeFileSync(path.join(anydpi33, 'ic_launcher_round.xml'), monochromeXml);
  console.log('✓ Android mipmaps + adaptive icons written to android/app/src/main/res');
} else {
  console.log('• android/ not found yet: run this script again after `npx cap add android`');
}

console.log('✓ Store icon written to store-assets-and-docs/icon-512.png');
