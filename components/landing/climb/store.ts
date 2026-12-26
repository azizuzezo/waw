import { create } from 'zustand';

export type FlagKind = 'waw' | 'indonesia' | 'india' | 'drawn';

/**
 * What the page and the mountain tell each other. The cards write, the scene
 * reads; without WebGL the cards simply keep working on their own.
 */
interface ClimbState {
  /** What the visitor is putting off, as typed in the first screen. */
  task: string;
  /** Words that take the place of the task on the flag for a while. */
  word: string;
  /** The camera leans in on the flag while someone types on it. */
  focus: boolean;
  flag: FlagKind;
  /** The canvas someone drew their own flag on, and a count of its changes. */
  drawing: HTMLCanvasElement | null;
  strokes: number;
  done: boolean;
  /** How many tasks have been found so far, which one Prism is asked about, and how far the page is read. */
  found: number;
  asked: number;
  read: number;
  /** Loudness of the voice right now, 0 to 1. The beak follows it. */
  voice: number;
  speaking: boolean;
  gust: number;
  still: boolean;
  set: (patch: Partial<ClimbState>) => void;
  blow: () => void;
}

export const useClimb = create<ClimbState>((set) => ({
  task: '', word: '', focus: false, flag: 'waw', drawing: null, strokes: 0, done: false, found: 0, asked: 0, read: 0, voice: 0, speaking: false, gust: 0, still: false,
  set: (patch) => set(patch),
  blow: () => set((s) => ({ gust: s.gust + 1 })),
}));
