# Architecture Decision Records

The important decisions behind Chords & Scales, with the reasons and what they cost. Read this
before changing direction on any of them. If you change one, don't edit history: add a new
record that supersedes the old one and update the old one's status.

Format: **Context** (the situation), **Decision** (what we do), **Consequences** (what follows,
good and bad). Statuses: *Accepted*, *Superseded by ADR-n*, *Proposed*.

ADR-1 to ADR-13 come from the design interview behind [SPEC.md](SPEC.md) (decision IDs Q1–Q35).

| # | Decision | Status |
|---|---|---|
| 1 | [Rust core, Tauri 2 shell, Svelte + TypeScript UI](#adr-1-rust-core-tauri-2-shell-svelte--typescript-ui) | Accepted |
| 2 | [The theory core is a pure library, called as WASM from the UI](#adr-2-the-theory-core-is-a-pure-library-called-as-wasm-from-the-ui) | Accepted |
| 3 | [The fretboard and everything exportable are SVG](#adr-3-the-fretboard-and-everything-exportable-are-svg) | Accepted |
| 4 | [Storage behind one interface: Tauri files and a browser fallback](#adr-4-storage-behind-one-interface-tauri-files-and-a-browser-fallback) | Accepted |
| 5 | [Catalogs and rules are TOML data](#adr-5-catalogs-and-rules-are-toml-data) | Accepted |
| 6 | [12-TET pitch classes; spelling by a global sharp/flat preference](#adr-6-12-tet-pitch-classes-spelling-by-a-global-sharpflat-preference) | Accepted; spelling by key on the Progressions and Circle pages by ADR-72 |
| 7 | [Scale positions are generic: fret window and 3-notes-per-string](#adr-7-scale-positions-are-generic-fret-window-and-3-notes-per-string) | Accepted |
| 8 | [Chord voicings are generated, not looked up](#adr-8-chord-voicings-are-generated-not-looked-up) | Accepted |
| 9 | [Mood tags are derived from weighted interval rules](#adr-9-mood-tags-are-derived-from-weighted-interval-rules) | Accepted |
| 10 | [One window with a docked chord panel](#adr-10-one-window-with-a-docked-chord-panel) | Accepted |
| 11 | [One CSS theme system for the app and for exports](#adr-11-one-css-theme-system-for-the-app-and-for-exports) | Accepted |
| 12 | [Audio is a Web Audio string synth](#adr-12-audio-is-a-web-audio-string-synth) | Accepted |
| 13 | [English only](#adr-13-english-only) | Accepted |
| 14 | [The WASM package is built by wasm-pack into the app's source tree](#adr-14-the-wasm-package-is-built-by-wasm-pack-into-the-apps-source-tree) | Accepted |
| 15 | [Notes are MIDI numbers; intervals keep their degree labels](#adr-15-notes-are-midi-numbers-intervals-keep-their-degree-labels) | Accepted |
| 16 | [Releases are unsigned drafts built by CI from a version tag](#adr-16-releases-are-unsigned-drafts-built-by-ci-from-a-version-tag) | Accepted |
| 17 | [Stored documents: flat named TOML files, versioned settings, dialogs in Rust](#adr-17-stored-documents-flat-named-toml-files-versioned-settings-dialogs-in-rust) | Accepted; name rule extended by ADR-40 (`.css` documents) |
| 18 | [The fretboard component: absolute frets, string 1 on top, one keyboard grid](#adr-18-the-fretboard-component-absolute-frets-string-1-on-top-one-keyboard-grid) | Accepted |
| 19 | [Theme tokens are hand-written CSS, checked by tests](#adr-19-theme-tokens-are-hand-written-css-checked-by-tests) | Accepted; file layout and theme selection superseded by ADR-40 |
| 20 | [The scale catalog: one shared formula type, per-item errors, user ids replace built-ins](#adr-20-the-scale-catalog-one-shared-formula-type-per-item-errors-user-ids-replace-built-ins) | Accepted |
| 21 | [Tunings list strings low to high; positions come out in fretboard coordinates](#adr-21-tunings-list-strings-low-to-high-positions-come-out-in-fretboard-coordinates) | Accepted; WASM tuning API superseded by ADR-23 |
| 22 | [Scale positions filter the fretboard mapping; 3NPS patterns take the lowest octave that fits](#adr-22-scale-positions-filter-the-fretboard-mapping-3nps-patterns-take-the-lowest-octave-that-fits) | Accepted |
| 23 | [The scale explorer: one layout, user catalogs loaded alike, labels looked up from the core](#adr-23-the-scale-explorer-one-layout-user-catalogs-loaded-alike-labels-looked-up-from-the-core) | Accepted; the single-page layout superseded by ADR-51 |
| 24 | [Instrument settings: custom tunings saved by the core, stable generated ids, a catalog revision](#adr-24-instrument-settings-custom-tunings-saved-by-the-core-stable-generated-ids-a-catalog-revision) | Accepted |
| 25 | [The tab view: core positions in playing order, absolute frets, never mirrored, stored without a version bump](#adr-25-the-tab-view-core-positions-in-playing-order-absolute-frets-never-mirrored-stored-without-a-version-bump) | Accepted |
| 26 | [Custom scales: a generic interval-set editor, names unique in the catalog, checks in the core](#adr-26-custom-scales-a-generic-interval-set-editor-names-unique-in-the-catalog-checks-in-the-core) | Accepted |
| 27 | [The chord catalog: suffix symbols in the data, a full stack per chord, shared file reader](#adr-27-the-chord-catalog-suffix-symbols-in-the-data-a-full-stack-per-chord-shared-file-reader) | Accepted |
| 28 | [Audio: a rendered Karplus–Strong buffer, an injectable engine, nothing before a gesture](#adr-28-audio-a-rendered-karplusstrong-buffer-an-injectable-engine-nothing-before-a-gesture) | Accepted |
| 29 | [Chord symbols: the parser reads the catalog, fallbacks never guess, errors carry a position](#adr-29-chord-symbols-the-parser-reads-the-catalog-fallbacks-never-guess-errors-carry-a-position) | Accepted |
| 30 | [Harmonize: stack thirds in the scale, number by the scale's own degrees](#adr-30-harmonize-stack-thirds-in-the-scale-number-by-the-scales-own-degrees) | Accepted |
| 31 | [Reverse lookup and the scale finder: contain every note, inversions are cheap, omissions cost more](#adr-31-reverse-lookup-and-the-scale-finder-contain-every-note-inversions-are-cheap-omissions-cost-more) | Accepted |
| 32 | [The chord panel: one chosen chord drawn on the explorer neck, degrees behind a seam](#adr-32-the-chord-panel-one-chosen-chord-drawn-on-the-explorer-neck-degrees-behind-a-seam) | Accepted; the chord on the neck and the `[chord_panel]` dock superseded by ADR-54 |
| 33 | [Chord names: the style is passed to one formatter call; typed symbols are read as you type](#adr-33-chord-names-the-style-is-passed-to-one-formatter-call-typed-symbols-are-read-as-you-type) | Accepted |
| 34 | [The harmonize view: a row over the panel's seam, one chord size, clicks choose a degree](#adr-34-the-harmonize-view-a-row-over-the-panels-seam-one-chord-size-clicks-choose-a-degree) | Accepted; the Harmonize button moved to the tool row by ADR-52; a click opens the Chords page (ADR-54) |
| 35 | [Voicings: a pruned search over one fret per string, a hand model, one score](#adr-35-voicings-a-pruned-search-over-one-fret-per-string-a-hand-model-one-score) | Accepted |
| 36 | [Custom chords: the scale editor on two octaves, suffixes unique and readable, checks in the core](#adr-36-custom-chords-the-scale-editor-on-two-octaves-suffixes-unique-and-readable-checks-in-the-core) | Accepted |
| 37 | [The voicing browser: diagrams from the core's result, saved constraints, one chosen shape on the neck](#adr-37-the-voicing-browser-diagrams-from-the-cores-result-saved-constraints-one-chosen-shape-on-the-neck) | Accepted; diagram orientation and the shape text under each diagram superseded by ADR-49; the shape on the neck and Show all positions superseded by ADR-54; Strum for the chosen shape superseded by ADR-68 |
| 38 | [Reverse lookup on the neck: a select mode, the lowest pitch as the bass, results chosen through the existing inputs](#adr-38-reverse-lookup-on-the-neck-a-select-mode-the-lowest-pitch-as-the-bass-results-chosen-through-the-existing-inputs) | Accepted; the Select notes button moved to the tool row by ADR-52; a chord click opens the Chords page, a scale click keeps the chord (ADR-54) |
| 39 | [Mood tags: features from semitones, one weight table per tag, a threshold per kind, user rules merged per key](#adr-39-mood-tags-features-from-semitones-one-weight-table-per-tag-a-threshold-per-kind-user-rules-merged-per-key) | Accepted |
| 40 | [Themes: CSS files with a light and/or dark scheme, applied at runtime, user themes as CSS documents](#adr-40-themes-css-files-with-a-light-andor-dark-scheme-applied-at-runtime-user-themes-as-css-documents) | Accepted |
| 41 | [Tag filters: chips per picker, AND, the choice never jumps, `tags.toml` read with the user catalogs](#adr-41-tag-filters-chips-per-picker-and-the-choice-never-jumps-tagstoml-read-with-the-user-catalogs) | Accepted |
| 42 | [Random pick: a button per picker, from what the picker shows, never the pair on screen](#adr-42-random-pick-a-button-per-picker-from-what-the-picker-shows-never-the-pair-on-screen) | Accepted |
| 43 | [The export sheet: items store their inputs, one `sheet.toml`, its own scoped theme](#adr-43-the-export-sheet-items-store-their-inputs-one-sheettoml-its-own-scoped-theme) | Accepted; a tab item's look added by ADR-64 |
| 44 | [Standalone exports: the sheet's subtree with resolved inline styles, a format key for saving](#adr-44-standalone-exports-the-sheets-subtree-with-resolved-inline-styles-a-format-key-for-saving) | Accepted; local `url(#…)` references added by ADR-63; growing for wide tabs by ADR-66 |
| 45 | [PNG from the standalone SVG on a canvas, bytes as the raw IPC body, printing through Rust, no unconfirmed overwrite](#adr-45-png-from-the-standalone-svg-on-a-canvas-bytes-as-the-raw-ipc-body-printing-through-rust-no-unconfirmed-overwrite) | Accepted |
| 46 | [The root picker is an editable combobox whose list always shows all 17 names](#adr-46-the-root-picker-is-an-editable-combobox-whose-list-always-shows-all-17-names) | Accepted |
| 47 | [A start fret for voicings: a constraint in the core, applied where the search starts](#adr-47-a-start-fret-for-voicings-a-constraint-in-the-core-applied-where-the-search-starts) | Accepted |
| 48 | [Built-in themes after editor palettes: the original's own variants, nudged to pass the rules, credited in the file](#adr-48-built-in-themes-after-editor-palettes-the-originals-own-variants-nudged-to-pass-the-rules-credited-in-the-file) | Accepted |
| 49 | [Chord diagrams lie like the neck: strings across, the nut on the left, the lowest fret numbered under its column](#adr-49-chord-diagrams-lie-like-the-neck-strings-across-the-nut-on-the-left-the-lowest-fret-numbered-under-its-column) | Accepted; superseded in part by ADR-59 (the shape is written under the list's diagrams again) and ADR-60 (the fret number reads `3fr`) |
| 50 | [Collapsible side panels: one stateless component, the parent keeps the state and the width, a table per panel](#adr-50-collapsible-side-panels-one-stateless-component-the-parent-keeps-the-state-and-the-width-a-table-per-panel) | Superseded by ADR-51 |
| 51 | [Three pages under one toolbar, pickers in a drawer, instrument in the toolbar, Sound and Appearance in a dialog](#adr-51-three-pages-under-one-toolbar-pickers-in-a-drawer-instrument-in-the-toolbar-sound-and-appearance-in-a-dialog) | Accepted; the Chords page detailed by ADR-54; the Scales page's order superseded by ADR-55 |
| 52 | [The Scales tool row: the toggles in one row, their panels under it, in button order](#adr-52-the-scales-tool-row-the-toggles-in-one-row-their-panels-under-it-in-button-order) | Accepted; the row's place above the neck superseded by ADR-55 |
| 53 | [The app shell: stateless drawer, light-dismiss overlays, a native Settings dialog, pages kept mounted, `page` at the top of the settings](#adr-53-the-app-shell-stateless-drawer-light-dismiss-overlays-a-native-settings-dialog-pages-kept-mounted-page-at-the-top-of-the-settings) | Accepted |
| 54 | [The Chords page: the picker in the drawer, a heading row over the shapes, no chord on any neck](#adr-54-the-chords-page-the-picker-in-the-drawer-a-heading-row-over-the-shapes-no-chord-on-any-neck) | Accepted; the grid's fixed diagram scale superseded by ADR-59; no chord on any neck superseded by ADR-68 for the Chords page (its own neck, the chosen shape marked on it); the Scales neck still shows the scale only |
| 55 | [The Scales page, neck first: summary row, neck, tool row, tab](#adr-55-the-scales-page-neck-first-summary-row-neck-tool-row-tab) | Accepted; the minimum width's figures updated by ADR-58; the inline notes are the plain form since ADR-64 |
| 56 | [The UI style pass: shared control styles, segmented toggles, quieter neck, cards, empty states](#adr-56-the-ui-style-pass-shared-control-styles-segmented-toggles-quieter-neck-cards-empty-states) | Accepted; control styles detailed by ADR-57; the neck's open questions decided by ADR-58; grey rings one of four styles since ADR-61 |
| 57 | [Shared control styles in base.css under `:where()`; text fields keep the strong border](#adr-57-shared-control-styles-in-basecss-under-where-text-fields-keep-the-strong-border) | Accepted |
| 58 | [The roomier neck everywhere, the same minimum width, dimmed rings held to 1.5:1](#adr-58-the-roomier-neck-everywhere-the-same-minimum-width-dimmed-rings-held-to-151) | Accepted; grey rings one of four styles since ADR-61 |
| 59 | [Voicing cards: the diagram fills its card, a shape footer, an unmistakable chosen card](#adr-59-voicing-cards-the-diagram-fills-its-card-a-shape-footer-an-unmistakable-chosen-card) | Accepted; the grid beside a panel since ADR-68 |
| 60 | [Clearer chord diagrams: a narrow barre in the dot colour, `3fr` in text colour, drawn × and ○ beside the nut](#adr-60-clearer-chord-diagrams-a-narrow-barre-in-the-dot-colour-3fr-in-text-colour-drawn--and--beside-the-nut) | Accepted; open strings by degree since ADR-68 |
| 61 | [Fretboard looks: the neck's style is the user's choice, part by part](#adr-61-fretboard-looks-the-necks-style-is-the-users-choice-part-by-part) | Accepted; every note's edge extended by ADR-63 and ADR-65; the spoken names with finger lanes by ADR-67 |
| 62 | [Fingers for scale positions: one hand of five frets, decided per string, none rather than a guess](#adr-62-fingers-for-scale-positions-one-hand-of-five-frets-decided-per-string-none-rather-than-a-guess) | Accepted |
| 63 | [Boards: shading that only moves away from what is drawn on it, wood around every note, gradients in exports by local reference](#adr-63-boards-shading-that-only-moves-away-from-what-is-drawn-on-it-wood-around-every-note-gradients-in-exports-by-local-reference) | Accepted; the edges extended to marked boards by ADR-65 |
| 64 | [Coloured scale legend and tab, also on the sheet](#adr-64-coloured-scale-legend-and-tab-also-on-the-sheet) | Accepted |
| 65 | [Marking the position: a region from the view model, room only when marked, a tint that notes don't touch](#adr-65-marking-the-position-a-region-from-the-view-model-room-only-when-marked-a-tint-that-notes-dont-touch) | Accepted; the spoken names with finger lanes by ADR-67 |
| 66 | [An SVG or PNG export grows to hold a tab wider than the sheet](#adr-66-an-svg-or-png-export-grows-to-hold-a-tab-wider-than-the-sheet) | Accepted |
| 67 | [Finger lanes: a tint with gaps for wires and strings, a badge in the note's corner, nothing where the core names no finger](#adr-67-finger-lanes-a-tint-with-gaps-for-wires-and-strings-a-badge-in-the-notes-corner-nothing-where-the-core-names-no-finger) | Accepted; on chord shapes by ADR-74 |
| 68 | [Chords page looks: one look for both pages, a neck, the chosen shape beside the grid](#adr-68-chords-page-looks-one-look-for-both-pages-a-neck-the-chosen-shape-beside-the-grid) | Accepted; the diagrams' look detailed by ADR-70; the chosen shape's panel detailed by ADR-73 |
| 69 | [Fingers for chord voicings: hand order, one finger per fret from the lowest fretted fret, a barre is 1](#adr-69-fingers-for-chord-voicings-hand-order-one-finger-per-fret-from-the-lowest-fretted-fret-a-barre-is-1) | Accepted |
| 70 | [Chord diagrams in the look: the board past the outer strings, wood around every note, open strings as rings beside the nut](#adr-70-chord-diagrams-in-the-look-the-board-past-the-outer-strings-wood-around-every-note-open-strings-as-rings-beside-the-nut) | Accepted |
| 71 | [Progressions and the circle of fifths: two new pages, the timeline layout](#adr-71-progressions-and-the-circle-of-fifths-two-new-pages-the-timeline-layout) | Accepted |
| 72 | [Spelling by key on the Progressions and Circle pages](#adr-72-spelling-by-key-on-the-progressions-and-circle-pages) | Accepted; the core's module detailed by ADR-75 |
| 73 | [The chosen shape's panel: at the grid's right, first in Tab order, sticky under the measured toolbar, said once](#adr-73-the-chosen-shapes-panel-at-the-grids-right-first-in-tab-order-sticky-under-the-measured-toolbar-said-once) | Accepted |
| 74 | [Finger numbers on chord shapes: the neck's lanes on the Chords neck, a smaller badge over the wire on diagrams, no badge for open strings there](#adr-74-finger-numbers-on-chord-shapes-the-necks-lanes-on-the-chords-neck-a-smaller-badge-over-the-wire-on-diagrams-no-badge-for-open-strings-there) | Accepted |
| 75 | [Spelling by key in the core: a `Key` value, letters counted by interval labels, chromatic notes by one table, chord roots by their place, a flagged fallback per note](#adr-75-spelling-by-key-in-the-core-a-key-value-letters-counted-by-interval-labels-chromatic-notes-by-one-table-chord-roots-by-their-place-a-flagged-fallback-per-note) | Accepted |
| 76 | [Progressions in the core: places, not names; one numeral writer; the quality from the chord's symbol; minor keys count their own degrees](#adr-76-progressions-in-the-core-places-not-names-one-numeral-writer-the-quality-from-the-chords-symbol-minor-keys-count-their-own-degrees) | Accepted |
| 77 | [Key relationships in the core: the circle by signature, related keys named within seven accidentals, chords from Harmonize spelled by key, pivots by sound](#adr-77-key-relationships-in-the-core-the-circle-by-signature-related-keys-named-within-seven-accidentals-chords-from-harmonize-spelled-by-key-pivots-by-sound) | Accepted |
| 78 | [Built-in progressions: numerals and beats in TOML, checked whole; the user's file beside them, apart](#adr-78-built-in-progressions-numerals-and-beats-in-toml-checked-whole-the-users-file-beside-them-apart) | Accepted |
| 79 | [Voice leading in the core: the generator's shapes as candidates, one cost, an exact search](#adr-79-voice-leading-in-the-core-the-generators-shapes-as-candidates-one-cost-an-exact-search) | Accepted; the capo helper ranks capos by its own cost, not `cost` (ADR-82) |
| 80 | [Harmonic analysis in the core: functions by degree, chromatic chords by sound in a fixed order, the analysed place, patterns by root and quality](#adr-80-harmonic-analysis-in-the-core-functions-by-degree-chromatic-chords-by-sound-in-a-fixed-order-the-analysed-place-patterns-by-root-and-quality) | Accepted |
| 81 | [Suggestions in the core: rules as conditions and chords in TOML, the analysed chord, patterns from the analysis, chord-scales by fit to the key](#adr-81-suggestions-in-the-core-rules-as-conditions-and-chords-in-toml-the-analysed-chord-patterns-from-the-analysis-chord-scales-by-fit-to-the-key) | Accepted |
| 82 | [Capo helper: Open shapes at every capo from 0 to 7, ranked by a cost comparable across capos, shapes named as played](#adr-82-capo-helper-open-shapes-at-every-capo-from-0-to-7-ranked-by-a-cost-comparable-across-capos-shapes-named-as-played) | Accepted |
| 83 | [The Progressions page's shell: a working copy saved as the user's, tags only on built-ins, `progressions.toml` through `UserCatalogs`](#adr-83-the-progressions-pages-shell-a-working-copy-saved-as-the-users-tags-only-on-built-ins-progressionstoml-through-usercatalogs) | Accepted |
| 84 | [The bars: one card per chord, the model's numeral on it, the analysis in the note, edits recorded as whole drafts](#adr-84-the-bars-one-card-per-chord-the-models-numeral-on-it-the-analysis-in-the-note-edits-recorded-as-whole-drafts) | Accepted |
| 85 | [The chord palette and suggestions: the core names the chords, one insert path, a symbol or a numeral typed, Use acts at once](#adr-85-the-chord-palette-and-suggestions-the-core-names-the-chords-one-insert-path-a-symbol-or-a-numeral-typed-use-acts-at-once) | Accepted |
| 86 | [The shapes strip: the core's voice leading on the working copy, the lock stored on the chord, the mode a setting](#adr-86-the-shapes-strip-the-cores-voice-leading-on-the-working-copy-the-lock-stored-on-the-chord-the-mode-a-setting) | Accepted |
| 87 | [Playback of a progression: scheduled ahead on the audio clock, beats not seconds, the shape lookup in one place](#adr-87-playback-of-a-progression-scheduled-ahead-on-the-audio-clock-beats-not-seconds-the-shape-lookup-in-one-place) | Accepted |

---

## ADR-1: Rust core, Tauri 2 shell, Svelte + TypeScript UI

**Context.** The owner wanted a Rust backend with an HTML/CSS frontend, possibly Tauri 2. The
app is a public product on Windows, macOS and Linux, and the UI has a lot of interactive state
(pickers, panels, filters, editors).

**Decision.** Tauri 2 desktop shell. Frontend in Svelte + TypeScript, built with Vite and pnpm.
Music theory in Rust (ADR-2). Monorepo: Cargo workspace (`crates/theory`, `crates/theory-wasm`)
plus `app/` with `app/src-tauri/`. Dual license MIT / Apache-2.0.

**Consequences.**
- Small binaries on all three platforms; builds through GitHub Actions.
- A JS toolchain is required (Node + pnpm), unlike a plain-HTML Tauri app.
- Svelte keeps interactive SVG and panel state short; the static build also runs in a browser.

## ADR-2: The theory core is a pure library, called as WASM from the UI

**Context.** The theory math (intervals, scales, chord naming, voicings) is tiny. A native
"backend" behind Tauri IPC would make every fretboard update an async round trip and would need
a second integration for a web version.

**Decision.** `crates/theory` is a pure Rust library: no IO, no UI, no `wasm-bindgen`.
`crates/theory-wasm` exposes it to the frontend with `wasm-bindgen`, one module per core area
(`notes.rs`, `scales.rs`, `fretboard.rs`, …), so parallel work rarely touches the same file.
The frontend calls the WASM package directly, also inside Tauri. The frontend does no theory
itself.

**Consequences.**
- Synchronous calls from the UI, no IPC for theory.
- A web build later needs only a different `Storage` (ADR-4).
- All theory is testable with `cargo test`; the binding layer needs only thin TS-side tests.
- Core types that cross the boundary need serde/TS-friendly shapes; keep them simple.

## ADR-3: The fretboard and everything exportable are SVG

**Context.** The fretboard has at most 9 strings × 27 frets. It must be crisp at any size,
clickable per position, themeable, and exportable to PDF, PNG, SVG and HTML (v4).

**Decision.** Fretboard, tab view and chord diagrams are SVG rendered by Svelte components,
styled with the CSS theme tokens (ADR-11).

**Consequences.** Export reuses the screen rendering instead of a second renderer. Canvas-level
performance isn't needed at this size.

## ADR-4: Storage behind one interface: Tauri files and a browser fallback

**Context.** Settings, the last view, custom scales/chords/tunings, presets and tag-rule
overrides must persist as plain, hand-editable files in the OS app-data folder. Developing the
UI in a normal browser (`pnpm dev`) is much faster than rebuilding the Tauri app.

**Decision.** The frontend talks to a TypeScript `Storage` interface that reads and writes named
TOML documents. Two implementations: Tauri (Rust commands writing atomically to the app-data
folder) and browser (localStorage), selected at startup. Both run the same test suite. Tauri
commands are used only for filesystem work; theory never goes over IPC (ADR-2).

**Consequences.**
- The whole app works in a browser during development, and a web version is a small step.
- A new stored document must work in both implementations; the shared tests enforce it.
- Corrupt or old files fall back to defaults with a visible warning, never a crash.

## ADR-5: Catalogs and rules are TOML data

**Context.** The catalog is broad (modes, harmonic/melodic minor modes, pentatonics, blues,
bebop, symmetric, exotic scales; triads to altered and extended chords), users add their own
items, and the mood-tag rules (ADR-9) need tuning without recompiling.

**Decision.** Scales, chords, tunings and tag rules live in TOML files under
`crates/theory/data/`, embedded with `include_str!`. Scales and chords share one formula format
(interval lists such as `["1", "b3", "5"]`). User files in the same format are merged on top.
Validation tests reject broken entries (unknown fields, duplicate ids, intervals out of order).

**Consequences.** Adding a scale is a data change with a test as a safety net. User items are
treated exactly like built-in ones everywhere.

## ADR-6: 12-TET pitch classes; spelling by a global sharp/flat preference

**Context.** Theory-correct spelling per key (G♭ in D♭ major, double sharps in some minors) is
complex, and many scales in the catalog have no clear key signature.

**Decision.** Notes are 12-TET pitch classes. A global sharp/flat preference spells every note,
except the root, which keeps the spelling the user typed or picked (D♭ stays D♭ with sharps on).
No microtonal support.

**Consequences.**
- Simple and predictable. Some keys show non-standard spellings (F♯ inside D♭ major). Accepted.
- Moving to per-key spelling later means a new ADR and a spelling module change, not a model
  change: pitch classes stay the base.

## ADR-7: Scale positions are generic: fret window and 3-notes-per-string

**Context.** The tab view shows a scale in one position. CAGED only makes sense for standard
6-string tuning; the app supports any tuning and 4–9 strings.

**Decision.** Two position systems: a user-chosen fret window (start fret + span), and generated
3-notes-per-string patterns. No CAGED.

**Consequences.** Both work for every tuning and string count. Players who think in CAGED
don't get it.

## ADR-8: Chord voicings are generated, not looked up

**Context.** With custom tunings and 4–9 strings, no static chord-shape library can cover every
case.

**Decision.** A voicing generator in the core searches fingerable shapes with adjustable
constraints (max fret span, default 4; open strings, inversions, muted strings allowed or not),
requires root and 3rd (the 5th may be dropped), and ranks by span, strings played and position.

**Consequences.** Works for any tuning. Ranking will need tuning against what players expect.

## ADR-9: Mood tags are derived from weighted interval rules

**Context.** Filtering by mood (sad, evil, jazzy, dissonant, …) was wanted. These are
subjective; hand-assigning them doesn't scale to custom items.

**Decision.** A TOML rule file gives each interval feature (♭2, ♭3, ♯4, tritone, ♭9, 7th/9th
extensions, …) a weight per tag. An item gets every tag whose score passes the threshold, so an
item can have several tags. A user rules file in the app-data folder can change weights and add
tags; there is no in-app rule editor.

**Consequences.** Custom scales and chords get tags automatically. Tag quality depends on the
weights; expect iteration on the default rules. The format must be documented for users.

## ADR-10: One window with a docked chord panel

**Context.** The idea mentioned chords in a "separate window".

**Decision.** Chords show in a resizable, collapsible panel docked in the main window. No
second OS window.

**Consequences.** One state, no cross-window sync, and it works the same in a browser.

## ADR-11: One CSS theme system for the app and for exports

**Context.** Exports (v4) should come in selectable themes, and the app needs light/dark.

**Decision.** Themes are sets of CSS custom properties (tokens: surfaces, text, fretboard parts,
a colour-blind-safe degree palette). The app follows the OS light/dark preference by default;
a theme can be chosen explicitly. Exports render with the same tokens, so an export looks like
the screen.

**Consequences.** The token names are a contract from v1 on; renaming one is a breaking change
for user themes. Nothing may rely on colour alone (root also differs by shape).

## ADR-12: Audio is a Web Audio string synth

**Context.** Hearing notes, scales and chords helps practice. Sampled instruments add megabytes
and licensing questions.

**Decision.** A plucked-string synth (Karplus–Strong) in Web Audio, in the frontend. No samples.

**Consequences.** Tiny, works in Tauri and the browser. It sounds like a synth, not a recorded
guitar.

## ADR-13: English only

**Context.** The app is public, but translation and alternative note naming (German H/B,
solfège) add work to every UI change.

**Decision.** UI text and note names are English. No i18n framework for now.

**Consequences.** Adding languages later means extracting strings across the UI.

## ADR-14: The WASM package is built by wasm-pack into the app's source tree

**Context.** ADR-2 has the UI call `crates/theory-wasm` as WASM. Something has to compile it,
generate the JS glue and TypeScript types, and put them where Vite, svelte-check and vitest
find them, on every OS, from a fresh clone, without a separate install step that can drift
from the `wasm-bindgen` crate version.

**Decision.** `wasm-pack build --target web` builds `crates/theory-wasm` into
`app/src/lib/wasm/` (generated, git-ignored). wasm-pack is an npm dev dependency of `app/`, so
`pnpm install` provides it (its download script is allowed in `app/pnpm-workspace.yaml`); it
fetches the `wasm-bindgen` CLI matching the crate version itself. The `wasm` script runs it,
and `dev`, `build`, `check` and `test` run `wasm` first. The `web` target needs no Vite plugin:
`app/src/lib/theory.ts` loads the module once with `initTheory()` before the app mounts, and
re-exports the bindings; components import theory functions from there. Tests pass the
module bytes to `initTheory()` from a vitest setup file, since jsdom can't fetch the file.

**Consequences.**
- One command (`pnpm --dir app install`) after the Rust and Node prerequisites; no
  `cargo install`.
- Every `dev`/`build`/`check`/`test` run rebuilds the WASM (seconds when nothing changed).
  `lint` doesn't need it.
- Loading is asynchronous once, at startup; every call after that is synchronous.
- A bundler-target build (ESM WASM imports via a Vite plugin) would drop `initTheory()`;
  switching means a new ADR.

## ADR-15: Notes are MIDI numbers; intervals keep their degree labels

**Context.** Every theory feature builds on one note model (M1.1). Pitches need an octave for
tunings and the fretboard, intervals need names for dot labels and formulas (`b3`, `#4`, `13`),
and note names arrive typed by users (`Db`, `D♭`), from TOML catalogs and from storage.

**Decision.** In `crates/theory/src/notes/`:

- A `PitchClass` is 0–11. A `Note` is a MIDI number 0–127 (C4 = 60, scientific octaves);
  transposing out of that range returns `None` rather than wrapping or saturating.
- An `Interval` is ascending: a degree (1, 2, … 13, …) plus an accidental relative to the major
  scale, its semitones following from the label. Labels are kept as given, so `#4` and `b5` are
  different intervals of 6 semitones. Where only a width is known (between two notes, a
  semitone picker) the default label is `1 b2 2 b3 3 4 b5 5 b6 6 b7 7`, plus 7 degrees per
  octave (`b9`, `13`); scales and chords that mean `#4` or `#11` say so in their own labels.
- A `NoteName` is a letter plus an accidental up to a double sharp or flat. `Spelling` applies
  ADR-6: naturals or one sharp or flat by the global preference; the root's pitch class is
  spelled as the root.
- Parsing accepts ASCII and Unicode (`b`/`♭`, `#`/`♯`, `bb`/`𝄫`, `##`/`x`/`𝄪`, either letter
  case) and returns a `ParseError` value, never panics. `Display` is ASCII (for TOML, storage
  and logs). The WASM layer returns Unicode, for display, and turns errors into thrown JS
  `Error`s.

**Consequences.**
- One integer per note and per pitch class: cheap to pass to the UI as numbers.
- Notes below C-1 or above G9 can't be represented; no guitar or bass gets near either end.
- Mood-tag rules and dot labels can tell `#4` from `b5` where a formula says which it means;
  intervals measured between notes get the default label.
- The Unicode double sharp and flat (`𝄪`, `𝄫`) need a font that has them. Only a root typed
  that way shows them, since the preference spells with single accidentals.

## ADR-16: Releases are unsigned drafts built by CI from a version tag

**Context.** Every milestone from M1 on ends in a public release for Windows, macOS and Linux
(SPEC §1, §2.4). Installers must come from CI, not from someone's machine, and the version in
the installers, the tag and the release notes must agree. Code signing needs paid
certificates (Windows) and an Apple Developer account with notarisation (macOS); SPEC §1
defers it, together with auto-update.

**Decision.** `.github/workflows/release.yml` runs on tags `v<semver>`. Its first job runs
`scripts/check-release.mjs` (Node, no dependencies, self-tested with `node --test`): the tag
minus `v` must equal the workspace version in `Cargo.toml`, every workspace crate's version
and its `Cargo.lock` entry, `app/package.json`, and `tauri.conf.json` (which has no version of
its own and inherits the Tauri crate's), and `CHANGELOG.md` must have a non-empty section for
it. Only then do the build jobs start: `tauri-apps/tauri-action` builds Windows NSIS, a
universal macOS dmg and a Linux AppImage plus deb (on the oldest supported Ubuntu, for glibc
compatibility); each job only builds and uploads its bundles as workflow artifacts. A final
job, the only one with `contents: write`, renames the files to URL-safe names, writes
`SHA256SUMS.txt` over all of them and creates a **draft** release whose body is the
`CHANGELOG.md` section (a pre-release when the version has one). A person publishes it after
checking the installers. Release notes come from the hand-written changelog, not from
GitHub's generated notes, because PR titles describe work, not what users get. Builds are
unsigned.

**Consequences.**
- A mismatched version or a missing changelog section fails within seconds, before any build.
- A release appears only when all three platforms built; no half-filled drafts.
- Releasing means one PR (versions + changelog section) and one tag; CONTRIBUTING.md has the
  steps.
- Unsigned builds trigger Windows SmartScreen and macOS Gatekeeper warnings; README explains
  how to open them. Signing, notarisation and an updater are later work and a new ADR.
- No Rust build cache in release builds: slower (one universal macOS build compiles twice),
  but nothing from earlier runs ends up in an installer.

## ADR-17: Stored documents: flat named TOML files, versioned settings, dialogs in Rust

**Context.** ADR-4 puts storage behind one interface of named TOML documents with a Tauri and
a browser implementation. That leaves open what a name may be and where it lands on disk, how
the settings file evolves without crashing on old or hand-broken files, and how import/export
reaches files outside the app-data folder without handing the webview filesystem access.

**Decision.**
- A document name is 1–64 characters of `a-z`, `0-9`, `-`, `_`, starting with a letter or
  digit, and not a Windows device name (`con`, `nul`, `com1`, …). Document `settings` is the
  file `<app-data>/settings.toml`, directly in the folder Tauri reports as `app_data_dir`; in
  the browser it is the localStorage entry `chords-and-scales:document:settings`. Names are
  checked in TypeScript and again in Rust before any path is built, against one shared list of
  cases (`app/src/lib/storage/names.fixture.json`). Lowercase only, so names can't collide on
  case-insensitive filesystems, and no separators or dots, so a name can't leave the folder.
- Writes go to a temporary file in the same folder, flushed, then renamed over the document.
- `settings.toml` has a top-level `version` (1 now) and snake_case tables `display`,
  `instrument`, `last_view`. A missing value takes its default silently, so a hand-written file
  can be minimal; an invalid or unknown value falls back to its default and is named in a
  warning. A file that isn't TOML, has no version, or has a version with no migration path
  (older without a migration step, or newer than the app) is copied to `settings-backup.toml`
  and replaced by the defaults, with a warning. Format changes bump the version and add a step
  to the `MIGRATIONS` table in `app/src/lib/settings/schema.ts`.
- Settings load once at start and are saved on every change; a missing file is created with
  the defaults so there is always a file to edit. Tuning, root and scale are stored as plain
  strings; whether they name a catalog entry is checked where the catalogs are used.
- Import and export open native dialogs from Rust (`tauri-plugin-dialog` used only on the Rust
  side). The webview gets no dialog or fs plugin permissions: it can only write to a path the
  user picked in a save dialog and read a file the user picked in an open dialog. The app's
  own commands are declared in `build.rs`, so each needs an explicit `allow-<command>` entry in
  `capabilities/default.json`. In the browser, export is a Blob download and import a file
  input. Imported files must parse as TOML and are stored under their file name, or under a
  name the caller gives.
- TOML in TypeScript is parsed and written with `smol-toml`.

**Consequences.**
- Every stored file is visible and editable in one folder; a typo costs one value, not all
  settings, and a broken file is kept rather than overwritten.
- Writing settings from the app drops comments a user added to `settings.toml` (the
  serializer writes its own header). Accepted for settings; catalog-style user files are
  rewritten only when the user saves in an editor.
- No subfolders: a future need (e.g. many presets) means a new name rule or a new ADR.
- A newer app's settings file is unusable for an older app (backed up, then defaults).

## ADR-18: The fretboard component: absolute frets, string 1 on top, one keyboard grid

**Context.** The fretboard (`app/src/lib/fretboard/`, M1.5) is built before the core can feed
it, and the scale explorer, chord overlay, settings and export all build on its props. Its
coordinates, its look at 12 and at 27 frets, and how it is used without a mouse have to be
settled once.

**Decision.**
- Presentational: it takes `strings`, `frets`, `capo`, `leftHanded`, `colorByDegree` and dots
  `{string, fret, label, role: root|tone|dim, degree}` and calls `onactivate({string, fret})`.
  Labels come computed from the core; the component knows no notes.
- String 1 is the highest-pitched string, drawn at the top. `fret` is the absolute fret on the
  neck (0 = open). With a capo the frets below it are shaded and not part of the grid, matching
  the core, which excludes them.
- Real fret spacing (1 − 2^(−n/12) of the scale length) over a drawing of fixed width, so a
  given container shows the same string spacing for any fret count. Dots shrink only when the
  last fret space can't hold a full one (27 frets).
- Root is a square, other notes circles, dimmed notes smaller circles: shape and size carry the
  meaning, colour adds to it (ADR-11). `degree` (semitones above the root) picks
  `--degree-<n>` when colouring by degree.
- Keyboard and screen readers: an ARIA grid (rows = strings, cells = playable frets) with a
  roving tab stop. Arrow keys move in drawing direction (mirrored when left-handed), Home/End
  go to the first/last fret, Enter/Space activate. Each cell is named like "String 2, fret 5,
  C, root".
- Components are looked at on dev-only fixture pages, separate Vite HTML entries in
  `app/dev/` with hand-written data. `vite build` only builds `index.html`, so they never ship.

**Consequences.**
- Callers convert to absolute frets and string-1-on-top once, in the core's mapping (M1.3).
- At 27 frets the high frets are narrow and the dots smaller than at 24; a "compressed"
  spacing would need a new prop and ADR.
- One tab stop keeps Tab moving through the app quickly; reaching a position takes arrow keys.
- Fixture data is static, so it never does theory in TypeScript, but it doesn't follow the
  user's tuning either.

## ADR-19: Theme tokens are hand-written CSS, checked by tests

**Context.** ADR-11 makes the theme tokens a contract for the app and for v4 export and user
themes. The app needs light and dark, following the OS unless the user picks one, and the
token values must meet WCAG AA contrast in both. The values have to live somewhere both the
browser and a contrast test can read, without a build step or a second copy that can drift.

**Decision.** `app/src/styles/tokens.css` is the single source: plain custom properties with
opaque `#rrggbb` values. Light is the `:root` default; a `prefers-color-scheme: dark` block
applies dark unless `data-theme="light"` is on the root element, and a
`:root[data-theme="dark"]` block applies dark regardless of the OS. `applyTheme()` in
`app/src/styles/theme.ts` sets or clears `data-theme` for a `'system' | 'light' | 'dark'`
preference. A vitest test parses `tokens.css` with the DOM's CSS parser and checks that both
themes define exactly the token list, that the two dark blocks are identical, the WCAG AA
contrast pairs (4.5:1 for text, 3:1 for graphics) and that the 12 degree colours stay apart
in OKLab, including under simulated protanopia, deuteranopia and tritanopia. Another test
checks every token has a row in `docs/theme-tokens.md`. Names follow `--<area>[-<part>]`, and
`--<fill>-text` is the text colour on the fill `--<fill>`.

**Consequences.**
- No generator and no runtime injection: exports can embed the same file, and a theme is just
  a block of the same properties.
- The dark values are written twice (CSS can't share one block between a media query and an
  attribute selector without `light-dark()`, which older WebKitGTK lacks); the test catches
  drift.
- `light-dark()`, translucent values and `var()` references between tokens are out until the
  test can resolve them.
- jsdom ignores media queries, so the OS-preference path is checked structurally and by hand,
  not by a rendering test.

*Superseded in part by ADR-40:* `tokens.css`, its `:root`/media-query/`data-theme` blocks and
`styles/theme.ts` are replaced by theme files with `[data-scheme]` blocks, applied at runtime
with `data-scheme` on the root element. The token contract, the value rules and the contrast
test stay.

## ADR-20: The scale catalog: one shared formula type, per-item errors, user ids replace built-ins

**Context.** M1.2 fixes the TOML format that scales and, later, chords (M2.1) are written in
(ADR-5). Chords need compound intervals (`9`, `#11`, `13`); scales stay within the octave.
User scale files are hand-edited (SPEC §3.2), so one broken entry must not hide the rest, and
a user may want to change a built-in scale, not only add new ones. The UI needs the catalog
as data it can list and group, without doing theory (ADR-2).

**Decision.**

- `theory::Formula` is the shared type: a list of `Interval`s (ADR-15) that starts at `1` and
  strictly ascends in semitones, labels kept as written. It knows nothing of octaves; the
  scale validation adds "every interval below 12 semitones". `Formula::rotate` gives the mode
  on a degree, with default labels.
- `crates/theory/data/scales.toml` holds `[[scale]]` tables with `id` (lowercase kebab-case,
  unique), `name`, optional `aliases`, `family` and `intervals`; unknown fields are errors.
  Families are listed in the order they first appear. A user scale without a `family` goes
  under `Custom`.
- User files use the same format and are parsed item by item: the core takes a TOML string and
  returns the valid scales plus one error per broken item (its index, its id if any, a
  readable message); a file that is not TOML, or has keys other than `scale`, gives a
  file-level error. Within a file the first item with an id wins.
- Merging: a user scale with the id of a built-in one replaces it in place (keeping its spot
  in the list unless its family differs); other user scales are added after the built-ins in
  file order. Every scale records whether it is built in or from the user.
- The WASM binding holds one current catalog: `setUserScales(toml)` replaces the user scales
  and returns the report, `listScales()`, `getScale(id)` and `scaleNotes(id, root,
  accidentals)` read it. Results are plain objects serialised with `serde-wasm-bindgen`, typed
  in TypeScript by a custom section; labels and note names are Unicode. (ADR-23 gives the
  report the shared name `UserFileReport` and loads user tunings the same way.)

**Consequences.**
- The chord catalog reuses `Formula` and the same parse-and-report pattern with its own
  rules (compound intervals allowed).
- A user can shadow a built-in scale by id, and the UI can show which ones are theirs. To get
  the original back they remove their item.
- The binding has state (the merged catalog), so the app calls `setUserScales` once at start
  and after each change to the user file; the core stays stateless.
- Built-in ids are a contract: settings and user files refer to them (`major` is the
  settings default). Renaming one needs a settings migration.

## ADR-21: Tunings list strings low to high; positions come out in fretboard coordinates

**Context.** M1.3 adds tunings and the mapping of pitch classes onto the neck. Tunings are
written the way players write them (`E A D G B E`, low string first) in a built-in TOML file
and in the user's own file, while the fretboard component (ADR-18) numbers strings from the
highest and uses absolute frets. The scale catalog (M1.2) is built at the same time, so the
mapping can't take a scale type, and the app needs to keep working when a user file has a
bad entry.

**Decision.** In `crates/theory/src/tuning.rs` and `fretboard.rs`:

- A `Tuning` is an id (lowercase kebab-case), a name, a kind (`guitar` | `bass`, a label only)
  and 4–9 open-string `Note`s, **lowest string first**, each from C0 to C6. Notes need not
  rise (re-entrant tunings). Built-in ids follow `<kind>-<strings>-<name>`
  (`guitar-6-standard`, the settings default); a test enforces it for the built-ins only.
- Built-ins and user tunings share one format (`[[tuning]]` tables with `id`, `name`, `kind`,
  `notes`, unknown fields rejected). `parse_tunings` takes a string, no file IO. An item that
  fails (missing or unknown field, bad note, invalid tuning, id repeated in the same file) is
  skipped and reported with its 1-based number, its id if any, and the reason; the others
  load. Only a document that isn't TOML or has keys other than `tuning` fails as a whole.
  `TuningCatalog::merge` puts user tunings on top: a user tuning with a built-in id replaces
  it in place, others are appended.
- `positions(tuning, frets, capo, pitch_classes, root)` takes the pitch classes as a plain
  slice and returns every matching position in **ADR-18 coordinates**: string 1 = highest,
  absolute frets, ordered by string then fret, each with its note (MIDI), its interval from
  the root (default label) and its degree (semitones, 0–11). Frets are 12–27. The capo sits
  on fret `c`, 0 for none, and must be below the last fret: frets `c` … `frets` are listed,
  so a capo on the second-to-last fret leaves two frets and one on the last fret is an error.
- The WASM layer passes records as plain objects through `serde-wasm-bindgen`, typed by a
  hand-written TypeScript section: `tuningCatalog(userToml?)` returns built-ins merged with
  the user's tunings plus the item errors, and `fretboardPositions(tuning, …)` takes a tuning
  object back (validated again), so the core keeps no state. *Superseded by ADR-23:* the
  binding now holds the tuning catalog like the scale catalog (`setUserTunings`,
  `listTunings`, `getTuning`), with the shared 0-based error shape; `fretboardPositions`
  still takes a tuning object.

**Consequences.**
- The scale explorer passes positions to the fretboard without remapping; only the core
  converts between "low string first" and "string 1 on top".
- A user can override a preset by reusing its id, and a typo in one user tuning hides only
  that tuning, with a message saying which and why.
- Instrument kind doesn't restrict string count or range; the UI decides what to offer.
- Positions don't carry spellings: the UI spells `pitchClass` through the note functions with
  the sharp/flat preference, so the mapping doesn't depend on the root's spelling.

## ADR-22: Scale positions filter the fretboard mapping; 3NPS patterns take the lowest octave that fits

**Context.** M1.4 implements the two position systems of ADR-7 for the tab view (M1.10) and,
later, the fretboard. They must work for any tuning, 4–9 strings, any fret count and capo, and
any scale, including ones without seven notes. A 3NPS pattern is a fixed sequence of notes, so
on a short neck or above a capo it may not fit where it is usually played.

**Decision.** In `crates/theory/src/scale_positions.rs`, bound in
`crates/theory-wasm/src/positions.rs`:

- Both take what `positions` takes (tuning, frets, capo, pitch classes, root) and return
  `Position`s in ADR-18 coordinates, in **tab order**: lowest string (highest number) first,
  then by fret. The scale is a pitch-class set, not a `Scale`, so user scales and any set the
  UI already has work the same way, and the binding needs no catalog.
- `fret_window(…, start, span)` is literally `positions` filtered to frets
  `start … start + span − 1`, then put in tab order; it inherits the fret and capo rules and
  errors, and adds none (a span of 0 or a window off the neck is just empty).
- `three_notes_per_string` returns one `ThreeNpsPattern { degree, positions }` per scale
  degree, degrees counted up from the root over the distinct pitch classes. A pattern is the
  `3 × strings` consecutive scale notes up from its degree on the lowest string, three per
  string, low string to high, so it is strictly ascending for every tuning, re-entrant ones
  included. Of the octaves that degree has on the lowest string, the lowest one whose notes all
  lie between the capo and the last fret is used; if none does, the pattern is **left out**
  (never shifted, folded or cut short). The list is ordered by degree, so a missing degree
  shows that its pattern doesn't fit.
- Nothing depends on the scale having seven notes: smaller scales wrap into the next octaves.
- WASM: `fretWindow(tuning, frets, capo, pitchClasses, root, start, span)` and
  `threeNotesPerString(tuning, frets, capo, pitchClasses, root)` return `NotePosition`
  records (as `fretboardPositions`) and `ScalePattern { degree, positions }`.

**Consequences.**
- The tab view can show either system without any fretboard logic, and the fretboard can
  highlight a position with the same records it already draws.
- On 12 frets or with a high capo some 3NPS patterns are missing; the UI must show that
  rather than assume one per degree. A pattern with a large reach (a pentatonic, or a tuning
  in fifths) is generated as is: playability isn't judged.
- The binding module keeps its own copy of the tuning and position records of
  `fretboard.rs`, so the two can be merged into shared helpers later.

## ADR-23: The scale explorer: one layout, user catalogs loaded alike, labels looked up from the core

**Context.** M1.8 puts the pieces together: settings (ADR-17), the scale and tuning catalogs
(ADR-20, ADR-21) and the fretboard (ADR-18). Instrument settings (M1.9), the tab view
(M1.10), the editors (M1.11) and the chord panel (M2.5, ADR-10) all build on the layout. The
two catalogs loaded user files in two different ways (a stateful `setUserScales` with 0-based
errors; a stateless `tuningCatalog(userToml?)` with 1-based errors that threw for a broken
file), and the explorer is the first code that loads both.

**Decision.**
- **Layout.** `App.svelte` is a CSS grid with four named regions: `picker` (root and scale),
  `board` (the view toggles above the fretboard and the scale summary), `settings`
  (instrument settings: M1.9 mounts its panel there; until then it shows a summary) and
  `chords` (the docked chord panel, a placeholder until M2.5). On narrow windows they stack.
  The label-mode and sharp/flat toggles belong to the view and sit in `board`, not in
  `settings`. The regions render once the settings and the user catalogs have loaded, so the
  last view appears without a flash of the defaults.
- **The view is the settings.** Root, scale, label mode and sharp/flat are read from and
  written to the settings (`last_view.root`, `last_view.scale`, `display.labels`,
  `display.accidentals`); every change saves (ADR-17), so restart restores the view. The root
  is a text field with the 17 common spellings offered as suggestions (made by the core's
  `spellPitchClass`); what is typed is checked and normalised by `formatNoteName` (`db` →
  `D♭`) and stored as shown, keeping its spelling. A stored root, scale or tuning that can't
  be used is shown as the default with a note, but not overwritten.
- **Labels are looked up, not computed.** `explorerView()` asks the core for the scale's
  notes on the root (`scaleNotes`, names by the preference, root as typed) and for the
  positions (`fretboardPositions`), then labels each position by its pitch class from the
  scale's notes: the note name, or the scale's own interval label (`♯4` in Lydian, where the
  position's default label would be `♭5`). Degree 0 is the root (a square, ADR-18).
- **User catalogs load one way.** Both catalogs are held by the binding:
  `setUserScales(toml)` and `setUserTunings(toml)` replace the user items and return a
  `UserFileReport { loaded: string[], errors: UserFileError[] }`, where an error is
  `{ item: number | null, id: string | null, message }`: `item` 0-based, `null` for the file as
  a whole. Neither throws for a bad file; it is reported and leaves the built-ins.
  `listTunings()` and `getTuning(id)` read the tuning catalog as `listScales()`/`getScale()`
  read the scales; `fretboardPositions` keeps taking a tuning object, so an unsaved custom
  tuning can be shown too. The messages keep numbering items from 1, as people count them.
- **User files.** The documents `scales` and `tunings` (`scales.toml`, `tunings.toml` in the
  app-data folder) hold the user's scales and tunings in the built-in format. The app reads
  both at start (`loadUserCatalogs`); a missing document means none. Skipped items are listed
  in a collapsed note under the title, prefixed with the file name. The editors (M1.9, M1.11)
  write these documents and call the matching `setUser…` again.

**Consequences.**
- M1.9 replaces the content of the `settings` region and needn't move the view toggles; M2.5
  fills `chords`.
- The binding holds state for both catalogs, so the app must call the setter after every
  change to a user file. The catalogs are read once when the picker mounts: the editors will
  need a way to tell the picker the catalog changed (a revision value is enough; added by
  ADR-24).
- A user who edits `scales.toml` or `tunings.toml` by hand sees the change on the next start.
- `explorerView` is plain TypeScript over WASM calls, so it is tested without the DOM, and the
  component test checks every dot of A Dorian on standard tuning.

*Superseded in part by ADR-51:* the app is no longer one page with the picker, the neck and
the settings side by side; it has Scales, Chords and Sheet pages under one toolbar.

## ADR-24: Instrument settings: custom tunings saved by the core, stable generated ids, a catalog revision

**Context.** M1.9 fills the `settings` region (ADR-23) with the instrument panel: string count,
tuning presets, a per-string editor for custom tunings that the user can save, rename and
delete, fret count, capo, left-handed and theme. Saving means writing `tunings.toml`, which
until now only the user wrote. The catalogs live in the WASM binding, so the picker and the
neck can't see a change by themselves (ADR-23 asked for a revision value).

**Decision.**
- **Writing is the core's job.** `theory::write_tunings(&[Tuning])` writes the `[[tuning]]`
  format that `parse_tunings` reads back unchanged (a round-trip test checks it; notes are
  written with sharps, `F#3`, since a tuning has no spelling). Two tunings with one id are an
  error. The binding exports `writeTunings(tunings)`, which validates every tuning with
  `Tuning::new` and throws `“<name>”: <reason>`; the editor shows that message as is. The
  editor itself only checks form state: a non-blank name and a note and an octave on every
  string. Notes cross as pitch class plus octave through `noteParts` / `noteFromParts`, so the
  UI does no MIDI arithmetic.
- **Ids are generated once and then stable.** `TuningCatalog::new_id(kind, strings, name)`
  (WASM `newTuningId`) gives `<kind>-<strings>-<slug of the name>` like the built-ins, with
  `-2`, `-3`, … when the id is in the catalog or is a built-in id, so a new tuning never
  replaces another one. Overriding a built-in stays possible by writing its id into
  `tunings.toml` by hand. Renaming or editing a tuning keeps its id, so the settings keep
  pointing at it; the id's prefix is a hint, not checked.
- **Deleting** the selected tuning falls back to the string count's standard preset (or, for a
  user tuning that overrode a built-in id, to the built-in that comes back).
- **String count.** Switching picks that count's standard preset of the current kind
  (`bass-5-standard`), else the other kind's (four strings on a guitar give the four-string
  bass), else the first preset of the count. Not the last-used tuning per count: that would
  need new settings keys for little gain. Picking a tuning sets `strings` and `kind` to the
  tuning's, so the three never disagree. Presets are grouped by kind (Guitar, Bass); the
  user's tunings form their own group, labelled with their kind.
- **Frets and capo** reuse the settings validation (`SettingsStore.update` rejects what the
  file can't hold); the panel only clamps the capo to `frets - 1` when the neck gets shorter
  and shows a message when a value is refused.
- **The catalog revision.** `UserCatalogs` (`app/src/lib/user-catalogs.svelte.ts`, a context
  next to the settings store) loads the user documents, holds the user's tunings and has a
  `revision` counter that it bumps after every load and save. Components that read a catalog
  read `revision` in the same `$derived` (the picker, the explorer, the panel). The scale
  editor (M1.11) adds `saveUserScales` beside `saveUserTunings` and gets the refresh for free.
- **Broken items are not lost silently.** The app rewrites `tunings.toml` with only the
  tunings it understood, so before the first save over a file that had broken items it keeps
  the old text as `tunings-backup.toml` and says so. Comments in a hand-edited file are not
  kept.

**Consequences.**
- No TOML is built in TypeScript and no tuning rule is duplicated there.
- A saved custom tuning is in the preset list, on the neck and in `tunings.toml` at once, and
  after a restart.
- Ids are stable but can drift from the name and kind after an edit; nothing depends on that.
- The editor's string count is the selected tuning's: to make a 7-string tuning, switch to 7
  strings first.

## ADR-25: The tab view: core positions in playing order, absolute frets, never mirrored, stored without a version bump

**Context.** M1.10 shows a scale as tab in one position (SPEC §5.2) and highlights that
position on the neck. The positions exist in the core (ADR-22) in tab order. Still open: who
orders them for a direction, how a capo and the left-handed setting show in tab, how the
neck shows the position, what happens when a stored 3NPS pattern doesn't fit the current
neck, and whether storing the choice is a settings format change (ADR-17).

**Decision.**
- **The core picks the notes; the UI only selects and orders.** `app/src/lib/tab/position.ts`
  calls `fretWindow` or `threeNotesPerString` and picks one result. Directions are list
  operations on the core's tab order, which is ascending: *up* is tab order, *down* its
  reverse, *both* up and back down with the top note played once. No pitch is compared in
  TypeScript, so no new core function is needed; if a direction ever needs pitch (say,
  re-sorting a window whose strings overlap), it goes into `scale_positions.rs`.
- **Patterns are numbered from 1 by the degree they start on** ("Pattern 1 (from G)" is
  degree 0) and only the patterns that fit are offered; the missing numbers are named in a
  note. The setting keeps the degree; when that pattern doesn't fit (a shorter neck, a capo)
  the first that does is shown and the setting is left alone, so it comes back when the neck
  allows. A fret window that holds no note says so.
- **The tab component** (`TabView.svelte`) is presentational like the fretboard (ADR-18): it
  takes the lines (string 1 on top, labelled with the open note spelled by the core by the
  sharp/flat preference) and the notes in playing order, one column each. Root numbers are
  bold in `--fretboard-root`; no new token. Screen readers get a list of the notes.
- **Capo: fret numbers stay absolute** (ADR-18), as on the neck, and a caption says
  "Capo 3 (fret numbers are absolute)". A capo-relative tab would disagree with the neck and
  with the core's positions.
- **Left-handed doesn't mirror the tab.** Tab is notation read left to right by every
  player; only the neck is mirrored.
- **Highlighting dims the rest.** The neck still shows the whole scale, with the dots outside
  the position drawn `dim` (an existing role), so the position stands out without a new prop
  or token. "Highlight on the neck" turns it off; an empty position dims nothing.
- **Stored in `[tab]` of `settings.toml`, version 1 kept**: `system` (`"3nps"` | `"window"`),
  `pattern` (0–11), `window_start` (0–27), `window_span` (1–12), `direction` and `highlight`.
  Defaults: pattern 1, frets 5–8, ascending, highlight on. Adding keys whose absence means the
  default is not a format change in ADR-17's sense: every version 1 file still reads the same.
  Bumping the version would only make an older app back up and reset the whole file instead
  of warning about one unknown table.

**Consequences.**
- The tab follows the explorer's view: changing root, scale, tuning, frets, capo or spelling
  updates it at once, for 4–9 strings.
- A window wider than the gap between two strings lists a pitch twice, in tab order; that is
  what the window holds, and the tab shows it as it is.
- Export of the tab (M4) can reuse `TabView` and `tabPosition` as they are.
- Later additive settings can follow the same rule; a renamed or reinterpreted key still needs
  a version bump and a migration.

## ADR-26: Custom scales: a generic interval-set editor, names unique in the catalog, checks in the core

**Context.** M1.11 lets users make, edit and delete their own scales, by a 12-semitone picker
or by clicking notes on the neck, saved to `scales.toml` and listed like the built-ins. The
chord editor (M2.9) needs the same kind of form. Until now only the user wrote `scales.toml`,
and a user file could hold a "scale" of one note or two scales of one name, both of which look
broken in the picker. ADR-24 set the pattern for tunings: the core writes and checks the file,
ids are generated once, `UserCatalogs` tells the views.

**Decision.**
- **The core checks and writes.** `Scale::new` checks a scale as an item of a file is checked;
  `theory::write_scales(&[Scale])` writes the `[[scale]]` format that `parse_user_scales`
  reads back unchanged (intervals as ASCII labels, kept as written; `family` always written;
  `aliases` only when there are some; a round-trip property test checks it). The binding
  exports `writeScales(scales)`, which throws `“<name>”: <reason>`, and `newScaleId(name)`.
  `UserCatalogs.saveUserScales` writes the text and reloads the catalog, as
  `saveUserTunings` does, and keeps a file with broken items as `scales-backup.toml` before
  its first rewrite. The editor checks nothing itself; it shows the core's message.
- **A scale needs two notes.** The root is always in (the editor can't take it out), so "no
  notes" means only the root: every scale, in any file, needs at least one interval besides
  `1`. A user file with a one-note scale now reports that item and skips it.
- **A duplicate name is the same display name**, not the same id: ids are generated and
  never collide (below), while the name is what the picker shows. `write_scales` refuses two
  scales with one name in the catalog the file gives (the built-ins merged with the user's
  scales), ignoring case and runs of white space. A user scale that replaces a built-in by id
  may keep its name, since only one of them is listed. Aliases don't count. Reading a
  hand-edited file doesn't check names; only saving does.
- **Ids are generated once and then stable**, as for tunings: `ScaleCatalog::new_id(name)` is
  the kebab-case slug of the name (`custom` if it has no ASCII letters or digits), at most 64
  characters, with `-2`, `-3`, … when a scale in the catalog or a built-in has it. Renaming
  keeps the id, so the settings keep pointing at the scale.
- **One editor for interval sets.** `app/src/lib/editor/IntervalSetEditor.svelte` edits a
  name, a family and a set of intervals; what it edits (`noun`, the initial draft, the family
  suggestions) is passed in, so the chord editor can reuse it. Labels are looked up, never
  computed: a semitone the edited item had keeps its label (`♯4` stays `♯4`), a new one gets
  the core's default (`intervalLabel`). It has its own `Fretboard` with the current tuning,
  frets, capo, left-handed setting and root; a click toggles the interval of that position,
  taken from `fretboardPositions` over all twelve pitch classes.
- **Where it lives.** The scale picker has **New scale**, and **Edit scale** / **Delete
  scale** (with a confirmation) when the selected scale is the user's. The editor opens in a
  modal dialog from the picker, so `App.svelte` is unchanged; Escape or Cancel closes it.
  Saving a new scale selects it. Deleting the selected scale shows the built-in it replaced,
  or else the default scale.

**Consequences.**
- No TOML and no scale rule in TypeScript; a hand-edited file and the editor are checked by
  the same code.
- A hand-edited file with two scales of one name still loads, but every save is refused until
  one is renamed (the message names the scale).
- The picker offers only intervals within the octave; the chord editor will need to extend
  it to compound intervals (`9`, `#11`, `13`).
- Built-in scale names now constrain user names: a future built-in with a user's name makes
  that user's next save fail until it is renamed.

## ADR-27: The chord catalog: suffix symbols in the data, a full stack per chord, shared file reader

**Context.** M2.1 adds the chord catalog (ADR-5, ADR-20). The symbol parser and formatter
(M2.2), harmonize (M2.3), reverse lookup (M2.4), the chord panel, the custom chord editor
(M2.9) and the voicing generator (M2.11) all build on it. Chords use the scale formula format
but reach past the octave (`9`, `#11`, `13`), and each needs the names it is written with.

**Decision.**
- **Same format, own rules.** `crates/theory/data/chords.toml` holds `[[chord]]` tables with
  `id` (kebab-case, unique), `name`, `symbol`, optional `aliases`, `jazz_symbol` and `family`,
  and `intervals`; unknown fields are errors. A user chord with no `family` goes under
  `Custom`. The intervals are a `Formula` (ADR-20) with these extra rules: at least two
  (a power chord is the smallest), every interval below two octaves (`MAX_CHORD_SEMITONES`,
  24), and no two on one pitch class (`b5` with `#11` is an error), so a chord's tones are
  always distinct notes.
- **Symbols are data.** `symbol` is the chord's suffix, the part after the root, in ASCII
  (`maj7`, `m7b5`, `7#9`; empty for the major triad only). `aliases` are the other suffixes
  the parser accepts (`M7`, `Δ7`, `-7`, `ø`); `jazz_symbol` is the suffix for the Jazz display
  style where it differs (`Δ7`, `ø`, `°7`). Suffixes are matched case-sensitively, since `M7`
  and `m7` differ, and no suffix may mean two chords in the built-in catalog (a test checks
  it). The parser still normalises what it reads (flat and sharp signs, parentheses) and the
  formatter turns `b` and `#` into `♭` and `♯`; neither belongs in the core's data. When a
  merged catalog has one suffix twice, `find_by_symbol` picks the later chord, so a user
  chord wins over a built-in one.
- **A chord is its full stack.** `13` is `1 3 5 b7 9 13` and `m13` is `1 b3 5 b7 9 11 13`: the
  natural 11 is left out where it clashes with a major third and kept where it doesn't. The
  catalog doesn't say which tones may be dropped; the voicing generator (M2.11) decides that
  and may leave out the 5th, the root or the 9th.
- **Ids are readable, not clever.** `maj7`, `dom7`, `min7b5`, `dom7sharp9`, `minadd9`: a
  quality word (`maj`, `dom`, `min`, `dim`, `aug`), the number, then `sharp`/`flat` words,
  because `-` and `#` can't be part of an id's words. Like scale ids they are a contract
  with settings and user files.
- **One file reader.** `catalog_file` is the code that scales and chords share: the TOML
  list-of-tables layout, per-item errors (`CatalogError`, now saying `chord 2 (…)` or
  `scale 2 (…)`), the first id wins, and the kebab-case rule. `ChordCatalog` mirrors
  `ScaleCatalog`: `builtin`, `get`, `families`, `with_user_chords` (replace in place by id,
  others at the end), `parse_user_chords`. Writing the user chord file and generating ids
  come with the editor (M2.9).
- **Spelling is the scale rule.** `Chord::notes(root, accidentals)` spells every tone by the
  sharp/flat preference and keeps the root as given (ADR-6); labels such as `#9` stay as
  written in the data and in the result.
- **WASM.** `chords.rs` exports `listChords`, `getChord`, `chordNotes` and `setUserChords`,
  holding one current catalog like `scales.rs`; `setUserChords` returns the shared
  `UserFileReport` (ADR-23).

**Consequences.**
- Adding a chord is a data change; the catalog test rejects a repeated suffix, name or
  interval set.
- M2.2 reads suffixes from the catalog instead of a table of its own, so a user chord with a
  symbol becomes typeable without parser changes.
- A user chord can take a suffix from a built-in chord (`m7`); the parser then reads it as the
  user's chord. That is the same shadowing as for ids, and the user can undo it by deleting
  their item.
- Chord names are not checked for duplicates when a user file is read, only (by M2.9) when
  it is saved, as for scales (ADR-26).

## ADR-28: Audio: a rendered Karplus–Strong buffer, an injectable engine, nothing before a gesture

**Context.** ADR-12 chose a Karplus–Strong string synth in Web Audio. M2.10 builds it, and the
chord panel (M2.5) and voicing browser (M2.12) will call it, so its interface has to be small
and testable without a sound card. Browsers refuse to start audio before a user gesture.

**Decision.**
- **The string is rendered to a buffer.** `renderPluck(frequency, sampleRate)` runs the
  Karplus–Strong loop (noise burst, averaging low-pass, a loss factor that gives about the
  same decay at every pitch, a first-order all-pass for the fractional delay) into a mono
  `Float32Array`, played by an `AudioBufferSourceNode`. A loop of Web Audio nodes can't be
  shorter than one 128-sample render quantum, which would put every note above about 340 Hz
  out of tune; an `AudioWorklet` needs a separate module file and is harder to test. The
  noise is seeded from the pitch, so a note always sounds the same and tests are exact. A
  buffer costs about a millisecond to render, so notes are rendered when played, not cached.
- **The frontend does no theory.** The engine takes MIDI note numbers the core already gives
  (`NotePosition.midi`, `Tuning.notes`). Converting one to hertz (`440·2^((n−69)/12)`, A4 =
  440 Hz) is signal processing for the synth, not theory, and stays in `audio/synth.ts`.
  The explorer looks a clicked dot's pitch up in a map built from `fretboardPositions`; it
  never adds a fret to an open string itself.
- **One small engine, `AudioEngine`** (`app/src/lib/audio/`), reached with `getAudio()`:
  `playNote(midi)` adds a note on top of what rings; `playSequence(midis, {interval})` plays
  notes one after another (a scale up, down, or both, in the order the caller gives, which
  for the tab is `playingOrder`); `strum(midis, {direction, spread})` plays a chord's notes
  a few milliseconds apart, lowest string first for a downstrum (the order of `Tuning.notes`,
  muted strings left out), each quieter by 1/√n so a chord doesn't clip; `stop()` fades
  everything out. A sequence or strum replaces what was playing. Timing and velocities are
  built by pure functions (`sequenceEvents`, `strumEvents`) the engine only plays.
- **Everything the engine needs from the platform is injected**: the `AudioContext` factory,
  the renderer and the user-gesture tracker. Tests run it with a fake context that records
  start times and connections.
- **No context before a user gesture.** The engine creates its `AudioContext` lazily inside
  the first play call, and only after a click, touch or key press was seen in the document
  (capture listeners, removed after the first). A play call before then, or while muted, or
  at volume 0, returns `false` and creates nothing. This also covers a later automatic
  playback: it stays silent until the user has interacted.
- **Volume and mute are settings.** `settings.toml` gets an `[audio]` table: `volume` (whole
  percent, default 70) and `muted` (default false). Absent means the default, so the format
  version stays 1 (ADR-25). They are saved through `Storage`, so both implementations keep
  them (ADR-4). A master gain node applies them; the volume slider changes the sound while
  it is dragged and is saved when released. The gain is the volume squared, so the slider
  feels even.
- **What "Play" plays.** The explorer's Play button plays the tab's position (the 3NPS
  pattern or fret window) in the tab's direction setting, so what sounds is what the tab
  shows.

**Consequences.**
- The synth sounds like a synth, as ADR-12 says; the string is fixed (no pick position,
  body or palm mute). More voices would need their own renderer behind the same `render`
  option.
- A sound cut off while ringing fades over a few milliseconds; a note stays in memory (about
  0.5 MB at 48 kHz) until it ends.
- Where the webview has no Web Audio the engine returns `false` and the app stays silent
  without errors.
- The chord panel calls `getAudio().strum(midis)` with the notes of a voicing, lowest string
  first.

## ADR-29: Chord symbols: the parser reads the catalog, fallbacks never guess, errors carry a position

**Context.** Typed chord input (M2.6), reverse lookup (M2.4), harmonize (M2.3) and the chord panel (M2.5) all need chord symbols in and out, in the Standard and Jazz styles (SPEC §4.4). ADR-27 put the suffixes in the catalog data.

**Decision.**
- **The catalog is the grammar.** `parse_symbol` splits a root off, then looks the rest up as a `symbol`, alias or `jazz_symbol` of a catalog chord (`Chord::suffixes`; `find_by_symbol` matches the same set). No chord name is written in Rust, so a user chord with a symbol is typeable and a user suffix shadows a built-in one as ADR-27 says. Alterations such as `7b9b5` are not composed from parts: a chord must exist in the catalog to be read.
- **Normalise, then fall back, never guess.** Look-alike characters are mapped one-to-one (`♭ ♯`, dashes, `△ ∆`, `Ø ∅`, `º ˚`), so error positions stay valid. Lookup order: the suffix as typed, without spaces, parentheses and commas, with up to four trailing `b`/`#` + number groups in another order, and last ignoring case if exactly one chord fits. An exact match always wins, which keeps `M7`/`m7` apart; a fallback that fits two chords is an error.
- **Slash chords.** The whole suffix is tried first, so `6/9`, `m6/9` and a user symbol with a slash win over a bass. Otherwise the text after the last slash must be a note name (either case, any accidental) and the rest a chord. `C6/9/E` is `6/9` over `E`.
- **Result and errors.** `ChordSymbol { root, chord_id, bass }` keeps the typed spelling of root and bass (ADR-6). `SymbolError` has a character position: the first character no known suffix continues with (`Cmaj7x` at 5), the start of a bad bass, or the first non-blank character for an empty or rootless text. The WASM `parseChordSymbol` returns `{ ok: false, position, message }` instead of throwing, since mistyped text is the normal case for an input field.
- **Formatter.** `format_symbol(root, chord, bass, style)` writes the root as given, the Standard or Jazz suffix with `b`/`#` before a digit shown as `♭`/`♯`, and `/bass`. The bass is printed as given: callers that compute a bass spell it with the sharp/flat preference (`Spelling`), a parsed one keeps its typed spelling. Both styles read back as the same chord (tested for every catalog chord on every root).

**Consequences.**
- Adding a chord or an alias is a data change that the parser and formatter pick up; the round-trip test covers it.
- A suffix is a chord only if the catalog lists it. `C7b9b13`, if no chord has it, is an error, not a `7b9` with an extra tone.
- The jazz style is a display choice only: both styles are always accepted as input.

## ADR-30: Harmonize: stack thirds in the scale, number by the scale's own degrees

**Context.** Harmonize (M2.3, SPEC §5.5) names the chord on every degree of a scale. For the
seven-note scales "every other tone" is the whole rule, but the catalog also has pentatonic,
whole-tone, bebop, diminished and chromatic scales, where every other tone is not a third.

**Decision.**
- **Stacking.** Starting on a degree, each next chord tone is a scale tone a third above the
  previous one (3 or 4 semitones): the tone two scale steps up if that is a third, else the
  tone one step up. A stack must stay below the root's octave. A triad needs two such steps,
  a seventh chord three; if one fails the degree has no chord. For the seven-note scales
  this is the usual every-other-tone stacking (the one-step fallback never fires there).
- **Results where thirds are scarce.** Minor pentatonic (C E♭ F G B♭): triads on C (Cm) and
  E♭ (E♭), sevenths on C only (Cm7); F, G and B♭ have no chord. Whole tone: an augmented
  triad on every degree, no seventh chords (a fourth third would land on the root's octave;
  C E G♯ B♭ is not a stack of thirds). Chromatic: no chords. Eight-note scales
  (diminished, bebop) get the chords their thirds allow.
- **Names from the catalog, not from the stacker.** The stacked semitones are looked up in
  the chord catalog passed in (user chords included; the last match wins, so a user chord
  beats a built-in one). A stack the catalog lacks (a user chord replaced the built-in
  one) still returns its tones and numeral, with no chord id. Chord symbol text is the
  formatter's job (M2.2): the result carries the id.
- **Roman numerals** are structured (`RomanNumeral`): accidental, number 1–7, lower case for
  a minor third, mark `°` / `+` / `ø`, seventh `7` / `maj7`. `ø` and `°` for sevenths keep
  the `7` (`viiø7`, `vii°7`). In a seven-note scale the number is the place in the scale and
  there is no accidental, so natural minor reads i ii° III iv v VI VII and a mode is numbered
  in its own terms (D Dorian: i ii III IV v vi° VII). In other scales the number and
  accidental come from the degree's interval label (`♭III`, `♯IV`), since a place in the
  scale doesn't say where it is.
- **Spelling is ADR-6.** The chord tones are the scale's notes as `Scale::notes` spells them,
  so the root keeps its spelling and the rest follow the sharp/flat preference.

**Consequences.**
- Roman numerals in modes differ from the borrowed-chord habit of writing ♭III in a minor key.
  Only the numeral, never the chord, depends on this choice.
- A seven-note scale with a cluster of semitones (Hungarian minor) gets no chord on the
  degrees where no third is in the scale; the view shows them as no chord.

## ADR-31: Reverse lookup and the scale finder: contain every note, inversions are cheap, omissions cost more

**Context.** M2.4 turns clicked notes into chord names and scales (SPEC §5.3, §5.4); the
fretboard UI (M2.8) will call it. The input is a set of pitch classes with an optional bass
note. Which readings are listed, and in what order, is a design decision, because a handful of
notes fits many chords.

**Decision.**
- **Structured results.** The core (`crates/theory/src/lookup/`) returns, for a chord, the
  catalog chord, the spelled root, the bass (with its degree in the chord) for a slash chord,
  the omitted degrees and a score; for a scale, the catalog scale, the spelled root, the input
  notes that are and aren't in it, and the number of extra scale tones. It builds no strings:
  `Cmaj7/E` is the symbol formatter's work (M2.2). Roots and bass follow the global sharp/flat
  preference (ADR-6); the input is pitch classes, so there is no typed spelling to keep. Both
  searches take the catalog as an argument, and the bindings pass the current ones, so user
  chords and scales merged in (ADR-20, ADR-27) are searched too.
- **The bass is one of the notes.** Giving a bass adds it to the set. A bass that is not the
  chord's root makes a slash chord and must be a chord tone: an inversion (`C/E`, `C/G`) or
  another tone in the bass. A bass outside the chord (`C/D`) is not produced; it would add a
  reading for every note and bury the real ones.
- **A chord fits when it contains every note.** For each catalog chord and each root among the
  notes (the root is never left out, so it must be one of them), every note must be a tone of
  the chord, and every chord tone that is *not* a note must be one that players leave out:
  - the perfect 5th (not `b5` or `#5`);
  - the natural 9th of a chord that has an 11th or 13th (`#11` and `b13` count);
  - the natural 11th of a chord that has a 13th.

  Nothing else may be missing: the 3rd, the 7th, altered tones and the root define the chord.
  Rootless voicings are not recognised. Fewer than two different notes find no chord.
- **Chord score**, higher is better: 100 for an exact fit, minus 5 for a slash chord, 8 for a
  left-out 5th, 12 for a left-out 9th or 11th. An inversion costs less than an omission, so
  `Cm/E♭` (95) outranks `E♭6` without its 5th (92) for C E♭ G. Ties keep catalog order (triads
  before sevenths: the file's order), then root pitch class. `C E G A` is `C6` and `Am7` with
  the same score; with a bass, the one rooted on it wins and the other is listed as its slash
  chord. Symmetric chords (`aug`, `dim7`) are listed on each root.
- **Scales contain every note** (by default) and are ranked by, in order: notes missing, extra
  scale tones (fewest first), a root on the bass, a root among the notes, catalog order, root.
  The catalog's scales are already the modes (Dorian is a scale of its own), so a result is a
  scale id on a root. `C D E G A` finds the pentatonic family first, five scales with no extra
  tone (major pentatonic on C, minor on A, Egyptian on D, Man Gong on E, Ritusen on G), then
  the seven-note scales. A scale that is the same note set on several roots (whole-tone,
  diminished, augmented, chromatic) is listed once, on its best root. A `maxMissing` option
  (default 0) lets a search also list scales that lack up to that many of the notes, after
  those that have them all; each result says which notes are missing.
- **How many.** The core takes a limit; the bindings default to 12 chords and 24 scales.
- **WASM.** `lookup.rs` exports `lookupChords(pitchClasses, bass, accidentals, limit?)` and
  `findScales(pitchClasses, bass, accidentals, limit?, maxMissing?)`, returning plain objects
  (`ChordLookupMatch`, `ScaleLookupMatch`) with catalog ids, Unicode note names and the
  numbers the ranking used.

**Consequences.**
- The weights are constants in one file; changing them changes the order, not what is found.
- A voicing that leaves out more than the rules allow (a 13th chord without its 3rd, a
  rootless ninth) is not found as that chord; the user sees the other readings or none.
- With few notes the list is long and mostly omissions; the UI shows the top of it, and the
  limit keeps the cost flat (one pass over about 60 chords and 60 scales on up to 12 roots).
- Naming and display (Standard/Jazz, the `/`) are left to the symbol formatter, which takes
  the chord id, root and bass from these results.

## ADR-32: The chord panel: one chosen chord drawn on the explorer neck, degrees behind a seam

**Context.** M2.5 adds the docked chord panel (ADR-10) with two input modes (root and quality,
degree of the current scale) and the chord-over-scale overlay (SPEC §5.3). The explorer owns
the neck, the tab and the layout region (ADR-23); chords on a degree come from harmonize
(M2.3), which is built in parallel; the voicing generator (M2.11) does not exist yet.

**Decision.**
- **One neck.** The panel does not draw a second fretboard. It writes the chosen chord to a
  `ChordState` (`app/src/lib/chords/`, a context like the settings) and the scale explorer
  draws it on its own neck: the chord's tones emphasized (root a square, the others circles)
  and, for a chord from a degree, the scale's other notes `dim`; for root and quality the
  chord alone, since it has no parent scale. `explorerView(settings, chord)` builds the dots
  with `chordOverlay`, from `fretboardPositions` over the chord's and the scale's pitch classes;
  chord tones are labelled with the chord's own names or intervals (`♭7` of G7), dimmed notes
  with their name only. The tab below the neck stays the scale's and its position highlight
  does not touch the overlay. Nothing is chosen at first, so the neck shows the scale as
  before; **Clear chord** returns to that.
- **Degrees through a seam.** A `Harmonizer` interface (`chords/harmonize.ts`:
  `chordOnDegree({scaleId, root, degree, size, accidentals})` giving a root and a chord id,
  or `undefined` for "no chord") is all the panel knows about stacking thirds, which is
  theory and not for TypeScript. `harmonizer` there is the real implementation, which picks the
  degree's entry out of `harmonizeScale` (M2.3, ADR-30); `null` turns the degree input off
  with a note. Tests use a hand-written C major fixture or the real one. `App` takes it as a
  prop.
- **One place for the chord's name.** `chordSymbol(root, chord)` writes root + catalog suffix
  as stored; the symbol formatter and display style (M2.2, M2.6) replace it there.
- **Strum.** The Strum button plays `getAudio().strum(midis)` with pitches picked from the
  core's positions: from the lowest root on the neck each next chord tone is the nearest
  higher pitch on a higher string, one note per string, tones with no string left out. It is
  a stand-in, not a voicing: M2.11 replaces `strumPitches`.
- **Panel state.** `settings.toml` gets a `[chord_panel]` table, `collapsed` (default false)
  and `height` in pixels (96 to 640, default 220). Absent means the default, so the format
  version stays 1 (ADR-25). The panel resizes by its top edge (drag, or the arrow keys,
  Home and End on the focused separator) and saves the height when the drag ends. The chosen
  chord itself is not stored.

**Consequences.**
- The neck and the panel cannot disagree, and the explorer needs no second fretboard, but a
  chord on the neck hides the scale's own emphasis until it is cleared.
- M2.7 (harmonize view) and M2.8 (reverse lookup) can set the same `ChordState`, and M2.6
  adds typed symbols as a third input.
- Each degree asks the core for the whole table of the scale and takes one entry; the table is
  small, so there is no cache.

*Superseded in part by ADR-54:* the chosen chord is no longer drawn on the explorer's neck;
the Chords page shows it with its shapes and no fretboard. The overlay remains for the export
sheet's chord items. The panel's collapse, resize edge and `[chord_panel]` table are gone;
the inputs are the chord picker in a drawer.

## ADR-33: Chord names: the style is passed to one formatter call; typed symbols are read as you type

**Context.** M2.6 adds the Standard/Jazz display style (SPEC §4.4) and typed chord symbols as
the chord panel's third input (SPEC §5.3). ADR-32 left `chordSymbol(root, chord)` as the one
place chord names are written, as root + stored suffix; ADR-29 built the parser and the
formatter in the core.

**Decision.**
- **One call, the style passed in.** `chordSymbol(root, chord, style, bass?)`
  (`app/src/lib/chords/display.ts`) calls the core's `formatChordSymbol`; every chord name
  goes through it. The style is a required argument, read by the caller from
  `settings.current.chordSymbols`, not a module-level value: names are derived from the
  settings like everything else, so switching the style re-renders every name, and a new caller
  that forgets the style fails to compile instead of showing Standard names.
- **A display setting.** `chord_symbols = "standard" | "jazz"` in `[display]` of
  `settings.toml`, default Standard. A missing key means the default, so the version stays 1
  (ADR-25). The control sits in the chord panel ("Chord names"), where chords are chosen; each
  choice shows two example chords written by the formatter in that style.
- **Typed symbols.** The panel's third mode, "Typed symbol", keeps the text in `ChordState`
  and parses it with `parseChordSymbol` on every change, against the current catalogs (user
  chords included). A readable symbol is the active chord, drawn alone like root and quality;
  its root keeps the typed spelling (ADR-6). An unreadable one gives no chord and an inline
  error: the typed text repeated with the character at the parser's position marked (the
  position counts code points, so the UI splits with `Array.from`; a position at the end
  marks a blank), the core's message and the character number, linked to the field with
  `aria-describedby` and `aria-invalid`. No live-region alert, since it changes on every key.
  A blank field is no error.
- **Slash chords.** The parsed bass travels with the chord (`ActiveChord.bass`,
  `ChordOnNeck.bass`) and is written in the name. The neck and the notes list show the chord's
  own tones: putting a non-chord bass on the neck or lowest in the strum is voicing work
  (M2.11, M2.12).

**Consequences.**
- Every caller of `chordSymbol` (the harmonize view, reverse lookup) passes the style; the
  formatter's output is the only spelling of suffixes in the UI, so a catalog `jazz_symbol`
  change shows up everywhere.
- `C/D` names the chord over D but does not show D on the neck.

## ADR-34: The harmonize view: a row over the panel's seam, one chord size, clicks choose a degree

**Context.** M2.7 shows harmonize (SPEC §5.5, ADR-30) in the scale explorer: a Harmonize
button, a triads/7ths toggle and a row of chords with Roman numerals, a click opening the chord
in the chord panel over the dimmed scale (ADR-32). The panel's degree input already shows a
harmonized chord over the scale, through the `Harmonizer` seam and `ChordState`.

**Decision.**
- **Its own component.** `HarmonizeView` (`app/src/lib/harmonize/`) sits in the explorer
  between the scale's notes and the neck, and is the only change to the explorer. It renders
  nothing when the app has no harmonizer (the panel's degree input is off then too).
- **The row asks the panel's seam.** `harmonizeRow` asks `Harmonizer.chordOnDegree` for each
  degree of `ChordState.scale` and names each chord with `chordSymbol` in the style from the
  settings (`chordSymbols`, ADR-33) and with the catalog's name. No new binding and no wider
  seam: the row and the degree input can't disagree, and tests can pass the same fixtures. A degree with no chord,
  or with a chord id the catalog lacks, shows the scale's note and *no chord*; the core gives
  no numeral there, and none is made up.
- **One chord size.** The row's Triads / 7th chords toggle writes `ChordState.size`, the
  panel's own toggle. A second size would let the row show G7 while the neck shows G.
- **A click chooses a degree.** `ChordState.chooseDegree(n)` sets the degree mode and the
  degree, whichever input the panel was on (root and quality, typed symbol); what was entered
  there is kept for when the user switches back. The panel, the neck and the overlay follow as
  for a degree picked in the panel, and the row marks that chord (`aria-pressed`) only while
  the panel is in degree mode on it: the same chord typed as a symbol is not marked. A
  collapsed panel is expanded (saved, like its own Expand button).
- **Open or closed is not saved**, like the chosen chord (ADR-32): the row starts closed.

**Consequences.**
- Opening the row asks the core for the scale's table once per degree (eight calls at most
  for the built-in scales); ADR-32 already accepted the table being small. A `harmonizeScale`
  method on the seam would make it one call, if that ever matters.
- Changing the size in the row while a chord from root and quality or a typed symbol is shown
  changes nothing on the neck; it is the size the next degree is chosen in.
- Switching the Standard/Jazz style renames the row with everything else, since the row reads
  the style from the settings like every other caller of `chordSymbol`.

*Superseded in part by ADR-52:* the **Harmonize** button is no longer in `HarmonizeView`; it
sits in the explorer's tool row next to Select notes, and the component is the panel it opens.

*Superseded in part by ADR-54:* a click chooses the degree as before and switches to the Chords
page instead of drawing the chord on the neck; there is no collapsed panel to expand.

## ADR-35: Voicings: a pruned search over one fret per string, a hand model, one score

**Context.** M2.11 builds the voicing generator of ADR-8 and SPEC §5.6: playable shapes of a
catalog chord for any tuning of 4–9 strings, with a capo, under four user constraints (max fret
span, open strings, inversions, muted strings). The spec fixes the root and 3rd as required, the
5th as optional, and ranking by span, strings played and position. It leaves open what
"playable" means, what happens to chords without a 3rd or with extensions, how the criteria are
weighed, and how many results there are. The chord diagrams and voicing browser (M2.12) build on
the result.

**Decision.**
- **The search.** `theory::voicings` tries one fret or none per string. For each lowest fretted
  fret from the capo up (plus the shapes with only open strings) a depth-first walk gives each
  string the choices muted, open and the chord tones within `max_span` frets. Branches that
  can't hold the required tones, need a fifth finger, or can't score enough to enter the list
  are cut. The cut changes nothing in the result: a property test compares it with the uncut
  ranking, another with a brute force over every fret on four strings.
- **The notes.** Every played note is a chord tone. Every tone must sound except those reverse
  lookup lets a voicing leave out (ADR-31, one shared rule): the perfect 5th, a natural 9th
  below an 11th or 13th, a natural 11th below a 13th. So the 3rd is required as the spec says,
  and a chord without one keeps what replaces it (the 2nd or 4th of a sus chord); 7ths,
  altered tones and the 13th are required too, because without them the voicing is another
  chord. At least two different notes sound (a power chord keeps its 5th) on at least three
  strings, or two for a two-tone chord. A chord with more required tones than a shape can hold
  (the seven-tone `7alt` on six strings) has no voicings: an empty list, not an error. Rootless
  voicings are not generated.
- **The hand.** Fretted notes (above the capo) lie within `max_span` frets (1 to 6, default 4;
  open strings don't count). At most four fingers: a shape with more than four fretted notes
  needs a barre on its lowest fretted fret, from the lowest to the highest string fretted
  there, with every string under it fretted (not open, not muted), plus a finger for each
  note above it. A barre on another fret, thumb-over and finger crossings are not modelled.
- **The options.** Open strings mean the capo fret when there is a capo; frets stay absolute
  (ADR-18). Forbidding muted strings plays every string. An inversion is a lowest-sounding
  note (by pitch, so re-entrant tunings work) other than the root; inversions are off by
  default, so the default list is root-position shapes.
- **One score.** Higher is better: 8 per played string, minus 8 per fret past the first that
  the shape covers on a diagram (from the lowest to the highest fretted note, or from the nut
  when an open string sounds), 2 per fret the lowest fretted note sits above the capo, 5 per
  muted string between played ones, 5 for an inversion and 2 for a barre. Ties go to the lower
  shape, then by frets from the lowest string. The weights are constants in one file, chosen
  so that 29 chord-book shapes on standard tuning (open C, A, D, E, G, the F and B barres, the
  common 7, m7, maj7, sus and power shapes) each land in the first five; a test keeps them
  there. Counting the open strings' reach in the span keeps shapes that ring open strings far
  below the hand (`355003` for G) under the ones players use.
- **How many.** The core takes a limit and keeps only that many while searching; the default
  is 50. Every catalog chord on a 9-string guitar takes well under 100 ms (a few ms in a
  release build, under 20 ms unoptimised); a test asserts the 100 ms in every build.
- **The result.** A `Voicing` has one entry per string, lowest string first (as tunings list
  them and shapes are written: `x32010`), each played one with its fretboard string number,
  absolute fret, note and the chord's own interval label (`9`, `#11`), plus the bass tone, the
  omitted tones, lowest fret, span, strings played, the barre and the score: what a chord
  diagram needs without asking again.
- **WASM.** `voicings.rs` exports `chordVoicings(tuning, frets, capo, chordId, root,
  options?)`, taking the neck as `fretboardPositions` does and the chord from the current
  catalog (user chords included); `options` has `maxSpan`, `openStrings`, `mutedStrings`,
  `inversions` and `limit`, each optional.

**Consequences.**
- Any tuning and string count works, and user chords get voicings without extra data.
- The ranking is a judgement: it favours full, compact, low shapes and puts the open position
  first. Players who want shapes up the neck will need the browser (M2.12) to filter by
  position or ask for a longer list. Changing a weight changes the order, not what is found.
- The hand model accepts some shapes that are awkward in practice (the G-shape barre
  `542225`) and rejects a few that skilled players use (a barre on a higher fret, the thumb
  over the neck).
- Extended chords with more required tones than a shape can hold, and rootless jazz voicings,
  are not found; dropping more tones would make the voicing read as another chord in lookup.

## ADR-36: Custom chords: the scale editor on two octaves, suffixes unique and readable, checks in the core

**Context.** M2.9 lets users make, edit and delete their own chords, saved to `chords.toml` and
treated like the built-ins: listed in the chord panel, typeable (ADR-29), found by reverse
lookup (ADR-31) and harmonize (ADR-30). The core already read user chord files (ADR-27); the
app never loaded one, and nothing wrote one. The scale editor (ADR-26) set the pattern: the
core checks and writes, ids are generated once, `UserCatalogs` tells the views. ADR-26 left the
interval picker to one octave, while chords reach to `13`; and unlike a scale, a chord has
suffixes that the symbol parser reads.

**Decision.**
- **The core checks and writes, as for scales.** `theory::write_chords(&[Chord])` writes the
  `[[chord]]` format that `parse_user_chords` reads back unchanged (intervals as ASCII labels
  kept as written; `family` always written; `aliases` and `jazz_symbol` only when there are
  some; a property test checks the round trip). A Jazz symbol equal to the symbol is no special
  form and is kept as none, so a `ChordInfo` (whose `jazzSymbol` falls back to the symbol) can
  be passed back as it is. `ChordCatalog::new_id(name)` makes ids as `ScaleCatalog::new_id`
  does (the code is now shared in `catalog_file`). The binding exports `writeChords(chords)`
  (throws `“<name>”: <reason>`), `newChordId(name)` and `chordIntervalLabels()`.
- **What saving refuses**, in the catalog the file gives (the built-ins merged with the user's
  chords; a user chord that replaces a built-in by id frees the built-in's name and suffixes):
  - two chords with one id, or one name (case and runs of white space ignored, as for scales);
  - a suffix (symbol, alias or Jazz symbol) of a user chord that another chord has: the parser
    matches exactly and would read it as only one of them. An empty symbol is the major
    triad's, so it gets its own message ("a chord needs a symbol"). Built-ins clashing with
    each other are not the user's problem and are left alone;
  - a suffix that the symbol parser doesn't read back as that chord after the root `C`, both
    as stored (`Cb9` is C♭ with `9`) and as the formatter shows it in either style. This one
    rule catches a symbol starting with `#` or `b` and the look-alike characters the parser
    normalises (`♭`, `△`, `Ø`), without listing them, and keeps the formatter's output always
    readable (ADR-29's round trip, for user chords).
  Reading a hand-edited file checks none of this (ADR-27: a user chord may still shadow a
  built-in suffix there); only saving does, so such a file loads, and every save is refused
  until it is fixed. Two chords with the same notes under two names are allowed: reverse
  lookup lists both.
- **One editor, two octaves.** `IntervalSetEditor` takes `labels`: per semitone from the root,
  the label a chosen cell gets or `null` for no cell; the scale editor passes nothing and gets
  one octave of the core's default labels as before. The picker is laid out in rows of an
  octave, so a column is one note on the neck; at most one cell per column is chosen (picking
  `9` takes out `2`), which is the core's no-repeated-pitch-class rule seen as layout, and a
  click on the neck toggles the note's column (adding its first offered cell). A cell the
  edited item has but the picker doesn't offer is still shown, so nothing is lost by opening
  an editor. An `extra` snippet adds fields after the family; the chord editor
  (`chords/ChordEditor.svelte`) puts the symbol and the Jazz symbol there.
- **The chord labels are data.** `chord_interval_labels()` offers, per width from 0 to 23
  semitones, the label the built-in chords use most (`♯5`, `♭9`, `♯9`, `11`, `♯11`, `♭13`,
  `13`), the default label within the octave where no chord uses one (`♭2`), and no cell above
  the octave where none does (`8`, `10`, `12`, `♭14`, `14`: chord tones an octave up, which a
  chord writes within the octave). A new chord in the catalog with a new extension adds its
  cell; nothing is listed in code.
- **Where it lives.** `ChordState` holds `editing` (a new chord with preset intervals and an
  optional root, or a user chord) with `newChord(intervals?, root?)`, `editChord(chord)` and
  `closeEditor()`, so anything can open the editor: the panel's **New chord**, and reverse
  lookup's "Save as chord" (M2.8) with the clicked notes. `ChordEditorDialog` is mounted once
  in the panel, outside its collapsible body, and shows the modal while `editing` is set;
  **New chord**, **Edit chord** and **Delete chord** (with a confirmation) sit under the chord
  quality, the last two only for a user chord. Saving a new chord chooses it as root and
  quality; deleting the chosen chord chooses the built-in it replaced, or none.
- **Loading.** `UserCatalogs` gets a third document, `chords` (`chords.toml`), loaded at start
  with the others, saved by `saveUserChords` with the same backup (`chords-backup.toml`) before
  the first rewrite of a file with broken items, and its problems listed with the others.

**Consequences.**
- No TOML, no chord rule and no interval label in TypeScript; a hand-edited file and the
  editor are checked by the same code, and the editor shows the core's message.
- A saved chord is typeable in both display styles and reads back from what is shown.
- Built-in suffixes now constrain user ones: a future built-in alias equal to a user's suffix
  makes that user's next save fail until the user's chord is changed.
- Suffixes only fall back to case folding and reordering when nothing matches exactly (ADR-29);
  a user suffix such as `Maj7` can make a typed `MAJ7` ambiguous, which the parser then
  reports instead of guessing.
- The editor can't add aliases; they are kept when a chord is edited and can be written by
  hand.

## ADR-37: The voicing browser: diagrams from the core's result, saved constraints, one chosen shape on the neck

**Context.** M2.12 shows the voicing generator (ADR-35, SPEC §5.6) to players: chord diagrams,
the four constraints and a ranked list in the chord panel (ADR-10, ADR-32), and "selecting one
shows it on the neck". The panel already draws its chord on the explorer's neck through
`ChordState`; the generator's result already carries what a diagram needs (frets, intervals,
barre, MIDI pitches). Undecided were the diagram's conventions (which way round, where the
window starts, what a capo looks like, left-handed), whether the constraints are saved, and how
a chosen shape reaches the neck and when it goes away.

**Decision.**
- **Diagrams draw the core's result as given.** `ChordDiagram` (`app/src/lib/voicings/`) is
  presentational SVG (ADR-3) over one `ChordVoicing`; `diagram.ts` holds the geometry and no
  theory. Upright, one column per string, the lowest string on the left as chord books draw it.
  A shape whose fretted notes lie within four frets of the nut is drawn from the nut; with a
  capo, from the capo, drawn like the nut in the capo colour, with the first fret's number
  beside it since frets stay absolute (ADR-18, ADR-25); any other shape from its lowest fretted
  fret, numbered, with as many rows as it spans (four at least, six at most with the widest
  span). × and ○ above the strings mark muted and open (capo-fret) strings, the barre is a bar
  on its fret from its lowest to its highest string, and dots follow the neck: the root a square,
  colours from the `--fretboard-*` tokens, labels from the dot label setting (names spelled by
  the core's `chordNotes`, intervals from the voicing). Dots carry no finger numbers: the core
  does not assign fingers.
- **Left-handed mirrors the diagram**, the lowest string on the right and the fret number on
  that side, as left-handed chord books do and as the neck mirrors (ADR-18). Text is not
  mirrored.
- **The constraints are settings.** Players set them once for how they play (no open strings,
  every string) rather than per chord, so they go in `settings.toml` as `[voicings]`
  (`max_span` 1–6, `open_strings`, `muted_strings`, `inversions`), with the core's defaults. A
  missing key is the default, so the version stays 1 (ADR-25). The list limit stays the core's
  50 and is not a control.
- **The list is the core's, asked again on every change.** `voicingList` passes the instrument
  (tuning, falling back to the default as the explorer does, fret count, capo) and the saved
  constraints to `chordVoicings` for the panel's chord. No caching: the call takes milliseconds.
- **One chosen shape, in `ChordState`.** `ChordState.voicing` is a writable `$derived` that
  resets to `null` whenever its key changes: the chord (root, id, bass), the tuning, fret count,
  capo, the constraints and the user catalogs' revision. `onNeck` reads it first on every
  evaluation, so a shape chosen before **Clear chord** does not come back with the same chord.
  With a shape, `ChordOnNeck.shape` lists its positions and `chordOverlay` keeps only those: the
  neck shows that shape alone, named as the chord, without the scale even for a chord on a
  degree (a shape plays chord tones only). The choice is not saved, like the chord (ADR-32).
- **Choosing a shape strums it**, its MIDI pitches lowest string first, as a click on a neck dot
  plays the dot. Choosing it again, or **Show all positions**, returns to the whole neck. The
  panel's **Strum** button keeps playing ADR-32's stacked chord.
- **Mounted as one element.** `VoicingBrowser` reads `ChordState`, the settings and the
  catalogs itself and renders nothing without a chord, so the chord panel only places it.

**Consequences.**
- Diagrams work for any string count and tuning without data; a 9-string diagram is wider
  than a 6-string one rather than squeezed.
- A shape chosen in the browser and the panel's Strum can disagree; making Strum play the chosen
  shape (or the best one) is a one-line change in the panel once nothing else is editing it.
- A slash chord's bass (ADR-33) is not used yet: the browser lists the chord's own voicings,
  root in the bass unless inversions are on. Filtering by the typed bass would need the core to
  take a bass note.
- The ranking (ADR-35) is now visible to players; reordering is a change to the core's
  weights, not to the browser.

**Amended (after the M2 review).**
- **Strum plays the chosen shape.** With a shape chosen, the panel's **Strum** plays its notes
  (its MIDI pitches, lowest string first), as choosing it does; with none, it stays ADR-32's
  stacked chord. The disagreement noted above is gone.
- **A slash chord is headed without its bass.** The shapes are the chord's own, so the list is
  headed "Voicings of Am7" for `Am7/G`, with a note that the G bass isn't voiced, instead of
  naming a bass none of the shapes has. Voicing the typed bass still needs the core to take one.
- **The app places the browser in the panel.** `ChordPanel` renders what it is given at the
  end of its body and `App` gives it `VoicingBrowser`, and a shape's neck positions and pitches
  live in `chords/` (`shapePositions`, `shapePitches`), so `chords/` imports nothing from
  `voicings/`; the browser still reads `ChordState` itself.

*Superseded in part by ADR-49:* diagrams no longer stand upright with one column per string;
they lie like the neck, the nut or capo on the left (on the right when left-handed), and a
shape higher up is numbered under its lowest fret's column. The list no longer writes the
shape (`x32010`) under each diagram. The window rules (four frets from the nut or capo, else
from the lowest fretted fret, up to six), the capo, markers, barre, dots and labels stay.

*Superseded in part by ADR-54:* a chosen shape is marked in the grid and strummed, not drawn on
a neck; **Show all positions** is gone (choosing the shape again still unchooses it), and "Add
shape to sheet" is always shown, disabled without a shape. The grid's diagrams are drawn at
1.5 times their size.

## ADR-38: Reverse lookup on the neck: a select mode, the lowest pitch as the bass, results chosen through the existing inputs

**Context.** M2.8 puts reverse lookup and the scale finder (ADR-31) on the fretboard (SPEC
§5.3 input mode 3, §5.4): click notes to select them, the lowest is the bass, list the chords
and scales, show the one clicked, and hand the selection to the scale and chord editors. The
explorer's neck already plays a clicked dot; the chord panel already has three inputs feeding
`ChordState` (ADR-32, ADR-33); the chord editor already opens from anywhere through
`ChordState.newChord` (ADR-36), while the scale editor's open state was local to the scale
picker (ADR-26). Undecided were where the mode lives, what a click does in it, how a selection
is drawn, how a found chord (a slash chord in particular) reaches the panel, and what the
editors are given.

**Decision.**
- **Its own component, on the explorer's neck.** `FretboardLookup` (`app/src/lib/lookup/`) sits
  between the Harmonize row and the neck, as `HarmonizeView` does (ADR-34): a **Select notes**
  toggle, and while it is on **Clear selection**, **Save as scale**, **Save as chord**, the
  selected notes and the results. There is no second neck: the explorer owns a `NoteSelection`
  (positions and the select-mode flag, with the notes and results derived from them) and passes
  it to the component, and its neck routes clicks to it.
- **A click selects instead of only playing.** In select mode a click (or Enter/Space) toggles
  the position and sounds the note when it adds one, as a click on a dot does outside the
  mode; removing is silent. Any position can be selected, in the scale or not. Turning the mode
  off hides the selection and keeps it; nothing about it is saved, like the chosen chord.
- **Drawn as rings over what the neck shows.** The `Fretboard` takes `selected` positions and
  draws a ring around each (square around a root square, a circle otherwise, so the shape is
  kept), in a new theme token `--fretboard-selected` (3:1 on the wood in both themes, checked
  with the others), and adds "selected" to the position's spoken name. The neck keeps showing
  the scale or the chosen chord under the rings, so a clicked result is seen against the
  selection; a selected note with no dot gets a plain dot named by its note (by name in every
  label mode, since an interval would need a root the neck may not have).
- **The core places the notes.** The selected notes' MIDI pitches, pitch classes and intervals
  above the bass come from `fretboardPositions` (all twelve pitch classes, once on C and once
  on the bass), names from `spellPitchClass` and `formatNote`. The bass is the lowest pitch,
  the lower string on a tie; so a re-entrant tuning or a capo needs nothing extra. The pitch
  classes and the bass go to `lookupChords` (default limit, 12) and `findScales` (limit 12, the
  top of a long list); fewer than two different notes ask for nothing. Asked again on every
  click and on every catalog change. No new binding.
- **Results go through the existing inputs.** A chord is named by `chordSymbol` in the
  display style (ADR-33). Clicking one calls `ChordState.chooseChord(root, chordId, bass)`:
  without a bass it is root and quality; with one it is the typed-symbol input filled with the
  Standard symbol the formatter writes (`C/E`), which the parser reads back with its bass, so
  the slash is kept in the panel, the neck's name and the title bar without a fourth mode. A
  symbol that doesn't read back as that chord (only possible for a hand-edited user suffix)
  falls back to root and quality without the bass. A collapsed panel is expanded, as from the
  Harmonize row. Clicking a scale writes the explorer's root and scale (the last view, so it is
  saved like a pick in the picker) and clears a chosen chord, since a chord on the neck would
  hide the scale just chosen. The chord or scale on show is marked `aria-pressed`.
- **The editors get the bass as the root.** `ScaleEditorState`
  (`explorer/scale-editor.svelte.ts`, a context set by `App`) holds what the scale editor is
  open for, with `newScale(intervals, root)` mirroring `ChordState.newChord`; the scale picker
  shows the dialog from it, and saving a new scale shows it on the root it was opened with. **Save as scale / chord** passes the
  bass as the root and each other selected note once, as its interval above the bass within
  the octave: the core's default label for a scale (`♭6`), the chord editor's offered label
  for a chord (`chordIntervalLabels`: `♯5`). The bass is the documented rule (SPEC §5.4); a
  chord whose root is not in the bass is found by lookup already and need not be saved.

**Consequences.**
- The neck has a third thing drawn on it (scale or chord, a chosen shape, the selection);
  rings keep them apart without dimming either, at the price of a busier neck while selecting.
- `chords/` still imports nothing from `lookup/` or `voicings/`; `lookup/` reads `ChordState`
  and `ScaleEditorState` like any other view.
- A selection with a 9th above the octave is saved as a `2`; the chord editor's two rows let
  the user move it up, as a click on the editor's own neck would (ADR-36).
- A slash chord chosen from the list leaves its text in the typed-symbol field, where the user
  can edit it like any typed symbol.

*Superseded in part by ADR-52:* the **Select notes** toggle is no longer in `FretboardLookup`;
it sits in the explorer's tool row next to Harmonize, and the component is the panel it opens.

*Superseded in part by ADR-54:* clicking a chord chooses it and switches to the Chords page (the
neck no longer shows chords); clicking a scale no longer clears the chosen chord.

## ADR-39: Mood tags: features from semitones, one weight table per tag, a threshold per kind, user rules merged per key

**Context.** M3.1 builds the rules engine of ADR-9: tags derived from interval features, a
weighted rules file, a user override, bindings, and a documented format, for the tag filters of
M3.2 to build on. The tags must work for any interval set, since user scales and chords are
filtered like built-ins (ADR-5). The open questions were what a feature is read from, how one
rule set serves seven-note scales and three-note chords, what a user file may change, and how the
UI asks for tags.

**Decision.**
- **Features are read from semitones, never labels.** `theory::tags::Features::of(&Formula)`
  computes 29 named features (`docs/tag-rules.md` lists them): notes above the root in any
  octave (`b2` … `7`, `b9` counting as `b2`), what they do together (`minor`, `no-third`,
  `sharp-4`, `flat-5`, `diminished`, `augmented`, `blue-notes`), the shape of the pitch-class
  set (`semitone-pairs`, `tritone-pairs`, `augmented-seconds`, `wide-steps`, `symmetric`) and
  chord extensions (`seventh`, `ninth`, `eleventh`, `thirteenth`, `extensions`,
  `altered-extensions`). Labels would be truer to the catalog (`#4` in Lydian, `b5` in
  Locrian) but the scale editor gives a new note its default label (ADR-26), so a user's Lydian
  is written with `b5`. Two items that sound alike must get the same tags; the tritone's role
  is decided from its neighbours instead (`sharp-4`: no perfect 4th; `flat-5`: no perfect 5th;
  with neither, a minor 3rd makes it a ♭5). Tags are therefore root- and spelling-independent by
  construction, and a property test checks it.
- **One weight table per tag, a threshold per kind.** `crates/theory/data/tags.toml` has a
  `[tag.<name>]` table with `scale-threshold`, `chord-threshold` (either may be left out: the
  tag never applies to that kind) and `weights` (feature = whole number, negative allowed). An
  item gets every tag whose score, the sum of feature × weight, reaches its kind's threshold.
  Scales hold more of most features than chords, so a shared threshold would tag every scale or
  no chord; separate weight tables per kind would double the file and make a user override
  ambiguous. Weights are integers so scores compare exactly and the file stays readable.
- **A user file merges per key.** `TagRules::with_user_rules(toml)` applies each
  `[tag.<name>]` table over the tag of that name, or adds it: a given threshold or weight
  replaces that one value, the rest stay, a weight of 0 removes the feature. The merged tag is
  then checked (kebab-case name, a threshold, thresholds ≥ 1, a positive weight, known feature
  names, no unknown keys); a table that fails is reported with the tag's name and skipped, the
  rest still apply, as with catalog files (ADR-20). A file that isn't TOML is one error and the
  built-ins stay. An empty file changes nothing (property-tested). Built-in tags can't be
  deleted, only given unreachable thresholds; the format doesn't need a delete key yet.
- **The core takes formulas; the binding takes ids.** The core API is
  `TagRules::tags_for(&Formula, ItemKind)`, with `scale_tags(&Scale)` and `chord_tags(&Chord)`
  on top, so anything with a formula can be tagged. The binding (`tags.rs`) keeps one current
  rule set, like the catalogs (ADR-23): `setUserTagRules(toml)` returns a report (tags now in
  use, errors with the tag or null), `listTags()` gives each tag with whether it applies to
  scales and to chords, and `scaleTags(id)` / `chordTags(id)` look the id up in the current
  scale and chord catalogs, so user items are tagged the same way. No interval-list entry point
  yet: nothing in the UI has an untagged interval set, and the core already offers one.
- **Twelve default tags.** happy, bright, sad, melancholic, dark, evil, dissonant, mysterious,
  open, bluesy, exotic (scales only) and jazzy (chords only). Tests pin the anchors (Phrygian
  and Locrian dark, Lydian bright, diminished chords dissonant), check that every tag lands on
  some item of each kind it has a threshold for and on not every scale, and an ignored test
  prints every built-in item's tags for tuning by eye.

**Consequences.**
- User scales and chords get tags with no extra work, and re-spelling a note never changes a
  tag.
- Some musical distinctions that live in spelling are approximated (a `dom7b5` reads as a
  ♯11 without a 5th, so it is `bright`). The cyclic step features make all modes of one parent
  share them, so every harmonic-minor mode is `exotic`.
- A few built-ins get no tag at all (Mixolydian ♭6, Hungarian major, `7#5`); the weights are a
  first cut and will need tuning (ADR-9). Changing the feature list is a format change and must
  update `docs/tag-rules.md`.
- M3.2 loads the user rules file from `Storage` and passes it to `setUserTagRules`; this item
  ships no UI.
## ADR-40: Themes: CSS files with a light and/or dark scheme, applied at runtime, user themes as CSS documents

**Context.** M4.1 turns the two token blocks of ADR-19 into selectable themes: 3–4 built-ins
(one print-friendly), a picker, and user theme files loaded through `Storage` (ADR-4). The
existing setting `display.theme` is a light/dark/system choice, and the M4.2–M4.4 exports
must be able to reuse a theme. Open questions: how a theme relates to light/dark, what a
theme file looks like, where user files live given that `Storage` holds TOML documents, and
what a user theme that misses tokens or contrast gets.

**Decision.**
- **A theme has a light scheme, a dark scheme or both; light/dark stays its own setting.**
  `display.theme` keeps meaning `system | light | dark`, and a new key `display.theme_id`
  (default `default`; missing means default, no version bump) names the theme. The scheme
  shown is the one asked for (the OS's for `system`, followed as it changes), or the theme's
  only scheme when it has one. So *Default*, *High contrast* (both schemes) and *Print* (light
  only) all work with the existing setting, and switching themes keeps the light/dark choice.
  The alternative, each theme a single scheme with "system" meaning a fixed light/dark pair,
  would lose OS-following for every theme but one.
- **One file format for built-in and user themes:** plain CSS with an optional
  `:root { --theme-name: '…' }` and one `[data-scheme='light']` and/or
  `[data-scheme='dark']` block of tokens; no other selectors, at-rules or nesting. Built-ins
  are `app/src/styles/themes/*.css`, embedded with `?raw`; a user theme is copied from one.
  A small hand-written parser reads them (not the DOM's CSS parser), so loading works without
  a document, gives precise messages and doesn't silently drop rules.
- **Applied at runtime.** The app turns the chosen theme into a stylesheet (`themeCss()`: one
  `[data-scheme]` block per scheme, every token, plus `color-scheme`) in one `<style>` element
  and sets `data-scheme` on the root element (`applyTheme()`, which returns a function that
  stops following the OS). This replaces `tokens.css`, its duplicated dark block and
  `data-theme` (ADR-19). Exports can put the same stylesheet in a sheet and set `data-scheme`
  on its root; nothing in the format assumes the app's document.
- **User themes are CSS documents in `Storage`.** The document name rule (ADR-17) gains an
  optional `.css` suffix: `theme-solar.css` is the file `theme-solar.css` in the app-data
  folder (and the localStorage entry with that name); a name without it is still `.toml`.
  Rust and TypeScript check the same rule against the shared fixture; `list()` returns CSS
  documents with their suffix; the contract suite covers a CSS document next to a TOML one.
  The library reads every `theme-<id>.css` at start; id `<id>`. A user id equal to a
  built-in's replaces it, as user catalog items do (ADR-20).
- **Broken user themes degrade, never block.** A file that isn't a theme file (no scheme
  block, unclosed or nested block, stray text) is left out. A missing or non-`#rrggbb` token
  takes the Default theme's value in the same scheme. Unknown tokens, selectors and at-rules
  are ignored. A failed contrast rule (the same checks as the built-ins, moved from the test to
  `lib/themes/contrast.ts`) is reported but the colours are kept: the user chose them, and
  rewriting them would be surprising. Everything is listed under the picker. A saved
  `theme_id` that names no theme shows Default and says so, without overwriting the setting.
- **Built-ins are held to every rule:** `tokens.test.ts` runs the contrast, graphics and
  degree-palette checks for every scheme of every built-in, and that each defines exactly the
  token contract.

**Consequences.**
- The light/dark radios do nothing for Print; they are disabled with a note rather than
  hidden, so the choice is still visible for the next theme.
- Without `prefers-color-scheme` in CSS the first paint depends on script: `main.ts` applies
  the Default theme before the core loads, so the page is styled from the start, and the OS
  path is testable in jsdom with an injected `matchMedia`.
- `Storage` now holds one non-TOML kind of document. Import/export of user files (ADR-17)
  still parses TOML, so a theme can't be imported through it yet; files are added by hand.
- Theme files are read once at start; a new or edited file needs a restart.
- A user theme may be less readable than the built-ins; the warning is the only guard.

## ADR-41: Tag filters: chips per picker, AND, the choice never jumps, `tags.toml` read with the user catalogs

**Context.** M3.2 puts the mood tags of ADR-39 into the UI: tag chips on the scale and chord
pickers, a multi-select filter, the tags shown on each item, and the user rules file loaded
from `Storage` (ADR-4). The open questions were where the filter lives (M3.3's random pick must
draw from the same filtered set), how tags fit into the pickers, which are native `<select>`
lists, what happens to a current item the filter hides or a filter that matches nothing,
whether the chips are saved, and how the rules file is loaded and its errors shown.

**Decision.**
- **One `TagFilter` per picker, in the app's context.** `lib/tags/filter.svelte.ts` has a
  `TagFilter` (the chips that are on, the tags offered, the catalog by family with every item's
  tags, the filtered families and the flat `items`), and `TagFilters` holds one for scales and
  one for chords; `App` puts it in the context. Tags come from the core by id (`scaleTags`,
  `chordTags`, `listTags`); the filter only checks membership, so no tag rule is in TypeScript
  (ADR-2). Every derived value reads `UserCatalogs.revision` (ADR-24), so user items and new
  rules show up. M3.3 picks from `getTagFilters().scales.items` / `.chords.items`.
- **Chips: only the tags of the kind, combined with AND.** A tag is offered in a picker when it
  has a threshold for that kind (`exotic` only for scales, `jazzy` only for chords). Chips are
  toggle buttons (`aria-pressed`) in a labelled group, plus **Clear tags** while any is on. An
  item is listed when it has every chip that is on; empty families are dropped. AND is what
  "a sad, jazzy chord" means and narrows as chips are added; OR would grow the list instead.
  In the scale picker the chips combine with the search; the chord chips sit in the root and
  quality input, the only one that lists chords.
- **Tags on the item are written after its name** in the option text (`Phrygian — dark, …`):
  an `<option>` can't hold styled chips, and replacing the native lists with custom listboxes
  would cost their keyboard and screen-reader behaviour for little gain. The current scale's
  tags are also under the scale list, and the chosen chord's in the panel. The plain name is on
  the option as `data-name`.
- **Filtering never changes the choice.** A current scale or chord without the chips' tags
  stays chosen and on the neck. It stays in its list too, in its family and marked
  `(hidden by tags)`, so the select keeps showing it instead of going blank; every other item
  without the tags is left out, and a note under the list says why it is there. Jumping to
  the first match would replace what the user was looking at because of a click meant to
  browse. The kept item is a display matter only: `TagFilter.items` (what M3.3 draws from)
  never contains it, and the picker adds it with `TagFilter.keeping()`. The scale search
  still hides the current scale as before.
- **A filter that matches nothing says so**, naming the tags (“No scale has all of the tags
  dark and happy.”); the chips and **Clear tags** stay to get out of it.
- **The chips are not saved.** Every start shows the whole catalog: a filter left on and
  forgotten would look like missing scales. Saving them later is a new settings key with a
  default, no version bump (ADR-17).
- **The rules file is the document `tags`** (`tags.toml` in the app-data folder,
  localStorage entry `chords-and-scales:document:tags`), read by `UserCatalogs.load()` after
  the catalogs and passed to `setUserTagRules`; a missing file means the built-ins, a file
  that can't be read gives the built-ins and a problem. Its errors join the user-file problems
  (`tags.toml: tag "dark": …`) in the note at the top of the window. The app never writes the
  file (there is no rule editor, ADR-9), so it needs no backup. Like the other user files, it
  is read at start; an edit takes effect after a restart. The generic import of ADR-17 already
  stores a picked `tags.toml` under this name; there is no import/export UI yet.
- No new binding: every listed item has a catalog id, and the editors don't preview tags.

**Consequences.**
- Every catalog change re-reads the tags of every scale and chord through WASM (one call per
  item); the catalogs are small enough for this to be instant.
- Option texts are longer; tests that read names use `data-name`.
- The note at the top now counts problems ("2 problems with your files: some items or tag
  rules were not used"), since a skipped tag table is not an item.
- Reloading the rules without a restart (a file watcher or a "reload" button) is not there;
  `UserCatalogs.load()` is the place for it if wanted.

## ADR-42: Random pick: a button per picker, from what the picker shows, never the pair on screen

**Context.** SPEC §5.8 asked for one random button that picks a scale or a chord "depending on
the active view", from the tag-filtered set (M3.3). There is no active view any more: the app
is one scale explorer with the chord panel docked under it (ADR-23, ADR-32), so the button
can't tell which kind is wanted. Open as well: whether the scale search narrows the set, how
the root is chosen and spelled, whether a pick may repeat what is shown, what happens when
nothing matches, and how tests control the randomness.

**Decision.**
- **Two buttons, each in its picker.** **Random scale** sits under the scale picker's tag
  chips; **Random chord** in the chord panel's root and quality input, under the quality,
  next to the chord chips (the only input that lists chords, ADR-41). Each draws from its own
  picker, so which kind is picked is where the user clicks.
- **From what the picker shows.** Random chord draws from `TagFilter.items` of the chords.
  Random scale draws from the scales the list shows: the tag chips *and* the search. The list
  is what the user sees as "the scales I narrowed to", so a search for "phrygian" followed by
  Random scale should give a Phrygian; ignoring the search would pick scales not on screen.
  A current item kept only because it is chosen (`(hidden by tags)`) is never picked.
- **The root is a pitch class**, 0–11 with equal chance, spelled by the core
  (`spellPitchClass`) in the global sharp/flat preference (ADR-6): a random pick has no typed
  spelling to keep. It is applied through the paths the pickers use: the scale picker's
  `settings.update({ lastView: { root, scale } })` (saved like a pick from the lists) and
  `ChordState.chooseChord(root, chordId)` (root and quality).
- **Never the pair on screen.** Every pair of root and item is equally likely except the one
  shown now (compared by pitch class through the core's `pitchClassOf`, so `D♭` and `C♯` are
  the same root), which is left out of the draw. The set always has at least 12 pairs, so
  there is always another; a click always changes something. A current item outside the set
  is not left out of anything.
- **The pick is pure TypeScript with the number source injected** (`lib/random`:
  `randomPick(items, current, random)`). It does no music theory: it indexes a list and a
  0–11 range. The source is a `() => number` prop on `App`, `ScalePicker` and `ChordPanel`,
  `Math.random` by default; tests pass `seededRandom(seed)` (mulberry32).
- **Nothing to pick: the button is disabled**, and its accessible description
  (`aria-describedby`) is the picker's own "No scale has the tag …" message, which is shown
  next to the list at the same time; no second message.

**Consequences.**
- In degree and typed-symbol mode there is no Random chord; the user switches to root and
  quality, where the chord chips are too.
- Picks are not saved or listed (no history, no undo beyond picking again).
- Weighting the pick (e.g. by tag score) would only change `randomPick`.

## ADR-43: The export sheet: items store their inputs, one `sheet.toml`, its own scoped theme

**Context.** M4.2 collects scales, tabs, chords and voicings onto one export sheet that is
saved, can be reordered and titled, and is drawn in a chosen theme (SPEC §5.10). M4.3 and M4.4
will turn the sheet, or one item, into SVG, HTML, PNG and PDF. Open were what an item stores
(a drawing, or what produced it), how the sheet is stored, how it gets a theme other than the
app's while it is shown inside the app, and what happens to an item whose user scale, chord or
tuning is gone.

**Decision.**
- **An item stores its inputs, not a rendering.** Each item has a kind (`scale`: the scale on
  the neck; `tab`: one position as tab; `chord`: a chord on the neck, alone or over the dimmed
  scale for a degree; `voicing`: one shape as a chord diagram), the root as typed, the scale or
  chord id, a slash chord's bass, a shape's frets (`x,3,2,0,1,0`, the voicing browser's
  `shapeKey`), and a copy of the settings it was drawn with: sharps/flats, dot labels,
  left-handed, chord-name style, the instrument (tuning, string count, frets, capo), the tab
  position and the voicing constraints. The sheet draws every item again with the app's own
  view models (`explorerView`, `voicingList`) and components (`Fretboard`, `TabView`,
  `ChordDiagram`), so an item looks as it did on screen (ADR-3) and an export taken later
  matches the app. A stored SVG would go stale with every theme or rendering fix and could not
  be re-themed.
- **What was on screen, not what was stored.** "Add … to sheet" copies the settings as the app
  drew them: a stored scale or tuning the app couldn't use is replaced by the one it showed
  (ADR-23), and a tab keeps the 3NPS pattern it showed rather than the stored one that didn't
  fit (ADR-25). The chord panel adds the chord's whole-neck view; a shape chosen in the voicing
  browser is added from there, as a diagram.
- **A shape is found again by the core.** A voicing item keeps only its frets; the sheet asks
  `chordVoicings` again under the stored constraints, with a limit of 1000 instead of 50, and
  takes the shape with the same frets. This needs no new binding. If the ranking or the chord
  changes so that the shape is no longer generated, the item shows as missing; a core function
  that describes a given shape would remove that case if it ever matters.
- **Missing items degrade.** When an item is drawn and its tuning, scale, chord, root or shape
  can't be found (a user item deleted, a hand edit), it is a "Missing: …" placeholder with the
  reason and the rest of the sheet is drawn. The item stays in the file, so it comes back with
  the user item.
- **One sheet, the document `sheet`** (`sheet.toml`, localStorage entry
  `chords-and-scales:document:sheet`), versioned like the settings (ADR-17): `version = 1`,
  `title`, `theme_id`, `theme` (`light` or `dark`) and one `[[item]]` per item with sub-tables
  `display`, `instrument`, `scale`, `tab`, `chord`, `voicings`; an item writes only the tables
  its kind reads. Reading reuses the settings' `TableReader` and migration step
  (`migrateDocument`): a missing value is its default and an invalid one falls back with a
  warning. An item that can't be drawn at all (no or an unknown kind, no root or id, a
  malformed shape) is dropped and named in the warning; the others load. A file that isn't
  TOML or has no usable version is kept as `sheet-backup.toml` and the sheet starts empty. A
  missing file is an empty sheet, written on the first change; every change is saved.
- **The sheet has its own theme**, default *Print* (light), independent of the app's theme and
  light/dark setting, so a dark app still prints on white. Its picker offers the same built-in
  and user themes (ADR-40); a theme with one scheme shows it and the light/dark radios are
  disabled. A `theme_id` that names no theme shows Print and says so, keeping the setting.
  There is no "system" choice: a sheet is a document, not a window.
- **Scoped stylesheet, self-contained subtree.** `themeCss(theme, '[data-sheet]')` writes the
  sheet theme's blocks as `[data-sheet][data-scheme='…']`, which outweighs the app's unscoped
  `[data-scheme='…']` blocks, and the sheet view puts it in a `<style>` as the first child of
  `article[data-sheet]`, which carries `data-scheme` and `data-theme-id`. Inside it are the
  title and one `figure[data-sheet-item]` (with `data-kind`) per item holding that item's SVG.
  The editing controls (title, theme, Move up/down, Remove) are outside the article, so M4.3 and
  M4.4 can serialize or print the subtree as it is.
- **A page of its own.** "Explorer" and "Sheet (n)" in the header switch between the explorer
  and the sheet; which one is shown is not saved.

**Consequences.**
- The file is larger than a list of pictures would be, but hand-editable and re-themable, and
  every item is redrawn on each change of the user catalogs (`revision`, ADR-24).
- An item made with a user scale, chord or tuning depends on that file; deleting the user item
  turns the sheet item into a placeholder rather than a frozen copy.
- Switching to the sheet unmounts the explorer, so its unsaved state (the reverse-lookup
  selection) is cleared; the chord panel's chord lives in `ChordState` and stays.
- More than one sheet would need either several documents (`sheet-<id>`) or a list in this one;
  either is a new version or a new name rule, not a change to the items.

## ADR-44: Standalone exports: the sheet's subtree with resolved inline styles, a format key for saving

**Context.** M4.3 exports the sheet (ADR-43), or one item, as SVG and the sheet as standalone
HTML: one file each, no external requests, opening offline in a browser tab or in Inkscape and
looking like the sheet on screen in its theme (ADR-3, ADR-11, ADR-40). The sheet's look lives
in what such a file can't take along: Svelte's scoped rules (hashed class names), theme tokens
used as `var(--…)`, `currentColor`, inherited fonts. The save path (ADR-17) only knew TOML,
and M4.4 will add PNG bytes to it.

**Decision.**
- **Built from the subtree on screen, no second renderer.** The exports read
  `article[data-sheet]` (or one `figure[data-sheet-item]`) as the app drew it. Nothing outside
  that subtree is taken but what it inherits from its ancestors.
- **Styles are resolved to literal values per element, in its `style` attribute**, rather than
  collected into a `<style>` sheet. A small cascade (`lib/export/styles.ts`) reads the
  document's own stylesheets (media rules that match, `@supports` blocks), takes the rules whose
  selectors match each element (`Element.matches`), ranks them by importance, specificity
  (with `:where()`, `:is()`, `:not()`) and source order, then the element's `style` attribute.
  Custom properties are inherited and every `var()` is replaced; `currentColor` and `inherit`
  become what they stand for; `rem` and a simple `calc()` become pixels. Rules for `:hover`,
  `:focus` and the like are left out: an export is the resting state. The result needs no
  stylesheet, no custom properties and no selectors, which matters for SVG viewers: Inkscape
  and other editors don't support `var()` and handle `<style>` selectors only in part, while
  every viewer reads presentation styles on the element. Collecting the matching rules into a
  `<style>` would have kept files smaller, but would still need the tokens as custom properties
  and the hashed classes.
- **Declared values, not `getComputedStyle`.** The cascade reads each rule's declared text, so it
  gives the same answer in every webview and in jsdom (which doesn't resolve `var()`), and the
  export tests run the real components with their real styles. Only the properties the app's
  components use are treated as inherited (`INHERITED`); a user-agent default the app relies on
  outside HTML (headings are bold) is a rule of its own.
- **HTML** is a page with a `<meta charset>`, the sheet title, two rules for the page around the
  sheet (the sheet's paper colour, a margin) and a copy of the article with its resolved styles,
  without the scoped theme `<style>`, comments, Svelte's classes and tab stops. No scripts,
  links, fonts (the app uses `system-ui`), images or URLs. The item drawings are inline SVG.
- **SVG** is one `<svg xmlns=…>` document. Each item drawing is the component's own `<svg>`,
  copied with resolved presentation properties only (fill, stroke, fonts, opacity, …; layout
  and interaction properties are dropped, `transparent` becomes `none`) and placed as a nested
  `<svg>` with its `viewBox`. The HTML around the drawings (the title, each caption, the tab's
  box, a "Missing" note) becomes `<rect>` (background, border with its radius and dashes) and
  `<text>` at the position the browser laid it out (`getBoundingClientRect` relative to the
  root), so the whole-sheet SVG has the sheet's layout without a layout engine of its own. When
  there is no layout (jsdom, a hidden sheet) the parts are stacked top to bottom. An item's SVG
  is the figure on the sheet's paper colour with a margin, cropped to what is drawn. Text is
  one line per element; a caption that wraps on screen is one line in the SVG.
- **Saving takes a format key.** `UserFiles.save({ suggestedName, format, content })` with
  `format` one of `toml`, `svg`, `html` (`FILE_FORMATS` in `files.ts`). The Tauri command
  `export_file` takes the same key as `ExportFormat` and maps it in Rust to the dialog's filter
  and extensions, so the webview can't name an arbitrary filter; it adds the extension if the
  user typed a name without one. The browser download uses the format's MIME type. Import is
  unchanged (TOML only). M4.4 adds a `png` key and lets `content` also be bytes (a second field
  or an untagged enum in Rust); callers and the command's name stay.
- **Export actions** sit outside the article (ADR-43): "Export sheet as SVG", "Export sheet as
  HTML" (disabled while the sheet is empty) and an "Export SVG" button per item in the item
  list. File names come from the sheet or item title (`Dorian practice` →
  `dorian-practice.svg`). A short status line says what was exported or why it failed.

**Consequences.**
- Files are larger than with a shared stylesheet (every fretboard cell carries its fill), but
  each element can be edited on its own in Inkscape and the colours are plain hex values.
- A new CSS feature in a component (a selector the specificity count doesn't know, a property
  that inherits but isn't in `INHERITED`, a complex `calc()`) may need the resolver taught; the
  export tests run every built-in theme with every item kind and fail on a leftover `var(`.
- The SVG text uses the viewer's `system-ui`/sans-serif, so text widths can differ slightly
  from the screen in another program.
- The export tests need the components' styles, which make jsdom slow, so they are a vitest
  project of their own (`*.styled.test.ts`) that loads them; the other tests run without.

## ADR-45: PNG from the standalone SVG on a canvas, bytes as the raw IPC body, printing through Rust, no unconfirmed overwrite

**Context.** M4.4 adds the last two export formats of SPEC §5.10: PNG ("crisp at 2×") and PDF
through the webview's print. A PNG is bytes, and the save path (ADR-44) only carried text.
`window.print()` does nothing in Tauri's macOS webview (WKWebView). The #74 review also found
that `export_file` added the extension after the save dialog had returned, so typing `sheet`
when `sheet.svg` existed replaced `sheet.svg` without the dialog ever asking about it.

**Decision.**
- **PNG is the standalone SVG rasterized in the webview** (`lib/export/png.ts`), for the sheet
  and for each item, like the SVG buttons: no second renderer, so a PNG looks like the SVG and
  the screen. The SVG's root `width` and `height` are multiplied by the scale (its `viewBox`
  kept) before it is loaded as an `<img>` from a `data:` URL, and drawn 1:1 on a canvas of that
  size, so the browser draws the vectors at the final resolution instead of stretching a 1×
  bitmap. The SVG has no fonts, images or links (ADR-44), so the canvas isn't tainted and
  `toBlob('image/png')` works. Scales 1×, 2×, 3×, 2× by default, picked next to the export
  buttons and not stored. An image over 4096 × 4096 pixels (or 16384 a side) is refused with a
  message: the smallest canvas limit among the webviews, past which a canvas is drawn blank.
  The canvas and image loading are an injected `CanvasEnvironment`, and the app gets the
  rasterizer as a prop, since jsdom has neither.
- **Bytes cross the IPC as the raw request body.** `SaveRequest.content` is `string |
  Uint8Array`. Text goes as before (JSON arguments). Bytes are passed to `invoke` as the whole
  payload, which Tauri sends as the body of its custom-protocol request
  (`application/octet-stream`, `InvokeBody::Raw` in Rust), with the name (percent-encoded,
  since header values are ASCII) and the format key in `x-export-name` / `x-export-format`
  headers. A `Vec<u8>` argument would have meant a JSON array of numbers, about 3–4 times the
  PNG's size, and base64 a third more plus encoding on both sides. The command keeps its name
  and takes a `tauri::ipc::Request`; `ExportRequest::from_ipc` reads either body, and also a
  JSON array of numbers, which is what Tauri's `postMessage` fallback sends when the custom
  protocol is blocked. `ExportFormat` gains `Png` (`PNG image`, `.png`); the browser download
  is a Blob of type `image/png`.
- **PDF is the webview's print, with a print stylesheet** in `SheetView.svelte`. While the
  sheet is on the page (`body:has([data-sheet])`), everything that neither holds nor is in
  `article[data-sheet]` is `display: none`, and its ancestors lose their boxes (no padding,
  border, overflow or fixed height), so only the sheet prints, from the top left of the page.
  The sheet keeps its theme's colours (`print-color-adjust: exact`, so a dark sheet prints
  dark even with background graphics off), drawings shrink to the page width, an item is
  `break-inside: avoid` (one that doesn't fit starts the next page) and the title stays with
  the first item. `@page` sets a 12 mm margin and leaves the paper size to the print dialog
  (A4 or Letter by locale). Other pages print as they are. "Save as PDF" is the system print
  dialog's own destination; the app writes no PDF itself.
- **Printing goes through Rust.** A `Printer` seam like `UserFiles`: in Tauri, the command
  `print_sheet` (declared in `build.rs`, granted by `allow-print-sheet`) calls `print()` on the
  calling webview; in a plain browser, `window.print()`. Tauri's doc comment says
  `Webview::print` is "only supported on macOS", but wry 0.57 implements it on all three:
  WebView2 (Windows) runs `window.print()`, WKWebView (macOS 11+) runs an `NSPrintOperation`
  on the web view, WebKitGTK (Linux) runs a `WebKitPrintOperation` dialog. All three print the
  page with its print stylesheet.
- **No file is replaced without the dialog asking.** `save_target` decides from the path the
  dialog returned: the picked path itself is written (the dialog asked before replacing it);
  with the extension added, a path that doesn't exist is written; one that exists makes
  `export_file` open the dialog again in that folder suggesting the full name (`sheet.svg`),
  so the dialog's own overwrite confirmation covers it.

**Consequences.**
- PNG text is drawn with the system font the webview has, as in the SVG; the PNG of a sheet
  made on one OS can differ slightly from another's.
- A very long sheet at 3× is refused rather than drawn blank; 2× or 1× still works.
- The print stylesheet relies on `:has()` (Chromium 105, Safari/WebKit 15.4, WebKitGTK 2.36).
  An older Linux WebKitGTK would print the whole app page.
- Printing on macOS and Linux can only be checked in the release builds on those systems; the
  automated checks cover the stylesheet (jsdom) and the page breaks (headless Chromium's
  print to PDF).
- Typing a name without an extension over an existing file shows the save dialog twice, the
  second time with the full name and the overwrite question.

## ADR-46: The root picker is an editable combobox whose list always shows all 17 names

**Context.** The explorer's root was an `<input list>` with a `<datalist>` of `rootChoices()`.
Browsers filter a datalist by the text in the field, so with `A` chosen the suggestions were
`A`, `A♯`, `A♭` and never the whole list (M5.1, #81). The user wants a dropdown of every note
name, both spellings of each black key, and typing a root (`Db`, `f#`, `E♭`) must keep working.

**Decision.**
- **One control, `RootCombobox.svelte`**, following the WAI-ARIA editable combobox pattern
  with a list and no autocomplete: a text field (`role="combobox"`, still labelled "Root"),
  a "Show all roots" button beside it, and a popup `listbox` of the 17 names in pitch order.
  The list is never filtered: it shows the same 17 whatever is typed or chosen, and opens on
  the current root. ↓ or Alt+↓ opens it, ↑ / ↓ / Home / End move (`aria-activedescendant`),
  Enter chooses, Escape and leaving the control close it; typing closes it and edits the
  text, committed with Enter or on leaving the field as before. The button is out of the tab
  order (the field opens the list), as in the pattern's examples.
- **No theory in the control.** It gets its names from `rootChoices()` (the core's spelling)
  and hands chosen or typed text to the picker, which reads it with `displayRoot()` through
  the core. A chosen name is saved as it is listed, so its spelling is kept (ADR-6); the error
  for text that isn't a note is unchanged.
- Rejected: a native `<select>` of the 17 names next to a separate "type a root" field. It is
  the most robust widget, but it is two controls for one value, and a typed root like `E𝄫` or
  `F##` would have no option to show in the select.

**Consequences.**
- The popup is drawn by the app, so it looks the same in every webview and follows the theme;
  in exchange the app owns its keyboard and screen-reader behaviour, which the explorer tests
  cover (choosing by mouse and keyboard, typing, the error).
- The chord panel's root stays a native `<select>` of the same names: it has no typing.

## ADR-47: A start fret for voicings: a constraint in the core, applied where the search starts

**Context.** M5.3: players want chord shapes higher up the neck. The voicing browser (ADR-37)
lists the best 50 shapes from the nut up, and ADR-35's ranking favours low shapes, so shapes
past the first few frets rarely make the list. The scale view's tab already has a start fret
(ADR-25). Open were what "from a fret" means for open strings and a capo, where the rule
lives, and whether filtering the list is enough.

**Decision.**
- **A core constraint.** `VoicingOptions.start_fret` (default 0): a shape is kept only if every
  fretted note is on the start fret or higher. Open strings (the capo fret) are not fretted, so
  they follow `open_strings` alone: with it on, `0 7 9 9 9 0` is an E above fret 7. Frets are
  absolute (ADR-18), so a start fret at or below the first fret above the capo changes nothing;
  one past the neck leaves only shapes with open strings alone. No value is an error in the
  core; the binding takes `startFret` (0 … 255).
- **Applied where the search starts, not as a filter.** The search already walks one window per
  lowest fretted fret, from the capo up (ADR-35); it now starts at the start fret. Filtering the
  default 50 afterwards would leave a few shapes, or none, since the better low shapes fill the
  list and its pruning stops before the high frets; starting there fills the list with the best
  50 from that fret up. The ranking is unchanged (the position term still counts from the capo),
  so the order among the kept shapes is the one the full list has.
- **Saved with the other constraints.** `settings.toml` `[voicings]` gains `start_fret`, 0 to
  the longest neck (27); a file without it reads as 0, so the version stays 1 (ADR-25). Sheet
  items store it with the other constraints (ADR-43), so a stored shape is found again. The
  browser's control is a number input next to "Max fret span", bounded 0 to the current neck's
  fret count, like the tab view's start fret: anything else is refused with a message and the
  saved value is put back.

**Consequences.**
- "Shapes from fret 7" is one setting, and the property tests (brute force on four strings, the
  limit against the full ranking) cover it with the other options.
- With open strings on, shapes that ring them under a hand high up the neck rank low (ADR-35
  counts the open strings' reach), so a high start fret mostly lists closed shapes anyway.
- Shortening the neck below a saved start fret leaves the setting as it is; the list then has
  only open-string shapes, or none, until the start fret is lowered.

## ADR-48: Built-in themes after editor palettes: the original's own variants, nudged to pass the rules, credited in the file

**Context.** M5.5 adds built-in themes after four popular editor palettes: Catppuccin,
Dracula, Nord and Atom One. Each is known for a light and a dark variant under its own names
(Latte and Mocha, Alucard and Dracula, Snow Storm and Polar Night, One Light and One Dark),
and none was made for our token set: a palette has a handful of base shades and 5–14
accents, while a scheme needs 27 tokens plus 12 degree colours that pass the contrast and
colour-vision rules of ADR-19 and ADR-40. Many upstream accents miss them, mostly in the
light variants (accents on light backgrounds that must carry white dot labels). The open
questions were how a palette maps onto the tokens, what to do with a value that fails a rule,
and how the two variants relate to the light/dark setting.

**Decision.**
- **One theme per palette, its two variants as the light and dark schemes.** Each is one
  file (`atom-one.css`, `catppuccin.css`, `dracula.css`, `nord.css`) with both scheme blocks,
  so it follows *System* like Default does (ADR-40). Catppuccin's Frappé and Macchiato are left
  out: the format has one dark scheme, and Mocha is the usual dark pick. The picker lists the
  four after Default and High contrast, alphabetically, with Print last.
- **Mapping:** surfaces, borders and text from the palette's base shades; accent, link,
  danger and focus from the accents the palette itself uses for them; the fingerboard from a
  base shade that sets it off from the surfaces, with frets, strings and inlays from the
  neutral shades; scale-note dots from a blue or purple, the root from the palette's red. The
  12 degree colours take the accents in hue order from red, as in the Default theme; where a
  palette has fewer than 12 (Dracula 7, Atom One 8, Nord 9), the gaps are OKLCH midpoints of
  their neighbours.
- **A value that fails a rule is nudged; the rule is never relaxed.** A failing token keeps
  its hue and chroma and moves in OKLCH lightness by the smallest step that passes. The degree
  palette is then adjusted as a whole (lightness, chroma, a little hue), as close to the
  upstream colours as the colour-vision distances allow, the root's colour weighted to move
  least. The values were found with a one-off script and are written into the files as plain
  values; each file's header says which tokens are nudged or derived. The files stay
  hand-editable; there is no build step.
- **Credit in the file.** Each palette is MIT-licensed; the file's header names the upstream
  project, its URL and licence, and a test checks that each of these files carries both.

**Consequences.**
- The themes look like their originals but are not exact: the light variants have darker
  accents than upstream, and the degree palettes are only loosely the upstream accents. A
  user who wants the exact colours can copy a file into a user theme and accept the contrast
  warnings (ADR-40).
- Editing one of these files means re-checking the rules with `tokens.test.ts`; the script
  that found the nudged values isn't kept.

## ADR-49: Chord diagrams lie like the neck: strings across, the nut on the left, the lowest fret numbered under its column

**Context.** M5.4: ADR-37 drew chord diagrams upright, as chord books do, one column per
string with the nut on top, and the voicing list wrote each shape under its diagram
(`x32010`). Players read the app's neck the other way: strings across, the lowest at the
bottom, the nut on the left and the frets counting up to the right (ADR-18), mirrored when
left-handed. Turning between the two to find a shape on the neck is work, and the written
shape repeats what the diagram shows. Open were which way the diagram turns, where the fret
number of a shape higher up goes, where × and ○ sit, what happens to the shape text, and what
it does to the list's cards and the sheet.

**Decision.**
- **The diagram is the neck turned to fit, not a chord book turned over.** It is ADR-37's
  diagram turned 90° counter-clockwise: one row per string, the lowest at the bottom; the nut
  (or the capo, drawn the same in the capo colour) is the left edge; one column per fret,
  counting up to the right. That is how `Fretboard` draws the neck, so a shape reads the same
  in the list and on the neck.
- **Left-handed mirrors the frets, not the strings**, as the neck does: the nut and the ×/○
  markers on the right, frets counting up to the left, the lowest string still at the bottom.
  Text is not mirrored.
- **The lowest fret is numbered under its column.** A shape that doesn't start at the nut
  starts at its lowest fretted fret, as before, and that fret's number sits under its column,
  below the lowest string, like the neck's fret numbers under the board. With a capo the first
  fret above it is numbered there too, since frets stay absolute (ADR-18). At the nut there is
  no number. The window rules of ADR-37 are unchanged (four frets, more for a wide shape, six
  at most).
- **× and ○ sit at the nut end of their string**, left of the nut (right of it when
  left-handed), where an open string's dot sits on the neck.
- **No shape text under the diagrams in the list.** The diagram and its fret number say where
  the shape is. The shape stays in the button's and the diagram's accessible names
  (`1. x32010`, `C: x32010`), so screen readers still get it and the list is still findable by
  it. The sheet keeps the shape in an item's title (`C: x32010`): it names the item, its export
  file (`c-x32010.svg`) and a missing item's reason, and is a caption, not text under the
  drawing.
- **Geometry stays in `diagram.ts`** (`stringY`, `fretX`, `wireX`, `markerX`, `labelY`,
  `diagramSize`), presentational and theory-free (ADR-3); `diagramWindow` now reports
  `frets` and `start` (`nut`, `capo`, `fret`) for what were `rows` and `top`.

**Consequences.**
- A diagram's width now follows its fret count (four to six columns) and its height the
  string count, so a 9-string diagram is taller, not wider: list cards stay narrow (about 130
  px for four frets) whatever the instrument, and the list's rows stay the same height for one
  instrument. A wide shape (five or six frets) makes a wider card.
- The sheet and its SVG, HTML and PNG exports draw the same component, so they turned with it;
  stored sheet items are unchanged (they store the shape, not the drawing, ADR-43).
- Players used to chord books read a turned diagram; the neck beside it is the reference.

*Superseded in part by ADR-59:* the voicing list writes the shape (`x32010`) under each diagram
again, in a footer with its bass and left-out tones, hidden from screen readers; the accessible
names are unchanged.

*Superseded in part by ADR-60:* the fret number under the first column reads `3fr` (in text
colour, 12px semibold), not `3`; it stays under its column. The barre is a narrow bar in the
dot colour, and × and ○ are drawn shapes just beyond the nut; the rest stands.

## ADR-50: Collapsible side panels: one stateless component, the parent keeps the state and the width, a table per panel

**Context.** M5.2 (#82): the user wants as much width as possible for the fretboard. The chord
panel under the neck already collapses (ADR-32); the scale picker on the left and the settings
on the right (instrument, sound, appearance) could not. The next step is a UI redesign with
Scales / Chords / Sheet tabs, each with its own neck, which will place these panels anew, so
the collapsing must not be tied to the current grid.

**Decision.**
- **One component, `CollapsiblePanel.svelte`** (`lib/panels`), wraps a panel's content in a
  bar with its title and a Collapse / Expand button. It holds no state and reads no settings:
  the parent passes `collapsed` and flips it in `ontoggle`. The button is a native `<button>`
  with `aria-expanded` and `aria-controls` (the body); its accessible name is the action and
  the title ("Collapse Scale picker"), so it differs from the chord panel's "Collapse". The
  collapsed body is `hidden` but stays mounted, so a typed search or a scrolled list is still
  there on expanding. The landmark (`nav` / `aside`) and its label stay in the parent.
- **Collapsed, the bar turns vertical**: `writing-mode: vertical-rl`, so title and button read
  top to bottom in a strip about 3.5rem wide; the button's padding is logical so it fits either
  way. The component knows no breakpoints: a parent that stacks its panels sets
  `--collapsible-panel-writing-mode: horizontal-tb`, and the collapsed panel is a title bar.
  The app does that in its narrow-window media query.
- **The parent gives the width back.** `App.svelte` sets a class per collapsed panel on the
  layout, which turns that side's grid column from `minmax(…)` into `auto`; the board's `1fr`
  column takes the rest, and the neck scales to it (SPEC §5.1).
- **Stored like the chord panel**: a table per panel, `[scale_picker]` and `[settings_panel]`,
  each with `collapsed` (default `false`). Missing tables read as their defaults, so the
  settings version stays 1 (ADR-17).
- Rejected: one `[side_panels]` table with a key per panel. Fewer tables, but the redesign
  will add and move panels, and a table per panel matches `[chord_panel]` and leaves room for
  more keys (a width, say). Rejected too: the component choosing strip or bar with its own
  media query, which would tie it to this layout's breakpoint.

**Consequences.**
- The chord panel keeps its own collapse and resize; it could move onto the component later,
  but its height handle and the chord name in its title bar are its own.
- A redesign with several necks can wrap any panel in `CollapsiblePanel` and decide per page
  where the state lives; each new panel needs a settings table, or a shared one if the
  redesign wants it.

*Superseded by ADR-51:* the side panels become a drawer (pickers), the toolbar (instrument)
and a dialog (sound, appearance); `CollapsiblePanel` and its settings tables go.

## ADR-51: Three pages under one toolbar, pickers in a drawer, instrument in the toolbar, Sound and Appearance in a dialog

**Context.** Through M5 the app was one page (ADR-23): scale picker on the left, the neck in
the middle, instrument, sound and appearance on the right, the chord panel docked under the
neck and drawing the chosen chord on the scale's neck (ADR-32, ADR-37). The user found it
crowded and asked for Scales, Chords and Sheet as separate tabs. A throwaway prototype (branch
`prototype/redesign`) built five layouts from the real components; the user chose **C3**.

**Decision.**
- **Three pages, one toolbar.** The toolbar holds the title, the page tabs (Scales, Chords,
  Sheet), a "☰ Choose scale" / "☰ Choose chord" button for the page's picker, the instrument
  button and ⚙ Settings. The page under it gets the full width. The current page is saved
  and restored.
- **Pickers are drawers.** The scale picker (Scales) and the chord picker (Chords) slide in
  from the left over the page on demand. They close with ✕, Escape or a click outside, are
  closed at start, and aren't saved. One drawer component serves both.
- **The instrument is shared and lives in the toolbar.** A button shows a summary of the neck
  (strings, kind, tuning, frets, capo) and opens the full instrument settings in a popover.
- **Sound and Appearance move to a ⚙ Settings dialog** (a modal `<dialog>`). The right-hand
  settings panel goes.
- **Scales page:** the view toggles, the scale's notes and "Add scale to sheet", then
  Harmonize and Select notes side by side in one row, then the neck and the tab. The neck
  shows the scale only.
- **Chords page:** no fretboard. A heading with the chord, its notes, Strum and "Add chord to
  sheet", the voicing constraints, and the shapes across the full width. Choosing a degree
  chord in Harmonize opens the Chords page with that chord.
- Rejected: top tabs with a collapsible picker per page and an instrument bar per page (A); a
  vertical rail with the pages and the instrument (B); Harmonize and Select notes at the
  bottom of the page (C2), which puts Select notes far from the neck it works on; the tools
  next to the scale's notes with "Add scale to sheet" by the view toggles (C4).

**Consequences.**
- Supersedes ADR-23's single-page layout and ADR-50's collapsible side panels:
  `CollapsiblePanel` and the `[scale_picker]` / `[settings_panel]` tables go, and old
  settings files that still have them load without a warning.
- The chord panel's dock (collapse, resize, `[chord_panel]`) goes, and no chord or shape is
  drawn on a neck any more. ADR-32's and ADR-37's "on the explorer neck" parts are
  superseded when M6.3 lands.
- A picker is one click further away than a docked panel; in return, the neck and the shapes
  get the whole window. Choosing several scales in a row means keeping the drawer open over
  part of the neck.
- Implemented as M6.1 (shell), M6.2 (Scales tool row) and M6.3 (Chords page), #94–#96.

*Superseded in part by ADR-55:* the Scales page now reads the summary row (name, notes, view
toggles), the neck, the tool row with "Add scale to sheet", then the tab.

## ADR-52: The Scales tool row: the toggles in one row, their panels under it, in button order

**Context.** ADR-51 puts Harmonize and Select notes side by side in one row between the scale's
notes and the neck (M6.2). Each was one component holding its own button and what the button
opens (ADR-34, ADR-38), so two of them next to each other would put Harmonize's size choice and
chords between the two buttons, or squeeze them into half the width. The prototype only laid
the two components side by side in a flex row.

**Decision.**
- **`ScaleTools` owns the row.** `app/src/lib/explorer/ScaleTools.svelte` renders a wrapping
  row (`role="group"`, "Scale tools") with the **Harmonize** button (a disclosure,
  `aria-expanded` and `aria-controls`; offered only with a harmonizer) and the **Select notes**
  toggle (`aria-pressed`, the `NoteSelection`'s mode). Under the row, across the full width
  and in the order of the buttons, come what is open: `HarmonizeView` (size choice and degree
  chords) and `FretboardLookup` (its buttons, the selected notes and the results). Both can be
  open at once; opening one never moves the other button.
- **The panels lose their buttons.** `HarmonizeView` and `FretboardLookup` are now only what a
  button opens, rendered by `ScaleTools` while open. Whether Harmonize is open is local state
  in `ScaleTools`, still not saved (ADR-34); select mode stays on the explorer's
  `NoteSelection` (ADR-38). What either tool does is unchanged.
- Rejected: keeping each component whole and reordering with CSS (`display: contents` and
  `order`), which would look the same but make the tab order jump from Harmonize into its
  panel and back up to Select notes.

**Consequences.**
- The DOM order is the reading and tab order: summary, the two buttons, the open panels, the
  neck. Tests pin it.
- The "Find chords and scales" region exists only while select mode is on, and the Select
  notes button is outside it; the lookup tests find the button in the row.
- M6.3 changes what a Harmonize click does, inside `HarmonizeView`; the row is unaffected.

*Superseded in part by ADR-55:* the row and its panels sit under the neck, not between the
scale's notes and the neck, and "Add scale to sheet" ends the row's line. The row itself, its
panels in button order and the reading order inside it are unchanged.

## ADR-53: The app shell: stateless drawer, light-dismiss overlays, a native Settings dialog, pages kept mounted, `page` at the top of the settings

**Context.** M6.1 (#94) builds the shell ADR-51 decided on: the toolbar, the Scales / Chords /
Sheet pages, the scale picker in a drawer, the instrument in a popover and Sound and
Appearance in a dialog. The drawer must also hold the chord picker in M6.3. Some parts of the
app assumed one page: the scale and chord editors were mounted inside the picker and the
chord panel, which are now hidden or on another page, and the chosen voicing reset only while
the scale neck read it.

**Decision.**
- **One `Drawer` component** (`lib/panels`), stateless like `CollapsiblePanel` was: the
  parent passes `open`, sets it false in `onclose` and owns the opening button (`opener`,
  with `aria-expanded` / `aria-controls`). It is a non-modal `role="dialog"` named by its
  title, with a ✕ button "Close <title>". Closed it is `hidden` but stays mounted, so a typed
  search survives; it slides in with `@starting-style` (no animation where unsupported, none
  with reduced motion). It sits against its nearest positioned ancestor at `--drawer-top`,
  measures its own height down to the window's bottom edge, and is full width under 40rem.
  The app hangs it under the sticky toolbar.
- **Light dismiss is shared** (`lib/panels/dismiss.ts`) by the drawer and the `Popover` (the
  instrument button): Escape and a captured click outside close; a click on the opener is
  its own toggle; events inside a modal dialog above (`[aria-modal="true"]` or a `<dialog>`:
  the editors, Settings) and an Escape another handler already took are left alone. Focus
  moves to the first control on opening and back to the opener on ✕ or Escape; after a click
  outside only if it would otherwise be lost (on the body or in the closing overlay), so a
  click on the neck keeps focus on the neck.
- **Settings is a native modal `<dialog>`** (`showModal`), so the browser gives the focus
  trap, the top layer and the backdrop. Escape is handled on keydown as well, a click on the
  dialog element itself is a backdrop click, and closing always returns focus to ⚙ Settings.
  jsdom has no `showModal`/`close`; `test-setup.ts` adds a minimal stand-in (the `open`
  attribute and the `close` event).
- **The page is the top-level key `page`** (`"scales" | "chords" | "sheet"`) of
  `settings.toml`, missing means Scales. Not in `[last_view]`: the export sheet copies that
  table into its scale items. The retired `[scale_picker]` / `[settings_panel]` tables are
  skipped without a problem (listed as retired in the schema) and not written back; no
  version bump (ADR-17).
- **Scales and Chords stay mounted, hidden** while another page is shown, so the reverse
  lookup's selection, the open Harmonize row or a typed symbol are still there on coming
  back. The Sheet page is mounted only while shown, because its print styles print the sheet
  alone whenever it is in the document (ADR-45). The drawer closes on a page switch.
- **The editors live outside the pages.** `ScaleEditorDialog` (split out of `ScalePicker`) and
  `ChordEditorDialog` (no longer inside `ChordPanel`) are mounted once by `App`, so reverse
  lookup's Save as scale / Save as chord open them on the Scales page with the drawer closed
  and the chord panel on another page.
- **`ChordState` keeps reading its voicing.** The chosen voicing is a derived that resets when
  its key changes, but only notices while read; the scale neck that always read it is no
  longer on the page with the voicing browser, so the state reads it in its own
  `$effect.root`. Without it Clear chord and the same chord again brought the old shape back.
- Rejected: unmounting every hidden page (loses the lookup selection and the row, and a test
  of the chord on the neck needs both pages); the HTML `popover` attribute for the instrument
  panel (no jsdom support, and the light-dismiss rules above still needed code); measuring
  the toolbar with a `ResizeObserver` for the drawer's height (none in jsdom, and the drawer
  can measure itself).

**Consequences.**
- M6.3 puts the chord picker in a second `Drawer` with its own button; nothing in the
  component is scale-specific.
- Tests reach the shell through `src/test-shell.ts` (`scalePicker()`, `chordPanel()`,
  `instrumentPanel()`, `settingsDialog()`, `goTo(page)`), which opens what is needed as a user
  would.
- Both pages' components run while hidden; a page with expensive work would need to pause
  it when hidden.

## ADR-54: The Chords page: the picker in the drawer, a heading row over the shapes, no chord on any neck

**Context.** M6.3 (#96) builds the Chords page ADR-51 decided on: no fretboard, a chord picker
in the drawer, and the chord's shapes across the full width. Until now the chosen chord and
the chosen shape were drawn on the Scales page's neck (ADR-32, ADR-37), the chord panel was a
dock with its own collapse, resize edge and `[chord_panel]` table, and a Harmonize or
reverse-lookup click chose a chord and expanded the dock. The voicing browser's diagrams were
drawn at the sheet's size, about five frets in 124 px.

**Decision.**
- **The panel splits in two.** `ChordPicker` (`lib/chords/`) is the inputs: the three modes,
  root, tag chips and quality, Random chord, the user's chords (New, Edit, Delete), the
  symbol field with its error, the degree with its size, and Chord names. The app puts it in a
  second `Drawer` (`chord-drawer`, "Choose chord"). `ChordSummary` is the page's heading row:
  the symbol (an `h2`), the name with bass, numeral and degree, the notes, ▶ Strum, Clear
  chord and "Add chord to sheet", the tags under it; with no chord, a prompt naming ☰ Choose
  chord and Harmonize, or the degree's problem. The app places `ChordSummary` and
  `VoicingBrowser` on the page, so `chords/` still imports nothing from `voicings/`
  (ADR-37). A degree with no chord is reported in both: in the picker (as the degree
  select's description) next to its cause, and on the page, which the drawer may cover.
- **One toolbar button, the page's picker.** The toolbar's picker button reads "Choose
  scale" on Scales and "Choose chord" on Chords; the app keeps which page's drawer is open
  and closes it on every page change, also one made by a click elsewhere (an effect on the
  page), not only by the tabs.
- **No chord on any neck.** `ScaleExplorer` calls `explorerView` without a chord, so its
  neck and its name are the scale's alone. `ChordState.onNeck` goes, and with it
  `ChordOnNeck.shape`, `shapePositions` and `chordOverlay`'s shape filter, which only the
  neck used. `explorerView(settings, chord)` and `chordOverlay` stay for the export sheet's
  chord items, which are still drawn on a neck, alone or over the dimmed scale (ADR-43). The
  state keeps reading `voicing` in its own `$effect.root` (ADR-53).
- **Clicks that choose a chord go to Chords.** A degree chord in Harmonize is chosen by its
  degree as before and the page becomes Chords (`settings.update({ page: 'chords' })`, so it
  is saved like a tab click). A chord result in reverse lookup does the same; with no chord
  on the neck there is nothing to see on Scales. A scale result no longer clears the chosen
  chord: that only made the neck show the scale, which it now always does.
- **A chosen shape is marked, not drawn.** Choosing a shape marks it (`aria-pressed`) and
  strums it; choosing it again unchooses it (still a toggle, so `aria-pressed` keeps its
  meaning). "Show all positions" goes. "Add shape to sheet" is always shown and disabled
  while no shape is chosen, so it doesn't jump in and out of the heading.
- **Larger diagrams.** `ChordDiagram` takes a `scale` (default 1) that multiplies its
  `width` and `height` and keeps its `viewBox`, so the drawing and the sheet are unchanged.
  The grid draws at 1.5: a 6-string shape is about 190 px wide, six to a row on a 1366 px
  window. Under 40rem the grid has two columns and the diagrams shrink to fit.
- **`[chord_panel]` is retired** like `[scale_picker]` and `[settings_panel]`: it joins
  `RETIRED_TABLES`, is skipped without a problem and is not written back. No version bump.
- Rejected: hiding the old dock's header and resize edge with CSS, as the prototype did
  (dead settings and code stay); a second "Choose chord" button in the empty page's prompt
  (two buttons with one name); keeping reverse lookup on Scales after a chord click, which
  would make the click do nothing visible.

**Consequences.**
- Supersedes ADR-32's "one neck" (the chord is not drawn on the explorer's neck) and its
  `[chord_panel]` table, ADR-37's "one chosen shape on the neck" and **Show all positions**,
  ADR-34's "expands a collapsed panel" and ADR-38's "a collapsed panel is expanded" and
  "clicking a scale clears a chosen chord".
- The drawer covers the left of the page, where the heading row is, while it is open; the
  shapes to its right stay in view on a wide window. On a phone-wide window it covers the
  page until it is closed.
- Tests reach the parts through `chordPicker()` (opens the drawer) and `chordsPage()` in
  `src/test-shell.ts`; `chordPanel()` is gone.

*Superseded in part by ADR-59:* the grid's diagrams are drawn to their card's width (about 203
px at 1400 px), not at a fixed 1.5.

*Superseded in part by ADR-68:* the Chords page has a neck again, in the chord's heading card:
the chord's notes alone, the chosen shape in full and marked, the rest stepped back. The Scales
neck still shows the scale only, and "A chosen shape is marked, not drawn" holds for the grid.

## ADR-55: The Scales page, neck first: summary row, neck, tool row, tab

**Context.** The neck is what the Scales page is for, but after M6 it came fourth: the view
toggles in a row of their own, the scale's name and notes as boxed cards with "Add scale to
sheet", the tool row (ADR-52), then the neck and the tab. Of the Scales page mockups the user
chose layout **B · Neck first** (#102, M7.1).

**Decision.**
- **Order, top to bottom** (also the DOM, reading and tab order): the summary row, the neck,
  the tool row with the panels it opens, the tab section. `ScaleExplorer` renders all of it,
  `ViewControls` included, so `App` puts only `<ScaleExplorer />` on the Scales page.
- **The summary row** is the scale's name (`h2`, 1.5rem), its notes as one inline line, and
  at its right end the view toggles (Labels, Accidentals), which wrap below on a narrow
  window. The notes are a `<ul>` labelled "Notes of <scale>", one item per note: the name
  bold in `--text`, the interval in `--text-muted`, a " · " between items drawn as generated
  content with empty alternative text, so a screen reader reads "A 1", "C ♭3"… and not the
  dots. The **root is underlined** (2px, in `--fretboard-root`): the line marks it whatever
  the colour, as the square does on the neck (SPEC §5.1, never colour alone); its interval
  "1" says it again in text.
- **The neck sits on a raised panel** (`--surface-raised`, 1px `--border`, 0.5rem radius,
  0.75rem padding). The drawing keeps a minimum width, `MIN_NECK_WIDTH` in
  `lib/fretboard/geometry.ts`, and the panel scrolls sideways below it instead of the dots
  shrinking. The drawing is 1362 user units wide for any fret and string count; at a scale of
  0.7 (954 px) a full-size dot is about 15 px across, its label and the fret numbers about
  7 px high and the strings 20 px apart, the least that stays readable and easy to hit. The
  minimum applies on the Scales page only; the export sheet's necks are unaffected.
- **The tool row moves under the neck.** Harmonize and Select notes stay in their group
  (ADR-52); "Add scale to sheet" is passed to `ScaleTools` as a snippet (`end`) and pushed to
  the right end of the row's line, outside the "Scale tools" group, so the group still holds
  just the two toggles. The panels unfold under the row in button order, as before.
- **The tab section** has a 1px `--border` line above it and two columns: the heading,
  Play, "Add tab to sheet" and the position controls on the left (at most 24rem), the tab on
  the right; one column under 40rem, like the drawer and the voicing grid.
- No new tokens, settings or behaviour: every control does what it did.
- Rejected: the root marked by colour or weight alone (weight already marks every note name);
  a "(root)" word after it (the interval "1" says so, and it would lengthen a one-line
  summary); `App` passing `ViewControls` into the explorer (the explorer already owns the
  page's layout); shrinking the neck with the window, as before (on a 640 px window the
  labels were about 4 px high).

**Consequences.**
- Supersedes ADR-52's placement of the row between the notes and the neck, and ADR-51's order
  of the Scales page. Select notes now sits under the neck it works on; the lookup's panel and
  results come right under the row.
- On a window narrower than about 1000 px the neck scrolls sideways inside its panel; the
  rest of the page keeps the window's width.
- Tests pin the order (summary with the toggles, neck, tool row, tab), the inline notes with
  the marked root and the neck's minimum width.

## ADR-56: The UI style pass: shared control styles, segmented toggles, quieter neck, cards, empty states

**Context.** After M6 and M7 the layout is settled, but the styling has drifted. `base.css`
styles only `html`, `body`, links and focus. 16 components each style their own buttons, with
6 paddings and 9 font sizes between them. The active page tab uses the same filled pill as a
chosen option. Radio groups are loose buttons. Labels and values share one size and weight.
On the neck, notes outside the tab position are filled, labelled dots across the whole board.
The tool rows float between panels, the Chords grid leaves a gap on the right, and the empty
Chords and Sheet pages show a grey line. Three variants were prototyped on the running app
(branch `prototype/style-pass`: A today, B a style pass, C B made bolder), and the user chose
**B, with C's neck** (#104–#107, M8).

**Decision.**
- **One control style in `base.css`.** `button`, `select` and text/number `input` share one
  geometry: `2rem` minimum height, `0.75rem` inline padding, `0.5rem` radius, `0.875rem`
  text, a 1px `--border` that turns `--border-strong` on hover, and a `--surface-raised`
  fill. `.primary` marks the accent action. `--radius` and `--control-h` are layout custom
  properties in `base.css`, not theme tokens: themes set colours only (ADR-40). Components
  keep only what differs.
- **Page tabs read as navigation.** They sit in a recessed strip (`--surface-sunken`); the
  current page is raised and bold, and the others are muted. Options keep the accent fill,
  so a tab and a chosen option no longer look alike.
- **Radio groups drawn as buttons are segmented controls**: one joined control with shared
  borders, the checked segment in `--accent`, and native radios underneath for focus and keys.
- **Labels are small and muted.** Legends and field labels are `0.75rem`, 600, upper-case
  and `--text-muted`, so the values carry the weight.
- **The neck is roomier and the position stands out.** The string gap grows from 28 to 36
  units and the largest dot radius from 10.5 to 13. A `dim` dot is a hollow ring in
  `--fretboard-dim` without a label, and its accessible text is unchanged. Fret numbers are
  11px semibold.
- **Panels are used the same way.** The tool row is the neck panel's footer strip, the tab
  section is a card, and the app fills the window with the version in a footer. The voicing
  grid uses auto-fill columns that stretch the cards across the width.
- **Empty states** are one pattern: a centred dashed card with a title, a sentence and a
  primary action. Chords without a chord gets **☰ Choose chord**. An empty Sheet gets
  **Go to Scales**, and its export row and preview are hidden until it has an item.
- No change to what any control does, no new settings, no new colour tokens.
- Rejected: underlined page tabs and 1.875rem titles (variant C, heavier than the app needs);
  faded but labelled out-of-position dots (variant B's neck, still busy); restyling through
  one override stylesheet as the prototype did (the copies would stay in the components).

**Consequences.**
- Supersedes ADR-55's "a 1px `--border` line above" the tab section and its neck panel
  padding. The order of the Scales page is unchanged.
- The neck is taller. Geometry, fretboard and export tests that pin sizes change with it.
  M8.2 records whether the export sheet's necks follow, and any change to `MIN_NECK_SCALE`.
- Out-of-position note names are no longer printed on the neck; the position's notes, the
  tab and the accessible text still give them.

## ADR-57: Shared control styles in base.css under `:where()`; text fields keep the strong border

**Context.** ADR-56 moves the button, select and field styling of 16 components into one
place. Svelte's scoped rules (a class per component) beat plain element selectors, so a shared
rule shows only where the component's copy is gone, and a component that needs another shape
must be able to override it without fighting specificity. ADR-56 also gives every control a
1px `--border`, but `--border` has no contrast requirement ([theme tokens](docs/theme-tokens.md)):
`--border-strong` is the token held to 3:1 for "outlines that identify a control, such as an
input's border". A button or a select shows its text and arrow; an empty text field shows
nothing but its outline.

**Decision.**
- `app/src/styles/base.css` holds the shared rules: `button`, `select` and text, number and
  search `input`s, `.primary`, `.danger`, `fieldset.segmented` and the label type scale
  (`legend`, `.field > label`, `.field > .label`). The element rules sit in `:where()`, so
  their specificity is 0 and any component rule wins. `--radius` and `--control-h` are set on
  `:root` there.
- Components keep only what differs: accent and pressed states, chips (smaller), harmonize
  cells, lookup results, voicing cards, semitone cells, square icon buttons, the joined root
  combobox, the scale list box. A radio group drawn as buttons gets `class="segmented"`;
  plain radio groups (Light or dark, Chord names, Harmonize as, …) stay plain.
- Buttons and selects get ADR-56's `--border` outline, `--border-strong` on hover. Text and
  number fields keep `--border-strong` at rest, so an empty field still meets 3:1.
- A segment centres its text with `line-height`, not `inline-flex`, which would drop the space
  in "♯ Sharps".
- A test with the components' styles loaded (`controls.styled.test.ts`) checks that every text
  button, select and field on each page, drawer, popover and dialog has the shared size, so a
  copy put back into a component fails it.

**Consequences.**
- A new control needs no CSS for the default look. A new kind of button with its own shape
  adds its selector to that test's exceptions.
- Fields read slightly heavier than buttons and selects: that is the contrast rule, not drift.

## ADR-58: The roomier neck everywhere, the same minimum width, dimmed rings held to 1.5:1

**Context.** M8.2 (#105) builds ADR-56's neck: strings 36 units apart instead of 28, dots up
to a radius of 13 instead of 10.5, `dim` dots as hollow rings in `--fretboard-dim` without a
label, fret numbers 11px semibold. ADR-56 left two questions to M8.2: whether the export
sheet's necks take the new size, and whether `MIN_NECK_SCALE` / `MIN_NECK_WIDTH` (ADR-55)
change. Building it raised a third: `--fretboard-dim` was "deliberately low contrast" to the
wood (1.1:1 in Atom One, Catppuccin and Nord light), enough for a filled dot with a dark
label on it, but a 2-unit ring in that colour all but disappears.

**Decision.**
- **The export sheet's necks follow.** The sheet draws the same `Fretboard` (ADR-3, ADR-43),
  so the sheet, its SVG, PNG and HTML exports and its print look like the Scales page. A neck
  is about a quarter taller (a 6-string neck 246 units high instead of 198, at the same 1362
  width); it still fits a printed page's width, and an item is still never split across
  pages. No second, smaller size for the sheet.
- **`MIN_NECK_SCALE` stays 0.7, `MIN_NECK_WIDTH` stays 954 px.** The drawing's width is
  unchanged, and what limits a 24-fret neck's dots is its last fret space, not
  `MAX_DOT_RADIUS`: at 0.7 they are still about 15 px across and their labels about 7 px
  high, the least that stays readable. The bigger dots show on necks with fewer frets; the
  strings are now 25 px apart at the minimum. Going below 0.7 would shrink the 24-fret labels
  again.
- **`--fretboard-dim` on `--fretboard-wood` is held to 1.5:1** (`DIM_MINIMUM`, `DIM_PAIRS` in
  `lib/themes/contrast.ts`), checked for the built-in themes and reported for user themes
  like the other contrast rules. It is below WCAG's 3:1 on purpose: the rings step back but
  stay visible. The built-in values that missed it were moved in OKLCH lightness only, to the
  first value that meets it (Atom One, Catppuccin, Dracula and Nord light, Nord dark, Default
  light, Print). In the light schemes the ring is now darker than the wood, as Default and
  High contrast already were, so it doesn't read as an inlay. Catppuccin Latte's
  `--fretboard-dim-text` was darkened to keep its 4.5:1 on the new value.
- `--fretboard-dim-text` stays in the token contract, and its rule stays, though dimmed notes
  no longer carry a label: dropping a token would make every user theme file report it.
- Rejected: a smaller neck for the sheet only (a second geometry to keep in step, and the
  sheet would no longer look like the screen); stroking the ring in another token, such as
  `--fretboard-dot` at reduced opacity (ADR-56 names `--fretboard-dim`, and themes set
  colours, not opacities).

**Consequences.**
- A sheet exported again after this change looks different: taller necks, and rings instead
  of labelled dimmed dots (the scale behind a chord, §5.10).
- A user theme whose `--fretboard-dim` is within 1.5:1 of its wood now gets a contrast
  problem when it loads; it still loads and is used as written.
- ADR-55's figures for the minimum width (strings 20 px apart, 10-unit fret numbers) are
  replaced by the ones above; its decision is unchanged.

## ADR-59: Voicing cards: the diagram fills its card, a shape footer, an unmistakable chosen card

**Context.** M9.3 (#117). On the Chords page each voicing card was about 190 px wide at
1400 px, its diagram drawn at a fixed 1.5 (ADR-54) and centred, so dots and their labels stayed
small and the card's slack showed. The chosen shape had only an accent border and a 1px ring,
about as strong as hover. ADR-49 dropped the shape text under each diagram, reasoning that the
diagram and its fret number say where the shape is. With 50 shapes in the grid that does not
hold up: scanning for one shape means reading 50 drawings, and shapes in the same position
carry the same fret number (or none at the nut), so the number alone doesn't tell them apart.
Only a stray "bass 3 · no 5" caption gave any text.

**Decision.**
- **The diagram is drawn to its card's width.** The SVG keeps its proportions and fills the
  card (`width: 100%`), so the card, not a fixed scale, sets its size. Columns are
  `minmax(12rem, 1fr)` with 0.25rem card padding: six cards of about 213 px at 1400 px, the
  diagram about 203 px (about 1.65 times a four-fret drawing). `DIAGRAM_SCALE` (now 1.75) is
  only the drawing's natural size, used when CSS doesn't apply. A wide shape (five or six
  frets) is drawn at the same width, so it shrinks to fit, as before; a phone-wide window
  still shows two cards in a row. A change to the drawing's own size (M9.2) follows the card.
- **One footer line under each diagram:** the shape as players write it (`x32010`, from
  `shapeText`), semibold with tabular figures, then, muted, the bass when it is an inversion
  and the left-out tones (`bass 3 · no 5`). It replaces the old caption.
- **The footer is visual** (`aria-hidden`). The button's and the diagram's accessible names
  stay as they were (`1. x32010, bass 3`, `C: x32010`), so screen readers hear the shape once.
- **The chosen card is unmistakable:** a background of `--accent` mixed 16% into
  `--surface-raised` (`color-mix()`), an accent border plus a 1px accent ring (2px in all),
  and a tick (✓ in `--accent-text` on an `--accent` disc) at the start of its footer. On the
  tint the footer's note takes `--text`. Hover stays the shared `--border-strong` border and
  the 1px lift. 16% is the most that keeps `--text` on the tint at 4.5:1 in every built-in
  theme (Atom One dark is the tightest, 4.6:1; at 20% it drops to 4.3:1).
- No new theme tokens, settings or core calls.
- Rejected: a larger fixed scale with wider columns (the auto-fill slack stays, and the
  column count drops); a corner badge for the tick (it covers the diagram's top string at one
  end or the other, left- or right-handed).

**Consequences.**
- Supersedes ADR-49's "No shape text under the diagrams in the list", and ADR-54's fixed 1.5
  scale for the grid. The sheet is unchanged: it draws diagrams at their natural size and
  titles them as before.
- A user theme whose `--text` is close to its `--accent` may get a weak chosen card; the
  contrast rules don't check the mix, since it is not a token.
- Cards are about 40 px taller (the bigger diagram and the footer): about two and a half rows
  fit a 900 px window.

## ADR-60: Clearer chord diagrams: a narrow barre in the dot colour, `3fr` in text colour, drawn × and ○ beside the nut

**Context.** M9.2 (#116). A visual review of the Chords page found three things hard to read
in the chord diagrams (ADR-37, ADR-49). The barre was a bar as wide as a dot in
`--fretboard-dot`, painted under the dots: in the dark schemes, where that colour is light,
it read as a pale smear over the root squares and merged with the tone dots. The fret number
of a shape up the neck (`3`, `8`) was 11px in `--text-muted`, though it is the first thing a
player looks for. × and ○ were 12px text glyphs in `--text-muted`, centred about 12 units left
of the nut, and × was faint. Theme tokens are a fixed contract (ADR-11, ADR-19): no new ones.

**Decision.**
- **The barre is a narrow bar in `--fretboard-dot`.** 3.5 units wide (under a quarter of a
  dot, and thinner than the 5-unit nut or capo), upright in its fret's column from the middle
  of its highest string to the middle of its lowest, with rounded ends, drawn under the dots,
  so its ends hide under its outer dots and it shows as a line joining them. It is the old
  barre's colour; what made that a smear was its width (a dot's), not its colour, and the
  dots and the root square stay on top. `--fretboard-dot` is held to 3:1 on the wood like
  every board colour, so the bar shows between its dots in every theme.
- **Next to the nut or the capo it still reads as a barre.** In the dark schemes the dot
  colour differs from the nut's and the capo's. In Print, High contrast light and the other
  light schemes both are dark, so there the barre is told apart by shape: thinner than the
  edge, ending inside its outer dots where the edge runs past the outer strings, and carrying
  its dots.
- Rejected: the barre in `--fretboard-nut` (a first version of this change). A barre on the
  first fret, or the first fret above a capo, then sat a few units from an edge bar of the
  same colour and width and read as a doubled nut. No other existing token differs from the
  dots in every theme without being weak on the wood (`--fretboard-dim`) or doubling a fret
  wire (`--fretboard-fret`).
- **The fret number says `3fr`,** under its column as ADR-49 has it, in `--text` at 12px
  semibold. `fr` marks it as a fret, not a finger or a count, as chord books write it; the
  number stays under its column so it still names that column. `diagramWindow().label` stays
  a number; `fretLabel` writes it.
- **× and ○ are drawn, not typed:** a 7-unit × of two strokes and a ○ of radius 3.5, stroked
  1.6 in `--text`, centred 10 units beyond the starting edge's wire (`MARKER_OFFSET`), about
  2 units clear of the nut or capo, on their string; mirrored left-handed. Drawn shapes have
  the same weight in every font, and in the SVG/PNG/HTML exports. They stand on the page, not
  the wood, so they take the text colour, held to 4.5:1 on the surfaces.
- Geometry stays in `diagram.ts` (`barreRect`, `markerX`, `fretLabel`, `BARRE_WIDTH`,
  `MARKER_OFFSET`, `MARKER_RADIUS`); the diagram's size is unchanged.

*Supersedes in part ADR-49:* the fret number under the first column is written `3fr`, not
`3`; where it sits is unchanged.

**Consequences.**
- The sheet and its SVG, HTML and PNG exports draw the same component, so they change with
  it; stored sheet items don't (ADR-43). A sheet exported again looks different.
- `3fr` is wider than `3`: a two-digit fret (`12fr`) is wider than its column and reaches
  into the next one's space under the board, where nothing else is drawn.

## ADR-61: Fretboard looks: the neck's style is the user's choice, part by part

**Context.** Every theme has a degree palette (ADR-19) that the fretboard can draw with, but
nothing in the app turned it on, and the position to play is only told apart by the grey rings
around it (ADR-56). Five redesigns were mocked up with the app's own theme tokens, with a mixer
that combines their parts. The user wants all of them: the parts become settings (#121–#126,
M10).

**Decision.**
- **A look is a few independent choices**, not a named design: note colours (by degree or
  plain), note shape (dots or tiles), notes outside the position (coloured rings, points,
  labelled tints or grey rings), board (polished, clean or classic) and how the position is
  marked (shape, ribbons, bracket, spotlight, finger lanes or none). They are a `[neck]` table
  in `settings.toml`, set in a Fretboard section of ⚙ Settings with a live preview. Each item
  adds the keys it implements; adding keys is not a format change (ADR-17).
- **The defaults are the new look**: degree colours, dots, coloured rings, the polished board,
  the shape. Today's neck stays reachable as *plain*, *dots*, *grey*, *classic* and *none*
  together: **the classic look**.
- **Looks are styles, themes are colours** (ADR-40). A look adds no theme token, so no user
  theme is reported incomplete; marks are drawn from `--fretboard-focus`, `--accent` and the
  surface tokens. A translucent tint of a token is allowed behind notes, as the capo's shade
  already is. Filled notes keep an edge in `--fretboard-wood`, and what contrast a tint leaves
  is measured for every built-in scheme in a test.
- **Colour is never the only cue** (ADR-11): the root stays square in every style, labels stay,
  finger lanes carry numbers, and the spoken names don't depend on the look.
- **Sheet items snapshot the look** (ADR-43). An item stored without one is drawn in the classic
  look, so a sheet made before this doesn't change.
- **The legend and the tab share the note colours**, so a note is recognised in all three.
- **Fingers come from the core** (ADR-2): which finger plays a note of a position is music
  knowledge, so the theory crate assigns it and the UI only draws it.
- The `Fretboard` component stays presentational (ADR-18): it gets the look and the marked
  region as data.
- Rejected: five fixed designs to choose from (fewer controls, but the user wants to combine
  them); a palette spread over the scale's own notes (a ♭3 would change colour from scale to
  scale); a new theme token for the position (every user theme would be reported incomplete).

**Consequences.**
- The neck looks different after the update for everyone who hasn't chosen a look; the classic
  look is five clicks away.
- Amends ADR-56 and ADR-58: grey rings are one of four styles for notes outside the position,
  and the only one drawn in `--fretboard-dim`.
- The export has to carry whatever the looks draw; gradients need support it doesn't have
  (ADR-44), which M10.2 settles.
- Chord diagrams keep their look.

## ADR-62: Fingers for scale positions: one hand of five frets, decided per string, none rather than a guess

**Context.** Finger lanes (M10.6) show which finger plays each note of the position (ADR-61:
fingers come from the core). Fingering is a matter of taste beyond the common shapes, the app
supports any tuning, capo and scale, and the generated positions include some no hand can hold
(ADR-22: playability isn't judged).

**Decision.** In `crates/theory/src/position_fingers.rs`, one function per position system;
positions are generated as before. The rules are in SPEC §5.2; what they rest on:

- **0 is the open string**, which is the capo fret with a capo; 1–4 otherwise. A note with no
  sensible finger has none. Fingers rise with the frets of a string, so none is used twice on it.
- **The hand reaches five frets** (four fingers and one stretch), everywhere on the neck and on
  every instrument: tone–tone in 3NPS needs it even at the first fret, and a limit that varies
  by fret or scale length would make the same shape change fingers along the neck.
- **A fret window is a place**, so the hand lies at its first frettable fret: one finger per
  fret, whatever the string's notes are. A fifth fret is reached per string, by moving up one
  fret or by a stretch between 1 and 4; further frets have no finger. Not centred on the window
  or fitted to the whole position: a window's fingers would then change with the scale.
- **A 3NPS pattern moves along the neck**, so every string is decided alone: 1 on the first
  note, 4 on the last, the middle by its distances (nearer to the first or half-way: 2; nearer
  to the last: 3). Three adjacent frets are the exception, one finger per fret: 1-2-3.
- **A 3NPS string with an open note** is fingered in open position (one finger per fret from the
  nut or capo) when its two fretted notes lie there, else from finger 1. Giving the first of
  them always finger 1 would move the hand off the usual open position.
- **A 3NPS string wider than the reach has no fingers** on its fretted notes. It needs a shift,
  a slide or a tap, and which notes belong together is the player's choice; fingering two of the
  three would pick one.
- **The functions take the position's cells** (string and fret) plus the capo, and the start fret
  for a window, not the scale: fingers depend on nothing else, and the notes shown are the notes
  fingered. WASM: `fretWindowFingers(positions, capo, start)` and
  `threeNotesPerStringFingers(positions, capo)` take the `NotePosition`s back and return
  `NoteFinger { string, fret, finger }` in the same order, `finger` null for none.
- Rejected: a finger field on `NotePosition` (it describes a place on the neck; a finger belongs
  to a position, and the same place has different fingers in two positions).

**Consequences.**
- Pentatonic patterns show few fingers: in A minor pentatonic's first pattern only one string
  has them.
- In a window wider than four frets, and in 3NPS, the same fret can have different fingers on two
  strings, so finger lanes are per string and fret, not per fret.
- Other schools (1-3-4 for tone–tone, 1-2-4 for adjacent frets) aren't offered.

## ADR-63: Boards: shading that only moves away from what is drawn on it, wood around every note, gradients in exports by local reference

**Context.** M10.2 adds the polished and clean boards of ADR-61. The mock-up's polished board
shades the wood with white at the top and black at the bottom; with the built-in themes that
takes degree colours, wires and strings below 3:1 (light schemes fail on the darkened half, dark
ones on the lightened half; some start at 3.05:1). Its columns and blocks in the inlay colour,
which is close to the wood by design but not bound to a contrast, do the same. And a gradient is
a `url(#id)`, which the exports of ADR-44 were specified not to contain.

**Decision.**
- **The shading only moves the wood away from the colours drawn on it:** light from above is
  white fading out downwards in a light scheme, and black growing downwards in a dark one. So
  every contrast on the wood stays or grows, and the board is still lighter at the top than at
  the bottom. Which it is comes from two custom properties set on `[data-scheme]`, not theme
  tokens, so the sheet's own scheme holds inside the app's. Where the wood is already white
  (*Print*) or nearly black there is nothing to move to, and the board is flat.
- **Wood around every note.** On a polished or clean board rings, grey rings and tints get the
  edge that filled notes have, so a note's colour meets `--fretboard-wood`, whatever inlay or
  shade is behind it.
- **Wires stay on the wood:** columns end two units before them, blocks stay well inside. Strings
  cross both, so the inlay opacities are limited by the strings' 3:1 (85% for the polished 12th
  and 24th fret, where the mock-up had 100%).
- **Exports keep local references.** A drawing's `url(#id)`, in an attribute or a style, stays if
  the id is in the same drawing; it is renamed to `ref-<n>`, unique in the file, so several
  necks never share a gradient. Any other `url()` is dropped, as is an id nothing refers to.
  `stop-color` and `stop-opacity` are exported as literal values like every other property. This
  is for any drawing, so later looks can use gradients, patterns or clip paths. On screen,
  `Fretboard` makes its ids unique with `$props.id()`.
- A stored look without `board` (a sheet item from M10.1) reads as `classic`.
- Rejected: the mock-up's shading at a strength that passes everywhere (about 1%, invisible);
  shading by stacked flat strips to avoid the gradient (banding, many elements, and ribbons need
  gradients anyway); a token for the shading (ADR-61: a look adds none).

**Consequences.**
- Amends ADR-44: an export may contain `url(#ref-<n>)`, and nothing else with `url(`.
- The light half of the mock-up's shading is stronger in light schemes and the dark half gone,
  the other way round in dark ones.
- A user theme whose light scheme has a dark wood, or the reverse, loses contrast for wires and
  strings on the polished board; its notes keep theirs.

## ADR-64: Coloured scale legend and tab, also on the sheet

**Context.** The neck colours its notes by degree (ADR-61), which says the legend and the tab
share those colours. Open were how the spelled scale and the tab draw them, whether the sheet,
which didn't spell its scales, gets the key too, and what a tab item of the sheet stores.

**Decision.**
- **Chips.** With `note_colors = "degree"` the spelled scale is a row of chips, each note's name
  in `--fretboard-dot-text` on its `--degree-<n>` colour with the interval beside it in muted
  text. The root's chip is square, the others are round, or rounded rectangles when the neck
  draws tiles. With *plain* the line of ADR-55 stays. Both are one component, `ScaleLegend`, the
  same list to a screen reader.
- **Tab marks.** Each fret number sits on a mark in its note's degree colour, root square, others
  round, whatever the note shape: a tab has no fret spaces to fill. `TabView` takes the note
  colours and each note's degree as data (ADR-18); the degree is the core's, as for the dots. The
  list for screen readers doesn't change.
- **The sheet's scale and tab items show the chips** under their title when they are coloured by
  degree. A tab has no note names and a neck may have no labels, so on paper the colours would
  have no key. Plain items and chords get none.
- **A tab item stores the whole look**, the same `[item.neck]` table as scales and chords, though
  only the note colours and the note shape (the chips') are read from it. Later keys then need no
  case of their own, and a tab already on the sheet has them when they start to matter for
  tabs. A tab stored without one stays plain and without chips, as ADR-61 says for necks.
- The chips are sized by their padding, not centred in a minimum width: an SVG export puts an
  element's text at its inner left edge (ADR-44), so exports match the screen unchanged.
- Rejected: a table of its own for the tab's colours (two snapshots of one setting); the legend
  for scale items only (exported alone, a tab would have colours without names).

**Consequences.**
- Amends ADR-43 (a tab item has `neck`) and ADR-55 (the inline notes are the plain form).
- Adding a scale and its tab to one sheet prints the key twice; each item stays complete on its
  own.
- A tab added while looks were new but before this has no look and stays plain.

## ADR-65: Marking the position: a region from the view model, room only when marked, a tint that notes don't touch

**Context.** M10.5 marks the position to play (ADR-61). Open were what the marked region is for a
fret window and for strings whose runs don't meet, where the room for the bracket comes from, how
strong a tint and a veil may be (the mock-up's 15% tint left note colours at 2.43:1, its 62% veil
grey rings at 1.14:1), and how keyboard focus, in the mark's colour, stays visible on it.

**Decision.**
- **The region is data:** per string the first and last fret and the position's notes between
  them, and the label. `markedPosition` makes it from the core's position. A pattern's strings go
  from their first to their last note. A window's are the window on every string, between the capo
  and the last fret, with or without a note there: the place of the hand, not the notes in it. The
  label says what is marked, so a window cut by the neck says the frets that are left.
- **Split outlines.** Strings are outlined together where they are neighbours and share a fret.
  Others get outlines of their own, under one bracket.
- **The room for the bracket is made only when a position is marked**, so every other neck, and
  the classic look, keep their size and drawing. `Fretboard` treats a look without anything to
  mark as `none`. The label sits on the bracket's line, above the line where that would be hidden
  behind it, and inside the drawing; its width is estimated, because an export can't measure.
- **The tint is 10%** of `--fretboard-focus`, under wires, strings and notes. No visible tint
  keeps 3:1 for everything in every scheme (some start at 3.05:1), so **every note has its
  wood-coloured edge** once something is marked, also rings, also on the classic board, and no
  note colour meets the tint. Strings keep 3:1 on it; wires and the outline 2.5:1.
- **The veil is 55%** of the surface behind the neck, under the mark and the position's notes. A
  coloured note under it keeps 1.5:1. Grey rings have just that without a veil, so they are drawn
  over it. The surface is `--neck-surface`, set by a container as the sheet does (not a theme
  token, like the board's shading in ADR-63), else `--surface-raised`.
- **Ribbons cover wires and strings** with wood and the blended colours at 50%; the nut and the
  capo stay on top. A string with one note has no ribbon.
- **Focus on a marked neck** is a thicker ring on a casing of wood, so it is set apart from an
  outline that runs along the same cell.
- **Fret numbers** in the range are bold and complete: frets without an inlay get one too.
- The mark is decoration, hidden from assistive technology: the names of the cells, the tab's
  heading and the notes already say it.
- `position` takes further values (finger lanes, #126): a value in `POSITION_MARKS` and its
  drawing between the board and the notes; the region, room, bracket and edges are shared.
- A stored look without `position` (a sheet item from before) reads as `none`.
- Rejected: a window's region from its notes (a ragged shape that changes with the scale, though
  the hand doesn't); one outline that pinches to a line between strings that share no fret;
  drawing the bracket over the board (it hides the first string); a dashed or differently coloured
  focus ring (the token is the focus colour everywhere).

**Consequences.**
- Amends ADR-61 and ADR-63: every note has an edge on any marked board.
- The neck gets a little taller when a position is marked, so turning the highlight off moves what
  is below it.
- In the settings' preview the mark ends at the preview's last fret, while its label gives the
  whole range. The dialog is wider (40rem), so the five marks fit in one row.
- A user theme's contrast on the tint and under the veil isn't checked.

## ADR-66: An SVG or PNG export grows to hold a tab wider than the sheet

**Context.** On screen a tab wider than the sheet scrolls in its box. The SVG export (ADR-44)
places everything where the browser laid it out, so the box and the paper had the width on
screen and the tab its full width: it ran out of both, and off to the left when it was scrolled
before exporting. PNG is drawn from the SVG (ADR-45). The HTML export scrolls and print scales
drawings to the page, so neither is affected.

**Decision.**
- **The box grows** to the drawing plus its own padding and border, and so does every box around
  it, up to the sheet's paper. The drawing keeps its size, and everything else its place.
- **Positions are those of an unscrolled sheet:** the offsets of scrolled boxes are added back.
- A drawing within one pixel of fitting changes nothing, so a sheet that fits is exported as
  before.
- Rejected: scaling the tab down to its box, as print does (how large it is in the file would
  depend on the window's width, and a long tab in a narrow window would be unreadable); laying
  the sheet out again at a fixed width for exports (an export looks like the screen, ADR-44).

**Consequences.**
- Amends ADR-44: the file can be wider than the sheet on screen. Necks keep the width they have
  on screen, so they end before a wide tab does.

## ADR-67: Finger lanes: a tint with gaps for wires and strings, a badge in the note's corner, nothing where the core names no finger

**Context.** M10.6 shows the core's fingers (ADR-62) on the neck. The mock-up tints fret spaces with
12, 24, 36 and 48% of `--fretboard-focus`. On such a tint strings fall below 3:1 from 15.5% on and
wires below 2.5:1 from 10.5% (the weakest built-in schemes), and four steps under 10% can't be told
apart. Also open were what cells without a finger get, where the badge fits on a 27-fret neck, and
what the spoken name says.

**Decision.**
- **The tint leaves out the wires and the string.** Each tinted fret space is two halves, above and
  below its string, that end beside the wires with board between. Nothing drawn in a theme colour
  touches a tint: strings and wires are on the board, notes have their edge of wood (ADR-65), and a
  selected note's ring gets wood under it. So every contrast is what it was, in user themes too, and
  the mock-up's four strengths stay. They are at least 1.1:1 apart in every built-in scheme.
- **Per note, as the core says:** tint and badge belong to a string and fret, never to a fret column.
  A note without a finger has neither. Nor has a fret of a window without a note: the core names no
  finger for it, and a tint there would. Finger 0 has its badge but no tint, as nothing is pressed.
- **The mark carries the fingers as data** (`MarkedPosition.fingers`, from the core through
  `markedPosition`). `Fretboard` shows those of the drawn notes of the position.
- **The badge** is `--fretboard-wood` on `--fretboard-nut`, the same size on every neck, at the note's
  upper corner away from the nut (mirrored when left-handed). It stays in its fret space, clear of
  the wire and the capo's bar and above the label; where the space is narrow it moves over its own
  note. It is drawn last, so the rings of selected and focused notes don't cross the number.
- **The spoken name** ends in "finger 2", only with this mark. A finger 0 at the nut adds nothing, as
  the name starts with "open"; on the capo's fret it adds "open".
- **In Settings** it is *Fingers*, before *None*. The dialog is 42rem wide, and in a narrow window
  segments that may not fit in one row are separate buttons.
- Rejected: tints capped at 10% (four steps nobody can tell apart); wood painted behind the strings
  (it would hide inlays and the polished board's shading); tinting a window's columns whole, as the
  mock-up does (wrong in windows over four frets, and for notes the core moves a finger for); a 0%
  to 6% tint for open strings (it lies off the board).

**Consequences.**
- Amends ADR-61 and ADR-65: with this mark the spoken names depend on the look.
- Tiles fill their fret spaces, so with them the number is all that shows of a finger.
- The fret spaces of a position are no closed area; the bracket and the bold fret numbers say its
  extent.

## ADR-68: Chords page looks: one look for both pages, a neck, the chosen shape beside the grid

**Context.** M10 gave the Scales page looks (ADR-61). The Chords page still draws every note but
the root in one colour, names no open string, and shows no neck: ADR-54 took it away so the
shapes had the full width. Three layouts were mocked up with the app's theme tokens and the
core's own shapes: the neck first (A), A with the chosen shape in a panel beside the grid (B),
and A with the shapes grouped by position (C). The user asked for a neck and chose **B**
(#138–#143, M11).

**Decision.**
- **One look for both pages.** Diagrams and the Chords neck follow the `[neck]` settings; no
  settings of their own. *Plain*, *Dots*, *Grey*, *Classic* and *None* give the diagrams of
  before.
- **Colours count from the chord's root,** as the sheet's chord items already do: a 3rd has one
  colour in every chord. In C major a G is the 5 on Scales and the root of G7 here.
- **The page is a card, then the shapes.** The card holds the heading with the notes as chips, the
  Labels and Accidentals toggles, the neck, and the constraints docked under it, like the Scales
  panel.
- **The neck is back on this page,** with the chord's notes only. A chosen shape stands out and is
  marked in the look's `position`; the region is its fretted frets over its strings, open strings
  outside it. Ribbons need two notes a string, so a shape gets their bracket only. The neck
  collapses, and the choice is kept.
- **The chosen shape has a panel beside the grid** that stays in view, with Strum shape and Add
  shape to sheet. The card's Strum always plays the chord.
- **Open strings are notes:** a ring in the note's colour with its label, where `plain` keeps ○.
- **Degrees and fingers come from the core** (ADR-2), per note of a voicing. A shape without a
  sensible fingering has no numbers, as in ADR-62.
- **Sheet items:** shapes snapshot the look; stored ones without it are drawn as before.
- The rules of ADR-61 hold: no new theme tokens, colour never the only cue, contrast measured for
  every built-in scheme at the size it is drawn.
- Rejected: layout A (the chosen shape scrolls out of sight); layout C (of the best 50 shapes of
  G7, 35 have open strings and 14 of the rest lie on frets 1–4, so groups say little and the
  best-first order is lost); a separate look for chords (two sets of the same choices); colours
  from the scale's root (a chord picked without a scale has none).

**Consequences.**
- Supersedes ADR-54's "no chord on any neck" for the Chords page, and amends ADR-37: Strum no
  longer plays the chosen shape, Strum shape does. The Scales neck still shows the scale only.
- Amends ADR-59 (the grid is narrower beside the panel) and ADR-60 (open strings by degree).
- The page is taller: with the neck open about one row of shapes fits a laptop window, which is
  why it collapses and the panel stays in view.

## ADR-69: Fingers for chord voicings: hand order, one finger per fret from the lowest fretted fret, a barre is 1

**Context.** Chord diagrams are to show finger numbers and degree colours (ADR-68), from the
core (ADR-2). The generator finds barres (ADR-35) but names no fingers, and shapes are generated
for any tuning and capo (ADR-8), so a table of known shapes can't cover them. Players finger the
common open shapes one way: C `x32010` 3-2-1, D `xx0232` 1-3-2, Am `x02210` 2-3-1, E `022100`
2-3-1; G `320003` is taught both as 2-1-3 and as 3-2-4.

**Decision.**
- **Each `VoicedNote` carries `degree`** (semitones above the chord's root, 0–11, as a fretboard
  dot has) **and `finger`**: 0 for an open string (the capo fret with a capo), 1–4 otherwise,
  `None` for none. The rule is `theory::voicings::fingers`, run on the shapes the search
  returns, so ranking, search and the shapes themselves don't change.
- **A barre is finger 1** on every note it plays; without one no finger plays two notes.
- **Hand order:** the fretted notes are taken by fret, low to high, and on one fret from the
  lowest string to the highest. Fingers rise strictly in that order (above the barre's 1), so
  they never go down as frets go up.
- **One finger per fret from the lowest fretted fret:** a note takes its fret's finger unless an
  earlier note has taken it, then the next free one up; past 4, fingers are taken back from the
  top (the highest note 4, each note before it one less), a stretch as in ADR-62.
- **The hand reaches five frets** (ADR-62). A shape wider than that (the generator allows a span
  of 6) has no finger on any fretted note: nothing is guessed.
- **G is 2-1-3.** It is what the rule gives with the hand at the lowest fretted fret, and the
  same anchoring gives D 1-3-2; anchoring at the nut instead gives G 3-2-4 but D 2-4-3, which no
  one plays.
- WASM: `VoicedString` gets `degree: number` and `finger: number | null`.
- Rejected: a table of shapes (doesn't reach other tunings, capos or chords); fingering the
  notes that fit when a shape is too wide (picks for the player); partial barres where a finger
  lies across two strings on one fret (the generator only names a barre when the shape has more
  notes than fingers, ADR-35).

**Consequences.**
- Some shapes get a fingering that differs from the usual one where players choose a partial
  barre or keep a finger free for the next chord: Dm7 `xx0211` is 3-1-2 rather than 2-1-1,
  Dsus4 `xx0233` 1-2-3 rather than 1-3-4, Cmaj7 `x32000` 2-1 rather than 3-2.
- Diagrams (M11.3) and finger numbers on shapes (M11.6) read the fields; no frontend fingering.

## ADR-70: Chord diagrams in the look: the board past the outer strings, wood around every note, open strings as rings beside the nut

**Context.** M11.3 (#140) draws the chord diagrams in the neck's look, as ADR-68 decided. A diagram
is small (24 units a fret, 18 a string, dots of radius 7.5) and unlike the neck it had no wood
beyond its outer strings: the dots on them stood half on the page, whose colour no degree colour
is held to. Its open strings were ○ in the text colour, 10 units from the nut, too small for a
label. The neck's look has parts a diagram has no use for, and its classic board has inlay dots
that diagrams never had.

**Decision.**
- **What a diagram reads:** the note colours, dots or tiles, and the board. The notes outside a
  position and how it is marked are the neck's. Plain dots on the classic board is the diagram of
  before looks, drawn exactly as it was (`isPlainDiagram`), whatever the other two parts say; so
  is a diagram without a look.
- **Colours by degree** from the core's `degree` (ADR-69), `--degree-<n>` with the dot text
  colour for every label, the root's too, as on the neck (ADR-61). The root stays square, so
  colour is never the only cue. The barre keeps `--fretboard-dot` (ADR-60).
- **In any other look the wood reaches half a string's space past the outer strings,** and every
  note, open ring and the barre has an edge of flat wood 1.5 units wide, drawn before all notes so
  a neighbour's edge never cuts into one. A note's colour then always meets the wood (ADR-63), on
  a shaded board, an inlay or a string. The fret number moves below the longer board; the height
  is unchanged.
- **Tiles** fill their fret column 2.5 units clear of the wires and 2 of the next string's space;
  a root tile has square corners and an outline inside, as on the neck.
- **Boards:** polished is shaded with the neck's gradient (its own id per diagram), has block
  inlays at the neck's opacities, wires 2.25 wide and strings from 1.8 (lowest) to 1 with the
  lower half wound; clean is flat with inlay columns, wires 1 and strings 0.8 wide; **classic is
  flat and has no inlays**, as diagrams never had. Marked frets are counted from the nut, so a
  capo doesn't move them (ADR-18).
- **Open strings with degree colours are notes:** a ring of radius 6.6, stroked 1.8 in the note's
  colour (a dot's size outside), on a wood edge, with the label inside in `--fretboard-nut`, the
  colour of a tint's label on the neck (ADR-61), square for the root. It takes 2 more units beside
  the starting edge (`OPEN_NOTE_SIDE`), its centre 14 from the edge's wire; × moves into the same
  column. With plain colours ○ stays, where it was.
- Contrast is measured in every built-in scheme (`diagram.contrast.test.ts`): notes 3:1 on wood,
  labels 4.5:1 on their note and an open string's on wood, a root tile's outline 3:1, strings,
  wires, nut and capo 3:1 on the strongest shading and on every inlay, × and `3fr` 4.5:1 on the
  surfaces and on a chosen card's tint. All pass with the built-in themes as they are; no token
  changed or was added.
- **Sheet:** a voicing item stores `[item.neck]` like the others and is drawn in it; one stored
  without it is drawn as before.
- Rejected: inlay dots on the classic board (the classic look would no longer give the old
  diagrams, ADR-68); open rings inside the existing 22 units (they would touch the nut, or be too
  small for a label); the label of an open string in its degree colour (held to 3:1 on wood, not
  4.5:1); edges only on shaded boards (dots on the outer strings would still meet the page).

**Consequences.**
- Amends ADR-60: with degree colours the ○ is a ring with a label, and × moves 4 units out.
- A diagram in a look with degree colours is 2 units wider; in the grid it is drawn to its card's
  width anyway (ADR-59).
- A look costs little: in a dev build in headless Chrome, from choosing a chord until its 50
  shapes are drawn (the core's search included) took medians of 49–83 ms in the looks against
  36–49 ms plain, never over 120 ms.

## ADR-71: Progressions and the circle of fifths: two new pages, the timeline layout

**Context.** After chords and scales, the next thing players ask a fretboard tool for is chords in
a row: what follows what, how to get from one shape to the next, and how keys relate. Two layouts
for a Progressions page were mocked up with the app's theme tokens and an 8-bar turnaround in C:
a timeline of bars with palette, suggestions, shapes and neck under it (A), and a lead-sheet
chart with an inspector beside it (B). A circle of fifths page, a progression picker and a sheet
were drawn with them. The user chose **A**, with its playback row, and the circle as a page of its
own and also as a small chord picker inside Progressions (M12–M14).

**Decision.**
- **Two new pages.** The toolbar's tabs become Scales, Chords, Progressions, Circle, Sheet (n);
  `page` in `settings.toml` gains `"progressions"` and `"circle"`.
- **The Progressions page is layout A,** top to bottom: a heading card (name, length, key and
  mode, transpose, tags, Capo helper, Save, Add to sheet) with the **playback row** docked under
  it; the **bars**; the **chord palette** beside the **suggestions** for the chosen chord; the
  **shapes**, voice-led; and a **neck** with the playing or chosen chord.
- **Playback row:** Play/Stop, Loop (off, all, a range of bars), tempo with − + and Tap, Play as
  (block, strum, arpeggio, pattern), count-in, click. Through the existing synth (ADR-28); no
  samples (SPEC §7). The bars, shapes and neck follow what is playing.
- **Bars:** each chord a card with its Roman numeral, symbol and function (T, S or D); a chord
  outside the key says why ("from C minor", "secondary dominant"). Show: Roman, Symbols or
  Nashville. Cadences and patterns (ii–V, V/x → x, plagal) are brackets under the bars. Chords
  are dragged to move and resized by beats.
- **Function colours come from the degree palette:** tonic is `degree-0` (the 1), subdominant
  `degree-5` (the 4), dominant `degree-7` (the 5), with the letter on it, so colour is never the
  only cue. No new theme tokens (ADR-61).
- **The palette** lists the key's chords (triads or 7ths), chords borrowed from the parallel minor
  or major, secondary dominants, and a symbol field. **Suggestions** for the chosen chord:
  substitutes (tritone, same function, a split into ii–V, backdoor) and common next chords, each
  with its reason.
- **Shapes** are chosen by **voice leading** in the core: Smoothest (fewest frets moved, most
  common tones), Stay in position, Open shapes, As chosen; a fret window; a shape can be locked,
  and the others fit around it. Between two shapes: notes kept and frets moved.
- **The neck** shows the chord now, the next chord as dashed rings, a ring around notes that
  stay, and optionally the chord's scale or the key's scale dimmed under it.
- **Music lives in the core** (ADR-2): the progression model, Roman numeral and Nashville
  parsing and formatting, transposition, analysis (functions, chromatic chords, cadences, keys
  that fit), voice leading, suggestions, key relationships and the capo helper. The built-in
  progressions and the substitution and next-chord rules are TOML under `crates/theory/data/`
  (ADR-5).
- **The user's progressions** are `progressions.toml`, one `[[progression]]` each, read at start,
  rewritten on save, with import and export, as `scales.toml` (ADR-23, ADR-24). A **Choose
  progression** drawer lists them above the built-ins, grouped by style, with tag filters,
  search (name, numerals or chords), New, Random and Import.
- **The Circle page:** majors, relative minors and diminished chords in three rings with key
  signatures outside. The key's seven chords are filled in their degree colour with their numeral,
  the tonic outlined. Clicking a key or chord makes it the tonic; a mode row (Ionian … Locrian)
  turns the circle to the mode's parent key. A side panel holds the spelled scale, the key's
  chords (triads or 7ths), related keys, pivot chords to the dominant key (or another key),
  secondary dominants and borrowed chords. A progression can be drawn on the circle as a numbered
  path. Links go to Scales (the key's scale), Chords (a chord) and Progressions (new in this key).
- **A small circle is a chord picker on the Progressions page,** beside the palette: clicking a
  chord adds it. The same component as the page, without the side panel.
- **Sheet:** a progression item (the chart, the shapes, and optionally the chords' scales and the
  circle path) and a circle item; both snapshot what they were made from, as items do (ADR-43).
- Rejected: layout B (the chart reads like a lead sheet, but the timeline shows length, function
  and playback in one place, and the user preferred it); the circle only inside Progressions
  (it is a reference people open on its own); sampled or MIDI playback (SPEC §7).

**Consequences.**
- Two pages and one user file more; `settings.toml` gains a `[progressions]` table (playback
  row, Show, voice-leading mode, fret window) and the two `page` values.
- The Chords page's Harmonize-to-Chords flow gets a sibling: a chord from the palette, circle or
  Harmonize can start a progression.
- The voicing generator is now called for many chords at once; the voice-leading search has to
  stay fast enough to follow playback edits (target: 16 bars under 50 ms in WASM).

## ADR-72: Spelling by key on the Progressions and Circle pages

**Context.** ADR-6 spells every note by one global sharp/flat setting. On a circle of fifths and
in a progression that reads wrong: E♭ major with sharps on is D♯ F G G♯ A♯ C D, and a chart
in D♭ with sharps shows C♯ chords. Both pages are about keys, so they need the key's own
spelling. SPEC §7 left "theory-correct per-key enharmonic spelling" out; the user agreed to bring
it in for these two pages.

**Decision.**
- **On Progressions and Circle, notes are spelled by key:** the key's degrees take consecutive
  letters from the tonic's letter, with the accidentals of its key signature (E♭ major: E♭ F G
  A♭ B♭ C D; F♯ major has E♯).
- **Chords are spelled from their place in the key:** a diatonic chord from the key's scale; a
  secondary dominant as the major chord a 5th above its target's letter (V7/ii in C is A7, in
  E♭ is C7); a borrowed chord from the parallel mode's spelling (♭VI in C is A♭, not G♯).
  Tritone substitutes take the flat side (D♭7 for G7).
- **Keys can be named either way where both are used:** the key picker offers the 15 major
  key names (C♯ and D♭, F♯ and G♭, C♭ and B) and their relative minors; the circle shows F♯/G♭
  at six o'clock and spells the rest as players do (sharps from G to B, flats from F to D♭).
- **The core spells** (ADR-2): one spelling module takes a key and a pitch class, or a degree
  and a chord, and returns the name. No spelling in TypeScript.
- **Everywhere else ADR-6 holds:** Scales and Chords keep the global setting; a chord sent from
  Progressions to the Chords page keeps its root's spelling, as roots do.
- A spelling that would need more than a double accidental falls back to the global setting.

**Consequences.**
- Supersedes ADR-6 for the Progressions and Circle pages only, and SPEC §7's "theory-correct
  per-key enharmonic spelling" is no longer out of scope there.
- The Sharps/Flats toggle has no effect on these two pages; they say so beside where it would be.
- Sheet items from these pages keep their key and are spelled by it.

## ADR-73: The chosen shape's panel: at the grid's right, first in Tab order, sticky under the measured toolbar, said once

**Context.** M11.5 (#142) builds ADR-68's panel for the chosen shape. ADR-68 put it beside the
grid, in view while the shapes scroll, with Strum shape and Add shape to sheet, and made the
card's Strum play the chord only (amending ADR-37). Left open: which side, how it stays below a
toolbar that wraps, what it shows with no shape and on a narrow window, and how choosing is
said to a screen reader when the card, the neck and the panel all change at once.

**Decision.**
- **At the grid's right, about 20rem wide, first in the page's order.** The panel comes before
  the grid in the DOM, so reading and Tab go heading, neck, constraints, panel, grid, as the
  issue asked; CSS grid puts it in the second column. The grid keeps the page's left edge under
  the card, as before. Rejected: the panel on the left (the shapes, the page's main content,
  would no longer start under the card).
- **The same width without a shape,** saying to choose one, so choosing doesn't move the grid.
  Its actions show only with a shape: an empty panel has no disabled Add shape to sheet.
- **Sticky under the toolbar:** the app measures the sticky toolbar (it wraps on a narrow
  window) with a `ResizeObserver` and sets `--toolbar-height`; the panel sticks 0.75rem below
  it and is at most the rest of the window high, scrolling itself beyond that.
- **Narrow windows (50rem or less):** one column, the panel above the grid, not sticky, and not
  shown at all without a shape. Below 50rem the grid beside the panel would hold one shape a
  row. Choosing keeps the chosen card in view (`scrollIntoView`, nearest), since the panel
  appearing above it pushes it down.
- **What the panel shows:** "Chosen shape", the shape (`x32010`), the same `ChordDiagram` as the
  cards at 2.5× (drawn to the panel's width, at most 45% of the window high so the actions
  stay in view), and a list of its bass ("root", "3 (an inversion)"), left-out tones ("nothing",
  "5") and barre ("none", "fret 3, strings 5–1"). The
  large diagram is named "Chosen shape of C: x32010", apart from the card's. Finger numbers
  (M11.6) will draw on it like on the cards.
- **Said once:** focus stays on the card, whose `aria-pressed` changes; one visually hidden
  status line in the voicing browser says "Chosen: x32010." or "x32010 no longer chosen.". The
  panel is not live, and the chord's heading card, a live region for the chord, sets its neck
  apart with `aria-live="off"`, so the neck's new mark isn't read as well. When the shape goes
  for another reason (a new chord, a constraint) the line empties silently.

**Consequences.**
- The grid is narrower (ADR-59): five cards a row at 1400 px, three at 1100 px.
- Tests can't lay out in jsdom: the layout tests read the computed styles, and apply the narrow
  media rules by hand to check the narrow layout.

## ADR-74: Finger numbers on chord shapes: the neck's lanes on the Chords neck, a smaller badge over the wire on diagrams, no badge for open strings there

**Context.** M11.6 (#143) shows the core's fingers (ADR-69) on chord shapes when the look's
position is *Fingers*, as the Scales page does (ADR-67). The Chords neck is the same `Fretboard`,
so it only needs the fingers in its mark. A diagram is another matter: its strings are 18 units
apart and its dots 7.5 in radius, so between two notes on neighbouring strings there are 3 units,
and between a dot and its wires 4.5. The neck's badge (radius 5.75, 9.5px) fits in neither, and a
badge in the note's corner inside its column covers two-glyph labels (`♭7`, `C♯`). The issue asks
for a badge that covers neither the label nor a neighbouring note, readable at card size and on
the sheet, where diagrams are drawn at their natural size.

**Decision.**
- **The Chords neck draws the neck's finger lanes unchanged.** `shapeMark` carries the core's
  finger of every sounding note, open strings' 0 included, and `Fretboard` shows them with
  *Fingers* only: badges, tints, "finger 2" in the cells' names. A shape of open strings only has
  no mark (ADR-68), so no fingers either.
- **On a diagram the badge is smaller and straddles the wire.** A disc of radius 3.9 in
  `--fretboard-nut` with a 0.7 rim and a 6.5px bold number in `--fretboard-wood`, as on the neck.
  Its top is on the middle between its string and the next one up (where a neighbour's wood edge
  ends); sideways it is away from the nut (mirrored when left-handed), as far as it can go and
  stay 0.75 units clear of the wood edge of a note on the next fret: its centre 10 units from its
  note's, over the wire. So it covers a little of its own note's rim (a tile's corner) but neither
  its label nor any other note, on 4–9 strings, in both hands, with dots and tiles, and stays on
  the drawing in the last column and on the top string. It is drawn last.
- **No badge for an open string on a diagram.** There is no room beside the nut for it, and the ○
  or ring says already that no finger presses it. No tint either: a diagram's column is a fret
  space a badge already names, and a tint would cross the dots' wood.
- **The accessible name adds the fingering** with *Fingers* only, lowest string first, `x` for a
  muted string and 0 for an open one: "C: x32010, fingers x 3 2 0 1 0". The diagram says it, not
  the card's button: its name is its shape and number, kept short for Tab; the chosen shape's
  panel says it in full. A shape the core gives no fingering (ADR-69) gets no badge and nothing in
  its name; nothing is worked out in TypeScript.
- **The sheet and exports** follow from the snapshot of the look (ADR-70): an item added with
  *Fingers* keeps its badges, one added without it or stored without a look has none, whatever the
  current look is.
- Rejected: the neck's badge size on diagrams (it covers neighbours); a badge inside the note's
  column (it covers `♭7`); the finger in place of the note's label, as printed chord charts do
  (the label would go); a row of numbers past the last fret, as charts print under the strings (it
  is not where the finger is, and the issue asks for badges); a larger diagram with *Fingers* (the
  grid's and the sheet's sizes would depend on the look).

**Consequences.**
- On the sheet, where a diagram is about 124 px wide, the number is 6.5 px; on a card 11 px, in
  the panel 16 px.
- Three-glyph labels (`♭13`, `♯11`) may touch a badge; they already fill their dot.
- The card's button doesn't say the fingers; a screen reader hears them from the panel once the
  shape is chosen.

## ADR-75: Spelling by key in the core: a `Key` value, letters counted by interval labels, chromatic notes by one table, chord roots by their place, a flagged fallback per note

**Context.** ADR-72 decided that the Progressions and Circle pages spell by key, and that the
core does it. M12.1 builds that module; the progression model (M12.2), the key relationships for
the circle (M12.7) and everything after them name notes through it, so its interface has to
carry them. ADR-72 left open how a note outside the key is spelled when nothing else says, what
a numeral's accidental is relative to, and how much falls back when a name runs out of
accidentals.

**Decision.**
- **A key is a value:** `Key { tonic: NoteName, mode: Mode }` in `theory::notes`, next to the
  ADR-6 `Spelling`, which it does not replace. `Mode` is the seven diatonic modes plus harmonic
  and melodic minor (ids `major` … `minor` … `harmonic-minor`, `melodic-minor`; each names its
  scale in the catalog). A key is written and read as `E♭ major`, `D Dorian`, `A harmonic
  minor` (case-insensitive; `ionian`, `aeolian`, `natural minor` read too), so files and the WASM
  boundary pass it as text, as they pass note names.
- **Only spellable keys exist:** `Key::new` refuses a key whose seven degrees or signature need
  more than a double sharp or flat (`B𝄪 major`). So a key's own notes never fall back, and
  `scale()` is infallible.
- **Letters are counted, not looked up.** `NoteName::up`/`down` move by an interval label: the
  label's degree counts letters, its semitones fix the accidental (`E♭` up `♯2` is `F♯`). Degrees,
  chord tones (from the catalog's labels, `1 b3 5 b7`), secondary roots and tritone substitutes
  are all that one step, so the letter rules of ADR-72 hold by construction. Signatures and
  keys lists come from the line of fifths (`NoteName::fifths`).
- **The signature** is a count on the line of fifths (-14 … 14), written as up to seven letters
  with their final accidental (eight sharps: F𝄪 C♯ … B♯). Harmonic and melodic minor have the
  natural minor's signature.
- **A note outside the key** is named by its interval above the tonic with the labels ♭2 ♭3 3 ♯4
  ♭6 6 ♭7 7: the parallel minor's lowered degrees, the parallel major's raised ones and the ♯4
  of V/V. A degree of the mode wins over the table (Locrian keeps ♭5, Lydian ♯4). In C major:
  D♭ E♭ F♯ A♭ B♭; in A minor: B♭ C♯ D♯ F♯ G♯.
- **A degree's accidental alters the key's own degree,** as Harmonize numbers the degrees of a
  seven-note scale (ADR-30): in C major `♭6` is A♭, in A minor `6` is F and `♯6` F♯. A
  borrowed chord is a lowered or raised degree, which spells it as the parallel mode does.
- **Chord roots by place:** `ChordPlace::Degree` (diatonic or borrowed), `Secondary { degree,
  target }` (`degree` of the major scale on the target's root: V/ii is `5` of `2`, vii°7/V is `7`
  of `5`), `TritoneSubstitute { target }` (a minor second above the target, so D♭7, never C♯7,
  for G7 in C). `Key::chord(place, intervals, fallback)` spells the root by place and every tone
  from the root's letter. M12.2's numerals map onto these places; the progression model keeps
  the numeral, not the names.
- **Fallback per note, flagged:** a name that would need a third sharp or flat is the global
  preference's (ADR-6), returned as `Spelled { name, fallback: true }`; every tone of a chord
  whose root fell back is flagged too. The preference is passed to each spelling call, not kept
  in the key: it is a setting, the key is music.
- **Enharmonic partner:** the same key under the name twelve fifths away, offered only if that
  name has at most seven sharps or flats (C♯ ↔ D♭, F♯ ↔ G♭, B ↔ C♭; G♯ major → A♭ major; E major
  has none). `Key::list(mode)` gives the 15 keys from seven flats to seven sharps; `relative(mode)`
  keeps the signature, `parallel(mode)` the tonic.
- **WASM:** `listKeys`, `keyInfo` (name, tonic, mode, scale id, signature, scale, partner),
  `relativeKey`, `parallelKey`, `spellInKey` and `spellChordInKey` (a `ChordPlace` object with
  degrees as text, interval labels, the fallback preference), in `notes.rs`.
- Rejected: falling back for the whole key or chord at once (one odd note would respell notes
  that are fine); keeping the preference inside `Key` (a saved progression's key would carry a
  setting); spelling chromatic notes all sharp in sharp keys and all flat in flat keys (C has
  neither, and B♮ in F major and A♮ in E♭ major are ♯4s, the leading tone of V); numerals whose
  accidental is relative to the major scale (Harmonize already writes `VI` for F in A minor).

**Consequences.**
- The keys of the circle and their chords are spelled with no special cases: C♭ and G♭ keys get
  F♭ and C♭, F♯ major gets E♯, V/vi in D♭ is F.
- Lone chromatic notes are spelled the same way in every context; a progression that means C♯ in
  C (the third of A7) gets it through the chord's place, not through `spell`.
- Modes of harmonic and melodic minor other than the scales themselves are not keys yet; adding
  one is a `Mode` variant with its semitones and signature offset.

## ADR-76: Progressions in the core: places, not names; one numeral writer; the quality from the chord's symbol; minor keys count their own degrees

**Context.** M12.2 (#148) builds the progression model the Progressions page (ADR-71) edits,
plays and saves, with Roman numerals, Nashville numbers, transposition and the parallel key, and
the `progressions.toml` format. Harmonize already writes numerals (`RomanNumeral`, ADR-30), but
only for stacked triads and sevenths on a degree; a progression has any catalog chord on any
place, secondary chords and tritone substitutes included. M12.1 left open whether minor-key
numerals count the minor scale's own degrees (ADR-75 assumes so). Later M12 items (built-ins,
analysis, voice leading, suggestions, capo) build on the model.

**Decision.**
- **The model stores places and chord ids, never spelled names.** `Progression { id, name, key,
  time, chords }`; a `ProgressionChord` has a `ChordRoot` (`Place(ChordPlace)` or
  `Note(NoteName)`), a chord id, a length in beats (1–256, a chord may run over a bar line), an
  optional `ChordBass` (`Degree` or `Note`) and an optional locked shape (frets, lowest string
  first). Bars follow from the beats; there is no bar object. Names, numerals, Nashville numbers
  and symbols are computed from the key when shown (`root_name`, `numeral`, `nashville`,
  `symbol`), through ADR-75's `Key::chord_root`, so no second spelling exists.
- **A note root is placed by its letter** (in C major A♭ is ♭6, G♯ ♯5), so a chord typed as a
  symbol still has a numeral, and the user's spelling decides which one.
- **Minor keys count their own degrees** (ADR-30, ADR-75): in A minor F is `VI` and G `VII`,
  G♯ is `♯vii°`; the key `A harmonic minor` makes it `vii°7`. One rule for every mode, the same
  as Harmonize, and a numeral never depends on a reference scale the key doesn't show. Rejected:
  counting from the parallel major (`♭VI`, `♭VII` in minor), which Harmonize and ADR-75 already
  rejected.
- **One numeral writer** in a shared module, `theory::numerals` (Harmonize's `roman.rs` moved
  there, re-exported from `harmonize` unchanged): `RomanNumeral::format` and `Numeral::format`
  both go through `push_numeral` and `push_quality`, and a test checks they agree on every
  degree of every mode. `Numeral { place, chord_id }` is the general numeral.
- **The quality is the chord's symbol, decomposed.** Case and mark come from the chord's third
  and fifth as Harmonize derives them; the figure is the rest of the catalog symbol (`m7b5` →
  `ø7`, `dim7` → `°7`, `7#5` → `+7`, `mMaj7` → `maj7`, `m6` → `6`, `sus4`, `7b9`). Each candidate
  is accepted only if it reads back as the same chord; a user chord no rule fits is written upper
  case with its whole symbol. Reading puts the symbol back together and looks it up as the symbol
  parser does (ADR-29), so aliases, look-alike signs, reordered alterations and user chords
  work. So `iv6` is a minor sixth chord, not a first inversion, and the bass is not part of a
  numeral (guitar charts' reading; figured bass would clash with the slash bass the model has).
- **Grammar:** `[accidental]numeral[mark][figure][/target]`, `subV[figure][/target]`. A slash
  is a target only if a numeral follows it, so `I6/9` is a chord. A target is written in the case
  of the key's triad on it (`V/vi` in major, `V/VI` in minor), a lowered target upper case and a
  raised one lower case; any case is read. ASCII `o` reads as `°`. Errors carry the part as typed
  and its position in characters (`NumeralError`), like chord symbols.
- **Nashville numbers** write the root's own degree (a secondary chord's root by letter: V7/vi
  in C is `3⁷`, subV7 `♭2⁷`), `m` for a minor chord without a mark, the numeral's marks and
  figures, and the figure's leading digits raised in Unicode (`5⁷`, `5⁷sus4`; plain `57` in
  ASCII, which reads back since a degree is one digit). `/` and a degree is the bass, as in
  Nashville charts. Reading accepts `-` for minor and `^7`.
- **Transposing by semitones** picks, among the 15 keys of the mode with up to seven sharps or
  flats, the one on the new tonic with fewer accidentals, and on a tie (F♯/G♭) the old key's side
  (flats from C). An octave changes nothing. `transposed_to(tonic)` keeps the mode. Places stay;
  note roots and basses keep their letter distance from the tonic (F♯ in D is G in E♭), falling
  back to the new key's side past a double accidental. Locked shapes are dropped: they no longer
  fit.
- **The parallel key keeps degrees musically:** a chord that is the old key's own triad or
  seventh chord on a natural degree becomes the new key's on that degree, looked up in the
  catalog (`vi` → `VI`, `V7` → `v7`; into harmonic minor `V7` stays); other chords keep degree
  and chord; a raised or lowered degree keeps its pitch, rewritten for the new mode (`♭VI` in C
  major is `VI` in C minor), since by ADR-75 `♭6` in C minor would be A𝄫. Switching back restores
  the key's own chords. Shapes are dropped where the notes change.
- **`progressions.toml`** is versioned (`version = 1`), one `[[progression]]` with
  `[[progression.chord]]` tables, values as ASCII text (`key = "Eb major"`, `root = "5/2"`,
  `shape = "x,3,2,0,1,0"`), read and written by the core (SPEC §3.2). Reading never fails for
  bad values (ADR-23, ADR-43): a missing value is its default, a bad one its default with a
  warning, a progression without a usable id (or a duplicate) and a chord without a usable root
  or chord id are dropped with a warning naming progression and chord; only a file that isn't
  TOML or has no or an unknown version is unusable. Chord ids are checked against the catalog
  where they are named, not when read, so a broken user chord file doesn't empty progressions.
  Writing refuses what wouldn't read back as it is.
- **Module layout:** `progressions/mod.rs` (model), `transpose.rs`, `file.rs`; later items add
  their own files there and functions to `theory-wasm/src/progressions.rs`. In WASM a
  progression is a `ProgressionData` object in the file's shape, its values as the same text.

**Consequences.**
- Harmonize's numerals and a progression's are the same text for the same chord; `RomanNumeral`'s
  public API is unchanged (`NumeralMark` gained `Hash`).
- In natural minor the leading-tone chords are `♯vii°7` and `V7` stays `V7` (the quality is the
  chord's); players who think in harmonic minor pick that key.
- A user chord whose symbol starts with `o` or `+` may read back as a marked numeral; built-in
  symbols don't.
- Numerals and Nashville numbers need the chord catalog to be written and read, so the WASM
  functions use the current one, user chords included.

## ADR-77: Key relationships in the core: the circle by signature, related keys named within seven accidentals, chords from Harmonize spelled by key, pivots by sound

**Context.** The Circle page (M14.1, ADR-71) shows a key on the circle of fifths with its
chords, related keys, pivot chords, secondary dominants and borrowed chords, all spelled by key
(ADR-72). M12.7 puts that music in the core, on top of `Key` (ADR-75), which already knows
signatures, scales, relative, parallel and enharmonic keys. Left open: how the circle names its
twelve places, which keys count as related and what they are called past seven sharps, where a
key's chords and numerals come from, how pivot chords are matched, and what borrowed chords are
borrowed from.

**Decision.**
- **A module of its own,** `theory::keys` (`circle`, `relations`, `chords`), with free functions
  over `Key`; `Key` itself is unchanged. WASM in `keys.rs`, keys by name as in `notes.rs`.
- **The circle is twelve places by signature:** place = signature mod 12, clockwise from no
  sharps or flats. Places 1–5 are the sharp keys, 7–11 the flat keys, and place 6 holds both
  names, sharps first (F♯/G♭ major, D♯/E♭ minor, E♯/F Locrian), as ADR-72 asked. One function
  per mode, so the majors, the relative minors and the diminished ring (Locrian, the vii° of
  each major key) are three calls; `circle_place` finds any key's place, enharmonic partners
  and relatives sharing one. The circle of fourths is the same list read the other way.
- **Related keys** are relative, dominant, the dominant's relative, subdominant, the
  subdominant's relative (together the closely related keys, signatures within one) and
  parallel, as a list of `{ relation, key }`. Relatives and parallels are the major and minor
  keys: a mode has two of each; harmonic and melodic minor skip the natural minor on their own
  tonic (same signature, same tonic). Dominant and subdominant keep the mode.
- **Related keys are named with at most seven sharps or flats:** a relation past that takes
  its enharmonic partner, so C♯ major's dominant is A♭ major, not G♯ major, and every related
  key is on the key picker's list (`Key::list`). The **parent key** of a mode
  (`relative(Major)`) is not renamed: it shares the mode's letters, which is the point of it.
- **A key's chords come from Harmonize** (ADR-30) on the mode's built-in scale (`scale_id`),
  so numerals and chord ids are Harmonize's (`RomanNumeral`, the catalog passed in, user chords
  winning), then each chord is respelled by `Key::chord` from its place. The built-in scale, not
  the user's catalog, because a key's chords are fixed by its mode.
- **A `KeyChord`** is the place (`ChordPlace`), the numeral, a secondary chord's target numeral,
  the chord id, the tones (interval label and `Spelled` note) and whether every tone is in the
  key. `V7/ii` is two `RomanNumeral`s joined by a slash, not a new numeral format.
- **Pivot chords are matched by sound:** the same root pitch class and the same intervals.
  Each side is that key's own chord, numeral and spelling, so keys far apart on the line of
  fifths share chords (B and C♭ major share all seven) in their own letters; keys whose
  signatures are within six spell every pivot alike (tested).
- **Secondary dominants** are V (triads) or V7 (sevenths) of each degree 2–7 whose triad is
  major or minor, taken from Harmonize on the target's major scale (so `V`/`V7` and the chord
  id come from there), spelled as `ChordPlace::Secondary { 5, target }`. Ones that happen to be
  diatonic (V/IV as a triad, V/III in minor) are kept and flagged.
- **Borrowed chords** are the parallel key's chords in a given mode that are not diatonic, with
  the numeral's accidental the difference between the two modes' degree (ADR-75): ♭VI, ♯iii.
  `borrowed_from` picks the usual source: the parallel minor for a key with a major third, else
  the parallel major.
- The sharp/flat preference is passed to the chromatic chords only (secondary, borrowed); a
  key's own chords never fall back.
- Rejected: naming related keys literally (G♯ major is not on the picker and would have to be
  respelled in TypeScript); pivots matched by spelling (would hide B/C♭ and other enharmonic
  neighbours); building numerals by hand outside Harmonize (a second source of `°`, `ø`, `+`);
  using the user's scale catalog for keys (a user scale with id `dorian` would change D
  Dorian's chords).

**Consequences.**
- The Circle page gets everything from a handful of WASM calls: `circleOfFifths`,
  `circlePlace`, `relatedKeys`, `parentKey`, `keyChords`, `pivotChords`, `secondaryDominants`,
  `borrowedFrom` and `borrowedChords`. It places a chord on a ring by building the ring's key
  name from the chord's root (major, minor or Locrian) and asking `circlePlace`.
- A related key may be spelled differently from the key it relates to (C♯ major → A♭ major);
  pivot chords between them carry each key's own spelling.
- Keys far out on the line of fifths can have secondary dominants that fall back; the 15 listed
  major and minor keys never do (tested).

## ADR-78: Built-in progressions: numerals and beats in TOML, checked whole; the user's file beside them, apart

**Context.** M12.3 (#149) adds the well-known progressions the Choose progression drawer (ADR-71,
M13.1) starts from, kept as data (ADR-5). ADR-76 made a progression places and chord ids, and the
user's `progressions.toml` writes each chord as a table of `root`, `chord` and `beats`. Built-ins
also need a group and mood tags, and someone adding one should write it as players read it.

**Decision.**
- **`crates/theory/data/progressions.toml`, one `[[progression]]` each:** `id`, `name`, `group`,
  `key` (the default key and mode, `A minor`), `time` (default `4/4`), `bars`, `numerals`, `beats`
  (one length per numeral), an optional `bass` table by chord number (`bass = { 2 = "7" }`,
  degrees of the key) and `tags`. The numerals are read by ADR-76's parser against the built-in
  chords and become the same `Progression` as the user's; nothing else is stored.
- **The numerals are written as the app writes them** (`#iv°7`, `iiø7`, `V7/ii`, the
  `format(Glyphs::Ascii)` text): a numeral spelt any other way is an error, so the file reads as the
  app shows it. Degrees count the key's own scale (ADR-76): the Andalusian cadence in A minor is
  `i VII VI V`, so names of minor-key progressions are words ("Andalusian cadence"), not `♭VII`
  numerals the page would contradict.
- **The file is checked whole**, by a test and at first use (a panic, as for the chord catalog):
  unknown fields, ids not kebab-case or used twice, a blank name or group, a bad key or time, a
  numeral that doesn't parse, as many beats as numerals, each 1–256, beats that add up to exactly
  `bars` bars, a bass number or degree that isn't one, tags that aren't tags of the built-in rules
  or are given twice. Groups appear in file order: Pop, Jazz, Blues, Rock and modal, Classical.
- **The user's file loads beside them, apart.** `ProgressionCatalog::with_user_file` reads it
  with `parse_progressions` (ADR-76): skipped items and replaced values are listed, a file that
  can't be used at all is an error that leaves the built-ins, blank text is no file. A user
  progression may have a built-in's id; the two lists are never merged, as the drawer lists the
  user's above the built-ins. The user's file gains no group or tags here.
- **In WASM, one call:** `progressionCatalog(userToml?)` gives `{ groups, user, warnings, error }`;
  a built-in is a `ProgressionData` with `group` and `tags`, so `progressionView` and the
  transpose functions take it as it is.
- Rejected: built-ins as `[[progression.chord]]` tables like the user's file (19 progressions of
  up to 15 chords, unreadable as numerals); bars as strings (`"| I | V |"`), which hide lengths the
  issue asked to check; tags derived by rules (a progression's mood isn't in its intervals alone).

**Consequences.**
- Adding a progression is a data change with the validation test as its net, as for scales.
- Tags of built-ins are chosen by hand and use the built-in tag names only; a tag the user adds in
  `tags.toml` can't be used on them.
- Built-ins have no locked shapes; saving one as the user's writes it in the user format, which
  reads back the same (tested).

## ADR-79: Voice leading in the core: the generator's shapes as candidates, one cost, an exact search

**Context.** M12.5 (#151) chooses one shape per chord of a progression for the shapes strip
(ADR-71): Smoothest, Stay in position, Open shapes and As chosen, with locked shapes kept and
the others fitted around them, on every tuning of 4 to 9 strings, for 16 bars in under 50 ms
in WASM. Undecided were where the shapes come from, what "smooth" means as a number, how the
search works, what each mode adds, and what happens to a lock that no longer fits.

**Decision.**
- **Candidates come from the voicing generator** (ADR-35) with the user's constraints (ADR-37):
  `limit` (default 50) is the candidates per chord. Chords with the same root and chord share one
  call. There is no second generator. A locked shape is measured by `shape_voicing`, which runs
  the generator's own checks on a given shape, ignoring the constraints (a shape the user
  locked stays when they change), and is the chord's only candidate.
- **One documented cost, lower is better.** Per chord: 2 per point its score is below the
  chord's best candidate. Per change: 2 per fret a note moves on a string both shapes play,
  −4 per string whose note stays on the same fret, 2 per string that starts or stops sounding,
  3 per fret the hand moves (its lowest fretted fret). The weights are constants in
  `progressions::voice_leading` and in SPEC §4.5.
- **The search is exact:** dynamic programming over the chords (Viterbi), O(chords ×
  candidates²), not greedy, so a lock late in the progression pulls the shapes before it. Ties go
  to the better-ranked candidate. The progression is not treated as a loop.
- **Modes add to a chord's own cost.** Stay in position: 30 per fret a fretted note lies outside
  one 5-fret window; the window is the user's or, by default, the one with the lowest total
  (the search is run per window). Open shapes: −8 per open string, 4 per fret the hand sits
  above the capo. As chosen searches nothing: the locked shape, else the generator's best.
- **A lock that is not a voicing of its chord on this neck** (another tuning's string count, a
  changed chord, frets under a new capo) is dropped for this call and the chord is chosen like
  the others; the result says which chords are locked. The progression is not changed.
- **A chord with no shape** (unknown id, nothing playable) gets none; the chords around it are
  searched as separate parts.
- **Between two shapes** the result gives the pitch classes both sound (notes kept), the strings
  whose note stays on the same fret, the frets moved and the change's cost.
- **Speed is tested twice:** natively (32 chords in every mode on 4, 6 and 9 strings, 50 ms in
  release, 1 s unoptimised) and in WASM by the app's tests (the fastest of three runs under
  50 ms, up to 9 strings). Measured: about 10–25 ms in WASM, mostly in the generator.
- Rejected: greedy choice chord by chord (a lock can't pull earlier chords); a fixed shape
  library (ADR-8); counting common pitch classes in the cost (they are the chords', not the
  shapes'; held notes on the same fret are what the hand feels).

**Consequences.**
- `voiceLead(progression, tuning, frets, capo, options)` is the WASM call for the shapes strip
  (M13.5); the capo helper (M12.8) can compare `cost` across capos.
- The cost's weights are a first tuning, set by tests of familiar cases (G–D–Em–C in open
  shapes); changing them changes choices but not the API.

## ADR-80: Harmonic analysis in the core: functions by degree, chromatic chords by sound in a fixed order, the analysed place, patterns by root and quality

**Context.** The Progressions page's bars (ADR-71, M13.2) show each chord's function, why a
chord is outside the key and brackets for cadences and patterns; a progression typed as
symbols needs a key. M12.4 puts that in the core on top of the progression model (ADR-76). Left
open: the function rules, how a chord outside the key is told apart when several readings fit
(D7 in C is both V7/V and a Lydian II7; A major in A minor is V/iv or a Picardy third), what
counts as V for a cadence, where a phrase ends, and how keys that fit are ranked and named.

**Decision.**
- **A module of its own,** `progressions::analysis` (`mod.rs` chords, `patterns.rs`, `fit.rs`),
  re-exported from `progressions`: `analyze(progression, catalog) -> Analysis { chords,
  patterns }`, `analyze_chord(key, chord, next, catalog)` for one chord with the next as
  context (the suggestions of M12.6 analyse palette chords with it), `HarmonicFunction::
  of_degree`, `borrowing_modes` and `keys_that_fit`. Everything works on pitch classes and
  places; nothing is spelled, so the analysis is the same in every key (a property test).
- **Function by degree number** of the key's own scale (ADR-76): 1 3 6 tonic, 2 4 subdominant,
  5 7 dominant, as the issue asked. Lowered 2, 6 and 7 are subdominant: ♭II, ♭VI and ♭VII are
  predominants in mixture, and the backdoor pattern says where ♭VII7 goes. A secondary chord
  takes its degree's function towards its target (V/x dominant, ii/x subdominant), a tritone
  substitute is dominant, a chromatic chord has none.
- **The analysed place.** A `ChordAnalysis` carries a `ChordPlace`: the chord's own, or the
  secondary or tritone-substitute place it is heard at, so D7 typed in C comes back as the 5
  of 5 and its numeral reads `V7/V` through the one numeral writer (ADR-76). `Outside` then
  only says which kind (`Secondary`, `Borrowed { mode }`, `TritoneSubstitute`, `Chromatic`);
  the place holds degree and target.
- **Written places win:** a chord the user wrote as `V/IV` or `subV7` stays that, outside the
  key only if a note is, even when it sounds diatonic (V/IV as a triad is still the dominant of
  IV).
- **A chord on a degree with a note outside the key is read by sound, first fit wins:**
  tritone substitute (dominant 7th, resolving down a semitone to a degree), secondary dominant
  that resolves, the ii of a secondary ii–V, borrowed, secondary dominant that doesn't resolve,
  chromatic. Resolution first keeps V/iv (A7 → Dm in A minor) apart from a Picardy A major at
  the end; borrowed before unresolved keeps blues I7 as Mixolydian until it moves to IV.
  Targets are degrees 2–7 with a major or minor triad, so the tonic's dominant is the key's own
  V and in minor E7 is borrowed from harmonic minor, not a secondary.
- **Borrowing modes in a fixed order,** by the key's 3rd: major-3rd keys try minor, harmonic
  minor, Dorian, Phrygian, Mixolydian, major, melodic minor; minor-3rd keys harmonic minor,
  Dorian, major, minor, Phrygian, melodic minor, Mixolydian. Lydian and Locrian are never
  sources: their ♯4 and ♭5 chords are more often secondary dominants or chromatic.
- **Patterns by root and quality,** not by numeral text: V is a chord with a major 3rd on the
  5th above the tonic, vii° a diminished or half-diminished chord a semitone below, I any chord
  on the tonic. A half cadence is a V that ends the progression or a four-bar phrase without
  going on to I or vi: the model has no phrase marks, and four bars is the common phrase. A ii–V
  is a minor-3rd chord a 5th above a dominant chord, on any degree; iv–♭VII7–I is only a
  backdoor, not also a ii–V of ♭III. Patterns overlap and are sorted by first chord, then
  length; each has chords and bars (both ends included) and the degree it arrives at.
- **Keys that fit** reuse the scale finder (ADR-31) with the built-in major and natural-minor
  scales and every note of the chords, missing notes allowed, then count diatonic chords.
  Ranked by diatonic chords, the tonic chord last (2) and first (1), notes outside, fewer
  accidentals, major first. A pitch class with two key names takes the one that names more of
  the typed roots and basses as typed, then the one with fewer accidentals.
- **WASM:** `analyzeProgression(progression)` and `keysThatFit(symbols, limit?)`, in
  `progressions/analysis.rs` under `progressions.rs`, places as `spellChordInKey`'s objects,
  numerals and key names in Unicode.
- Rejected: functions from the chord's quality (a minor v in major would turn tonic); trying
  borrowed modes before secondary dominants (D7 → G would be "from C Lydian"); requiring every
  secondary dominant to resolve (D7 → C is still heard as V7/V); modes other than major and
  minor in keys that fit (every scale would come seven times, tied).

**Consequences.**
- The bars can show T/S/D, "from C minor", "secondary dominant of vi" and the brackets from one
  call; a typed chord's numeral may read differently from the one the model would write for its
  root (`II7` in the model, `V7/V` in the analysis), and the page chooses which to show.
- The rules are heuristics with a fixed order; a different reading needs the user to write the
  place (`V/iv`, `sub`), which always wins.
- Loops are not analysed across the end: a turnaround's last V → first I is not a cadence.

## ADR-81: Suggestions in the core: rules as conditions and chords in TOML, the analysed chord, patterns from the analysis, chord-scales by fit to the key

**Context.** The suggestions card (M13.4) needs what can replace the chosen chord and what tends
to follow it, each with a reason; the neck (M13.6) needs a chord-scale to show under the chord.
ADR-71 asked for the substitution and next-chord rules as data (ADR-5). M12.6 puts that in the
core on top of the analysis (ADR-80) and the scale finder (ADR-31). Left open: what the rules
can say, which reading of a chord they match (the model writes a typed D7 in C as `II7`, the
analysis as `V7/V`), how a suggested chord is placed and how its cadence is named, and how
chord-scales are ranked.

**Decision.**
- **A module of its own,** `progressions::suggest` (`mod.rs`, `rules.rs`), re-exported from
  `progressions`: `substitutes(progression, index, catalog)`, `next_chords(progression, index,
  catalog)` and `chord_scales(progression, index, chords, scales, fallback, limit)`. They take the
  progression and an index, not a lone chord, because the reading of a chord depends on the chord
  after it and the patterns on the chords around it.
- **The chord as the analysis reads it:** `analyze_chord` with the next chord as context, so D7
  in C is matched as V7/V however it was typed. A chord "resolves as a dominant" (the `target`
  condition) when it is V (a major-3rd chord without a major 7th on the 5th), vii° (a diminished
  chord a semitone below the tonic), V/x, vii°/x or subV.
- **Rules are conditions and chords,** in `crates/theory/data/progression-rules.toml`, three
  lists applied in file order: `[[substitute]]` (a kind, a reason, an optional mood tag, `when`,
  one or more chords), `[[next]]` (a reason, a tag, `when`, one chord) and `[[chord-scale]]`
  (`when`, preferred scale ids). `when` holds any of quality (by 3rd, 5th and 7th), function,
  analysed degree, root above the tonic by sound, analysed place, target (any, tonic, other), the
  target's 3rd and diatonic. A chord is a root (a degree of the key, an interval above the
  chord's root, or above its target's) and a chord id, `same`, or nothing for the key's own chord
  there (triad or seventh as the chord is), with an optional id for when the chord has a 7th. The
  file is read whole and checked by a test (values, built-in chord and scale ids, known tags,
  every rule applying to some chord, same-function substitutes sharing two notes and the
  function); a broken built-in file panics, as the built-in progressions do. There is no user
  rules file yet.
- **Substitute kinds are a fixed enum** (tritone, same-function, relative, two-five, backdoor,
  altered) so the UI can group and label them; the reason is the rule's text. Same-function
  substitutes are written per degree rather than computed, so the data says exactly which
  chords swap.
- **Suggested chords are placed where the analysis hears them:** the rule gives a root and a
  chord, the root is placed on the key's degree by its name in the key, and `analyze_chord`
  decides the place, so D♭7 before C comes back as `subV7` and Am7 before D7 in a split as
  `vi7`. A substitute chord is analysed with the chord after it: the next substitute chord, then
  the original's next chord, except that a dominant whose next chord is not its target is
  followed by the target (the key's triad there), so a tritone substitute reads as `subV7` even
  at the end of a progression. A split shares the original's beats (the last chord takes the
  remainder; a one-beat chord isn't split). A suggestion that sounds like the original or an
  earlier one is dropped.
- **Cadences and patterns come from the analysis,** not from the rules: a substitute's are the
  patterns of the whole progression with it in place that take in one of its chords; a next
  chord's are those that end on it after the progression up to the chord. So a split into ii–V
  before I names a ii–V–I and an authentic cadence, ♭VII7 → I the backdoor, iv → I the minor
  plagal cadence, without the rules repeating the analysis.
- **Chord-scales through the scale finder:** the scales of the current catalog on the chord's
  root holding all its notes and its bass (max_missing 0, the root as bass). Those a
  `[[chord-scale]]` rule names come first (Lydian dominant for a tritone substitute); the rest
  are ranked by fit: the key's scale (or a borrowed chord's mode on the tonic) with each chord
  note outside it in place of the scale note on its letter (D7 in C: C D E F♯ G A B), then fewest
  scale notes outside that set, fewest of its notes left out, and the finder's order. That gives
  Mixolydian for V7 and V7/V, Phrygian dominant for V7/vi, Mixolydian ♭6 for V7/ii, Lydian for
  IVmaj7 and ♭VI, Dorian for a borrowed iv, and puts 7-note scales from the key before bebop
  scales and pentatonics with notes outside. Notes are named from the root's letter; `outside`
  lists those not in the key.
- **WASM:** `chordSubstitutes(progression, index)`, `nextChords(progression, index)` and
  `chordScales(progression, index, accidentals, limit?)` in `progressions/suggest.rs`; suggested
  chords as `ProgressionChordData` at the analysed place with numeral, function and why they are
  outside the key; an index with no chord throws.
- Rejected: matching rules on numeral text (`V7` would miss V9, and minor keys count their own
  degrees); writing the cadence each next chord makes into the rules (it would repeat, and
  drift from, the analysis); ranking chord-scales by plain fit to the key (D bebop Dorian, which
  holds both F and F♯, beat D Mixolydian for V7/V) or with no key at all (every scale holding the
  chord tones would tie).

**Consequences.**
- The suggestions card gets substitutes and next chords with reasons, tags and patterns from
  two calls, and can insert or replace with the `ProgressionChordData` given; the neck gets a
  ranked chord-scale from a third.
- Rules can be added without code as long as they fit the conditions and chord forms; a new kind
  of condition or substitute kind needs code.
- Suggestions are the same in every key (a property test); the suggested chord's numeral is the
  analysis's reading (`vi7` in a split of V7/V), which may not be the textbook name (ii7/V).

## ADR-82: Capo helper: Open shapes at every capo from 0 to 7, ranked by a cost comparable across capos, shapes named as played

**Context.** M12.8 (#154) ranks capo frets for a progression by how playable its shapes are
(open strings, stretch, barres) and names the shapes as played ("Capo 3: G–Em–C–D shapes"),
for the capo helper popover (M13.7, ADR-71). ADR-79 expected the helper to compare voice
leading's `cost` across capos. Undecided were whether that cost is comparable, how the shapes'
key is spelled, what happens to locked shapes and the start fret, and whether eight searches
are fast enough.

**Decision.**
- **One Open shapes search per capo** from 0 (none) to 7 (`MAX_CAPO`), with `voice_lead`
  (ADR-79) and the user's constraints; no second search. All eight capos are returned, best
  first, so the popover can show the ranking and its reasons.
- **The voice-leading cost is not the ranking.** It counts each shape's quality from its
  chord's best shape at that capo, so A♭'s barre chords without a capo cost nothing on their
  own: only the open-string and height terms would tell them from G shapes on capo 1, and the
  stretch and barres would not count at all. The helper's `cost` measures each chosen
  shape by itself: 2 (the quality weight) × −its generator score (strings, stretch on a
  diagram, barre, inner mutes, height above the capo; ADR-35), −8 per open string and +4 per
  fret the hand sits above the capo (Open shapes' terms), plus the voice-leading change costs.
  It differs from the Open shapes search's own cost by a constant per chord, so the shapes it
  ranks are the ones the search chose. Everything is measured from the capo, so the same shapes
  cost the same at every capo (tested: A♭ on capo 1 costs what G does without one, plus the
  capo's weight).
- **3 per capo fret**, once: without it G–D–Em–C lost to C–G–Am–F on capo 7 by 3 points. A
  higher capo leaves less neck and moves the sound further, so it has to give better shapes.
- **Order:** fewer chords without a shape first (a capo where a chord can't be played is worse
  than any where all can), then the cost, then the lower capo.
- **Names as played** are the progression transposed down by the capo with
  `Progression::transposed` (ADR-76): the key with fewer sharps or flats on that tonic, the old
  key's side on a tie, and chords spelled by that key (`CapoOption::shape_symbols`), slash
  basses and note roots included. The shapes' key is returned with them (`C major`).
- **Locked shapes are dropped** for the helper: a lock is absolute frets for one capo, and
  keeping it where it still fits would rank capos on unequal terms. **The start fret is
  ignored** (the helper is about the low neck); the other constraints apply at every capo.
- **WASM:** `capoOptions(progression, tuning, frets, accidentals, style, options?)` in
  `progressions/capo.rs` under `progressions.rs`, each option with its `capo`, `shapeKey`,
  `shapes` (Unicode names), `leading` (a `VoiceLeading` as `voiceLead` gives it), `cost`,
  `openStrings`, `barres`, `widest` and `missing`.
- **Speed:** 16 bars (32 chords) at all eight capos take about 35 ms on 6 strings and 80 ms on
  9 in WASM; tested under 200 ms there and natively. A four-chord progression is a few ms.
- Rejected: ranking by `VoiceLeading::cost` (not comparable, above); a separate playability
  score beside the search (it would rank shapes the search didn't choose); stopping at the
  first capo without barres (no ranking to show); trying capos above 7 (rarely used, the
  issue's range, and the neck above them is short).

**Consequences.**
- M13.7 can list the capos with their names and counts from one call; "Use" sets the
  instrument's capo and the shapes strip to Open shapes, which reproduces the shapes shown
  (locks that fit the new capo then stay, as voice leading keeps them).
- The weights are a first tuning, set by familiar cases (G–D–Em–C needs no capo, E♭ is best
  with C shapes on 3, B♭ with G shapes on 3); changing them changes the ranking, not the API.

---

## ADR-83: The Progressions page's shell: a working copy saved as the user's, tags only on built-ins, `progressions.toml` through `UserCatalogs`

**Context.** M13.1 (#155) builds the Progressions page ADR-71 decided on: its tab, the heading
card and the Choose progression drawer, on the progressions core (ADR-76, ADR-78). ADR-71 left
open how a built-in becomes the user's, what the card does with tags a user progression doesn't
have, where the file's code lives and what the `[progressions]` settings hold.

**Decision.**
- **A working copy.** The page edits a copy (`ProgressionState`) of the chosen built-in or user
  progression. **Save** writes it to `progressions.toml`: a user's progression replaces itself
  under its id, a built-in or a new one is added to the user's under a new id made from its name
  (`progressionId`: lowercase kebab-case, `-2`, `-3` … when taken). A built-in is never changed.
  Changes not saved are not kept over a restart; choosing another progression, New or Random
  asks before it drops them.
- **The file goes through `UserCatalogs`,** next to `scales.toml`, `chords.toml` and
  `tunings.toml` (ADR-24): `progressions.toml` is read with the core's `progressionCatalog`
  (built-ins by group, the user's, what was skipped), written with `writeProgressions` after
  the core checked it, and a file with skipped items or an unusable one is kept as
  `progressions-backup.toml` before the first save. It is a named document, so both `Storage`
  implementations carry it and the contract tests need nothing new; its tests run on both.
- **Tags belong to built-ins.** The file has no tags (ADR-76), so the card shows a built-in's
  tags, the user's progressions show none, and the drawer's chips (which list the tags the
  built-ins carry) hide the user's group while one is on. A progression's tags are not derived
  by the app: that would be music theory in TypeScript. Tagging the user's own is left to a later
  change of the file format.
- **Key and mode in the card** call the core: the key list is `listKeys(mode)` (15 names, both
  spellings at F♯/G♭), picking one is `transposeProgressionTo`, picking a mode is
  `parallelProgression` (tonic and degrees stay), Transpose − + is `transposeProgression` by a
  semitone. A move the core refuses (past a double sharp or flat) says so and changes nothing.
- **Import adds, Export writes the user's.** Import reads a `progressions.toml` with
  `parseProgressions`, gives each progression a free id and appends them to the user's;
  Export saves all of the user's progressions as one file. Neither replaces the user's file
  wholesale, unlike dropping a file into the app-data folder.
- **Settings.** `page` gains `progressions` and `circle`; `[progressions]` holds `id` (left out
  while none is chosen) and `built_in`, the progression the page shows. Playback and display
  keys join the table with their items (M13.3 and later). Both are additive: a file of the same
  version without them loads with the defaults.
- **Until the bars (M13.2) the card lists the chords** as numeral over symbol, as a plain list,
  so what was chosen can be seen and tested. The Circle tab is an empty state until M14.1.
- Rejected: editing a built-in in place or a "reset" for it (the built-ins are the core's data);
  a second store for `progressions.toml` (more code, the same pattern); keeping unsaved changes
  over a restart (a draft file and a recovery path for little gain).

**Consequences.**
- M13.2 replaces the chord list with the bars and edits `draft.chords` through `ProgressionState`.
- The settings gain a table and two page values; `SettingsChange` merges the table like the others.
- `TagFilter` can take its tag names from a list instead of the core's `scales`/`chords` flags;
  the progression filter is the first to.

## ADR-84: The bars: one card per chord, the model's numeral on it, the analysis in the note, edits recorded as whole drafts

**Context.** M13.2 (#156) builds the bars ADR-71 described on the working copy ADR-83 made:
chord cards with numeral, symbol, function and why a chord is outside the key, the Show setting,
cadence brackets, and editing. Left open: which numeral a card shows when the model's and the
analysis' differ, what undo remembers, what Add bar adds, how a drag and a key press share one
path, and where the chosen chord lives.

**Decision.**
- **The card shows the model's numeral;** the analysis' reading (`V7/V` for a D7 typed as the
  note D) goes in the note under it ("secondary dominant") and in the card's accessible name and
  tooltip. What the user typed or picked stays where they look for it, and the analysis is never
  a second answer to "what is this chord". Function (T, S, D) and the note come from
  `analyzeProgression`; the Roman, symbol and Nashville text from `progressionView`. No theory
  in TypeScript: the only arithmetic on the page is beats to widths and a bar number from a
  chord's start.
- **Show** (`[progressions] show = "roman" | "symbols" | "nashville"`, default `roman`) picks
  what leads on a card; the other of numeral and symbol sits under it, so both are always there.
- **Width is length.** A card is as wide as its beats (a fixed width per beat), a ruler above has
  the bar numbers and a tick per beat, brackets below start and end at the chords they span
  (stacked in rows where they overlap), and the whole is one sideways-scrolling card.
- **The chosen chord is `ProgressionState.chosen`,** an index into `draft.chords`, set to the
  first chord when a progression is shown. M13.4 to M13.6 read it.
- **Edits are methods of `ProgressionState`** (`moveChord`, `setBeats`, `addBar`,
  `duplicateChord`, `removeChord`) that the mouse, the keyboard and the buttons all call. A
  duplicate is a copy of the chord's data (shape included); Add bar is a copy of the chosen or
  last chord one bar long, and in an empty progression the key's tonic triad from `keyChords`,
  so a new progression can start before the palette (M13.4) exists.
- **Undo and redo keep whole drafts** (JSON, at most 200) taken before each edit, so key, mode,
  transposition, time signature and name edits undo too. Typing a name and dragging an edge are
  one step each. A new edit drops what was undone; choosing, saving, clearing or starting another
  progression drops the history. The unsaved marker compares with the saved copy, so undoing to
  it is clean again.
- **Keys:** Left and Right choose (Home, End), Ctrl+Left and Ctrl+Right move the chord,
  Shift+Left and Shift+Right change its length by a beat, Delete removes, Ctrl+D duplicates,
  Ctrl+Z and Ctrl+Shift+Z (Ctrl+Y) undo and redo. Alt+arrows are the browser's Back and Forward
  and are not used. Each is also a button, with the key in its tooltip.
- Rejected: replacing the numeral by the analysed one (hides the typed chord); an undo of
  inverse operations (one per edit kind, easy to get wrong when the core moves a key); a bar
  object (ADR-76: bars follow from beats); HTML5 drag as the only way to move (not on touch,
  not for the keyboard).

**Consequences.**
- Dragging a card works with a mouse; on touch the buttons and keys are the way until a pointer
  based drag is worth its code.
- M13.3's playhead can use the same beat widths; M13.4 adds chords through the same methods.

## ADR-85: The chord palette and suggestions: the core names the chords, one insert path, a symbol or a numeral typed, Use acts at once

**Context.** M13.4 (#158) adds to the Progressions page (ADR-71) the palette that puts chords in
without typing and the suggestions for the chosen chord, on the key relationships (ADR-77), the
suggestion rules (ADR-81) and the bars' editing (ADR-84). Left open: where a palette chord's
`root` comes from, how typed text is read, what a click and Use do to the draft, and how the two
cards share the row.

**Decision.**
- **The core lists the chords.** The palette's rows come from `keyChords`, `borrowedChords`
  (from the mode `borrowedFrom` names) and `secondaryDominants`, as triads or 7th chords; the page
  filters nothing and works out nothing. `KeyChord` gains `root`, the chord's place written as a
  progression chord's `root` (`b6`, `5/2`), so TypeScript never turns a place object into text;
  `root` with `chordId` is a `ProgressionChordData`. A chord the catalog has no id for is left
  out. Triads or 7th chords is a choice of the card (not a setting): it starts at triads.
- **One insert path.** `ProgressionState.insertAfter(chord)` puts a chord after the chosen one
  (first in an empty progression) and chooses it; `replaceChord(index, chords)` swaps one chord for
  one or two. Both record one undo step, like the bars' edits. A palette chord is a bar long
  (the time signature's beats); a suggested chord keeps the length the core gave it (as long as
  the chord it follows or replaces, halves for a split).
- **Typed text is read by the core:** as a chord symbol (`parseChordSymbol`: the root stays a
  note name, a slash bass is kept), else as a Roman numeral (`parseNumeral`: a place in the key).
  If neither reads, the message of the reading that got further is shown, in an alert tied to the
  field; the text stays.
- **Suggestions** are the core's `nextChords` (insert after) and `chordSubstitutes` (replace), for
  the chosen chord, with the rule's reason and, where it has one, its mood tag. Their symbols come
  from `progressionView` on the suggested chords in the draft's key, so spelling and the symbol
  style are the page's. Use acts at once and is one undo step; the chosen chord moves to the new
  chord, so the suggestions follow. Cadence patterns the core returns are not shown here.
- **Layout:** the two cards are a grid of auto-fitting columns with a minimum width, side by side
  where there is room and stacked where not, with no breakpoint. Added chords are announced in a
  polite status line under each card, since the buttons stay where they are.
- Rejected: a place-to-text helper in TypeScript (theory in the UI); separate insert code for the
  palette and Use (two paths to keep equal); a Triads/7ths setting in `settings.toml` for one
  toggle (it can be added if wanted).

**Consequences.**
- The circle picker (M14.3) can add chords through `insertAfter` with the same `root` from
  `KeyChord`.
- A replace drops a locked shape of the chord it replaces; the new chord has none.

## ADR-86: The shapes strip: the core's voice leading on the working copy, the lock stored on the chord, the mode a setting

**Context.** M13.5 (#159) puts the shapes ADR-71 described under the bars: one diagram per chord,
chosen by voice leading (ADR-79), lockable, with the change between two shapes written out and a
way to play them. Left open: where the shapes are computed and kept, what a lock is and how it
is set, where the mode lives so the capo helper (M13.7) can switch it, how to browse a chord's
other shapes, and what "Strum shapes" does before the playback row (M13.3) exists.

**Decision.**
- **One accessor.** `ProgressionState.shapes` is the current shape of every chord of the draft:
  frets lowest string first, `null` for a muted string, the form `ProgressionChordData.shape`
  stores, or `null` for a chord with no shape. It is derived from `voiceLead` (ADR-79) on the
  draft, the instrument, tuning, fret count and capo, the Chords page's voicing constraints
  (ADR-37) and the voice-leading settings, so every edit, lock and setting re-chooses the shapes
  by itself. The whole result (`led`: the voicings, which are locked, the change between each
  pair) and the core's refusal, if any (`shapesProblem`), are beside it. Playback (M13.3) and the
  neck (M13.6) read these, and no theory is done in TypeScript.
- **The mode and window are settings** under `[progressions]`: `voice_leading` (`smoothest`
  default, `stay-in-position`, `open-shapes`, `as-chosen`) and `window` (the first fret of Stay
  in position's window, `0` for the search's choice; 0 rather than a missing key, as
  `start_fret`). The strip's controls and any other part of the app change them the same way,
  `settings.update({ progressions: { voiceLeading } })`; the capo helper uses it to switch to
  Open shapes. A stored window that no longer lies above the capo and on the neck is left to
  the search instead of failing.
- **A lock is the chord's `shape`** (the model has it, ADR-76): **Lock shape** stores the
  chosen chord's current frets, **unlock** deletes the key, so a draft that was locked and
  unlocked is the saved one again and is clean. Both are undo steps (ADR-84). Locks are saved
  with the progression; the core drops one that doesn't fit (ADR-79) and the strip says so for
  the chord instead of rewriting the progression.
- **Browsing is the Voicings list for one chord:** **Browse shapes** opens the generator's best
  shapes of the chosen chord (`voicingList`, the same constraints and 50 at most) as small
  diagrams; picking one **locks** it and plays it. There is no separate "preview": a chord with
  a shape the user picked is a chord with a locked shape, so what is shown is what is saved,
  and unlocking is how the choice is given back to the search.
- **The strip** is a sideways-scrolling row of diagrams in the neck's look (ADR-61, ADR-70),
  each a button with `aria-pressed` for the chosen chord, a tick and an accent ring so colour
  isn't the only mark, and one tab stop (Left, Right, Home, End move it, as the bars do). Between
  two diagrams: "n notes kept" (the pitch classes both shapes sound) and "n frets moved", the
  core's numbers, also in the diagram's accessible name. No new theme tokens.
- **Strum shapes** strums chord after chord through the existing synth (ADR-28) at a fixed gap
  of 1.1 s and outlines the one playing. It has no tempo, loop or count-in: those are the
  playback row's (M13.3), which will play `shapes` on its own schedule; this button is the
  shapes strip's own quick listen and stops if the progression is replaced.
- Rejected: a preview of a browsed shape without locking it (two states for one chord, and the
  user would have to lock it anyway to keep it); the shapes in `ProgressionState` as a stored
  field (they would go stale on every edit and setting); the mode as strip-local state (the
  capo helper and the sheet could not reach it); a window of `null` in the settings file (the
  settings reader has no null).

**Consequences.**
- Every edit runs `voiceLead` (10–25 ms in WASM for 16 bars, ADR-79) in the derived value; a
  page with very long progressions would want it debounced, which is not needed at the 50 ms
  target.
- M13.3 plays `ProgressionState.shapes`; M13.6 draws the chosen chord's and the next's shapes;
  M13.7 sets `voiceLeading` to `open-shapes`; M13.8 can snapshot the strip from `led`.

## ADR-87: Playback of a progression: scheduled ahead on the audio clock, beats not seconds, the shape lookup in one place

**Context.** M13.3 (#157) adds the playback row ADR-71 described: Play/Stop, Loop, tempo and Tap,
Play as, count-in and click, through the synth of ADR-28. It has to keep time over a long loop (a
5-minute run must not drift), follow edits, and play the shapes M13.5 will choose, which is being
built in parallel.

**Decision.**
- **A look-ahead scheduler on the audio clock** (`audio/transport.ts`). A 25 ms timer starts
  everything that falls in the next 200 ms at an exact time on the `AudioContext` clock; a late
  timer shifts nothing, because the sound is already placed. Every time is worked out from a
  beat number (`timeOf(beat)`, from an anchor), never added up note by note, so a loop of any
  length has no drift. A tempo change adds an anchor at the first beat not yet scheduled; what
  was started keeps its time, and beats after it are spaced at the new tempo. The playhead is
  read off the same clock.
- **Beats, not seconds, in the plan.** Beats are counted from Play, the count-in first. A *pass*
  is the range `loopRange` gives (everything for Off and All, the bars From to To for Bars); it
  is read again at the start of each pass, so an edit, a changed loop or Loop switched to Off
  takes effect at the next pass, and Off ends after the pass it was switched in. A chord that
  starts before the range is played from its edge and one that runs past it is cut at it. The
  timing code never looks at what a chord is, only at beats and pitches (ADR-2).
- **How a chord sounds is `chordEvents`:** Block (all notes at once), Strum (down, the ADR-28
  spread, squeezed into an eighth note when the tempo is fast), Arpeggio (up and back down in
  eighth notes, one string at a time) or a Pattern: a string of eighth-note steps (`D` down
  stroke of the chord, `U` up stroke of its top four strings, softer, `B` the bass note, `.`
  rest) repeated from the start of the chord. Six built-in patterns (Down strums, Down and up,
  Folk, Pop, Waltz, Bass and chord) are data in `schedule.ts`; the setting names one. The pattern
  restarts with each chord rather than following the bar, so a chord of any length starts on its
  first stroke. Each stroke is cut off where the next of its kind starts (a bass note rings
  through the chord strokes), and all at the end of the chord, so chords never pile up.
- **The click** is a rendered sine blip (`renderClick`), higher on the first beat of a bar. A
  count-in is one bar of the time signature (`beatsPerBar`) of clicks and always sounds, even
  with Click off.
- **The engine gives the transport a sink,** `AudioEngine.transportSink()`: the context clock
  and calls to start chords and clicks at a time, adding to what rings (the existing play calls
  replace it). Its buffers are rendered once per pitch and reused, since a loop plays the same
  notes again and again. It returns nothing while muted, at volume 0 or before a gesture (ADR-28:
  no context then). In that case playback still runs on the wall clock with a silent sink, so a
  muted player can follow the bars; unmuting during a run takes effect at the next Play.
- **Playback plays the shapes strip's shapes.** The one place shapes are chosen is
  `ProgressionState.led` (ADR-86: the core's voice leading in the mode, window and locks the
  user set); `progressions/playback.ts` only turns its voicings into MIDI numbers, lowest string
  first (`playbackPitches`). Strip and playback cannot disagree, and changing the mode changes
  what is played from the next pass. A chord with no playable shape is silent.
- **The page state gains the playhead** (`ProgressionState.playing`, `playhead`, `loopBars`,
  `playingChord`), which the bars mark (a tint and a bar under the playing card, `aria-current`,
  the beat on the ruler, the looped bars) and the shapes and neck will follow. The bars scroll to
  keep the beat in view.
- **Settings** (`[progressions]`): `tempo` (40 to 240, default 100), `loop` (`off`, `all`,
  `bars`; default `all`), `play_as` (`block`, `strum`, `arpeggio`, `pattern`; default `strum`),
  `pattern` (default `folk`), `count_in` and `click` (default false). The bars of a Bars loop
  are not saved: they belong to the progression on the page. Additive, as ADR-83 said.
- **Playback belongs to the progression and the page:** choosing another progression, clearing
  it, saving it under a new id or showing another page stops it. Edits of the bars do not.
- Rejected: scheduling from `setTimeout`s (a late timer is a late note, and drift adds up);
  `AudioWorklet` or `ConstantSourceNode` clocks (more code, the context clock is enough);
  adding seconds as it goes (drift); swing and a separate bass part (out of scope, later).

**Consequences.**
- A note's end is a gain fade at its duration, so a chord ending at a loop point is cut cleanly
  rather than ringing into the next pass.
- Tempo is in beats of the time signature's upper number, so a bar of 6/8 is six beats and the
  ruler ticks and the click agree.
- Latency of the output device is not compensated: the playhead leads the sound by the device's
  latency (typically a few milliseconds to a few tens).
