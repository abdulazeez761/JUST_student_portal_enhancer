# QA & Cross-Browser Testing Report

## 1. Automated Unit & Build Validation (`npm test`)
Executed after final code edits on **Node.js**:
- `Build outputs exist and reference valid files for root and all target browsers` — **PASS** (`chrome`, `edge`, `brave`, `opera`, `firefox`)
- `JustUxCompat works across callback-based chrome.* and promise-based browser.*` — **PASS**
- `JustUxStorage normalizes and persists settings safely` — **PASS**
- `JustUxTheme resolves system theme and toggles root classes cleanly` — **PASS**
- `JustUxDetector protects JUST logos and JustUxEnhancer normalizes Arabic search` — **PASS**
- `CSS includes login grid, mobile stacking, and OnlineExamSchedule rules` — **PASS**
- `dom-enhancer exports applyEnhancements and destroyEnhancements safely` — **PASS**
- `JustUxStorage normalizes and persists portalData via localStorage` — **PASS**
- `JustUxMarks calculates JUST 4.20 GPA, retaken exclusions, and hypothetical courses` — **PASS** (includes `calculateTargetSemesterGpa` & bilingual honor-roll detection)
- `Popup contains dua reminder and removed features guide page` — **PASS**
- `DOM integration: OrderDocuments, TracePlan, StudentCard, Attendance & English marks_en enhance and restore cleanly` — **PASS**

**Result:** 11 / 11 passed.

---

## 2. Live Authenticated Portal QA (Google Chrome 158.0.8127.37)

Tested against live pages on `https://services.just.edu.jo/stuservices/` by injecting the exact `dist/chrome` CSS and JS enhancer modules on authenticated sessions:

| Check | Page / Scope | Observed Result |
|---|---|---|
| **JUST Logo Integrity (AR)** | `Default.aspx` | `just_logo_new_ar.png` rendered at `366×76`, `filter: none`, `opacity: 1`, crisp against `#162436` header |
| **JUST Logo Integrity (EN)** | `default_en.aspx` | `just_logo_new_en.png` rendered at `449×73`, `filter: none`, `opacity: 1` |
| **Header Alignment & Layout** | `Default.aspx`, `StudentInfo.aspx`, `AcademicPlan.aspx` | `.top-header` starts at `y: 0`, total page height `997px` on `Default.aspx`, footer anchored cleanly |
| **Sidebar Live Search** | `Default.aspx` | Typing `"علامات"` filtered to `التسجيل` -> `كشف العلامات`; clearing restored all `36` visible items |
| **Inline Accordion Order** | `Default.aspx`, `StudentInfo.aspx` | Category `<a>` sits above expanded `.ContainerSubMenu` (`linkRect.bottom <= subRect.top`), zero overlap with `.mainContent` |
| **Quick Access Hub** | `Default.aspx`, `default_en.aspx` | 8 cards generated exclusively from real visible links in `#ctl00_MainMenuOnSeat` |
| **Dark Mode Contrast** | `Default.aspx` | `data-just-ux-theme="dark"`, `body` `#0B1120`, `.NotificationSpan a` readable at `rgb(96, 165, 250)` |
| **Mobile Responsiveness** | `Default.aspx` (`390×844`) | `<meta name="viewport">` injected, `scrollWidth === 390` (`hasHorizontalOverflow: false`), drawer toggles open/closed |
| **Data Tables & Nested Grids** | `Reg/AcademicPlan.aspx` | 2 top-level tables wrapped (0 nested wrappers), nested `#coursesTbl` rows calm white/slate (`hasHarshYellow: false`) |
| **Semantic Status Colors** | `Reg/StudentCard.aspx` | Preserved all 6 legend & row/cell colors (`lightgray`, `lightskyblue`, `LightGreen`, `red`, `Yellow`, `Orange`) in both Light Mode and Dark Mode |
| **Last Registered Courses & Office Hours Popup** | `Reg/lastregisterdcourses.aspx` | Added summary bar + 2-column responsive Course Card Grid (`.just-ux-lastreg-grid`) with cleaned schedules (`–` instead of `**`), delivery badges, View Toggle (`عرض الجدول` / `عرض البطاقات`), safe action delegation for `الغياب` & `الساعات المكتبية`, untouched `إسقاط المواد`, contained `#ctl00_contentPH_gvForms`, and themed `#divOfficeHours` / `#ctl00_contentPH_gvOfficeHours` in Light & Dark Mode with `0` console errors |
| **Attendance Popup (`الغياب`)** | `Popup/Attendance.aspx` | Added `'popup'` route detection, styled `a[onclick*="Attendance.aspx"]` pill button, modernized `#tableDDL`, `#semlbl`, `#stuAttendGV`, and `#print` in Light & Dark Mode with `0` overflow, safe disable restoration, and `0` console errors |
| **Transcript / Marks Dashboard (`كشف العلامات`)** | `Reg/marks.aspx` | Added read-only DOM parser (`marks-enhancer.js`), compact 4 KPI summary cards, SVG Semester+Cumulative GPA trend chart, single-row search + unified all-in-one filter/custom grade-range selector, zero-scroll Split Workspace Grid (`> 1024px`) + non-grid vertical collapsible accordions (`<= 1024px` showing active semester data immediately at top), duplicate-course `"مُعاد / مستبدل"` badges, client-side What-If GPA simulator (JUST 4.20 scale), safe disable restoration, and `0` console errors |
| **Online Exam Schedule & Login Redesign** | `OnlineExamSchedule.aspx`, `login.aspx` | Implemented responsive card summary, table wrappers, 2-column desktop login grid, and mobile stacking; verified via build/unit tests (post-edit live browser re-check was blocked by F5 ASM `"Request Rejected"` on automated DevTools) |
| **Pinned Favorites, Recent Pages (Dashboard), Subpage Header, Collapsible Notices, Plan Filter & Target GPA (`3–21` cr)** | All subpages, `Default.aspx`, `TracePlan.aspx`, `StudentCard.aspx`, `AcademicPlan.aspx`, `marks.aspx`/`marks_en.aspx`, `popup.html` | Verified via packaging build (`npm run package`), Node storage/GPA math unit tests (`3–21` credits), popup dua-reminder check, and automated Node DOM integration suite (`OrderDocuments.aspx` button preservation, `TracePlan.aspx` category filter, `StudentCard.aspx` accordion expand/restore & clean search bar, `Attendance.aspx` popup styling, `marks_en.aspx` LTR & Target Calculator). Live visual reload in browser extension recommended |
| **Forms & Inputs** | `Info/StuAddress.aspx` | Inputs (`41.2px`), selects (`42.8px`), buttons (`43.2px`), focusable, `hasOverflow: false` |
| **English RTL/LTR Mirroring** | `default_en.aspx` | `just-ux-ltr` active, `.Footer_En` computed `direction: ltr` |
| **Safe Disable / Restore** | `Default.aspx` | `destroyEnhancements` removed all `70` injected nodes (`0` left) and restored original inline/CSS layout |
| **Console Errors** | All tested pages | `0` extension JavaScript errors |

---

## 3. Unpacked Extension Runtime Checks Across Browsers

- **Microsoft Edge (`158.0.4370.45`, `dist/edge` via `--load-extension` + CDP):**
  - Background service worker loaded (`src/background/service-worker.js`).
  - Popup (`src/popup/popup.html`) rendered (`"JUST Portal UX Enhancer"`, `v1.0.0`, `"Active"`).
  - Clicking **Dark** in popup persisted across restarts and synced immediately (`data-just-ux-theme="dark"`) to the open portal tab.
- **Mozilla Firefox (`161.0`, `dist/firefox` via WebDriver BiDi `webExtension.install`):**
  - Installed cleanly as `just-ux-enhancer@just.edu.jo.community` (`type: "success"`), validating MV3 `manifest.json`, `background.scripts`, `gecko` settings, and content scripts.
- **Google Chrome (`158.0.8127.37`, `dist/chrome`):**
  - Branded Chrome 137+ disables CLI `--load-extension`, so `dist/chrome` content/CSS behavior was verified directly on live authenticated pages via DevTools and manifest/bundle integrity was verified via `build/build.mjs` and `npm test`. Load unpacked manually via `chrome://extensions` Developer Mode.
- **Brave & Opera (`dist/brave`, `dist/opera`):**
  - Both share the validated Chromium MV3 manifest (`manifest.chromium.json`). Neither browser binary is installed on this test machine, so they were verified at build/manifest validation level rather than launched locally.
- **Apple Safari:**
  - Not packaged or tested (requires macOS and Xcode `safari-web-extension-converter`).

---

## 4. Known Limitations

1. **Public/Headless WAF Behavior:** JUST's server WAF returns `"Request Rejected"` to headless browser User-Agents on `login.aspx` and gates login with Cloudflare Turnstile; normal interactive browsers are unaffected.
2. **Untested Authenticated Post-Submission Mutations:** Read-only verification was performed on forms (`StuAddress.aspx`, `HoursFees.aspx`, `OrderDocuments.aspx`) without mutating student records.
3. **Browser Coverage on Windows:** Chrome, Edge, and Firefox were verified locally; Brave, Opera, and Safari binaries were not present on this machine.

---

## 5. Before & After Screenshots

Saved in [docs/screenshots](file:///c:/Users/abd82/Desktop/just-ux-enhancer/docs/screenshots):
- Dashboard (Arabic): `before-dashboard-ar.png` vs `after-dashboard-ar-light.png` & `after-dashboard-ar-dark.png`
- Dashboard (English): `before-dashboard-en.png` vs `after-dashboard-en-light.png`
- Mobile (`390×844`): `after-mobile-390px.png` & `after-mobile-drawer.png`
- Student Info: `before-student-info.png` vs `after-student-info.png`
- Academic Plan: `before-academic-plan.png` vs `after-academic-plan.png`
- Student Card (Semantic Status Colors): `before-student-card.png` vs `after-student-card-light.png` & `after-student-card-dark.png`
- Student Address Form: `before-address-form.png` vs `after-address-form.png`
