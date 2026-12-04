# JUST Student Portal — UX Enhancement Extension

A cross-browser WebExtension (Manifest V3) that modernizes the **Jordan University of Science and Technology (JUST) Student Services Portal** (`https://services.just.edu.jo/stuservices/`) while preserving the original JUST logo, university identity, backend functionality, ASP.NET WebForms postbacks, and real student data.

---

## Key Features

- **Brand & Logo Integrity:** The official JUST University logos (`just_logo_new_ar.png`, `just_logo_new_en.png`) remain completely untouched (no resizing, recoloring, CSS filtering, or DOM replacement).
- **Light & Dark Modes + System Theme:** Clean university navy-and-gold design system with high-contrast Light, Dark, and OS-synced System modes.
- **Modern Navigation:**
  - Live bilingual sidebar search (`ابحث في الخدمات...` / `Search services...`) with Arabic character normalization (`ا/أ/إ`, `ة/ه`, `ي/ى`).
  - Inline accordion submenus (replacing overlapping floating flyouts).
  - Active page highlighting and automatic expansion of the current category.
  - Responsive slide-in navigation drawer on mobile and tablet viewports (`<= 960px`).
- **Student Dashboard Quick Hub:** Displays direct shortcut cards on `Default.aspx` / `default_en.aspx` sourced strictly from the student's actual visible menu links (zero fabricated data).
- **Readable Tables, Info Grids & Forms:** Calm striped tables with safe horizontal scroll wrappers, clean elevated `fieldset` cards, aligned inputs with `:focus-visible` rings, and responsive jQuery UI dialogs.
- **Bilingual RTL/LTR Support:** Symmetric layout across Arabic (`Default.aspx`) and English (`default_en.aspx`).
- **Instant Safe Toggle:** Disabling the enhancement from the extension popup immediately removes injected helper nodes and restores the original portal appearance without touching server state.

---

## Architecture

```text
just-ux-enhancer/
├── package.json
├── build/
│   └── build.mjs                 # Builds & validates dist/{chrome,edge,firefox,brave,opera}
├── manifests/
│   ├── manifest.base.json        # Shared MV3 configuration
│   ├── manifest.chromium.json    # Chrome, Edge, Brave, Opera overrides
│   └── manifest.firefox.json     # Firefox MV3 overrides (gecko ID + background.scripts)
├── src/
│   ├── compat/
│   │   └── browser-api.js        # Unified Promise wrapper for browser.* and chrome.*
│   ├── utils/
│   │   ├── storage.js            # Persistent settings via storage.sync / storage.local
│   │   └── theme.js              # Theme resolution and html.just-ux-enabled class manager
│   ├── background/
│   │   └── service-worker.js     # Install defaults & settings message handler
│   ├── content/
│   │   ├── styles.css            # Scoped Light/Dark & RTL/LTR stylesheet
│   │   ├── dom-detector.js       # Read-only page, direction, and logo detector
│   │   ├── dom-enhancer.js       # Non-destructive, reversible DOM enhancements
│   │   └── content.js            # Content script orchestrator
│   └── popup/
│       ├── popup.html            # Extension settings popup
│       ├── popup.css
│       └── popup.js
├── assets/
│   └── icons/                    # Extension toolbar icons (16, 32, 48, 128)
├── tests/
│   └── unit.test.mjs             # Automated unit & build verification suite
└── docs/
    ├── UX_AUDIT.md               # Phase 1 UX audit of the live JUST portal
    ├── DESIGN_SYSTEM.md          # Phase 2 color, typography & component tokens
    ├── TESTING_REPORT.md         # Cross-browser QA & verification report
    └── screenshots/              # Before & after portal screenshots
```

---

## Build & Test

Requires **Node.js >= 20**.

```bash
# Build all cross-browser bundles into dist/
npm run build

# Run automated unit and manifest validation tests
npm test

# Create store-ready single-manifest ZIP packages in packages/
npm run package
```

Generated build directories and store packages:
- `dist/chrome` -> `packages/just-ux-enhancer-chrome.zip`
- `dist/edge` -> `packages/just-ux-enhancer-edge.zip`
- `dist/brave` -> `packages/just-ux-enhancer-brave.zip`
- `dist/opera` -> `packages/just-ux-enhancer-opera.zip`
- `dist/firefox` -> `packages/just-ux-enhancer-firefox.zip`

> **Store Upload Note:** Always upload the browser-specific archive from `packages/` (or zip only the contents inside `dist/<browser>/`) so the archive contains exactly one `manifest.json` at its root—do not zip the repository root folder.

---

## Installation Instructions by Browser

### Google Chrome (`dist/chrome` or project root)
1. Run `npm run build` (or use the prebuilt `dist/chrome` folder).
2. Open `chrome://extensions`.
3. Enable **Developer mode** (top-right toggle).
4. Click **Load unpacked** and select `dist/chrome` (or the root `just-ux-enhancer` folder).

### Microsoft Edge (`dist/edge`)
1. Open `edge://extensions`.
2. Enable **Developer mode** (left sidebar or top toggle).
3. Click **Load unpacked** and select `dist/edge`.

### Brave (`dist/brave`)
1. Open `brave://extensions`.
2. Enable **Developer mode**.
3. Click **Load unpacked** and select `dist/brave`.

### Opera (`dist/opera`)
1. Open `opera://extensions`.
2. Enable **Developer mode**.
3. Click **Load unpacked** and select `dist/opera`.

### Mozilla Firefox (`dist/firefox`)
1. Open `about:debugging#/runtime/this-firefox`.
2. Click **Load Temporary Add-on...**.
3. Select `dist/firefox/manifest.json`.
*(For permanent distribution, package `dist/firefox` as a `.zip` / `.xpi` and sign via Mozilla Add-ons.)*

### Safari (Status & Limitations)
- Safari Web Extensions require macOS and Xcode (`xcrun safari-web-extension-converter`) to wrap the WebExtension into a signed `.app` / `.appex` bundle.
- Because this project was built and verified on Windows, **Safari packaging and runtime testing were not performed**, and full Safari compatibility is not claimed without macOS/Xcode verification.

---

## Documentation

- [UX Audit](file:///c:/Users/abd82/Desktop/just-ux-enhancer/docs/UX_AUDIT.md)
- [Design System](file:///c:/Users/abd82/Desktop/just-ux-enhancer/docs/DESIGN_SYSTEM.md)
- [Testing Report](file:///c:/Users/abd82/Desktop/just-ux-enhancer/docs/TESTING_REPORT.md)
