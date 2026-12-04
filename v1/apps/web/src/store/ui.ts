import { create } from 'zustand';

export const useUi = create<{ sheetOpen: boolean }>(() => ({ sheetOpen: false }));
