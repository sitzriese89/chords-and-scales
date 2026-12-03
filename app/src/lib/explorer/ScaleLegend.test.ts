import { render, screen, within } from '@testing-library/svelte';
import { describe, expect, it } from 'vitest';
import { CLASSIC_LOOK, DEFAULT_LOOK, type NeckLook } from '../fretboard/look';
import { chordNotes, scaleNotes } from '../theory';
import ScaleLegend from './ScaleLegend.svelte';

function legend(scale: string, root: string, look?: NeckLook) {
  render(ScaleLegend, { notes: scaleNotes(scale, root, 'flats'), label: 'Notes', look });
  const list = screen.getByRole('list', { name: 'Notes' });
  const items = within(list).getAllByRole('listitem');
  return {
    list,
    items,
    text: items.map((li) => li.textContent?.replace(/\s+/g, ' ').trim()),
    colors: items.map((li) => li.querySelector<HTMLElement>('.name')!.style.background),
  };
}

const A_MINOR_PENTATONIC = ['A 1', 'C ♭3', 'D 4', 'E 5', 'G ♭7'];

describe('ScaleLegend', () => {
  it("puts each name on its degree's colour, the root marked", () => {
    const { list, items, text, colors } = legend('minor-pentatonic', 'A', { ...DEFAULT_LOOK });
    expect(list).toHaveClass('chips');
    expect(list).not.toHaveClass('tiles');
    expect(text).toEqual(A_MINOR_PENTATONIC);
    expect(colors).toEqual([0, 3, 5, 7, 10].map((n) => `var(--degree-${n})`));
    expect(items.map((li) => li.classList.contains('root'))).toEqual([
      true,
      false,
      false,
      false,
      false,
    ]);
  });

  it('has a chip for each of twelve notes', () => {
    const { colors } = legend('chromatic', 'C', { ...DEFAULT_LOOK });
    expect(colors).toEqual(Array.from({ length: 12 }, (_, n) => `var(--degree-${n})`));
  });

  it('follows the shape of the tiles', () => {
    const { list } = legend('major', 'C', { ...DEFAULT_LOOK, notes: 'tiles' });
    expect(list).toHaveClass('chips', 'tiles');
  });

  it.each<[string, NeckLook | undefined]>([
    ['plain colours', { ...DEFAULT_LOOK, noteColors: 'plain' }],
    ['plain tiles', { ...CLASSIC_LOOK, notes: 'tiles' }],
    ['no look', undefined],
  ])('is one inline line without colours with %s', (_, look) => {
    const { list, items, text, colors } = legend('minor-pentatonic', 'A', look);
    expect(list).not.toHaveClass('chips');
    expect(list).not.toHaveClass('tiles');
    expect(text).toEqual(A_MINOR_PENTATONIC);
    expect(colors.filter(Boolean)).toEqual([]);
    expect(items[0]).toHaveClass('root');
  });

  it("colours a chord's notes past the octave by the core's semitones within it", () => {
    render(ScaleLegend, {
      notes: chordNotes('maj13', 'C', 'flats'),
      label: 'Notes',
      look: { ...DEFAULT_LOOK },
    });
    const items = within(screen.getByRole('list', { name: 'Notes' })).getAllByRole('listitem');
    expect(items.map((li) => li.textContent?.replace(/\s+/g, ' ').trim())).toEqual([
      'C 1',
      'E 3',
      'G 5',
      'B 7',
      'D 9',
      'A 13',
    ]);
    expect(items.map((li) => li.querySelector<HTMLElement>('.name')!.style.background)).toEqual(
      [0, 4, 7, 11, 2, 9].map((n) => `var(--degree-${n})`),
    );
  });
});
