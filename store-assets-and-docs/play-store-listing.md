# Google Play Store Listing · Iron Squadron 88

Package / Application ID: `io.github.estimprog.ironsquadron88`  
Developer: **Estimprog**  
Category: **Games → Arcade**  
Price: **Free** · No ads · No in-app purchases  
Orientation: **Portrait**  
Languages: **Spanish (default), English**

---

## 1. Store text

### App name (max. 30)
`Iron Squadron 88` (17)

### Short description (max. 80)
- **ES:** `Shooter arcade vertical retro: 4 cazas enemigos, jefes y audio chiptune.` (74)
- **EN:** `Retro vertical arcade shooter: 4 enemy fighters, bosses and chiptune audio.` (76)

### Full description · Español
```
¡Alerta roja sobre el Pacífico! Iron Squadron 88 es un homenaje a los
shooters verticales de recreativa de los 80 (estilo 1942 / 1943).

PILOTA TU P-38
Surca el océano en vista cenital, esquiva cortinas de balas y derriba
escuadrones enemigos. Gráficos pixel art de 16 bits generados por
código, scroll parallax de islas, nubes y portaviones.

4 TIPOS DE ENEMIGOS + JEFES
Cazas en formación V, interceptores rápidos, bombarderos resistentes
y ases. Cada 3 oleadas, un bombardero gigante con torretas
destructibles te espera.

ARMAMENTO ARCADE
- Doble cañón, disparo triple en abanico y cazas escolta.
- Bomba relámpago que limpia balas y daña a toda la pantalla.
- Looping evasivo con 1,5 s de invulnerabilidad.
- Power-ups POW para reparar el fuselaje.

AUTÉNTICO SABOR RECREATIVO
- Tabla de récords local e iniciales de 3 letras.
- Dificultad Cadete, Piloto o As.
- Audio chiptune sintetizado y efectos retro con botón de silencio.
- Controles táctiles con offset para que el dedo no tape tu avión,
  o teclado (flechas / WASD).
- Español e inglés.
- 100 % offline, sin anuncios, sin compras y sin recopilación de datos personales.

INSERT COIN · PULSA START
```
Keywords: shmup, shooter vertical, arcade retro, pixel art, aviones,
segunda guerra mundial, 1942, 1943, bullet hell suave, chiptune,
juego offline, sin anuncios.

### Full description · English
```
RED ALERT OVER THE PACIFIC! Iron Squadron 88 is a love letter to
80s arcade vertical shooters (1942 / 1943 style).

FLY YOUR P-38
Skim the ocean in top-down view, dodge bullet curtains and wipe out
enemy squadrons. 16-bit pixel art generated in code, with parallax
islands, clouds and an aircraft carrier.

4 ENEMY FIGHTER TYPES + BOSSES
V-formation fighters, fast interceptors, tough bombers and aces.
Every 3 waves a giant bomber with destructible turrets awaits.

ARCADE ARSENAL
- Double cannon, triple fan shot and escort wingmen.
- Lightning bomb clears bullets and damages the whole screen.
- Evasive loop with 1.5 s invulnerability.
- POW power-ups repair your airframe.

AUTHENTIC ARCADE FEEL
- Local high-score table with 3-letter initials.
- Cadet, Pilot or Ace difficulty.
- Synthesized chiptune music and retro SFX with mute button.
- Touch controls with an offset so your finger never covers the
  plane, or keyboard (arrows / WASD).
- Spanish and English.
- 100% offline, no ads, no purchases and no personal data collection.

INSERT COIN · PRESS START
```
Keywords: shmup, vertical shooter, retro arcade, pixel art, airplane,
WW2, 1942, 1943, soft bullet hell, chiptune, offline game, no ads.

---

## 2. Store assets checklist

| Asset | Requirement | Status / file |
|---|---|---|
| App icon | 512×512 PNG, 32-bit, no alpha | ✅ `store-assets-and-docs/icon-512.png` |
| Feature graphic | 1024×500 PNG/JPG | ⬜ design (plane + logo over ocean) |
| Phone screenshots | 2–8, min. 320 px, 16:9 or 9:16 | ⬜ capture Title, gameplay, boss, game over |
| Short description | ≤ 80 chars | ✅ above |
| Full description | ≤ 4000 chars | ✅ above |
| Privacy policy URL | Required | Host `privacy-policy.html` on GitHub Pages |
| Content rating | Questionnaire | Everyone / PEGI 7 (mild fantasy violence) |
| Data safety form | Declare no user data collected/shared | ✅ answers below |
| App access | No login required | ✅ no credentials needed |

Suggested screenshot captions:
1. `La escuadra te espera / The squadron awaits` (title)
2. `Esquiva y contraataca / Dodge and strike back` (gameplay)
3. `Jefes cada 3 oleadas / Bosses every 3 waves` (boss)
4. `Récords de recreativa / Arcade high scores` (game over)

---

## 3. Data safety answers (Play Console)

- Does your app collect or share any of the required user data types? **No.** (The anonymous visit counter only increments an aggregate total; it stores nothing about the user and uses no identifiers.)
- Is all user data encrypted in transit? **N/A** (no user data leaves the device; the counter request uses HTTPS).
- Do you provide a way for users to request that their data is deleted? **No account / local-only data**; users clear app data or uninstall.
- Data collected: **none**.
- Data shared: **none**.
- Security practices: no user data collection; local preferences only; anonymous aggregate visit count.
- Ads: **No ads**.
- Content rating questionnaire: no violence against humans, no blood, no
  gambling, no user-generated content, no data sharing; mild arcade
  explosions and fantasy air combat.

---

## 4. Build & sign the AAB (Android App Bundle)

### Requirements
- Node 20+ and npm.
- Android Studio (latest) with Android SDK 37, JDK 21 (Capacitor 9 requires Java 21).
- A keystore for release signing.

### Step A · Prepare the web build
```powershell
npm install
npm run build
npx cap sync android
```

### Step B · Open in Android Studio
```powershell
npx cap open android
```
Android Studio opens the `android/` project.

### Step C · Generate a signed AAB
1. In Android Studio: **Build → Generate Signed Bundle / APK…**
2. Choose **Android App Bundle** → **Next**.
3. **Create new…** keystore (first time) or pick an existing `.jks`:
   - Key store path: outside the repo, e.g. `C:\Users\<you>\keys\ironsquadron88.jks`
   - Alias, password and validity (25+ years recommended).
   - Fill certificate fields (name, organization, country).
4. Select **release** build variant → **Create**.
5. Output: `android/app/release/app-release.aab`.

> ⚠️ Back up the keystore and passwords. Losing them prevents future updates
> under the same listing.

### Step D · CLI alternative (automated)
Create `~/.gradle/gradle.properties` (or `android/key.properties`, never commit it):
```properties
IRON88_STORE_FILE=C:/Users/you/keys/ironsquadron88.jks
IRON88_STORE_PASSWORD=********
IRON88_KEY_ALIAS=ironsquadron88
IRON88_KEY_PASSWORD=********
```
Add to `android/app/build.gradle` inside `android { ... }`:
```gradle
def keystoreProperties = new Properties()
def keystoreFile = rootProject.file('key.properties')
if (keystoreFile.exists()) {
    keystoreProperties.load(new FileInputStream(keystoreFile))
}
signingConfigs {
    release {
        if (keystoreFile.exists()) {
            storeFile file(keystoreProperties['IRON88_STORE_FILE'])
            storePassword keystoreProperties['IRON88_STORE_PASSWORD']
            keyAlias keystoreProperties['IRON88_KEY_ALIAS']
            keyPassword keystoreProperties['IRON88_KEY_PASSWORD']
        }
    }
}
buildTypes {
    release {
        signingConfig signingConfigs.release
        minifyEnabled true
        proguardFiles getDefaultProguardFile('proguard-android-optimize.txt'), 'proguard-rules.pro'
    }
}
```
Then:
```powershell
cd android
$env:JAVA_HOME = "C:\Program Files\Android\Android Studio\jbr"  # or any JDK 21
.\gradlew.bat bundleRelease
```
Output: `android/app/build/outputs/bundle/release/app-release.aab`.

### Step E · Upload to Play Console
1. Create the app in Play Console with package `io.github.estimprog.ironsquadron88`.
2. Complete **App content**: privacy policy, ads (no), content rating, data safety, target audience.
3. Upload the `.aab` to **Testing → Closed testing** (new personal accounts need
   12 testers for 14 days before production) or **Production**.
4. Add the store listing texts and assets above.
5. Roll out.

### Version bumps for every release
In `android/app/build.gradle`:
```gradle
versionCode 2       // must increase
versionName "1.0.1"
```

---

## 5. GitHub Pages (web/PWA) deployment
```powershell
npm run build
# push dist/ to the gh-pages branch, or use GitHub Actions
```
`vite.config.ts` uses `base: './'`, so the build works at
`https://<user>.github.io/<repo>/` without changes. Add `privacy-policy.html` is
included in `dist/` for the Play Console privacy URL.
