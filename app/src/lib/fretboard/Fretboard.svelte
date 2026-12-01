<!--
  @component
  A horizontal fretboard drawn as SVG (ADR-3). Presentational: it draws the dots it is given
  and reports which position was activated; it knows no music theory.

  - Strings are numbered from 1 = the highest-pitched string, drawn at the top, to `strings` =
    the lowest, drawn at the bottom. Dots use the same numbering.
  - Frets are absolute: 0 is the open string (drawn left of the nut, right of it when
    left-handed). With a capo, frets below it are shaded and not playable; the capo fret holds
    the "open" notes.
  - Fret spacing is realistic (each fret 2^(1/12) narrower than the one before). The drawing
    scales to the width of its container.
  - Every playable position is a cell of an ARIA grid with one tab stop: arrow keys move
    (left/right follow the drawing, so they are mirrored when left-handed), Home/End jump to
    the first/last fret, Enter or Space activate. Click activates too. Each cell has a name
    such as "String 2, fret 5, C, root".
  - `look` is how the neck is drawn (ADR-61, `look.ts`): the notes' colours, dots or tiles, the
    style of `dim` dots, the notes outside the position, and the board behind them (ADR-63).
    Without one it is the classic look: plain dots, `dim` dots as small grey rings without a
    label, a flat board with inlay dots. The names of the cells don't
    depend on these: a `dim` dot's still gives the note and "dimmed" (ADR-56).
  - `mark` is the position to play (ADR-65): the frets of each string and a label, from the
    caller. How it is marked is the look's `position`; without a mark, or with `none`, the
    drawing has no room for one and is the same as ever. Decoration only: the names of the cells
    don't change, except that `fingers` adds the mark's fingers to them ("finger 2", ADR-67).
  - `selected` positions get a ring around their dot (around the empty position if there is
    none), the shape of the dot, and "selected" in their name: the notes picked for reverse
    lookup (ADR-38).
  - Colours come from the theme tokens `--fretboard-*` and `--degree-0` … `--degree-11`
    (ADR-11), with light-theme fallbacks.
-->
<script lang="ts">
  import { BADGE_OUTLINE, BADGE_RADIUS, badgeCenter, fingerTint } from './fingers';
  import { CAPO_GAP, INLAY_RADIUS, STRING_GAP, capoWidth, fretboardLayout } from './geometry';
  import {
    CLASSIC_LOOK,
    FINGER_TINTS,
    INLAY_OPACITY,
    MARK_TINT,
    OUTSIDE_TINT,
    RIBBON_OPACITY,
    TINT_LABEL_TOKEN,
    VEIL_OPACITY,
    type NeckLook,
  } from './look';
  import { bracket, fretRange, outlinePath, playableStrings, ribbons } from './mark';
  import {
    degreeIndex,
    edgeShape,
    inlayBlock,
    inlayColumn,
    innerShape,
    isRootNote,
    noteShape,
    selectionShape,
    selectionWood,
    type Shape,
  } from './shapes';
  import type { FretboardDot, FretPosition, MarkedPosition } from './types';

  interface Props {
    /** Number of strings (4–9 in the app). */
    strings: number;
    /** Number of frets (12–27 in the app). */
    frets: number;
    /** Capo fret; 0 = no capo. */
    capo?: number;
    /**
     * Notes to show. Dots outside the neck or below the capo are not drawn; of two dots on one
     * position, the last wins.
     */
    dots?: FretboardDot[];
    /** Positions marked as selected, with a ring; positions off the neck are not drawn. */
    selected?: FretPosition[];
    /** Mirror the neck: nut on the right. */
    leftHanded?: boolean;
    /** How the neck is drawn (ADR-61); the classic look without one. */
    look?: NeckLook;
    /** The position to mark, in the look's `position` style; nothing off the neck is marked. */
    mark?: MarkedPosition | null;
    /** Width of the neck in drawing units, for a drawing of a few frets that stays readable. */
    neckWidth?: number;
    /** Accessible name of the whole fretboard. */
    ariaLabel?: string;
    /** Called when a position is clicked or activated with Enter/Space. */
    onactivate?: (position: FretPosition) => void;
  }

  let {
    strings,
    frets,
    capo = 0,
    dots = [],
    selected = [],
    leftHanded = false,
    look: chosenLook = CLASSIC_LOOK,
    mark = null,
    neckWidth,
    ariaLabel = 'Fretboard',
    onactivate,
  }: Props = $props();

  /** Makes the ids of this drawing unique in the page, which holds several necks. */
  const uid = $props.id();

  // Fallbacks for the degree palette until the theme defines it (ADR-11).
  const DEGREE_FALLBACKS = [
    '#c0392b',
    '#7d3c98',
    '#d35400',
    '#1f618d',
    '#1e8449',
    '#9a7d0a',
    '#6c3483',
    '#117a65',
    '#a04000',
    '#2874a6',
    '#7e5109',
    '#922b21',
  ];

  const stringCount = $derived(Math.max(1, Math.floor(strings)));
  const fretCount = $derived(Math.max(1, Math.floor(frets)));
  const capoFret = $derived(Math.min(Math.max(0, Math.floor(capo)), fretCount - 1));
  /** The marked frets of each string; none without a mark. */
  const runs = $derived(
    mark && chosenLook.position !== 'none'
      ? playableStrings(mark, { strings: stringCount, frets: fretCount, capo: capoFret })
      : [],
  );
  const marked = $derived(runs.length > 0);
  /** The look as drawn: its `position` is `none` unless there is something to mark. */
  const look = $derived<NeckLook>(marked ? chosenLook : { ...chosenLook, position: 'none' });
  const layout = $derived(
    fretboardLayout({ strings: stringCount, frets: fretCount, leftHanded, neckWidth, marked }),
  );
  const range = $derived(marked ? fretRange(runs) : null);
  const outlined = $derived(look.position === 'shape' || look.position === 'spotlight');
  const markOutline = $derived(outlined ? outlinePath(runs, layout) : '');
  const markBracket = $derived(mark && marked ? bracket(runs, mark.label, layout) : null);
  const markRibbons = $derived(look.position === 'ribbons' ? ribbons(runs, layout) : []);
  const isMarkedFret = (fret: number) =>
    range !== null && fret >= range.first && fret <= range.last;
  /** Marked frets without an inlay, which have a number only then. */
  const extraNumbers = $derived.by(() => {
    const inlaid = new Set(layout.inlays.map((inlay) => inlay.fret));
    return fretWires.filter((fret) => isMarkedFret(fret) && !inlaid.has(fret));
  });

  const fretWires = $derived(Array.from({ length: fretCount }, (_, i) => i + 1));
  const stringNumbers = $derived(Array.from({ length: stringCount }, (_, i) => i + 1));
  /** Playable frets, low to high. */
  const playableFrets = $derived(
    Array.from({ length: fretCount - capoFret + 1 }, (_, i) => capoFret + i),
  );

  const key = (string: number, fret: number) => `${string}:${fret}`;
  const inRange = (p: FretPosition) =>
    p.string >= 1 && p.string <= stringCount && p.fret >= capoFret && p.fret <= fretCount;

  const visibleDots = $derived(dots.filter(inRange));
  const dotAt = $derived(new Map(visibleDots.map((d) => [key(d.string, d.fret), d])));
  // One dot per position; for duplicates the last one wins.
  const drawnDots = $derived([...dotAt.values()]);
  /**
   * The notes drawn before the mark: the ones outside the position. Grey rings aren't among them
   * under a veil, because they are faint already (ADR-65).
   */
  const dotsBehind = $derived(
    marked && !(look.position === 'spotlight' && look.outside === 'grey')
      ? drawnDots.filter((dot) => dot.role === 'dim')
      : [],
  );
  const dotsInFront = $derived(
    dotsBehind.length > 0 ? drawnDots.filter((dot) => dot.role !== 'dim') : drawnDots,
  );
  const selectedAt = $derived(
    new Map(selected.filter(inRange).map((p) => [key(p.string, p.fret), p])),
  );
  /** The fingers shown, by position: those of the drawn notes in the marked position. */
  const fingerAt = $derived(
    new Map(
      (look.position === 'fingers' ? (mark?.fingers ?? []) : []).flatMap(
        ({ string, fret, finger }): [string, { dot: FretboardDot; finger: number }][] => {
          const dot = dotAt.get(key(string, fret));
          if (finger === null || !dot || dot.role === 'dim') return [];
          return [[key(string, fret), { dot, finger }]];
        },
      ),
    ),
  );
  const fingers = $derived([...fingerAt.values()]);
  /** An open string is played by no finger, so it has no tint. */
  const fingerTints = $derived(
    fingers.flatMap(({ dot, finger }) => {
      if (finger === 0) return [];
      const ring = selectedAt.has(key(dot.string, dot.fret))
        ? selectionShape(dot, dot, look, layout, capoFret)
        : null;
      return [{ dot, finger, ring }];
    }),
  );
  const byDegree = $derived(look.noteColors === 'degree');
  const polished = $derived(look.board === 'polished');
  const clean = $derived(look.board === 'clean');
  const boardHeight = $derived(layout.boardBottom - layout.boardTop);
  /** The ends of the strings. */
  const stringEnds = $derived.by(() => {
    const open = layout.fretSpan(0);
    return {
      x1: Math.min(open.x, layout.board.x) + 2,
      x2: Math.max(open.x + open.width, layout.board.x + layout.board.width) - 2,
    };
  });

  /** Thicker towards the lowest string. */
  function stringWidth(s: number): number {
    const width = 1 + (stringCount > 1 ? ((s - 1) / (stringCount - 1)) * 1.8 : 0);
    return clean ? width * 0.8 : width;
  }

  function inlayOpacity(fret: number): number | undefined {
    if (look.board === 'classic') return undefined;
    return INLAY_OPACITY[look.board][fret % 12 === 0 ? 'double' : 'single'];
  }

  function clamp(p: FretPosition): FretPosition {
    return {
      string: Math.min(Math.max(1, p.string), stringCount),
      fret: Math.min(Math.max(capoFret, p.fret), fretCount),
    };
  }

  // The cell that holds the grid's single tab stop. Until the user moves it, it starts on the
  // first root (or the first dot).
  let chosen = $state<FretPosition | null>(null);
  const active = $derived(
    clamp(
      chosen ??
        visibleDots.find((d) => d.role === 'root') ??
        visibleDots[0] ?? { string: 1, fret: capoFret },
    ),
  );

  let svg: SVGSVGElement | undefined = $state();

  function cellName(string: number, fret: number): string {
    const parts = [`String ${string}`, fret === 0 ? 'open' : `fret ${fret}`];
    const dot = dotAt.get(key(string, fret));
    if (dot) {
      if (dot.label) parts.push(dot.label);
      if (dot.role === 'root') parts.push('root');
      else if (dot.role === 'dim') parts.push('dimmed');
      else if (!dot.label) parts.push('note');
    }
    const finger = fingerAt.get(key(string, fret))?.finger;
    if (finger) parts.push(`finger ${finger}`);
    // On the capo's fret; at the nut the name says it already.
    else if (finger === 0 && fret > 0) parts.push('open');
    if (selectedAt.has(key(string, fret))) parts.push('selected');
    return parts.join(', ');
  }

  function activate(string: number, fret: number) {
    chosen = { string, fret };
    onactivate?.({ string, fret });
  }

  function moveTo(p: FretPosition) {
    chosen = clamp(p);
    const { string, fret } = chosen;
    svg?.querySelector<SVGElement>(`[data-cell="${key(string, fret)}"]`)?.focus();
  }

  function onkeydown(event: KeyboardEvent, string: number, fret: number) {
    const right = leftHanded ? -1 : 1;
    switch (event.key) {
      case 'ArrowRight':
        moveTo({ string, fret: fret + right });
        break;
      case 'ArrowLeft':
        moveTo({ string, fret: fret - right });
        break;
      case 'ArrowUp':
        moveTo({ string: string - 1, fret });
        break;
      case 'ArrowDown':
        moveTo({ string: string + 1, fret });
        break;
      case 'Home':
        moveTo({ string, fret: capoFret });
        break;
      case 'End':
        moveTo({ string, fret: fretCount });
        break;
      case 'Enter':
      case ' ':
        activate(string, fret);
        break;
      default:
        return;
    }
    event.preventDefault();
  }

  function noteColor(dot: FretboardDot): string {
    if (byDegree) {
      const degree = degreeIndex(dot);
      return `var(--degree-${degree}, ${DEGREE_FALLBACKS[degree]})`;
    }
    return isRootNote(dot) ? 'var(--fretboard-root, #c0392b)' : 'var(--fretboard-dot, #2f3e57)';
  }

  /** The note's colour where the stylesheet doesn't already say it: by degree, or outside. */
  function dotFill(dot: FretboardDot): string | undefined {
    const outside = dot.role === 'dim';
    if (outside && look.outside === 'grey') return undefined;
    return byDegree || outside ? noteColor(dot) : undefined;
  }

  /** The colour of the note there; a ribbon takes nothing from a fret without one. */
  function ribbonColor(string: number, fret: number): string {
    const dot = dotAt.get(key(string, fret));
    return dot ? noteColor(dot) : 'var(--fretboard-wood, #ead7b7)';
  }

  /** Dimmed notes have a label only in the style that says so. */
  const labelled = (dot: FretboardDot) =>
    dot.label !== '' && (dot.role !== 'dim' || look.outside === 'labels');

  const capoShade = $derived(
    capoFret > 0
      ? (() => {
          const open = layout.fretSpan(0);
          const last = layout.fretSpan(capoFret - 1);
          const left = Math.min(open.x, last.x);
          const right = Math.max(open.x + open.width, last.x + last.width);
          return { x: left, width: right - left };
        })()
      : null,
  );
  const capoBar = $derived(
    capoFret > 0
      ? (() => {
          const span = layout.fretSpan(capoFret);
          const w = capoWidth(span.width);
          // Just behind the fret wire, like a real capo.
          return {
            x: leftHanded ? span.x + CAPO_GAP : span.x + span.width - w - CAPO_GAP,
            width: w,
          };
        })()
      : null,
  );
</script>

{#snippet outline(shape: Shape, name: string, opacity?: number, at?: FretPosition)}
  {#if shape.kind === 'rect'}
    <rect
      class={name}
      data-string={at?.string}
      data-fret={at?.fret}
      x={shape.x}
      y={shape.y}
      width={shape.width}
      height={shape.height}
      rx={shape.rx}
      fill-opacity={opacity}
    />
  {:else}
    <circle
      class={name}
      data-string={at?.string}
      data-fret={at?.fret}
      cx={shape.cx}
      cy={shape.cy}
      r={shape.r}
      fill-opacity={opacity}
    />
  {/if}
{/snippet}

{#snippet note(dot: FretboardDot)}
  {@const cx = layout.fretCenterX(dot.fret)}
  {@const cy = layout.stringY(dot.string)}
  {@const shape = noteShape(dot, look, layout, capoFret)}
  {@const edge = edgeShape(dot, shape, look)}
  {@const outside = dot.role === 'dim' ? look.outside : null}
  {@const tile = !outside && look.notes === 'tiles'}
  <g
    class={['dot', dot.role, outside, tile && 'tile']}
    data-string={dot.string}
    data-fret={dot.fret}
    data-role={dot.role}
    style:--dot-fill={dotFill(dot)}
  >
    {#if edge}
      {@render outline(edge, 'edge')}
    {/if}
    {@render outline(shape, 'shape', outside === 'labels' ? OUTSIDE_TINT : undefined)}
    {#if tile && dot.role === 'root'}
      {@render outline(innerShape(shape), 'inner')}
    {/if}
    {#if labelled(dot)}
      <text
        class="label"
        x={cx}
        y={cy}
        style:--dot-label={outside ? `var(${TINT_LABEL_TOKEN}, #3b3326)` : undefined}
        >{dot.label}</text
      >
    {/if}
  </g>
{/snippet}

<svg
  bind:this={svg}
  class="fretboard"
  class:degrees={byDegree}
  class:polished
  class:clean
  class:marked
  viewBox="0 0 {layout.width} {layout.height}"
  width="100%"
  role="grid"
  aria-label={ariaLabel}
  aria-rowcount={stringCount}
  aria-colcount={fretCount - capoFret + 1}
  style:--label-size="{(layout.dotRadius * 0.95).toFixed(2)}px"
  style:--tile-label-size={look.notes === 'tiles'
    ? `${(layout.dotRadius * 1.1).toFixed(2)}px`
    : undefined}
>
  <rect
    class="board"
    x={layout.board.x}
    y={layout.boardTop}
    width={layout.board.width}
    height={layout.boardBottom - layout.boardTop}
  />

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
      x={layout.board.x}
      y={layout.boardTop}
      width={layout.board.width}
      height={boardHeight}
    />
  {/if}

  {#each layout.inlays as inlay (inlay.fret)}
    {#if polished}
      <path
        class="inlay"
        data-fret={inlay.fret}
        d={inlayBlock(inlay, layout)}
        fill-opacity={inlayOpacity(inlay.fret)}
      />
    {:else if clean}
      {@const column = inlayColumn(inlay, layout)}
      <rect
        class="inlay"
        data-fret={inlay.fret}
        x={column.x}
        y={layout.boardTop}
        width={column.width}
        height={boardHeight}
        fill-opacity={inlayOpacity(inlay.fret)}
      />
    {:else}
      {#each inlay.ys as y, i (i)}
        <circle class="inlay" data-fret={inlay.fret} cx={inlay.x} cy={y} r={INLAY_RADIUS} />
      {/each}
    {/if}
    <text
      class={['fret-number', isMarkedFret(inlay.fret) && 'in-range']}
      x={inlay.x}
      y={layout.numbersY}>{inlay.fret}</text
    >
  {/each}
  {#each extraNumbers as f (f)}
    <text class="fret-number in-range" x={layout.fretCenterX(f)} y={layout.numbersY}>{f}</text>
  {/each}

  {#if look.position === 'shape'}
    <path class="mark-tint" aria-hidden="true" d={markOutline} fill-opacity={MARK_TINT} />
  {/if}
  {#if fingerTints.length > 0}
    <g class="finger-tints" aria-hidden="true">
      {#each fingerTints as { dot, finger } (key(dot.string, dot.fret))}
        <path
          class="finger-tint"
          data-string={dot.string}
          data-fret={dot.fret}
          data-finger={finger}
          d={fingerTint(dot, layout, stringWidth(dot.string))}
          fill-opacity={FINGER_TINTS[finger - 1]}
        />
      {/each}
      {#each fingerTints as { dot, ring } (key(dot.string, dot.fret))}
        {#if ring}
          {@render outline(selectionWood(ring), 'edge')}
        {/if}
      {/each}
    </g>
  {/if}

  {#each fretWires as f (f)}
    <line
      class="fret"
      data-fret={f}
      x1={layout.fretWireX(f)}
      x2={layout.fretWireX(f)}
      y1={layout.boardTop}
      y2={layout.boardBottom}
    />
    {#if polished}
      <line
        class="glint"
        x1={layout.fretWireX(f) - 0.6}
        x2={layout.fretWireX(f) - 0.6}
        y1={layout.boardTop}
        y2={layout.boardBottom}
      />
    {/if}
  {/each}

  <rect
    class="nut"
    x={layout.nut.x}
    y={layout.boardTop}
    width={layout.nut.width}
    height={boardHeight}
    rx={polished ? 1.5 : undefined}
  />

  {#if polished}
    {#each [layout.boardTop - 1, layout.boardBottom + 1] as y (y)}
      <line
        class="binding"
        x1={layout.board.x}
        x2={layout.board.x + layout.board.width}
        y1={y}
        y2={y}
      />
    {/each}
  {/if}

  {#each stringNumbers as s (s)}
    <line
      class="string"
      data-string={s}
      x1={stringEnds.x1}
      x2={stringEnds.x2}
      y1={layout.stringY(s)}
      y2={layout.stringY(s)}
      stroke-width={stringWidth(s)}
    />
    {#if polished && s > stringCount / 2}
      <line
        class="winding"
        data-string={s}
        x1={stringEnds.x1}
        x2={stringEnds.x2}
        y1={layout.stringY(s)}
        y2={layout.stringY(s)}
        stroke-width={stringWidth(s) * 0.7}
      />
    {/if}
  {/each}

  {#if markRibbons.length > 0}
    <g class="ribbons" aria-hidden="true">
      <defs>
        {#each markRibbons as ribbon (ribbon.string)}
          <linearGradient
            id="{uid}-ribbon-{ribbon.string}"
            gradientUnits="userSpaceOnUse"
            x1={ribbon.x1}
            x2={ribbon.x2}
            y1="0"
            y2="0"
          >
            {#each ribbon.notes as { fret, offset } (fret)}
              <stop {offset} style:stop-color={ribbonColor(ribbon.string, fret)} />
            {/each}
          </linearGradient>
        {/each}
      </defs>
      {#each markRibbons as ribbon (ribbon.string)}
        <line
          class="ribbon-wood"
          x1={ribbon.x1}
          x2={ribbon.x2}
          y1={ribbon.y}
          y2={ribbon.y}
          stroke-width={ribbon.woodWidth}
        />
        <line
          class="ribbon"
          data-string={ribbon.string}
          stroke="url(#{uid}-ribbon-{ribbon.string})"
          stroke-opacity={RIBBON_OPACITY}
          x1={ribbon.x1}
          x2={ribbon.x2}
          y1={ribbon.y}
          y2={ribbon.y}
          stroke-width={ribbon.width}
        />
        {#if ribbon.overNut}
          <rect
            class="nut"
            x={layout.nut.x}
            y={ribbon.y - STRING_GAP / 2}
            width={layout.nut.width}
            height={STRING_GAP}
          />
        {/if}
      {/each}
    </g>
  {/if}

  {#if capoShade && capoBar}
    <rect
      class="capo-shade"
      x={capoShade.x}
      y={layout.boardTop}
      width={capoShade.width}
      height={layout.boardBottom - layout.boardTop}
    />
    <rect
      class="capo"
      x={capoBar.x}
      y={layout.boardTop - 4}
      width={capoBar.width}
      height={layout.boardBottom - layout.boardTop + 8}
      rx="3"
    />
  {/if}

  {#each dotsBehind as dot (key(dot.string, dot.fret))}
    {@render note(dot)}
  {/each}

  {#if marked}
    {#if look.position === 'spotlight'}
      <path
        class="veil"
        aria-hidden="true"
        d="M2 {layout.boardTop - 4}H{layout.width - 2}V{layout.boardBottom + 4}H2Z{markOutline}"
        fill-rule="evenodd"
        fill-opacity={VEIL_OPACITY}
      />
    {/if}
    {#if outlined}
      <path class="mark-outline" aria-hidden="true" d={markOutline} />
    {/if}
    {#if mark && markBracket}
      <g class="bracket" aria-hidden="true">
        <path d={markBracket.path} />
        <rect {...markBracket.label} />
        <text x={markBracket.text.x} y={markBracket.text.y}>{mark.label}</text>
      </g>
    {/if}
  {/if}

  {#each dotsInFront as dot (key(dot.string, dot.fret))}
    {@render note(dot)}
  {/each}

  {#each [...selectedAt.values()] as mark (key(mark.string, mark.fret))}
    {@const dot = dotAt.get(key(mark.string, mark.fret))}
    {@render outline(
      selectionShape(mark, dot, look, layout, capoFret),
      'selection',
      undefined,
      mark,
    )}
  {/each}

  {#each stringNumbers as s (s)}
    <g role="row" aria-rowindex={s}>
      {#each playableFrets as f, i (f)}
        {@const span = layout.fretSpan(f)}
        <rect
          class="cell"
          role="gridcell"
          tabindex={active.string === s && active.fret === f ? 0 : -1}
          aria-colindex={i + 1}
          aria-label={cellName(s, f)}
          data-cell={key(s, f)}
          x={span.x}
          y={layout.stringY(s) - STRING_GAP / 2}
          width={span.width}
          height={STRING_GAP}
          rx="4"
          onclick={() => activate(s, f)}
          onkeydown={(e) => onkeydown(e, s, f)}
        />
        {#if marked && active.string === s && active.fret === f}
          <!-- The focus ring on a marked neck, whose outline has its colour: on wood. -->
          <g class="focus-ring" aria-hidden="true">
            {#each ['casing', 'ring'] as part (part)}
              <rect
                class={part}
                x={span.x}
                y={layout.stringY(s) - STRING_GAP / 2}
                width={span.width}
                height={STRING_GAP}
                rx="4"
              />
            {/each}
          </g>
        {/if}
      {/each}
    </g>
  {/each}

  {#if fingers.length > 0}
    <!-- Over the rings of selected and focused notes, which would cross the numbers. -->
    <g class="fingers" aria-hidden="true">
      {#each fingers as { dot, finger } (key(dot.string, dot.fret))}
        {@const shape = noteShape(dot, look, layout, capoFret)}
        {@const center = badgeCenter(dot, shape, layout, capoFret)}
        <g class="finger" data-string={dot.string} data-fret={dot.fret}>
          <circle cx={center.x} cy={center.y} r={BADGE_RADIUS} stroke-width={BADGE_OUTLINE} />
          <text x={center.x} y={center.y}>{finger}</text>
        </g>
      {/each}
    </g>
  {/if}
</svg>

<style>
  .fretboard {
    display: block;
    height: auto;
    user-select: none;
    font-family: inherit;
  }

  .board {
    fill: var(--fretboard-wood, #ead7b7);
  }

  /*
   * The polished board's light, from above. It only lightens the wood in a light scheme and only
   * darkens it in a dark one, away from everything drawn on it, so no contrast gets smaller
   * (ADR-63). Set on whatever carries a scheme: the sheet has its own inside the app's.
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

  .fret-number {
    fill: currentColor;
    opacity: 0.6;
    font-size: 11px;
    font-weight: 600;
    text-anchor: middle;
    dominant-baseline: central;
  }

  .fret-number.in-range {
    opacity: 1;
    font-weight: 800;
  }

  .mark-tint {
    fill: var(--fretboard-focus, #1a73e8);
  }

  .finger-tint {
    fill: var(--fretboard-focus, #1a73e8);
  }

  .fingers {
    pointer-events: none;
  }

  .finger circle {
    fill: var(--fretboard-nut, #3b3326);
    stroke: var(--fretboard-wood, #ead7b7);
  }

  .finger text {
    fill: var(--fretboard-wood, #ead7b7);
    font-size: 9.5px;
    font-weight: 700;
    text-anchor: middle;
    dominant-baseline: central;
  }

  .mark-outline {
    fill: none;
    stroke: var(--fretboard-focus, #1a73e8);
    stroke-width: 2.5;
    pointer-events: none;
  }

  /* What is behind the neck: `--neck-surface` if a container sets it, else a card. */
  .veil {
    fill: var(--neck-surface, var(--surface-raised, #ffffff));
    pointer-events: none;
  }

  .ribbon-wood,
  .ribbon {
    stroke-linecap: round;
  }

  .ribbon-wood {
    stroke: var(--fretboard-wood, #ead7b7);
  }

  .bracket path {
    fill: none;
    stroke: var(--fretboard-focus, #1a73e8);
    stroke-width: 2;
  }

  .bracket rect {
    fill: var(--accent, #1a5fb4);
  }

  .bracket text {
    fill: var(--accent-text, #ffffff);
    font-size: 11px;
    font-weight: 700;
    text-anchor: middle;
    dominant-baseline: central;
  }

  .fret {
    stroke: var(--fretboard-fret, #9b9182);
    stroke-width: 2;
  }

  .polished .fret {
    stroke-width: 3;
  }

  .clean .fret {
    stroke-width: 1.25;
  }

  .glint {
    stroke: #ffffff;
    stroke-opacity: 0.4;
    stroke-width: 1;
  }

  .binding {
    stroke: var(--fretboard-nut, #3b3326);
    stroke-width: 2;
  }

  .winding {
    stroke: var(--fretboard-wood, #ead7b7);
    stroke-opacity: 0.55;
    stroke-dasharray: 1 2;
  }

  .nut {
    fill: var(--fretboard-nut, #3b3326);
  }

  .string {
    stroke: var(--fretboard-string, #6d6a65);
  }

  .capo-shade {
    fill: var(--fretboard-capo, #2b2b2b);
    fill-opacity: 0.25;
  }

  .capo {
    fill: var(--fretboard-capo, #2b2b2b);
  }

  .dot .shape {
    fill: var(--dot-fill, var(--fretboard-dot, #2f3e57));
  }

  .dot.root .shape {
    fill: var(--dot-fill, var(--fretboard-root, #c0392b));
  }

  /* A thin gap between a note and what is behind it. */
  .edge {
    fill: var(--fretboard-wood, #ead7b7);
  }

  /* The notes outside the position (ADR-61), each style in view but behind the notes in it. */
  .dot.rings .shape {
    fill: var(--fretboard-wood, #ead7b7);
    stroke: var(--dot-fill);
    stroke-width: 2.25;
  }

  .dot.labels .shape {
    stroke: var(--dot-fill);
    stroke-opacity: 0.8;
    stroke-width: 1.5;
  }

  .dot.grey .shape {
    fill: transparent;
    stroke: var(--fretboard-dim, #bdb6aa);
    stroke-width: 2;
  }

  /* The root's tile: square, with an outline inside it. */
  .inner {
    fill: none;
    stroke: var(--fretboard-root-text, #ffffff);
    stroke-width: 1.5;
  }

  .degrees .inner {
    stroke: var(--fretboard-dot-text, #ffffff);
  }

  .label {
    fill: var(--fretboard-dot-text, #ffffff);
    font-size: var(--label-size);
    font-weight: 600;
    text-anchor: middle;
    dominant-baseline: central;
    pointer-events: none;
  }

  .dot.root .label {
    fill: var(--fretboard-root-text, #ffffff);
  }

  /* --fretboard-dot-text is the label colour on every --degree-* colour, the root's included. */
  .degrees .dot:not(.dim) .label {
    fill: var(--fretboard-dot-text, #ffffff);
  }

  .dot.tile .label {
    font-size: var(--tile-label-size);
    font-weight: 700;
  }

  .dot.labels .label {
    fill: var(--dot-label);
    font-weight: 500;
  }

  .selection {
    fill: none;
    stroke: var(--fretboard-selected, #a34a00);
    stroke-width: 3;
    pointer-events: none;
  }

  .cell {
    fill: transparent;
    cursor: pointer;
    outline: none;
  }

  .cell:hover {
    fill: var(--fretboard-focus, #1a73e8);
    fill-opacity: 0.12;
  }

  .cell:focus-visible {
    stroke: var(--fretboard-focus, #1a73e8);
    stroke-width: 2.5;
  }

  .marked .cell:focus-visible {
    stroke: none;
  }

  .focus-ring {
    display: none;
    fill: none;
    pointer-events: none;
  }

  .cell:focus-visible + .focus-ring {
    display: inline;
  }

  .casing {
    stroke: var(--fretboard-wood, #ead7b7);
    stroke-width: 9;
  }

  .ring {
    stroke: var(--fretboard-focus, #1a73e8);
    stroke-width: 4;
  }
</style>
