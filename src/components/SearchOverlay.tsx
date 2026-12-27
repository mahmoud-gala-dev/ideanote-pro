import { useEffect, useMemo, useRef, useState } from 'react';
import { Bookmark, CornerDownLeft, FileText, FolderKanban, Search, Star, X } from 'lucide-react';
import { useApp } from '../store/store';
import { useLiveProjects } from '../store/selectors';
import { defaultFilters, searchAll } from '../lib/search';
import { colorTokens, SENTENCE_COLORS } from '../lib/palette';
import type { SearchFilters, SearchHit } from '../types';
import { useModal } from '../store/modals';

export function SearchOverlay() {
  const open = useApp((s) => s.searchOpen);
  const setOpen = useApp((s) => s.setSearchOpen);
  const openProject = useApp((s) => s.openProject);
  const setSelection = useApp((s) => s.setSelection);
  const setEditing = useApp((s) => s.setEditing);
  const setRoute = useApp((s) => s.setRoute);
  const projects = useLiveProjects();
  const data = useApp((s) => ({
    version: s.version,
    projects: s.projects,
    sentences: s.sentences,
    snippets: s.snippets,
    categories: s.categories,
    groups: s.groups,
    types: s.types,
    links: s.links,
    revisions: s.revisions,
    settings: s.settings,
    ui: s.ui,
  }));
  const openModal = useModal((s) => s.open);

  const [query, setQuery] = useState('');
  const [filters, setFilters] = useState<SearchFilters>(defaultFilters);
  const [active, setActive] = useState(0);
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!open) return;
    setActive(0);
    const timer = window.setTimeout(() => inputRef.current?.focus(), 30);
    return () => window.clearTimeout(timer);
  }, [open]);

  const hits = useMemo(() => (open ? searchAll(data, query, filters) : []), [open, data, query, filters]);

  const goTo = (hit: SearchHit) => {
    setOpen(false);
    if (hit.type === 'project' && hit.projectId) {
      openProject(hit.projectId);
      return;
    }
    if (hit.type === 'sentence' && hit.projectId) {
      openProject(hit.projectId);
      setSelection([hit.id]);
      setEditing(hit.id);
      return;
    }
    if (hit.type === 'snippet') {
      setRoute({ name: 'snippets' });
      openModal('snippet', hit.id);
    }
  };

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setOpen(false);
        return;
      }
      if (event.key === 'ArrowDown') {
        event.preventDefault();
        setActive((index) => Math.min(index + 1, hits.length - 1));
      }
      if (event.key === 'ArrowUp') {
        event.preventDefault();
        setActive((index) => Math.max(index - 1, 0));
      }
      if (event.key === 'Enter' && hits[active]) {
        event.preventDefault();
        goTo(hits[active]);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, hits, active, setOpen]);

  if (!open) return null;

  return (
    <div className="search-overlay" onMouseDown={(event) => event.target === event.currentTarget && setOpen(false)}>
      <div className="search-dialog" role="dialog" aria-label="بحث شامل">
        <div className="search-input-row">
          <Search size={17} className="muted" />
          <input
            ref={inputRef}
            value={query}
            onChange={(event) => {
              setQuery(event.target.value);
              setActive(0);
            }}
            placeholder="اكتب كلمة… بحث في المشاريع والجمل والمقتطفات والعناوين والتصنيفات والوسوم"
            aria-label="كلمة البحث"
          />
          <button type="button" className="icon-btn" onClick={() => setOpen(false)} aria-label="إغلاق البحث">
            <X size={16} />
          </button>
        </div>
        <div className="search-filters">
          {(
            [
              ['all', 'الكل'],
              ['projects', 'المشاريع'],
              ['sentences', 'الجمل'],
              ['snippets', 'المقتطفات'],
            ] as const
          ).map(([kind, label]) => (
            <button
              key={kind}
              type="button"
              className={`chip${filters.kind === kind ? ' active' : ''}`}
              onClick={() => setFilters({ ...filters, kind })}
            >
              {label}
            </button>
          ))}
          <select
            value={filters.projectId ?? ''}
            onChange={(event) => setFilters({ ...filters, projectId: event.target.value || null })}
            aria-label="فلترة بالمشروع"
            style={{ fontSize: 11.5, padding: '3px 6px' }}
          >
            <option value="">كل المشاريع</option>
            {projects.map((project) => (
              <option key={project.id} value={project.id}>
                {project.name}
              </option>
            ))}
          </select>
          <select
            value={filters.color ?? ''}
            onChange={(event) => setFilters({ ...filters, color: (event.target.value || null) as SearchFilters['color'] })}
            aria-label="فلترة باللون"
            style={{ fontSize: 11.5, padding: '3px 6px' }}
          >
            <option value="">كل الألوان</option>
            {SENTENCE_COLORS.map((color) => (
              <option key={color.key} value={color.key}>
                {color.labelAr}
              </option>
            ))}
          </select>
          <button
            type="button"
            className={`chip${filters.favoriteOnly ? ' active' : ''}`}
            onClick={() => setFilters({ ...filters, favoriteOnly: !filters.favoriteOnly })}
          >
            <Star size={11} /> المفضلة
          </button>
          <input
            type="date"
            value={filters.from ?? ''}
            onChange={(event) => setFilters({ ...filters, from: event.target.value || null })}
            aria-label="من تاريخ"
            style={{ fontSize: 11, padding: '2px 5px' }}
          />
          <input
            type="date"
            value={filters.to ?? ''}
            onChange={(event) => setFilters({ ...filters, to: event.target.value || null })}
            aria-label="إلى تاريخ"
            style={{ fontSize: 11, padding: '2px 5px' }}
          />
        </div>
        <div className="search-results">
          {hits.length === 0 ? (
            <p className="hint" style={{ textAlign: 'center', padding: 24 }}>
              مفيش نتائج. جرّب كلمة تانية أو شيل الفلاتر.
            </p>
          ) : (
            hits.slice(0, 80).map((hit, index) => {
              const Icon = hit.type === 'project' ? FolderKanban : hit.type === 'snippet' ? Bookmark : FileText;
              return (
                <button
                  key={`${hit.type}-${hit.id}`}
                  type="button"
                  className={`search-hit${index === active ? ' active' : ''}`}
                  onMouseEnter={() => setActive(index)}
                  onClick={() => goTo(hit)}
                >
                  <span className="hit-swatch" style={{ background: colorTokens(hit.color).solid }} />
                  <Icon size={14} className="muted" />
                  <span className="hit-body">
                    <span className="hit-title">{hit.title}</span>
                    <span className="hit-excerpt">{hit.excerpt}</span>
                  </span>
                  {index === active ? <CornerDownLeft size={13} className="muted" /> : null}
                </button>
              );
            })
          )}
        </div>
        <div className="search-filters" style={{ borderTop: '1px solid var(--border-soft)', borderBottom: 'none' }}>
          <span className="hint">
            {hits.length} نتيجة — <span className="kbd">↑</span> <span className="kbd">↓</span> للتنقل و
            <span className="kbd">Enter</span> للفتح
          </span>
        </div>
      </div>
    </div>
  );
}
