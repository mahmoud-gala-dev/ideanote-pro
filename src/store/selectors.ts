import { useMemo } from 'react';
import type { Project, Sentence } from '../types';
import { liveSentences } from '../lib/text';
import { useApp } from './store';

export function projectSentences(sentences: Sentence[], projectId: string | null): Sentence[] {
  if (!projectId) return [];
  return liveSentences(sentences.filter((s) => s.projectId === projectId));
}

export function useActiveProject(): Project | null {
  return useApp((state) => {
    const id = state.ui.activeProjectId;
    if (!id) return null;
    return state.projects.find((p) => p.id === id) ?? null;
  });
}

export function useProjectSentences(projectId: string | null): Sentence[] {
  const sentences = useApp((state) => state.sentences);
  return useMemo(() => projectSentences(sentences, projectId), [sentences, projectId]);
}

export function useLiveProjects(): Project[] {
  const projects = useApp((state) => state.projects);
  return useMemo(
    () =>
      projects
        .filter((p) => !p.deletedAt)
        .sort((a, b) => {
          if (a.pinned !== b.pinned) return a.pinned ? -1 : 1;
          return a.updatedAt < b.updatedAt ? 1 : -1;
        }),
    [projects],
  );
}

export interface Stats {
  projects: number;
  sentences: number;
  snippets: number;
  favorites: number;
  groups: number;
}

export function useStats(): Stats {
  return useApp((state) => {
    const liveProjectIds = new Set(state.projects.filter((p) => !p.deletedAt).map((p) => p.id));
    return {
      projects: liveProjectIds.size,
      sentences: state.sentences.filter((s) => !s.deletedAt && liveProjectIds.has(s.projectId)).length,
      snippets: state.snippets.filter((s) => !s.deletedAt).length,
      favorites: state.sentences.filter((s) => !s.deletedAt && s.favorite && liveProjectIds.has(s.projectId)).length,
      groups: state.groups.filter((g) => liveProjectIds.has(g.projectId)).length,
    };
  });
}
