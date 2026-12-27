import { useEffect, useRef } from 'react';
import type { CSSProperties, MouseEvent as ReactMouseEvent } from 'react';
import { GripVertical, Link2, Star, StickyNote } from 'lucide-react';
import type { Sentence, SentenceType } from '../types';
import { colorTokens } from '../lib/palette';
import { resolveSentenceColor, typeLabel } from '../lib/colors';
import { detectDirection } from '../lib/text';
import { splitPastedLines } from '../lib/dragDrop';

export interface SentenceTileProps {
  sentence: Sentence;
  types: SentenceType[];
  theme: 'dark' | 'light';
  selected: boolean;
  editing: boolean;
  dragging?: boolean;
  style?: CSSProperties;
  dragHandleProps?: Record<string, unknown>;
  setNodeRef?: (node: HTMLElement | null) => void;
  onSelect: (event: ReactMouseEvent) => void;
  onStartEdit: () => void;
  onCommit: (text: string, options: { createNext: boolean }) => void;
  onCancel: () => void;
  onContextMenu: (event: ReactMouseEvent) => void;
  onOpenNote: () => void;
  groupName?: string | null;
  groupColor?: string | null;
  /** Text of the sentence being dragged over this one, shown as a preview before it is merged in. */
  mergePreview?: string | null;
  onPasteMultiline?: (lines: string[], currentText: string) => void;
  /** Pull an arrow from this sentence to another one. */
  onStartLink?: (event: React.PointerEvent<HTMLElement>) => void;
  /** This sentence is the start of the arrow being drawn. */
  linkSource?: boolean;
  /** The link tool is on: clicks pick link ends instead of selecting or editing. */
  pickMode?: boolean;
}

export function SentenceTile({
  sentence,
  types,
  theme,
  selected,
  editing,
  dragging,
  style,
  dragHandleProps,
  setNodeRef,
  onSelect,
  onStartEdit,
  onCommit,
  onCancel,
  onContextMenu,
  onOpenNote,
  groupName,
  groupColor,
  mergePreview,
  onPasteMultiline,
  onStartLink,
  linkSource,
  pickMode,
}: SentenceTileProps) {
  const editRef = useRef<HTMLDivElement | null>(null);
  const tokens = colorTokens(resolveSentenceColor(sentence, types));
  const isDark = theme === 'dark';
  const background = isDark ? tokens.solid : tokens.soft;
  const foreground = sentence.textColor ?? (isDark ? tokens.text : tokens.softText);
  const type = typeLabel(sentence, types);

  useEffect(() => {
    if (!editing) return;
    const node = editRef.current;
    if (!node) return;
    node.textContent = sentence.content;
    node.focus();
    const range = document.createRange();
    range.selectNodeContents(node);
    range.collapse(false);
    const selection = window.getSelection();
    selection?.removeAllRanges();
    selection?.addRange(range);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [editing]);

  const handleKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    if (event.key === 'Escape') {
      event.preventDefault();
      onCancel();
      return;
    }
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault();
      onCommit(editRef.current?.textContent ?? '', { createNext: true });
    }
  };

  const tileStyle: CSSProperties = {
    ['--tile-solid' as string]: tokens.solid,
    background,
    color: foreground,
    fontSize: `${sentence.fontSize}px`,
    fontWeight: sentence.bold ? 700 : 400,
    fontStyle: sentence.italic ? 'italic' : 'normal',
    textDecoration:
      [sentence.underline ? 'underline' : '', sentence.strike ? 'line-through' : ''].filter(Boolean).join(' ') ||
      'none',
    textAlign: sentence.align,
    ...style,
  };

  return (
    <div
      ref={setNodeRef}
      className={`tile${selected ? ' selected' : ''}${dragging ? ' dragging' : ''}${sentence.ownLine ? ' own-line' : ''}${mergePreview ? ' merge-target' : ''}${linkSource ? ' link-source' : ''}${pickMode ? ' pick-mode' : ''}`}
      style={tileStyle}
      data-sentence-id={sentence.id}
      onMouseDown={(event) => {
        if (editing || pickMode) return;
        if ((event.target as HTMLElement).closest('.tile-handle')) return;
        onSelect(event);
      }}
      onDoubleClick={(event) => {
        event.stopPropagation();
        if (pickMode) return;
        onStartEdit();
      }}
      onContextMenu={(event) => {
        event.preventDefault();
        onContextMenu(event);
      }}
      title={sentence.note ? sentence.note : undefined}
    >
      {dragHandleProps ? (
        <button
          type="button"
          className="tile-handle"
          aria-label="اسحب لإعادة الترتيب — اضغط Ctrl وانت بتسحب لعمل نسخة"
          {...dragHandleProps}
          onMouseDown={(event) => {
            event.stopPropagation();
            (dragHandleProps.onMouseDown as ((e: ReactMouseEvent) => void) | undefined)?.(event);
          }}
        >
          <GripVertical size={14} />
        </button>
      ) : null}

      {onStartLink ? (
        <button
          type="button"
          className="tile-link-handle"
          title="اسحب من هنا لجملة تانية وعمل سهم"
          aria-label="اسحب لعمل سهم لجملة تانية"
          onPointerDown={(event) => {
            event.stopPropagation();
            onStartLink(event);
          }}
          onMouseDown={(event) => event.stopPropagation()}
        >
          <Link2 size={12} />
        </button>
      ) : null}

      {editing ? (
        <div
          ref={editRef}
          className="tile-text"
          contentEditable
          suppressContentEditableWarning
          dir={detectDirection(sentence.content) === 'ltr' ? 'ltr' : 'rtl'}
          onKeyDown={handleKeyDown}
          onBlur={() => onCommit(editRef.current?.textContent ?? '', { createNext: false })}
          onMouseDown={(event) => event.stopPropagation()}
          onPaste={(event) => {
            event.preventDefault();
            const text = event.clipboardData.getData('text/plain');
            const lines = splitPastedLines(text);
            if (lines.length > 1 && onPasteMultiline) {
              onPasteMultiline(lines, editRef.current?.textContent ?? '');
              return;
            }
            document.execCommand('insertText', false, text);
          }}
        />
      ) : (
        <div className="tile-text" dir={detectDirection(sentence.content) === 'ltr' ? 'ltr' : 'rtl'}>
          {sentence.content || <span className="tile-empty-hint">جملة فارغة — دبل كليك للكتابة</span>}
        </div>
      )}

      {mergePreview ? (
        <div className="tile-merge-preview">
          <span>سيتم الدمج:</span> {mergePreview}
        </div>
      ) : null}

      {sentence.note ? <div className="tile-note">{sentence.note}</div> : null}

      <div className="tile-meta">
        {type ? (
          <span className="tile-badge">
            <span
              style={{
                width: 6,
                height: 6,
                borderRadius: 999,
                background: foreground,
                display: 'inline-block',
                opacity: 0.85,
              }}
            />
            {type}
          </span>
        ) : null}
        {groupName ? (
          <span
            className="tile-badge"
            style={{ borderInlineStart: `3px solid ${groupColor ?? '#94a3b8'}`, paddingInlineStart: 5 }}
          >
            {groupName}
          </span>
        ) : null}
        {sentence.note ? (
          <button
            type="button"
            className="tile-badge"
            style={{ color: 'inherit', cursor: 'pointer' }}
            onMouseDown={(event) => event.stopPropagation()}
            onClick={(event) => {
              event.stopPropagation();
              onOpenNote();
            }}
            title="تعديل الملاحظة"
          >
            <StickyNote size={10} /> ملاحظة
          </button>
        ) : null}
        {sentence.favorite ? (
          <span className="tile-badge" title="مفضلة">
            <Star size={10} fill="currentColor" />
          </span>
        ) : null}
      </div>
    </div>
  );
}
