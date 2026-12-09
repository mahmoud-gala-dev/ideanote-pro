/**
 * Keeps a small heartbeat in localStorage so every open tab can see how many others are open.
 * A tab that closes removes itself; a tab that dies silently ages out after STALE_MS.
 */
export const PRESENCE_KEY = 'ideanote-pro:tabs';

const STALE_MS = 12_000;
const HEARTBEAT_MS = 4_000;

type PresenceMap = Record<string, number>;

function readPresence(storage: Storage): PresenceMap {
  try {
    const parsed: unknown = JSON.parse(storage.getItem(PRESENCE_KEY) ?? '{}');
    if (!parsed || typeof parsed !== 'object') return {};
    const map: PresenceMap = {};
    for (const [id, value] of Object.entries(parsed as Record<string, unknown>)) {
      if (typeof value === 'number' && Number.isFinite(value)) map[id] = value;
    }
    return map;
  } catch {
    return {};
  }
}

function writePresence(storage: Storage, map: PresenceMap): void {
  try {
    storage.setItem(PRESENCE_KEY, JSON.stringify(map));
  } catch {
    /* a full or blocked storage just means no presence signal */
  }
}

function countOthers(map: PresenceMap, selfId: string): number {
  const now = Date.now();
  return Object.entries(map).filter(([id, ts]) => id !== selfId && now - ts <= STALE_MS).length;
}

/** Starts the heartbeat and reports how many other live tabs exist. Returns a stop function. */
export function startTabPresence(
  onOthersChange: (others: number) => void,
  storage: Storage | undefined = typeof window === 'undefined' ? undefined : window.localStorage,
): () => void {
  if (!storage) return () => undefined;
  const selfId = `tab_${Math.random().toString(36).slice(2)}_${Date.now().toString(36)}`;

  const beat = () => {
    const now = Date.now();
    const map = readPresence(storage);
    for (const [id, ts] of Object.entries(map)) {
      if (now - ts > STALE_MS) delete map[id];
    }
    map[selfId] = now;
    writePresence(storage, map);
    onOthersChange(countOthers(map, selfId));
  };

  beat();
  const timer = window.setInterval(beat, HEARTBEAT_MS);

  const onStorage = (event: StorageEvent) => {
    if (event.key !== PRESENCE_KEY) return;
    onOthersChange(countOthers(readPresence(storage), selfId));
  };
  window.addEventListener('storage', onStorage);

  const stop = () => {
    window.clearInterval(timer);
    window.removeEventListener('storage', onStorage);
    const map = readPresence(storage);
    delete map[selfId];
    writePresence(storage, map);
  };

  window.addEventListener('pagehide', stop);
  return stop;
}
