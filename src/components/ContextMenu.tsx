import { createContext, useCallback, useContext, useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { ChevronLeft } from 'lucide-react';

export interface MenuAction {
  kind: 'action';
  id: string;
  label: string;
  icon?: ReactNode;
  shortcut?: string;
  danger?: boolean;
  disabled?: boolean;
  onSelect: () => void;
}

export interface MenuHeading {
  kind: 'heading';
  id: string;
  label: string;
}

export interface MenuSeparator {
  kind: 'separator';
  id: string;
}

export interface MenuSwatches {
  kind: 'swatches';
  id: string;
  colors: { key: string; label: string; solid: string }[];
  onPick: (key: string) => void;
}

export interface MenuSubmenu {
  kind: 'submenu';
  id: string;
  label: string;
  icon?: ReactNode;
  entries: MenuEntry[];
}

export type MenuEntry = MenuAction | MenuHeading | MenuSeparator | MenuSwatches | MenuSubmenu;

interface MenuState {
  x: number;
  y: number;
  entries: MenuEntry[];
}

interface ContextMenuApi {
  openMenu: (event: { clientX: number; clientY: number }, entries: MenuEntry[]) => void;
  closeMenu: () => void;
}

const ContextMenuContext = createContext<ContextMenuApi>({
  openMenu: () => undefined,
  closeMenu: () => undefined,
});

export function useContextMenu(): ContextMenuApi {
  return useContext(ContextMenuContext);
}

export function action(
  id: string,
  label: string,
  onSelect: () => void,
  options: { icon?: ReactNode; danger?: boolean; disabled?: boolean; shortcut?: string } = {},
): MenuAction {
  return { kind: 'action', id, label, onSelect, ...options };
}

export const separator: MenuSeparator = { kind: 'separator', id: 'sep' };

export function heading(id: string, label: string): MenuHeading {
  return { kind: 'heading', id, label };
}

export function swatchRow(
  id: string,
  colors: { key: string; label: string; solid: string }[],
  onPick: (key: string) => void,
): MenuSwatches {
  return { kind: 'swatches', id, colors, onPick };
}

export function submenu(
  id: string,
  label: string,
  entries: MenuEntry[],
  options: { icon?: ReactNode } = {},
): MenuSubmenu {
  return { kind: 'submenu', id, label, entries, ...options };
}

/** True when `path` is a prefix of `full` (or equal to it). */
const isPrefix = (full: string[], path: string[]): boolean =>
  path.length <= full.length && path.every((part, index) => full[index] === part);

export function ContextMenuProvider({ children }: { children: ReactNode }) {
  const [menu, setMenu] = useState<MenuState | null>(null);
  const menuRef = useRef<HTMLDivElement | null>(null);
  // Which submenus are open, as the chain of submenu ids from the top level down.
  const [openPath, setOpenPath] = useState<string[]>([]);

  const closeMenu = useCallback(() => {
    setMenu(null);
    setOpenPath([]);
  }, []);

  const openMenu = useCallback((event: { clientX: number; clientY: number }, entries: MenuEntry[]) => {
    if (entries.length === 0) return;
    setOpenPath([]);
    setMenu({ x: event.clientX, y: event.clientY, entries });
  }, []);

  useEffect(() => {
    if (!menu) return;
    const onPointerDown = (event: MouseEvent) => {
      if (menuRef.current && event.target instanceof Node && menuRef.current.contains(event.target)) return;
      // A click inside a submenu panel is still "inside the menu".
      if (event.target instanceof Element && event.target.closest('.context-menu')) return;
      closeMenu();
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') closeMenu();
    };
    window.addEventListener('mousedown', onPointerDown);
    window.addEventListener('keydown', onKey);
    window.addEventListener('resize', closeMenu);
    window.addEventListener('scroll', closeMenu, true);
    return () => {
      window.removeEventListener('mousedown', onPointerDown);
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('resize', closeMenu);
      window.removeEventListener('scroll', closeMenu, true);
    };
  }, [menu, closeMenu]);

  useLayoutEffect(() => {
    if (!menu || !menuRef.current) return;
    const rect = menuRef.current.getBoundingClientRect();
    const margin = 8;
    let left = menu.x;
    let top = menu.y;
    if (left + rect.width > window.innerWidth - margin) left = window.innerWidth - rect.width - margin;
    if (top + rect.height > window.innerHeight - margin) top = window.innerHeight - rect.height - margin;
    if (left < margin) left = margin;
    if (top < margin) top = margin;
    menuRef.current.style.left = `${left}px`;
    menuRef.current.style.top = `${top}px`;
  }, [menu]);

  const pick = (run: () => void) => {
    closeMenu();
    run();
  };

  return (
    <ContextMenuContext.Provider value={{ openMenu, closeMenu }}>
      {children}
      {menu ? (
        <div className="context-menu" ref={menuRef} role="menu" style={{ left: menu.x, top: menu.y }}>
          <MenuEntries
            entries={menu.entries}
            prefix={[]}
            openPath={openPath}
            setOpenPath={setOpenPath}
            onPick={pick}
          />
        </div>
      ) : null}
    </ContextMenuContext.Provider>
  );
}

interface EntriesProps {
  entries: MenuEntry[];
  prefix: string[];
  openPath: string[];
  setOpenPath: (path: string[]) => void;
  onPick: (run: () => void) => void;
}

function MenuEntries({ entries, prefix, openPath, setOpenPath, onPick }: EntriesProps) {
  return (
    <>
      {entries.map((entry) => {
        if (entry.kind === 'separator') return <div key={entry.id} className="menu-sep" />;
        if (entry.kind === 'swatches') {
          return (
            <div key={entry.id} className="menu-swatches">
              {entry.colors.map((color) => (
                <button
                  key={color.key}
                  type="button"
                  className="swatch"
                  style={{ background: color.solid }}
                  title={color.label}
                  aria-label={color.label}
                  onClick={() => onPick(() => entry.onPick(color.key))}
                />
              ))}
            </div>
          );
        }
        if (entry.kind === 'heading') {
          return (
            <div key={entry.id} className="menu-label">
              {entry.label}
            </div>
          );
        }
        if (entry.kind === 'submenu') {
          return (
            <SubmenuRow
              key={entry.id}
              entry={entry}
              path={[...prefix, entry.id]}
              openPath={openPath}
              setOpenPath={setOpenPath}
              onPick={onPick}
            />
          );
        }
        return (
          <button
            key={entry.id}
            type="button"
            role="menuitem"
            className={`menu-item${entry.danger ? ' danger' : ''}`}
            disabled={entry.disabled}
            onMouseEnter={() => setOpenPath(prefix)}
            onFocus={() => setOpenPath(prefix)}
            onClick={() => {
              if (entry.disabled) return;
              onPick(entry.onSelect);
            }}
          >
            {entry.icon}
            <span>{entry.label}</span>
            {entry.shortcut ? (
              <span className="kbd" style={{ marginInlineStart: 'auto' }}>
                {entry.shortcut}
              </span>
            ) : null}
          </button>
        );
      })}
    </>
  );
}

function SubmenuRow({
  entry,
  path,
  openPath,
  setOpenPath,
  onPick,
}: {
  entry: MenuSubmenu;
  path: string[];
  openPath: string[];
  setOpenPath: (path: string[]) => void;
  onPick: (run: () => void) => void;
}) {
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const [rect, setRect] = useState<DOMRect | null>(null);
  const open = isPrefix(openPath, path) && openPath.length >= path.length;

  const openWith = () => {
    const node = triggerRef.current;
    if (node) setRect(node.getBoundingClientRect());
    setOpenPath(path);
  };

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        role="menuitem"
        aria-haspopup="menu"
        aria-expanded={open}
        className={`menu-item has-submenu${open ? ' open' : ''}`}
        onMouseEnter={openWith}
        onFocus={openWith}
        onClick={() => {
          if (open) setOpenPath(path.slice(0, -1));
          else openWith();
        }}
        onKeyDown={(event) => {
          if (event.key === 'ArrowLeft' || event.key === 'Enter' || event.key === ' ') {
            event.preventDefault();
            openWith();
          }
        }}
      >
        {entry.icon}
        <span>{entry.label}</span>
        <ChevronLeft size={13} style={{ marginInlineStart: 'auto', opacity: 0.7 }} />
      </button>
      {open && rect ? (
        <SubmenuPanel rect={rect}>
          <MenuEntries
            entries={entry.entries}
            prefix={path}
            openPath={openPath}
            setOpenPath={setOpenPath}
            onPick={onPick}
          />
        </SubmenuPanel>
      ) : null}
    </>
  );
}

/** A submenu that stays on screen: it opens to the side, and flips when there is no room. */
function SubmenuPanel({ rect, children }: { rect: DOMRect; children: ReactNode }) {
  const ref = useRef<HTMLDivElement | null>(null);

  useLayoutEffect(() => {
    const node = ref.current;
    if (!node) return;
    const margin = 8;
    const box = node.getBoundingClientRect();
    let left = rect.left - box.width + 2;
    if (left < margin) left = rect.right - 2;
    if (left + box.width > window.innerWidth - margin) left = Math.max(margin, window.innerWidth - box.width - margin);
    let top = rect.top - 6;
    if (top + box.height > window.innerHeight - margin) top = Math.max(margin, window.innerHeight - box.height - margin);
    if (top < margin) top = margin;
    node.style.left = `${left}px`;
    node.style.top = `${top}px`;
  }, [rect]);

  return (
    <div className="context-menu submenu" role="menu" ref={ref} style={{ left: rect.left, top: rect.top }}>
      {children}
    </div>
  );
}
