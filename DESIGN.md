# Design System: Siraj (سراج)

> How to read this file
> - Everything without a marker is **existing**: it is taken from the code (`src/app/globals.css`, `src/components/ui/*`, `src/components/dashboard/*`) and is how the app looks today.
> - **(suggested)** marks patterns borrowed from reference systems (Miro, Cal.com, Airbnb in [awesome-design-md](https://github.com/voltagent/awesome-design-md)). They fill gaps the app doesn't define yet, or settle places where the code is inconsistent. Adopt them when you touch that area, then remove the marker here.
> - Hex values are approximate sRGB conversions of the oklch tokens. **The oklch token in `globals.css` is the source of truth.** Always use the Tailwind token class (`bg-primary`), never the hex.

---

## 1. Visual Theme & Atmosphere

Siraj is a student club platform with a spiritual purpose, and the interface reads that way: **calm, warm, and light**. The canvas is pure white. A single **gold** (`--primary`, ≈ `#F3B610`, the same yellow as the lamp in the logo) carries the brand, both on primary actions and as soft tinted washes (`bg-primary/5`, `from-primary/8`). Neutrals are plain, untinted grays, so the gold is the only source of warmth.

The UI is **Arabic and right-to-left** (`<html lang="ar" dir="rtl">`). Three typefaces have distinct jobs:
- **Kufam** is the display voice: headings, titles, stat numbers.
- **Tajawal** is the body voice: everything else.
- **Amiri** is reserved for sacred text: Quranic verses, hadith and the basmala.

Shapes are **generously rounded**. Hero blocks, cards and dialogs sit at 16–24px corners, chips are full pills, and the marketing activity cards hold a pointed **arch**, a nod to Islamic architecture and to the lamp's niche. Eight-point rosette stars (`Rosette`) are the other decorative motif.

The app has two registers that share one vocabulary:
- **Public site** (`/`, `/courses`, `/sessions`, `/join`): airy, centered, editorial. It has fade-up entrance animations and cards that lift on hover.
- **Dashboard and portal** (`/dashboard/*`, `/portal/*`): denser and tool-like. Every manager page is built from the same blocks: header, toolbar, list or grid, and a form dialog.

**Key characteristics**
- White canvas, one gold accent, untinted neutral grays
- Dark brown-black text on gold (`text-primary-foreground` = `gold-1100`), **never white on gold**
- Kufam headings over Tajawal body, with loose line-height for Arabic
- Large radii (`rounded-2xl` / `rounded-3xl`), pills for chips
- Gold-tinted gradient hero headers on every dashboard page
- Soft resting shadow, gold glow and `-translate-y-1` on hover
- Pastel status pills (emerald / amber / violet / sky / rose / slate)
- Light mode only (see §2, Dark mode)

---

## 2. Color Palette & Roles

### Brand: Gold scale (`--gold-*`, Tailwind `gold-*`)
| Token | ≈ Hex | Role |
|---|---|---|
| `gold-50` | `#FFFDF7` | Lightest wash; `sidebar-primary-foreground` |
| `gold-100` | `#FEFBF1` | Wash |
| `gold-200` | `#FDF3D9` | Wash |
| `gold-300` | `#FCEABB` | Soft fill |
| `gold-400` | `#FADF97` | Soft fill |
| `gold-500` | `#F7D064` | Light accent |
| **`gold-600`** | **`#F3B610`** | **`--primary`**: buttons, active states, links, logo |
| `gold-700` | `#D19C0B` | `--ring` (focus), `--sidebar-primary` |
| `gold-800` | `#8B6707` | Dark gold (gold text on white) |
| `gold-900` | `#805F06` | Dark gold |
| `gold-1000` | `#725506` | Darkest gold |
| `gold-1100` | `#251B02` | **`--primary-foreground`**: text and icons on gold |

> In practice, components use **opacity steps of `primary`** instead of the scale. The common ones: `bg-primary/5`, `/8`, `/10`, `/15`; `border-primary/25`, `/30`, `/40`; `text-primary/35` for faded decorative icons. Keep using these steps for tints.
> Small gold *text* is always `text-gold-800`, which meets 4.5:1 on white and on `bg-primary/5`–`/10` washes: eyebrows, pills, initials tiles, "أنت" (you) markers. `text-primary` (gold-600) is for icons, stars, large display text and link hovers only.

### Neutrals (shadcn base, untinted)
| Token | ≈ Hex | Role |
|---|---|---|
| `background` / `card` / `popover` | `#FFFFFF` | Canvas and surfaces |
| `foreground` | `#0A0A0A` | Primary text |
| `foreground/85`, `/70`, `/65`, `/60` | — | Softened body text (marketing paragraphs, descriptions) |
| `muted` / `accent` | `#F5F5F5` | Subtle fills, hover backgrounds, skeletons |
| `muted/15`, `/30`, `/40` | — | Section and form-section backgrounds |
| `muted-foreground` | `#737373` | Secondary text, labels, placeholders, icons |
| `accent-foreground` | `#171717` | Text on accent hover |
| `border` / `input` | `#E5E5E5` | Every 1px border (often softened to `border-border/70`) |

### Secondary (blue)
| Token | Value | Role |
|---|---|---|
| `secondary-container` | `#D7E1FD` | Secondary button background (e.g. "تسجيل الدخول", log in) |
| `secondary-on-container` | `#04184D` | Secondary button text |
| `secondary` | ≈ `#2784D5` | Blue accent (badges) |

### Semantic / status tones (Tailwind palette)
Used by `StatusBadge`, `FilterOptionButton`, inline notices and course-card corner chips. Each tone has the shape `bg-{tone}-50 text-{tone}-800 ring-1 ring-inset ring-{tone}-200`.

| Tone | Meaning in the app |
|---|---|
| `emerald` | Published, done, success |
| `amber` | Hidden, pending, warning, "left from yesterday" notices |
| `violet` | Restricted / role-gated (e.g. gender-restricted course) |
| `sky` | Scheduled / info / upcoming / live now (a running game) |
| `rose` | Locked / closed |
| `slate` | Neutral / archived |

`destructive` (≈ `#E7000B`) is used for destructive buttons and menu items (`text-destructive hover:bg-destructive/10`).

### Charts
`chart-1` … `chart-5` are the shadcn defaults (orange, teal, slate-blue, yellow, amber). **(suggested)** If you add charts, start the series with `primary` and pick the other series from the status tones, so charts match the badges.

### Dark mode
The `.dark` block in `globals.css` holds **unmodified shadcn defaults**: primary turns gray and the sidebar turns blue. No toggle is wired up and **no component uses `dark:` classes**, so the product is **light-only**.
- Don't add `dark:` classes piecemeal.
- **(suggested)** If dark mode is ever added, first rewrite the `.dark` tokens to keep gold as `--primary` (Miro and Airbnb keep their brand accent in both modes), then audit the hard-coded `slate-*` and `{tone}-50` classes.

---

## 3. Typography Rules

### Families
| Family | Token / class | Weights loaded | Use |
|---|---|---|---|
| **Tajawal** | `font-tajawal` (set on `<body>`) | 200, 300, 400, 500, 700 | All body and UI text (default, no class needed) |
| **Kufam** | `font-kufam` | 400–900 | Headings, dialog/section titles, stat numbers, card titles |
| **Amiri** | `font-amiri` | 400, 700 | Quranic verses, hadith, the basmala and their citations only |

Fonts load from Google Fonts in `src/app/layout.tsx`.

### Hierarchy (from usage)
| Role | Classes |
|---|---|
| Page hero H1 (dashboard) | `font-kufam text-3xl md:text-4xl font-semibold tracking-tight` |
| Public page H1 and section H2 (marketing) | `font-kufam text-3xl md:text-4xl font-semibold tracking-tight` (`DecorativeLines`, `PageMessage`) |
| Dialog title | `font-kufam text-2xl font-semibold` |
| Card title | `font-kufam text-xl font-medium leading-8` (marketing cards up to `md:text-2xl`) |
| Form-section title | `font-kufam text-base leading-tight` |
| Stat number | `font-kufam text-lg` |
| Eyebrow | `text-sm text-gold-800` |
| Body (marketing) | `text-base md:text-lg leading-8 text-foreground/70` |
| Body (app) | `text-sm` (the most used size) |
| Description / hint | `text-sm text-muted-foreground`; hints `text-xs` |
| Label | `text-sm font-medium leading-none` (`Label`) |
| Chip / badge / stat label | `text-xs font-medium`; corner chips `text-[11px]` |
| Verse | `font-amiri text-xl md:text-2xl lg:text-3xl text-foreground/85` + `text-xs font-light text-muted-foreground` citation |

### Principles
- Kufam is the only display face. **Don't use font-bold Tajawal as a heading.**
- Arabic needs room: use `leading-7` / `leading-8` on multi-line text and `line-clamp-2` on card descriptions.
- Weights stay moderate: `font-medium` (most common) and `font-semibold`. `font-bold` is rare.
- Numbers in tables and ranks: `tabular-nums`.
- **(suggested)** Use `tracking-tight` only on Kufam display sizes (≥ `text-2xl`), never on Tajawal body. Arabic letterforms connect, and tightened body tracking hurts legibility.

---

## 4. Component Stylings

### Buttons (`src/components/ui/button.tsx`)
Base: `inline-flex gap-2 rounded-lg font-medium`, `focus-visible:ring-1 ring-ring`, `disabled:opacity-50`, icons `size-4`.

| Variant | Style | Use |
|---|---|---|
| `default` | `bg-primary text-primary-foreground shadow hover:bg-primary/90` | The one primary action per view |
| `secondary` | `bg-secondary-container text-secondary-on-container` | Log in, alternate actions |
| `outline` | `border border-input bg-background hover:bg-accent` | Cancel, icon row actions, filter toggle |
| `ghost` | `hover:bg-accent` | Tertiary ("مسح", clear) |
| `destructive` | `bg-destructive text-destructive-foreground` | Confirm delete |
| `link` | `text-primary underline-offset-4 hover:underline` | Inline |

| Size | Style |
|---|---|
| `default` | `px-5 py-2.5` |
| `sm` | `rounded-md px-4 py-2 text-sm` |
| `lg` | `rounded-xl px-6 py-3 text-lg` |
| `icon` | `h-9 w-9` |

Course-card CTAs use a taller custom button: `h-11 rounded-xl bg-primary text-sm font-medium hover:brightness-110`, paired with an outline twin.

Close / kebab buttons: `rounded-lg p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground`.

### Cards
- **Base `Card`**: `rounded-xl border bg-card shadow`, with `p-6` header, content and footer.
- **Content card (catalog / grid)**: `rounded-3xl border border-border/70 bg-background/80 p-3`, resting shadow `shadow-[0_4px_24px_-16px_color-mix(in_oklch,var(--foreground)_10%,transparent)]`. On hover: `-translate-y-1 border-primary/35` plus the gold glow `shadow-[0_22px_60px_-30px_color-mix(in_oklch,var(--primary)_35%,transparent)]`, `duration-300`. The image inside is `aspect-video rounded-2xl`, scales to `105` on hover, and falls back to a `from-primary/5` gradient with a faded rosette. Corner status chip at `end-3 top-3`.
- **Activity card (marketing, `Activities.tsx`)**: a soft gold tint with the same `border-border/60` as the vision card above it, no shadow, `rounded-3xl`. Kufam title and body text lead; a **small pale arch** (`h-24 w-20`, `lg:h-32 lg:w-28`) stands in the bottom end corner: two pointed-arch layers sharing one base (`fill-primary/10`, `/20`) with a `size-6`–`7` Phosphor icon in `text-gold-800`. Keep it quiet: no solid gold fill and nothing larger, so it never competes with the text. Tints alternate between `gold-100` and `gold-50` so neighbours never match. One column on mobile, two from `sm`. The cards aren't links, so they have no hover effect.
- **Form section** (`FormSection`): `rounded-2xl border border-border/70 bg-muted/15 p-4 sm:p-5`, with a `size-9 rounded-xl bg-primary/10 text-primary` icon tile before the title.
- **Notice**: `rounded-xl border border-{tone}-200 bg-{tone}-50 px-4 py-3 text-sm text-{tone}-900`, leading icon `size-4`, `role="status"`.

### Dashboard page anatomy (every `*-manager.tsx`)
1. **`DashboardHeader`**: `rounded-3xl border border-border/70 bg-linear-to-b from-primary/8 to-transparent px-6 py-8 md:px-10 md:py-10`. Contains an eyebrow, a Kufam H1, a `max-w-lg text-foreground/65` description and the primary action. Detail pages pass `back` (a link to the parent list, in place of the eyebrow) and `badge` (a `StatusBadge` beside the title). They can also pass `media` (a thumbnail or avatar), `meta` (details under the description, e.g. a phone number or a rating) and children (e.g. a search form). Below it, a stat row (`grid-cols-2 sm:grid-cols-3 gap-3`) of `rounded-2xl border border-primary/25 bg-background/70 px-4 py-3` tiles. Tiles can act as filters or switch between a page's sections (`/dashboard/content`); the active one is `border-primary/40 shadow-sm`.
2. **`DashboardToolbar` / `SearchFilterBar`**: search input (`sm:max-w-sm`, leading search icon at `right-3`) plus an outline icon filter button (count bubble `bg-primary`) plus a `LayoutToggle`. The filter panel is a `rounded-2xl shadow-xl p-4` popover containing toggle chips.
3. **List or grid** of rows/cards. Row actions use `ListRowActions`: outline icon buttons at `lg+`, a `KebabMenu` (⋯) below that. The kebab menu is portaled: `rounded-xl border bg-background py-1 shadow-lg`, with `px-3 py-2.5 text-sm` items.
4. **`FormDialog`** for create and edit (see Overlays).

### Segmented controls
`LayoutToggle`: a `rounded-xl border bg-background p-1` track holding `rounded-lg p-2` segments; active segment `bg-primary/15 text-primary`. `segmented-choice-field.tsx` follows the same idea for forms.

### Section headers
`SectionHeader` (`dashboard/section-header.tsx`) heads every section inside a page: title and action on one row at every width, the description under them. The action is one `Button` in the default size (outline unless it is the page's main action); counts go in the description, not beside the button.

### Section tabs
`SectionTabs` + `SectionPanel` (`dashboard/section-tabs.tsx`) split a long page into sections, e.g. a class's lessons, tasks, participants and ratings. The track is `rounded-2xl border bg-background p-1`, sticky under the site header, with equal-width tabs: icon, label and a count pill; active `bg-primary/15 text-gold-800`. On phones the icon sits above the label. Keep the open tab in the URL (`?tab=`) so reloading keeps it. Panels stay mounted, so filters survive switching.

### Forms
- `Input`, `SelectTrigger`: `h-9 rounded-md border border-input bg-transparent px-3 shadow-sm`, `text-base md:text-sm`, `focus-visible:ring-1 ring-ring` (gold-700).
- `Textarea`: same, `min-h-[60px]`.
- `SelectContent`: `rounded-md border shadow-md`. Items are `py-3 rounded-md`, `hover:bg-primary/5`, `focus:bg-primary/10`, checked `bg-primary/15`.
- `Switch`: `h-5 w-9 rounded-full`, on `bg-primary`, off `bg-input`, with an RTL-aware thumb.
- Published / hidden and other either-or choices saved with a form: `SegmentedChoiceField`. Settings that apply at once (e.g. disabling a public page): `Switch`. Don't use bare radio inputs or a native `<select>`.
- `Checkbox`: `size-5 rounded-md`, on `bg-primary` with a dark check, `indeterminate` for a partly selected list. Use it instead of a bare `<input type="checkbox">`.
- `Label` above the field; group related fields in a `FormSection`. Required fields get the red star from `REQUIRED_MARK` (`@/components/ui/label`).
- `Select` items can't have an empty value: use a sentinel such as `"none"` for "no choice".
- **(suggested)** Error text: `text-xs text-destructive` under the field, with `aria-invalid` + `border-destructive` on the input. Submit errors go to a toast (Arabic message from the server action's `error`).

### Badges and chips
There are two components, with different jobs:
- `ui/badge.tsx`: `rounded-md border px-2 py-0.5 text-xs`, variants `default | outline | muted | success | warning | info`.
- `dashboard/status-badge.tsx` (`StatusBadge`, `PublishBadge`): `rounded-full ring-1 ring-inset` pastel pills with an optional icon, sizes `sm | md`, and `iconOnly`.

`StatusBadge` (pill + ring + tone) is the status chip; it matches the filter chips. Phone verification has its own wrapper, `PhoneStatusBadge`; list priorities use `PriorityBadge` / `PriorityIcon` (`dashboard/priority-badge.tsx`). Club tasks have their own in `club-tasks/club-task-badges.tsx`: status, due date, and priority (Phosphor `Minus` for normal, `Control` for medium, `CaretDoubleUp` for high). Use `ui/badge` only for small neutral metadata tags (counts, "جديد" (new), the login provider with its brand icon). Don't create a third style.

### Tables
Standard table (see `games/game-sessions.tsx` and `courses/class-tasks-panel.tsx`):
- Wrapper: `overflow-x-auto rounded-2xl border border-border/70`. Give the table a `min-w-[640px]` so it scrolls horizontally on mobile instead of squashing.
- Header: `bg-muted/40 text-xs font-medium text-muted-foreground`. Use theme tokens instead of `slate-*`.
- Rows: `divide-y divide-border/70`, `hover:bg-muted/30`; cells `px-4 py-3`; numbers `tabular-nums`.
- Alignment: `text-start` for text columns, `text-end` for the actions column (with a `sr-only` header label).
- Selected or highlighted row (e.g. 1st place): `bg-primary/5`, trophy in `text-primary`.
- Row actions are `outline` or `ghost`, never gold.
- Below `md`, prefer switching to the card list (via `LayoutToggle`) over a wide table.

### Scrollable panels
Long lists inside a page (e.g. the course page's participants) get a fixed height and scroll on their own: `relative max-h-[40rem] overflow-y-auto scrollbar-soft`. Keep `relative`: without it, `sr-only` labels in the rows are placed against the page and leave empty space below the footer. Don't add `overscroll-contain` here: at the list's top or bottom the scroll should carry on to the page, otherwise the page feels stuck. Keep `overscroll-contain` for modal bodies only. Add `role="region"`, an Arabic `aria-label` and `tabIndex={0}` so the keyboard can scroll them. `scrollbar-soft` (defined in `globals.css`) is a thin, rounded, gold-tinted thumb on a transparent track, inset from the rounded corners. Use it instead of the browser's default scrollbar.

### Empty states
Use the shared `EmptyState` (`src/components/empty-state.tsx`) for every list, grid or page section with nothing to show. It takes `title`, and optionally `icon`, `description`, `action`, and `size="page"` when it stands in for a page's main content.
- Container: `rounded-2xl border border-dashed border-border`, `py-12` (`py-16` with `size="page"`).
- Icon: pass a Lucide icon for the gold tile (app). Leave it out to get the faded rosette (public pages).
- Action: one `Button size="sm"`. Use the primary variant to create the first item, `outline` for "مسح الفلاتر".
- Copy, in Arabic: say what will appear here and how, e.g. "تظهر هنا فور إضافة مهام لدفعتك." ("They'll appear here as soon as tasks are added to your class."). Distinguish "nothing yet" ("لا دورات بعد") from "no results for these filters" ("لا نتائج"), and give the latter a "مسح الفلاتر" (clear filters) action that resets the search and every filter.
- Inside a dialog or a small panel, a one-line note is enough: `rounded-2xl border border-dashed border-border px-4 py-8 text-center text-sm text-muted-foreground`.

### Message pages
A public page that is only a short message and a next step (log in, 404, "request sent", maintenance) uses `PageMessage` (`src/components/page-message.tsx`): a faded rosette or a picture, the H1, one short description, then the action. Don't build another centered block for these.

### Loading
`Skeleton`: `animate-pulse rounded-md bg-muted`. Route-level `loading.tsx` files (e.g. `portal/tasks/loading.tsx`) render skeletons shaped like the final layout. **(suggested)** Match the skeleton radius to the component it stands in for (`rounded-3xl` for cards, `rounded-2xl` for the header).

### Overlays
- **`FormDialog`**: scrim `bg-foreground/35 backdrop-blur-sm`. A bottom sheet on mobile (`rounded-t-3xl`, `items-end`); a centered card on desktop at `sm:` (`rounded-3xl`, `max-w-md` by default). `shadow-2xl`, `animate-[fade-up_0.25s_ease-out]`, `max-h-[92vh]`. Sticky header (`p-6 sm:p-8`, Kufam `text-2xl` title, X button), scrollable `space-y-4` body, and a sticky footer with **Cancel (outline) and Submit (primary) at equal width (`flex-1`)**. While pending: "جاري الحفظ…" (saving…); body scroll is locked. It is announced as a modal dialog (`role="dialog"`, labelled by its title) and takes focus when it opens. A dialog that isn't one form (e.g. meeting attendees) leaves out `onSubmit`; it can then hold small forms of its own. `media` puts a picture before the title. Escape is built in, so pages don't add their own handler: it closes an open `Select` first, then only the topmost dialog, and does nothing while pending.
- **Confirm delete**: `confirm-delete-modal.tsx`.
- **Popovers / menus**: `rounded-xl`–`rounded-2xl border bg-background shadow-lg`–`shadow-xl`, closed by Escape or an outside click.
- **Toasts**: sonner, `top-center`, `richColors`, `closeButton`, 4s. Neutral toasts take their colors from the tokens through sonner's `--normal-*` variables in `toast-provider.tsx`. Don't set colors in `toastOptions.style`: it overrides the `richColors` success and error tones.

### Navigation
- **Site header**: `fixed top-0 h-[73px] border-b bg-background/80 backdrop-blur-sm`, `max-w-7xl` row: logo `size-10`, centered links (`gap-8 text-base hover:text-primary`, `lg+`), and the user menu (`w-56 rounded-2xl`, when taller than the screen only the dashboard links scroll, while the name and the personal links stay in view; closed by Escape) or a secondary log-in button. Below `lg`, a hamburger opens a full-width panel with a `bg-foreground/20` scrim.
- **Footer**: white, `border-t py-12`, centered logo, link row, social icons (`text-muted-foreground hover:text-primary`), `text-xs` meta line.
- There is **no dashboard sidebar**. The `--sidebar-*` tokens exist but are unused. Dashboard sections are reached from the user menu.

### Icons
- Teams on the join form have fixed icons: `TeamIcon` (`src/components/team-icon.tsx`). Club teams from `/dashboard/teams` carry their own icon and tone: `TeamTile` and `TeamChip` (`src/components/teams/team-mark.tsx`). Never an emoji.
- **Brand marks** (`member-brand-icons.tsx`: 42, Discord, Google) keep their own colors wherever they appear. Their hex values live in that file only.
- **Lucide** is the default in app and dashboard UI: `size-4` in buttons, `size-3`–`3.5` in chips, `size-5` for close and kebab.
- **Phosphor** (`@phosphor-icons/react/ssr`, `weight="fill"`) is used for marketing illustrations (activity tiles).
- Don't mix the two inside one component.

### Motion
- `fade-up` keyframe (opacity plus `translateY(1rem)`): hero items stagger 0.6–0.8s; dialogs and popovers 0.18–0.25s.
- Hover lift: `transition-all duration-300 hover:-translate-y-1`. Image zoom: `duration-500 group-hover:scale-105`.
- Everything else: `transition-colors`.
- Public pages wrap entrance animations and hover lifts in `motion-safe:`. **(suggested)** Do the same in the dashboard when you touch it.

---

## 5. Layout Principles

- **Container**: `mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-8`, under the 73px fixed header (`mt-[73px]`), `min-h-[90vh]`.
- **RTL first**: use logical properties (`ms-`, `me-`, `ps-`, `pe-`, `start-`, `end-`, `text-start`, `text-end`). Physical `left`/`right` appear only where they're deliberate (e.g. the search icon at `right-3` is the RTL start). Mirror directional icons (chevrons, arrows) where needed. The `Switch` uses `rtl:-translate-x-4`.
- **Spacing scale**: Tailwind default (4px). The most used steps are `gap-2`, `gap-3`, `gap-1.5`, `gap-4`, `px-3`/`px-4`/`px-6`, `py-3`, and `space-y-2`/`space-y-3`. Cards use `p-6` (base) or `p-3` plus an inner `px-2` (content cards). Dialogs use `p-6 sm:p-8`.
- **Section rhythm**: marketing sections at `py-24` (hero `pt-24 lg:pt-32`). Dashboard blocks are stacked with `space-y-6`–`8`.
- **Grids**: cards at `grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6 lg:gap-7`. Stat tiles at `grid-cols-2 sm:grid-cols-3 gap-3`. Course cards stay at 3 columns on every wide screen, public and dashboard. Main plus side column at `lg:grid-cols-[minmax(0,1fr)_22rem] gap-6 lg:gap-8`, with a sticky aside at `lg:sticky lg:top-24`. On mobile the aside comes first in the DOM so it shows first.
- **Text measure**: descriptions are capped with `max-w-md` / `max-w-lg` / `max-w-sm`.
- **Overflow**: `min-w-0` on flex and grid children; `overflow-x-clip` on `<html>`.

---

## 6. Depth & Elevation

The UI is mostly flat: borders (`border-border/70`) and tinted fills do most of the work, and shadows stay soft.

| Level | Treatment | Used on |
|---|---|---|
| 0, flat | 1px `border-border/70`, no shadow | Rows, form sections, empty states |
| 1, rest | `shadow-sm` / `shadow`, or the custom `0_4px_24px_-16px` foreground 8–10% | Buttons, inputs, base cards, content cards |
| 2, hover | `-translate-y-1` + `border-primary/35` + gold glow `0_18–22px_60px_-28–30px` primary 28–35% | Interactive content cards |
| 3, floating | `shadow-lg` / `shadow-xl` | Kebab menu, filter panel, mobile nav |
| 4, modal | `shadow-2xl` + `bg-foreground/35 backdrop-blur-sm` scrim | `FormDialog`, confirm dialogs |

Translucent surfaces: the header uses `bg-background/80 backdrop-blur-sm`; cards over decorative backgrounds use `bg-background/60`–`/80`.

**Tinted depth**: hero and header blocks get their lift from `bg-linear-to-b from-primary/8 to-transparent` instead of a shadow.

---

## 7. Do's and Don'ts

### Do
- Use `bg-primary text-primary-foreground` for primary actions: gold with dark brown text.
- Keep **one** primary button per view or dialog. Everything else is outline, ghost or secondary. On a page with several "add" buttons, only the main one is gold (on the course page: "دفعة جديدة").
- Use Kufam for every heading and title, Tajawal for body, and Amiri only for verses and hadith.
- Build every dashboard page from `DashboardHeader` → `DashboardToolbar` → list/grid + `ListRowActions` → `FormDialog` + `FormSection`.
- Tint with primary opacity steps (`/5`, `/8`, `/10`, `/15`, `/25`, `/40`) instead of inventing new colors.
- Use the six status tones through `StatusBadge` / `BADGE_TONE_CLASSES`.
- Use logical (RTL-aware) spacing and positioning.
- Write all user-facing copy in Arabic, including `aria-label`s ("إغلاق" (close), "خيارات" (options), "تصفية" (filter)).
- Give icon-only buttons an `aria-label` and a `title`.
- Reuse the shared `EmptyState` instead of writing a local one. Do the same with the table pattern from §4.

### Don't
- Don't put white text on gold. It fails contrast and is off-brand.
- Don't use gold for small body text on white (small gold text is `gold-800`).
- Don't hard-code hex values or `slate-*` grays in new code. Use `foreground`, `muted`, `muted-foreground` and `border`.
- Don't add `dark:` classes; the app is light-only.
- Don't restyle the solid answer tiles in `games/game-question-preview.tsx`: they imitate the play app players see. They are the one exception to the palette.
- Don't add a second accent color. Blue (`secondary-container`) is only for the secondary button.
- Don't use sharp corners on containers. Nothing larger than a chip goes below `rounded-lg`, and cards and dialogs are `rounded-2xl`/`3xl`.
- Don't use heavy, dark or colored drop shadows. Elevation is soft, and only the hover glow is gold.
- Don't use Amiri or decorative rosettes in data-dense dashboard UI. They belong on public and empty-state surfaces.
- Don't create a third badge style or another one-off modal shell; extend `StatusBadge` or `FormDialog`.

---

## 8. Responsive Behavior

Tailwind default breakpoints. Most adaptations happen at `sm` (640px) and `md` (768px), and navigation changes at `lg` (1024px).

| Breakpoint | Key changes |
|---|---|
| < 640px | Single-column grids. `FormDialog` is a bottom sheet (`rounded-t-3xl`). Toolbar stacks vertically. Stat tiles in 2 columns. Inputs use `text-base`, which prevents iOS zoom. |
| `sm` ≥ 640px | `FormDialog` becomes a centered card. Toolbar becomes one row. Card grid 2 columns. Stat tiles in 3 columns. Container `px-6`. |
| `md` ≥ 768px | Header H1 `text-4xl`, padding `md:px-10 md:py-10`. Header and action side by side. Inputs `text-sm`. |
| `lg` ≥ 1024px | Desktop nav links appear and the hamburger hides. Card grid 3 columns. Row actions become inline icon buttons instead of the kebab. Sticky side column. Container `px-8`. |

### Touch targets
- Existing: icon buttons `h-9 w-9`, header menu button `size-10`, `SelectItem` `py-3`, course CTAs `h-11`, kebab items `py-2.5`.
- **(suggested)** Keep primary tap targets ≥ 40px on mobile (Cal.com's minimum). Where a 36px icon button is the only control in a row, pad its hit area.

### Collapsing strategy
- Grids drop columns; they don't shrink cards.
- Row actions collapse into a kebab menu below `lg`.
- Main/aside layouts stack with the aside first.
- **(suggested)** Tables scroll horizontally inside their rounded wrapper, or switch to the card layout.

---

## 9. Agent Prompt Guide

### Quick reference
- Canvas: `bg-background` (white). Text: `text-foreground`; secondary `text-muted-foreground`.
- Brand: `bg-primary` (gold ≈ `#F3B610`) with `text-primary-foreground` (≈ `#251B02`). Focus ring: `ring-ring` (gold-700).
- Tints: `bg-primary/5`–`/15`, `border-primary/25`–`/40`, hero `bg-linear-to-b from-primary/8 to-transparent`.
- Borders: `border-border/70`. Radii: chips `rounded-full`, buttons `rounded-lg`/`xl`, cards `rounded-2xl`/`3xl`.
- Fonts: `font-kufam` for headings, Tajawal (default) for body, `font-amiri` for verses only.
- Status: `StatusBadge tone="emerald|amber|violet|sky|rose|slate"`.

### Reuse before you build
`Button`, `Input`, `Select`, `Textarea`, `Switch`, `Checkbox`, `Label`, `Badge`, `Skeleton`, `Card` (`@/components/ui/*`); `DashboardHeader`, `DashboardToolbar`, `SearchFilterBar`, `FormDialog`, `FormSection`, `KebabMenu`, `ListRowActions`, `StatusBadge`, `PublishBadge`, `SegmentedChoiceField` (`@/components/dashboard/*`); `SectionHeader`, `SectionTabs`, `EmptyState`, `PageMessage`, `LayoutToggle`, `ConfirmDeleteModal` (`@/components/*`); `PeoplePicker`, `PersonAvatar`, `AvatarStack` (`@/components/teams/*`) to choose and show members.

### Example prompts
- *New dashboard manager:* "Build `/dashboard/<x>` like `members-manager.tsx`: a `DashboardHeader` with Arabic eyebrow, title and description, a gold primary 'إضافة' (add) button, and 3 stat tiles that act as filters. Then a `DashboardToolbar` with search, filter groups using status tones, and a list/grid toggle. Rows show a Kufam title, a `text-sm text-muted-foreground` meta line, a `StatusBadge`, and `ListRowActions` (edit / delete). Create and edit go through a `FormDialog` with `FormSection` groups."
- *Public catalog card:* "A `rounded-3xl border-border/70 bg-background/80 p-3` card with a `rounded-2xl aspect-video` image (fallback `from-primary/5` + faded rosette), a corner `StatusBadge`, a Kufam `text-xl` title, a `line-clamp-2 leading-7 text-foreground/65` description, and the hover lift with the gold glow."
- *Empty state:* "`EmptyState` with a Lucide icon, a short title ('لا لقاءات بعد'), a description of what will appear here, and one `Button size='sm'`. When filters hide everything: title 'لا نتائج' and an outline 'مسح الفلاتر' button."
- *Data table:* "`overflow-x-auto rounded-2xl border border-border/70` wrapper, `min-w-[640px]` table, `bg-muted/40 text-xs text-muted-foreground` header, `divide-y divide-border/70` rows, `px-4 py-3` cells, `text-start`, `tabular-nums` for numbers."

### Checklist before finishing UI work
1. All copy is Arabic, and the layout is correct in RTL (logical classes, mirrored icons).
2. Only theme tokens are used: no hex, no new `slate-*`.
3. Exactly one primary action, with gold and dark text.
4. Headings are Kufam; radii and shadows match §4 and §6.
5. Works at < 640px (bottom sheet, stacked toolbar, kebab menu) and at `lg`.
6. Icon buttons have Arabic `aria-label`s; focus rings are visible.
