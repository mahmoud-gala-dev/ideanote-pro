import { describe, expect, it } from 'vitest';
import { articleBlocks, articleParagraphs, buildArticle, defaultArticleOptions } from '../lib/article';
import { isMergeDrop, splitPastedLines } from '../lib/dragDrop';
import { emptyData } from '../lib/storage';
import { useApp } from '../store/store';
import type { Sentence } from '../types';

const seed = () => {
  useApp.getState().replaceAllData(emptyData());
  const projectId = useApp.getState().createProject({ name: 'مقال', description: 'وصف المشروع' });
  const a = useApp.getState().addSentence(projectId, { content: 'الجملة الأولى' }) as string;
  const b = useApp.getState().addSentence(projectId, { content: 'الجملة الثانية' }) as string;
  const c = useApp.getState().addSentence(projectId, { content: 'الجملة الثالثة' }) as string;
  const d = useApp.getState().addSentence(projectId, { content: 'الجملة الرابعة' }) as string;
  return { projectId, a, b, c, d };
};

const live = (): Sentence[] =>
  useApp
    .getState()
    .sentences.filter((s) => !s.deletedAt)
    .sort((a, b) => a.order - b.order);

describe('article from sentences', () => {
  it('turns each block into one paragraph and keeps block order', () => {
    const { projectId, a, b, c, d } = seed();
    const groupId = useApp.getState().createGroup(projectId, [b, c], 'فقرة') as string;

    const sentences = live();
    const blocks = articleBlocks(sentences, useApp.getState().groups);
    expect(blocks.map((block) => block.key)).toEqual([a, groupId, d]);
    expect(blocks[1].sentences).toEqual(['الجملة الثانية', 'الجملة الثالثة']);

    const paragraphs = articleParagraphs(sentences, useApp.getState().groups, defaultArticleOptions);
    expect(paragraphs).toEqual(['الجملة الأولى', 'الجملة الثانية الجملة الثالثة', 'الجملة الرابعة']);
  });

  it('can output one paragraph per sentence instead', () => {
    const { projectId, b, c } = seed();
    useApp.getState().createGroup(projectId, [b, c]);
    const paragraphs = articleParagraphs(live(), useApp.getState().groups, {
      ...defaultArticleOptions,
      grouping: 'sentences',
    });
    expect(paragraphs).toEqual(['الجملة الأولى', 'الجملة الثانية', 'الجملة الثالثة', 'الجملة الرابعة']);
  });

  it('builds markdown and plain text with the title and description', () => {
    const { projectId, b, c } = seed();
    useApp.getState().createGroup(projectId, [b, c]);
    const article = buildArticle('مقال', 'وصف المشروع', live(), useApp.getState().groups, defaultArticleOptions);
    expect(article.markdown).toContain('# مقال');
    expect(article.markdown).toContain('> وصف المشروع');
    expect(article.markdown).toContain('الجملة الثانية الجملة الثالثة');
    expect(article.plain).toContain('مقال');
    expect(article.plain.trim().split('\n\n').length).toBeGreaterThanOrEqual(4);
  });
});

describe('drag merge rule', () => {
  const rect = { left: 100, top: 100, width: 200, height: 60 };

  it('merges when the pointer is in the middle of the target', () => {
    expect(isMergeDrop({ x: 200, y: 130 }, rect)).toBe(true);
  });

  it('reorders when the pointer is near an edge', () => {
    expect(isMergeDrop({ x: 110, y: 130 }, rect)).toBe(false);
    expect(isMergeDrop({ x: 200, y: 155 }, rect)).toBe(false);
    expect(isMergeDrop({ x: 400, y: 130 }, rect)).toBe(false);
  });
});

describe('merge into another sentence', () => {
  it('joins the text into the target and removes the source', () => {
    const { a, b } = seed();
    useApp.getState().mergeInto(a, [b]);
    const sentences = live();
    expect(sentences.find((s) => s.id === a)?.content).toBe('الجملة الأولى الجملة الثانية');
    expect(sentences.find((s) => s.id === b)).toBeUndefined();
    expect(useApp.getState().sentences.find((s) => s.id === b)?.deletedAt).toBeTruthy();
    expect(sentences).toHaveLength(3);
  });

  it('keeps the target type and colour and can be undone', () => {
    const { a, b } = seed();
    useApp.getState().setSentencesType([a], 'type_note');
    useApp.getState().mergeInto(a, [b]);
    expect(live().find((s) => s.id === a)?.typeId).toBe('type_note');
    useApp.getState().undo();
    expect(live().find((s) => s.id === b)?.content).toBe('الجملة الثانية');
    expect(live().find((s) => s.id === a)?.content).toBe('الجملة الأولى');
  });
});

describe('reordering blocks', () => {
  it('moves a whole block with its sentences', () => {
    const { projectId, a, b, c, d } = seed();
    const groupId = useApp.getState().createGroup(projectId, [b, c]) as string;
    useApp.getState().moveBlock(projectId, groupId, a);

    const order = live().map((s) => s.content);
    expect(order).toEqual(['الجملة الثانية', 'الجملة الثالثة', 'الجملة الأولى', 'الجملة الرابعة']);
    expect(live().filter((s) => s.groupId === groupId)).toHaveLength(2);
    expect(d).toBeTruthy();
  });
});

describe('pasting several lines', () => {
  it('splits lines into sentences and keeps them in order', () => {
    const { projectId, a } = seed();
    const lines = splitPastedLines('فكرة أولى\r\nفكرة ثانية\n\n  فكرة ثالثة  ');
    expect(lines).toEqual(['فكرة أولى', 'فكرة ثانية', 'فكرة ثالثة']);

    const ids = useApp.getState().addSentences(projectId, lines, a);
    expect(ids).toHaveLength(3);
    const contents = live().map((s) => s.content);
    expect(contents.slice(0, 4)).toEqual(['الجملة الأولى', 'فكرة أولى', 'فكرة ثانية', 'فكرة ثالثة']);
  });

  it('inherits the type and group of the sentence it follows', () => {
    const { projectId, a, b } = seed();
    useApp.getState().setSentencesType([a, b], 'type_task');
    const groupId = useApp.getState().createGroup(projectId, [a, b]) as string;
    const [newId] = useApp.getState().addSentences(projectId, ['مضافة'], b);
    const added = useApp.getState().sentences.find((s) => s.id === newId);
    expect(added?.typeId).toBe('type_task');
    expect(added?.groupId).toBe(groupId);
  });
});
