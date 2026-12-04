# JUST Student Portal — Design System

## 1. Design Principles
- **University Heritage First:** Rooted in JUST's recognizable Navy (`#1A2938` / `#2C3E50`) and Academic Gold (`#EAB308` / `#F0C419`), refined for modern SaaS clarity and reduced eye strain.
- **Logo Untouchability:** The original JUST logo (`just_logo_new_ar.png`, `just_logo_new_en.png`) is never resized, recolored, filtered, cropped, or replaced. Because the PNGs contain white lettering on transparent backgrounds, the top header remains deep JUST Navy in **both** Light and Dark modes.
- **Content-First Readability:** High contrast for grades, schedules, GPA, registration times, and financial balances. Tabular numerals (`font-variant-numeric: tabular-nums`) on numeric/ID cells where supported.
- **Symmetric Bilingual RTL/LTR:** Built with CSS logical properties (`margin-inline`, `padding-inline`, `border-inline-start`, `text-align: start`) so Arabic (`rtl`) and English (`ltr`) mirror cleanly.

---

## 2. Color Tokens

### Brand & Header (Invariant Across Themes)
| Token | Hex | Usage |
|---|---|---|
| `--just-header-bg` | `#162436` | Top header & footer surface (ensures crisp contrast for untouched white JUST logo) |
| `--just-header-border` | `#EAB308` | Subtle 3px gold brand accent line |
| `--just-gold` | `#EAB308` | Primary CTA accent, active indicators |
| `--just-gold-hover` | `#CA8A04` | Primary button hover |
| `--just-gold-soft` | `rgba(234, 179, 8, 0.14)` | Subtle badge/active tint |

### Light Mode (`html.just-ux-theme-light`)
| Token | Value | Usage |
|---|---|---|
| `--just-bg` | `#F4F6F9` | Page canvas |
| `--just-surface` | `#FFFFFF` | Cards, fieldsets, tables, modals |
| `--just-surface-subtle` | `#F8FAFC` | Info bar, table zebra stripe, input rest state |
| `--just-surface-hover` | `#F1F5F9` | Table row hover, secondary hover |
| `--just-sidebar-bg` | `#1E293B` | Sidebar navigation container |
| `--just-sidebar-hover` | `rgba(255, 255, 255, 0.08)` | Sidebar item hover |
| `--just-sidebar-active` | `rgba(234, 179, 8, 0.18)` | Active menu item background |
| `--just-text` | `#0F172A` | Primary body & heading text |
| `--just-text-muted` | `#475569` | Labels, secondary metadata |
| `--just-border` | `#E2E8F0` | Card, input, and table borders |
| `--just-border-strong` | `#CBD5E1` | Input hover / divider borders |
| `--just-link` | `#1D4ED8` | Accessible inline links |
| `--just-notice-bg` | `#FFFBEB` | Notice / alert card background |
| `--just-notice-border` | `#F59E0B` | Notice accent border |
| `--just-notice-text` | `#92400E` | High-contrast warning/notice text |
| `--just-focus-ring` | `rgba(37, 99, 235, 0.28)` | Keyboard `:focus-visible` ring |

### Dark Mode (`html.just-ux-theme-dark`)
| Token | Value | Usage |
|---|---|---|
| `--just-bg` | `#0B1120` | Page canvas |
| `--just-surface` | `#111827` | Cards, fieldsets, tables, modals |
| `--just-surface-subtle` | `#1E293B` | Info bar, table zebra stripe, inputs |
| `--just-surface-hover` | `#263349` | Table row hover |
| `--just-sidebar-bg` | `#0F172A` | Sidebar navigation container |
| `--just-sidebar-hover` | `rgba(255, 255, 255, 0.07)` | Sidebar item hover |
| `--just-sidebar-active` | `rgba(234, 179, 8, 0.20)` | Active menu item background |
| `--just-text` | `#F1F5F9` | Primary text |
| `--just-text-muted` | `#94A3B8` | Secondary labels & metadata |
| `--just-border` | `#293548` | Card & table borders |
| `--just-border-strong` | `#3B4C66` | Input borders |
| `--just-link` | `#60A5FA` | Accessible dark-mode links |
| `--just-notice-bg` | `rgba(245, 158, 11, 0.12)` | Notice card background |
| `--just-notice-border` | `#D97706` | Notice border |
| `--just-notice-text` | `#FCD34D` | High-contrast notice text |
| `--just-focus-ring` | `rgba(234, 179, 8, 0.35)` | Keyboard `:focus-visible` ring |

---

## 3. Typography
- **Arabic Font Stack:** `'Droid Arabic Kufi', 'Noto Sans Arabic', 'Segoe UI', Tahoma, sans-serif` (preserves JUST's loaded `DroidKufiRegular.woff2` / `DroidKufiBold.woff2` while providing clean modern fallbacks).
- **English Font Stack:** `'Inter', 'Segoe UI', system-ui, -apple-system, 'persans', sans-serif`.
- **Scale:**
  - Portal Title (`.site-div`): `1.25rem` (`20px`), `700`
  - Section / Legend Title: `1rem` (`16px`), `700`
  - Card / Sub-heading: `0.9375rem` (`15px`), `600`
  - Body / Table Cells / Form Controls: `0.875rem` (`14px`), `line-height: 1.6`
  - Badges / Metadata / Breadcrumb Hints: `0.75rem` (`12px`), `600`

---

## 4. Spacing, Radii & Elevation
- **Spacing Scale:** `4px`, `8px`, `12px`, `16px`, `20px`, `24px`, `32px`.
- **Border Radius:**
  - `--just-radius-sm`: `6px` (inputs, small badges)
  - `--just-radius-md`: `10px` (buttons, nav items, alerts)
  - `--just-radius-lg`: `14px` (cards, fieldsets, sidebar, modals)
- **Shadows:**
  - `--just-shadow-sm`: `0 1px 2px rgba(15, 23, 42, 0.06)`
  - `--just-shadow-md`: `0 4px 16px rgba(15, 23, 42, 0.08)`
  - `--just-shadow-lg`: `0 16px 40px rgba(15, 23, 42, 0.22)` (modals & mobile drawer)

---

## 5. Component Specifications
- **Buttons:** `min-height: 38px`, `padding: 8px 18px`, `border-radius: 10px`, `font-weight: 600`. Primary buttons use `--just-gold` with `#0F172A` text (high contrast `>9:1`). Inside data tables, action buttons use compact `min-height: 32px` navy/gold pills.
- **Inputs & Selects:** `min-height: 38px`, `padding: 6px 12px`, `text-align: start`, `1px solid var(--just-border-strong)`, `border-radius: 8px`, clear `:focus-visible` ring.
- **Data Tables:** Full-width (`max-width: 100%`), `border-collapse: separate; border-spacing: 0`, rounded header corners, `#1E293B` header with `#F8FAFC` / `#FDE047` text, calm zebra rows (`--just-surface-subtle`), row hover state, `10px 12px` cell padding, and safe horizontal scroll wrappers on top-level non-nested tables.
- **Fieldsets & Legends:** Elevated `--just-surface` card with `16px 20px` padding and `--just-border`; `<legend>` styled as a clean inline section header with subtle gold accent indicator.
- **jQuery UI Modals:** Glossy textures stripped, `max-width: calc(100vw - 24px)`, clean header bar, accessible close button, clear button spacing.
