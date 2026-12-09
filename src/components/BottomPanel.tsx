import { useEffect, useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Bookmark,
  Check,
  Copy,
  History,
  Info,
  Layers,
  Save,
  Trash2,
  X,
} from 'lucide-react';
import { useApp } from '../store/store';
import { useActiveProject, useProjectSentences } from '../store/selectors';
import type { MergeOptions, PanelTab } from '../types';
import { mergeSentenceText, snippetExcerpt } from '../lib/text';
import { buildMarkdown, downloadTextFile, safeFilename } from '../lib/exporters';
import { useModal } from '../store/modals';

const TABS: { id: PanelTab; label: string; icon: typeof Info }[] = [
  { id: 'merge', label: 'دمج الجمل', icon: Layers },
  { id: 'info', label: 'معلومات المشروع', icon: Info },
  { id: 'history', label: 'سجل التعديلات', icon: History },
];

export function BottomPanel() {
  const open = useApp((s) => s.panelOpen);
  const tab = useApp((s) => s.panelTab);
  const setPanel = useApp((s) => s.setPanel);
  if (!open) return null;
  return (
    <section className="bottom-panel">
      <div className="bottom-tabs">
        {TABS.map((item) => {
          const Icon = item.icon;
          return (
            <button
              key={item.id}
              type="button"
              className={`bottom-tab${tab === item.id ? ' active' : ''}`}
              onClick={() => setPanel(true, item.id)}
            >
              <Icon size={13} /> {item.label}
            </button>
          );
        })}
        <span className="spacer" />
        <button type="button" className="icon-btn" onClick={() => setPanel(false)} title="طي اللوحة">
          <X size={15} />
        </button>
      </div>
      <div className="bottom-body">
        {tab === 'merge' ? <MergePanel /> : tab === 'info' ? <InfoPanel /> : <HistoryPanel />}
      </div>
    </section>
  );
}

function MergePanel() {
  const project = useActiveProject();
  const sentences = useProjectSentences(project?.id ?? null);
  const selection = useApp((s) => s.selection);
  const mergeAsProject = useApp((s) => s.saveMergedAsProject);
  const createSnippet = useApp((s) => s.createSnippet);
  const deleteSentences = useApp((s) => s.deleteSentences);
  const showToast = useApp((s) => s.showToast);
  const openProject = useApp((s) => s.openProject);
  const setPanel = useApp((s) => s.setPanel);

  const [order, setOrder] = useState<string[]>([]);
  const [options, setOptions] = useState<MergeOptions>({ separator: 'space', custom: ' | ' });
  const [deleteOriginals, setDeleteOriginals] = useState(false);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    const next = sentences.filter((s) => selection.includes(s.id)).map((s) => s.id);
    setOrder((current) => {
      const kept = current.filter((id) => next.includes(id));
      const added = next.filter((id) => !kept.includes(id));
      return [...kept, ...added];
    });
  }, [selection, sentences]);

  const ordered = useMemo(
    () => order.map((id) => sentences.find((s) => s.id === id)).filter((s): s is NonNullable<typeof s> => Boolean(s)),
    [order, sentences],
  );
  const text = mergeSentenceText(
    ordered.map((s) => s.content),
    options,
  );

  const move = (index: number, direction: -1 | 1) => {
    const target = index + direction;
    if (target < 0 || target >= order.length) return;
    const next = [...order];
    [next[index], next[target]] = [next[target], next[index]];
    setOrder(next);
  };

  if (!project) {
    return <p className="hint">افتح مشروع عشان تقدر تدمج جمل.</p>;
  }

  if (ordered.length < 2) {
    return (
      <p className="hint">
        حدد جملتين أو أكتر من المحرر (Shift+كليك أو Ctrl+A) ولوحة الدمج هتجهز النص النهائي هنا. التحديد الحالي:{' '}
        {ordered.length}
      </p>
    );
  }

  return (
    <div className="merge-grid">
      <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
        <div className="row">
          <span className="field-label">ترتيب الجمل ({ordered.length})</span>
          <span className="spacer" />
          <span className="hint">رتّب قبل الدمج</span>
        </div>
        <div className="merge-list">
          {ordered.map((sentence, index) => (
            <div className="merge-row" key={sentence.id}>
              <span className="muted" style={{ width: 14 }}>
                {index + 1}
              </span>
              <span>{snippetExcerpt(sentence.content, 70)}</span>
              <button type="button" className="icon-btn" style={{ width: 20, height: 20 }} onClick={() => move(index, -1)} title="لأعلى">
                <ArrowUp size={12} />
              </button>
              <button type="button" className="icon-btn" style={{ width: 20, height: 20 }} onClick={() => move(index, 1)} title="لأسفل">
                <ArrowDown size={12} />
              </button>
            </div>
          ))}
        </div>
        <div className="field-row">
          <span className="field-label">الفاصل</span>
          <select
            value={options.separator}
            onChange={(event) => setOptions({ ...options, separator: event.target.value as MergeOptions['separator'] })}
          >
            <option value="space">مسافة</option>
            <option value="newline">سطر جديد</option>
            <option value="comma">فاصلة</option>
            <option value="custom">فاصل مخصص</option>
          </select>
          {options.separator === 'custom' ? (
            <input
              value={options.custom}
              onChange={(event) => setOptions({ ...options, custom: event.target.value })}
              style={{ width: 90 }}
              aria-label="الفاصل المخصص"
            />
          ) : null}
          <label className="row hint" style={{ gap: 5 }}>
            <input
              type="checkbox"
              checked={deleteOriginals}
              onChange={(event) => setDeleteOriginals(event.target.checked)}
            />
            حذف الجمل الأصلية بعد الدمج
          </label>
        </div>
      </div>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
        <span className="field-label">معاينة النص النهائي</span>
        <div className="preview-box">{text}</div>
        <div className="row wrap">
          <button
            type="button"
            className="btn small"
            onClick={async () => {
              try {
                await navigator.clipboard.writeText(text);
                setCopied(true);
                window.setTimeout(() => setCopied(false), 1500);
                showToast('تم نسخ النص المدموج', 'ok');
              } catch {
                showToast('المتصفح منع النسخ', 'error');
              }
            }}
          >
            {copied ? <Check size={13} /> : <Copy size={13} />} نسخ الناتج
          </button>
          <button
            type="button"
            className="btn small"
            onClick={() => {
              const name = `${project.name} — نص مدموج`;
              const id = mergeAsProject(text, name);
              if (deleteOriginals) {
                const ids = ordered.map((s) => s.id);
                deleteSentences(ids);
              }
              setDeleteOriginals(false);
              openProject(id);
              showToast('تم حفظ النص كمشروع جديد', 'ok');
            }}
          >
            <Save size={13} /> حفظ كمستند جديد
          </button>
          <button
            type="button"
            className="btn small"
            onClick={() => {
              createSnippet({ title: `${project.name} — نص مدموج`, content: text, color: 'purple' });
              showToast('تم حفظ النص في مكتبة المقتطفات', 'ok');
            }}
          >
            <Bookmark size={13} /> حفظ كمقتطف
          </button>
          <button
            type="button"
            className="btn small ghost"
            onClick={() =>
              downloadTextFile(
                `${safeFilename(project.name)}-merged.md`,
                buildMarkdown({ ...project, name: `${project.name} — نص مدموج` }, ordered),
                'text/markdown;charset=utf-8',
              )
            }
          >
            تنزيل Markdown
          </button>
          {deleteOriginals ? (
            <span className="hint danger-text">
              <Trash2 size={11} /> الجمل الأصلية هتتحذف بعد الحفظ
            </span>
          ) : null}
        </div>
      </div>
    </div>
  );
}

function InfoPanel() {
  const project = useActiveProject();
  const sentences = useProjectSentences(project?.id ?? null);
  const groups = useApp((s) => s.groups).filter((g) => g.projectId === project?.id);
  const openModal = useModal((s) => s.open);
  const setPanel = useApp((s) => s.setPanel);
  if (!project) return <p className="hint">مفيش مشروع مفتوح.</p>;
  const words = sentences.reduce((total, s) => total + (s.content.trim() ? s.content.trim().split(/\s+/).length : 0), 0);
  const favorites = sentences.filter((s) => s.favorite).length;
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
      <div className="row wrap">
        <strong style={{ fontSize: 14 }}>{project.name}</strong>
        <span className="chip">{sentences.length} جملة</span>
        <span className="chip">{words} كلمة</span>
        <span className="chip">{groups.length} مجموعة</span>
        <span className="chip">{favorites} مفضلة</span>
        <span className="spacer" />
        <button type="button" className="btn small" onClick={() => openModal('project', project.id)}>
          تعديل بيانات المشروع
        </button>
        <button type="button" className="btn small ghost" onClick={() => setPanel(true, 'history')}>
          سجل التعديلات
        </button>
      </div>
      {project.description ? (
        <p style={{ margin: 0, color: 'var(--text-dim)', fontSize: 12.5 }}>{project.description}</p>
      ) : (
        <p className="hint" style={{ margin: 0 }}>
          مفيش وصف للمشروع — تقدر تضيفه من «تعديل بيانات المشروع».
        </p>
      )}
      <div className="row wrap small muted">
        <span>اتعمل: {new Date(project.createdAt).toLocaleString('ar-EG')}</span>
        <span>•</span>
        <span>آخر تعديل: {new Date(project.updatedAt).toLocaleString('ar-EG')}</span>
        <span>•</span>
        <span>وضع العرض: {project.layout}</span>
      </div>
    </div>
  );
}

function HistoryPanel() {
  const project = useActiveProject();
  const revisions = useApp((s) => s.revisions);
  const list = useMemo(
    () => revisions.filter((r) => !r.projectId || !project || r.projectId === project.id).slice(0, 60),
    [revisions, project],
  );
  if (list.length === 0) return <p className="hint">مفيش تعديلات مسجلة لسه.</p>;
  return (
    <div className="list">
      {list.map((revision) => (
        <div className="list-row" key={revision.id} style={{ padding: '6px 10px' }}>
          <History size={13} className="muted" />
          <span style={{ fontSize: 12 }}>{revision.action}</span>
          {revision.detail ? <span className="muted small">— {revision.detail}</span> : null}
          <span className="spacer" />
          <span className="hint">{new Date(revision.at).toLocaleString('ar-EG')}</span>
        </div>
      ))}
    </div>
  );
}
