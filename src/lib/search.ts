import type { AppData, SearchFilters, SearchHit, Sentence } from '../types';
import { snippetExcerpt, sortByOrder } from './text';

const TASHKEEL = /[\u064B-\u0652\u0670\u0640]/g;

/** Normalises Arabic letters and diacritics so search matches regardless of how the word was written. */
export function normalizeArabic(input: string): string {
  return input
    .replace(TASHKEEL, '')
    .replace(/[أإآٱ]/g, 'ا')
    .replace(/ى/g, 'ي')
    .replace(/ؤ/g, 'و')
    .replace(/ئ/g, 'ي')
    .replace(/ة/g, 'ه')
    .toLowerCase()
    .trim();
}

export function matches(haystack: string, needle: string): boolean {
  if (!needle) return true;
  return normalizeArabic(haystack).includes(normalizeArabic(needle));
}

export const defaultFilters: SearchFilters = {
  kind: 'all',
  projectId: null,
  color: null,
  favoriteOnly: false,
  from: null,
  to: null,
};

function inDateRange(iso: string, from: string | null, to: string | null): boolean {
  if (!from && !to) return true;
  const time = new Date(iso).getTime();
  if (Number.isNaN(time)) return false;
  if (from) {
    const start = new Date(`${from}T00:00:00`).getTime();
    if (!Number.isNaN(start) && time < start) return false;
  }
  if (to) {
    const end = new Date(`${to}T23:59:59.999`).getTime();
    if (!Number.isNaN(end) && time > end) return false;
  }
  return true;
}

export function filterSentences(data: AppData, filters: SearchFilters, query: string): Sentence[] {
  const liveProjects = new Set(data.projects.filter((p) => !p.deletedAt).map((p) => p.id));
  return sortByOrder(
    data.sentences.filter((s) => {
      if (s.deletedAt) return false;
      if (!liveProjects.has(s.projectId)) return false;
      if (filters.projectId && s.projectId !== filters.projectId) return false;
      if (filters.color && s.color !== filters.color) return false;
      if (filters.favoriteOnly && !s.favorite) return false;
      if (!inDateRange(s.createdAt, filters.from, filters.to)) return false;
      if (!query) return true;
      return matches(s.content, query) || matches(s.note, query);
    }),
  );
}

export function searchAll(data: AppData, query: string, filters: SearchFilters): SearchHit[] {
  const hits: SearchHit[] = [];
  const wantProjects = filters.kind === 'all' || filters.kind === 'projects';
  const wantSentences = filters.kind === 'all' || filters.kind === 'sentences';
  const wantSnippets = filters.kind === 'all' || filters.kind === 'snippets';
  const trimmed = query.trim();

  if (wantProjects && !filters.color && !filters.favoriteOnly) {
    for (const project of data.projects) {
      if (project.deletedAt) continue;
      if (filters.projectId && project.id !== filters.projectId) continue;
      if (!inDateRange(project.createdAt, filters.from, filters.to)) continue;
      if (trimmed && !matches(project.name, trimmed) && !matches(project.description, trimmed)) continue;
      const count = data.sentences.filter((s) => !s.deletedAt && s.projectId === project.id).length;
      hits.push({
        type: 'project',
        id: project.id,
        projectId: project.id,
        title: project.name,
        excerpt: project.description || `${count} جملة`,
        color: project.color,
        at: project.updatedAt,
      });
    }
  }

  if (wantSentences) {
    for (const sentence of filterSentences(data, filters, trimmed)) {
      const project = data.projects.find((p) => p.id === sentence.projectId);
      hits.push({
        type: 'sentence',
        id: sentence.id,
        projectId: sentence.projectId,
        title: project ? project.name : 'بدون مشروع',
        excerpt: snippetExcerpt(sentence.content || sentence.note, 160),
        color: sentence.color,
        at: sentence.updatedAt,
      });
    }
  }

  if (wantSnippets && !filters.projectId && !filters.color) {
    for (const snippet of data.snippets) {
      if (snippet.deletedAt) continue;
      if (filters.favoriteOnly) continue;
      if (!inDateRange(snippet.createdAt, filters.from, filters.to)) continue;
      const category = data.categories.find((c) => c.id === snippet.categoryId);
      const haystack = [snippet.title, snippet.content, snippet.tags.join(' '), category?.name ?? ''].join(' ');
      if (trimmed && !matches(haystack, trimmed)) continue;
      hits.push({
        type: 'snippet',
        id: snippet.id,
        projectId: null,
        title: snippet.title || 'مقتطف بدون عنوان',
        excerpt: snippetExcerpt(snippet.content, 160),
        color: snippet.color,
        at: snippet.createdAt,
      });
    }
  }

  return hits.sort((a, b) => (a.at < b.at ? 1 : a.at > b.at ? -1 : 0));
}
