// What the engine gives the transport (ADR-87): the clock, and sound started at a time on it.
import { describe, expect, it, vi } from 'vitest';
import { AudioEngine } from './engine';
import { FakeAudioContext, FakeGesture } from './fake-context';
import { midiToHz } from './synth';

function setup(options: { gesture?: boolean; muted?: boolean; volume?: number } = {}) {
  const context = new FakeAudioContext();
  const gesture = new FakeGesture(options.gesture ?? true);
  const renders: number[] = [];
  const createContext = vi.fn(() => context);
  const engine = new AudioEngine({
    createContext,
    gesture,
    muted: options.muted,
    volume: options.volume,
    render: (frequency) => {
      renders.push(frequency);
      return new Float32Array(16);
    },
  });
  return { engine, context, renders, createContext };
}

describe('transportSink', () => {
  it('gives nothing, and makes no context, before a gesture, while muted or at volume 0', () => {
    for (const options of [{ gesture: false }, { muted: true }, { volume: 0 }]) {
      const { engine, createContext } = setup(options);
      expect(engine.transportSink()).toBeNull();
      expect(createContext).not.toHaveBeenCalled();
    }
  });

  it('reads the audio clock', () => {
    const { engine, context } = setup();
    const sink = engine.transportSink()!;
    context.currentTime = 3.5;
    expect(sink.now()).toBe(3.5);
  });

  it('starts the notes of a chord at their time on the clock, not now', () => {
    const { engine, context } = setup();
    const sink = engine.transportSink()!;
    context.currentTime = 1;
    sink.chord(
      [
        { midi: 40, at: 0, velocity: 1 },
        { midi: 47, at: 0.25, velocity: 0.5 },
      ],
      5,
    );
    expect(context.sources.map((s) => s.starts)).toEqual([[5], [5.25]]);
    // One gain each, after the master, at the note's own level.
    expect(context.gains[1].gain.value).toBeCloseTo(0.5, 9);
    expect(context.gains[2].gain.value).toBeCloseTo(0.25, 9);
    expect(context.gains[1].connections).toEqual([context.master]);
  });

  it('adds to what rings, and fades a note out where its duration ends', () => {
    const { engine, context } = setup();
    const sink = engine.transportSink()!;
    sink.chord([{ midi: 40, at: 0, velocity: 1, duration: 2 }], 5);
    sink.chord([{ midi: 45, at: 0, velocity: 1 }], 7);
    expect(context.sources).toHaveLength(2);
    const [first, second] = context.gains.slice(1);
    // The first fades to nothing at 5 + 2; the second has no end of its own.
    expect(first.gain.targets).toEqual([[0, 7, 0.02]]);
    expect(context.sources[0].stops[0]).toBeGreaterThan(7);
    expect(second.gain.targets).toEqual([]);
    expect(context.sources[1].stops).toEqual([]);
  });

  it('renders a pitch once and plays it again from the same buffer', () => {
    const { engine, context, renders } = setup();
    const sink = engine.transportSink()!;
    for (const at of [1, 2, 3]) sink.chord([{ midi: 45, at: 0, velocity: 1 }], at);
    expect(renders).toEqual([midiToHz(45)]);
    expect(context.sources).toHaveLength(3);
    expect(new Set(context.sources.map((s) => s.buffer)).size).toBe(1);
  });

  it('clicks at a time, a different sound for the accent', () => {
    const { engine, context, renders } = setup();
    const sink = engine.transportSink()!;
    sink.click(4, true);
    sink.click(4.5, false);
    sink.click(5, false);
    expect(context.sources.map((s) => s.starts[0])).toEqual([4, 4.5, 5]);
    expect(context.sources[0].buffer).not.toBe(context.sources[1].buffer);
    expect(context.sources[1].buffer).toBe(context.sources[2].buffer);
    // Clicks are not synthesized notes.
    expect(renders).toEqual([]);
  });

  it('stops everything it started, including what has not begun', () => {
    const { engine, context } = setup();
    const sink = engine.transportSink()!;
    context.currentTime = 1;
    sink.chord([{ midi: 40, at: 0, velocity: 1 }], 9);
    sink.click(9, false);
    sink.stop();
    for (const gain of context.gains.slice(1)) expect(gain.gain.targets[0]).toEqual([0, 1, 0.02]);
    for (const source of context.sources) expect(source.stops.length).toBeGreaterThan(0);
  });

  it('follows the master volume like every other sound', () => {
    const { engine, context } = setup({ volume: 50 });
    const sink = engine.transportSink()!;
    engine.configure({ muted: true });
    expect(context.master.gain.value).toBe(0);
    sink.click(1, false);
    expect(context.sources).toHaveLength(1);
  });
});
