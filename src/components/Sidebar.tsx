import { useMemo } from 'react';
import { useDroppable } from '@dnd-kit/core';
import {
  Bookmark,
  Copy,
  Download,
  Feather,
  FolderKanban,
  Home,
  Keyboard,
  Moon,
  Pencil,
  Pin,
  PinOff,
  Plus,
  Settings,
  Star,
  Sun,
  Trash,
  Trash2,
} from 'lucide-react';
import { useApp } from '../store/store';
import { useLiveProjects, useStats } from '../store/selectors';
import { colorTokens } from '../lib/palette';
import { action, heading, separator, useContextMenu } from './ContextMenu';
import { useModal } from '../store/modals';
import { buildProjectFile, downloadTextFile, safeFilename } from '../lib/exporters';
import { liveSentences } from '../lib/text';
import type { Project } from '../types';

/** A sidebar project row that also accepts a sentence dragged out of another project. */
function ProjectRow({
  project,
  active,
  count,
  onOpen,
  onMenu,
}: {
  project: Project;
  active: boolean;
  count: number;
  onOpen: () => void;
  onMenu: (event: React.MouseEvent) => void;
}) {
  const tokens = colorTokens(project.color);
  const { setNodeRef, isOver, active: dragging } = useDroppable({
    id: `project-drop-${project.id}`,
    data: { type: 'project', projectId: project.id },
  });
  const draggingSentence = (dragging?.data.current as { type?: string } | undefined)?.type === 'sentence';
  const dropReady = draggingSentence && !active;
  const className = [
    'project-row',
    active ? 'active' : '',
    dropReady ? 'drop-ready' : '',
    dropReady && isOver ? 'drop-over' : '',
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <button
      ref={setNodeRef}
      type="button"
      className={className}
      onClick={onOpen}
      onContextMenu={(event) => {
        event.preventDefault();
        onMenu(event);
      }}
      title={
        dropReady
          ? `أفلت الجملة في «${project.name}» — Ctrl أو Alt للإفلات كنسخة`
          : `${project.name} — ${count} جملة`
      }
    >
      <span className="project-dot" style={{ background: tokens.solid }}>
        {project.pinned ? <Pin size={10} /> : null}
      </span>
      <span className="project-name">{project.name}</span>
      <span className="project-count">{dropReady && isOver ? 'أفلت' : count}</span>
    </button>
  );
}

const NAV = [
  { name: 'home', label: 'الرئيسية', en: 'Home', icon: Home },
  { name: 'projects', label: 'المشاريع', en: 'Projects', icon: FolderKanban },
  { name: 'snippets', label: 'المقتطفات المحفوظة', en: 'Snippets', icon: Bookmark },
  { name: 'favorites', label: 'المفضلة', en: 'Favorites', icon: Star },
  { name: 'trash', label: 'سلة المحذوفات', en: 'Trash', icon: Trash2 },
  { name: 'settings', label: 'الإعدادات', en: 'Settings', icon: Settings },
] as const;

export function Sidebar({ onNavigate, open }: { onNavigate?: () => void; open?: boolean }) {
  const route = useApp((s) => s.route);
  const setRoute = useApp((s) => s.setRoute);
  const openProject = useApp((s) => s.openProject);
  const projects = useLiveProjects();
  const sentences = useApp((s) => s.sentences);
  const stats = useStats();
  const theme = useApp((s) => s.settings.theme);
  const setTheme = useApp((s) => s.setTheme);
  const setShortcutsOpen = useApp((s) => s.setShortcutsOpen);
  const duplicateProject = useApp((s) => s.duplicateProject);
  const trashProject = useApp((s) => s.trashProject);
  const togglePinned = useApp((s) => s.toggleProjectPinned);
  const groups = useApp((s) => s.groups);
  const openModal = useModal((s) => s.open);
  const { openMenu } = useContextMenu();

  const counts = useMemo(() => {
    const map = new Map<string, number>();
    for (const project of projects) {
      map.set(project.id, sentences.filter((s) => !s.deletedAt && s.projectId === project.id).length);
    }
    return map;
  }, [projects, sentences]);

  const go = (name: string) => {
    setRoute({ name: name as never });
    onNavigate?.();
  };

  const projectMenu = (event: React.MouseEvent, projectId: string) => {
    const project = projects.find((p) => p.id === projectId);
    if (!project) return;
    openMenu(event, [
      heading('p', project.name),
      action('open', 'فتح في تاب', () => openProject(project.id)),
      action('edit', 'تعديل البيانات', () => openModal('project', project.id), { icon: <Pencil size={14} /> }),
      action('duplicate', 'إنشاء نسخة', () => duplicateProject(project.id), { icon: <Copy size={14} /> }),
      action(project.pinned ? 'unpin' : 'pin', project.pinned ? 'إلغاء التثبيت' : 'تثبيت في الأعلى', () =>
        togglePinned(project.id),
      { icon: project.pinned ? <PinOff size={14} /> : <Pin size={14} /> }),
      separator,
      action(
        'export',
        'تصدير المشروع (JSON)',
        () => {
          const list = liveSentences(sentences.filter((s) => s.projectId === project.id));
          downloadTextFile(
            `${safeFilename(project.name)}.ideanote.json`,
            buildProjectFile(project, list, groups, useApp.getState().links),
            'application/json',
          );
        },
        { icon: <Download size={14} /> },
      ),
      action('delete', 'نقل لسلة المحذوفات', () => trashProject(project.id), {
        icon: <Trash size={14} />,
        danger: true,
      }),
    ]);
  };

  return (
    <aside className={`sidebar${open ? ' open' : ''}`}>
      <div className="brand">
        <div className="brand-mark">
          <Feather size={18} />
        </div>
        <div className="brand-text">
          <span className="brand-title">IdeaNote Pro</span>
          <span className="brand-sub">SMART SENTENCE WORKSPACE</span>
        </div>
      </div>

      <button type="button" className="btn-primary" onClick={() => openModal('project')}>
        <Plus size={16} /> مشروع جديد
      </button>

      <div className="side-section">
        <div className="side-heading">
          <span>مشاريعي</span>
          <span className="en">PROJECTS</span>
        </div>
        {projects.length === 0 ? (
          <p className="hint" style={{ padding: '2px 8px', margin: 0 }}>
            مفيش مشاريع لسه. ابدأ بـ «مشروع جديد».
          </p>
        ) : null}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 2, maxHeight: 260, overflow: 'auto' }}>
          {projects.map((project) => (
            <ProjectRow
              key={project.id}
              project={project}
              active={route.name === 'project' && route.projectId === project.id}
              count={counts.get(project.id) ?? 0}
              onOpen={() => {
                openProject(project.id);
                onNavigate?.();
              }}
              onMenu={(event) => projectMenu(event, project.id)}
            />
          ))}
        </div>
      </div>

      <div className="side-section">
        <div className="side-heading">
          <span>التنقل</span>
          <span className="en">NAVIGATION</span>
        </div>
        {NAV.map((item) => {
          const Icon = item.icon;
          const active = route.name === item.name;
          return (
            <button
              key={item.name}
              type="button"
              className={`nav-item${active ? ' active' : ''}`}
              onClick={() => go(item.name)}
            >
              <Icon size={15} />
              <span>{item.label}</span>
              <span className="nav-en">{item.en}</span>
            </button>
          );
        })}
      </div>

      <div className="stats-card">
        <span className="side-heading" style={{ padding: 0 }}>
          إحصائيات سريعة
        </span>
        <div className="stats-row">
          <span>إجمالي الجمل</span>
          <b>{stats.sentences}</b>
        </div>
        <div className="stats-row">
          <span>المشاريع</span>
          <b>{stats.projects}</b>
        </div>
        <div className="stats-row">
          <span>المقتطفات</span>
          <b>{stats.snippets}</b>
        </div>
        <div className="stats-row">
          <span>المجموعات</span>
          <b>{stats.groups}</b>
        </div>
      </div>

      <div className="side-footer">
        <button
          type="button"
          className={`icon-btn${theme === 'dark' ? ' active' : ''}`}
          onClick={() => setTheme('dark')}
          title="الوضع الغامق"
        >
          <Moon size={15} />
        </button>
        <button
          type="button"
          className={`icon-btn${theme === 'light' ? ' active' : ''}`}
          onClick={() => setTheme('light')}
          title="الوضع الفاتح"
        >
          <Sun size={15} />
        </button>
        <span className="spacer" />
        <button type="button" className="icon-btn" onClick={() => setShortcutsOpen(true)} title="اختصارات الكيبورد">
          <Keyboard size={15} />
        </button>
        <button type="button" className="icon-btn" onClick={() => go('settings')} title="الإعدادات">
          <Settings size={15} />
        </button>
      </div>
    </aside>
  );
}
