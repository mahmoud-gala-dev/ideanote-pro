import { useEffect, useRef, useState } from 'react';
import {
  DndContext,
  PointerSensor,
  KeyboardSensor,
  closestCenter,
  pointerWithin,
  useSensor,
  useSensors,
} from '@dnd-kit/core';
import type { CollisionDetection } from '@dnd-kit/core';
import { sortableKeyboardCoordinates } from '@dnd-kit/sortable';
import { useApp } from './store/store';
import { useActiveProject } from './store/selectors';
import { Sidebar } from './components/Sidebar';
import { TopBar } from './components/TopBar';
import { Workspace } from './components/Workspace';
import { SnippetsPanel } from './components/SnippetsPanel';
import { BottomPanel } from './components/BottomPanel';
import { HomePage } from './pages/HomePage';
import { ProjectsPage } from './pages/ProjectsPage';
import { SnippetsPage } from './pages/SnippetsPage';
import { FavoritesPage } from './pages/FavoritesPage';
import { TrashPage } from './pages/TrashPage';
import { SettingsPage } from './pages/SettingsPage';
import { ContextMenuProvider } from './components/ContextMenu';
import { SearchOverlay } from './components/SearchOverlay';
import { ShortcutsModal } from './components/ShortcutsModal';
import { ProjectModal } from './components/ProjectModal';
import { SnippetModal } from './components/SnippetModal';
import { CategoryModal } from './components/CategoryModal';
import { ToastStack } from './components/Toast';
import { flushPersistence } from './lib/persist';
import { startTabPresence } from './lib/tabs';
import { isDemoId } from './lib/demo';
import { Minimize2, X } from 'lucide-react';
import { buildPlainText, downloadTextFile, safeFilename } from './lib/exporters';
import { FONT_SIZES } from './lib/palette';

export default function App() {
  const route = useApp((s) => s.route);
  const theme = useApp((s) => s.settings.theme);
  const fontFamily = useApp((s) => s.settings.fontFamily);
  const baseFontSize = useApp((s) => s.settings.baseFontSize);
  const project = useActiveProject();
  const multiTabOthers = useApp((s) => s.multiTabOthers);
  const multiTabDismissed = useApp((s) => s.multiTabDismissed);
  const setMultiTabOthers = useApp((s) => s.setMultiTabOthers);
  const dismissMultiTabNotice = useApp((s) => s.dismissMultiTabNotice);
  const focusMode = useApp((s) => s.focusMode);
  const toggleFocusMode = useApp((s) => s.toggleFocusMode);
  const [sidebarOpen, setSidebarOpen] = useState(false);

  useEffect(() => startTabPresence(setMultiTabOthers), [setMultiTabOthers]);

  // The demo shows up once in a browser that has never had it, then stays a normal project the
  // user owns: edit it, delete it, or bring it back from Settings.
  useEffect(() => {
    const key = 'ideanote-pro:demo-seeded';
    try {
      if (window.localStorage.getItem(key)) return;
      window.localStorage.setItem(key, '1');
    } catch {
      return;
    }
    const state = useApp.getState();
    if (state.projects.some((project) => isDemoId(project.id))) return;
    state.loadDemo();
  }, []);

  useEffect(() => {
    const root = document.documentElement;
    root.dataset.theme = theme;
    root.dataset.font = fontFamily;
    root.style.setProperty('--base-font-size', `${baseFontSize}px`);
    document.body.style.fontSize = `${baseFontSize}px`;
  }, [theme, fontFamily, baseFontSize]);

  useKeyboardShortcuts();

  const lastPointerRef = useRef<{ x: number; y: number } | null>(null);
  const dragOriginRef = useRef<'pointer' | 'other'>('other');

  useEffect(() => {
    const onMove = (event: PointerEvent) => {
      lastPointerRef.current = { x: event.clientX, y: event.clientY };
    };
    window.addEventListener('pointermove', onMove, true);
    return () => window.removeEventListener('pointermove', onMove, true);
  }, []);

  // The drop strip under the sentences wins whenever the pointer is inside it, otherwise the
  // nearest tile decides, which is what reordering needs.
  const collisionDetection: CollisionDetection = (args) => {
    // At the drop, dnd-kit can hand over no pointer coordinates. Falling back to the dragged
    // rect then would resolve the drop from where the drag started, so keep the last pointer
    // position of a pointer drag and hit-test with that.
    const point =
      args.pointerCoordinates ??
      (dragOriginRef.current === 'pointer' ? lastPointerRef.current : null);
    const underPointer = point ? collisionsAtPoint(args, point) : pointerWithin(args);
    const dropStrip = underPointer.find((collision) => collision.id === 'new-block');
    if (dropStrip) return [dropStrip];
    // A sidebar project row wins over the nearest tile, so a sentence can leave the project.
    const projectRow = underPointer.find((collision) => {
      const data = collision.data?.droppableContainer.data.current as { type?: string } | undefined;
      return data?.type === 'project';
    });
    if (projectRow) return [projectRow];
    if (underPointer.length > 0) return underPointer;
    return closestCenter(args);
  };

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  return (
    <ContextMenuProvider>
      <DndContext
        sensors={sensors}
        collisionDetection={collisionDetection}
        onDragStart={(event) => {
          dragOriginRef.current =
            typeof PointerEvent !== 'undefined' && event.activatorEvent instanceof PointerEvent
              ? 'pointer'
              : 'other';
        }}
      >
        <div className={`shell${focusMode ? ' focus-mode' : ''}`}>
          <Sidebar open={sidebarOpen} onNavigate={() => setSidebarOpen(false)} />
          <div className="main-col">
            <TopBar onToggleSidebar={() => setSidebarOpen((v) => !v)} />
            {multiTabOthers > 0 && !multiTabDismissed ? (
              <div className="multi-tab-notice" role="status">
                <span>
                  التطبيق مفتوح في تبويب آخر ({multiTabOthers}). تعديلات التبويب الآخر بتظهر هنا تلقائيًا، وآخر
                  حفظ هو اللي يكسب. أي جملة بتكتبها هنا مش هتتكتب من غير ما تعتمدها.
                </span>
                <button
                  type="button"
                  className="icon-btn"
                  onClick={dismissMultiTabNotice}
                  aria-label="إخفاء التنبيه"
                  title="إخفاء التنبيه"
                >
                  <X size={13} />
                </button>
              </div>
            ) : null}
            <div className="content" onClick={() => sidebarOpen && setSidebarOpen(false)}>
              {route.name === 'home' ? <HomePage /> : null}
              {route.name === 'projects' ? <ProjectsPage /> : null}
              {route.name === 'snippets' ? <SnippetsPage /> : null}
              {route.name === 'favorites' ? <FavoritesPage /> : null}
              {route.name === 'trash' ? <TrashPage /> : null}
              {route.name === 'settings' ? <SettingsPage /> : null}
              {route.name === 'project' ? (
                project ? (
                  <Workspace project={project} />
                ) : (
                  <div className="empty-state">
                    <h3>المشروع مش موجود</h3>
                    <p className="muted">يمكن اتحذف. افتح مشروع تاني من القائمة.</p>
                  </div>
                )
              ) : null}
            </div>
            {route.name === 'project' ? <BottomPanel /> : null}
          </div>
          <SnippetsPanel />
        </div>
      </DndContext>
      {focusMode ? (
        <button type="button" className="focus-exit" onClick={toggleFocusMode} title="خروج من وضع التركيز (Esc)">
          <Minimize2 size={14} /> خروج من التركيز
        </button>
      ) : null}
      <SearchOverlay />
      <ShortcutsModal />
      <ProjectModal />
      <SnippetModal />
      <CategoryModal />
      <ToastStack />
    </ContextMenuProvider>
  );
}

function collisionsAtPoint(
  args: Parameters<CollisionDetection>[0],
  point: { x: number; y: number },
) {
  const collisions: ReturnType<CollisionDetection> = [];
  for (const container of args.droppableContainers) {
    const rect = args.droppableRects.get(container.id);
    if (!rect) continue;
    if (point.x < rect.left || point.x > rect.right || point.y < rect.top || point.y > rect.bottom) continue;
    collisions.push({ id: container.id, data: { droppableContainer: container, value: 0 } });
  }
  return collisions;
}

function isTypingTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  const tag = target.tagName.toLowerCase();
  return tag === 'input' || tag === 'textarea' || tag === 'select' || target.isContentEditable;
}

function useKeyboardShortcuts() {
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const state = useApp.getState();
      const mod = event.ctrlKey || event.metaKey;
      const typing = isTypingTarget(event.target);

      if (event.key === '?' && !typing) {
        event.preventDefault();
        state.setShortcutsOpen(!state.shortcutsOpen);
        return;
      }
      if (event.key === 'Escape') {
        if (state.searchOpen) state.setSearchOpen(false);
        else if (state.editingId) state.setEditing(null);
        else if (state.focusMode) state.setFocusMode(false);
        else state.clearSelection();
        return;
      }
      if (mod && event.shiftKey && event.key.toLowerCase() === 'f') {
        event.preventDefault();
        state.toggleFocusMode();
        return;
      }
      if (!mod) {
        if ((event.key === 'Delete' || event.key === 'Backspace') && !typing && state.selection.length > 0) {
          event.preventDefault();
          state.deleteSentences(state.selection);
          return;
        }
        if (typing) return;
        const activeProjectId = state.ui.activeProjectId;
        const active = state.projects.find((p) => p.id === activeProjectId);
        const selected = state.sentences.filter((s) => state.selection.includes(s.id) && !s.deletedAt);
        const key = event.key.toLowerCase();

        if (key === 'h') {
          event.preventDefault();
          state.togglePanMode();
          return;
        }
        if (key === 'c') {
          event.preventDefault();
          state.toggleLinkMode();
          return;
        }
        if (active && (event.key === '1' || event.key === '2' || event.key === '3')) {
          event.preventDefault();
          state.setProjectLayout(active.id, event.key === '1' ? 'flow' : event.key === '2' ? 'vertical' : 'free');
          return;
        }
        if (event.key === 'F2' && selected.length === 1) {
          event.preventDefault();
          state.setSelection([selected[0].id]);
          state.setEditing(selected[0].id);
          return;
        }
        if (selected.length > 0) {
          if (event.altKey && (event.key === 'ArrowUp' || event.key === 'ArrowDown')) {
            event.preventDefault();
            state.nudgeSentences(state.selection, event.key === 'ArrowUp' ? -1 : 1);
            return;
          }
          if (!event.altKey && (key === 'b' || key === 'i' || key === 'u')) {
            event.preventDefault();
            state.toggleSentencesFlag(
              state.selection,
              key === 'b' ? 'bold' : key === 'i' ? 'italic' : 'underline',
            );
            return;
          }
          if (event.key === '+' || event.key === '=' || event.key === '-') {
            event.preventDefault();
            const current = selected[0].fontSize;
            const bigger = event.key !== '-';
            const next = bigger
              ? FONT_SIZES.find((size) => size > current) ?? current
              : [...FONT_SIZES].reverse().find((size) => size < current) ?? current;
            state.setSentencesFontSize(state.selection, next);
            return;
          }
        }
        return;
      }

      switch (event.key.toLowerCase()) {
        case 'z':
          if (typing) return;
          event.preventDefault();
          if (event.shiftKey) state.redo();
          else state.undo();
          break;
        case 'y':
          if (typing) return;
          event.preventDefault();
          state.redo();
          break;
        case 'n':
          if (typing) return;
          event.preventDefault();
          if (state.ui.activeProjectId) {
            const id = state.addSentence(state.ui.activeProjectId);
            if (id) {
              state.setSelection([id]);
              state.setEditing(id);
            }
          }
          break;
        case 'a':
          if (typing) return;
          event.preventDefault();
          state.selectAll();
          break;
        case 'd':
          if (typing) return;
          event.preventDefault();
          state.duplicateSentences(state.selection);
          break;
        case 'f':
          event.preventDefault();
          state.setSearchOpen(true);
          break;
        case 's':
          event.preventDefault();
          flushPersistence();
          state.showToast('تم الحفظ', 'ok');
          break;
        case 'g':
          if (typing) return;
          event.preventDefault();
          if (state.selection.length > 0 && state.ui.activeProjectId) {
            const id = state.createGroup(state.ui.activeProjectId, state.selection);
            if (id) state.showToast('تم إنشاء مجموعة من التحديد', 'ok');
          }
          break;
        case 'e': {
          if (typing) return;
          event.preventDefault();
          const project = state.projects.find((p) => p.id === state.ui.activeProjectId);
          if (!project) return;
          const list = state.sentences.filter((s) => !s.deletedAt && s.projectId === project.id);
          downloadTextFile(`${safeFilename(project.name)}.txt`, buildPlainText(project, list));
          state.showToast('تم تصدير نص المشروع', 'ok');
          break;
        }
        default:
          break;
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);
}
