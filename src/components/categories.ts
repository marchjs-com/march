// Component categories: the one list behind the folders (src/components/<category>/<name>/), the subpaths
// (march/<category>), docs/components.md and the AI catalogue. A component names its category in meta.ts;
// tools/gen-registry.js fails when it is missing or does not match the folder.

export interface Category {
  /** Folder and subpath name (English). */
  id: string;
  /** Catalogue heading (English docs). */
  title: string;
  /** One line for the catalogue. */
  desc: string;
}

/** Component categories, in catalogue order. */
export const CATEGORIES = [
  { id: "layout", title: "Layout", desc: "Page structure, grids, stacks, splitters." },
  { id: "typography", title: "Typography", desc: "Headings, text, code, keyboard keys, overflowing text." },
  { id: "actions", title: "Actions", desc: "Buttons, menus, chips and anything that starts an action." },
  { id: "forms", title: "Forms", desc: "Fields, pickers, validation and schema-driven forms." },
  { id: "data", title: "Data display", desc: "Tables, trees, lists, charts, key-value views." },
  { id: "feedback", title: "Feedback", desc: "Alerts, progress, skeletons, empty and error states." },
  { id: "overlays", title: "Overlays", desc: "Dialogs, drawers, popovers, tooltips, toasts." },
  { id: "navigation", title: "Navigation", desc: "Tabs, breadcrumbs, pagination, menus, bottom bars." },
  { id: "media", title: "Media", desc: "Images, video, carousels, media overlays." },
  { id: "photo", title: "Photo", desc: "Image editing: adjustment sliders, curves, histograms, crop, filters and editors (on march/image)." },
  { id: "player", title: "Player", desc: "Audio and video players, media controls, captions, lyrics, playlists and listening together (on march/av and march/captions)." },
  { id: "video", title: "Video", desc: "Streaming-style video players and browse screens: skip, up next, episodes, tracks, title rows and cards (on march/av)." },
  { id: "capture", title: "Capture", desc: "Camera, photo booth, story camera, screen recorder and live broadcast studio, with their viewfinder parts (on march/capture)." },
  { id: "library", title: "Library", desc: "Media library, uploads and downloads for offline, safe video embeds, share outputs and media tools: inspector, codec support, compress to a size, quality compare, flash safety (on march/media-lib and march/media-tools)." },
  { id: "office", title: "Office", desc: "Documents and data people work on together: spreadsheet, block notes, diff and merge (on march/sheet, march/diff and march/collab)." },
  { id: "studio", title: "Studio", desc: "Video and audio editing and music tools: timelines, mixers, effect chains, synths, sequencers, tuners (on march/vfx and march/afx)." },
  { id: "app", title: "App", desc: "The app around the content: offline band, error pages, update prompt, usage meter, the AI assistant (chat, prompt editor, ghost text, action approval), the accessibility panel and unit pickers (on march/managers and march/sw)." },
  { id: "motion", title: "Motion", desc: "Animated components on the motion engine." },
  { id: "social", title: "Social", desc: "Avatars, reactions, comments, feeds, presence." },
  { id: "composite", title: "Composite", desc: "Components built from other components (composedOf)." },
  { id: "landing", title: "Landing", desc: "Hero, feature, pricing and other landing page sections." },
  { id: "location", title: "Location", desc: "Maps, place and seat pickers, Turkish regions and address search." },
  { id: "time", title: "Time", desc: "Booking, availability, time zones, recurrence, countdowns and timers." },
  { id: "entry", title: "Entry", desc: "Rich data entry: tags, mentions, emoji, calculator fields, colour palettes and bulk editing of records." },
  { id: "touch", title: "Touch", desc: "Phone and touch patterns: swipe actions on rows, one-handed mode and animated gesture hints." },
  { id: "workspace", title: "Workspace", desc: "Selection and data work: bulk action bar, filter chips, A–Z index rail, grouped lists, search results, speed dial, org charts, mind maps, dependency and family trees, import and export, bento grids (on march/behaviors/sortable and march/behaviors/lasso)." },
  { id: "text", title: "Text", desc: "Reading and teaching: kinetic type, text on a path, hand-drawn marks, footnotes and sidenotes, glossary tips, spoilers, show-original translations, link previews, consent-gated embeds, code walkthroughs and terminal demos." },
  { id: "confirm", title: "Confirm", desc: "Confirming what cannot be undone: hold to confirm, slide to confirm and a small confirm popover beside its button." },
  { id: "settings", title: "Settings", desc: "Settings screens: a searchable settings page, the sticky unsaved changes bar that warns on leave, per-field reset, settings import / export with a diff." },
  { id: "account", title: "Account", desc: "Account screens (UI only, every action a hook): sign in, sign up, forgot password, verify e-mail, magic link; account and workspace switcher, invites with roles, profile completion, download my data, account deletion, age gate, scroll-to-accept terms." },
  { id: "guide", title: "Guide", desc: "Guiding people through an app: keyboard shortcut sheet, idle-timeout warning, session expired screen, rate-limit countdown, onboarding checklist and new-feature beacon." },
  { id: "files", title: "Files", desc: "Working with files: a file explorer (grid / list, drag to move, rename), a previewer for any file type, a zip content viewer, a drop and paste zone, print preview and a share sheet." },
  { id: "device", title: "Device", desc: "The device under the page: battery and network status, a spirit level and a compass on the motion sensors (with a drawn stand-in), keep the screen awake, fullscreen and picture-in-picture buttons, the install-as-app prompt." },
  { id: "animation", title: "Animation", desc: "Animated icons and drawings on the motion engine: morphing icons, a vector animation player with its own JSON format, path drawing, shape morphing, sprite sheets, a cursor trail, emoji and sticker bursts, the circular theme switch." },
  { id: "calc", title: "Calculators", desc: "Calculators that draw what they compute: a graphing calculator with parameters, a unit converter, the periodic table, loan, budget and bill-split calculators (UI only: no money moves)." },
  { id: "life", title: "Everyday", desc: "Everyday life pages: a recipe card with a serving scaler and step timers, a nutrition label, a trip itinerary, a boarding pass, a CV builder that prints." },
  { id: "home", title: "Smart home", desc: "Smart-home controls: a light dimmer, a thermostat dial, a door lock and scene tiles." },
  { id: "sports", title: "Sports", desc: "Sports screens (not games): a tournament bracket, a league table, a live scoreboard, a match event timeline and a lineup on the pitch." },
  { id: "events", title: "Events", desc: "Event paper: a name badge and label designer and a participation certificate generator, both printing through PrintPreview." },
  { id: "company", title: "Company", desc: "Company pages: job listings with filters, an application tracker board, a team grid, a contact form with a map and a press kit." },
  { id: "configure", title: "Configurators", desc: "Configurators: a product configurator (steps, colour and trim, a turning preview, the price) and a translation key editor (missing keys, plural forms, right-to-left preview)." },
] as const satisfies readonly Category[];

export type CategoryId = (typeof CATEGORIES)[number]["id"];

