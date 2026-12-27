import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { CSSProperties, MouseEvent as ReactMouseEvent, PointerEvent as ReactPointerEvent, ReactNode } from 'react';
import { useDndMonitor, useDraggable, useDroppable } from '@dnd-kit/core';
import { SortableContext, arrayMove, rectSortingStrategy, useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import {
  ArrowDown,
  ArrowUp,
  ChevronDown,
  ChevronLeft,
  ChevronsDownUp,
  Clipboard,
  Copy,
  FilePlus2,
  FileText,
  FolderInput,
  GripVertical,
  Layers,
  LayoutGrid,
  Link2,
  Palette,
  List,
  Focus,
  Camera,
  Crosshair,
  Maximize,
  MousePointerClick,
  Pencil,
  Plus,
  Scissors,
  Star,
  StickyNote,
  Trash2,
  Ungroup,
} from 'lucide-react';
import type { ColorKey, Project, Sentence, SentenceGroup, SentenceLink, SentenceType } from '../types';
import { blocksOf, useApp } from '../store/store';
import { useProjectSentences } from '../store/selectors';
import { SENTENCE_COLORS, colorTokens } from '../lib/palette';
import { resolveSentenceColor } from '../lib/colors';
import { splitText, toPlainText } from '../lib/text';
import { isMergeDrop, splitPastedLines } from '../lib/dragDrop';
import { SentenceTile } from './SentenceTile';
import { LinkLayer } from './LinkLayer';
import type { LinkDraft } from './LinkLayer';
import { CaptureModal } from './CaptureModal';
import type { CaptureMode, CaptureShot } from './CaptureModal';
import { captureNode, cropToDataUrl } from '../lib/capture';
import { EditorToolbar } from './EditorToolbar';
import { ArticleModal } from './ArticleModal';
import { ProjectPickerModal } from './ProjectPickerModal';
import { action, heading, separator, submenu, swatchRow, useContextMenu } from './ContextMenu';
import type { MenuEntry } from './ContextMenu';
import { Modal } from './Modal';
import { buildPlainText, downloadTextFile, safeFilename } from '../lib/exporters';

interface TileInjectedProps {
  dragHandleProps?: Record<string, unknown>;
  setNodeRef?: (node: HTMLElement | null) => void;
  style?: CSSProperties;
  dragging?: boolean;
}

export function Workspace({ project }: { project: Project }) {
  const sentences = useProjectSentences(project.id);
  const selection = useApp((s) => s.selection);
  const types = useApp((s) => s.types);
  const theme = useApp((s) => s.settings.theme);
  const groups = useApp((s) => s.groups);
  const editingId = useApp((s) => s.editingId);
  const setSelection = useApp((s) => s.setSelection);
  const toggleSelection = useApp((s) => s.toggleSelection);
  const setEditing = useApp((s) => s.setEditing);
  const addSentence = useApp((s) => s.addSentence);
  const updateSentence = useApp((s) => s.updateSentence);
  const deleteSentences = useApp((s) => s.deleteSentences);
  const duplicateSentences = useApp((s) => s.duplicateSentences);
  const duplicateSentencesAt = useApp((s) => s.duplicateSentencesAt);
  const toggleFlag = useApp((s) => s.toggleSentencesFlag);
  const setType = useApp((s) => s.setSentencesType);
  const setColor = useApp((s) => s.setSentencesColorOverride);
  const splitSentence = useApp((s) => s.splitSentence);
  const createGroup = useApp((s) => s.createGroup);
  const updateGroup = useApp((s) => s.updateGroup);
  const dissolveGroup = useApp((s) => s.dissolveGroup);
  const moveGroup = useApp((s) => s.moveGroup);
  const removeFromGroup = useApp((s) => s.removeFromGroup);
  const moveSentences = useApp((s) => s.moveSentences);
  const transferSentences = useApp((s) => s.transferSentences);
  const projects = useApp((s) => s.projects);
  const setFreePositions = useApp((s) => s.setFreePositions);
  const setOwnLine = useApp((s) => s.setSentencesOwnLine);
  const mergeInto = useApp((s) => s.mergeInto);
  const addSentences = useApp((s) => s.addSentences);
  const moveBlock = useApp((s) => s.moveBlock);
  const toggleFocusMode = useApp((s) => s.toggleFocusMode);
  const focusMode = useApp((s) => s.focusMode);
  const panMode = useApp((s) => s.panMode);
  const togglePanMode = useApp((s) => s.togglePanMode);
  const linkMode = useApp((s) => s.linkMode);
  const toggleLinkMode = useApp((s) => s.toggleLinkMode);
  const links = useApp((s) => s.links);
  const addLink = useApp((s) => s.addLink);
  const removeLink = useApp((s) => s.removeLink);
  const setProjectLayout = useApp((s) => s.setProjectLayout);
  const selectAll = useApp((s) => s.selectAll);
  const clearSelection = useApp((s) => s.clearSelection);
  const insertSnippet = useApp((s) => s.insertSnippet);
  const addToGroup = useApp((s) => s.addToGroup);
  const saveTabState = useApp((s) => s.saveTabState);
  const showToast = useApp((s) => s.showToast);

  const { openMenu } = useContextMenu();
  const surfaceRef = useRef<HTMLDivElement | null>(null);
  const stageRef = useRef<HTMLDivElement | null>(null);
  // Live DOM node of every sentence: the arrow layer measures them to stay attached.
  const tileNodes = useRef<Map<string, HTMLElement>>(new Map());
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const panRef = useRef(pan);
  panRef.current = pan;
  const [selectedLinkId, setSelectedLinkId] = useState<string | null>(null);
  const [linkDraft, setLinkDraft] = useState<LinkDraft | null>(null);
  const [linkFrom, setLinkFrom] = useState<string | null>(null);
  const [captureOpen, setCaptureOpen] = useState(false);
  const scrollTimer = useRef<number | null>(null);
  const [splitTarget, setSplitTarget] = useState<Sentence | null>(null);
  const [draggingId, setDraggingId] = useState<string | null>(null);
  const [mergeTargetId, setMergeTargetId] = useState<string | null>(null);
  const [articleOpen, setArticleOpen] = useState(false);
  const pointerRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  // Alt while dropping on a project row copies the sentence instead of moving it.
  const copyModifierRef = useRef(false);
  const [transferIds, setTransferIds] = useState<string[] | null>(null);
  const [noteTarget, setNoteTarget] = useState<Sentence | null>(null);

  const projectGroups = useMemo(() => groups.filter((g) => g.projectId === project.id), [groups, project.id]);
  const projectLinks = useMemo(
    () => links.filter((link) => link.projectId === project.id),
    [links, project.id],
  );
  const groupById = useMemo(() => new Map(projectGroups.map((g) => [g.id, g])), [projectGroups]);
  const sentenceById = useMemo(() => new Map(sentences.map((s) => [s.id, s])), [sentences]);
  const selectedSentences = useMemo(() => sentences.filter((s) => selection.includes(s.id)), [sentences, selection]);
  const orderedIds = useMemo(() => sentences.map((s) => s.id), [sentences]);

  useEffect(() => {
    const tab = useApp.getState().ui.tabs[project.id];
    const node = surfaceRef.current;
    if (node && tab) node.scrollTop = tab.scrollTop;
    if (node && project.layout === 'free') {
      // The canvas is LTR inside an RTL scroller, so its origin sits at the far end: start there
      // instead of leaving the tiles off-screen to the left.
      node.scrollLeft = -(node.scrollWidth - node.clientWidth);
    }
  }, [project.id, project.layout]);

  useEffect(() => {
    if (project.layout !== 'free') return;
    const missing = sentences.filter((s) => s.freeX === null || s.freeY === null);
    if (missing.length === 0) return;
    const width = surfaceRef.current?.clientWidth ?? 900;
    const columns = Math.max(1, Math.floor(width / 330));
    const positions: Record<string, { x: number; y: number }> = {};
    missing.forEach((sentence) => {
      const index = sentences.findIndex((s) => s.id === sentence.id);
      positions[sentence.id] = {
        x: (index % columns) * 330 + 8,
        y: Math.floor(index / columns) * 92 + 8,
      };
    });
    setFreePositions(project.id, positions);
  }, [project.layout, project.id, sentences, setFreePositions]);

  useEffect(() => {
    // Ctrl (or Cmd, or Alt) while dragging drops a copy and leaves the original where it was.
    const copying = (event: { altKey: boolean; ctrlKey: boolean; metaKey: boolean }) =>
      event.altKey || event.ctrlKey || event.metaKey;
    const onMove = (event: PointerEvent) => {
      pointerRef.current = { x: event.clientX, y: event.clientY };
      copyModifierRef.current = copying(event);
    };
    const onKey = (event: KeyboardEvent) => {
      copyModifierRef.current = copying(event);
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('keydown', onKey);
    window.addEventListener('keyup', onKey);
    return () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('keyup', onKey);
    };
  }, []);

  const handleScroll = () => {
    if (scrollTimer.current) window.clearTimeout(scrollTimer.current);
    const node = surfaceRef.current;
    if (!node) return;
    const top = node.scrollTop;
    scrollTimer.current = window.setTimeout(() => saveTabState(project.id, { scrollTop: top }), 700);
  };

  const newSentence = useCallback(
    (afterId?: string | null) => {
      const id = addSentence(project.id, { afterId: afterId ?? (selection.length === 1 ? selection[0] : null) });
      if (id) {
        setEditing(id);
        setSelection([id]);
      }
    },
    [addSentence, project.id, selection, setEditing, setSelection],
  );

  const newSentenceAtEnd = () => {
    const id = addSentence(project.id, { afterId: null });
    if (id) {
      setEditing(id);
      setSelection([id]);
    }
  };

  // Hand tool: drag the surface to pan. Space (held) and the middle mouse button pan too.
  const [panning, setPanning] = useState(false);
  const [spacePan, setSpacePan] = useState(false);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.code !== 'Space') return;
      const target = event.target as HTMLElement | null;
      const tag = target?.tagName.toLowerCase();
      const typing = !!target && (target.isContentEditable || tag === 'input' || tag === 'textarea' || tag === 'select');
      if (typing || useApp.getState().editingId) return;
      if (event.type === 'keydown') event.preventDefault();
      setSpacePan(event.type === 'keydown');
    };
    window.addEventListener('keydown', onKey);
    window.addEventListener('keyup', onKey);
    return () => {
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('keyup', onKey);
    };
  }, []);

  const startPan = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (event.button !== 0 && event.button !== 1) return;
    event.preventDefault();
    const origin = { x: event.clientX, y: event.clientY, base: { ...panRef.current } };
    setPanning(true);
    const onMove = (move: PointerEvent) => {
      // Free panning in every direction, even where there is nothing to scroll: the canvas is
      // moved under the pointer like a board on a desk.
      setPan({
        x: origin.base.x + (move.clientX - origin.x),
        y: origin.base.y + (move.clientY - origin.y),
      });
    };
    const onUp = () => {
      setPanning(false);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
  };

  // A new project or a different layout starts from the canvas's own position.
  useEffect(() => {
    setPan({ x: 0, y: 0 });
  }, [project.id, project.layout]);

  // ---- arrows between sentences -------------------------------------------------

  const registerTile = useCallback((id: string, node: HTMLElement | null) => {
    if (node) tileNodes.current.set(id, node);
    else tileNodes.current.delete(id);
  }, []);

  const colorForSentence = useCallback(
    (id: string) => {
      const sentence = sentenceById.get(id);
      if (!sentence) return 'var(--text-dim)';
      return colorTokens(resolveSentenceColor(sentence, types)).solid;
    },
    [sentenceById, types],
  );

  const startLinkDrag = (event: ReactPointerEvent<HTMLElement>, fromId: string) => {
    event.preventDefault();
    event.stopPropagation();
    setSelectedLinkId(null);
    setLinkDraft({ from: fromId, x: event.clientX, y: event.clientY });
    const onMove = (move: PointerEvent) => {
      setLinkDraft((draft) => (draft ? { ...draft, x: move.clientX, y: move.clientY } : draft));
    };
    const onUp = (up: PointerEvent) => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      setLinkDraft(null);
      const element = document.elementFromPoint(up.clientX, up.clientY) as HTMLElement | null;
      const targetId = element?.closest('[data-sentence-id]')?.getAttribute('data-sentence-id') ?? null;
      if (!targetId) return;
      if (targetId === fromId) {
        showToast('السهم لازم يوصل لجملة تانية', 'info');
        return;
      }
      if (addLink(project.id, fromId, targetId)) showToast('اتعمل السهم — دوس عليه عشان تحذفه', 'ok');
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  };

  /** Link tool: first click picks the start sentence, second click draws the arrow. */
  const handleLinkClick = (event: ReactMouseEvent<HTMLDivElement>): boolean => {
    if (!linkMode) return false;
    const tile = (event.target as HTMLElement).closest('[data-sentence-id]') as HTMLElement | null;
    const id = tile?.getAttribute('data-sentence-id') ?? null;
    if (!id) return false;
    event.stopPropagation();
    if (!linkFrom) {
      setLinkFrom(id);
      showToast('دوس على الجملة اللي السهم هيشاور عليها', 'info');
      return true;
    }
    if (linkFrom === id) {
      setLinkFrom(null);
      return true;
    }
    if (addLink(project.id, linkFrom, id)) showToast('اتعمل السهم — دوس عليه عشان تحذفه', 'ok');
    setLinkFrom(null);
    return true;
  };

  useEffect(() => {
    if (!linkFrom && !selectedLinkId) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      setLinkFrom(null);
      setSelectedLinkId(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [linkFrom, selectedLinkId]);

  // Delete removes the arrow that is selected, without touching the selected sentences.
  useEffect(() => {
    if (!selectedLinkId) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== 'Delete' && event.key !== 'Backspace') return;
      if (selection.length > 0) return;
      const target = event.target as HTMLElement | null;
      const tag = target?.tagName.toLowerCase();
      if (target && (target.isContentEditable || tag === 'input' || tag === 'textarea')) return;
      event.preventDefault();
      removeLink(selectedLinkId);
      setSelectedLinkId(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [selectedLinkId, removeLink, selection.length]);

  const linkMenu = (event: ReactMouseEvent, link: SentenceLink): void => {
    setSelectedLinkId(link.id);
    openMenu(event, [
      heading('link', 'السهم'),
      action(
        'reverse',
        'عكس اتجاه السهم',
        () => {
          removeLink(link.id);
          addLink(project.id, link.toId, link.fromId);
        },
        { icon: <Link2 size={14} /> },
      ),
      separator,
      action('delete-link', 'حذف السهم', () => removeLink(link.id), {
        icon: <Trash2 size={14} />,
        danger: true,
      }),
    ]);
  };

  const takeCapture = async (mode: CaptureMode): Promise<CaptureShot> => {
    const stage = stageRef.current;
    const surface = surfaceRef.current;
    if (!stage || !surface) throw new Error('المساحة مش جاهزة');
    const previousSelection = selection;
    const previousLink = selectedLinkId;
    const previousLinkFrom = linkFrom;
    // Selection rings and handles are app chrome: they are cleared for the picture only.
    setSelection([]);
    setSelectedLinkId(null);
    setLinkFrom(null);
    await new Promise<void>((resolve) => window.requestAnimationFrame(() => resolve()));
    try {
      const style = window.getComputedStyle(surface);
      const surfaceBg = style.backgroundColor;
      const background =
        surfaceBg && surfaceBg !== 'rgba(0, 0, 0, 0)' && surfaceBg !== 'transparent'
          ? surfaceBg
          : window.getComputedStyle(document.body).backgroundColor || '#0f1218';
      const shot = await captureNode({
        node: stage,
        background,
        skipClassNames: ['tile-handle', 'tile-link-handle', 'link-delete', 'new-block-zone'],
      });
      let result = {
        dataUrl: shot.dataUrl,
        width: Math.round(shot.width * shot.scale),
        height: Math.round(shot.height * shot.scale),
        scaledDown: shot.scaledDown,
      };
      if (mode === 'visible') {
        const surfaceRect = surface.getBoundingClientRect();
        const stageRect = stage.getBoundingClientRect();
        const pad = {
          left: parseFloat(style.paddingLeft) || 0,
          right: parseFloat(style.paddingRight) || 0,
          top: parseFloat(style.paddingTop) || 0,
          bottom: parseFloat(style.paddingBottom) || 0,
        };
        const rect = {
          x: surfaceRect.left + pad.left - stageRect.left,
          y: surfaceRect.top + pad.top - stageRect.top,
          w: surfaceRect.width - pad.left - pad.right,
          h: surfaceRect.height - pad.top - pad.bottom,
        };
        const cropped = await cropToDataUrl(shot.dataUrl, rect, shot.scale, background);
        result = {
          dataUrl: cropped.dataUrl,
          width: cropped.width,
          height: cropped.height,
          scaledDown: shot.scaledDown,
        };
      }
      const stamp = new Date().toISOString().slice(0, 16).replace(/[:T]/g, '-');
      return { ...result, mode, fileName: `${safeFilename(project.name)}-${stamp}.png` };
    } finally {
      setSelection(previousSelection);
      setSelectedLinkId(previousLink);
      setLinkFrom(previousLinkFrom);
    }
  };

  const createAtPointer = (event: ReactMouseEvent<HTMLDivElement>) => {
    if (project.layout !== 'free') {
      newSentenceAtEnd();
      return;
    }
    // Measure against the canvas itself: its rect already accounts for scrolling in RTL.
    const canvas = surfaceRef.current?.querySelector('.free-layout');
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const id = addSentence(project.id, {});
    if (!id) return;
    setFreePositions(project.id, {
      [id]: {
        x: Math.max(0, event.clientX - rect.left - 60),
        y: Math.max(0, event.clientY - rect.top - 20),
      },
    });
    setSelection([id]);
    setEditing(id);
  };

  const startEdit = (id: string) => {
    setEditing(id);
    setSelection([id]);
  };

  const commitEdit = (sentence: Sentence, text: string, createNext: boolean) => {
    const clean = toPlainText(text);
    if (clean !== sentence.content) updateSentence(sentence.id, { content: clean });
    setEditing(null);
    if (createNext) {
      const id = addSentence(project.id, { afterId: sentence.id });
      if (id) {
        setEditing(id);
        setSelection([id]);
      }
    }
  };

  const copyText = async (text: string, message: string) => {
    try {
      await navigator.clipboard.writeText(text);
      showToast(message, 'ok');
    } catch {
      showToast('المتصفح منع النسخ — جرّب من HTTPS أو استخدم Ctrl+C', 'error');
    }
  };

  const copyAll = () => {
    const text = sentences.map((s) => s.content).filter(Boolean).join('\n');
    void copyText(text, `تم نسخ ${sentences.length} جملة`);
  };

  const idsFor = (target: Sentence): string[] => (selection.includes(target.id) ? selection : [target.id]);

  const sentenceMenu = (event: ReactMouseEvent, sentence: Sentence): void => {
    const ids = idsFor(sentence);
    if (!selection.includes(sentence.id)) setSelection([sentence.id]);
    const group = sentence.groupId ? groupById.get(sentence.groupId) : null;
    const attached = projectLinks.filter((link) => link.fromId === sentence.id || link.toId === sentence.id);
    const shortOf = (id: string): string => {
      const text = sentenceById.get(id)?.content.trim() ?? '';
      return text.length > 24 ? `${text.slice(0, 24)}…` : text || 'جملة فاضية';
    };

    const entries: MenuEntry[] = [
      heading('s1', ids.length > 1 ? `محدد ${ids.length} جملة` : 'الجملة'),
      action('edit', 'تعديل الجملة', () => startEdit(sentence.id), { icon: <Pencil size={14} /> }),
      action('duplicate', 'تكرار', () => duplicateSentences(ids), { icon: <Copy size={14} />, shortcut: 'Ctrl+D' }),
      action('copy', 'نسخ النص', () => void copyText(sentence.content, 'تم نسخ نص الجملة'), {
        icon: <Clipboard size={14} />,
      }),
      action('note', 'ملاحظة على الجملة', () => setNoteTarget(sentence), { icon: <StickyNote size={14} /> }),
      separator,
      submenu(
        'links',
        'الأسهم',
        [
          action(
            'link-from',
            'اعمل سهم من الجملة دي…',
            () => {
              setLinkFrom(sentence.id);
              showToast('دوس على الجملة اللي السهم هيشاور عليها', 'info');
            },
            { icon: <Link2 size={14} /> },
          ),
          ...(attached.length > 0 ? [separator, heading('link-list', 'الأسهم الموجودة')] : []),
          ...attached.map((link) => {
            const outgoing = link.fromId === sentence.id;
            return action(
              `link-del-${link.id}`,
              `${outgoing ? '→' : '←'} ${shortOf(outgoing ? link.toId : link.fromId)}`,
              () => removeLink(link.id),
              { danger: true },
            );
          }),
        ],
        { icon: <Link2 size={14} /> },
      ),
      submenu(
        'structure',
        'البنية',
        [
          action('split', 'فصل الجملة إلى أجزاء', () => setSplitTarget(sentence), { icon: <Scissors size={14} /> }),
          action(
            'own-line',
            sentence.ownLine ? 'إلغاء السطر المستقل' : 'جملة في سطر لوحدها',
            () => setOwnLine(ids, !sentence.ownLine),
            { icon: <List size={14} /> },
          ),
          action(
            'new-block',
            'كتلة جديدة من الجملة',
            () => {
              const id = createGroup(project.id, ids);
              if (id) showToast('كتلة جديدة — سمّها من رأس الكتلة', 'ok');
            },
            { icon: <Layers size={14} /> },
          ),
          action(
            'group',
            'تجميع المحدد في مجموعة',
            () => {
              const id = createGroup(project.id, ids);
              if (id) showToast('تم إنشاء مجموعة — تقدر تسميها من رأس المجموعة', 'ok');
            },
            { icon: <Layers size={14} /> },
          ),
          group
            ? action('ungroup', `إخراج من مجموعة «${group.name}»`, () => removeFromGroup(ids), {
                icon: <Ungroup size={14} />,
              })
            : action('ungroup', 'مش جوه مجموعة', () => undefined, { disabled: true, icon: <Ungroup size={14} /> }),
        ],
        { icon: <Layers size={14} /> },
      ),
      submenu(
        'type',
        'النوع (اللون الذكي)',
        [
          ...types.map((type: SentenceType) =>
            action(`type-${type.id}`, type.name, () => setType(ids, type.id), {
              icon: (
                <span
                  style={{
                    width: 10,
                    height: 10,
                    borderRadius: 3,
                    background: colorTokens(type.color).solid,
                    display: 'inline-block',
                  }}
                />
              ),
            }),
          ),
          separator,
          action('type-none', 'بدون نوع', () => setType(ids, null)),
        ],
        { icon: <Palette size={14} /> },
      ),
      submenu(
        'colors',
        'لون مخصص',
        [
          swatchRow(
            'colors-row',
            SENTENCE_COLORS.map((color) => ({
              key: color.key,
              label: `${color.labelAr} / ${color.labelEn}`,
              solid: color.solid,
            })),
            (key) => setColor(ids, key as ColorKey),
          ),
          action('color-reset', 'رجوع للون النوع', () => setColor(ids, null)),
        ],
        { icon: <Palette size={14} /> },
      ),
      submenu(
        'more',
        'المزيد',
        [
          action('favorite', sentence.favorite ? 'إزالة من المفضلة' : 'إضافة للمفضلة', () => toggleFlag(ids, 'favorite'), {
            icon: <Star size={14} />,
          }),
          action('transfer', 'نقل أو نسخ إلى مشروع تاني…', () => setTransferIds(ids), {
            icon: <FolderInput size={14} />,
          }),
        ],
        { icon: <FolderInput size={14} /> },
      ),
      separator,
      action('delete', 'حذف', () => deleteSentences(ids), { icon: <Trash2 size={14} />, danger: true }),
    ];
    openMenu(event, entries);
  };

  const emptyMenu = (event: ReactMouseEvent): void => {
    openMenu(event, [
      action('new', 'جملة جديدة', () => newSentence(null), { icon: <FilePlus2 size={14} /> }),
      action(
        'paste',
        'لصق من الحافظة',
        () => {
          void (async () => {
            try {
              const text = await navigator.clipboard.readText();
              if (!text.trim()) {
                showToast('الحافظة فاضية', 'info');
                return;
              }
              const lines = splitPastedLines(text);
              const created = addSentences(project.id, lines);
              if (created.length > 0) setSelection(created);
              showToast(lines.length > 1 ? `اتقسمت ${lines.length} جمل` : 'تم اللصق', 'ok');
            } catch {
              showToast('المتصفح منع قراءة الحافظة', 'error');
            }
          })();
        },
        { icon: <Clipboard size={14} /> },
      ),
      action('focus', focusMode ? 'خروج من وضع التركيز' : 'وضع التركيز — النص بس', toggleFocusMode, {
        icon: <Focus size={14} />,
        shortcut: 'Ctrl+Shift+F',
      }),
      action('article', 'المقال — معاينة وتصدير', () => setArticleOpen(true), {
        icon: <FileText size={14} />,
      }),
      action('select-all', 'تحديد كل الجمل', selectAll),
      separator,
      action('copy-all', 'نسخ كل الجمل', copyAll, { icon: <Copy size={14} /> }),
      action('export', 'تصدير نص المشروع', () =>
        downloadTextFile(`${safeFilename(project.name)}.txt`, buildPlainText(project, sentences)),
      ),
      separator,
      heading('layout', 'وضع العرض'),
      action('layout-flow', 'Flow — تجاور والتفاف', () => setProjectLayout(project.id, 'flow'), {
        icon: <LayoutGrid size={14} />,
      }),
      action('layout-vertical', 'Vertical — تحت بعض', () => setProjectLayout(project.id, 'vertical'), {
        icon: <List size={14} />,
      }),
      action('layout-free', 'Free — وضع حر', () => setProjectLayout(project.id, 'free'), {
        icon: <Maximize size={14} />,
      }),
    ]);
  };

  const groupMenu = (event: ReactMouseEvent, group: SentenceGroup): void => {
    openMenu(event, [
      heading('g', group.name),
      action('collapse', group.collapsed ? 'فرد المجموعة' : 'طي المجموعة', () =>
        updateGroup(group.id, { collapsed: !group.collapsed }),
      { icon: <ChevronsDownUp size={14} /> }),
      action('up', 'تحريك لأعلى', () => moveGroup(group.id, -1), { icon: <ArrowUp size={14} /> }),
      action('down', 'تحريك لأسفل', () => moveGroup(group.id, 1), { icon: <ArrowDown size={14} /> }),
      separator,
      swatchRow(
        'gcolors-row',
        SENTENCE_COLORS.map((color) => ({
          key: color.key,
          label: `${color.labelAr} / ${color.labelEn}`,
          solid: color.solid,
        })),
        (key) => updateGroup(group.id, { color: key as ColorKey }),
      ),
      separator,
      action('dissolve', 'حل المجموعة (الجمل تفضل موجودة)', () => dissolveGroup(group.id), {
        icon: <Ungroup size={14} />,
        danger: true,
      }),
    ]);
  };

  useDndMonitor({
    onDragStart(event) {
      const data = event.active.data.current as { type?: string; sentenceId?: string } | undefined;
      setDraggingId(data?.type === 'sentence' && data.sentenceId ? data.sentenceId : null);
    },
    onDragMove(event) {
      const over = event.over;
      const overData = over?.data.current as { type?: string } | undefined;
      if (
        !over ||
        overData?.type !== 'sentence' ||
        String(event.active.id) === String(over.id) ||
        copyModifierRef.current
      ) {
        setMergeTargetId(null);
        return;
      }
      const activator = event.activatorEvent as unknown as { clientX?: number; clientY?: number } | undefined;
      const point =
        typeof activator?.clientX === 'number' && typeof activator?.clientY === 'number'
          ? { x: activator.clientX + event.delta.x, y: activator.clientY + event.delta.y }
          : pointerRef.current;
      setMergeTargetId(isMergeDrop(point, over.rect) ? String(over.id) : null);
    },
    onDragCancel() {
      setDraggingId(null);
      setMergeTargetId(null);
    },
    onDragEnd(event) {
      setDraggingId(null);
      setMergeTargetId(null);
      const activeData = event.active.data.current as
        | { type?: string; sentenceId?: string; snippetId?: string; groupId?: string }
        | undefined;
      const overData = event.over?.data.current as
        | { type?: string; sentenceId?: string; groupId?: string; projectId?: string }
        | undefined;
      if (!activeData) return;

      if (activeData.type === 'block' && activeData.groupId) {
        const blockKey = activeData.groupId;
        if (overData?.type === 'group' && overData.groupId && overData.groupId !== blockKey) {
          moveBlock(project.id, blockKey, overData.groupId);
          return;
        }
        if (overData?.type === 'sentence' && event.over) {
          const targetSentence = sentenceById.get(String(event.over.id));
          const targetKey = targetSentence?.groupId ?? String(event.over.id);
          if (targetKey !== blockKey) moveBlock(project.id, blockKey, targetKey);
          return;
        }
        if (overData?.type === 'new-block') {
          const all = blocksOf(sentences);
          const last = all[all.length - 1];
          const targetKey = last ? last.groupId ?? last.ids[0] : null;
          if (targetKey && targetKey !== blockKey) moveBlock(project.id, blockKey, targetKey);
        }
        return;
      }

      if (activeData.type === 'snippet' && activeData.snippetId) {
        if (!event.over) return;
        const afterId = overData?.type === 'sentence' ? String(event.over.id) : null;
        const newId = insertSnippet(project.id, activeData.snippetId, afterId);
        if (newId && overData?.type === 'group' && overData.groupId) addToGroup(overData.groupId, [newId]);
        return;
      }

      if (activeData.type !== 'sentence' || !activeData.sentenceId) return;
      const moved = sentenceById.get(activeData.sentenceId);
      if (!moved) return;
      // Ctrl (or Cmd / Alt) held at the drop: copy instead of move, the original stays put.
      const copying = copyModifierRef.current;
      const copyIds = selection.includes(moved.id) && selection.length > 1 ? selection : [moved.id];
      const copyHere = (options: Parameters<typeof duplicateSentencesAt>[1] = {}) => {
        const created = duplicateSentencesAt(copyIds, options);
        if (created.length === 0) return false;
        setSelection(created);
        showToast(
          created.length === 1 ? 'اتعملت نسخة من الجملة — Ctrl+Z للتراجع' : `اتعملت نسخة من ${created.length} جمل — Ctrl+Z للتراجع`,
          'ok',
        );
        return true;
      };

      if (overData?.type === 'project' && overData.projectId) {
        const targetId = overData.projectId;
        if (targetId === project.id) return;
        const ids = selection.includes(moved.id) && selection.length > 1 ? selection : [moved.id];
        const mode = copyModifierRef.current ? 'copy' : 'move';
        const count = transferSentences(targetId, ids, mode);
        if (count === 0) return;
        const targetName = projects.find((p) => p.id === targetId)?.name ?? 'المشروع';
        showToast(
          `${mode === 'copy' ? 'اتنسخت' : 'اتنقلت'} ${count} جملة إلى «${targetName}» — Ctrl+Z للتراجع`,
          'ok',
        );
        return;
      }

      if (project.layout === 'free') {
        const x = Math.max(0, (moved.freeX ?? 0) + event.delta.x);
        const y = Math.max(0, (moved.freeY ?? 0) + event.delta.y);
        if (copying) {
          copyHere({ position: { x, y } });
          return;
        }
        setFreePositions(project.id, { [moved.id]: { x, y } });
        return;
      }

      if (overData?.type === 'new-block') {
        if (copying) {
          copyHere({ groupId: null });
          return;
        }
        const id = createGroup(project.id, [moved.id]);
        if (id) showToast('كتلة جديدة — سمّها من رأس الكتلة', 'ok');
        return;
      }
      if (
        overData?.type === 'sentence' &&
        event.over &&
        String(event.over.id) !== moved.id &&
        isMergeDrop(pointerRef.current, event.over.rect)
      ) {
        if (copying) {
          const target = sentenceById.get(String(event.over.id));
          copyHere({ index: orderedIds.indexOf(String(event.over.id)), groupId: target?.groupId ?? null });
          return;
        }
        mergeInto(String(event.over.id), [moved.id]);
        showToast('تم دمج الجملة — Ctrl+Z للتراجع', 'ok');
        return;
      }
      if (!event.over || event.active.id === event.over.id) return;
      if (overData?.type === 'group' && overData.groupId && overData.groupId !== moved.groupId) {
        if (copying) {
          copyHere({ groupId: overData.groupId });
          return;
        }
        addToGroup(overData.groupId, [moved.id]);
        return;
      }
      if (overData?.type !== 'sentence') return;
      const from = orderedIds.indexOf(moved.id);
      const to = orderedIds.indexOf(String(event.over.id));
      if (from < 0 || to < 0) return;
      if (copying) {
        const target = sentenceById.get(String(event.over.id));
        copyHere({ index: to, groupId: target?.groupId ?? null });
        return;
      }
      const next = arrayMove(orderedIds, from, to);
      const previous = sentenceById.get(next[to - 1]);
      const following = sentenceById.get(next[to + 1]);
      const neighborGroup = previous?.groupId ?? following?.groupId ?? null;
      const assignment: Record<string, string | null> = {};
      if (neighborGroup !== moved.groupId) assignment[moved.id] = neighborGroup;
      moveSentences(project.id, next, assignment);
    },
  });

  const blocks = useMemo(() => blocksOf(sentences), [sentences]);

  const renderTile = (sentence: Sentence, injected: TileInjectedProps): ReactNode => {
    const group = sentence.groupId ? groupById.get(sentence.groupId) : null;
    return (
      <SentenceTile
        sentence={sentence}
        types={types}
        theme={theme}
        selected={selection.includes(sentence.id)}
        editing={editingId === sentence.id}
        groupName={group?.name ?? null}
        groupColor={group ? colorTokens(group.color).solid : null}
        onSelect={(event) => {
          if (event.shiftKey || event.metaKey || event.ctrlKey) toggleSelection(sentence.id, true);
          else setSelection([sentence.id]);
        }}
        onStartEdit={() => startEdit(sentence.id)}
        onCommit={(text, opts) => commitEdit(sentence, text, opts.createNext)}
        onCancel={() => setEditing(null)}
        mergePreview={
          mergeTargetId === sentence.id
            ? (sentenceById.get(draggingId ?? '')?.content ?? null)
            : null
        }
        onPasteMultiline={(lines, currentText) => {
          const first = [currentText.trim(), lines[0]].filter(Boolean).join(' ');
          // keep the DOM in sync so the blur-commit that follows writes the same text back
          const node = document.querySelector(`[data-sentence-id="${sentence.id}"] .tile-text[contenteditable]`);
          if (node) node.textContent = first;
          updateSentence(sentence.id, { content: first });
          const created = addSentences(project.id, lines.slice(1), sentence.id);
          setEditing(null);
          showToast(created.length > 0 ? `اتقسمت ${lines.length} جمل` : 'تم اللصق', 'ok');
        }}
        onContextMenu={(event) => sentenceMenu(event, sentence)}
        onOpenNote={() => setNoteTarget(sentence)}
        dragHandleProps={injected.dragHandleProps}
        setNodeRef={(node) => {
          injected.setNodeRef?.(node);
          registerTile(sentence.id, node);
        }}
        style={injected.style}
        dragging={injected.dragging}
        onStartLink={(event) => startLinkDrag(event, sentence.id)}
        linkSource={linkFrom === sentence.id}
        pickMode={linkMode || linkFrom !== null}
      />
    );
  };

  // The arrow layer sits behind the sentences, inside the same element that the hand tool moves,
  // so arrows follow their sentences when they move, when the canvas pans and when it scrolls.
  const layoutRank = project.layout === 'free' ? 1000 : project.layout === 'vertical' ? 2000 : 3000;
  const stageStyle: CSSProperties = { transform: `translate(${pan.x}px, ${pan.y}px)` };
  const linkOverlay = (
    <LinkLayer
      links={projectLinks}
      stageRef={stageRef}
      nodesRef={tileNodes}
      version={sentences.length + layoutRank}
      dragging={draggingId !== null}
      selectedId={selectedLinkId}
      colorFor={colorForSentence}
      onSelect={(id) => {
        setSelectedLinkId(id);
        if (id) clearSelection();
      }}
      onDelete={(id) => removeLink(id)}
      onMenu={linkMenu}
      draft={linkDraft}
    />
  );

  return (
    <div className="workspace">
      <div className="editor-card">
        <EditorToolbar
          selected={selectedSentences}
          layout={project.layout}
          onLayout={(layout) => setProjectLayout(project.id, layout)}
          onSplit={() => {
            if (selectedSentences[0]) setSplitTarget(selectedSentences[0]);
          }}
          onGroup={() => {
            if (selectedSentences.length === 0) return;
            const id = createGroup(project.id, selectedSentences.map((s) => s.id));
            if (id) showToast('تم إنشاء المجموعة — الجمل لسه منفصلة وقابلة للتعديل', 'ok');
          }}
          onNewSentence={() => newSentence(null)}
          onArticle={() => setArticleOpen(true)}
          panMode={panMode}
          onTogglePan={togglePanMode}
          linkMode={linkMode}
          onToggleLink={toggleLinkMode}
          panned={pan.x !== 0 || pan.y !== 0}
          onRecenter={() => setPan({ x: 0, y: 0 })}
          onCapture={() => setCaptureOpen(true)}
          floating={focusMode}
        />
        <div
          className={`editor-surface${panMode ? ' pan-mode' : ''}${panning ? ' panning' : ''}${spacePan ? ' pan-ready' : ''}${linkMode || linkFrom ? ' link-mode' : ''}`}
          ref={surfaceRef}
          onScroll={handleScroll}
          onPointerDownCapture={(event) => {
            if (event.button === 1 || panMode || spacePan) {
              // The hand wins over everything underneath it, including a sentence's drag handle.
              event.stopPropagation();
              startPan(event);
            }
          }}
          onContextMenu={(event) => {
            if ((event.target as HTMLElement).closest('.tile, .group-box')) return;
            event.preventDefault();
            emptyMenu(event);
          }}
          onClick={(event) => {
            if (panMode || spacePan) return;
            if (handleLinkClick(event)) return;
            if ((event.target as HTMLElement).closest('.link-layer, .link-delete')) return;
            if ((event.target as HTMLElement).closest('.tile, .group-box, .new-block-zone, .editor-toolbar')) return;
            // A single click on empty space only clears the selection; adding is a double click.
            setSelectedLinkId(null);
            clearSelection();
          }}
          onDoubleClick={(event) => {
            if (panMode || spacePan || linkMode || linkFrom) return;
            if ((event.target as HTMLElement).closest('.tile, .group-box, .new-block-zone, .editor-toolbar')) return;
            createAtPointer(event);
          }}
        >
          {sentences.length === 0 ? (
            <EmptyEditor onCreate={() => newSentence(null)} />
          ) : project.layout === 'free' ? (
            <FreeCanvas
              sentences={sentences}
              renderTile={renderTile}
              stageRef={stageRef}
              stageStyle={stageStyle}
              overlay={linkOverlay}
            />
          ) : (
            <SortableContext items={orderedIds} strategy={rectSortingStrategy}>
              <div
                className={project.layout === 'flow' ? 'flow-layout' : 'vertical-layout'}
                ref={stageRef}
                style={stageStyle}
              >
                {linkOverlay}
                {blocks.map((block) => {
                  if (!block.groupId) {
                    const sentence = sentenceById.get(block.ids[0]);
                    if (!sentence) return null;
                    return (
                      <SortableSentence key={sentence.id} id={sentence.id}>
                        {(props) => renderTile(sentence, props)}
                      </SortableSentence>
                    );
                  }
                  const group = groupById.get(block.groupId);
                  if (!group) return null;
                  const members = block.ids.map((id) => sentenceById.get(id)).filter(Boolean) as Sentence[];
                  return (
                    <GroupBox
                      key={group.id}
                      group={group}
                      count={members.length}
                      layout={project.layout}
                      onRename={(name) => updateGroup(group.id, { name })}
                      onToggle={() => updateGroup(group.id, { collapsed: !group.collapsed })}
                      onMenu={(event) => groupMenu(event, group)}
                      onDissolve={() => dissolveGroup(group.id)}
                    >
                      {group.collapsed
                        ? null
                        : members.map((sentence) => (
                            <SortableSentence key={sentence.id} id={sentence.id}>
                              {(props) => renderTile(sentence, props)}
                            </SortableSentence>
                          ))}
                    </GroupBox>
                  );
                })}
                <NewBlockZone visible={draggingId !== null} />
              </div>
            </SortableContext>
          )}
        </div>
      </div>

      <ArticleModal
        open={articleOpen}
        project={project}
        sentences={sentences}
        groups={projectGroups}
        onClose={() => setArticleOpen(false)}
      />
      <ProjectPickerModal
        open={transferIds !== null}
        ids={transferIds ?? []}
        sourceProjectId={project.id}
        onClose={() => setTransferIds(null)}
      />
      <CaptureModal
        open={captureOpen}
        onClose={() => setCaptureOpen(false)}
        projectName={project.name}
        onCapture={takeCapture}
      />
      <SplitModal
        sentence={splitTarget}
        onClose={() => setSplitTarget(null)}
        onConfirm={(parts) => {
          if (splitTarget) {
            splitSentence(splitTarget.id, parts);
            showToast(`تم فصل الجملة إلى ${parts.length} أجزاء`, 'ok');
          }
          setSplitTarget(null);
        }}
      />
      <NoteModal
        sentence={noteTarget}
        onClose={() => setNoteTarget(null)}
        onSave={(note) => {
          if (noteTarget) {
            updateSentence(noteTarget.id, { note });
            showToast(note ? 'تم حفظ الملاحظة' : 'تم حذف الملاحظة', 'ok');
          }
          setNoteTarget(null);
        }}
      />
    </div>
  );
}

function SortableSentence({
  id,
  children,
}: {
  id: string;
  children: (props: TileInjectedProps) => ReactNode;
}) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id,
    data: { type: 'sentence', sentenceId: id },
  });
  const style: CSSProperties = {
    transform: CSS.Translate.toString(transform),
    transition,
    zIndex: isDragging ? 30 : undefined,
    position: 'relative',
    display: 'inline-flex',
  };
  return <>{children({ dragHandleProps: { ...attributes, ...listeners }, setNodeRef, style, dragging: isDragging })}</>;
}

function FreeSentence({
  id,
  x,
  y,
  children,
}: {
  id: string;
  x: number;
  y: number;
  children: (props: TileInjectedProps) => ReactNode;
}) {
  const { attributes, listeners, setNodeRef, transform, isDragging } = useDraggable({
    id,
    data: { type: 'sentence', sentenceId: id },
  });
  const style: CSSProperties = {
    position: 'absolute',
    left: x + (transform?.x ?? 0),
    top: y + (transform?.y ?? 0),
    maxWidth: 300,
    zIndex: isDragging ? 30 : undefined,
  };
  return <>{children({ dragHandleProps: { ...attributes, ...listeners }, setNodeRef, style, dragging: isDragging })}</>;
}

function FreeCanvas({
  sentences,
  renderTile,
  stageRef,
  stageStyle,
  overlay,
}: {
  sentences: Sentence[];
  renderTile: (sentence: Sentence, props: TileInjectedProps) => ReactNode;
  stageRef: React.MutableRefObject<HTMLDivElement | null>;
  stageStyle: CSSProperties;
  overlay: ReactNode;
}) {
  // The whole canvas is one drop target, so it must not draw a frame while a sentence is
  // dragged over it: the pointer is always "over" it, and a dashed outline around the entire
  // board is pure noise. Free-canvas drops are positional, so there is nothing to announce.
  const { setNodeRef } = useDroppable({ id: 'editor-surface', data: { type: 'editor' } });
  // Keep some empty canvas around the tiles: room to spread ideas out, and something for the
  // hand tool to move over.
  const width = Math.max(1200, ...sentences.map((sentence) => (sentence.freeX ?? 0) + 620));
  const height = Math.max(900, ...sentences.map((sentence) => (sentence.freeY ?? 0) + 420));
  return (
    <div
      className="free-layout"
      ref={(node) => {
        setNodeRef(node);
        stageRef.current = node;
      }}
      dir="ltr"
      style={{ width: `max(100%, ${width}px)`, minHeight: `max(100%, ${height}px)`, ...stageStyle }}
    >
      {overlay}
      {sentences.map((sentence) => (
        <FreeSentence key={sentence.id} id={sentence.id} x={sentence.freeX ?? 0} y={sentence.freeY ?? 0}>
          {(props) => renderTile(sentence, props)}
        </FreeSentence>
      ))}
    </div>
  );
}

function GroupBox({
  group,
  count,
  layout,
  children,
  onRename,
  onToggle,
  onMenu,
  onDissolve,
}: {
  group: SentenceGroup;
  count: number;
  layout: string;
  children: ReactNode;
  onRename: (name: string) => void;
  onToggle: () => void;
  onMenu: (event: ReactMouseEvent) => void;
  onDissolve: () => void;
}) {
  const { setNodeRef, isOver } = useDroppable({
    id: `group-${group.id}`,
    data: { type: 'group', groupId: group.id },
  });
  const tokens = colorTokens(group.color);
  const [name, setName] = useState(group.name);
  useEffect(() => setName(group.name), [group.name]);
  return (
    <div
      className={`group-box${isOver ? ' block-over' : ''}`}
      ref={setNodeRef}
      style={{ '--group-color': tokens.solid } as CSSProperties}
      onContextMenu={(event) => {
        event.preventDefault();
        event.stopPropagation();
        onMenu(event);
      }}
    >
      <div className="group-head">
        <GroupDragHandle groupId={group.id} />
        <button
          type="button"
          className="icon-btn"
          style={{ width: 20, height: 20 }}
          onClick={onToggle}
          title={group.collapsed ? 'فرد' : 'طي'}
        >
          {group.collapsed ? <ChevronLeft size={13} /> : <ChevronDown size={13} />}
        </button>
        <input
          className="group-title"
          value={name}
          onChange={(event) => setName(event.target.value)}
          onBlur={() => {
            if (name.trim() && name !== group.name) onRename(name.trim());
            else setName(group.name);
          }}
          onKeyDown={(event) => {
            if (event.key === 'Enter') (event.target as HTMLInputElement).blur();
          }}
          aria-label="اسم المجموعة"
        />
        <span className="tag">{count}</span>
        <button
          type="button"
          className="icon-btn"
          style={{ width: 20, height: 20 }}
          onClick={onDissolve}
          title="حل المجموعة"
        >
          <Ungroup size={12} />
        </button>
      </div>
      {group.collapsed ? null : (
        <div className={`group-body${layout === 'vertical' ? ' vertical' : ''}`}>{children}</div>
      )}
    </div>
  );
}

function GroupDragHandle({ groupId }: { groupId: string }) {
  const { attributes, listeners, setNodeRef, transform, isDragging } = useDraggable({
    id: `block-${groupId}`,
    data: { type: 'block', groupId },
  });
  return (
    <button
      ref={setNodeRef}
      type="button"
      className={`icon-btn block-handle${isDragging ? ' dragging' : ''}`}
      style={{ width: 20, height: 20, transform: CSS.Translate.toString(transform) }}
      title="اسحب لترتيب الكتلة"
      aria-label="اسحب لترتيب الكتلة"
      {...attributes}
      {...listeners}
    >
      <GripVertical size={12} />
    </button>
  );
}

function NewBlockZone({ visible }: { visible: boolean }) {
  const { setNodeRef, isOver } = useDroppable({ id: 'new-block', data: { type: 'new-block' } });
  return (
    <div
      ref={setNodeRef}
      className={`new-block-zone${isOver ? ' over' : ''}${visible ? ' visible' : ''}`}
    >
      <Layers size={14} /> اسحب جملة هنا لكتلة جديدة
    </div>
  );
}

function EmptyEditor({ onCreate }: { onCreate: () => void }) {
  return (
    <div className="empty-state">
      <div className="empty-illustration">
        <MousePointerClick size={30} />
      </div>
      <h3>ابدأ أول جملة في المشروع</h3>
      <p style={{ maxWidth: 430, margin: 0 }}>
        كل جملة مستطيل ملوّن مستقل: اكتب، اسحب لإعادة الترتيب، ودبل كليك لتعديل أي جملة. أو اسحب مقتطف من اليمين هنا.
      </p>
      <button type="button" className="btn accent" onClick={onCreate}>
        <Plus size={14} /> جملة جديدة
      </button>
      <span className="hint">
        كليك يمين على المساحة الفاضية بيفتح قائمة كاملة — <span className="kbd">Ctrl</span> +{' '}
        <span className="kbd">N</span> كمان
      </span>
    </div>
  );
}

function SplitModal({
  sentence,
  onClose,
  onConfirm,
}: {
  sentence: Sentence | null;
  onClose: () => void;
  onConfirm: (parts: string[]) => void;
}) {
  const [mode, setMode] = useState<'punctuation' | 'comma' | 'line' | 'words' | 'custom'>('punctuation');
  const [custom, setCustom] = useState(' - ');
  const [wordsPerPart, setWordsPerPart] = useState(8);
  const text = sentence?.content ?? '';
  const parts = splitText(text, { mode, custom, wordsPerPart });

  return (
    <Modal
      open={sentence !== null}
      title="فصل الجملة إلى أجزاء"
      onClose={onClose}
      footer={
        <>
          <button type="button" className="btn ghost" onClick={onClose}>
            إلغاء
          </button>
          <button type="button" className="btn accent" disabled={parts.length < 2} onClick={() => onConfirm(parts)}>
            فصل إلى {parts.length} أجزاء
          </button>
        </>
      }
    >
      <div className="preview-box">{text || 'لا يوجد نص'}</div>
      <div className="field-row">
        <span className="field-label">طريقة الفصل</span>
        <select value={mode} onChange={(event) => setMode(event.target.value as typeof mode)}>
          <option value="punctuation">علامات الترقيم (. ؟ !)</option>
          <option value="comma">الفاصلة (،)</option>
          <option value="line">سطر جديد</option>
          <option value="words">كل عدد كلمات</option>
          <option value="custom">فاصل مخصص</option>
        </select>
        {mode === 'words' ? (
          <input
            type="number"
            min={1}
            max={50}
            value={wordsPerPart}
            onChange={(event) => setWordsPerPart(Number(event.target.value))}
            style={{ width: 70 }}
          />
        ) : null}
        {mode === 'custom' ? (
          <input
            value={custom}
            onChange={(event) => setCustom(event.target.value)}
            placeholder="الفاصل"
            style={{ width: 120 }}
          />
        ) : null}
      </div>
      <div>
        <div className="field-label" style={{ marginBottom: 6 }}>
          المعاينة ({parts.length} جزء)
        </div>
        <div className="merge-list">
          {parts.map((part, index) => (
            <div className="merge-row" key={`${part}-${index}`}>
              <span className="muted">{index + 1}</span>
              <span>{part}</span>
            </div>
          ))}
        </div>
      </div>
    </Modal>
  );
}

function NoteModal({
  sentence,
  onClose,
  onSave,
}: {
  sentence: Sentence | null;
  onClose: () => void;
  onSave: (note: string) => void;
}) {
  const [note, setNote] = useState('');
  useEffect(() => setNote(sentence?.note ?? ''), [sentence]);
  return (
    <Modal
      open={sentence !== null}
      title="ملاحظة على الجملة"
      onClose={onClose}
      footer={
        <>
          <button type="button" className="btn ghost" onClick={onClose}>
            إلغاء
          </button>
          <button type="button" className="btn accent" onClick={() => onSave(note.trim())}>
            حفظ الملاحظة
          </button>
        </>
      }
    >
      <div className="preview-box" style={{ minHeight: 0 }}>
        {sentence?.content}
      </div>
      <div className="form-field">
        <label htmlFor="note-input">الوصف أو الملاحظة</label>
        <textarea
          id="note-input"
          rows={4}
          value={note}
          onChange={(event) => setNote(event.target.value)}
          placeholder="مثال: دي الفكرة اللي هبني عليها الشابتر التاني"
        />
      </div>
    </Modal>
  );
}
