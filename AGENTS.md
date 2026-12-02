# JDDL workspace notes

## Active application

The workspace root is the Git repository for `https://github.com/mclenny22/JDDL.git`.
Layout (see `README.md` for a plain-language map):

- `website/`: public portfolio (HTML/CSS/JS, `assets/`). `website/lab/index.html`
  is an unlisted, noindex single-file test page (Framer-style page slide via
  View Transitions, line-mask text reveal, 3/2/1-column work grid, big animated
  footer logo with the Lottie data inlined) served at `/lab/`; it reads
  `/api/public` and is not linked from the main site.
- `cms/`: `server.py` (CMS + APIs), `admin-app/` (React + Vite + TypeScript
  source of the editor UI), `admin/` (its committed build: `admin.html` served at
  `/admin`, hashed bundles at `/admin-assets/assets/`; never edit by hand), `seed/` (`content.json` and 22 generated colour sample images for local
  databases and tests; never uploaded),
  `strato/` (PHP/Apache/MariaDB adapter), `preview.py`.
- `scripts/build_upload.py`: builds the ignored `upload-to-webspace/`, the only
  folder that is uploaded to the webspace. `scripts/deploy.py` publishes it.
  It assembles in the system temp folder and rsyncs into the output in place:
  deleting or renaming folders inside this iCloud Drive checkout leaves empty
  `tmp…` / `… 2` copies behind, so never stage temporary folders here.
- `data/`: ignored local databases and secrets. `tests/`, `docs/`.

Retired prototypes and the removed Vercel deployment are recoverable from Git
history using `docs/HISTORY.md`.

Run `python3 server.py` from the workspace root. No dependency installation or
frontend build is required to run it (the editor build in `cms/admin/` is
committed). The dependency-free Python 3.9+ server exposes the
public site at `/`, the editor at `/admin`, and APIs at `/api/*`, defaulting to
`http://127.0.0.1:4174`. A local admin password is generated in the ignored
`data/admin.password` file unless `ADMIN_PASSWORD` is set.

Run `python3 server.py --preview` for a read-only placeholder portfolio at
`http://127.0.0.1:4175/`. It serves the current website files and a fixture
`/api/public` response without opening CMS databases.

## Frontend

- Public page content is centered within a 1728px maximum viewport width, including desktop gutters. The Index
  visual and horizontal project rail extend across the viewport.

- On the alternate-page branch, the wide desktop landing (1101px and up)
  follows Figma node `905:2230`. Highlight is the landing label for Selected.
  Its rail opens with the first tile partly cropped, using the same CMS order
  and thumbnail selection. Project titles and tags appear above each tile.
  Public site text on this branch uses 13px with a line height of 1. The
  alternate masthead appears on every view (Selected, Index, About and project
  detail); Index category filters are hidden. The
  wide masthead uses the alternate studio copy with an inline opening
  sentence, muted body text and lighter Instagram and Imprint labels.
  Below 1101px the masthead copy shows only on the landing view; Index,
  About and project pages keep a compact logo + menu header (`index-open`,
  `about-open`, `project-open` root classes), and About copy aligns with the
  opening A. The rail sits 12.5px above the bottom and uses `svh` units. At
  600px or less the logo shrinks so its artwork clears the fixed 72px
  MENU/CLOSE button, and the open menu shows Highlight, Index, Project and
  About as names instead of numbers. Rail captions use the uppercase
  title-over-services style (no client) at every width.
  The animation canvas sits flush with the viewport's top-left corner on
  landing and project pages. The masthead copy uses fixed 13px type at 1.2 line height (the logo
  scales with that line height), sits
  alongside the canvas on desktop. Below 1101px, it aligns with the opening
  A's left edge and starts 40px below its baseline with the menu closed.
  The local Lottie player loads the original
  `ad4k-1.json` on its full 446 × 213 canvas. Playback runs once per hover
  or initial load and shows the opening frame for reduced motion.
  The desktop copy retains its 80px grid gap.
  The wide landing puts 60vh thumbnails 40px above the viewport bottom.
  Wide project detail uses the dark alternate masthead and three always-visible
  text blocks above the hero, following Figma node `906:2297`.
  Wide project info aligns with the rail's standard two-line caption, with
  at least 40px below the measured masthead.
  Project, Client and Info use CMS content. Service badges below these fields
  show each distinct tag from published project assets at every viewport size. The same
  Project/Client/Info blocks show at every width: one row from 601px, and on phones
  Project and Client side by side with Info on its own row. There is no expandable
  Project Info toggle or derived format any more.

- The active screens follow Figma file `83EmCrcQUbPM4r2UiCcgnx`, section
  `731:61` (AD4K): desktop landing V1 `784:3845`, dark project `743:1124`,
  mobile landing `801:491`, mobile project `800:471`, mobile menu `811:601`
  and Index `743:922`. V1 is the bottom-aligned horizontal rail; V2 is an
  alternate artboard, not a separate site mode.
- `website/index.html`, `styles.css` and `app.js` implement the responsive
  light portfolio. Rail thumbnails are 50vh tall and retain a 4:5 frame
  with cover cropping.
  Project tiles have a 12.5px horizontal gap. On wide screens the rail also
  sits 12.5px above the viewport bottom.
  Every visible AD4K logo (site masthead, imprint, admin side nav) is the animated
  Lottie logo (`ad4k-1.json`); the imprint reuses the masthead markup and
  `studio-logo.js`, with the header in normal flow. The older static
  `ad4k-logo*.svg` exports remain in `website/assets/` but no page uses them;
  `social-preview.png` is still a static card rendered from them.
- Typography follows the new screens: 11px / 13px body, 8px / 10px metadata
  labels and 14px / 16px mobile MENU/CLOSE. Waldenburg has a system sans-serif
  fallback until licensed font files are supplied. CMS studio copy splits at
  its first sentence into dark/light emphasis. The public site has no footer on
  any view; the CMS footer fields under Studio-Informationen are no longer shown.
  Empty CMS fields stay empty; no fabricated contact details are added.
- `website/projects.js` fetches `/api/public` with caching disabled. Only
  published projects with published, unarchived assigned images appear.
  Project titles, descriptions, clients, tags and image alt text come from
  the CMS. No demo asset fallback or hardcoded project content belongs in
  the active frontend. Figma's example project imagery is data, not branding.
- Images and MP4 videos share the existing CMS library, assignments, publication,
  thumbnail picker and layout metadata (`mime_type` identifies video; no migration).
  Upload MP4 (prefer H.264 for browser compatibility) through the media drawer;
  dimensions derive from video metadata. Uploads are limited to 20 MB per file. `website/media.js` renders videos in the rail, Index and detail.
  Visible videos loop muted inline, with native controls on project pages. Reduced
  motion disables autoplay; offscreen/hidden videos pause and repeated copies load
  only when visible. Admin previews are paused. Print portfolio export includes only
  still images. Local MP4 serving supports byte ranges for seeking.
- At least seven repeated project sets rebase by whole cycles for an endless
  rail, with extra sets added when a short cycle needs to cover a wide viewport.
  Each project uses its chosen published, unarchived assigned image as a stable
  thumbnail; an empty or unavailable choice falls back to its first eligible image.
  The project editor offers a Vorschaubild picker and an automatically populated
  preview. Choices save with project metadata as `thumbnail_id`, backed by the
  `project_thumbnails` setting without a schema migration. The image list keeps
  its original order. Selected and the Project menu open the chosen thumbnail as
  hero unless a separate hero is saved in the project composition; Index
  tiles do the same. Direct image links still open the selected image. Horizontal pointer position selects published still images in CMS order
  across equal-width thumbnail slices. Previews hold while stationary and restore the chosen thumbnail on pointer
  exit. Touch and reduced motion skip the preview. All project images remain
  available in Index and the project detail.
- The rail drifts at 40px/s, easing to 5px/s on hover/focus. Manual wheel
  easing lands exactly on its requested offset and drift resumes on the next
  frame without a cooldown. Native touch/trackpad momentum and smooth keyboard
  scrolling keep control until 120ms without a scroll event, then drift resumes
  from the current fractional offset. Held pointers still pause drift. A 700ms exponential response and its exact distance integral
  provide smooth slowdown and acceleration. Fractional, elapsed-time movement preserves its speed across frame rates. Drift pauses
  in Index, About, project detail, open mobile menus and transitions.
  Reduced motion disables drift, easing and view-transition snapshots.
- Preserve free horizontal scrolling: no snapping, wheel rounding, minimum
  project jumps or scroll-end corrections. Mouse-wheel easing lands on the
  exact requested offset; native horizontal trackpad/touch and browser pinch
  zoom remain available. Left/Right moves relative to the offset; Home/End
  selects first/last. Fractional geometry and whole-cycle rebasing preserve
  seamless wrapping. Resize preserves the fractional position, including
  a deferred re-measure after returning from a hidden gallery.
- Navigation has four destinations: Selected, Index, Project and About.
  Resting buttons are plain rectangles. On hover/focus, during the typed
  reveal, or when active, each takes its own shape: Highlight a plain rectangle, Index a pill, Project 12px side points (with 20px side padding) and
  About 5px rounded corners. The fill lives on `::before` so clips never cut
  focus rings; shapes ease over 220ms, instantly with reduced motion.
  Hover types the destination name out letter by letter (40ms per letter)
  while the button eases open ahead of the text. Scrambles
  spread from the pointer or touch point across menu labels. The masthead and About view studio descriptions each scramble
  as one block, with a radial wave spreading from the pointer entry point. The current destination repeats on hover until pointer exit.
  Reduced motion skips both the width animation and the scramble.
  Fine pointers use a 10px dot. After two seconds without movement, the
  cursor plays the supplied `ad4k-cursor1.json` until the pointer moves.
  Reduced motion keeps the dot.
  Project opens a random published project's detail, excluding the currently
  open project when another is available. About (`#about`) uses studio
  settings and selected clients; from 1101px its copy and Back link start on the
  masthead studio text's measured left edge (`--studio-copy-left`). On mobile MENU becomes CLOSE and reveals
  a horizontal row beneath the logo; studio copy moves below that row while
  the rail keeps its size. Selection, outside click and Escape close the menu.
- `website/orbit.js` implements the CMS-backed infinite Index field with a
  radial center lens. Tiles never tilt; the centred image grows to about
  60vh (at most 82% of the width) and side images scale to zero
  (falloff 2.8, 1 = original gentle lens; `--index-falloff` in `styles.css`
  overrides it). The 800px image cap still applies.
  For smoothness, edge drift follows the original gentle lens regardless of
  falloff, separation uses soft (non-flipping) push directions over 24 passes,
  and settling eases over 160ms (position/opacity) and 220ms (scale).
  The Index field runs to the viewport bottom.
  At 600px wide or less the field scrolls vertically only: horizontal drag,
  wheel/Shift-wheel and Left/Right are ignored. It wraps on both axes and retains its top/bottom fade,
  800px image cap, fixed 80% chaos and 2px corners. CMS tag chips (currently always
  hidden) filter images by one category (All resets). A click/tap or Enter/Space opens the image's
  assigned project as set up (its own hero, or none when hidden), not with the
  clicked image as hero; dragging does not activate tiles.
  Two-axis pointer/touch drag, trackpad, Shift-wheel and all four arrow keys
  remain available. Coasting, separation and exponential settling account
  for elapsed time; stationary frames avoid redundant style/accessibility
  writes. `#index` normalizes to `#index/field` without adding history.
- Menu navigation fades out over 400ms, switches at opacity zero, then eases
  in over 800ms with a small directional offset. Exit clicks replace the
  pending destination. The masthead stays fixed. Reduced motion switches
  immediately. Back/Forward restores views without refetching CMS data.
- `website/project-view.js` implements full-width dark project pages with
  15px margins/gutters and automatic three-up, mixed, paired, full-width and
  four-up image rows. Mobile uses square heroes, stacked wide images and
  two-column rows. Automatic layouts show every remaining published project image once;
  manual compositions show the images explicitly placed in that project.
  The Project/Client/Info blocks and service badges sit above the hero. The
  project page ends with the project composition.
- Project links use `#project/<slug>/<image-id>` and real anchor hrefs.
  Native same-document View Transitions crossfade the background and move
  outgoing and incoming page content with a short vertical slide and fade.
  At wide widths the rail media and hero both use 60vh. Browsers without
  View Transitions animate the incoming content when Web Animations is
  available. A new destination replaces pending navigation, and interrupted
  transitions clear their animation state.
  Escape uses the existing history entry when possible;
  direct links return locally. Focus and gallery offsets are restored.
- Automatic and manual project layouts share twelve integer columns and identical
  gutters/crop ratios. Entering manual mode copies the automatic composition
  without moving assets or adding empty rows. The editor has no asset sidebar.
  Selecting the hero, an image, a text block or an empty column reveals a compact
  toolbar at the selection's bottom right. + adds an asset, the exchange icon
  replaces it, T adds plain white text only when an empty column is selected,
  and the trash icon removes the element from the layout without deleting the
  asset or changing project assignments. The expanding-arrows toolbar button toggles a cover crop to fill the row
  height for a selected body asset (placement flag `fill_row`). Newly placed or swapped body assets
  use their own aspect ratio on desktop and mobile. Empty columns are native focusable
  buttons; Left/Right selects adjacent free columns. Image/text movement still
  uses arrow keys, Shift+Left/Right resizing, and pointer/touch dragging with
  autoscroll and a right-edge resize grip. Toolbar controls never start a drag.
  Manual rows can be reordered with their drag grips or Up/Down, including
  rows containing text and empty rows. Row order saves with the project.
  Explicit row insertion/removal remains. Dragging and resizing never append rows.
- The asset toolbar opens a native modal with searchable published project assets,
  paused image/MP4 previews, single selection and explicit confirmation. Cancel,
  Escape and closing discard picker changes and restore focus. Choosing an
  already placed asset exchanges slots with the current image; adding it in an
  empty area moves it there. Hero exchanges preserve the previous hero in the
  new hero's prior slot. Hero removal leaves an empty selectable hero placeholder.
  The Selected thumbnail is independently editable. A second native modal edits
  text from the T button in empty columns. Existing text opens its editor on
  click or keyboard activation; text changes apply only on confirmation and render
  as plain white text, never HTML. All confirmed changes remain local drafts
  until the project is saved. Automatic mode can still be restored.
- Project-specific layouts save atomically with metadata through `/api/projects`
  `composition`, stored in the `project_compositions` JSON setting keyed by project
  ID: `{columns:12, manual, hero_id, hero_hidden?, placements, texts, rows}`. Placements use
  `{column, span, row, ratio?}`; text entries add `text`. This lets shared assets
  have independent layouts in different projects. The backend validates project
  membership, bounds, overlap and text length. Unpublished projects' compositions
  are omitted from public settings. Cancel discards drafts. Automatic mode can
  be restored. Existing seven-column `project_layout` / `project_layout_rows`
  data and the legacy `/api/settings` patch API still render until edited;
  opening the editor converts legacy geometry into a twelve-column draft.
  No content settings are rewritten just by opening an editor. `hero_hidden: true`
  omits the hero on default project visits (`#project/<slug>`), including
  from Index; explicit image links still open their selected asset as hero. Hidden heroes use a quiet
  page transition and retain the normal source focus/history restoration.
- The public website has no frontend framework, package dependencies or build.
  Only the editor (`cms/admin-app/`) uses React, Vite and npm packages.
- `website/imprint.html` is the static German Impressum, linked from the masthead
  and included in the upload build: provider details under § 5 DDG (Lennard
  Makosch, AD4K, Wrangelstr. 79, 10997 Berlin), contact email, the § 18 Abs. 2 MStV
  responsible person, consumer dispute and short liability/copyright notes. The About
  view has no Back link.
- Link previews use static Open Graph and social-card metadata in the initial
  `website/index.html` head, so crawlers do not need JavaScript or CMS access.
  `website/assets/social-preview.png` is a 1200 × 630 logo-only card rendered
  from the existing AD4K SVG on #f6f6f6; keep its centered logo within square
  crop bounds. All hash-based project links currently share this studio card.

## Backend and content

- Read `docs/DATABASE_ACCESS.md` before connecting to the database. It documents
  the public read-only API, the STRATO MariaDB database and local SQLite
  access. Never record database credentials in shared files.

- `/api/public` supports read-only cross-origin access (GET/HEAD/OPTIONS).
  `PUBLIC_API_ORIGINS` defaults to `*`; comma-separated exact origins restrict
  browser reads, and an empty value disables CORS. Admin APIs do not expose CORS.
  Optional `PUBLIC_BASE_URL` resolves public image URLs against the CMS domain;
  admin payloads retain stored URLs. Integration examples are in `docs/PUBLIC_API.md`.

- `cms/server.py` retains the integrated V1 CMS APIs and admin behavior.
  Frontend assets and admin assets have separate routes to avoid CSS conflicts.
  Admin CSS/JS live under `/admin-assets/`. Locally, the seed data's root-level
  sample image URLs (`/name.jpg`) are served from `cms/seed/images/`; uploaded
  images use `/uploads/`. Static serving restricts resolved paths to asset
  directories. Live data and source files outside `website/` and `cms/admin/`
  are not served.
- `data/projects.db` stores projects and studio settings. `data/images.db`
  stores images, tags and image-to-project relations. An asset can have many tags and many projects. Startup drops the legacy
  `one_project_per_image` index, preserving existing links.
  The `(image_id, project_id)` primary key prevents duplicate assignments.
- `uploads/` stores persistent uploaded files. `data/`, `uploads/`, SQLite
  sidecars and session secrets are ignored by Git. Preserve these directories
  when changing code. Use SQLite backup APIs when copying live databases.
- `cms/seed/content.json` contains the public-content snapshot for fresh
  installs. Initialization seeds only missing databases; restarting does not
  overwrite edits or repopulate intentionally emptied existing databases.
- `/admin` uses German interface copy (the shared image/MP4 library uses “Asset hinzufügen”, “Asset bearbeiten” and “Asset speichern”): Alle Assets, Projekte, Portfolio-Export
  and Studio-Informationen. Dates and fixed portfolio export copy are German;
  stored project, image, tag and studio content retains its original language. Library tag
  filtering uses AND; portfolio export tags use OR within the selected project
  (or all projects). Image selection remains explicit; switching projects prunes
  selections outside that project, while category changes retain selected images.
  Category counts include only still images in the chosen project. Exports open
  a print-optimized A4 landscape document with a cover
  and project pages containing up to five ratio-preserving images each.
- The editor is a React 19 + Vite + TypeScript app in `cms/admin-app/`
  (`npm run dev` at http://localhost:5173/admin-assets/admin.html, proxying the CMS
  given by `CMS_URL`, default 127.0.0.1:4174; `npm run build` builds in the system
  temp folder and rsyncs into `cms/admin/` with 644/755 modes; `npm test` runs
  Vitest). Every screen composes the component kit in `src/components/` (Button,
  IconButton, Field, TextInput, TextArea, Select, Checkbox, ChipGroup, Badge,
  Dialog, ConfirmDialog, Drawer, Menu/ActionMenu, Popover, CheckListPopover,
  MultiCombobox, Toast, PageHeader, EmptyState, AdminLogo) styled only with Astryx
  Neutral tokens: `src/styles/astryx-neutral.css` is generated verbatim from
  `@astryxdesign/core@0.7.17` base scales and `@astryxdesign/theme-neutral@0.7.17`
  `dist/theme.css` (selector changed from `@scope` to `:root`; regenerate, don't
  hand-edit). Component specs follow the Astryx sources (Button 32px, neutral
  secondary fill, overlay hover, 0.98 press; inputs with emphasized border and
  accent focus border; radius-element controls; shadow-med popovers; shadow-high
  dialogs). Screens never style controls themselves. The only deviation from the
  Neutral tokens is the typeface: `src/styles/base.css` overrides
  `--font-family-body`/`-heading` with the system sans (-apple-system / SF Pro)
  and Inter as fallback; Figtree is not used and no font files are bundled. No Astryx runtime package is used. Layout-editor logic
  lives in the pure `features/editor/layoutModel.ts`; export logic in
  `features/export/portfolio.ts`; both share `website/project-view.js` through the
  `@website` alias. The four tabs use `#assets`, `#projects`, `#export` and
  `#studio` hashes. Deletions use ConfirmDialog instead of `confirm()`. The
  retired footer fields are not shown in Studio-Informationen. Navigation is a
  side nav beside a raised content surface; below 901px it becomes a sticky top bar,
  and the project editor's sticky header only offsets itself in that layout.
  The side nav's brand link shows the studio logo animation instead of text (112px
  wide, 84px in the narrow top bar; `AdminLogo.tsx` loads the site's local Lottie
  player from `/assets/` on first use and reuses `/assets/ad4k-1.json`). It plays once on load and on
  each non-touch hover, and stays on its opening frame for reduced motion.
  `docs/prototypes/admin-astryx.html` is the standalone dummy-data prototype. Project
  creation/editing replaces the main content with a full-page editor, keeping
  Projekte active in the navigation. Its sticky heading shows the project name,
  a back arrow and Save/Cancel actions. Back/Cancel return to the list with focus
  and scroll restored; unsaved drafts are discarded on reopening. Metadata and
  thumbnail controls sit above the full-width layout canvas; dragging autoscrolls
  the page. Image creation/editing opens a right-side modal drawer with fixed headers/actions,
  scrolling form content, native focus containment and Escape dismissal. Image
  name cells open the drawer; tag, project and status cells offer inline editing.
  Drawer entrance motion respects reduced motion; mobile drawers fill the width.
  Image aspect ratio is hidden metadata: uploads derive it from natural dimensions,
  and editing retains the stored ratio without a manual dimension control.
  In the asset drawer, “Datei ersetzen” stages one image or MP4 for the next
  save. Multipart PUT to `/api/images/<id>` replaces the file and media dimensions
  in place, retaining the asset ID, metadata unless edited, and references from
  projects, thumbnails and layouts. The file receives a fresh URL.
  Image/project row actions live in ellipsis dropdowns with edit and delete items;
  menus support arrow keys, Home/End, Escape and return focus to their trigger.
  The shared menu sits outside table overflow and closes on outside click/scroll.
  Assets have no visibility control in the admin: every uploaded asset is findable.
  Uploads and drawer saves always send published/unarchived (saving also publishes
  an older archived asset); the API's `published`/`archived` fields and filters stay
  for compatibility, and an explicit `published=false` upload still archives.
  Existing archived assets stay hidden until saved once. Project assignment uses a
  searchable multiselect combobox with keyboard
  navigation and “Kein Projekt” to clear all assignments. The library has row
  selection checkboxes and select-all for the filtered results. Neither the library
  nor the portfolio export table has a status column. Tag and project cells
  share one searchable dropdown (`#relation-dropdown`, fixed outside the table,
  configured per field in `RELATIONS`) whose checkboxes save immediately through
  `/api/images/batch`. On a selected row changes apply to the full selection;
  mixed tags/projects show indeterminate and stay unchanged until toggled. The name column takes 30% of the library table.
  “Auswahl löschen” confirms the full selection in a modal, including assets
  outside the current filter. `/api/images/batch-delete` deletes the selected
  assets and their assignments in one transaction, then removes stored uploads.
  `/api/images/batch` validates the whole selection and applies status/relation
  changes in one transaction, preserving unrelated metadata and relations.
  Dropping files anywhere on Alle Assets shows a drop overlay and opens the upload
  drawer with all dropped files queued (not while the drawer is already open).
  Multi-file selection/drop uploads each file in a separate request, derives its
  dimensions and shares tags, project assignments and visibility. The queue shows
  remaining files and retries only unfinished uploads after a failure. Per-file
  upload limits remain unchanged. Portfolio export uses the selected project
  when grouping a shared image; all-project export includes each image once.
  Projects reorder through pointer dragging (mouse/touch) or Up/Down on row grips.
  `/api/projects/reorder` validates the complete ID list and saves positions in one
  transaction; new projects append. New projects start unpublished (editor checkbox
  and API); a `/api/projects` update without `published` keeps the current value.
  The project table's status cell opens a two-option menu (`#status-menu`,
  Veröffentlicht / Nicht veröffentlicht) that saves only the visibility. The public rail starts at the first published
  project with published, unarchived images and shows its chosen or automatic thumbnail.
- Project deletion retains images and clears links; tag deletion clears tag
  associations; image deletion removes its upload where present. Public data
  excludes archived and unpublished images. Admin bootstrap includes both.
- Production requires HTTPS, a real `ADMIN_PASSWORD`, a reverse proxy and
  persistent backups of both storage directories. Non-local binding requires
  an explicit password. `COOKIE_SECURE=1` enables secure session cookies.

## STRATO production

- The active website and editor run at https://www.ad4k.studio and /admin.
  Production uses STRATO MariaDB and webspace uploads in /ad4k-live/uploads.
  `python3 scripts/deploy.py` builds `upload-to-webspace/` and mirrors it to
  `/ad4k-live/` over SFTP (password typed by the user into an SSH control
  connection; agents never enter it), setting 644/755 modes and deleting stale
  files while never touching `uploads/` or `private/config.php`. Git pushes do
  not deploy.
  `cms/strato/dispatch.py` patches `cms.server` to use MariaDB and the
  `config.php` secrets. Read docs/DEPLOYMENT.md for the layout and history,
  and keep it current when hosting changes.
- The former Vercel/Turso/Blob deployment was removed from the code on
  27 November 2026; `jddl.vercel.app` redirects to the STRATO site at the
  Vercel domain level.

## Retired prototypes

- Tracked prototype files were removed from the working tree on 6 October 2026.
  Read `docs/HISTORY.md` for their Git commit and recovery commands.
- The public site has no Node packages or build. Node 20+ (Homebrew `node`) is
  needed for frontend verification and for building the editor; the deploy build
  runs `npm run build` when npm is available and otherwise ships the committed
  `cms/admin/`. `node_modules` carries the `com.apple.fileprovider.ignore#P`
  attribute so iCloud does not sync it.

## Verification and working rules

Run from the repository root:

```sh
python3 -m unittest discover -s tests -p 'test_*.py'
node --test tests/*.test.mjs
(cd cms/admin-app && npm run typecheck && npm test)
```

Backend tests use temporary storage and an ephemeral local HTTP server; never
modify live content for tests. Frontend tests use data fixtures and DOM stubs;
they do not replace browser visual verification.

- Update this file when application logic or the workspace layout changes substantially.
- If a task requires Figma and its MCP is disconnected or failing, stop and tell
  the user rather than continuing without it.
- Preserve free horizontal scrolling, infinite wrapping and stable project
  thumbnails unless the user explicitly requests a replacement. Account for touch,
  mouse wheel, keyboard accessibility, reduced motion and narrow viewports.
