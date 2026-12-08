# Audit log · Iron Squadron 88

Three full audit rounds were run before delivery. Each round ends with a
production build (`npm run build`) and, where relevant, runtime checks with
Playwright against the real game.

Environment: Windows 11 · Node 24 · npm 11 · Phaser 3.90 · Vite 7 · TypeScript 5.9
· Capacitor 9 · Android SDK 37 · JDK 21 (for the Android build).

---

## Audit 1 · Architecture, bugs and performance

**Scope:** TypeScript strictness, Vite build, object pooling, hitbox fairness,
memory churn, runtime errors.

**Checks**
- `npx tsc --noEmit` with `strict`, `noUnusedLocals` and `noUnusedParameters`.
- `npm run build` → ✅ (repeated after every fix batch).
- Pooling review:
  - player bullets `maxSize 90`
  - enemy bullets `maxSize 140`
  - enemies `maxSize 80` (one reusable `Enemy` class per kind)
  - power-ups `maxSize 8`
  - explosion sprite pool (32)
  - every bullet/explosion is `disableBody(true, true)`d and recycled.
- Hitbox review: player texture 48 px, Arcade circle radius **17** →
  34 px body ≈ **71 %** of the sprite (≈30 % smaller).
- Playwright run: title → game → boss wave. No console errors. Boss spawned
  with 3 turrets and HP 113/124.

**Findings & fixes**
1. `gfx.ts` default colour parameters were inferred as literal types → passing
   other colours failed to compile. Fixed by annotating `number`.
2. `PixelButton` declared a private `width`/`height`, conflicting with the
   `Container` base class. Renamed to `buttonWidth`/`buttonHeight`.
3. `TitleScene` referenced a missing `startGame()` method. Added.
4. Draft carrier code created a duplicate carrier. Removed.
5. Unused import/field warnings (`addPanel`, `fireLabel`). Removed.

**Result:** ✅ 0 TypeScript errors, production build successful, stable pool
counts during long runs.

---

## Audit 2 · Vertical UX, mobile and icons

**Scope:** portrait lock in web and Android, touch feel, responsiveness, every
icon path.

**Checks**
- CSS: fixed viewport, `touch-action: none`, `user-scalable=no`,
  `viewport-fit=cover`; cabinet chrome hides on small/coarse screens.
- Android manifest: `android:screenOrientation="portrait"` added; app set
  `resizeableActivity="false"`.
- Immersive mode: `MainActivity` hides system bars (API 30+ insets controller,
  legacy flags below) and re-hides on focus; keep-screen-on enabled.
- Touch drag: `targetY = pointer.y - 60`, clamp to playfield, max 900 px/s
  smoothing → no jumps when touching far from the plane.
- Mobile viewport test at **390×844**: full-width canvas, correctly letterboxed
  9:16 playfield, no scrollbars, no clipping of HUD or touch buttons.
- Icons: generator ran for web and all Android densities. Verified
  `mipmap-mdpi…xxxhdpi/ic_launcher*.png`, adaptive foreground/background/
  monochrome, `mipmap-anydpi-v26` and `-v33` XML, `favicon.ico`, 192/512/maskable
  and Apple touch icons.

**Findings & fixes**
1. Adaptive `<monochrome>` was initially placed in the v26 XML. Split into a
   v33 override so older Android versions only see background/foreground.
2. Missing `values/colors.xml` (the Capacitor template referenced
   `@color/colorPrimary`); added the game palette.
3. Launcher splash used the Capacitor artwork. Replaced the launch background
   with the game’s dark ocean colour and set the post-splash theme explicitly.
4. Icon generator needed a rerun after the Android platform existed; all
   mipmaps regenerated.

**Design decision:** the playfield is strictly 9:16 and uses `FIT`, so very tall
phones get small top/bottom bands instead of a cropped HUD or controls. This is
intentional; stretching would break the arcade layout.

**Result:** ✅ portrait on web + Android, immersive fullscreen, all icons present.

---

## Audit 3 · Game feel, audio and publishing readiness

**Scope:** difficulty curve, WebAudio unlock, links, persistence, Android build.

**Checks**
- Audio: context created/resumed from the first capture-phase gesture; all SFX
  and the looping march are synthesized (no files). Mute persists.
- Game feel: banking, propeller spin, explosions, screen shake, hit flash,
  floating scores, boss bar, loop cooldown arc and bomb counter were exercised.
- Pause overlay verified (CONTINUAR / REINICIAR / SONIDO / SALIR) and resumes
  physics, tweens, animations and the scene clock.
- Links: `https://github.com/estimprog-del` through `openExternal` (Capacitor Browser on
  Android, `window.open` on web); local privacy/terms pages through
  `openLocalPage`.
- Persistence: saved high score verified in `localStorage` (`is88.save.v1`) and
  re-read by the title table.
- Balance: an unattended run reached wave 18. Added per-wave enemy intensity
  (fire rate + bullet speed, capped at +80 %) while keeping waves 1–3 friendly.
- `npm run build` ✅.
- Android: `npx cap sync android` + `gradlew assembleDebug` → **BUILD SUCCESSFUL**
  (APK at `android/app/build/outputs/apk/debug/app-debug.apk`).

**Findings & fixes**
1. The Android build initially failed with `invalid source release: 21` because
   only JDK 17 was installed. Capacitor 9 requires **JDK 21**; documented in the
   README and store guide. The debug APK then compiled successfully.
2. A “bomb does nothing” observation traced to the player being dead at that
   moment (guard `!player.alive`), not a bomb bug.
3. Redundant `fireDelay` assignment in `Enemy.spawn`. Removed.
4. Added `@SuppressWarnings("deprecation")` around the legacy immersive flags
   used only on API < 30.

**Result:** ✅ playable end-to-end on web, Android APK compiles, store docs ready.
Final manual QA on a physical device and release signing with the owner’s
keystore are the only steps left outside this repository.
