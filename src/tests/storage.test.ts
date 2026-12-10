import { describe, expect, it } from 'vitest';
import { DATA_VERSION, createMemoryStorage, createRepository, emptyData, sanitizeData } from '../lib/storage';
import { parseBackupFile, parseProjectFile } from '../lib/importers';
import { buildMarkdown, buildPlainText, buildProjectFile, safeFilename } from '../lib/exporters';
import type { Project, Sentence } from '../types';

const project: Project = {
  id: 'p1',
  name: 'مشروع',
  description: 'وصف',
  color: 'blue',
  icon: 'folder',
  layout: 'flow',
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z',
  deletedAt: null,
  pinned: false,
};

const sentence = (over: Partial<Sentence> = {}): Sentence => ({
  id: 's1',
  projectId: 'p1',
  content: 'جملة أولى',
  note: 'ملاحظة',
  color: 'blue',
  colorOverride: null,
  typeId: null,
  groupId: null,
  textColor: null,
  fontSize: 15,
  bold: false,
  italic: false,
  underline: false,
  strike: false,
  align: 'right',
  ownLine: false,
  favorite: true,
  freeX: null,
  freeY: null,
  order: 0,
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z',
  deletedAt: null,
  ...over,
});

describe('repository', () => {
  it('round trips data through storage', () => {
    const storage = createMemoryStorage();
    const repository = createRepository(storage, 'test-key');
    const data = emptyData();
    data.projects = [project];
    data.sentences = [sentence()];
    repository.save(data);
    const loaded = repository.load();
    expect(loaded?.data.projects[0].name).toBe('مشروع');
    expect(loaded?.data.sentences[0].content).toBe('جملة أولى');
    expect(loaded?.data.version).toBe(DATA_VERSION);
  });

  it('returns null when nothing is stored', () => {
    expect(createRepository(createMemoryStorage()).load()).toBeNull();
  });

  it('recovers from corrupt JSON without throwing', () => {
    const storage = createMemoryStorage({ 'ideanote-pro:data': '{ not json' });
    const repository = createRepository(storage);
    expect(repository.load()).toBeNull();
    expect(storage.getItem('ideanote-pro:data')).toBe('{ not json');
  });

  it('clears stored data', () => {
    const storage = createMemoryStorage();
    const repository = createRepository(storage);
    repository.save(emptyData());
    repository.clear();
    expect(repository.load()).toBeNull();
  });
});

describe('sanitizeData', () => {
  it('drops rows without ids or with unknown projects', () => {
    const cleaned = sanitizeData({
      projects: [{ id: 'p1', name: 'مشروع' }, { name: 'بدون id' }],
      sentences: [
        { id: 's1', projectId: 'p1', content: 'أ' },
        { id: 's2', projectId: 'ghost', content: 'ب' },
      ],
    });
    expect(cleaned.projects).toHaveLength(1);
    expect(cleaned.sentences).toHaveLength(1);
    expect(cleaned.sentences[0].content).toBe('أ');
  });

  it('fills defaults for missing fields', () => {
    const cleaned = sanitizeData({ projects: [{ id: 'p1', name: 'مشروع' }], sentences: [{ id: 's1', projectId: 'p1' }] });
    expect(cleaned.sentences[0].fontSize).toBe(15);
    expect(cleaned.sentences[0].align).toBe('right');
    expect(cleaned.projects[0].layout).toBe('flow');
    expect(cleaned.settings.theme).toBe('dark');
    expect(cleaned.types.length).toBeGreaterThan(0);
  });

  it('clamps font size into a usable range', () => {
    const cleaned = sanitizeData({
      projects: [{ id: 'p1', name: 'مشروع' }],
      sentences: [{ id: 's1', projectId: 'p1', fontSize: 400 }],
    });
    expect(cleaned.sentences[0].fontSize).toBe(48);
  });

  it('survives a completely empty payload', () => {
    const cleaned = sanitizeData(undefined);
    expect(cleaned.projects).toHaveLength(0);
    expect(cleaned.version).toBe(DATA_VERSION);
  });

  it('drops tab state that points at missing projects', () => {
    const cleaned = sanitizeData({
      projects: [{ id: 'p1', name: 'مشروع' }],
      ui: {
        openProjectIds: ['p1', 'ghost'],
        activeProjectId: 'ghost',
        tabs: { ghost: { scrollTop: 10, selection: [] } },
      },
    });
    expect(cleaned.ui.openProjectIds).toEqual(['p1']);
    expect(cleaned.ui.activeProjectId).toBeNull();
    expect(cleaned.ui.tabs.ghost).toBeUndefined();
  });
});

describe('importers', () => {
  it('parses a project file', () => {
    const result = parseProjectFile(buildProjectFile(project, [sentence()], []));
    expect(result.ok).toBe(true);
    expect(result.project?.name).toBe('مشروع');
    expect(result.sentences).toHaveLength(1);
  });

  it('rejects invalid json', () => {
    const result = parseProjectFile('nope');
    expect(result.ok).toBe(false);
    expect(result.error).toBeTruthy();
  });

  it('rejects a file with the wrong kind', () => {
    expect(parseProjectFile(JSON.stringify({ kind: 'something-else', project })).ok).toBe(false);
  });

  it('parses a backup and refuses an empty one', () => {
    const data = emptyData();
    data.projects = [project];
    expect(parseBackupFile(JSON.stringify({ kind: 'ideanote-backup', data })).ok).toBe(true);
    expect(parseBackupFile(JSON.stringify({ kind: 'ideanote-backup', data: emptyData() })).ok).toBe(false);
  });
});

describe('exporters', () => {
  it('builds plain text in order', () => {
    const text = buildPlainText(project, [
      sentence({ id: 'b', content: 'تانية', order: 1 }),
      sentence({ id: 'a', content: 'أولى', order: 0 }),
    ]);
    expect(text).toContain('مشروع');
    expect(text.indexOf('أولى')).toBeLessThan(text.indexOf('تانية'));
  });

  it('builds markdown with notes and favourites', () => {
    const md = buildMarkdown(project, [sentence()]);
    expect(md).toContain('# مشروع');
    expect(md).toContain('⭐');
    expect(md).toContain('📝');
  });

  it('sanitises file names', () => {
    expect(safeFilename('اسم/غريب: جدا')).toBe('اسم-غريب- جدا');
  });
});
