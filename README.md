# StatLine — individual soccer & basketball stat tracker

Track one player's stats live during a game, keep a profile per player, and see
totals, averages and sport-specific advanced metrics. Works fully offline; data
stays on the device.

* **Soccer:** goals, assists, shots / on target, passes (completed vs attempted), key passes,
  dribbles, tackles won, interceptions, clearances, fouls committed/won, offsides, cards,
  and goalkeeper saves / goals conceded. Derived: shot accuracy, conversion, pass %, dribble %,
  save %, goals & G+A per 90.
* **Basketball:** 2PT / 3PT / FT makes and misses, offensive & defensive rebounds, assists,
  steals, blocks, turnovers, fouls. Derived: PTS, REB, FG% / 3P% / FT%, eFG%, TS%, AST/TO,
  Hollinger Game Score, points per 36, per-game averages.
* Player profiles (jersey #, position, team, foot/hand, height, notes), game log, last-5 filter,
  per-game trend chart, game clock, editable totals, CSV export, JSON backup/restore.
* Live tracking built for the sideline: every tap is time-stamped with the game clock, the **Recent** list
  shows the last five taps (remove any of them, not just the last), the Undo button names what it will undo,
  and a **LIVE** banner on the Players and Games screens takes you back to a game in progress.
* Accessible: pinch-zoom allowed, screen-reader announcements for each tap, labelled dialogs and toggles.

## AI analysis (bring your own Anthropic API key)

Open **Data ▸ AI analysis**, paste an Anthropic API key (console.anthropic.com), pick a model, and save.
Then use **✨ AI analysis** on a player profile (overview, strengths & gaps, training plan, scouting report,
optional free-form question) or **✨ Analyze this game** on a finished game.

* The key is stored only in the device's local storage, is **not** part of backups or CSV exports, and is sent only to `api.anthropic.com`.
* Only finished games' numbers are sent. Player names are hidden by default (toggle in settings); notes are never sent.
* The latest analysis is saved with the player/game so it can be re-read offline. Each run uses a little of your API credit.
* Calls the Messages API directly from the app (`anthropic-dangerous-direct-browser-access`); on Android the Capacitor HTTP plugin is enabled so requests are not blocked by CORS. Anyone who can unlock the phone can read the stored key, so use a key with a spend limit.

## Get the APK (no Android Studio needed)

1. Create an empty GitHub repository and push this folder to it (`main` branch).
2. Open the repo → **Actions** → **Build Android APK**. It runs on every push; you can also press
   **Run workflow**. It takes roughly 5–10 minutes the first time.
3. Open the finished run → **Artifacts** → download **StatLine-debug-apk** → unzip → `app-debug.apk`.
4. Copy the APK to your phone and open it. Android will ask you to allow *Install unknown apps*
   for the app you opened it from (Files / Chrome). Requires Android 7.0 or newer.

The debug APK is signed with the standard Android debug key, which is fine for installing on your
own devices. It cannot be uploaded to Google Play; that needs a release build signed with your own key.

## iOS (iPhone / iPad)

The `ios/` folder is a Capacitor iOS project (Swift Package Manager, iOS 15+, built with Xcode 26 / iOS 26 SDK). Android 16 (API 36) is targeted on the Android side.

* **CI:** the *Build iOS (simulator)* workflow compiles it on a macOS runner on every push. That proves the project builds; it does **not** produce an installable app.
* **To run on a real iPhone or publish to the App Store** you need a Mac with Xcode 26 and an Apple Developer Program membership (US$99/year): `npm install && npx cap sync ios && npx cap open ios`, select your team under *Signing & Capabilities*, then *Product ▸ Archive*. Without a Mac, a cloud macOS build service or signed CI with an App Store Connect API key is the alternative.
* iPhone is locked to portrait; iPad rotates freely. The screen stays awake during a live game via the native keep-awake plugin.

## Publish on Google Play (signed .aab)

Play needs a signed Android App Bundle, not the debug APK. CI builds one automatically once you add signing secrets.

1. **Create an upload key on your own computer** (needs a JDK; keep the file and passwords somewhere safe, e.g. a password manager — never commit it):
   ```bash
   keytool -genkeypair -v -storetype PKCS12 -keystore upload-keystore.jks \
     -alias upload -keyalg RSA -keysize 2048 -validity 10000
   base64 -w0 upload-keystore.jks > upload-keystore.b64     # macOS: base64 -i upload-keystore.jks
   ```
   Use the same password for the store and the key.
2. **Add three repository secrets** (GitHub repo ▸ Settings ▸ Secrets and variables ▸ Actions):
   `ANDROID_KEYSTORE_BASE64` (contents of the .b64 file), `ANDROID_KEYSTORE_PASSWORD`, `ANDROID_KEY_ALIAS` (`upload` above).
   Optional: `ANDROID_KEY_PASSWORD` if it differs from the store password.
3. **Push (or run the workflow).** The run now also uploads **StatLine-release-aab** — download it and unzip to get `app-release.aab`.
4. **In Play Console**, create the app, accept **Play App Signing** when asked (Google keeps the real app-signing key; your keystore is only the *upload* key, and can be reset via Play support if lost), then upload the `.aab` to a closed-testing track.
5. `versionCode` is set to the GitHub run number, so every build is accepted as a newer upload. Change `versionName` in `android/app/build.gradle` for user-visible versions.

Without the secrets the workflow still builds the debug APK and skips the .aab.

## Build the APK yourself (Android Studio)

```bash
npm install
npx cap sync android
npx cap open android      # then Build ▸ Build APK(s)
# or, with JDK 21 + Android SDK 36 installed:
cd android && ./gradlew assembleDebug
# result: android/app/build/outputs/apk/debug/app-debug.apk
```

## Try it in a browser / install as a PWA

```bash
npm run serve    # http://localhost:8080 — serve over HTTPS to "Add to Home screen" on a phone
```

### Deploy the web version to Vercel

```bash
cd www
npx vercel --prod        # log in when prompted; accept the defaults (no framework, no build step)
```

`www/vercel.json` already sets the right cache headers for the service worker. Open the resulting
https URL on your phone and use **Add to Home screen** to install it as an app.

## Tests

```bash
npm test         # unit tests for every stat formula, the event log/undo and backup checks
```

## Project layout

```
www/            the app (index.html, css/, js/stats.js = formulas, js/ai.js = AI analysis, js/app.js = UI, sw.js, manifest, vercel.json)
android/        Capacitor Android project (committed; web files are copied in by `cap sync`)
assets/         icon + splash sources (regenerate with `npm run assets`)
tests/          formula tests
.github/workflows/build-apk.yml
```

After changing anything in `www/`, run `npx cap sync android` before building.

## Data & backup

Everything is stored in the app's local storage. On Android and iOS the app also keeps a safety copy in its
private files and recovers from it automatically if the system clears the web storage (for example when the
phone runs low on space). **Uninstalling the app or clearing its data still erases everything.**
Use **Data ▸ Backup (JSON)** regularly; it opens the share sheet so you can send the file to
Drive, email or another app. **Restore** checks the file first, shows what it contains, and lets you
**Merge** it into your data, **Replace** everything, or cancel. Damaged entries are skipped.
The installable web version asks the browser to keep its storage persistent.

## Metric definitions

| Metric | Formula |
|---|---|
| PTS | 2×FGM + 3PM + FTM (FGM includes 3-pointers) |
| eFG% | (FGM + 0.5×3PM) ÷ FGA |
| TS% | PTS ÷ (2 × (FGA + 0.44×FTA)) |
| Game Score | PTS + 0.4·FGM − 0.7·FGA − 0.4·(FTA − FTM) + 0.7·OREB + 0.3·DREB + STL + 0.7·AST + 0.7·BLK − 0.4·PF − TOV |
| Per-36 / per-90 | stat × 36 (or 90) minutes ÷ minutes played |
| Shot accuracy | shots on target ÷ shots (goals count as shots on target) |
| Save % | saves ÷ (saves + goals conceded) |
