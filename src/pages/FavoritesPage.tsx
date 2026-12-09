import { useMemo } from 'react';
import { Star } from 'lucide-react';
import { useApp } from '../store/store';
import { colorTokens } from '../lib/palette';
import { resolveSentenceColor } from '../lib/colors';

export function FavoritesPage() {
  const sentences = useApp((s) => s.sentences);
  const projects = useApp((s) => s.projects);
  const types = useApp((s) => s.types);
  const openProject = useApp((s) => s.openProject);
  const setSelection = useApp((s) => s.setSelection);
  const toggleFlag = useApp((s) => s.toggleSentencesFlag);

  const groups = useMemo(() => {
    const live = projects.filter((p) => !p.deletedAt);
    return live
      .map((project) => ({
        project,
        items: sentences.filter((s) => !s.deletedAt && s.favorite && s.projectId === project.id),
      }))
      .filter((entry) => entry.items.length > 0);
  }, [sentences, projects]);

  const total = groups.reduce((sum, entry) => sum + entry.items.length, 0);

  return (
    <div className="page">
      <div className="page-head">
        <div>
          <h1 className="page-title">المفضلة</h1>
          <p className="page-sub">{total} جملة مفضلة في {groups.length} مشروع.</p>
        </div>
      </div>

      {total === 0 ? (
        <div className="empty-state">
          <div className="empty-illustration">
            <Star size={28} />
          </div>
          <h3>مفيش جمل مفضلة لسه</h3>
          <p className="muted" style={{ margin: 0 }}>
            كليك يمين على أي جملة واختار «إضافة للمفضلة»، أو من شريط الأدوات.
          </p>
        </div>
      ) : (
        groups.map(({ project, items }) => (
          <div key={project.id} style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            <div className="page-head">
              <h2 style={{ fontSize: 14 }}>{project.name}</h2>
              <span className="hint">{items.length} جملة</span>
            </div>
            <div className="list">
              {items.map((sentence) => {
                const tokens = colorTokens(resolveSentenceColor(sentence, types));
                return (
                  <div
                    key={sentence.id}
                    className="list-row"
                    style={{ borderInlineStart: `3px solid ${tokens.solid}`, cursor: 'pointer' }}
                    onClick={() => {
                      openProject(project.id);
                      setSelection([sentence.id]);
                    }}
                  >
                    <span style={{ flex: 1 }}>{sentence.content || '(جملة فارغة)'}</span>
                    {sentence.note ? <span className="hint">{sentence.note}</span> : null}
                    <button
                      type="button"
                      className="icon-btn"
                      style={{ width: 22, height: 22 }}
                      title="إزالة من المفضلة"
                      onClick={(event) => {
                        event.stopPropagation();
                        toggleFlag([sentence.id], 'favorite');
                      }}
                    >
                      <Star size={13} fill="currentColor" />
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        ))
      )}
    </div>
  );
}
