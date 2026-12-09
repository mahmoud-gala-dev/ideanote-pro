import { useMemo, useState } from 'react';
import { Bookmark, Clipboard, Copy, Pencil, Plus, Search, Trash2 } from 'lucide-react';
import { useApp } from '../store/store';
import { useActiveProject } from '../store/selectors';
import { colorTokens } from '../lib/palette';
import { useModal } from '../store/modals';
import { action, heading, separator, useContextMenu } from '../components/ContextMenu';

export function SnippetsPage() {
  const snippets = useApp((s) => s.snippets);
  const categories = useApp((s) => s.categories);
  const project = useActiveProject();
  const insertSnippet = useApp((s) => s.insertSnippet);
  const trashSnippet = useApp((s) => s.trashSnippet);
  const createSnippet = useApp((s) => s.createSnippet);
  const updateSnippet = useApp((s) => s.updateSnippet);
  const deleteCategory = useApp((s) => s.deleteCategory);
  const showToast = useApp((s) => s.showToast);
  const openModal = useModal((s) => s.open);
  const { openMenu } = useContextMenu();
  const [query, setQuery] = useState('');
  const [categoryId, setCategoryId] = useState<string | null>(null);

  const live = useMemo(
    () =>
      snippets
        .filter((s) => !s.deletedAt)
        .filter((s) => (categoryId ? s.categoryId === categoryId : true))
        .filter((s) =>
          query.trim()
            ? `${s.title} ${s.content} ${s.tags.join(' ')}`.toLowerCase().includes(query.trim().toLowerCase())
            : true,
        ),
    [snippets, query, categoryId],
  );

  const copy = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      showToast('تم النسخ', 'ok');
    } catch {
      showToast('المتصفح منع النسخ', 'error');
    }
  };

  const menu = (event: React.MouseEvent, id: string) => {
    const snippet = snippets.find((s) => s.id === id);
    if (!snippet) return;
    openMenu(event, [
      heading('s', snippet.title || 'مقتطف'),
      action(
        'insert',
        'إدراج في المشروع الحالي',
        () => {
          if (!project) {
            showToast('افتح مشروع الأول', 'info');
            return;
          }
          insertSnippet(project.id, snippet.id);
        },
        { icon: <Plus size={14} />, disabled: !project },
      ),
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
    <div className="page">
      <div className="page-head">
        <div>
          <h1 className="page-title">المقتطفات المحفوظة</h1>
          <p className="page-sub">
            مكتبة مستقلة للكلمات والجمل والفقرات — الإدراج في مشروع مابيحذفش الأصل من المكتبة.
          </p>
        </div>
        <div className="row">
          <div className="search-field">
            <Search size={14} />
            <input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="بحث في العنوان والمحتوى والوسوم…"
            />
          </div>
          <button type="button" className="btn accent" onClick={() => openModal('snippet')}>
            <Plus size={14} /> مقتطف جديد
          </button>
        </div>
      </div>

      <div className="row wrap">
        <button
          type="button"
          className={`chip${categoryId === null ? ' active' : ''}`}
          onClick={() => setCategoryId(null)}
        >
          الكل ({snippets.filter((s) => !s.deletedAt).length})
        </button>
        {categories.map((category) => (
          <span key={category.id} className={`chip${categoryId === category.id ? ' active' : ''}`}>
            <button type="button" onClick={() => setCategoryId(category.id)} style={{ padding: 0 }}>
              {category.name}
            </button>
            <button
              type="button"
              onClick={() => {
                if (categoryId === category.id) setCategoryId(null);
                deleteCategory(category.id);
                showToast('تم حذف التصنيف (المقتطفات فضلت)', 'ok');
              }}
              title="حذف التصنيف"
            >
              <Trash2 size={10} />
            </button>
          </span>
        ))}
        <button type="button" className="btn small ghost" onClick={() => openModal('category')}>
          <Plus size={12} /> تصنيف
        </button>
      </div>

      {live.length === 0 ? (
        <div className="empty-state">
          <div className="empty-illustration">
            <Bookmark size={28} />
          </div>
          <h3>{snippets.filter((s) => !s.deletedAt).length === 0 ? 'المكتبة فاضية' : 'مفيش نتائج'}</h3>
          <button type="button" className="btn accent" onClick={() => openModal('snippet')}>
            <Plus size={14} /> احفظ أول مقتطف
          </button>
        </div>
      ) : (
        <div className="card-grid">
          {live.map((snippet) => {
            const tokens = colorTokens(snippet.color);
            const category = categories.find((c) => c.id === snippet.categoryId);
            return (
              <div
                key={snippet.id}
                className="card"
                style={{ borderInlineStart: `3px solid ${tokens.solid}` }}
                onContextMenu={(event) => {
                  event.preventDefault();
                  menu(event, snippet.id);
                }}
              >
                <div className="card-title">{snippet.title || 'مقتطف بدون عنوان'}</div>
                <p style={{ margin: 0, fontSize: 12.5, color: 'var(--text-dim)', whiteSpace: 'pre-wrap' }}>
                  {snippet.content.length > 220 ? `${snippet.content.slice(0, 220)}…` : snippet.content}
                </p>
                <div className="snippet-tags">
                  {category ? <span className="tag">{category.name}</span> : null}
                  {snippet.tags.map((tag) => (
                    <span key={tag} className="tag">
                      #{tag}
                    </span>
                  ))}
                </div>
                <div className="card-meta">
                  <span>{new Date(snippet.createdAt).toLocaleDateString('ar-EG')}</span>
                  <span className="spacer" />
                  <button
                    type="button"
                    className="icon-btn"
                    style={{ width: 24, height: 24 }}
                    title="إدراج في المشروع الحالي"
                    onClick={() => {
                      if (!project) {
                        showToast('افتح مشروع الأول', 'info');
                        return;
                      }
                      insertSnippet(project.id, snippet.id);
                    }}
                  >
                    <Plus size={13} />
                  </button>
                  <button
                    type="button"
                    className="icon-btn"
                    style={{ width: 24, height: 24 }}
                    title="نسخ"
                    onClick={() => void copy(snippet.content)}
                  >
                    <Clipboard size={13} />
                  </button>
                  <button
                    type="button"
                    className="icon-btn"
                    style={{ width: 24, height: 24 }}
                    title="تعديل"
                    onClick={() => openModal('snippet', snippet.id)}
                  >
                    <Pencil size={13} />
                  </button>
                  <button
                    type="button"
                    className="icon-btn"
                    style={{ width: 24, height: 24 }}
                    title="حذف"
                    onClick={() => trashSnippet(snippet.id)}
                  >
                    <Trash2 size={13} />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
