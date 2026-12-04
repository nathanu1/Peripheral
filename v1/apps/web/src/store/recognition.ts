import { create } from 'zustand';

export interface RecognitionState {
  phase: 'idle' | 'loading' | 'ready' | 'failed';
  /** Download progress while loading, 0 to 1. */
  progress: number;
  model: string;
  backend: string;
  loadMs: number;
}

export const useRecognition = create<RecognitionState>(() => ({
  phase: 'idle',
  progress: 0,
  model: '',
  backend: '',
  loadMs: 0,
}));
