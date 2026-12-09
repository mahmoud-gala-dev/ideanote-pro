import type { MergeOptions, Sentence, SplitOptions } from '../types';

export function sortByOrder<T extends { order: number }>(items: T[]): T[] {
  return [...items].sort((a, b) => a.order - b.order);
}

export function liveSentences(sentences: Sentence[]): Sentence[] {
  return sortByOrder(sentences.filter((s) => !s.deletedAt));
}

export function reindex(sentences: Sentence[]): Sentence[] {
  return sentences.map((s, index) => (s.order === index ? s : { ...s, order: index }));
}

export function moveItem<T>(items: T[], from: number, to: number): T[] {
  if (from === to || from < 0 || to < 0 || from >= items.length || to >= items.length) return items;
  const next = [...items];
  const [item] = next.splice(from, 1);
  next.splice(to, 0, item);
  return next;
}

export function separatorText(options: MergeOptions): string {
  switch (options.separator) {
    case 'space':
      return ' ';
    case 'newline':
      return '\n';
    case 'comma':
      return '، ';
    case 'custom':
      return options.custom;
    default:
      return ' ';
  }
}

/** Joins sentences in the given order using the chosen separator. Empty sentences are skipped. */
export function mergeSentenceText(contents: string[], options: MergeOptions): string {
  const cleaned = contents.map((c) => c.trim()).filter((c) => c.length > 0);
  return cleaned.join(separatorText(options));
}

export function mergeSentences(sentences: Sentence[], options: MergeOptions): string {
  return mergeSentenceText(
    sortByOrder(sentences).map((s) => s.content),
    options,
  );
}

const SENTENCE_SPLIT = /(?<=[.!?؟…])\s+|\n+/;

export function splitText(text: string, options: SplitOptions): string[] {
  const source = text.replace(/\r\n/g, '\n');
  let parts: string[];
  switch (options.mode) {
    case 'line':
      parts = source.split('\n');
      break;
    case 'comma':
      parts = source.split(/[,،;؛]\s*/);
      break;
    case 'punctuation':
      parts = source.split(SENTENCE_SPLIT);
      break;
    case 'words':
      parts = splitByWords(source, options.wordsPerPart);
      break;
    case 'custom':
      parts = options.custom.length > 0 ? source.split(options.custom) : [source];
      break;
    default:
      parts = [source];
  }
  return parts.map((p) => p.trim()).filter((p) => p.length > 0);
}

function splitByWords(text: string, wordsPerPart: number): string[] {
  const size = Math.max(1, Math.floor(wordsPerPart || 1));
  const words = text.split(/\s+/).filter((w) => w.length > 0);
  const out: string[] = [];
  for (let i = 0; i < words.length; i += size) {
    out.push(words.slice(i, i + size).join(' '));
  }
  return out;
}

export function countWords(text: string): number {
  const trimmed = text.trim();
  if (!trimmed) return 0;
  return trimmed.split(/\s+/).length;
}

export function countChars(text: string): number {
  return text.length;
}

const RTL_CHARS = /[\u0590-\u05FF\u0600-\u06FF\u0700-\u074F\u0780-\u07BF\uFB50-\uFDFF\uFE70-\uFEFF]/;
const LTR_CHARS = /[A-Za-z\u00C0-\u024F\u0370-\u03FF]/;

/** Picks the dominant direction of a piece of text so English content still reads left to right. */
export function detectDirection(text: string): 'rtl' | 'ltr' {
  let rtl = 0;
  let ltr = 0;
  for (const char of text) {
    if (RTL_CHARS.test(char)) rtl += 1;
    else if (LTR_CHARS.test(char)) ltr += 1;
  }
  if (rtl === 0 && ltr === 0) return 'rtl';
  return ltr > rtl ? 'ltr' : 'rtl';
}

export function snippetExcerpt(text: string, limit = 120): string {
  const flat = text.replace(/\s+/g, ' ').trim();
  return flat.length > limit ? `${flat.slice(0, limit)}…` : flat;
}

export function toPlainText(value: string): string {
  return value.replace(/\r\n/g, '\n').replace(/\u00a0/g, ' ');
}
