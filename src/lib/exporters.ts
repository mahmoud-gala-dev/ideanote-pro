import type { AppData, Project, Sentence } from '../types';
import { buildDocx, type DocxParagraph } from './docx';
import { sortByOrder } from './text';

export function buildPlainText(project: Project, sentences: Sentence[]): string {
  const body = sortByOrder(sentences)
    .map((s) => s.content.trim())
    .filter(Boolean)
    .join('\n');
  return `${project.name}\n${'='.repeat(project.name.length)}\n\n${body}\n`;
}

export function buildMarkdown(project: Project, sentences: Sentence[]): string {
  const lines = [`# ${project.name}`, ''];
  if (project.description.trim()) {
    lines.push(`> ${project.description.trim()}`, '');
  }
  for (const sentence of sortByOrder(sentences)) {
    const text = sentence.content.trim();
    if (!text) continue;
    const prefix = sentence.favorite ? '- ⭐ ' : '- ';
    lines.push(`${prefix}${text}`);
    if (sentence.note.trim()) lines.push(`  - 📝 ${sentence.note.trim()}`);
  }
  lines.push('', `_تم التصدير من IdeaNote Pro — ${new Date().toLocaleString('ar-EG')}_`);
  return `${lines.join('\n')}\n`;
}

export function buildProjectFile(
  project: Project,
  sentences: Sentence[],
  groups: AppData['groups'],
  links: AppData['links'] = [],
): string {
  const ids = new Set(sentences.map((s) => s.id));
  return JSON.stringify(
    {
      kind: 'ideanote-project',
      version: 4,
      exportedAt: new Date().toISOString(),
      project,
      sentences,
      groups: groups.filter((g) => g.projectId === project.id),
      links: links.filter((l) => ids.has(l.fromId) && ids.has(l.toId)),
    },
    null,
    2,
  );
}

export function buildBackupFile(data: AppData): string {
  return JSON.stringify({ kind: 'ideanote-backup', version: 4, exportedAt: new Date().toISOString(), data }, null, 2);
}

export function downloadTextFile(filename: string, content: string, mime = 'text/plain;charset=utf-8'): void {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

export function safeFilename(name: string): string {
  return name.replace(/[\\/:*?"<>|]+/g, '-').replace(/\s+/g, ' ').trim().slice(0, 80) || 'ideanote';
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/** PDF export uses the browser's own print engine so Arabic shaping and fonts stay correct. */
export function printProjectPdf(project: Project, sentences: Sentence[]): boolean {
  const win = window.open('', '_blank', 'width=900,height=1000');
  if (!win) return false;
  const items = sortByOrder(sentences)
    .filter((s) => s.content.trim() || s.note.trim())
    .map((sentence) => {
      const note = sentence.note.trim()
        ? `<div class="note">ملاحظة: ${escapeHtml(sentence.note.trim())}</div>`
        : '';
      return `<li>${escapeHtml(sentence.content.trim())}${note}</li>`;
    })
    .join('');
  win.document.write(`<!doctype html><html lang="ar" dir="rtl"><head><meta charset="utf-8" />
<title>${escapeHtml(project.name)}</title>
<link href="https://fonts.googleapis.com/css2?family=Cairo:wght@400;600;700&display=swap" rel="stylesheet" />
<style>
  * { box-sizing: border-box; }
  body { font-family: 'Cairo', system-ui, sans-serif; margin: 32px; color: #111; line-height: 1.9; }
  h1 { font-size: 24px; margin: 0 0 4px; }
  .meta { color: #666; font-size: 12px; margin-bottom: 20px; }
  ul { padding-inline-start: 22px; }
  li { margin-bottom: 8px; page-break-inside: avoid; }
  .note { color: #555; font-size: 12px; }
  @media print { body { margin: 12mm; } }
</style></head><body>
<h1>${escapeHtml(project.name)}</h1>
<div class="meta">${escapeHtml(project.description || '')} — ${new Date().toLocaleString('ar-EG')}</div>
<ul>${items}</ul>
<script>window.onload = function () { setTimeout(function () { window.print(); }, 400); };</script>
</body></html>`);
  win.document.close();
  return true;
}

/** Prints the article version of a project (paragraphs, no tiles). */
export function printArticle(title: string, description: string, paragraphs: string[]): boolean {
  const win = window.open('', '_blank', 'width=900,height=1000');
  if (!win) return false;
  const body = paragraphs
    .map((paragraph) => `<p>${escapeHtml(paragraph)}</p>`)
    .join('');
  win.document.write(`<!doctype html><html lang="ar" dir="rtl"><head><meta charset="utf-8" />
<title>${escapeHtml(title)}</title>
<link href="https://fonts.googleapis.com/css2?family=Cairo:wght@400;600;700&display=swap" rel="stylesheet" />
<style>
  * { box-sizing: border-box; }
  body { font-family: 'Cairo', system-ui, sans-serif; margin: 32px; color: #111; line-height: 2; max-width: 760px; }
  h1 { font-size: 26px; margin: 0 0 6px; }
  .meta { color: #666; font-size: 12px; margin-bottom: 22px; }
  p { margin: 0 0 14px; text-align: justify; }
  @media print { body { margin: 12mm; } }
</style></head><body>
<h1>${escapeHtml(title)}</h1>
<div class="meta">${escapeHtml(description || '')} — ${new Date().toLocaleString('ar-EG')}</div>
${body}
<script>window.onload = function () { setTimeout(function () { window.print(); }, 400); };</script>
</body></html>`);
  win.document.close();
  return true;
}

export function downloadBytes(filename: string, bytes: Uint8Array, mime: string): void {
  const buffer = new ArrayBuffer(bytes.byteLength);
  new Uint8Array(buffer).set(bytes);
  const blob = new Blob([buffer], { type: mime });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

/** The article as a real .docx: title, description and one Word paragraph per article paragraph. */
export function buildArticleDocx(
  project: Project,
  article: { paragraphs: string[] },
  options: { includeTitle: boolean; includeDescription: boolean },
): Uint8Array {
  return buildDocx({
    title: options.includeTitle ? project.name : undefined,
    subtitle: options.includeDescription ? project.description : undefined,
    paragraphs: article.paragraphs.map((paragraph) => ({
      text: paragraph,
      align: 'both' as const,
      spaceAfter: 220,
    })),
    footer: 'IdeaNote Pro',
  });
}

/**
 * The project as a .docx: every live sentence becomes a Word paragraph that keeps its bold,
 * italic, underline, strike, size and colour, and its note goes underneath as a smaller line.
 */
export function buildProjectDocx(project: Project, sentences: Sentence[], groups: AppData['groups']): Uint8Array {
  const groupById = new Map(groups.map((group) => [group.id, group]));
  const paragraphs: DocxParagraph[] = [];
  const seenGroups = new Set<string>();

  for (const sentence of sortByOrder(sentences)) {
    if (sentence.deletedAt) continue;
    const text = sentence.content.trim();
    if (!text) continue;
    if (sentence.groupId && !seenGroups.has(sentence.groupId)) {
      seenGroups.add(sentence.groupId);
      const group = groupById.get(sentence.groupId);
      if (group?.name) {
        paragraphs.push({ text: group.name, bold: true, size: 12, color: '6B7280', spaceAfter: 60 });
      }
    }
    paragraphs.push({
      runs: [
        {
          text,
          bold: sentence.bold,
          italic: sentence.italic,
          underline: sentence.underline,
          strike: sentence.strike,
          size: sentence.fontSize || undefined,
          color: sentence.textColor ?? undefined,
        },
      ],
      align: sentence.align === 'left' ? 'left' : sentence.align === 'center' ? 'center' : 'right',
      spaceAfter: 140,
    });
    if (sentence.note.trim()) {
      paragraphs.push({
        runs: [{ text: `ملاحظة: ${sentence.note.trim()}`, size: 9.5, color: '6B7280' }],
        indent: 320,
        spaceAfter: 200,
      });
    }
  }

  return buildDocx({
    title: project.name,
    subtitle: project.description,
    paragraphs,
    footer: `IdeaNote Pro — ${new Date().toLocaleString('ar-EG')}`,
  });
}
