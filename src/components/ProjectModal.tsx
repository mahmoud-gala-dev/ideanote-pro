import { useEffect, useState } from 'react';
import { useApp } from '../store/store';
import { useModal } from '../store/modals';
import { Modal } from './Modal';
import { PROJECT_ICONS, SENTENCE_COLORS, colorTokens } from '../lib/palette';
import { ICONS } from './icons';
import type { ColorKey } from '../types';

export function ProjectModal() {
  const kind = useModal((s) => s.kind);
  const editingId = useModal((s) => s.id);
  const close = useModal((s) => s.close);
  const projects = useApp((s) => s.projects);
  const createProject = useApp((s) => s.createProject);
  const updateProject = useApp((s) => s.updateProject);
  const showToast = useApp((s) => s.showToast);

  const editing = kind === 'project' && editingId ? projects.find((p) => p.id === editingId) ?? null : null;
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [color, setColor] = useState<ColorKey>('cyan');
  const [icon, setIcon] = useState('folder');
  const [error, setError] = useState('');

  useEffect(() => {
    if (kind !== 'project') return;
    setName(editing?.name ?? '');
    setDescription(editing?.description ?? '');
    setColor(editing?.color ?? 'cyan');
    setIcon(editing?.icon ?? 'folder');
    setError('');
  }, [kind, editing]);

  const submit = () => {
    const trimmed = name.trim();
    if (!trimmed) {
      setError('اسم المشروع مطلوب');
      return;
    }
    if (editing) {
      updateProject(editing.id, { name: trimmed, description: description.trim(), color, icon });
      showToast('تم تحديث المشروع', 'ok');
    } else {
      createProject({ name: trimmed, description: description.trim(), color, icon });
      showToast('تم إنشاء المشروع — ابدأ بإضافة جمل', 'ok');
    }
    close();
  };

  return (
    <Modal
      open={kind === 'project'}
      title={editing ? 'تعديل المشروع' : 'مشروع جديد'}
      onClose={close}
      footer={
        <>
          <button type="button" className="btn ghost" onClick={close}>
            إلغاء
          </button>
          <button type="button" className="btn accent" onClick={submit}>
            {editing ? 'حفظ التعديلات' : 'إنشاء المشروع'}
          </button>
        </>
      }
    >
      <div className="form-grid">
        <div className="form-field">
          <label htmlFor="project-name">اسم المشروع *</label>
          <input
            id="project-name"
            value={name}
            autoFocus
            onChange={(event) => {
              setName(event.target.value);
              setError('');
            }}
            onKeyDown={(event) => {
              if (event.key === 'Enter') submit();
            }}
            placeholder="مثال: تطوير اللعبة"
            maxLength={120}
          />
          {error ? <span className="hint danger-text">{error}</span> : null}
        </div>
        <div className="form-field">
          <label htmlFor="project-desc">الوصف</label>
          <textarea
            id="project-desc"
            rows={3}
            value={description}
            onChange={(event) => setDescription(event.target.value)}
            placeholder="فكرة المشروع في سطرين"
            maxLength={400}
          />
        </div>
        <div className="form-field">
          <label>اللون المميز</label>
          <div className="swatches">
            {SENTENCE_COLORS.map((token) => (
              <button
                key={token.key}
                type="button"
                className={`swatch${color === token.key ? ' active' : ''}`}
                style={{ background: token.solid }}
                title={`${token.labelAr} / ${token.labelEn}`}
                onClick={() => setColor(token.key)}
              />
            ))}
          </div>
        </div>
        <div className="form-field">
          <label>الأيقونة</label>
          <div className="icon-picker">
            {PROJECT_ICONS.map((key) => {
              const Icon = ICONS[key] ?? ICONS.folder;
              return (
                <button
                  key={key}
                  type="button"
                  className={`icon-option${icon === key ? ' active' : ''}`}
                  onClick={() => setIcon(key)}
                  title={key}
                >
                  <Icon size={15} />
                </button>
              );
            })}
          </div>
        </div>
        <div className="row small muted">
          <span
            style={{
              width: 26,
              height: 26,
              borderRadius: 8,
              background: colorTokens(color).solid,
              display: 'inline-grid',
              placeItems: 'center',
              color: '#fff',
            }}
          >
            {(() => {
              const Icon = ICONS[icon] ?? ICONS.folder;
              return <Icon size={13} />;
            })()}
          </span>
          معاينة سريعة
        </div>
      </div>
    </Modal>
  );
}
