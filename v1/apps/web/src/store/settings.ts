import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

export type Verbosity = 'short' | 'detailed';
export type DetectorChoice = 'yolo26n' | 'dfine-n';
export type Mode = 'glance' | 'focus';

export interface Settings {
  mode: Mode;
  /** The first-run intro has been finished or skipped. */
  introSeen: boolean;
  voiceMode: boolean;
  verbosity: Verbosity;
  sounds: boolean;
  haptics: boolean;
  /** Cosine-similarity threshold for Focus matches. */
  matchThreshold: number;
  detector: DetectorChoice;
  glassesPreview: boolean;
  /** The Focus list: up to eight things to find. Words only; never images. */
  goals: string[];
  /** Shows every detection and live timings, for testing. */
  diagnostics: boolean;
  /** Where the user says they are ("Kitchen"). Typed by them; never from location services. */
  place: string;
}

export const DEFAULT_SETTINGS: Settings = {
  mode: 'glance',
  introSeen: false,
  voiceMode: false,
  verbosity: 'short',
  // Sound and haptics are off by default (brief, section 6).
  sounds: false,
  haptics: false,
  matchThreshold: 0.25,
  detector: 'yolo26n',
  glassesPreview: false,
  goals: [],
  diagnostics: false,
  place: '',
};

interface SettingsStore extends Settings {
  set: (patch: Partial<Settings>) => void;
}

/**
 * Preferences only. No frame, crop or embedding is stored here. The one thing the app does
 * store from the camera is a Moment the user chose to remember (see store/moments.ts).
 */
export const useSettings = create<SettingsStore>()(
  persist((set) => ({ ...DEFAULT_SETTINGS, set: (patch) => set(patch) }), {
    name: 'peripheral.settings',
    version: 1,
    storage: createJSONStorage(() => localStorage),
  }),
);
