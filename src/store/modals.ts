import { create } from 'zustand';

type ModalKind = 'project' | 'snippet' | 'category' | null;

interface ModalState {
  kind: ModalKind;
  id: string | null;
  open: (kind: Exclude<ModalKind, null>, id?: string | null) => void;
  close: () => void;
}

export const useModal = create<ModalState>()((set) => ({
  kind: null,
  id: null,
  open: (kind, id = null) => set({ kind, id }),
  close: () => set({ kind: null, id: null }),
}));
