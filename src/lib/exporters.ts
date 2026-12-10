import type { AppData, Project, Sentence } from '../types';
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

export function buildProjectFile(project: Project, sentences: Sentence[], groups: AppData['groups']): string {
  return JSON.stringify(
    {
      kind: 'ideanote-project',
      version: 3,
      exportedAt: new Date().toISOString(),
      project,
      sentences,
      groups: groups.filter((g) => g.projectId === project.id),
    },
    null,
    2,
  );
}

export function buildBackupFile(data: AppData): string {
  return JSON.stringify({ kind: 'ideanote-backup', version: 3, exportedAt: new Date().toISOString(), data }, null, 2);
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
