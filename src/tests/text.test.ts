import { describe, expect, it } from 'vitest';
import {
  countWords,
  detectDirection,
  liveSentences,
  mergeSentenceText,
  moveItem,
  reindex,
  separatorText,
  snippetExcerpt,
  splitText,
  toPlainText,
} from '../lib/text';
import type { Sentence } from '../types';

const makeSentence = (id: string, order: number, content = ''): Sentence => ({
  id,
  projectId: 'p1',
  content,
  note: '',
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
  favorite: false,
  freeX: null,
  freeY: null,
  order,
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z',
  deletedAt: null,
});

describe('separators and merging', () => {
  it('joins with a space by default', () => {
    expect(mergeSentenceText(['أ', 'ب'], { separator: 'space', custom: '' })).toBe('أ ب');
  });
  it('joins with newlines', () => {
    expect(mergeSentenceText(['أ', 'ب'], { separator: 'newline', custom: '' })).toBe('أ\nب');
  });
  it('joins with an Arabic comma', () => {
    expect(mergeSentenceText(['أ', 'ب'], { separator: 'comma', custom: '' })).toBe('أ، ب');
  });
  it('supports a custom separator', () => {
    expect(mergeSentenceText(['أ', 'ب'], { separator: 'custom', custom: ' | ' })).toBe('أ | ب');
  });
  it('skips empty sentences and trims', () => {
    expect(mergeSentenceText(['  أ  ', '   ', 'ب'], { separator: 'space', custom: '' })).toBe('أ ب');
  });
  it('exposes the separator text', () => {
    expect(separatorText({ separator: 'comma', custom: '' })).toBe('، ');
  });
});

describe('splitting', () => {
  it('splits on punctuation', () => {
    expect(splitText('جملة أولى. جملة تانية؟ جملة تالتة!', { mode: 'punctuation', custom: '', wordsPerPart: 3 })).toEqual([
      'جملة أولى.',
      'جملة تانية؟',
      'جملة تالتة!',
    ]);
  });
  it('splits on commas', () => {
    expect(splitText('أحمد، محمد، سارة', { mode: 'comma', custom: '', wordsPerPart: 3 })).toEqual(['أحمد', 'محمد', 'سارة']);
  });
  it('splits on new lines', () => {
    expect(splitText('سطر\nسطرين\n', { mode: 'line', custom: '', wordsPerPart: 3 })).toEqual(['سطر', 'سطرين']);
  });
  it('splits by word count', () => {
    expect(splitText('one two three four five', { mode: 'words', custom: '', wordsPerPart: 2 })).toEqual([
      'one two',
      'three four',
      'five',
    ]);
  });
  it('splits by a custom separator', () => {
    expect(splitText('أ - ب - ج', { mode: 'custom', custom: ' - ', wordsPerPart: 3 })).toEqual(['أ', 'ب', 'ج']);
  });
  it('returns a single part when nothing matches', () => {
    expect(splitText('بدون فواصل', { mode: 'comma', custom: '', wordsPerPart: 3 })).toEqual(['بدون فواصل']);
  });
});

describe('ordering helpers', () => {
  it('sorts by order and drops deleted rows', () => {
    const rows = [makeSentence('c', 2), makeSentence('a', 0), { ...makeSentence('d', 1), deletedAt: '2026-01-02' }];
    expect(liveSentences(rows).map((s) => s.id)).toEqual(['a', 'c']);
  });
  it('reindexes to a dense sequence', () => {
    expect(reindex([makeSentence('a', 5), makeSentence('b', 9)]).map((s) => s.order)).toEqual([0, 1]);
  });
  it('moves an item to a new index', () => {
    expect(moveItem(['a', 'b', 'c'], 0, 2)).toEqual(['b', 'c', 'a']);
    expect(moveItem(['a', 'b', 'c'], 2, 0)).toEqual(['c', 'a', 'b']);
  });
});

describe('text utilities', () => {
  it('counts words', () => {
    expect(countWords('  واحد اتنين تلاتة ')).toBe(3);
    expect(countWords('   ')).toBe(0);
  });
  it('detects direction', () => {
    expect(detectDirection('مرحبا بالعالم')).toBe('rtl');
    expect(detectDirection('hello world')).toBe('ltr');
    expect(detectDirection('IdeaNote مساحة')).toBe('ltr');
    expect(detectDirection('كتابة Idea')).toBe('rtl');
  });
  it('flattens plain text', () => {
    expect(toPlainText('سطر\r\nتاني')).toBe('سطر\nتاني');
  });
  it('truncates excerpts', () => {
    expect(snippetExcerpt('كلمة '.repeat(60), 20).endsWith('…')).toBe(true);
  });
});
