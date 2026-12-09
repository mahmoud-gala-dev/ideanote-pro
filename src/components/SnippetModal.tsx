import { useEffect, useState } from 'react';
import { useApp } from '../store/store';
import { useModal } from '../store/modals';
import { Modal } from './Modal';
import { SENTENCE_COLORS } from '../lib/palette';
import type { ColorKey } from '../types';

export function SnippetModal() {
  const kind = useModal((s) => s.kind);
  const editingId = useModal((s) => s.id);
  const close = useModal((s) => s.close);
  const snippets = useApp((s) => s.snippets);
  const categories = useApp((s) => s.categories);
  const createSnippet = useApp((s) => s.createSnippet);
  const updateSnippet = useApp((s) => s.updateSnippet);
  const createCategory = useApp((s) => s.createCategory);
  const showToast = useApp((s) => s.showToast);

  const editing = kind === 'snippet' && editingId ? snippets.find((s) => s.id === editingId) ?? null : null;
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [color, setColor] = useState<ColorKey>('green');
  const [categoryId, setCategoryId] = useState<string>('');
  const [tags, setTags] = useState('');
  const [newCategory, setNewCategory] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (kind !== 'snippet') return;
    setTitle(editing?.title ?? '');
    setContent(editing?.content ?? '');
    setColor(editing?.color ?? 'green');
    setCategoryId(editing?.categoryId ?? '');
    setTags((editing?.tags ?? []).join(', '));
    setNewCategory('');
    setError('');
  }, [kind, editing]);

  const submit = () => {
    if (!content.trim()) {
      setError('المحتوى مطلوب');
      return;
    }
    const payload = {
      title: title.trim() || content.trim().slice(0, 40),
      content: content.trim(),
      color,
      categoryId: categoryId || null,
      tags: tags
        .split(/[,،]/)
        .map((tag) => tag.trim().replace(/^#/, ''))
        .filter(Boolean),
    };
    if (editing) {
      updateSnippet(editing.id, payload);
      showToast('تم تحديث المقتطف', 'ok');
    } else {
      createSnippet(payload);
      showToast('تم حفظ المقتطف في المكتبة', 'ok');
    }
    close();
  };

  return (
    <Modal
      open={kind === 'snippet'}
      title={editing ? 'تعديل المقتطف' : 'مقتطف جديد'}
      onClose={close}
      footer={
        <>
          <button type="button" className="btn ghost" onClick={close}>
            إلغاء
          </button>
          <button type="button" className="btn accent" onClick={submit}>
            {editing ? 'حفظ التعديلات' : 'حفظ المقتطف'}
          </button>
        </>
      }
    >
      <div className="form-grid">
        <div className="form-field">
          <label htmlFor="snippet-title">العنوان</label>
          <input
            id="snippet-title"
            value={title}
            onChange={(event) => setTitle(event.target.value)}
            placeholder="مثال: نصائح لبرمجة أفضل"
            maxLength={120}
          />
        </div>
        <div className="form-field">
          <label htmlFor="snippet-content">المحتوى *</label>
          <textarea
            id="snippet-content"
            rows={6}
            value={content}
            autoFocus
            onChange={(event) => {
              setContent(event.target.value);
              setError('');
            }}
            placeholder="كلمة، جملة، فقرة، أو نص طويل…"
          />
          {error ? <span className="hint danger-text">{error}</span> : null}
        </div>
        <div className="row wrap">
          <div className="form-field" style={{ flex: 1, minWidth: 160 }}>
            <label htmlFor="snippet-category">التصنيف</label>
            <select id="snippet-category" value={categoryId} onChange={(event) => setCategoryId(event.target.value)}>
              <option value="">بدون تصنيف</option>
              {categories.map((category) => (
                <option key={category.id} value={category.id}>
                  {category.name}
                </option>
              ))}
            </select>
          </div>
          <div className="form-field" style={{ flex: 1, minWidth: 160 }}>
            <label htmlFor="new-category">تصنيف جديد</label>
            <div className="row">
              <input
                id="new-category"
                value={newCategory}
                onChange={(event) => setNewCategory(event.target.value)}
                placeholder="اسم التصنيف"
                style={{ flex: 1 }}
              />
              <button
                type="button"
                className="btn small"
                onClick={() => {
                  if (!newCategory.trim()) return;
                  createCategory(newCategory.trim());
                  setNewCategory('');
                  showToast('تم إضافة التصنيف', 'ok');
                }}
              >
                إضافة
              </button>
            </div>
          </div>
        </div>
        <div className="form-field">
          <label htmlFor="snippet-tags">الوسوم (بفاصلة)</label>
          <input
            id="snippet-tags"
            value={tags}
            onChange={(event) => setTags(event.target.value)}
            placeholder="أفكار, تصميم, تسويق"
          />
        </div>
        <div className="form-field">
          <label>اللون</label>
          <div className="swatches">
            {SENTENCE_COLORS.map((token) => (
              <button
                key={token.key}
                type="button"
                className={`swatch${color === token.key ? ' active' : ''}`}
                style={{ background: token.solid }}
                title={token.labelAr}
                onClick={() => setColor(token.key)}
              />
            ))}
          </div>
        </div>
      </div>
    </Modal>
  );
}
