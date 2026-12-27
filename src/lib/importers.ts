import type { AppData, Project, Sentence } from '../types';
import { sanitizeData } from './storage';

export interface ProjectImportResult {
  ok: boolean;
  error?: string;
  project?: Project;
  sentences?: Sentence[];
  groups?: AppData['groups'];
  links?: AppData['links'];
}

export function parseProjectFile(raw: string): ProjectImportResult {
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return { ok: false, error: 'الملف ليس JSON صالحًا' };
  }
  if (!parsed || typeof parsed !== 'object') return { ok: false, error: 'محتوى الملف غير مفهوم' };
  const source = parsed as Record<string, unknown>;
  const kind = source.kind;
  if (kind && kind !== 'ideanote-project') {
    return { ok: false, error: 'هذا ليس ملف مشروع IdeaNote' };
  }
  if (!source.project || typeof source.project !== 'object') {
    return { ok: false, error: 'الملف لا يحتوي على بيانات مشروع' };
  }
  const normalized = sanitizeData({
    projects: [source.project],
    sentences: Array.isArray(source.sentences) ? source.sentences : [],
    groups: Array.isArray(source.groups) ? source.groups : [],
    links: Array.isArray(source.links) ? source.links : [],
    categories: [],
    snippets: [],
    revisions: [],
  });
  const project = normalized.projects[0];
  if (!project) return { ok: false, error: 'بيانات المشروع غير صالحة' };
  return {
    ok: true,
    project,
    sentences: normalized.sentences,
    groups: normalized.groups,
    links: normalized.links,
  };
}

export interface BackupImportResult {
  ok: boolean;
  error?: string;
  data?: AppData;
}

export function parseBackupFile(raw: string): BackupImportResult {
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return { ok: false, error: 'الملف ليس JSON صالحًا' };
  }
  if (!parsed || typeof parsed !== 'object') return { ok: false, error: 'محتوى الملف غير مفهوم' };
  const source = parsed as Record<string, unknown>;
  const payload = source.kind === 'ideanote-backup' ? source.data : parsed;
  const data = sanitizeData(payload);
  if (data.projects.length === 0 && data.sentences.length === 0 && data.snippets.length === 0) {
    return { ok: false, error: 'النسخة الاحتياطية لا تحتوي على بيانات' };
  }
  return { ok: true, data };
}

export function readFileAsText(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result ?? ''));
    reader.onerror = () => reject(new Error('تعذّر قراءة الملف'));
    reader.readAsText(file, 'utf-8');
  });
}
