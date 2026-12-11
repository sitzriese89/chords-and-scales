import { describe, expect, it } from 'vitest';
import { parseProgressions, writeProgressions } from '../theory';
import { progressionId } from './state.svelte';

describe('progressionId', () => {
  it('makes lowercase kebab-case from a name', () => {
    expect(progressionId('My minor loop', [])).toBe('my-minor-loop');
    expect(progressionId('  ii–V–I (jazz)!  ', [])).toBe('ii-v-i-jazz');
    expect(progressionId('Café Bébé', [])).toBe('cafe-bebe');
  });

  it('numbers it when taken, and has a fallback for a name with no letter or digit', () => {
    expect(progressionId('Loop', ['loop'])).toBe('loop-2');
    expect(progressionId('Loop', ['loop', 'loop-2'])).toBe('loop-3');
    expect(progressionId('♭♯', [])).toBe('progression');
    expect(progressionId('', ['progression'])).toBe('progression-2');
  });

  it('is an id the core writes and reads back, however long the name', () => {
    for (const name of ['x'.repeat(200), 'A-', '9 lives', 'Ünïcödé 😀 name']) {
      const id = progressionId(name, []);
      const text = writeProgressions([{ id, name, key: 'C major', time: '4/4', chords: [] }]);
      const report = parseProgressions(text);
      expect(report.warnings).toEqual([]);
      expect(report.progressions.map((p) => p.id)).toEqual([id]);
    }
  });
});
