// Contrast in a chord diagram in a look (ADR-68, ADR-70), measured in every built-in scheme for
// what the diagram draws over what: notes on the wood of their edge, their labels on them, open
// strings' rings and labels on wood, strings and wires on the polished board's shading and the
// marked frets' tints. No new theme tokens (ADR-61): every colour is a token, or a token's tint.
import { describe, expect, it } from 'vitest';
import { INLAY_OPACITY, TINT_LABEL_TOKEN } from '../fretboard/look';
import { BUILT_IN_THEMES, schemesOf } from '../themes';
import { contrastRatio, GRAPHIC_MINIMUM, TEXT_MINIMUM } from '../themes/contrast';
import { DEGREE_TOKENS, SURFACE_TOKENS } from '../themes/tokens';
import { over } from '../../test-color';

/**
 * The polished board's shading at its strongest (`--board-shine` in a light scheme,
 * `--board-shade` in a dark one, ADR-63): white over the wood at the top, black at the bottom.
 * `export.styled.test.ts` checks the exported diagram's stops say the same.
 */
const SHADING = 0.5;
/** The accent's share in the chosen voicing card's background. */
const CHOSEN_TINT = 0.16;

describe('chord diagram contrast', () => {
  for (const theme of BUILT_IN_THEMES) {
    for (const scheme of schemesOf(theme)) {
      const tokens = theme.schemes[scheme]!;
      const t = (token: string) => tokens[token as keyof typeof tokens];
      const wood = t('--fretboard-wood');
      const where = `${theme.name}, ${scheme}`;

      it(`keeps notes at ${GRAPHIC_MINIMUM}:1 on their wood and labels at ${TEXT_MINIMUM}:1 on them in ${where}`, () => {
        // Every fretted note, open ring and barre has an edge of flat wood (`NOTE_EDGE`).
        for (const note of [...DEGREE_TOKENS, '--fretboard-dot', '--fretboard-root']) {
          expect(contrastRatio(t(note), wood), note).toBeGreaterThanOrEqual(GRAPHIC_MINIMUM);
        }
        // Degree colours carry `--fretboard-dot-text`, the root's too; plain ones their own.
        const labels: [string, string][] = [
          ...DEGREE_TOKENS.map((d): [string, string] => ['--fretboard-dot-text', d]),
          ['--fretboard-dot-text', '--fretboard-dot'],
          ['--fretboard-root-text', '--fretboard-root'],
        ];
        for (const [label, note] of labels) {
          expect(contrastRatio(t(label), t(note)), `${label} on ${note}`).toBeGreaterThanOrEqual(
            TEXT_MINIMUM,
          );
        }
        // An open string's label is on the wood inside its ring.
        expect(contrastRatio(t(TINT_LABEL_TOKEN), wood)).toBeGreaterThanOrEqual(TEXT_MINIMUM);
      });

      it(`keeps a root tile's inner outline at ${GRAPHIC_MINIMUM}:1 in ${where}`, () => {
        expect(contrastRatio(t('--fretboard-dot-text'), t('--degree-0'))).toBeGreaterThanOrEqual(
          GRAPHIC_MINIMUM,
        );
        expect(
          contrastRatio(t('--fretboard-root-text'), t('--fretboard-root')),
        ).toBeGreaterThanOrEqual(GRAPHIC_MINIMUM);
      });

      it(`keeps strings, wires and the edges at ${GRAPHIC_MINIMUM}:1 on the shading and the inlays in ${where}`, () => {
        const shaded =
          scheme === 'light' ? over('#ffffff', wood, SHADING) : over('#000000', wood, SHADING);
        const opacities = Object.values(INLAY_OPACITY).flatMap((o) => Object.values(o));
        for (const board of [wood, shaded]) {
          for (const line of [
            '--fretboard-string',
            '--fretboard-fret',
            '--fretboard-nut',
            '--fretboard-capo',
          ]) {
            expect(contrastRatio(t(line), board), `${line} on ${board}`).toBeGreaterThanOrEqual(
              GRAPHIC_MINIMUM,
            );
          }
          // Strings cross the marked frets' columns and blocks; the wires stay clear of them.
          for (const opacity of opacities) {
            const inlay = over(t('--fretboard-inlay'), board, opacity);
            expect(
              contrastRatio(t('--fretboard-string'), inlay),
              `${opacity} on ${board}`,
            ).toBeGreaterThanOrEqual(GRAPHIC_MINIMUM);
          }
        }
      });

      it(`keeps a finger's badge at ${GRAPHIC_MINIMUM}:1 on the board and its number at ${TEXT_MINIMUM}:1 in ${where}`, () => {
        // The badge is the nut's colour with an outline of wood, its number in the wood's
        // (ADR-74); it lies on the wood, the shading, a note's rim and a wire.
        const nut = t('--fretboard-nut');
        expect(contrastRatio(wood, nut)).toBeGreaterThanOrEqual(TEXT_MINIMUM);
        const shaded =
          scheme === 'light' ? over('#ffffff', wood, SHADING) : over('#000000', wood, SHADING);
        for (const board of [wood, shaded]) {
          expect(contrastRatio(nut, board), board).toBeGreaterThanOrEqual(GRAPHIC_MINIMUM);
        }
      });

      it(`keeps × and 3fr, on the page and the chosen card, at ${TEXT_MINIMUM}:1 in ${where}`, () => {
        // The chosen card is the accent at 16% over the raised surface (VoicingBrowser, ADR-59).
        const chosen = over(t('--accent'), t('--surface-raised'), CHOSEN_TINT);
        for (const page of [...SURFACE_TOKENS.map(t), chosen]) {
          expect(contrastRatio(t('--text'), page), page).toBeGreaterThanOrEqual(TEXT_MINIMUM);
        }
      });
    }
  }
});
