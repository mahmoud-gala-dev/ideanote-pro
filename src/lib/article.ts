import type { Sentence, SentenceGroup } from '../types';
import { sortByOrder } from './text';

export interface ArticleBlock {
  key: string;
  groupId: string | null;
  name: string | null;
  sentences: string[];
}

export interface ArticleOptions {
  /** One paragraph per block, or one paragraph per sentence. */
  grouping: 'blocks' | 'sentences';
  includeTitle: boolean;
  includeDescription: boolean;
}

export const defaultArticleOptions: ArticleOptions = {
  grouping: 'blocks',
  includeTitle: true,
  includeDescription: true,
};

/** Groups live sentences into blocks the same way the editor lays them out. */
export function articleBlocks(sentences: Sentence[], groups: SentenceGroup[]): ArticleBlock[] {
  const live = sortByOrder(sentences.filter((sentence) => !sentence.deletedAt));
  const groupById = new Map(groups.map((group) => [group.id, group]));
  const blocks: ArticleBlock[] = [];
  const seen = new Set<string>();

  for (const sentence of live) {
    const text = sentence.content.trim();
    if (!sentence.groupId) {
      if (!text) continue;
      blocks.push({ key: sentence.id, groupId: null, name: null, sentences: [text] });
      continue;
    }
    if (seen.has(sentence.groupId)) {
      if (text) blocks[blocks.length - 1]?.sentences.push(text);
      continue;
    }
    seen.add(sentence.groupId);
    const group = groupById.get(sentence.groupId);
    blocks.push({
      key: sentence.groupId,
      groupId: sentence.groupId,
      name: group?.name ?? null,
      sentences: text ? [text] : [],
    });
  }

  return blocks.filter((block) => block.sentences.length > 0);
}

export function articleParagraphs(
  sentences: Sentence[],
  groups: SentenceGroup[],
  options: ArticleOptions,
): string[] {
  const blocks = articleBlocks(sentences, groups);
  if (options.grouping === 'sentences') {
    return blocks.flatMap((block) => block.sentences);
  }
  return blocks.map((block) => block.sentences.join(' '));
}

export interface Article {
  paragraphs: string[];
  markdown: string;
  plain: string;
}

export function buildArticle(
  projectName: string,
  projectDescription: string,
  sentences: Sentence[],
  groups: SentenceGroup[],
  options: ArticleOptions = defaultArticleOptions,
): Article {
  const paragraphs = articleParagraphs(sentences, groups, options);
  const header: string[] = [];
  if (options.includeTitle && projectName.trim()) header.push(`# ${projectName.trim()}`, '');
  if (options.includeDescription && projectDescription.trim()) {
    header.push(`> ${projectDescription.trim()}`, '');
  }

  const markdown = `${[...header, ...paragraphs.flatMap((paragraph) => [paragraph, ''])].join('\n').trimEnd()}\n`;
  const plainParts: string[] = [];
  if (options.includeTitle && projectName.trim()) plainParts.push(projectName.trim(), '');
  if (options.includeDescription && projectDescription.trim()) plainParts.push(projectDescription.trim(), '');
  plainParts.push(...paragraphs.flatMap((paragraph) => [paragraph, '']));
  const plain = `${plainParts.join('\n').trimEnd()}\n`;

  return { paragraphs, markdown, plain };
}
