import { describe, expect, it } from 'vitest';
import { progressionCatalog, progressionView, transposeProgression } from './theory';

describe('progressionCatalog (WASM)', () => {
  it('lists the built-in progressions by group, each with a key, tags and bars that fill', () => {
    const catalog = progressionCatalog();
    expect(catalog.error).toBeNull();
    expect(catalog.warnings).toEqual([]);
    expect(catalog.user).toEqual([]);
    expect(catalog.groups.map((g) => g.name)).toEqual([
      'Pop',
      'Jazz',
      'Blues',
      'Rock and modal',
      'Classical',
    ]);
    const all = catalog.groups.flatMap((g) => g.progressions);
    expect(all).toHaveLength(19);
    for (const builtin of all) {
      expect(builtin.tags.length).toBeGreaterThan(0);
      // A built-in is a ProgressionData: the other progression functions take it as it is.
      const view = progressionView(builtin, 'sharps', 'standard');
      expect(view.totalBeats).toBe(view.bars * 4);
      expect(view.chords.every((c) => c.numeral !== null && c.symbol !== null)).toBe(true);
    }
  });

  it('gives a built-in as numerals in its default key', () => {
    const blues = progressionCatalog()
      .groups.find((g) => g.name === 'Blues')
      ?.progressions.find((p) => p.id === 'blues-12-bar');
    expect(blues).toMatchObject({ name: '12-bar blues', key: 'A major', time: '4/4' });
    expect(blues?.tags).toEqual(['bluesy']);
    if (!blues) return;
    const view = progressionView(blues, 'sharps', 'standard');
    expect(view.bars).toBe(12);
    expect(view.chords.map((c) => c.numeral)).toEqual(['I7', 'IV7', 'I7', 'V7', 'IV7', 'I7', 'V7']);
    expect(view.chords.map((c) => c.symbol)).toEqual(['A7', 'D7', 'A7', 'E7', 'D7', 'A7', 'E7']);
    const inC = progressionView(transposeProgression(blues, 3), 'sharps', 'standard');
    expect(inC.chords[0].symbol).toBe('C7');
  });

  it("loads the user's file beside the built-ins, listing what was skipped", () => {
    const catalog = progressionCatalog(
      'version = 1\n[[progression]]\nid = "mine"\nname = "Mine"\n[[progression]]\nname = "No id"\n',
    );
    expect(catalog.error).toBeNull();
    expect(catalog.user.map((p) => p.id)).toEqual(['mine']);
    expect(catalog.warnings.map((w) => w.message)).toEqual(['progression 2: no id; skipped']);
    expect(catalog.groups).toHaveLength(5);

    const broken = progressionCatalog('version = 9');
    expect(broken.error).toMatch(/version 9/);
    expect(broken.user).toEqual([]);
    expect(broken.groups).toHaveLength(5);
  });
});
