# Selah Design System and Engineering Rules

These rules are permanent and apply to every page, component, modal, dropdown, form, settings screen, and future feature in Selah.

## Brand Identity

Selah is a Christian productivity, planning, reflection, and personal growth application. Every screen must communicate peace, clarity, intention, reflection, organization, faith, and personal growth.

Retain and refine the **Midnight Lavender** identity across both Light and Dark themes. Light and dark themes are designed independently — never by simply inverting colors.

## Color System (Midnight Lavender)

Use only centralized semantic CSS custom properties defined in the design system (`--bg-*`, `--surface-*`, `--text-*`, `--border-*`, `--accent-*`, `--gold-*`, `--status-*`). Never introduce unrelated ad-hoc colors inside individual components.

- Core palette: Deep Plum, Midnight Purple, Soft Lavender, Muted Violet, Warm Ivory, Gentle Cream, Restrained Warm Gold, and calibrated neutral surfaces.
- Semantic tokens must cover: primary actions, secondary actions, backgrounds, elevated surfaces, text, muted text, borders, success, warning, error, notifications, and focus states.
- Do not make every element purple. Use whitespace, neutral surfaces, and typography for hierarchy, reserving lavender and restrained gold for meaningful focal points and actions.

## Typography System

Use a single coherent font family (`Afacad`) with centralized semantic typography tokens:

- Page titles (`--text-page-title`)
- Section headings (`--text-section-heading`)
- Card headings (`--text-card-heading`)
- Body text (`--text-body`)
- Secondary descriptions (`--text-secondary-desc`)
- Form labels (`--text-label`)
- Buttons (`--text-button`)
- Navigation (`--text-nav`)
- Dates and times (`--text-datetime`, `font-variant-numeric: tabular-nums`)
- Small metadata (`--text-meta`)

Never introduce inconsistent font sizes between screens without a deliberate reason.

## Strictly Prohibited Visual Patterns

1. **No tags and pills** — Avoid pill-shaped tag chips (`border-radius: 999px` badges/pills) cluttering rows and headers. Use clean typography, subtle inline text metadata, or restrained rectangular indicators where truly necessary.
2. **No negative letter-spacing** — Never use negative `letter-spacing` values (`letter-spacing < 0`) anywhere in CSS or inline styles.
3. **No excessive italics** — Reserve italics sparingly; avoid italicizing UI labels, empty states, or large blocks of prose.
4. **No Instrument Serif** — Never load or reference Instrument Serif.
5. **No over-detailed interface** — Keep screens calm, scannable, and uncluttered.
6. **No dividers everywhere** — Use spacing and alignment rather than horizontal/vertical divider lines between every item.
7. **No stacked shades and transparencies** — Avoid layering multiple translucent boxes over each other.
8. **No bordered boxes around everything** — Do not wrap every element in a card or bordered box.
9. **No overly detailed diagrams** — Keep any visual summaries clean and minimal.
10. **No code breadcrumbs** — Never display developer-style breadcrumb trails.
11. **No numbered sections** — Do not prefix UI headings with numbers like `1.` or `01`.
12. **No eyebrow labels** — Do not place small decorative eyebrow text above headings.
13. **No dithering** — No dithered textures or noisy grain overlays.
14. **No ASCII images** — Never use ASCII art in UI or empty states.
15. **No squircles** — Use standard, moderate border radii (`6px`, `8px`, `10px`, `12px`).
16. **No all-caps subtitles** — Never use `text-transform: uppercase` for subtitles or section labels.
17. **No full stops in titles** — Page titles, section headings, card headings, and modal titles must not end with a period (`.`).
18. **No gradient backgrounds** — Never use `linear-gradient`, `radial-gradient`, or `conic-gradient` for UI backgrounds, cards, buttons, or banners. Use solid, carefully calibrated surfaces.

## Component and Layout Rules

- **No browser-default controls** — Never use unstyled or OS-native `<select>`, `<input type="time">`, or `<input type="date">` popups. Always use Selah's centralized custom components (`SelahSelect`, `SelahTimePicker`, `SelahDatePicker`, `SelahCheckbox`, `SelahSwitch`, `SelahButton`, `SelahModal`, `SelahConfirmDialog`).
- **One component, one look** — Do not independently restyle buttons, inputs, or dropdowns per page.
- **Purposeful layout variety** — Do not repeat identical card-grid templates on every screen.
- **Restrained elevation** — Avoid heavy drop shadows and excessive rounded corners.
- **Purposeful icons** — Use Lucide icons with consistent stroke width (`1.75`) and sizes (`14px`, `16px`, `18px`, `20px`). Do not add decorative icons without clear functional meaning.
- **No floating decorative objects** — Every visual element must serve a functional purpose.
- **Avoid nested containers** — Keep DOM and visual nesting shallow.
- **Readability first** — Maintain strong WCAG AA contrast in both Light and Dark themes, including over custom and built-in backgrounds (via controlled dimming scrims).

## Architecture and Data Integrity Rules

- **Single source of truth** — SQLite is the source of truth on desktop; shared domain logic lives in `src/shared/` and platform capabilities go through clean adapters.
- **Never lose user data** — Use transactional migrations, pre-migration backups, and non-destructive upgrades.
- **Privacy first** — Keep reflections, journals, and personal reminders local-first. Never log private user content.
- **No fake controls** — Every visible button, filter, toggle, and menu item must be fully wired and tested.
