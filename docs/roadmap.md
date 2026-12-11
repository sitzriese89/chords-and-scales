# Roadmap

Where Chords & Scales is going, in order. Each item is a GitHub issue; milestones group them.
What the app does is in [SPEC.md](../SPEC.md); design decisions are in [ADR.md](../ADR.md); the
original idea is in [ideas.md](ideas.md).

**Audience:** a public, open-source desktop app for Windows, macOS and Linux. Each milestone
from M1 on ends in a release.

## Status

The **Status** column of every table below says what is on `main`: **Done (#PR)**, **Partly
done (#PR: what)** or **Open**. Work in review isn't listed here: `gh pr list` shows it, and
each PR names its issue with `Fixes #n`.

- The PR that finishes an item sets its row to Done in the same PR, so the status is right the
  moment it merges. A PR that finishes part of an item says which part.
- A PR opened without that update: set the row when merging it.
- **Now** in "Order of work" marks the current step; move it when a step is complete.
- New scope gets a row (and an issue) before work starts.

## Order of work

1. **M0** (alone: every other item builds on the scaffold).
2. **M1**, then release **v0.1.0** (released 2026-11-15).
3. **M2**, voicings (M2.11, M2.12) last, then release **v0.2.0** (released 2026-11-17).
4. **M3**, with M4.1 (themes) pulled forward, then release **v0.3.0** (released 2026-11-21).
5. **M4**, one item at a time (M4.2 → M4.3 → M4.4), then release **v0.4.0** (released 2026-11-21).
6. **M5**, small adjustments before the UI redesign, then release **v0.5.0** (released 2026-11-22).
7. **M6**, the UI redesign (M6.1 and M6.2, then M6.3), then release **v0.6.0**.
8. **M7**, the Scales page layout (M7.1).
9. **M8**, the UI style pass (M8.1 and M8.2, then M8.3 and M8.4).
10. **M9**, Chords page polish (M9.1 and M9.2, then M9.3).
11. **M10**, fretboard looks (M10.1 and M10.4, then M10.2 and M10.3, then M10.5, then M10.6).
12. **M11**, Chords page looks (M11.1 and M11.2, then M11.3 and M11.4, then M11.5, then M11.6).
13. **M12**, the progressions core (waves below). Nothing to see in the app yet, so it is released with M13.
14. **M13**, the Progressions page, then release **v0.10.0**. **Now**
15. **M14**, the circle of fifths (M14.1 may start during M13), then release **v0.11.0**.
16. Next scope: not planned yet. New items get a row and an issue before work starts.

Items whose dependencies are done can run in parallel. The coordinator groups them into waves
of issues that don't touch the same files (`implement` skill). Suggested waves from the
dependencies alone are listed under each milestone.

## M0 · Foundation

A workspace that builds, tests and runs in the browser and in Tauri, with CI on every PR.

| Item | Issue | Depends on | Status |
|---|---|---|---|
| M0.1 Workspace scaffold and CI | [#1][1] |  | Done (#34) |

## M1 · Scales on the fretboard (v1)

Any scale, any tuning, 4–9 strings, on a fretboard and as tab. First public release.

| Item | Issue | Depends on | Status |
|---|---|---|---|
| M1.1 Pitch, interval and note-spelling model | [#2][2] | M0.1 | Done (#36) |
| M1.2 Scale catalog in TOML | [#3][3] | M1.1 | Done (#41) |
| M1.3 Tunings and fretboard mapping | [#4][4] | M1.1 | Done (#42) |
| M1.4 Scale positions: fret window and 3-notes-per-string | [#5][5] | M1.2, M1.3 | Done (#43) |
| M1.5 Fretboard SVG component | [#6][6] | M0.1 | Done (#39) |
| M1.6 Theme tokens, light and dark | [#7][7] | M0.1 | Done (#40) |
| M1.7 Storage: settings, last view and user files | [#8][8] | M0.1 | Done (#38) |
| M1.8 Scale explorer view | [#9][9] | M1.2, M1.3, M1.5, M1.7 | Done (#44) |
| M1.9 Instrument and tuning settings | [#10][10] | M1.3, M1.5, M1.6, M1.7 | Done (#45) |
| M1.10 Tab view | [#11][11] | M1.4, M1.8 | Done (#46) |
| M1.11 Custom scale editor | [#12][12] | M1.2, M1.7, M1.8 | Done (#47) |
| M1.12 Release workflow for Windows, macOS and Linux | [#13][13] | M0.1 | Done (#37) |

Suggested waves: (1) M1.1, M1.5, M1.6, M1.7, M1.12 → (2) M1.2, M1.3 → (3) M1.4, M1.8, M1.9 → (4) M1.10, M1.11.

## M2 · Chords (v2)

Chords from every input mode, harmonize, reverse lookup, audio, then generated voicings.

| Item | Issue | Depends on | Status |
|---|---|---|---|
| M2.1 Chord catalog in TOML | [#14][14] | M1.2 | Done (#50) |
| M2.2 Chord symbol parser and formatter | [#15][15] | M2.1 | Done (#53) |
| M2.3 Harmonize | [#16][16] | M2.1 | Done (#52) |
| M2.4 Reverse lookup and scale finder | [#17][17] | M2.1, M1.2 | Done (#54) |
| M2.5 Chord panel with chord-over-scale overlay | [#18][18] | M2.1, M1.8 | Done (#55) |
| M2.6 Chord symbol input and display style | [#19][19] | M2.2, M2.5 | Done (#58) |
| M2.7 Harmonize view | [#20][20] | M2.3, M2.5 | Done (#57) |
| M2.8 Reverse lookup on the fretboard | [#21][21] | M2.4, M2.5 | Done (#64) |
| M2.9 Custom chord editor | [#22][22] | M2.1, M1.11 | Done (#61) |
| M2.10 Audio playback | [#23][23] | M1.8 | Done (#51) |
| M2.11 Voicing generator | [#24][24] | M2.1, M1.3 | Done (#59) |
| M2.12 Chord diagrams and voicing browser | [#25][25] | M2.11, M2.5 | Done (#60) |

Suggested waves: (1) M2.1 → (2) M2.2, M2.3, M2.4, M2.5, M2.10, M2.11 → (3) M2.6, M2.7, M2.8, M2.9, M2.12.

## M3 · Moods and random (v3)

Filter by mood tags derived from interval rules; random picks that respect filters.

| Item | Issue | Depends on | Status |
|---|---|---|---|
| M3.1 Mood tag rules engine | [#26][26] | M2.1 | Done (#66) |
| M3.2 Tag filters | [#27][27] | M3.1, M2.5, M1.7 | Done (#68) |
| M3.3 Random scale or chord | [#28][28] | M3.2 | Done (#69) |

Suggested waves: (1) M3.1 → (2) M3.2 → (3) M3.3.

## M4 · Export and themes (v4)

Collect scales and chords on a themed sheet and export it to PDF, PNG, SVG or HTML.

| Item | Issue | Depends on | Status |
|---|---|---|---|
| M4.1 Theme system and theme picker | [#29][29] | M1.6 | Done (#67) |
| M4.2 Export sheet builder | [#30][30] | M4.1, M2.5, M1.10 | Done (#73) |
| M4.3 Export to SVG and standalone HTML | [#31][31] | M4.2 | Done (#74) |
| M4.4 Export to PNG and PDF | [#32][32] | M4.2, M4.3 | Done (#75) |

Suggested waves: (1) M4.1 → (2) M4.2 → (3) M4.3 → (4) M4.4. PNG rasterizes M4.3's standalone
SVG, and both rework the same save path (`user_files.rs`, `files.ts`), so M4.4 follows M4.3.

## M5 · Adjustments (v5)

Small adjustments before the UI redesign.

| Item | Issue | Depends on | Status |
|---|---|---|---|
| M5.1 Root picker as a dropdown of all 17 note names | [#81][81] |  | Done (#87) |
| M5.2 Collapsible scale picker and settings panels | [#82][82] |  | Done (#90) |
| M5.3 Start fret for chord voicings | [#83][83] |  | Done (#88) |
| M5.4 Horizontal chord diagrams with the lowest fret number | [#84][84] | M5.3 | Done (#91) |
| M5.5 Built-in themes: Catppuccin, Dracula, Nord, Atom One | [#85][85] |  | Done (#89) |

Suggested waves: (1) M5.1, M5.3, M5.5 → (2) M5.2, M5.4. M5.2 and M5.3 both add settings
fields, and M5.3 and M5.4 both change `VoicingBrowser.svelte`, so each pair is split.

## M6 · Redesign (v6)

Scales, Chords and Sheet pages under one toolbar; the pickers in a drawer, the instrument in the
toolbar, Sound and Appearance in a Settings dialog (ADR-51, prototype variant C3 on branch
`prototype/redesign`).

| Item | Issue | Depends on | Status |
|---|---|---|---|
| M6.1 App shell: pages, toolbar, scale picker drawer, Settings dialog | [#94][94] |  | Done (#99) |
| M6.2 Scales page: Harmonize and Select notes in one row | [#95][95] |  | Done (#98) |
| M6.3 Chords page: chord picker drawer, full-width shapes, no chord on the neck | [#96][96] | M6.1, M6.2 | Done (#100) |

Suggested waves: (1) M6.1, M6.2 → (2) M6.3. M6.1 owns `App.svelte` and the settings, M6.2
`ScaleExplorer.svelte`; M6.3 changes both, so it waits.

## M7 · Scales page layout

The Scales page with the neck first: one summary row, the neck, the tools under it, then the
tab (ADR-55, Scales page mockup layout B · Neck first).

| Item | Issue | Depends on | Status |
|---|---|---|---|
| M7.1 Scales page: neck first | [#102][102] |  | Done (#103) |

## M8 · UI style pass

Shared control styles, distinct page tabs, joined segmented toggles and a type scale for
labels; a roomier neck whose out-of-position notes are hollow rings; the tool row docked under
the neck, the tab in a card, a footer and a chord grid that fills the width; empty states
(ADR-56, prototype variant B with variant C's neck on branch `prototype/style-pass`).

| Item | Issue | Depends on | Status |
|---|---|---|---|
| M8.1 Shared control styles, page tabs, segmented toggles, label type scale | [#104][104] |  | Done (#109) |
| M8.2 Roomier neck, out-of-position notes as hollow rings | [#105][105] |  | Done (#110) |
| M8.3 Tool row under the neck, tab card, footer, chord grid fills the width | [#106][106] | M8.1 | Done (#111) |
| M8.4 Empty states on Chords and Sheet | [#107][107] | M8.1 | Done (#112) |

Suggested waves: (1) M8.1, M8.2 → (2) M8.3, M8.4. M8.1 restyles the controls in every
component, so the items that change those components wait; M8.2 owns `lib/fretboard`.

## M9 · Chords page polish

A clearer hierarchy on the Chords page: the chord as the page's headline with its tags as
chips, the voicing constraints as one toolbar, chord diagrams whose barre, fret number and
open/muted markers read at a glance, and voicing cards that fill with their diagram, show the
chosen shape plainly and name each shape.

| Item | Issue | Depends on | Status |
|---|---|---|---|
| M9.1 Chord heading, tag chips, voicing toolbar | [#115][115] |  | Done (#114) |
| M9.2 Clearer chord diagrams: barre, fret number, open/muted markers | [#116][116] |  | Done (#119) |
| M9.3 Voicing cards: size, chosen state, shape footer | [#117][117] | M9.1 | Done (#120) |

Suggested waves: (1) M9.1, M9.2 → (2) M9.3. M9.2 owns `ChordDiagram.svelte` and `diagram.ts`
(the sheet draws them too); M9.1 and M9.3 both change `VoicingBrowser.svelte`.

## M10 · Fretboard looks

The neck's style as settings the user combines: notes coloured by degree, dots or tiles, four
styles for the notes outside the position, three boards, and the position marked by a shape,
ribbons, a bracket, a spotlight or finger lanes; the scale's legend and the tab in the same
colours (ADR-61, chosen from mock-ups).

| Item | Issue | Depends on | Status |
|---|---|---|---|
| M10.1 Colour by degree, note and outside-note styles, settings and sheet | [#121][121] |  | Done (#129) |
| M10.2 Polished, clean and classic boards | [#122][122] | M10.1 | Done (#131) |
| M10.3 Coloured scale legend and tab | [#123][123] | M10.1 | Done (#130) |
| M10.4 Fingers for scale positions in the core | [#124][124] |  | Done (#128) |
| M10.5 Marking the position: shape, ribbons, bracket, spotlight | [#125][125] | M10.1, M10.2 | Done (#134) |
| M10.6 Finger lanes | [#126][126] | M10.4, M10.5 | Done (#135) |
| M10.7 SVG and PNG exports hold a tab wider than the sheet (fix) | [#132][132] |  | Done (#133) |

Suggested waves: (1) M10.1, M10.4 → (2) M10.2, M10.3 → (3) M10.5 → (4) M10.6. M10.1, M10.2,
M10.5 and M10.6 all change `Fretboard.svelte` and the settings schema, so they run one after
another; M10.4 is core only and M10.3 stays in the legend and the tab. M10.7, an export fix, is
independent.

## M11 · Chords page looks

The Chords page in the fretboard's look: the chord's notes as coloured chips, diagrams that follow
the look and name their open strings, a neck with the chosen shape marked, the chosen shape in a
panel beside the grid, and finger numbers from the core (ADR-68, layout B of the mock-ups).

| Item | Issue | Depends on | Status |
|---|---|---|---|
| M11.1 Degree and finger for every note of a voicing in the core | [#138][138] |  | Done (#145) |
| M11.2 Heading card, coloured chord notes, view controls, constraints strip | [#139][139] |  | Done (#146) |
| M11.3 Chord diagrams follow the fretboard look | [#140][140] | M11.1 | Done (#169) |
| M11.4 A neck with the chosen shape marked | [#141][141] | M11.2 | Done (#168) |
| M11.5 The chosen shape in a panel beside the grid | [#142][142] | M11.3, M11.4 | Done (#170) |
| M11.6 Finger numbers on chord shapes | [#143][143] | M11.1, M11.3, M11.4, M11.5 | Done (#171) |

Suggested waves: (1) M11.1, M11.2 → (2) M11.3, M11.4 → (3) M11.5 → (4) M11.6. M11.3 owns the diagram
and the sheet's voicing items, M11.4 the page's card and neck; M11.5 and M11.6 change what both
leave.

## M12 · Progressions core

The music behind progressions and the circle, in the core: spelling by key, the progression model with Roman numerals and Nashville numbers, built-in progressions, analysis, voice leading, suggestions, key relationships and the capo helper (ADR-71, ADR-72).

| Item | Issue | Depends on | Status |
|---|---|---|---|
| M12.1 Spelling by key in the core | [#147][147] |  | Done (#172) |
| M12.2 Progression model, Roman numerals, Nashville numbers, transpose | [#148][148] | M12.1 | Done (#174) |
| M12.3 Built-in progressions in TOML | [#149][149] | M12.2 | Done (#175) |
| M12.4 Harmonic analysis of a progression | [#150][150] | M12.2 | Done (#177) |
| M12.5 Voice leading across a progression | [#151][151] | M12.2 | Done (#176) |
| M12.6 Substitutions, next chords and chord-scales | [#152][152] | M12.4 | Done (#179) |
| M12.7 Key relationships for the circle of fifths | [#153][153] | M12.1 | Done (#173) |
| M12.8 Capo helper in the core | [#154][154] | M12.5 | Done (#178) |

Suggested waves: (1) M12.1 → (2) M12.2, M12.7 → (3) M12.3, M12.4, M12.5 → (4) M12.6, M12.8. M12.3–M12.6 and M12.8 all add to `crates/theory/src/progressions`, in files of their own; the WASM module `progressions.rs` is shared, so merge in order and rebase.

## M13 · Progressions page

The Progressions page in layout A of the mock-ups: heading card with the playback row, bars, palette and suggestions, voice-led shapes, a neck, the capo helper and the sheet (ADR-71).

| Item | Issue | Depends on | Status |
|---|---|---|---|
| M13.1 Progressions page: tab, heading card, progressions.toml, Choose progression drawer | [#155][155] | M12.2, M12.3 | Done (#183) |
| M13.2 Bars: chord cards, functions, Show style, cadence brackets, editing | [#156][156] | M13.1, M12.4 | Done (#184) |
| M13.3 Playback row: tempo, loop, play-as, count-in, click | [#157][157] | M13.2 | Done (#186) |
| M13.4 Chord palette and suggestions | [#158][158] | M13.2, M12.6 | Done (#185) |
| M13.5 Shapes strip with voice leading and lock | [#159][159] | M13.2, M12.5 | Done (#187) |
| M13.6 Progression neck: now, next, notes that stay, chord-scale | [#160][160] | M13.5, M12.6 | Open |
| M13.7 Capo helper and transpose | [#161][161] | M13.1, M12.8 | Open |
| M13.8 Progression on the sheet | [#162][162] | M13.5 | Open |

Suggested waves: (1) M13.1 → (2) M13.2 → (3) M13.3, M13.4, M13.5, M13.7 → (4) M13.6, M13.8. M13.3–M13.5 and M13.7 each own a component of the page; the page layout file is shared, so keep their edits to it small.

## M14 · Circle of fifths

A Circle page, the circle as a chord picker inside Progressions, and the circle on the sheet (ADR-71, ADR-72).

| Item | Issue | Depends on | Status |
|---|---|---|---|
| M14.1 Circle of fifths page | [#163][163] | M12.7, M13.1 | Open |
| M14.2 A progression's path on the circle | [#164][164] | M14.1, M13.2 | Open |
| M14.3 Circle as a chord picker on the Progressions page | [#165][165] | M14.1, M13.4 | Open |
| M14.4 Circle on the sheet | [#166][166] | M14.2, M13.8 | Open |

Suggested waves: (1) M14.1 → (2) M14.2, M14.3 → (3) M14.4. M14.1 can start as soon as M12.7 and M13.1 are merged, in parallel with the rest of M13.

## Release gates

A milestone is released when all its items are Done, main is green, and the release workflow
(M1.12) produced installers for all three platforms that start and show the fretboard.

## How to work through it

- One issue per PR; each PR follows [CONTRIBUTING.md](../CONTRIBUTING.md) and the ground rules
  in [AGENTS.md](../AGENTS.md).
- Core items come with their own WASM bindings module, so UI items can start as soon as the
  core item they need is merged.
- UI items can be built against fixture data before the core lands (as M1.5 does).
- When a decision here changes, update this file and add or supersede an ADR.

[1]: https://github.com/sitzriese89/chords-and-scales/issues/1
[2]: https://github.com/sitzriese89/chords-and-scales/issues/2
[3]: https://github.com/sitzriese89/chords-and-scales/issues/3
[4]: https://github.com/sitzriese89/chords-and-scales/issues/4
[5]: https://github.com/sitzriese89/chords-and-scales/issues/5
[6]: https://github.com/sitzriese89/chords-and-scales/issues/6
[7]: https://github.com/sitzriese89/chords-and-scales/issues/7
[8]: https://github.com/sitzriese89/chords-and-scales/issues/8
[9]: https://github.com/sitzriese89/chords-and-scales/issues/9
[10]: https://github.com/sitzriese89/chords-and-scales/issues/10
[11]: https://github.com/sitzriese89/chords-and-scales/issues/11
[12]: https://github.com/sitzriese89/chords-and-scales/issues/12
[13]: https://github.com/sitzriese89/chords-and-scales/issues/13
[14]: https://github.com/sitzriese89/chords-and-scales/issues/14
[15]: https://github.com/sitzriese89/chords-and-scales/issues/15
[16]: https://github.com/sitzriese89/chords-and-scales/issues/16
[17]: https://github.com/sitzriese89/chords-and-scales/issues/17
[18]: https://github.com/sitzriese89/chords-and-scales/issues/18
[19]: https://github.com/sitzriese89/chords-and-scales/issues/19
[20]: https://github.com/sitzriese89/chords-and-scales/issues/20
[21]: https://github.com/sitzriese89/chords-and-scales/issues/21
[22]: https://github.com/sitzriese89/chords-and-scales/issues/22
[23]: https://github.com/sitzriese89/chords-and-scales/issues/23
[24]: https://github.com/sitzriese89/chords-and-scales/issues/24
[25]: https://github.com/sitzriese89/chords-and-scales/issues/25
[26]: https://github.com/sitzriese89/chords-and-scales/issues/26
[27]: https://github.com/sitzriese89/chords-and-scales/issues/27
[28]: https://github.com/sitzriese89/chords-and-scales/issues/28
[29]: https://github.com/sitzriese89/chords-and-scales/issues/29
[30]: https://github.com/sitzriese89/chords-and-scales/issues/30
[31]: https://github.com/sitzriese89/chords-and-scales/issues/31
[32]: https://github.com/sitzriese89/chords-and-scales/issues/32
[81]: https://github.com/sitzriese89/chords-and-scales/issues/81
[82]: https://github.com/sitzriese89/chords-and-scales/issues/82
[83]: https://github.com/sitzriese89/chords-and-scales/issues/83
[84]: https://github.com/sitzriese89/chords-and-scales/issues/84
[85]: https://github.com/sitzriese89/chords-and-scales/issues/85
[94]: https://github.com/sitzriese89/chords-and-scales/issues/94
[95]: https://github.com/sitzriese89/chords-and-scales/issues/95
[96]: https://github.com/sitzriese89/chords-and-scales/issues/96
[102]: https://github.com/sitzriese89/chords-and-scales/issues/102
[104]: https://github.com/sitzriese89/chords-and-scales/issues/104
[105]: https://github.com/sitzriese89/chords-and-scales/issues/105
[106]: https://github.com/sitzriese89/chords-and-scales/issues/106
[107]: https://github.com/sitzriese89/chords-and-scales/issues/107
[115]: https://github.com/sitzriese89/chords-and-scales/issues/115
[116]: https://github.com/sitzriese89/chords-and-scales/issues/116
[117]: https://github.com/sitzriese89/chords-and-scales/issues/117
[121]: https://github.com/sitzriese89/chords-and-scales/issues/121
[122]: https://github.com/sitzriese89/chords-and-scales/issues/122
[123]: https://github.com/sitzriese89/chords-and-scales/issues/123
[124]: https://github.com/sitzriese89/chords-and-scales/issues/124
[125]: https://github.com/sitzriese89/chords-and-scales/issues/125
[126]: https://github.com/sitzriese89/chords-and-scales/issues/126
[132]: https://github.com/sitzriese89/chords-and-scales/issues/132
[138]: https://github.com/sitzriese89/chords-and-scales/issues/138
[139]: https://github.com/sitzriese89/chords-and-scales/issues/139
[140]: https://github.com/sitzriese89/chords-and-scales/issues/140
[141]: https://github.com/sitzriese89/chords-and-scales/issues/141
[142]: https://github.com/sitzriese89/chords-and-scales/issues/142
[143]: https://github.com/sitzriese89/chords-and-scales/issues/143
[147]: https://github.com/sitzriese89/chords-and-scales/issues/147
[148]: https://github.com/sitzriese89/chords-and-scales/issues/148
[149]: https://github.com/sitzriese89/chords-and-scales/issues/149
[150]: https://github.com/sitzriese89/chords-and-scales/issues/150
[151]: https://github.com/sitzriese89/chords-and-scales/issues/151
[152]: https://github.com/sitzriese89/chords-and-scales/issues/152
[153]: https://github.com/sitzriese89/chords-and-scales/issues/153
[154]: https://github.com/sitzriese89/chords-and-scales/issues/154
[155]: https://github.com/sitzriese89/chords-and-scales/issues/155
[156]: https://github.com/sitzriese89/chords-and-scales/issues/156
[157]: https://github.com/sitzriese89/chords-and-scales/issues/157
[158]: https://github.com/sitzriese89/chords-and-scales/issues/158
[159]: https://github.com/sitzriese89/chords-and-scales/issues/159
[160]: https://github.com/sitzriese89/chords-and-scales/issues/160
[161]: https://github.com/sitzriese89/chords-and-scales/issues/161
[162]: https://github.com/sitzriese89/chords-and-scales/issues/162
[163]: https://github.com/sitzriese89/chords-and-scales/issues/163
[164]: https://github.com/sitzriese89/chords-and-scales/issues/164
[165]: https://github.com/sitzriese89/chords-and-scales/issues/165
[166]: https://github.com/sitzriese89/chords-and-scales/issues/166
