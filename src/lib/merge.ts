import type { AppData } from '../types';

type Identified = { id: string };

export interface DataSliceLike {
  projects: AppData['projects'];
  sentences: AppData['sentences'];
  snippets: AppData['snippets'];
  categories: AppData['categories'];
  groups: AppData['groups'];
  types: AppData['types'];
  links: AppData['links'];
}

export interface MergeOptions {
  /** The sentence being typed in right now: the local copy always wins for it. */
  editingId?: string | null;
  revisionLimit?: number;
}

const same = (a: unknown, b: unknown): boolean => JSON.stringify(a) === JSON.stringify(b);

/**
 * Union by id. A row the other tab changed wins only when this tab has not changed it since the
 * last save, so a sentence with unsaved edits here is never overwritten. Rows only the other tab
 * has are added; rows it removed are dropped only when this tab left them untouched.
 */
function mergeList<T extends Identified>(
  local: T[],
  saved: T[],
  incoming: T[],
  keepLocal: (item: T) => boolean,
): T[] {
  const savedById = new Map(saved.map((item) => [item.id, item]));
  const incomingById = new Map(incoming.map((item) => [item.id, item]));
  const localIds = new Set(local.map((item) => item.id));
  const merged: T[] = [];

  for (const item of local) {
    const base = savedById.get(item.id);
    const remote = incomingById.get(item.id);
    const changedHere = !base || !same(item, base);
    if (keepLocal(item) || changedHere) {
      merged.push(item);
      continue;
    }
    if (remote) merged.push(remote);
  }

  for (const item of incoming) {
    if (!localIds.has(item.id)) merged.push(item);
  }

  return merged;
}

/**
 * Merges what another tab saved into the state of this tab. Local unsaved work always survives,
 * and the project tab the user is looking at stays this tab's own.
 */
export function mergeRemoteData(
  local: AppData,
  saved: DataSliceLike | null,
  incoming: AppData,
  options: MergeOptions = {},
): AppData {
  const base: DataSliceLike = saved ?? local;
  const editingId = options.editingId ?? null;
  const keepEditing = (item: Identified) => editingId !== null && item.id === editingId;

  const revisions = [...incoming.revisions, ...local.revisions]
    .filter((revision, index, list) => list.findIndex((item) => item.id === revision.id) === index)
    .sort((a, b) => (a.at < b.at ? 1 : a.at > b.at ? -1 : 0))
    .slice(0, options.revisionLimit ?? 500);

  return {
    version: local.version,
    projects: mergeList(local.projects, base.projects, incoming.projects, () => false),
    sentences: mergeList(local.sentences, base.sentences, incoming.sentences, keepEditing),
    snippets: mergeList(local.snippets, base.snippets, incoming.snippets, () => false),
    categories: mergeList(local.categories, base.categories, incoming.categories, () => false),
    groups: mergeList(local.groups, base.groups, incoming.groups, () => false),
    types: mergeList(local.types, base.types, incoming.types, () => false),
    links: mergeList(local.links, base.links, incoming.links, () => false),
    revisions,
    settings: local.settings,
    ui: local.ui,
  };
}

/** True when the two datasets hold the same rows in the same shape (order included). */
export function sameData(a: AppData, b: AppData): boolean {
  return same(a, b);
}
