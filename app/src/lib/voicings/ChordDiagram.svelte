<!--
  @component
  A chord diagram drawn as SVG (SPEC §5.6, ADR-3, ADR-37, ADR-49, ADR-60), lying like the
  neck: one row per string, the lowest at the bottom, the nut (drawn thick) or the capo on the
  left and one column per fret to the right; left-handed the diagram is mirrored, the nut on
  the right, as the fretboard is. Just beyond the nut end of each string × marks a muted string
  and ○ an open one (the capo fret, with a capo); a dot marks each fretted note, the root as a
  square (ADR-18), and a barre is a narrow bar in the dots' colour joining them. A shape
  higher up the neck starts at its lowest fret, written under its column (`3fr`) instead of
  the nut.

  `look` is the neck's look (ADR-61, ADR-68, ADR-70): the notes' colours (by degree from the
  chord's root, from the core's `degree`), dots or tiles, and the board (polished, clean or
  classic, its marked frets by absolute fret). In a look the board reaches past the outer
  strings and every note has an edge of wood, so its colour meets the wood; with degree colours
  an open string is a ring in its note's colour with its label, square for the root. Without a
  look, or with plain dots on the classic board, it is drawn as before looks. The accessible
  name doesn't depend on the look, but for the fingers.

  With the look's `position` *Fingers* (ADR-67, ADR-74) each fretted note the core gives a
  finger has a badge with its number at its upper corner away from the nut, and the accessible
  name adds the fingering, lowest string first (`…, fingers x 3 2 0 1 0`). An open string's 0 is
  in the name only: its ○ or ring says it already. A shape without a fingering has neither.

  Presentational: it draws a `ChordVoicing` from the core as given and knows no theory. Works
  for any number of strings. Colours are the theme's fretboard and degree tokens (ADR-11).
-->
<script lang="ts">
  import { degreeColor, INLAY_OPACITY, TINT_LABEL_TOKEN, type NeckLook } from '../fretboard/look';
  import type { ChordVoicing, VoicedString } from '../theory';
  import {
    BARRE_WIDTH,
    FINGER_OUTLINE,
    FINGER_RADIUS,
    MARKER_RADIUS,
    NOTE_EDGE,
    OPEN_NOTE_STROKE,
    TILE_INNER,
    barreRect,
    boardEdges,
    diagramInlays,
    diagramSize,
    diagramWindow,
    fretLabel,
    fingerBadge,
    fingerText,
    fretX,
    growShape,
    inlayBlock,
    inlayColumn,
    isPlainDiagram,
    labelY,
    markerX,
    noteShape,
    openNoteShape,
    showsFingers,
    stringIndex,
    stringY,
    wireX,
    type DiagramShape,
  } from './diagram';

  interface Props {
    voicing: ChordVoicing;
    /** Capo fret; 0 = none. Frets are absolute (ADR-18). */
    capo?: number;
    /** Mirror the diagram: the nut on the right. */
    leftHanded?: boolean;
    /** The text in a dot; by default the chord tone (`1`, `♭7`). */
    label?: (note: VoicedString) => string;
    /** How it is drawn (ADR-68); as before looks without one. */
    look?: NeckLook;
    /** Accessible name of the diagram. */
    ariaLabel?: string;
    /** Drawn this many times its natural size; the drawing itself is the same. */
    scale?: number;
  }

  let {
    voicing,
    capo = 0,
    leftHanded = false,
    label = (note) => note.interval,
    look,
    ariaLabel = 'Chord diagram',
    scale = 1,
  }: Props = $props();

  /** Makes the gradient's id unique in the page, which holds many diagrams. */
  const uid = $props.id();

  /** In a look: the board reaches past the outer strings, every note has an edge of wood. */
  const framed = $derived(!isPlainDiagram(look));
  const byDegree = $derived(look?.noteColors === 'degree');
  const tiles = $derived(look?.notes === 'tiles');
  const board = $derived(look?.board ?? 'classic');
  const polished = $derived(board === 'polished');
  const clean = $derived(board === 'clean');

  const count = $derived(voicing.strings.length);
  const frame = $derived(diagramWindow(voicing, capo, look));
  const size = $derived(diagramSize(count, frame.frets, frame.openNotes));
  const y = (index: number) => stringY(index, count);
  const x = (fret: number) => fretX(fret, frame, leftHanded);
  const wire = (column: number) => wireX(column, frame, leftHanded);
  const edges = $derived(boardEdges(count, framed));
  const top = $derived(edges.top);
  const bottom = $derived(edges.bottom);
  /** The board's left and right edge, whichever side the nut is on. */
  const left = $derived(Math.min(wire(0), wire(frame.frets)));
  const right = $derived(Math.max(wire(0), wire(frame.frets)));
  const wires = $derived(Array.from({ length: frame.frets + 1 }, (_, i) => i));
  const rows = $derived(Array.from({ length: count }, (_, i) => i));
  /** The marked frets, on the polished and clean boards; the classic one has none, as before. */
  const inlays = $derived(board === 'classic' ? [] : diagramInlays(frame, leftHanded));

  const markers = $derived(
    voicing.strings.flatMap(
      (note, index): { index: number; kind: 'muted' | 'open'; note: VoicedString | null }[] =>
        note === null
          ? [{ index, kind: 'muted', note }]
          : note.fret === capo
            ? [{ index, kind: 'open', note }]
            : [],
    ),
  );
  const dots = $derived(
    voicing.strings.flatMap((note) =>
      note !== null && note.fret > capo
        ? [
            {
              note,
              root: note.interval === '1',
              shape: noteShape(
                x(note.fret),
                y(stringIndex(note.string, count)),
                note.interval === '1',
                tiles,
              ),
            },
          ]
        : [],
    ),
  );
  const barre = $derived(
    voicing.barre
      ? { ...barreRect(voicing.barre, count, frame, leftHanded), fret: voicing.barre.fret }
      : null,
  );
  /** With the *Fingers* mark: the shape's fingering, and a badge for every fretted finger. */
  const fingering = $derived(showsFingers(look) ? fingerText(voicing) : null);
  const badges = $derived(
    showsFingers(look)
      ? dots.flatMap(({ note }) =>
          note.finger !== null && note.finger > 0
            ? [
                {
                  note,
                  finger: note.finger,
                  ...fingerBadge(x(note.fret), y(stringIndex(note.string, count)), leftHanded),
                },
              ]
            : [],
        )
      : [],
  );
  const name = $derived(fingering === null ? ariaLabel : `${ariaLabel}, fingers ${fingering}`);
  /** The markers' x and half-size. */
  const mx = $derived(markerX(frame, leftHanded));
  const mr = MARKER_RADIUS;
  /** The nut or capo: a thick bar on the starting edge, reaching a little past it. */
  const edgeX = $derived(leftHanded ? wire(0) - 1 : wire(0) - 4);

  /** A note's colour where the stylesheet doesn't say it: by degree. */
  const fill = (note: VoicedString) => (byDegree ? degreeColor(note.degree) : undefined);

  /** Thicker towards the lowest string on the polished board, thinner on the clean one. */
  function stringWidth(index: number): number | undefined {
    if (polished) return 1 + (count > 1 ? (1 - index / (count - 1)) * 0.8 : 0);
    if (clean) return 0.8;
    return undefined;
  }
</script>

{#snippet outline(shape: DiagramShape, name: string, strokeWidth?: number)}
  {#if shape.kind === 'rect'}
    <rect
      class={name}
      x={shape.x}
      y={shape.y}
      width={shape.width}
      height={shape.height}
      rx={shape.rx}
      stroke-width={strokeWidth}
    />
  {:else}
    <circle class={name} cx={shape.cx} cy={shape.cy} r={shape.r} stroke-width={strokeWidth} />
  {/if}
{/snippet}

<svg
  class="chord-diagram"
  class:degrees={byDegree}
  class:tiles
  role="img"
  aria-label={name}
  width={size.width * scale}
  height={size.height * scale}
  viewBox="0 0 {size.width} {size.height}"
  data-start={frame.start}
  data-first-fret={frame.firstFret}
  data-board={framed ? board : undefined}
>
  <rect class="wood" x={left} y={top} width={right - left} height={bottom - top} />
  {#if polished}
    <defs>
      <linearGradient id="{uid}-shading" x1="0" y1="0" x2="0" y2="1">
        <stop class="shine" offset="0" stop-color="#ffffff" />
        <stop offset="0.45" stop-color="#ffffff" stop-opacity="0" />
        <stop offset="0.45" stop-color="#000000" stop-opacity="0" />
        <stop class="shade" offset="1" stop-color="#000000" />
      </linearGradient>
    </defs>
    <rect
      class="shading"
      fill="url(#{uid}-shading)"
      x={left}
      y={top}
      width={right - left}
      height={bottom - top}
    />
  {/if}
  {#each inlays as inlay (inlay.fret)}
    {@const opacity =
      INLAY_OPACITY[polished ? 'polished' : 'clean'][inlay.double ? 'double' : 'single']}
    {#if polished}
      <path
        class="inlay"
        data-fret={inlay.fret}
        d={inlayBlock(inlay, edges, leftHanded)}
        fill-opacity={opacity}
      />
    {:else}
      {@const column = inlayColumn(inlay)}
      <rect
        class="inlay"
        data-fret={inlay.fret}
        x={column.x}
        y={top}
        width={column.width}
        height={bottom - top}
        fill-opacity={opacity}
      />
    {/if}
  {/each}
  {#each wires as column (column)}
    <line class="fret" x1={wire(column)} x2={wire(column)} y1={top} y2={bottom} />
  {/each}
  {#each rows as index (index)}
    <line
      class="string"
      x1={left}
      x2={right}
      y1={y(index)}
      y2={y(index)}
      stroke-width={stringWidth(index)}
    />
    {#if polished && index < count / 2}
      <line
        class="winding"
        x1={left}
        x2={right}
        y1={y(index)}
        y2={y(index)}
        stroke-width={stringWidth(index)! * 0.7}
      />
    {/if}
  {/each}
  {#if frame.start !== 'fret'}
    <rect
      class={frame.start}
      x={edgeX}
      y={top - 1}
      width={5}
      height={bottom - top + 2}
      rx={polished ? 1.5 : undefined}
    />
  {/if}
  {#if frame.label !== null}
    <text
      class="fret-label"
      x={x(frame.firstFret)}
      y={labelY(count, framed)}
      text-anchor="middle"
      dominant-baseline="central">{fretLabel(frame.label)}</text
    >
  {/if}

  {#each markers as marker (marker.index)}
    {@const my = y(marker.index)}
    {#if marker.kind === 'muted'}
      <path
        class="marker"
        data-marker="muted"
        d="M{mx - mr} {my - mr}L{mx + mr} {my + mr}M{mx - mr} {my + mr}L{mx + mr} {my - mr}"
      />
    {:else if frame.openNotes && marker.note}
      {@const root = marker.note.interval === '1'}
      {@const ring = openNoteShape(mx, my, root)}
      <!-- An open string as a note: a ring in its colour, on wood, with its label. -->
      <g
        class="open-note"
        data-marker="open"
        data-string={marker.note.string}
        data-fret={marker.note.fret}
        data-role={root ? 'root' : 'tone'}
        style:--dot-fill={fill(marker.note)}
      >
        {@render outline(growShape(ring, OPEN_NOTE_STROKE / 2 + NOTE_EDGE), 'edge')}
        {@render outline(ring, 'ring', OPEN_NOTE_STROKE)}
        <text
          x={mx}
          y={my}
          text-anchor="middle"
          dominant-baseline="central"
          style:--open-label="var({TINT_LABEL_TOKEN}, #3b3326)">{label(marker.note)}</text
        >
      </g>
    {:else}
      <circle class="marker" data-marker="open" cx={mx} cy={my} r={mr} />
    {/if}
  {/each}

  {#if barre}
    {#if framed}
      <rect
        class="barre-edge"
        x={barre.x - NOTE_EDGE}
        y={barre.y}
        width={barre.width + 2 * NOTE_EDGE}
        height={barre.height}
        rx={BARRE_WIDTH / 2 + NOTE_EDGE}
      />
    {/if}
    <rect
      class="barre"
      data-fret={barre.fret}
      x={barre.x}
      y={barre.y}
      width={barre.width}
      height={barre.height}
      rx={BARRE_WIDTH / 2}
    />
  {/if}

  {#if framed}
    <!-- Every edge before every note, so a neighbour's edge never cuts into a note. -->
    {#each dots as { note, shape } (note.string)}
      {@render outline(growShape(shape, NOTE_EDGE), 'edge')}
    {/each}
  {/if}
  {#each dots as { note, root, shape } (note.string)}
    <g
      class="dot"
      data-string={note.string}
      data-fret={note.fret}
      data-role={root ? 'root' : 'tone'}
      style:--dot-fill={fill(note)}
    >
      {@render outline(shape, 'shape')}
      {#if tiles && root}
        {@render outline(growShape(shape, -TILE_INNER), 'inner')}
      {/if}
      <text
        x={x(note.fret)}
        y={y(stringIndex(note.string, count))}
        text-anchor="middle"
        dominant-baseline="central">{label(note)}</text
      >
    </g>
  {/each}

  {#if badges.length > 0}
    <!-- Last, over the notes' rims and the wires; the name says the fingers. -->
    <g class="fingers" aria-hidden="true">
      {#each badges as badge (badge.note.string)}
        <g class="finger" data-string={badge.note.string} data-fret={badge.note.fret}>
          <circle cx={badge.x} cy={badge.y} r={FINGER_RADIUS} stroke-width={FINGER_OUTLINE} />
          <text x={badge.x} y={badge.y} text-anchor="middle" dominant-baseline="central"
            >{badge.finger}</text
          >
        </g>
      {/each}
    </g>
  {/if}
</svg>

<style>
  .chord-diagram {
    display: block;
    font-family: inherit;
  }

  .wood,
  .edge,
  .barre-edge {
    fill: var(--fretboard-wood, #ecdcbc);
  }

  /*
   * The polished board's light, as on the neck (ADR-63): it only lightens the wood in a light
   * scheme and only darkens it in a dark one. Set on whatever carries a scheme: the sheet has its
   * own inside the app's.
   */
  :global([data-scheme='light']) {
    --board-shine: 0.5;
    --board-shade: 0;
  }

  :global([data-scheme='dark']) {
    --board-shine: 0;
    --board-shade: 0.5;
  }

  .shine {
    stop-opacity: var(--board-shine, 0);
  }

  .shade {
    stop-opacity: var(--board-shade, 0);
  }

  .inlay {
    fill: var(--fretboard-inlay, #c8b088);
  }

  .fret {
    stroke: var(--fretboard-fret, #7d7364);
    stroke-width: 1.5;
  }

  [data-board='polished'] .fret {
    stroke-width: 2.25;
  }

  [data-board='clean'] .fret {
    stroke-width: 1;
  }

  .string {
    stroke: var(--fretboard-string, #5e554b);
    stroke-width: 1;
  }

  .winding {
    stroke: var(--fretboard-wood, #ecdcbc);
    stroke-opacity: 0.55;
    stroke-dasharray: 1 2;
  }

  .nut {
    fill: var(--fretboard-nut, #3b332b);
  }

  .capo {
    fill: var(--fretboard-capo, #2b2724);
  }

  /* The fret number and the markers stand beside the board, on the page: text colour. */
  .fret-label {
    fill: var(--text, #1d1c1a);
    font-size: 12px;
    font-weight: 600;
  }

  .marker {
    fill: none;
    stroke: var(--text, #1d1c1a);
    stroke-width: 1.6;
    stroke-linecap: round;
  }

  /*
   * The dots' colour, thinner than the nut: it joins its dots without hiding them, and isn't
   * taken for the nut or the capo next to it (ADR-60).
   */
  .barre {
    fill: var(--fretboard-dot, #2e4057);
  }

  .dot .shape {
    fill: var(--dot-fill, var(--fretboard-dot, #2e4057));
  }

  .dot[data-role='root'] .shape {
    fill: var(--dot-fill, var(--fretboard-root, #c5365f));
  }

  .dot text {
    fill: var(--fretboard-dot-text, #ffffff);
    font-size: 8px;
    font-weight: 600;
  }

  .dot[data-role='root'] text {
    fill: var(--fretboard-root-text, #ffffff);
  }

  .tiles .dot text {
    font-size: 8.5px;
    font-weight: 700;
  }

  /* The root's tile: square, with an outline inside it. */
  .inner {
    fill: none;
    stroke: var(--fretboard-root-text, #ffffff);
    stroke-width: 1.25;
  }

  /* --fretboard-dot-text is the label colour on every --degree-* colour, the root's included. */
  .degrees .dot[data-role='root'] text {
    fill: var(--fretboard-dot-text, #ffffff);
  }

  .degrees .inner {
    stroke: var(--fretboard-dot-text, #ffffff);
  }

  .open-note .ring {
    fill: none;
    stroke: var(--dot-fill);
  }

  /* A finger's badge, as on the neck (ADR-67): the nut's colour, its number in the wood's. */
  .finger circle {
    fill: var(--fretboard-nut, #3b332b);
    stroke: var(--fretboard-wood, #ecdcbc);
  }

  .finger text {
    fill: var(--fretboard-wood, #ecdcbc);
    font-size: 6.5px;
    font-weight: 700;
  }

  /* On the wood inside the ring: the colour of a tint's label on the neck (ADR-61). */
  .open-note text {
    fill: var(--open-label);
    font-size: 8px;
    font-weight: 600;
  }
</style>
