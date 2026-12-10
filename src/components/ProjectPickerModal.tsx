import { useMemo, useState } from 'react';
import { Copy, FolderInput } from 'lucide-react';
import { Modal } from './Modal';
import { useApp } from '../store/store';
import { useLiveProjects } from '../store/selectors';
import { colorTokens } from '../lib/palette';

interface Props {
  open: boolean;
  ids: string[];
  sourceProjectId: string;
  onClose: () => void;
}

/** Picks the project a sentence (or a selection) goes to, and whether it moves or is copied. */
export function ProjectPickerModal({ open, ids, sourceProjectId, onClose }: Props) {
  const projects = useLiveProjects();
  const transferSentences = useApp((s) => s.transferSentences);
  const showToast = useApp((s) => s.showToast);
  const [mode, setMode] = useState<'move' | 'copy'>('move');
  const [targetId, setTargetId] = useState<string | null>(null);

  const targets = useMemo(
    () => projects.filter((project) => project.id !== sourceProjectId),
    [projects, sourceProjectId],
  );

  const chosen = targets.find((project) => project.id === targetId) ?? null;

  const confirm = () => {
    if (!chosen) return;
    const count = transferSentences(chosen.id, ids, mode);
    if (count === 0) {
      showToast('مافيش جمل اتنقلت', 'info');
      onClose();
      return;
    }
    showToast(
      `${mode === 'copy' ? 'اتنسخت' : 'اتنقلت'} ${count} جملة إلى «${chosen.name}» — Ctrl+Z للتراجع`,
      'ok',
    );
    onClose();
  };

  return (
    <Modal
      open={open}
      title={ids.length > 1 ? `نقل ${ids.length} جملة إلى مشروع` : 'نقل الجملة إلى مشروع'}
      onClose={onClose}
      footer={
        <>
          <button type="button" className="btn ghost" onClick={onClose}>
            إلغاء
          </button>
          <button type="button" className="btn accent" onClick={confirm} disabled={!chosen}>
            {mode === 'copy' ? 'انسخ' : 'انقل'}
            {chosen ? ` إلى «${chosen.name}»` : ''}
          </button>
        </>
      }
    >
      <div className="row wrap" style={{ gap: 8 }}>
        <button
          type="button"
          className={`chip${mode === 'move' ? ' active' : ''}`}
          onClick={() => setMode('move')}
        >
          <FolderInput size={13} /> نقل
        </button>
        <button
          type="button"
          className={`chip${mode === 'copy' ? ' active' : ''}`}
          onClick={() => setMode('copy')}
        >
          <Copy size={13} /> نسخة (الأصل يفضل مكانه)
        </button>
      </div>

      {targets.length === 0 ? (
        <p className="hint" style={{ marginTop: 12 }}>
          مفيش مشروع تاني لسه — اعمل مشروع جديد الأول.
        </p>
      ) : (
        <div className="transfer-list" role="listbox" aria-label="اختر المشروع">
          {targets.map((project) => {
            const tokens = colorTokens(project.color);
            return (
              <button
                key={project.id}
                type="button"
                role="option"
                aria-selected={project.id === targetId}
                className={`transfer-row${project.id === targetId ? ' active' : ''}`}
                onClick={() => setTargetId(project.id)}
              >
                <span className="project-dot" style={{ background: tokens.solid }} />
                <span className="project-name">{project.name}</span>
                {project.description ? <span className="hint">{project.description}</span> : null}
              </button>
            );
          })}
        </div>
      )}
    </Modal>
  );
}
