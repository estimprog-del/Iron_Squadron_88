<p align="center">
  <img src="./store-assets-and-docs/icon-512.png" width="160" alt="Iron Squadron 88 icon" />
</p>

# IRON SQUADRON 88

**Retro vertical arcade air combat over the Pacific.** A complete, offline-first
HTML5 shmup built with **Phaser 3 + TypeScript + Vite**, packaged for **Android**
with **Capacitor** and deployable as a **PWA** on GitHub Pages.

- **Package ID:** `io.github.estimprog.ironsquadron88`
- **Developer:** Estimprog · <https://github.com/estimprog-del>
- **Platforms:** Web (desktop/mobile), Android (Capacitor)
- **Languages:** Español (default) / English
- **Price:** Free · no ads · no in-app purchases · no personal data collection

---

## Quick start (web)

```powershell
npm install
npm run dev          # http://localhost:5173
```

Production build + local preview:

```powershell
npm run build        # tsc --noEmit && vite build  → dist/
npm run preview
```

Generate icons (optional; they are already committed):

```powershell
npm run icons
```

## Android

Requirements: Android Studio, Android SDK, **JDK 21** (Capacitor 9 compiles with
Java 21; Android Studio's bundled JBR works), npm.

The native `android/` project is generated locally with `npx cap add android` and
is intentionally not committed to this repository.

```powershell
npm run build
npx cap sync android
npx cap open android
```

Or from the CLI (debug APK):

```powershell
cd android
.\gradlew.bat assembleDebug
# → android\app\build\outputs\apk\debug\app-debug.apk
```

Release **AAB** signing steps are in
[`store-assets-and-docs/play-store-listing.md`](./store-assets-and-docs/play-store-listing.md).

The Android project is preconfigured with:

- Portrait lock (`android:screenOrientation="portrait"`).
- Immersive fullscreen (status + navigation bars hidden, swipe to reveal).
- Keep screen on while playing.
- Adaptive icons for every density, plus Android 13 themed (monochrome) icons.

---

## Controls

| Action | Touch / mouse | Keyboard |
|---|---|---|
| Move | Drag anywhere (plane follows 60 px above your finger) | Arrows or WASD |
| Fire | Automatic by default (can be disabled in settings) | J |
| Evasive loop (1.5 s invulnerability, 6 s cooldown) | LOOP button | Space / Z |
| Lightning bomb | BOMB button | B |
| Pause | II button | P / Esc |
| Mute | ♪ button | M |

---

## Game systems

- **Waves** with escalating intensity; **boss every 3 waves** (giant bomber with
  three destructible turrets and a health bar).
- **4 enemy fighter types:** V-formation zeros, fast interceptors, tanky bombers
  and weaving aces.
- **Power-ups** dropped by complete red formations: POW (repair), double cannon,
  triple fan, escort wingmen and lightning bomb.
- **Arcade meta:** local high-score table, 3-letter initials, difficulty
  (Cadete / Piloto / As), title marquee, “INSERT COIN”.
- **Juice:** camera shake, enemy hit flashes, pooled frame explosions, smoke,
  floating score text, propeller animation, banking.
- **Procedural everything:** every sprite, island, explosion and sound is
  generated in code at boot. No external asset URLs to break.

## Architecture

```
src/
├── main.ts                 # Phaser boot + WebAudio unlock
├── style.css               # arcade cabinet frame / responsive shell
├── pwa.ts                  # service worker registration (web only)
└── game/
    ├── config.ts           # Phaser 3 config (pixelArt, 60 FPS, FIT)
    ├── constants.ts        # 540×960 logical resolution, developer URL
    ├── types.ts            # shared types
    ├── save.ts             # localStorage persistence + sanitization
    ├── i18n.ts             # ES/EN dictionaries
    ├── platform.ts         # Capacitor Browser / local page helpers
    ├── art/                # pixel canvas, 5×7 font, procedural textures
    ├── audio/Chiptune.ts   # Web Audio synth: SFX + looping march
    ├── entities/           # Player, Enemy (pooled), Boss
    ├── ui/                 # OceanBackground, PixelButton, gfx helpers
    └── scenes/             # Boot, Title, Game, GameOver, Info
```

Key decisions:

- **Fixed 540×960 (9:16) playfield** with `Phaser.Scale.FIT`. On taller phones the
  game is letterboxed rather than stretched/cropped, so HUD and touch controls
  are never clipped. The surrounding area uses the arcade cabinet styling.
- **Fair hitbox:** a centred circle of radius 17 on the 48 px player sprite
  (≈71 % of the sprite size, i.e. ~30 % smaller than the art).
- **Object pooling:** Phaser groups recycle player bullets (90), enemy bullets
  (140), enemies (80), power-ups (8) and explosion sprites (32). No per-shot
  allocations or GC spikes.
- **Touch offset:** the drag target is `pointer.y - 60`, smoothed with a max
  speed so the plane never teleports under the finger.
- **Audio unlock:** the AudioContext is created/resumed on the first capture-phase
  pointer/key event (required by mobile browsers and Android WebView).
- **Wave scaling:** enemy fire rate and bullet speed grow with wave number
  (capped), while boss HP scales per boss wave.
- **Deterministic art:** a seeded PRNG draws the pixel art so every run looks
  identical and reproducible.

---

## PWA / GitHub Pages

`vite.config.ts` uses `base: './'`, so `dist/` works at any sub-path. The build
ships `manifest.webmanifest`, a runtime-caching service worker (`sw.js`) and all
icons. Install it from the browser once deployed. Offline play works after the
first visit.

Pushing to `main` builds and deploys `dist/` to GitHub Pages via
`.github/workflows/deploy-pages.yml`. Enable Pages → Source: **GitHub Actions**
once in the repository settings.

## Privacy & legal

- [Privacy policy](./store-assets-and-docs/privacy-policy.md) ·
  [HTML](./public/privacy-policy.html)
- [Terms of use](./public/terms.html)
- [Google Play listing & signing guide](./store-assets-and-docs/play-store-listing.md)
- [Audit log](./AUDITS.md)

The game stores only high scores and settings in local storage. No analytics, no
ads, no tracking. The title screen increments an anonymous visit counter
(Abacus) that uses no cookies or identifiers and fails silently offline.

## Credits

- Design, code, pixel art and chiptune: **Estimprog**, © 2026.
- [Phaser 3](https://phaser.io/) (MIT), [Capacitor](https://capacitorjs.com/) (MIT),
  [Vite](https://vitejs.dev/) (MIT), TypeScript (Apache-2.0).
- Inspired by the 80s arcade classics *1942* and *1943: The Battle of Midway*.

## License

© 2026 Estimprog. All rights reserved. Third-party libraries keep their own
licenses.
