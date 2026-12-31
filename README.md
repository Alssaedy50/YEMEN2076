# اليمن 2076: آفاق المستقبل | Yemen 2076: Future Horizons

An offline-first, bilingual (Arabic RTL / English LTR) 3D driving and exploration adventure set across a Neo-Heritage Solarpunk Yemen in 2076. Built with React, TypeScript, Vite, Tailwind CSS, and Three.js, ready for both web/PWA hosting and offline Android APK packaging via Capacitor.

## Architecture

- `src/engine/` — Core Three.js driving engine (`SceneManager`, `ProceduralRoadBuilder`, `VehicleBuilder`, `TrafficAI`, `CanvasSignGenerator`, `ObjectPool`, `AssetManifest`, and deterministic `gameRules`).
- `src/data/cities/` — Typed static route configs (`sanaa2076.ts`) with real-world anchors (Hizyaz Gate, Dar Salm, Al-Sabeen Corridor, Al-Misbahi Hub, Bab Al-Yemen) plus Yemen map preview slots for Aden, Ibb, Hadramout, and Socotra.
- `src/audio/` — 100% offline procedural Web Audio API synthesizer (`SoundManager`) for engine pitch, Nitro boost, pickups, collisions, and ambient synth.
- `src/i18n/` — Complete Arabic (`ar`, RTL) and English (`en`, LTR) dictionary context.
- `src/components/` — Responsive HUD, 3 steering modes (Arrows, Steering Wheel, Gyroscope), Auto-Accelerate, Start Screen, Pause/Result/Settings modals, and WebGL Error Boundary.
- `src/config/version.ts` — Central app version, build channel, and offline-safe placeholder hook for future OTA/province pack updates.
- `public/manifest.json` — Standalone PWA manifest with landscape preference and bundled icons.
- `capacitor.config.ts` — Android WebView configuration (`com.yemen2076.futurehorizons`).

## Local Development

```bash
npm install
npm run dev
```

Open `http://localhost:3000`.

### Useful Scripts

```bash
npm run typecheck   # Run TypeScript compiler check (tsc --noEmit)
npm run build       # Build self-contained offline dist/ bundle (base: './')
npm run preview     # Preview production build locally
npm run cap:sync    # Sync dist/ into Capacitor Android project
```

## Web Deployment (Vercel / GitHub Pages)

The Vite config uses `base: './'`, so the generated `dist/` directory runs cleanly from any root path or subpath with zero external CDN dependencies.

- **Vercel**: Import the GitHub repository and use build command `npm run build` with output directory `dist`.
- **GitHub Pages**: Publish the contents of `dist/` (via GitHub Pages Actions or branch deploy).

## Automated Offline Android APK (GitHub Actions)

Every push to `main` (or manual run via **Actions → Build Offline Android APK → Run workflow**) automatically:

1. Typechecks and builds the self-contained web bundle.
2. Installs Capacitor Android packages if not already present, initializes `android/`, and syncs `dist/`.
3. Locks `MainActivity` orientation to `sensorLandscape`.
4. Compiles the offline Debug APK (`./gradlew assembleDebug`).
5. Uploads the APK as the downloadable workflow artifact **`Yemen-2076-Offline-APK`**.

### Downloading the APK

1. Open your repository on GitHub and click the **Actions** tab.
2. Select the latest successful **Build Offline Android APK** run.
3. Under **Artifacts**, click **Yemen-2076-Offline-APK** to download the `.zip` containing `app-debug.apk`.
