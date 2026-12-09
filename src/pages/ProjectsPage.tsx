import { useMemo, useState } from 'react';
import { Copy, Download, FolderKanban, Pencil, Pin, Plus, Search, Trash2 } from 'lucide-react';
import { useApp } from '../store/store';
import { useLiveProjects } from '../store/selectors';
import { colorTokens } from '../lib/palette';
import { ProjectIcon } from '../components/icons';
import { useModal } from '../store/modals';
import { action, heading, separator, useContextMenu } from '../components/ContextMenu';
import { buildProjectFile, downloadTextFile, safeFilename } from '../lib/exporters';
import { liveSentences } from '../lib/text';

export function ProjectsPage() {
  const projects = useLiveProjects();
  const sentences = useApp((s) => s.sentences);
  const groups = useApp((s) => s.groups);
  const openProject = useApp((s) => s.openProject);
  const duplicateProject = useApp((s) => s.duplicateProject);
  const trashProject = useApp((s) => s.trashProject);
  const togglePinned = useApp((s) => s.toggleProjectPinned);
  const openModal = useModal((s) => s.open);
  const { openMenu } = useContextMenu();
  const [query, setQuery] = useState('');

  const filtered = useMemo(
    () =>
      projects.filter((project) =>
        query.trim()
          ? `${project.name} ${project.description}`.toLowerCase().includes(query.trim().toLowerCase())
          : true,
      ),
    [projects, query],
  );

  const menu = (event: React.MouseEvent, id: string) => {
    const project = projects.find((p) => p.id === id);
    if (!project) return;
    openMenu(event, [
      heading('p', project.name),
      action('open', 'فتح', () => openProject(project.id)),
      action('edit', 'تعديل البيانات', () => openModal('project', project.id), { icon: <Pencil size={14} /> }),
      action('duplicate', 'إنشاء نسخة', () => duplicateProject(project.id), { icon: <Copy size={14} /> }),
      action(project.pinned ? 'unpin' : 'pin', project.pinned ? 'إلغاء التثبيت' : 'تثبيت', () =>
        togglePinned(project.id),
      { icon: <Pin size={14} /> }),
      action(
        'export',
        'تصدير JSON',
        () =>
          downloadTextFile(
            `${safeFilename(project.name)}.ideanote.json`,
            buildProjectFile(project, liveSentences(sentences.filter((s) => s.projectId === project.id)), groups),
            'application/json',
          ),
        { icon: <Download size={14} /> },
      ),
      separator,
      action('delete', 'نقل لسلة المحذوفات', () => trashProject(project.id), {
        icon: <Trash2 size={14} />,
        danger: true,
      }),
    ]);
  };

  return (
    <div className="page">
      <div className="page-head">
        <div>
          <h1 className="page-title">المشاريع</h1>
          <p className="page-sub">{projects.length} مشروع — كل مشروع مساحة عمل مستقلة بجملها ومقتطفاتها.</p>
        </div>
        <div className="row">
          <div className="search-field">
            <Search size={14} />
            <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="بحث في المشاريع…" />
          </div>
          <button type="button" className="btn accent" onClick={() => openModal('project')}>
            <Plus size={14} /> مشروع جديد
          </button>
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="empty-state">
          <div className="empty-illustration">
            <FolderKanban size={28} />
          </div>
          <h3>{projects.length === 0 ? 'مفيش مشاريع لسه' : 'مفيش نتائج للبحث'}</h3>
          {projects.length === 0 ? (
            <button type="button" className="btn accent" onClick={() => openModal('project')}>
              <Plus size={14} /> اعمل أول مشروع
            </button>
          ) : null}
        </div>
      ) : (
        <div className="card-grid">
          {filtered.map((project) => {
            const count = sentences.filter((s) => !s.deletedAt && s.projectId === project.id).length;
            const tokens = colorTokens(project.color);
            return (
              <div
                key={project.id}
                className="card clickable"
                onClick={() => openProject(project.id)}
                onContextMenu={(event) => {
                  event.preventDefault();
                  menu(event, project.id);
                }}
                role="button"
                tabIndex={0}
                onKeyDown={(event) => event.key === 'Enter' && openProject(project.id)}
              >
                <div className="card-title">
                  <span className="project-dot" style={{ background: tokens.solid }}>
                    <ProjectIcon name={project.icon} size={11} />
                  </span>
                  <span style={{ flex: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    {project.name}
                  </span>
                  {project.pinned ? <Pin size={12} className="muted" /> : null}
                </div>
                <div className="card-desc">{project.description || 'بدون وصف'}</div>
                <div className="card-meta">
                  <span>{count} جملة</span>
                  <span>•</span>
                  <span>آخر تعديل {new Date(project.updatedAt).toLocaleDateString('ar-EG')}</span>
                  <span className="spacer" />
                  <button
                    type="button"
                    className="icon-btn"
                    style={{ width: 22, height: 22 }}
                    onClick={(event) => {
                      event.stopPropagation();
                      openModal('project', project.id);
                    }}
                    title="تعديل"
                  >
                    <Pencil size={12} />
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
