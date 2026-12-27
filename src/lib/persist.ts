import type { AppData } from '../types';
import { createRepository, STORAGE_KEY, sanitizeData } from './storage';
import { toAppData, useApp } from '../store/store';
import { mergeRemoteData, type DataSliceLike } from './merge';

const SAVE_DELAY = 250;

const sliceOf = (source: DataSliceLike): DataSliceLike => ({
  projects: source.projects,
  sentences: source.sentences,
  snippets: source.snippets,
  categories: source.categories,
  groups: source.groups,
  types: source.types,
  links: source.links,
});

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
  // What is on disk right now. Anything that differs from it in memory is unsaved work.
  let lastSaved: DataSliceLike | null = sliceOf(useApp.getState());

  const save = () => {
    timer = null;
    const state = useApp.getState();
    const data: AppData = toAppData(state);
    try {
      repository.save(data);
      lastSaved = sliceOf(data);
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

  // Another tab saved: fold its changes in without touching what this tab has not saved yet.
  const onStorage = (event: StorageEvent) => {
    if (event.key !== STORAGE_KEY || !event.newValue) return;
    let incoming: AppData;
    try {
      incoming = sanitizeData(JSON.parse(event.newValue));
    } catch {
      return;
    }
    const state = useApp.getState();
    const merged = mergeRemoteData(toAppData(state), lastSaved, incoming, { editingId: state.editingId });
    state.applyRemoteData(merged);
    lastSaved = sliceOf(incoming);
  };

  const onUnload = () => flush();
  if (typeof window !== 'undefined') {
    window.addEventListener('beforeunload', onUnload);
    window.addEventListener('storage', onStorage);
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
      if (typeof window !== 'undefined') {
        window.removeEventListener('beforeunload', onUnload);
        window.removeEventListener('storage', onStorage);
      }
    },
  };
  activeHandle = handle;
  return handle;
}

export { createRepository, STORAGE_KEY };
