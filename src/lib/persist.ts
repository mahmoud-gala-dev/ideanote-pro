import type { AppData } from '../types';
import { createRepository, STORAGE_KEY } from './storage';
import { toAppData, useApp } from '../store/store';

const SAVE_DELAY = 250;

let activeHandle: PersistenceHandle | null = null;

export function flushPersistence(): void {
  activeHandle?.flush();
}

export interface PersistenceHandle {
  flush: () => void;
  stop: () => void;
}

export function attachPersistence(storage?: Storage): PersistenceHandle {
  const target = storage ?? (typeof window !== 'undefined' ? window.localStorage : undefined);
  if (!target) {
    return { flush: () => undefined, stop: () => undefined };
  }
  const repository = createRepository(target, STORAGE_KEY);
  let timer: number | null = null;
  let lastVersion = useApp.getState().dataVersion;

  const save = () => {
    timer = null;
    const state = useApp.getState();
    const data: AppData = toAppData(state);
    try {
      repository.save(data);
      useApp.getState().markSaved();
    } catch (error) {
      useApp.getState().showToast('تعذّر الحفظ في المتصفح — المساحة ممتلئة؟', 'error');
      console.error('save failed', error);
    }
  };

  const unsubscribe = useApp.subscribe((state) => {
    if (state.dataVersion === lastVersion) return;
    lastVersion = state.dataVersion;
    if (timer !== null) window.clearTimeout(timer);
    timer = window.setTimeout(save, SAVE_DELAY);
  });

  const flush = () => {
    if (timer !== null) {
      window.clearTimeout(timer);
      timer = null;
    }
    save();
  };

  const onUnload = () => flush();
  if (typeof window !== 'undefined') {
    window.addEventListener('beforeunload', onUnload);
    // pagehide fires on mobile Safari and on tab discard, where beforeunload does not
    window.addEventListener('pagehide', onUnload);
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'hidden') flush();
    });
  }

  const handle: PersistenceHandle = {
    flush,
    stop: () => {
      unsubscribe();
      activeHandle = null;
      if (typeof window !== 'undefined') window.removeEventListener('beforeunload', onUnload);
    },
  };
  activeHandle = handle;
  return handle;
}

export { createRepository, STORAGE_KEY };
