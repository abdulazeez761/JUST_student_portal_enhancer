# UX Audit — JUST Student Services Portal

**Target URL:** `https://services.just.edu.jo/stuservices/Student/Default.aspx`  
**Audit Scope:** Authenticated portal (`Default.aspx`, `default_en.aspx`, `Info/StudentInfo.aspx`, `Info/StuAddress.aspx`, `Schedules/finalExam.aspx`, `Reg/AcademicPlan.aspx`, `Reg/Documents/OrderDocuments.aspx`, `Finance/HoursFees.aspx`) and unauthenticated entry (`login.aspx`).

---

## 1. Current Design Observations

### Visual Identity & Color Palette
- **Primary Brand Colors:** Deep slate navy (`#2C3E50` / `#2D3E50`) for the top header, sidebar, footer, table headers, and login card; bright golden yellow (`#F0C419` / `#F0C514`) for borders, `<legend>` pills, buttons, hover states, and footer top accent.
- **Surfaces & Accents:**
  - Page canvas: `#FFFFFF` (unbounded white space).
  - Student info bar (`.InfoDiv` / `.InfoDiv_En`): `#EDEFF4` with `#4D565F` bottom border.
  - Notification boxes (`.NotificationSpan`): `#E7E8EA` background, `#F0C419` border, `#FF0000` default text (overridden inline on some boxes), `#3333CC` links.
  - Data tables (`table[id^="ctl00_"]`): `#2C3E50` header with `#F0C419` text, `#FFD86C` saturated yellow even rows, `#FCF6E7` warm cream odd rows.
  - Form inputs: `#ECF0F1` background with `#F0C419` border.
  - jQuery UI dialogs: `#FCF6E7` body with dated glossy PNG textures (`ui-bg_gloss-wave_35_2C3E50`, `ui-bg_glass_100_F0C419`).

### Typography & Hierarchy
- **Arabic:** `"droid arabic kufi"` (loaded from JUST's `PortalStyles/2019/fonts/kufi/kufi.css`), `"Hacen_Tunisia"` in footer (`13px`), `"tahoma"` fallback in sidebar container, `"Times New Roman"` on unstyled `body`.
- **English (`*_En`):** `"persans"` local TTF font.
- **Hierarchy:** Main content body text is `10pt` (`~13.3px`), page/section titles rely on `<legend>` badges (`10pt–11pt` bold inside `#F0C419` boxes) rather than semantic headings (`<h1>`–`<h3>`), and `<title>` is `"Untitled Page"` on several routes (`Default.aspx`, `StudentInfo.aspx`, `AcademicPlan.aspx`).

### Layout & Structure
- Legacy ASP.NET WebForms table/float layout with zero semantic landmarks (`<header>`, `<nav>`, `<main>`, `<aside>`, `<footer>` are all `<div>`s).
- Outer wrapper enforces inline `min-width: 1200px` with **no `<meta name="viewport">`**.
- Header (`.top-header`) holds the untouched JUST logo (`just_logo_new_ar.png` at `366×76` or `just_logo_new_en.png` at `449×73`), `.site-div` title, and language postback toggle (`#ctl00_lbLanguage`).
- Sidebar (`.menuDiv` / `.menuDiv_En`) is fixed at `240px` width using `float: right` (RTL) or `float: left` (LTR), while `.mainContent` / `.mainContent_En` offsets by `270px` margin.

---

## 2. Main Usability Problems

1. **Zero Mobile & Tablet Responsiveness (Critical):**
   - Inline `min-width: 1200px` + missing `<meta name="viewport">` forces mobile browsers (`390×844`) to shrink the entire desktop site into a tiny unreadable canvas, and `800px` jQuery UI dialogs overflow/obscure the viewport.
2. **Overwhelming, Unsearchable Navigation (High):**
   - `#ctl00_MainMenuOnSeat` renders 35 visible top-level items in a single flat list with `30px` row height, no search/filter, no grouping, and no active-page highlight.
   - Submenus (`.ContainerSubMenu`) open via click as `position: absolute` floating panels (`280px` wide) directly over `.mainContent`, obscuring content and requiring manual click-away.
3. **Weak Dashboard & Information Hierarchy (High):**
   - `Default.aspx` displays only two plain `.NotificationSpan` boxes in a largely empty viewport while opening two blocking modal dialogs (`#DivUpdatePhoneAndEmailInfo`, `#divMoheSurvey`) immediately on load.
   - Important student context in `.InfoDiv` (name, ID, academic level, registration appointment) sits in a cramped `60px` gray strip with no visual hierarchy.
4. **Harsh Table Contrast & Poor Scannability (Medium-High):**
   - Alternating `#FFD86C` saturated yellow and `#FCF6E7` rows (seen in `AcademicPlan.aspx`) create visual fatigue, low contrast with links/controls, and no horizontal overflow handling on narrow screens.
   - Key-value pages like `Info/StudentInfo.aspx` use a 5-column layout table with empty spacer cells and inconsistent row widths.
5. **Dated Form Ergonomics & Missing Interaction States (Medium):**
   - Inputs use `text-align: center` (awkward for addresses, emails, and Arabic/English text), tight `25px` height, harsh `#F0C419` borders, and no `:focus-visible` ring.
   - Submit buttons use heavy drop shadows (`1px 1px 7px #333`), inconsistent widths, and minimal hover/active differentiation.
   - On `login.aspx`, `.LoginDiv` has a fixed `height: 300px`, leaving little breathing room around the Cloudflare Turnstile widget.
6. **Accessibility & Bilingual Quirks (Medium):**
   - Missing `<meta name="viewport">`, missing skip-to-content link, missing `:focus-visible` outlines, red `#FF0000` notice text on gray `#E7E8EA` background (suboptimal contrast), and `.Footer_En` retains `direction: rtl` in `StyleSheet.css`.
   - Language icon in English mode (`ar_lang_icon.png`) still carries `alt="English"`.

---

## 3. Recommended Improvements

1. **Responsive Layout Shell:** Inject `<meta name="viewport">` (when absent), override `min-width: 1200px`, convert `.menuDiv` into a slide-in drawer below `960px`, and constrain `.ui-dialog` to `calc(100vw - 24px)`.
2. **Modernized Navigation Sidebar:** Add real-time bilingual search/filtering across top-level and submenu items, highlight the current route and auto-open its parent category, convert floating `.ContainerSubMenu` flyouts into smooth inline accordion lists, and add crisp category icons while preserving all original `href` and ASP.NET links.
3. **Elevated JUST Brand Design System (Light & Dark Modes):** Keep the dark JUST Navy top header so the original untouched white-text JUST logo (`just_logo_new_ar.png` / `just_logo_new_en.png`) retains maximum contrast and brand fidelity; modernize surfaces, cards, typography, spacing, and borders below the header with Light Mode and Dark Mode support.
4. **Student-Friendly Dashboard Hub (`Default.aspx` / `default_en.aspx`):** Add a non-fabricated Quick Services grid built dynamically from the student's actual visible sidebar links plus clean visual presentation of the student's real InfoBar summary and announcements.
5. **Readable Tables, Fieldsets, and Forms:** Replace `#FFD86C` zebra rows with calm neutral striping, generous padding, hover highlights, and safe responsive wrappers; convert `fieldset` + `legend` into clean elevated cards; fix input height, `text-align: start`, and clear `:focus-visible` rings; ensure `login.aspx` `.LoginDiv` grows cleanly with Turnstile.
6. **Reversible, Safe Architecture:** Scope all styles under `html.just-ux-enabled` and tag all added helper nodes so disabling the extension immediately restores the original portal appearance with zero interference to ASP.NET `__doPostBack`, ViewState, authentication, or records.

---

## 4. Prioritized List of Changes

| Priority | Area | Change | Impact |
|---|---|---|---|
| **P0** | Brand & Safety | Lock JUST logo (`just_logo_new_ar.png` / `just_logo_new_en.png`) against any style/filter/DOM modification; keep navy header backdrop | Preserves university identity & prevents breaking changes |
| **P0** | Responsiveness | Override `1200px` min-width, inject viewport meta, add mobile sidebar drawer, bound jQuery UI modal widths | Fixes broken mobile/tablet usability |
| **P1** | Navigation | Add sidebar live search, active route highlight, inline accordion submenus, and category icons | Solves primary student findability pain point |
| **P1** | Visual System | Apply Light/Dark CSS custom properties, typography hierarchy, InfoBar pills, and clean card styling for `fieldset` / `.NotificationSpan` | Transforms dated portal into modern SaaS/university UX |
| **P1** | Tables & Forms | Calm table striping, cell padding, responsive `StudentInfo` grid feel, `text-align: start` inputs, `:focus-visible` rings, responsive `.LoginDiv` | Improves daily academic & form workflows |
| **P2** | Dashboard Hub | Add Quick Access service cards on `Default.aspx` / `default_en.aspx` sourced strictly from existing menu links | Reduces clicks to common services without fake data |
| **P2** | Accessibility | Add skip-to-content link, improve contrast on notice text, fix `.Footer_En` direction, keyboard focus states | Improves WCAG compliance & keyboard navigation |
