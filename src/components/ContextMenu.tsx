import { createContext, useCallback, useContext, useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';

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

export type MenuEntry = MenuAction | MenuHeading | MenuSeparator | MenuSwatches;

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

export function ContextMenuProvider({ children }: { children: ReactNode }) {
  const [menu, setMenu] = useState<MenuState | null>(null);
  const menuRef = useRef<HTMLDivElement | null>(null);

  const closeMenu = useCallback(() => setMenu(null), []);

  const openMenu = useCallback((event: { clientX: number; clientY: number }, entries: MenuEntry[]) => {
    if (entries.length === 0) return;
    setMenu({ x: event.clientX, y: event.clientY, entries });
  }, []);

  useEffect(() => {
    if (!menu) return;
    const onPointerDown = (event: MouseEvent) => {
      if (menuRef.current && event.target instanceof Node && menuRef.current.contains(event.target)) return;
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

  return (
    <ContextMenuContext.Provider value={{ openMenu, closeMenu }}>
      {children}
      {menu ? (
        <div className="context-menu" ref={menuRef} role="menu" style={{ left: menu.x, top: menu.y }}>
          {menu.entries.map((entry) => {
            if (entry.kind === 'separator') return <div key={entry.id} className="menu-sep" />;
            if (entry.kind === 'swatches')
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
                      onClick={() => {
                        closeMenu();
                        entry.onPick(color.key);
                      }}
                    />
                  ))}
                </div>
              );
            if (entry.kind === 'heading')
              return (
                <div key={entry.id} className="menu-label">
                  {entry.label}
                </div>
              );
            return (
              <button
                key={entry.id}
                type="button"
                role="menuitem"
                className={`menu-item${entry.danger ? ' danger' : ''}`}
                disabled={entry.disabled}
                onClick={() => {
                  closeMenu();
                  entry.onSelect();
                }}
              >
                {entry.icon}
                <span>{entry.label}</span>
                {entry.shortcut ? <span className="kbd" style={{ marginInlineStart: 'auto' }}>{entry.shortcut}</span> : null}
              </button>
            );
          })}
        </div>
      ) : null}
    </ContextMenuContext.Provider>
  );
}
