import { useMemo } from 'react';
import { RotateCcw, Trash2 } from 'lucide-react';
import { useApp } from '../store/store';
import { colorTokens } from '../lib/palette';

export function TrashPage() {
  const projects = useApp((s) => s.projects);
  const sentences = useApp((s) => s.sentences);
  const snippets = useApp((s) => s.snippets);
  const restoreProject = useApp((s) => s.restoreProject);
  const purgeProject = useApp((s) => s.purgeProject);
  const restoreSentence = useApp((s) => s.restoreSentence);
  const purgeSentence = useApp((s) => s.purgeSentence);
  const restoreSnippet = useApp((s) => s.restoreSnippet);
  const purgeSnippet = useApp((s) => s.purgeSnippet);
  const showToast = useApp((s) => s.showToast);

  const deletedProjects = useMemo(() => projects.filter((p) => p.deletedAt), [projects]);
  const deletedSentences = useMemo(
    () => sentences.filter((s) => s.deletedAt && !projects.find((p) => p.id === s.projectId)?.deletedAt),
    [sentences, projects],
  );
  const deletedSnippets = useMemo(() => snippets.filter((s) => s.deletedAt), [snippets]);
  const empty = deletedProjects.length + deletedSentences.length + deletedSnippets.length === 0;

  return (
    <div className="page">
      <div className="page-head">
        <div>
          <h1 className="page-title">سلة المحذوفات</h1>
          <p className="page-sub">كل حاجة محذوفة بتفضل هنا لحد ما تقرر ترجّعها أو تحذفها نهائي.</p>
        </div>
      </div>

      {empty ? (
        <div className="empty-state">
          <div className="empty-illustration">
            <Trash2 size={28} />
          </div>
          <h3>السلة فاضية</h3>
        </div>
      ) : (
        <>
          {deletedProjects.length > 0 ? (
            <section style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              <h2 className="section-title">مشاريع محذوفة ({deletedProjects.length})</h2>
              <div className="list">
                {deletedProjects.map((project) => (
                  <div className="list-row" key={project.id}>
                    <span
                      style={{
                        width: 8,
                        height: 20,
                        borderRadius: 4,
                        background: colorTokens(project.color).solid,
                      }}
                    />
                    <span style={{ flex: 1 }}>{project.name}</span>
                    <span className="hint">{new Date(project.deletedAt ?? '').toLocaleString('ar-EG')}</span>
                    <button
                      type="button"
                      className="btn small"
                      onClick={() => {
                        restoreProject(project.id);
                        showToast('تم استرجاع المشروع', 'ok');
                      }}
                    >
                      <RotateCcw size={12} /> استرجاع
                    </button>
                    <button
                      type="button"
                      className="btn small danger"
                      onClick={() => {
                        purgeProject(project.id);
                        showToast('تم الحذف النهائي', 'ok');
                      }}
                    >
                      <Trash2 size={12} /> حذف نهائي
                    </button>
                  </div>
                ))}
              </div>
            </section>
          ) : null}

          {deletedSentences.length > 0 ? (
            <section style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              <h2 className="section-title">جمل محذوفة ({deletedSentences.length})</h2>
              <div className="list">
                {deletedSentences.map((sentence) => (
                  <div className="list-row" key={sentence.id}>
                    <span style={{ flex: 1 }}>{sentence.content || '(جملة فارغة)'}</span>
                    <span className="hint">{projects.find((p) => p.id === sentence.projectId)?.name ?? ''}</span>
                    <button
                      type="button"
                      className="btn small"
                      onClick={() => {
                        restoreSentence(sentence.id);
                        showToast('تم استرجاع الجملة', 'ok');
                      }}
                    >
                      <RotateCcw size={12} /> استرجاع
                    </button>
                    <button
                      type="button"
                      className="btn small danger"
                      onClick={() => {
                        purgeSentence(sentence.id);
                        showToast('تم الحذف النهائي', 'ok');
                      }}
                    >
                      <Trash2 size={12} /> حذف نهائي
                    </button>
                  </div>
                ))}
              </div>
            </section>
          ) : null}

          {deletedSnippets.length > 0 ? (
            <section style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              <h2 className="section-title">مقتطفات محذوفة ({deletedSnippets.length})</h2>
              <div className="list">
                {deletedSnippets.map((snippet) => (
                  <div className="list-row" key={snippet.id}>
                    <span style={{ flex: 1 }}>{snippet.title || snippet.content.slice(0, 60)}</span>
                    <button
                      type="button"
                      className="btn small"
                      onClick={() => {
                        restoreSnippet(snippet.id);
                        showToast('تم استرجاع المقتطف', 'ok');
                      }}
                    >
                      <RotateCcw size={12} /> استرجاع
                    </button>
                    <button
                      type="button"
                      className="btn small danger"
                      onClick={() => {
                        purgeSnippet(snippet.id);
                        showToast('تم الحذف النهائي', 'ok');
                      }}
                    >
                      <Trash2 size={12} /> حذف نهائي
                    </button>
                  </div>
                ))}
              </div>
            </section>
          ) : null}
        </>
      )}
    </div>
  );
}
