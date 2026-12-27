import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  AlignCenter,
  LayoutGrid,
  Link2,
  Camera,
  Crosshair,
  List,
  Maximize,
  AlignLeft,
  AlignRight,
  Bold,
  CopyPlus,
  FileText,
  Focus,
  Hand,
  Italic,
  Layers,
  Minus,
  Plus,
  Redo2,
  Scissors,
  Search,
  Star,
  Strikethrough,
  Trash2,
  Underline,
  Undo2,
  WrapText,
} from 'lucide-react';
import { useApp } from '../store/store';
import { colorTokens, FONT_SIZES, SENTENCE_COLORS } from '../lib/palette';
import type { LayoutMode, Sentence } from '../types';

interface Props {
  selected: Sentence[];
  layout: LayoutMode;
  onLayout: (layout: LayoutMode) => void;
  onSplit: () => void;
  onGroup: () => void;
  onNewSentence: () => void;
  onArticle: () => void;
  panMode: boolean;
  onTogglePan: () => void;
  linkMode: boolean;
  onToggleLink: () => void;
  panned: boolean;
  onRecenter: () => void;
  onCapture: () => void;
  /** Focus mode floats this same toolbar over the canvas and lets it slide away when idle. */
  floating?: boolean;
}

export function EditorToolbar({
  selected,
  layout,
  onLayout,
  onSplit,
  onGroup,
  onNewSentence,
  onArticle,
  panMode,
  onTogglePan,
  linkMode,
  onToggleLink,
  panned,
  onRecenter,
  onCapture,
  floating = false,
}: Props) {
  const undo = useApp((s) => s.undo);
  const redo = useApp((s) => s.redo);
  const canUndo = useApp((s) => s.past.length > 0);
  const canRedo = useApp((s) => s.future.length > 0);
  const types = useApp((s) => s.types);
  const toggleFlag = useApp((s) => s.toggleSentencesFlag);
  const setAlign = useApp((s) => s.setSentencesAlign);
  const setFontSize = useApp((s) => s.setSentencesFontSize);
  const setType = useApp((s) => s.setSentencesType);
  const setColor = useApp((s) => s.setSentencesColorOverride);
  const setOwnLine = useApp((s) => s.setSentencesOwnLine);
  const focusMode = useApp((s) => s.focusMode);
  const toggleFocusMode = useApp((s) => s.toggleFocusMode);
  const duplicate = useApp((s) => s.duplicateSentences);
  const remove = useApp((s) => s.deleteSentences);
  const showToast = useApp((s) => s.showToast);
  const selectAll = useApp((s) => s.selectAll);
  const clearSelection = useApp((s) => s.clearSelection);
  const setSearchOpen = useApp((s) => s.setSearchOpen);

  const [colorOpen, setColorOpen] = useState(false);
  const colorRef = useRef<HTMLDivElement | null>(null);
  const barRef = useRef<HTMLDivElement | null>(null);
  const [barVisible, setBarVisible] = useState(true);
  const hideTimer = useRef<number | null>(null);
  const hoveringRef = useRef(false);
  const menuOpenRef = useRef(false);
  menuOpenRef.current = colorOpen;
  const ids = selected.map((s) => s.id);
  const first = selected[0];
  const disabled = selected.length === 0;

  // In focus mode this is the only control strip left, so it floats over the canvas and keeps
  // itself out of the way: it slides in when the pointer or a shortcut shows up, and slides away
  // again once the user stops reaching for it. Typing letters never pulls it in.
  useEffect(() => {
    if (!floating) {
      setBarVisible(true);
      if (hideTimer.current !== null) {
        window.clearTimeout(hideTimer.current);
        hideTimer.current = null;
      }
      return;
    }
    const hideAfter = 2600;
    const scheduleHide = () => {
      if (hideTimer.current !== null) window.clearTimeout(hideTimer.current);
      hideTimer.current = window.setTimeout(() => {
        const focusInside = barRef.current ? barRef.current.contains(document.activeElement) : false;
        if (hoveringRef.current || menuOpenRef.current || focusInside) {
          scheduleHide();
          return;
        }
        setBarVisible(false);
      }, hideAfter);
    };
    const reveal = () => {
      // A sentence being dragged owns the pointer: the bar would sit on top of the drop.
      if (document.querySelector('.tile.dragging, .group-box.dragging')) return;
      setBarVisible(true);
      scheduleHide();
    };
    const onPointerMove = () => reveal();
    const onTouchStart = (event: TouchEvent) => {
      const touch = event.touches[0];
      if (touch && touch.clientY <= 96) reveal();
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') return;
      const target = event.target;
      const typing =
        target instanceof HTMLElement &&
        (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable);
      const shortcut = event.ctrlKey || event.metaKey || event.altKey || /^F\d{1,2}$/.test(event.key);
      if (typing && !shortcut) return;
      reveal();
    };
    window.addEventListener('pointermove', onPointerMove, { passive: true });
    window.addEventListener('touchstart', onTouchStart, { passive: true });
    window.addEventListener('keydown', onKeyDown);
    setBarVisible(true);
    scheduleHide();
    return () => {
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('touchstart', onTouchStart);
      window.removeEventListener('keydown', onKeyDown);
      if (hideTimer.current !== null) {
        window.clearTimeout(hideTimer.current);
        hideTimer.current = null;
      }
    };
  }, [floating]);

  useEffect(() => {
    if (!colorOpen) return;
    const onDown = (event: MouseEvent) => {
      if (colorRef.current && event.target instanceof Node && !colorRef.current.contains(event.target)) {
        setColorOpen(false);
      }
    };
    window.addEventListener('mousedown', onDown);
    return () => window.removeEventListener('mousedown', onDown);
  }, [colorOpen]);

  const guard = (fn: () => void) => () => {
    if (disabled) {
      showToast('حدد جملة واحدة على الأقل الأول', 'info');
      return;
    }
    fn();
  };

  const bar = (
    <div
      ref={barRef}
      className={`editor-toolbar${floating ? ' focus-toolbar' : ''}${floating && !barVisible ? ' is-hidden' : ''}`}
      role="toolbar"
      aria-label="تنسيق الجمل"
      aria-hidden={floating && !barVisible ? true : undefined}
      onPointerEnter={() => {
        hoveringRef.current = true;
      }}
      onPointerLeave={() => {
        hoveringRef.current = false;
      }}
    >
      {floating ? (
        <button type="button" className="icon-btn" onClick={() => setSearchOpen(true)} title="بحث (F)">
          <Search size={15} />
        </button>
      ) : null}
      <div className="tool-group">
        <button type="button" className="icon-btn" onClick={undo} disabled={!canUndo} title="تراجع (Ctrl+Z)">
          <Undo2 size={16} />
        </button>
        <button type="button" className="icon-btn" onClick={redo} disabled={!canRedo} title="إعادة (Ctrl+Y)">
          <Redo2 size={16} />
        </button>
      </div>
      <div className="tool-sep" />
      <div className="tool-group">
        <button
          type="button"
          className={`icon-btn${first?.bold ? ' active' : ''}`}
          onClick={guard(() => toggleFlag(ids, 'bold'))}
          title="عريض"
        >
          <Bold size={15} />
        </button>
        <button
          type="button"
          className={`icon-btn${first?.italic ? ' active' : ''}`}
          onClick={guard(() => toggleFlag(ids, 'italic'))}
          title="مائل"
        >
          <Italic size={15} />
        </button>
        <button
          type="button"
          className={`icon-btn${first?.underline ? ' active' : ''}`}
          onClick={guard(() => toggleFlag(ids, 'underline'))}
          title="تحته خط"
        >
          <Underline size={15} />
        </button>
        <button
          type="button"
          className={`icon-btn${first?.strike ? ' active' : ''}`}
          onClick={guard(() => toggleFlag(ids, 'strike'))}
          title="يتوسطه خط"
        >
          <Strikethrough size={15} />
        </button>
      </div>
      <div className="tool-sep" />
      <div className="tool-group">
        <button
          type="button"
          className={`icon-btn${first?.align === 'right' ? ' active' : ''}`}
          onClick={guard(() => setAlign(ids, 'right'))}
          title="محاذاة لليمين"
        >
          <AlignRight size={15} />
        </button>
        <button
          type="button"
          className={`icon-btn${first?.align === 'center' ? ' active' : ''}`}
          onClick={guard(() => setAlign(ids, 'center'))}
          title="توسيط"
        >
          <AlignCenter size={15} />
        </button>
        <button
          type="button"
          className={`icon-btn${first?.align === 'left' ? ' active' : ''}`}
          onClick={guard(() => setAlign(ids, 'left'))}
          title="محاذاة لليسار"
        >
          <AlignLeft size={15} />
        </button>
      </div>
      <div className="tool-sep" />
      <div className="dropdown" ref={colorRef}>
        <button
          type="button"
          className="btn small"
          onClick={() => (disabled ? showToast('حدد جملة الأول', 'info') : setColorOpen((v) => !v))}
          title="لون الجملة"
        >
          <span
            style={{
              width: 12,
              height: 12,
              borderRadius: 4,
              display: 'inline-block',
              background: first ? colorTokens(first.colorOverride ?? first.color).solid : 'var(--border)',
            }}
          />
          اللون
        </button>
        {colorOpen ? (
          <div className="dropdown-menu">
            <div className="menu-label">لون مخصص للجملة</div>
            <div className="swatches" style={{ padding: '4px 8px' }}>
              {SENTENCE_COLORS.map((color) => (
                <button
                  key={color.key}
                  type="button"
                  className="swatch"
                  style={{ background: color.solid }}
                  title={`${color.labelAr} / ${color.labelEn}`}
                  onClick={() => {
                    setColor(ids, color.key);
                    setColorOpen(false);
                  }}
                />
              ))}
            </div>
            <div className="menu-sep" />
            <button
              type="button"
              className="menu-item"
              onClick={() => {
                setColor(ids, null);
                setColorOpen(false);
              }}
            >
              رجوع للون النوع
            </button>
          </div>
        ) : null}
      </div>
      <select
        aria-label="نوع الجملة"
        value={first?.typeId ?? ''}
        onChange={(event) => {
          if (disabled) {
            showToast('حدد جملة الأول', 'info');
            return;
          }
          setType(ids, event.target.value || null);
        }}
        style={{ padding: '4px 8px', fontSize: 11.5 }}
        title="نوع الجملة — بيحدد اللون الذكي"
      >
        <option value="">بدون نوع</option>
        {types.map((type) => (
          <option key={type.id} value={type.id}>
            {type.name}
          </option>
        ))}
      </select>
      <select
        aria-label="حجم الخط"
        value={first?.fontSize ?? 15}
        onChange={(event) => {
          if (disabled) {
            showToast('حدد جملة الأول', 'info');
            return;
          }
          setFontSize(ids, Number(event.target.value));
        }}
        style={{ padding: '4px 6px', fontSize: 11.5 }}
        title="حجم الخط"
      >
        {FONT_SIZES.map((size) => (
          <option key={size} value={size}>
            {size}
          </option>
        ))}
      </select>
      <div className="tool-sep" />
      <div className="tool-group">
        <button type="button" className="icon-btn" onClick={guard(() => duplicate(ids))} title="تكرار (Ctrl+D)">
          <CopyPlus size={15} />
        </button>
        <button
          type="button"
          className={`icon-btn${first?.favorite ? ' active' : ''}`}
          onClick={guard(() => toggleFlag(ids, 'favorite'))}
          title="مفضلة"
        >
          <Star size={15} />
        </button>
        <button
          type="button"
          className={`icon-btn${first?.ownLine ? ' active' : ''}`}
          onClick={guard(() => setOwnLine(ids, !first?.ownLine))}
          title="جملة في سطر لوحدها"
        >
          <WrapText size={15} />
        </button>
        <button type="button" className="icon-btn" onClick={guard(onSplit)} title="فصل الجملة">
          <Scissors size={15} />
        </button>
        <button type="button" className="icon-btn" onClick={guard(onGroup)} title="تجميع في مجموعة">
          <Layers size={15} />
        </button>
        <button type="button" className="icon-btn" onClick={guard(() => remove(ids))} title="حذف">
          <Trash2 size={15} />
        </button>
      </div>
      <div className="tool-sep" />
      <div className="tool-group" role="group" aria-label="وضع العرض">
        <button
          type="button"
          className={`icon-btn${layout === 'flow' ? ' active' : ''}`}
          onClick={() => onLayout('flow')}
          title="عرض Flow — تجاور والتفاف"
        >
          <LayoutGrid size={15} />
        </button>
        <button
          type="button"
          className={`icon-btn${layout === 'vertical' ? ' active' : ''}`}
          onClick={() => onLayout('vertical')}
          title="عرض Vertical — تحت بعض"
        >
          <List size={15} />
        </button>
        <button
          type="button"
          className={`icon-btn${layout === 'free' ? ' active' : ''}`}
          onClick={() => onLayout('free')}
          title="عرض Free — وضع حر"
        >
          <Maximize size={15} />
        </button>
      </div>
      <div className="tool-sep" />
      <button
        type="button"
        className={`icon-btn${panMode ? ' active' : ''}`}
        onClick={onTogglePan}
        title="اليد — اسحب المساحة للتنقل (H)، أو اضغط مسافة واسحب"
        aria-pressed={panMode}
      >
        <Hand size={15} />
      </button>
      <button
        type="button"
        className={`icon-btn${linkMode ? ' active' : ''}`}
        onClick={onToggleLink}
        title="أداة الربط — دوس على جملة وبعدين على جملة تانية وعمل سهم (C)"
        aria-pressed={linkMode}
      >
        <Link2 size={15} />
      </button>
      {panned ? (
        <button type="button" className="icon-btn" onClick={onRecenter} title="إرجاع المساحة لمكانها">
          <Crosshair size={15} />
        </button>
      ) : null}
      <div className="tool-sep" />
      <button
        type="button"
        className={`icon-btn${focusMode ? ' active' : ''}`}
        onClick={toggleFocusMode}
        title="وضع التركيز — النص بس (Ctrl+Shift+F)"
      >
        <Focus size={15} />
      </button>
      <div className="tool-sep" />
      <button type="button" className="btn small" onClick={onArticle} title="المقال — معاينة وتصدير">
        <FileText size={13} /> المقال
      </button>
      <button type="button" className="btn small" onClick={onCapture} title="لقطة PNG من المساحة">
        <Camera size={13} /> لقطة
      </button>
      <button type="button" className="btn small" onClick={onNewSentence} title="جملة جديدة (Ctrl+N)">
        <Plus size={13} /> إدراج جملة
      </button>
      <button type="button" className="btn small ghost" onClick={selectAll} title="تحديد الكل (Ctrl+A)">
        تحديد الكل
      </button>
      {selected.length > 0 ? (
        <span className="selection-pill">
          <Layers size={12} />
          محدد {selected.length}
          <button
            type="button"
            className="icon-btn"
            style={{ width: 18, height: 18 }}
            onClick={clearSelection}
            title="إلغاء التحديد"
          >
            <Minus size={11} />
          </button>
        </span>
      ) : null}
    </div>
  );
  return floating ? createPortal(bar, document.body) : bar;
}
