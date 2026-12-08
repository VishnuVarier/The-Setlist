# FILE: docs/DESIGN.md

# PURPOSE: Design reference for The-Setlist: where every visual style lives and how to change it.

This guide lists every stylesheet in the app, what each class styles on screen, and which values you can change. You can restyle the whole site by editing CSS files only; no TypeScript changes are needed.

---

## 1. How styling works

| Layer                | File                                       | What it controls                                                                                                                                                                                              |
| -------------------- | ------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Design tokens**    | `client/src/styles.css` (top of the file)  | Every colour, shadow colour and animation speed, for both light and dark mode.                                                                                                                                |
| **Global styles**    | `client/src/styles.css` (rest of the file) | Base elements (`body`, `button`, `input`, `label`, `form`, `a`), the white page card, messages, shared helper classes, button variants and the global hover/press/focus animations.                           |
| **Component styles** | `client/src/app/**/<name>.css`             | One file per screen or component, for example `bands.css` for the Bands page. These styles are **scoped**: a class in `bands.css` only affects the Bands page, even if another page uses the same class name. |

**Rules of thumb**

- **Colours:** change them only in the token blocks. Component files use `var(--token-name)` and never raw hex codes.
- **Dark mode:** comes from the `[data-theme='dark']` block and the `prefers-color-scheme: dark` block. Both list the same tokens with dark values, so **keep the two blocks identical** when you edit dark colours.
- **Text size:** the Settings page sets the root font size to 14px (Small), 16px (Medium) or 18px (Large). Anything sized in `rem` scales with it, so prefer `rem` over `px` for text and spacing.
- **Fonts:** bundled in `client/src/assets/fonts/` (OFL licences beside them) and loaded by `@font-face` in `styles.css`: Manrope 400–700 (`--font-sans`) for all text and controls; Fraunces 500/600 (`--font-display`, class `.display-title`) only for the "Bands" title, the band name on the band page and the setlist name on the setlist page; Limelight 400 (`--font-wordmark`, class `.wordmark`) only for the "The Setlist" wordmark in the header and on the sign-in page. Chord sheets use the system monospace (`--font-mono`). Never load fonts, icons or animation libraries from a CDN.
- **Specificity:** component styles beat global styles for the same selector, because Angular adds a hidden attribute to each one. The global hover rules use `button:hover:not(:disabled)` so they still apply on top of component colours.

---

## 2. Design tokens (`client/src/styles.css`)

### 2.1 Colours

True neutral greys (no tint) with two accents: coral for main actions, teal for outline (secondary) buttons. Red (danger) and amber (warning) are unchanged. Light / dark values:

| Token                                                                                             | Light                             | Dark                              | Used for                                                                                                                 |
| ------------------------------------------------------------------------------------------------- | --------------------------------- | --------------------------------- | ------------------------------------------------------------------------------------------------------------------------ |
| `--color-bg` / `--color-surface`                                                                  | `#f5f6f7` / `#ffffff`             | `#101214` / `#1a1d20`             | Page background / cards, dialogs, inputs                                                                                 |
| `--color-text` / `--color-text-muted`                                                             | `#15181b` / `#6b7074`             | `#eceeef` / `#9b9fa3`             | Main text / meta lines, hints, notes                                                                                     |
| `--color-subtle` / `--color-border-strong`                                                        | `#e1e4e7` / `#c5cacf`             | `#2b2f33` / `#41464b`             | Borders and hovers / input borders                                                                                       |
| `--color-primary` / `-hover` / `--color-on-primary`                                               | `#ff7a59` / `#ff6242` / `#15181b` | `#ff7a59` / `#ff6242` / `#101214` | Coral main buttons, active underlines / text on them                                                                     |
| `--color-primary-text`, `--color-link`                                                            | `#c2410c`                         | `#ff7a59`                         | Coral text, links and the focus ring (darker in light mode for contrast)                                                 |
| `--color-secondary` / `--color-secondary-text` / `--color-secondary-soft`                         | `#2dd4bf` / `#0d9488` / `#e6f7f5` | `#2dd4bf` / `#2dd4bf` / `#12302c` | Teal outline buttons: fill / text and border / hover                                                                     |
| `--color-accent-soft` / `-hover` / `--color-accent-border`                                        | `#fff1ec` / `#ffe3d9` / `#ffc2ad` | `#2a201c` / `#352620` / `#7a3f2e` | Hovered rows and cards, selected settings section                                                                        |
| `--color-header` / `--color-on-header`                                                            | `#15181b` / `#ffffff`             | `#0b0c0e` / `#eceeef`             | Header bar                                                                                                               |
| `--color-on-danger`                                                                               | `#ffffff`                         | `#0b1f1e`                         | Text on red delete buttons (kept as before)                                                                              |
| `--color-danger*`, `--color-warning-*`, `--color-success-*`, `--color-error-*`, `--color-badge-*` | see `styles.css`                  | see `styles.css`                  | Unchanged: delete buttons, warnings, messages, role badges (`--color-badge-member-bg` keeps the Member badge's old tint) |

### 2.1b Background pattern

`--pattern` (small squares in the border grey `#2B2F33`, inline SVG, no download) is drawn on every page by `body::before`, a fixed layer behind all content. `--pattern-strength` sets its visibility: 0.06 in light mode, 0.4 in dark mode. The song page and Settings set `--pattern-scale: 0.5` (via `body:has(...)`) so they read fainter. Cards, forms and dialogs have solid backgrounds, so the pattern never lowers text contrast. To tune it, change `--pattern-strength` in the three token blocks.

### 2.2 Shadows and overlays

Shadows are only used on things that float: the account menu, dialogs and the song picker. Cards and pages use a thin border instead. `--shadow-color`, `--shadow-color-strong`, `--color-backdrop`, `--color-logo`.

### 2.3 Scales

| Tokens                                                            | Values                                         | Use                                                                 |
| ----------------------------------------------------------------- | ---------------------------------------------- | ------------------------------------------------------------------- |
| `--font-sans`, `--font-display`, `--font-wordmark`, `--font-mono` | Manrope, Fraunces, Limelight, system monospace | All text / page titles only / the wordmark only / chord sheets      |
| `--text-sm` … `--text-2xl`                                        | 0.875, 1, 1.125, 1.375, 1.75rem                | Meta text … page titles (h2)                                        |
| `--space-1` … `--space-6`                                         | 0.25, 0.5, 0.75, 1, 1.5, 2rem                  | All margins, padding and gaps                                       |
| `--radius-sm` / `-md` / `-lg`                                     | 8 / 10 / 14px                                  | Buttons and inputs / inner boxes and list rows / page card, dialogs |
| `--tap`                                                           | 44px                                           | Minimum height (and width for icon buttons) of every control        |
| `--motion-fast`, `--motion-normal`, `--motion-ease`               | 80ms, 80ms, linear                             | Colour, border and opacity changes only                             |

Users whose device asks for reduced motion (`prefers-reduced-motion: reduce`) get near-instant transitions automatically.

Breakpoints: 768px (tablet: smaller page padding, Settings stacks) and 480px (phone: single column, form buttons fill the row).

---

## 3. Global styles and shared classes (`client/src/styles.css`)

| Selector                       | Styles                                                                                                                                                         | Notes                                                                                                                            |
| ------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------- |
| `*`                            | `box-sizing: border-box`                                                                                                                                       | Applies to everything.                                                                                                           |
| `body`                         | Font family, text colour, page background                                                                                                                      | Change the font here.                                                                                                            |
| `button`                       | Blue pill: padding `0.6rem 0.9rem`, radius 6px, primary colours, no border                                                                                     | Every button starts from this.                                                                                                   |
| `button.secondary`             | Grey background, normal text colour                                                                                                                            | Cancel, Decline and similar.                                                                                                     |
| `button.danger`                | Red background, white text                                                                                                                                     | Delete, Remove and similar.                                                                                                      |
| `button:disabled`              | 55% opacity, "not allowed" cursor                                                                                                                              |                                                                                                                                  |
| `label`                        | `display: grid` with a 0.35rem gap and 0.7rem vertical margin                                                                                                  | Puts the label text above its input.                                                                                             |
| `input, select, textarea`      | 1px strong border, radius 5px, padding 0.55rem, surface background                                                                                             |                                                                                                                                  |
| `form`                         | `display: grid`, 0.5rem gap                                                                                                                                    | Fields stack vertically.                                                                                                         |
| `form > button`                | `justify-self: start`                                                                                                                                          | Buttons in forms keep their natural width.                                                                                       |
| `a`                            | Link colour, bold, no underline (underline on hover)                                                                                                           |                                                                                                                                  |
| `.page-card`                   | The white centred card on most pages: max 760px, padding 1.5rem, radius 12px, shadow                                                                           |                                                                                                                                  |
| `.page-card ul` / `li`         | No bullets, 0.55rem spacing                                                                                                                                    |                                                                                                                                  |
| `.page-card li > a`            | Song titles in lists: full-width soft-blue box with a border                                                                                                   | Hover darkens the box.                                                                                                           |
| `.success` / `.error`          | Green / red message boxes, shown at once                                                                                                                       |                                                                                                                                  |
| `.button-link`                 | A link that looks like a primary button ("Add song", "Add setlist")                                                                                            |                                                                                                                                  |
| `.field-row`                   | A row of fields that wraps on small screens (each at least 140px)                                                                                              | Key + Major/minor; Tempo + Time signature + Duration.                                                                            |
| `.duration-field`              | Wrapper that gives the duration input a place in a `.field-row`                                                                                                | Add song page.                                                                                                                   |
| `.back-link`                   | "← Back to bands" / "← Back" above a page heading                                                                                                              | Inline block, small bottom margin.                                                                                               |
| `.info-card`                   | Bordered box that groups related content inside a page card (song overview, performers, song information, views; setlist overview, details, performers, songs) | Subtle border, radius 10px, padding `1rem 1.25rem`, surface background, 1rem bottom margin; its first heading has no top margin. |
| `.card-title-row`              | A card heading with its buttons on the right (setlist name + Edit / Delete, song title + Edit song)                                                            | Wrapping flex row, space-between; buttons drop under the heading on narrow screens. Heading inside has no margin.                |
| `.card-title-actions`          | The button group on the right of a `.card-title-row`                                                                                                           | Wrapping flex row, 0.5rem gap.                                                                                                   |
| `.search-box`, `.search-clear` | Search box with a × clear button inside its right edge (song picker, band Songs tab)                                                                           | Clear button is absolutely positioned, transparent, subtle background on hover.                                                  |
| `input[type='number']`         | Any number input                                                                                                                                               | Spinner arrows hidden in every browser.                                                                                          |
| `.form-actions`                | A wrapping row of buttons with a 0.5rem gap                                                                                                                    | Save / Cancel / Delete rows.                                                                                                     |

**Global interaction animations**, applied to every `button`, `.button-link`, `a`, `input`, `select` and `textarea`:

- **Buttons:** solid coral for main actions (plain `button`, `.button-link`), teal outline for `button.secondary`, red for `button.danger`.
- **Hover:** buttons get a deeper colour (no movement). Fields get a teal border.
- **Press:** buttons dim slightly (opacity).
- **Keyboard focus:** a solid 2px teal outline, 2px away from the control.

---

## 4. Screens and components

### 4.1 Header and account menu (`client/src/app/app.css`, markup in `app.html`)

| Class                                 | Element                                                 | Key styles                                                                                                                                                                                       |
| ------------------------------------- | ------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `.site-header`                        | The dark bar at the top                                 | Flex row, space-between: "The-Setlist" on the left, account menu on the right. No other links (band navigation lives in the band page tabs, 4.14).                                               |
| `.site-title`, `.site-title a`        | "The-Setlist" (links to the band list)                  | 1.35rem, header text colour.                                                                                                                                                                     |
| `.options-menu`                       | Menu wrapper                                            | Positions the panel.                                                                                                                                                                             |
| `.options-button`, `.user-icon`       | The button showing a person icon, the user's name and ▾ | Primary blue background (`--color-primary-hover` on hover), white text, max 14rem, inline-flex so the icon and badge sit beside the name. The icon is an inline SVG filled with the text colour. |
| `.invite-badge`                       | Pending-invitation count on the account button          | Red pill (`--color-danger`), 0.75rem bold white text.                                                                                                                                            |
| `.options-panel`                      | The dropdown                                            | Surface card, radius 8px, strong shadow, slides down (`menu-in`).                                                                                                                                |
| `.options-panel button`, `.menu-link` | "Settings", "Log out"                                   | Transparent; hover uses `--color-subtle`.                                                                                                                                                        |
| `main`                                | Page area                                               | 1rem side padding.                                                                                                                                                                               |

The header is hidden on the sign-in page.

### 4.2 Sign-in / register (`client/src/app/features/auth/auth.css`)

| Class          | Element                                           | Key styles                                                                                                                                                                   |
| -------------- | ------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `.auth-page`   | Full-screen wrapper                               | Flex column, centred vertically and horizontally, 1.25rem gap.                                                                                                               |
| `.logo-card`   | "The Setlist" logo placeholder                    | Max 400px, 2rem bold text in `--color-logo` with `--logo-shadow-color` text shadow, white card. **Replace its text with an `<img>` in `auth.html` when a real logo exists.** |
| `.auth-card`   | The form card                                     | Max 400px, padding 1.5rem, radius 12px, card shadow.                                                                                                                         |
| `.auth-submit` | "Sign in" / "Register"                            | Full width.                                                                                                                                                                  |
| `.auth-switch` | "Create an account" / "I already have an account" | Full width, grey, 0.75rem above.                                                                                                                                             |

### 4.3 Bands page (`client/src/app/features/bands/bands.css`)

| Class                                  | Element                                                            | Key styles                                                                                                                   |
| -------------------------------------- | ------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------- |
| `.page-title`                          | "Bands" heading                                                    | Centred.                                                                                                                     |
| `.invitations`                         | Yellow "Invitations" box (only when you have invites)              | Warning tokens, radius 10px.                                                                                                 |
| `.band-grid`                           | Grid of band cards                                                 | `repeat(auto-fit, minmax(220px, 1fr))`, 1rem gap, 1.5rem bottom margin.                                                      |
| `.band-card`                           | One band; clicking it opens the band on its Setlists tab           | Soft-blue background and border, radius 10px, padding 1rem, pointer cursor, centred text; band name 1.35rem. Lifts on hover. |
| `.band-card img`, `.photo-placeholder` | Band photo or ♪ placeholder                                        | Square, max 220px, radius 7px. The placeholder uses `--color-border-strong` and a 3rem ♪.                                    |
| `.card-members`                        | List of member names, centred under the band name                  | No indent.                                                                                                                   |
| `.new-band`, `.band-edit-panel`        | "New band" card shown by "Add band" (name, photo, Create / Cancel) | Spans the full grid row, no hover change; the inner panel has a top divider.                                                 |

Band editing (members, invitations, name, photo, instruments, delete) has moved to the band page tabs (4.14–4.16).

### 4.4 Setlists list (`client/src/app/features/setlists/setlists.css`)

| Class           | Element                                     | Key styles                                                                                                                                              |
| --------------- | ------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `.setlist-card` | One setlist; **the whole card is the link** | Block link with normal text colour and no underline. Subtle border, radius 8px, padding `0.75rem 1rem`. Lifts on hover and turns `--color-accent-soft`. |
| `.card-title`   | Setlist name as a heading (not a link)      | 1.15rem, text colour.                                                                                                                                   |

"Add setlist" uses the global `.button-link`.

### 4.5 Add setlist (`client/src/app/features/setlists/setlist-create.css`)

| Class                   | Element                   | Key styles                 |
| ----------------------- | ------------------------- | -------------------------- |
| `.member-choices`       | "Performers" checkbox box | Subtle border, radius 8px. |
| `.member-choices label` | One checkbox row          | Block.                     |

### 4.6 Setlist page (`client/src/app/features/setlists/setlist-detail.css`)

| Class                                  | Element                                                                                                                                                   | Key styles                                                                                                                             |
| -------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------- |
| `.detail-back` (+ global `.back-link`) | The single "← <band> setlists" link above the setlist                                                                                                     | Own line (block, fit-content width), 0.75rem space below so it never touches the overview card.                                        |
| `.page-card ol`, `.page-card li`       | Numbered song list                                                                                                                                        | 1.5rem indent, 0.7rem spacing.                                                                                                         |
| `.song-card`                           | One song; **the whole card is the link**                                                                                                                  | Block link with normal text colour, transparent background, subtle border, radius 8px. Lifts on hover and turns `--color-accent-soft`. |
| `.card-title`                          | Song title as a heading (not a link)                                                                                                                      | 1.15rem, text colour.                                                                                                                  |
| `.song-card-link`, `.card-title`       | Read mode: the whole song card is the link; the title is a bold 1.05rem heading                                                                           | Normal text colour, no underline; hover `--color-accent-soft`.                                                                         |
| `.info-card` (global)                  | Overview card (name, Edit / Delete top right, details line, "Performers: …"), plus Details / Performers / Songs cards in edit mode and Songs in read mode | See section 3. Read mode has no separate Performers card.                                                                              |
| `.name-field`                          | Name box in the Details card (shares a line with Date; Venue is below)                                                                                    | About twice as wide as Date; wraps on phones.                                                                                          |
| `.song-buttons`                        | ↑ / ↓ (change running order) / Remove under a song while editing                                                                                          | Wrapping flex row, 0.5rem gap.                                                                                                         |
| `app-song-picker` (`song-picker.css`)  | "Add songs" dialog: `.picker-backdrop`, `.picker`, `.picker-row`, `.picker-badge` (order number), `.picker-chip` ("Added")                                | Max 640px wide and 85vh tall, list scrolls; full screen below 700px.                                                                   |
| `.song-meta`                           | "Artist · Key: G · 3 min 0 sec · performers"                                                                                                              | 0.85rem, muted.                                                                                                                        |
| `.page-card li button`                 | Edit-mode ↑ / ↓ / Remove buttons                                                                                                                          | Small padding `0.35rem 0.6rem`.                                                                                                        |
| `.card-title-row` (global)             | "Edit" / "Delete" at the top right of the overview card                                                                                                   | See section 3.                                                                                                                         |
| `.detail-actions`                      | Save / Cancel row in edit mode                                                                                                                            | Flex, 0.5rem gap.                                                                                                                      |
| `.member-choice`                       | Performer checkbox in edit mode                                                                                                                           | Block.                                                                                                                                 |
| `.hint`                                | "Who is playing this setlist?"                                                                                                                            | 0.85rem, muted.                                                                                                                        |

### 4.7 Songs list (`client/src/app/features/songs/song-list/song-list.css`)

| Class        | Element                                      | Key styles                                 |
| ------------ | -------------------------------------------- | ------------------------------------------ |
| `.song-list` | The list                                     | No bullets, no padding.                    |
| `.song-card` | One song                                     | Subtle border, radius 8px. Lifts on hover. |
| `.song-meta` | "Artist · Key: G · 3 min 0 sec · performers" | 0.85rem, muted.                            |

### 4.8 Add song (`client/src/app/features/songs/song-editor/song-editor.css`)

| Class         | Element                                                                    | Key styles        |
| ------------- | -------------------------------------------------------------------------- | ----------------- |
| `.lineup-row` | One performer row (member, instrument, Remove); now global in `styles.css` | Flex, 0.5rem gap. |

Key and Tempo / Time signature / Duration use the global `.field-row`. Tempo is a digits-only text box. Duration is the shared duration input (section 4.12).

### 4.9 Song page (`client/src/app/features/songs/song-view/song-view.css`)

| Class                                         | Element                                                                                                               | Key styles                                                                                                                                                          |
| --------------------------------------------- | --------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `.edit-actions`                               | "Edit view" / Save / Cancel / Delete rows                                                                             | Wrapping flex row, 0.5rem gap between buttons, 1em vertical margin.                                                                                                 |
| `.card-title-row` (global)                    | Song title with "Edit" beside it, at the top of the details card                                                      | See section 3.                                                                                                                                                      |
| `.info-card` (global), `.views-card`          | One song card (title, details, Performers); Notations sit in their own card below                                     | See section 3.                                                                                                                                                      |
| `.performers`, `.performers summary`          | Read mode: "Performers (3)" fold-open list (`<details>`) under the artist · key · duration line                       | 0.75rem vertical margin; bold summary with a pointer cursor.                                                                                                        |
| `.add-to-setlist`                             | "Add to setlist" dropdown + button (song's own page, Edit mode; transpose shows only inside a setlist)                | Wrapping flex row aligned to the bottom, 0.5rem gap.                                                                                                                |
| `.performers-heading`, `.performer-list`      | "Performers" heading (Edit mode) and the bulleted performer names                                                     | Heading 1.25rem top margin; list has disc bullets, 1.25rem indent.                                                                                                  |
| `.lineup-row` (global)                        | Edit mode performer rows: member dropdown, instrument dropdown, Remove (same as Add song)                             | Wrapping flex row, 0.5rem gap; dropdowns at least 140px.                                                                                                            |
| `.notations-title`                            | "Notations" heading                                                                                                   | Centred.                                                                                                                                                            |
| `.view-tabs`, `.view-tab`, `.view-tab.active` | Tab strip of instruments (Guitar, Flute…)                                                                             | Flex row with a bottom border. Inactive tabs: transparent, muted text. Active tab: surface background, primary text, bordered on three sides so it joins the panel. |
| `.instrument-view`                            | The open tab's panel (no "Instrument — Type" heading)                                                                 | 1rem padding, border on three sides, rounded bottom corners.                                                                                                        |
| `.tab-panel-top`                              | Top row inside the tab: capo on the left, Edit view / Save / Cancel on the right                                      | Wrapping flex row, space-between, 1rem bottom margin.                                                                                                               |
| `.capo-note`, `.capo-field`, `.tone-field`    | Guitar views: "Capo: 5 · Tone: Clean" / "No Capo"; in Edit view a Capo number box (0–11) and a Tone text box below it | Note bold; capo label and box side by side (box 5rem); tone box full width.                                                                                         |
| `.song-section`                               | One section (heading, music, notes)                                                                                   | 1.5em bottom margin.                                                                                                                                                |
| `.section-heading`                            | "Verse:"                                                                                                              | Bold, no margin.                                                                                                                                                    |
| `.section-content`                            | The music text                                                                                                        | `white-space: pre-wrap` keeps line breaks.                                                                                                                          |
| `.chords .section-content`                    | Any guitar, keyboard, piano or bass view (e.g. "Rhythm Guitar")                                                       | Monospace, so chords line up.                                                                                                                                       |
| `.section-notes`                              | Optional notes                                                                                                        | 0.85rem, muted, italic.                                                                                                                                             |
| `.chord-warning`                              | "⚠ Not chord names…"                                                                                                  | 0.85rem, `--color-warning-text`.                                                                                                                                    |
| `.song-section label`, `textarea`             | Edit-view fields                                                                                                      | Block labels, full-width text boxes.                                                                                                                                |
| `.section-toolbar`                            | Edit view: Type dropdown with ↑ / ↓ / Delete (red) on one line                                                        | Wrapping flex row, 0.5rem gap; label and dropdown side by side.                                                                                                     |

The transpose control (`transpose-widget.css`) currently has no styles of its own and uses global button and input styles.

### 4.10 Settings and Account (`client/src/app/features/settings/settings.css`, `client/src/app/features/account/account.css`)

| Class                                             | Element                              | Key styles                                                                                          |
| ------------------------------------------------- | ------------------------------------ | --------------------------------------------------------------------------------------------------- |
| `.settings-page`                                  | Settings card                        | Wider page card (max 900px).                                                                        |
| `.settings-layout`                                | Side panel + content                 | Grid `180px 1fr`. Below 600px it becomes one column.                                                |
| `.settings-nav`                                   | Side panel ("Appearance", "Account") | Column of buttons with a right divider. Below 600px it becomes a row of tabs with a bottom divider. |
| `.settings-nav button`, `.active`                 | Panel items                          | Transparent; hover `--color-subtle`; active primary blue.                                           |
| `.choice-group`, `legend`                         | "Text size" / "Theme" boxes          | Subtle border, radius 8px, bold legend.                                                             |
| `.choice`                                         | One radio option                     | Radio and label on one line.                                                                        |
| `.account-settings form` (`account.css` → `form`) | Name / password forms                | Max 420px wide.                                                                                     |
| `.muted`                                          | Helper text                          | Muted colour.                                                                                       |

### 4.11 Confirm dialog (`client/src/app/shared/confirm-dialog/confirm-dialog.css`)

| Class                            | Element                   | Key styles                                                                             |
| -------------------------------- | ------------------------- | -------------------------------------------------------------------------------------- |
| `.backdrop`                      | Full-screen dark layer    | `--color-backdrop`, shown at once.                                                     |
| `.dialog`                        | The box                   | Surface, radius 12px, padding 1.5rem, `min(420px, 90vw)` wide, grows in (`dialog-in`). |
| `.dialog label`, `.dialog input` | "Type X to confirm" field | Block, full width.                                                                     |
| `.actions`                       | Cancel / Confirm row      | Right-aligned flex, 0.5rem gap.                                                        |

This dialog is used for every delete, leave-page and account-deletion confirmation.

---

### 4.12a Date input (`client/src/app/shared/date-input/date-input.css`)

Used on the Add setlist page and in Edit setlist. It always shows dd-mm-yyyy, because the browser's own `type="date"` box follows the computer's language settings.

| Class              | Element                                                 | Key styles                                                            |
| ------------------ | ------------------------------------------------------- | --------------------------------------------------------------------- |
| `.date-input`      | Text box + calendar button                              | Flex row, 0.35rem gap.                                                |
| `.calendar-button` | Button that opens the calendar                          | Secondary button with an inline SVG icon filled with the text colour. |
| `.calendar-picker` | Hidden browser date box, only used to show the calendar | 1px, invisible, no pointer events.                                    |

### 4.12 Duration input (`client/src/app/shared/duration-input/duration-input.css`)

Used on the Add song page and in song edit mode (admins only).

| Class                   | Element                               | Key styles                  |
| ----------------------- | ------------------------------------- | --------------------------- |
| `.duration-input`       | "Duration: [mins] : [secs]" row       | Flex, centred, 0.35rem gap. |
| `.duration-input input` | Minutes / Seconds boxes (digits only) | 4rem wide, centred text.    |
| `.duration-colon`       | The ":" between the boxes             | Bold.                       |
| `.error` (global)       | "Seconds must be 0 to 59" and similar | Shown under the row.        |

### 4.13 Back links

The Setlists and Songs pages show "← Back to bands" above the band name. The Settings page shows "← Back" above "Settings". All three use the global `.back-link` class.

### 4.14 Band page layout and tabs (`client/src/app/features/band/band-layout.css`)

Routes `/bands/:bandId/setlists | songs | members | settings` all share this layout. The Setlists and Songs tabs reuse the styles in 4.4 and 4.7.

| Class                                 | Element                                                        | Key styles                                                                                                                                             |
| ------------------------------------- | -------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `.band-page` (+ global `.page-card`)  | The band's white card                                          | Standard page card.                                                                                                                                    |
| `.back-link` (global)                 | "← Back to bands" above the band name                          | See section 3.                                                                                                                                         |
| `.band-title`                         | Band name heading                                              | Small top margin, 0.75rem below.                                                                                                                       |
| `.band-tabs`                          | Tab bar: Setlists, Songs, Members, Band settings (admins only) | One line with a bottom border; **scrolls sideways on phones** (`overflow-x: auto`, `white-space: nowrap`).                                             |
| `.band-tabs a`, `a:hover`, `a.active` | One tab                                                        | Padding `0.55rem 0.9rem`, muted text, 3px transparent bottom border. Hover: `--color-subtle` background. Active: `--color-primary` text and underline. |

### 4.15 Members tab (`client/src/app/features/band/band-members.css`)

| Class                                                        | Element                                                                     | Key styles                                                                                                                                               |
| ------------------------------------------------------------ | --------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `.info-card` (global)                                        | Members, and Invite member (admins) which also holds Pending invitations    | See section 3.                                                                                                                                           |
| `.pending-heading`                                           | "Pending invitations" heading inside the Invite member card                 | 1.25rem top margin, 1rem top padding, subtle top border separating it from the form.                                                                     |
| `.member-list li`                                            | One member row: name, badge, role dropdown, Remove in aligned columns       | Grid `minmax(6rem,1fr) 5rem 8rem auto`, 0.75rem gap, padding `0.6rem 0.75rem`, subtle line between rows; two columns below 480px.                        |
| `.invite-list li`                                            | One invitation                                                              | Wrapping flex row, 0.5rem gap.                                                                                                                           |
| `.member-name`                                               | Member name                                                                 | Bold.                                                                                                                                                    |
| `.member-list select`                                        | Role dropdown (admins)                                                      | Natural width.                                                                                                                                           |
| `.role-badge`, `.role-admin`, `.role-member`, `.role-viewer` | Role pill                                                                   | Radius 999px, 0.8rem, capitalised. Admin: badge-admin tokens. Member: `--color-accent-soft-hover` / `--color-badge-member-text`. Viewer: subtle / muted. |
| `.hint`                                                      | "Only admin" on your own row when you are the last admin (tooltip explains) | 0.85rem, muted.                                                                                                                                          |
| `.invite-row`, `.invite-email`                               | Email + Role on one line                                                    | Wraps on narrow screens; email takes about 3× the width.                                                                                                 |

### 4.16 Band settings tab (`client/src/app/features/band/band-settings.css`)

Admins only. There are four stacked `.info-card` sections (Details, Instruments, Default instruments, Danger zone), and each saves on its own.

| Class                                        | Element                                              | Key styles                                                                                     |
| -------------------------------------------- | ---------------------------------------------------- | ---------------------------------------------------------------------------------------------- |
| `.info-card` (global)                        | Details (name, photo, Save / Cancel) and Instruments | See section 3. Buttons use `.form-actions`.                                                    |
| `.instrument-chips`, `.chip`                 | Instrument chips                                     | Wrapping flex list; pill with an accent border on the surface colour.                          |
| `.chip-remove`                               | ✎ (rename) and × (remove) on a chip                  | Transparent, muted; hover turns red on `--color-subtle`. × is disabled on the last instrument. |
| `.chip-editing`, `.chip-input`, `.chip-save` | A chip being renamed                                 | 9rem text box with a small Save and ×. Enter saves, Escape cancels.                            |
| `.instrument-add`                            | New-instrument box + "Add"                           | Flex row; the box fills the space.                                                             |
| `.danger-zone`                               | "Danger zone" card with "Delete band"                | `--color-danger` border and heading.                                                           |

Default instruments rows use `.default-instruments` (no bullets, max 28rem, name left and 12rem dropdown right), `.member-name` (bold) and `.hint` (0.85rem, muted).

## 5. Animation inventory

Hover, focus and press only change colours or opacity within 80ms. The only animations, all in `styles.css` and all visual only (buttons, forms and links work at once):

| Animation                    | Where                                                                                                                           | Length    |
| ---------------------------- | ------------------------------------------------------------------------------------------------------------------------------- | --------- |
| `route-fade` (opacity)       | Each new routed page, and each band tab                                                                                         | 140ms     |
| `check-in` (scale + opacity) | The ✓ before every `.success` message                                                                                           | 150ms     |
| `item-in` (fade + 4px rise)  | `.is-new`: a setlist that appears in the Setlists tab after a live update; songs just added with the picker on the setlist page | 150ms     |
| `shimmer`                    | `.skeleton-row` placeholders while the Setlists and Songs tabs load                                                             | 1.5s loop |

Menus and dialogs appear at once. With `prefers-reduced-motion: reduce` every animation and transition is switched off. `provideAnimations()` (from `@angular/animations`) is registered in `app.config.ts`, so Angular animation triggers can be used later; the animations above are plain CSS.

---

## 6. Responsive behaviour

- **Gutter:** the page area has side padding, so cards never touch the screen edge.
- **768px and below:** the page card and info boxes use less padding; Settings stacks its side panel above the content.
- **480px and below:** one column, form buttons share and fill their row, fields fill the width, the song picker is full screen below 700px.
- **Touch:** every button, tab, link row, dropdown and capo +/- button is at least 44px tall (`--tap`).
- **Wrapping rows:** card title rows, field rows, button rows, invite fields and member rows wrap automatically; the member list becomes two lines per member on phones.

---

## 7. Placeholder files

- `client/src/app/shared/shared.css` is an empty placeholder.
- `client/src/app/features/songs/transpose-widget/transpose-widget.css` is empty. Add styles there to restyle the transpose control.
