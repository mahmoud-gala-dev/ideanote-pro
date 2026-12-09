import { useMemo, useState } from 'react';
import { useDraggable } from '@dnd-kit/core';
import { Bookmark, Clipboard, Copy, Pencil, Plus, Search, Trash2 } from 'lucide-react';
import { useApp } from '../store/store';
import { useActiveProject } from '../store/selectors';
import { colorTokens } from '../lib/palette';
import { action, heading, separator, useContextMenu } from './ContextMenu';
import { useModal } from '../store/modals';

export function SnippetsPanel() {
  const snippets = useApp((s) => s.snippets);
  const categories = useApp((s) => s.categories);
  const project = useActiveProject();
  const insertSnippet = useApp((s) => s.insertSnippet);
  const trashSnippet = useApp((s) => s.trashSnippet);
  const createSnippet = useApp((s) => s.createSnippet);
  const showToast = useApp((s) => s.showToast);
  const openModal = useModal((s) => s.open);
  const { openMenu } = useContextMenu();
  const [query, setQuery] = useState('');

  const live = useMemo(
    () =>
      snippets
        .filter((s) => !s.deletedAt)
        .filter((s) =>
          query.trim()
            ? `${s.title} ${s.content} ${s.tags.join(' ')}`.toLowerCase().includes(query.trim().toLowerCase())
            : true,
        ),
    [snippets, query],
  );

  const copy = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      showToast('تم نسخ المقتطف', 'ok');
    } catch {
      showToast('المتصفح منع النسخ', 'error');
    }
  };

  const menu = (event: React.MouseEvent, id: string) => {
    const snippet = snippets.find((s) => s.id === id);
    if (!snippet) return;
    openMenu(event, [
      heading('s', snippet.title || 'مقتطف'),
      action('insert', 'إدراج في المشروع الحالي', () => {
        if (!project) {
          showToast('افتح مشروع الأول', 'info');
          return;
        }
        insertSnippet(project.id, snippet.id);
      }, { icon: <Plus size={14} />, disabled: !project }),
      action('copy', 'نسخ المحتوى', () => void copy(snippet.content), { icon: <Clipboard size={14} /> }),
      action('edit', 'تعديل', () => openModal('snippet', snippet.id), { icon: <Pencil size={14} /> }),
      action('duplicate', 'إنشاء نسخة', () =>
        createSnippet({
          title: `${snippet.title} — نسخة`,
          content: snippet.content,
          color: snippet.color,
          categoryId: snippet.categoryId,
          tags: snippet.tags,
        }),
      { icon: <Copy size={14} /> }),
      separator,
      action('delete', 'حذف (لسلة المحذوفات)', () => trashSnippet(snippet.id), {
        icon: <Trash2 size={14} />,
        danger: true,
      }),
    ]);
  };

  return (
    <aside className="snippets-panel">
      <div className="panel-head">
        <h3>
          <Bookmark size={14} /> المقتطفات
        </h3>
        <button type="button" className="btn small accent" onClick={() => openModal('snippet')}>
          <Plus size={12} /> إضافة مقتطف
        </button>
      </div>
      <div style={{ padding: '8px 10px 0' }}>
        <div className="search-field" style={{ minWidth: 0 }}>
          <Search size={13} />
          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="بحث في المقتطفات…"
            aria-label="بحث في المقتطفات"
          />
        </div>
      </div>
      <div className="panel-body">
        {live.length === 0 ? (
          <p className="hint" style={{ textAlign: 'center', padding: '24px 8px' }}>
            {query ? 'مفيش نتائج مطابقة' : 'مكتبتك فاضية. أضف مقتطف أو احفظ جمل من المحرر.'}
          </p>
        ) : (
          live.map((snippet) => (
            <SnippetCard
              key={snippet.id}
              id={snippet.id}
              title={snippet.title}
              content={snippet.content}
              color={snippet.color}
              tags={snippet.tags}
              categoryName={categories.find((c) => c.id === snippet.categoryId)?.name ?? null}
              onContextMenu={(event) => menu(event, snippet.id)}
              onInsert={() => {
                if (!project) {
                  showToast('افتح مشروع الأول', 'info');
                  return;
                }
                insertSnippet(project.id, snippet.id);
              }}
            />
          ))
        )}
      </div>
      <div className="panel-head" style={{ borderTop: '1px solid var(--border-soft)', borderBottom: 'none' }}>
        <span className="hint">اسحب أي مقتطف وأفلته جوه المحرر</span>
      </div>
    </aside>
  );
}

function SnippetCard({
  id,
  title,
  content,
  color,
  tags,
  categoryName,
  onContextMenu,
  onInsert,
}: {
  id: string;
  title: string;
  content: string;
  color: import('../types').ColorKey;
  tags: string[];
  categoryName: string | null;
  onContextMenu: (event: React.MouseEvent) => void;
  onInsert: () => void;
}) {
  const { attributes, listeners, setNodeRef, isDragging } = useDraggable({
    id: `snippet-${id}`,
    data: { type: 'snippet', snippetId: id },
  });
  const tokens = colorTokens(color);
  return (
    <div
      ref={setNodeRef}
      className="snippet-card"
      style={{
        borderInlineStart: `3px solid ${tokens.solid}`,
        opacity: isDragging ? 0.55 : 1,
      }}
      onContextMenu={(event) => {
        event.preventDefault();
        onContextMenu(event);
      }}
      {...attributes}
      {...listeners}
      title="اسحبني للمحرر أو كليك يمين للخيارات"
    >
      <div className="snippet-title">
        <span>{title || 'مقتطف بدون عنوان'}</span>
        <span className="spacer" />
        <button
          type="button"
          className="icon-btn"
          style={{ width: 20, height: 20 }}
          onPointerDown={(event) => event.stopPropagation()}
          onClick={(event) => {
            event.stopPropagation();
            onInsert();
          }}
          title="إدراج في المشروع"
        >
          <Plus size={12} />
        </button>
      </div>
      <div className="snippet-text">{content}</div>
      {tags.length > 0 || categoryName ? (
        <div className="snippet-tags">
          {categoryName ? <span className="tag">{categoryName}</span> : null}
          {tags.map((tag) => (
            <span key={tag} className="tag">
              #{tag}
            </span>
          ))}
        </div>
      ) : null}
    </div>
  );
}
