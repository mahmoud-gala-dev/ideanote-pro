import { useMemo, useState } from 'react';
import { Clipboard, FileDown, Printer } from 'lucide-react';
import { Modal } from './Modal';
import { buildArticle, defaultArticleOptions, type ArticleOptions } from '../lib/article';
import { buildArticleDocx, downloadBytes, downloadTextFile, printArticle, safeFilename } from '../lib/exporters';
import { DOCX_MIME } from '../lib/docx';
import { useApp } from '../store/store';
import type { Project, Sentence, SentenceGroup } from '../types';

interface Props {
  open: boolean;
  project: Project;
  sentences: Sentence[];
  groups: SentenceGroup[];
  onClose: () => void;
}

export function ArticleModal({ open, project, sentences, groups, onClose }: Props) {
  const showToast = useApp((s) => s.showToast);
  const [options, setOptions] = useState<ArticleOptions>(defaultArticleOptions);

  const article = useMemo(
    () => buildArticle(project.name, project.description, sentences, groups, options),
    [project.name, project.description, sentences, groups, options],
  );

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(article.plain);
      showToast('تم نسخ المقال', 'ok');
    } catch {
      showToast('المتصفح منع النسخ — جرّب من HTTPS', 'error');
    }
  };

  return (
    <Modal
      open={open}
      title="المقال"
      onClose={onClose}
      wide
      footer={
        <>
          <button type="button" className="btn ghost" onClick={onClose}>
            إغلاق
          </button>
          <button type="button" className="btn" onClick={copy}>
            <Clipboard size={14} /> نسخ
          </button>
          <button
            type="button"
            className="btn"
            onClick={() => downloadTextFile(`${safeFilename(project.name)}.md`, article.markdown, 'text/markdown;charset=utf-8')}
          >
            <FileDown size={14} /> Markdown
          </button>
          <button
            type="button"
            className="btn"
            onClick={() => downloadTextFile(`${safeFilename(project.name)}.txt`, article.plain)}
          >
            <FileDown size={14} /> نص
          </button>
          <button
            type="button"
            className="btn"
            onClick={() => {
              downloadBytes(
                `${safeFilename(project.name)}.docx`,
                buildArticleDocx(project, article, options),
                DOCX_MIME,
              );
              showToast('تم تنزيل ملف Word', 'ok');
            }}
          >
            <FileDown size={14} /> Word (DOCX)
          </button>
          <button
            type="button"
            className="btn accent"
            onClick={() => {
              if (!printArticle(project.name, project.description, article.paragraphs)) {
                showToast('المتصفح منع فتح نافذة الطباعة', 'error');
              }
            }}
          >
            <Printer size={14} /> طباعة / PDF
          </button>
        </>
      }
    >
      <div className="row wrap" style={{ gap: 10, marginBottom: 10 }}>
        <span className="field-label">طريقة التجميع</span>
        <button
          type="button"
          className={`chip${options.grouping === 'blocks' ? ' active' : ''}`}
          onClick={() => setOptions((current) => ({ ...current, grouping: 'blocks' }))}
        >
          كل كتلة فقرة
        </button>
        <button
          type="button"
          className={`chip${options.grouping === 'sentences' ? ' active' : ''}`}
          onClick={() => setOptions((current) => ({ ...current, grouping: 'sentences' }))}
        >
          كل جملة فقرة
        </button>
        <label className="row hint" style={{ gap: 6 }}>
          <input
            type="checkbox"
            checked={options.includeTitle}
            onChange={(event) => setOptions((current) => ({ ...current, includeTitle: event.target.checked }))}
          />
          العنوان
        </label>
        <label className="row hint" style={{ gap: 6 }}>
          <input
            type="checkbox"
            checked={options.includeDescription}
            onChange={(event) => setOptions((current) => ({ ...current, includeDescription: event.target.checked }))}
          />
          الوصف
        </label>
      </div>

      <div className="article-preview" aria-label="معاينة المقال">
        {article.paragraphs.length === 0 ? (
          <p className="muted">مافيش جمل لسه — اكتب جمل وبعدين ارجع هنا.</p>
        ) : (
          article.paragraphs.map((paragraph, index) => (
            // eslint-disable-next-line react/no-array-index-key
            <p key={`${index}-${paragraph.slice(0, 12)}`}>{paragraph}</p>
          ))
        )}
      </div>

      <p className="hint" style={{ margin: '8px 0 0' }}>
        {article.paragraphs.length} فقرة · {article.paragraphs.join(' ').split(/\s+/).filter(Boolean).length} كلمة
      </p>
    </Modal>
  );
}
