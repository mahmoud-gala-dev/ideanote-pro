import { useMemo } from 'react';
import { Bookmark, FolderKanban, Layers, Plus, Sparkles, Star, Trash2, Zap } from 'lucide-react';
import { useApp } from '../store/store';
import { useLiveProjects, useStats } from '../store/selectors';
import { colorTokens } from '../lib/palette';
import { ProjectIcon } from '../components/icons';
import { useModal } from '../store/modals';

export function HomePage() {
  const stats = useStats();
  const projects = useLiveProjects();
  const sentences = useApp((s) => s.sentences);
  const openProject = useApp((s) => s.openProject);
  const setRoute = useApp((s) => s.setRoute);
  const openModal = useModal((s) => s.open);

  const recent = useMemo(() => projects.slice(0, 6), [projects]);

  const recentSentences = useMemo(() => {
    const live = new Set(projects.map((p) => p.id));
    return sentences
      .filter((s) => !s.deletedAt && live.has(s.projectId) && s.content.trim())
      .sort((a, b) => (a.updatedAt < b.updatedAt ? 1 : -1))
      .slice(0, 8);
  }, [sentences, projects]);

  return (
    <div className="page">
      <div className="page-head">
        <div>
          <h1 className="page-title">مساحة الجمل الذكية</h1>
          <p className="page-sub">
            كل جملة مستطيل ملوّن مستقل — تكتب، ترتّب بالسحب، تدمج، وتصدّر. كل حاجة محفوظة تلقائي في المتصفح.
          </p>
        </div>
        <div className="row">
          <button type="button" className="btn accent" onClick={() => openModal('project')}>
            <Plus size={14} /> مشروع جديد
          </button>
          <button type="button" className="btn" onClick={() => setRoute({ name: 'snippets' })}>
            <Bookmark size={14} /> مكتبة المقتطفات
          </button>
        </div>
      </div>

      <div className="stat-grid">
        <div className="stat">
          <div className="stat-value">{stats.sentences}</div>
          <div className="stat-label">إجمالي الجمل</div>
        </div>
        <div className="stat">
          <div className="stat-value">{stats.projects}</div>
          <div className="stat-label">المشاريع</div>
        </div>
        <div className="stat">
          <div className="stat-value">{stats.snippets}</div>
          <div className="stat-label">المقتطفات</div>
        </div>
        <div className="stat">
          <div className="stat-value">{stats.groups}</div>
          <div className="stat-label">المجموعات</div>
        </div>
        <div className="stat">
          <div className="stat-value">{stats.favorites}</div>
          <div className="stat-label">جمل مفضلة</div>
        </div>
      </div>

      {projects.length === 0 ? (
        <div className="card" style={{ alignItems: 'center', textAlign: 'center', padding: 32, gap: 12 }}>
          <div className="empty-illustration">
            <Sparkles size={28} />
          </div>
          <h3 style={{ fontSize: 16 }}>لسه مفيش مشاريع</h3>
          <p className="muted" style={{ margin: 0, maxWidth: 460 }}>
            اعمل مشروع باسم الفكرة (زي «تطوير اللعبة» أو «أفكار تسويقية»)، وبعدها ضيف جمل ملونة. تقدر كمان تحفظ مقتطفات
            وتستخدمها في أي مشروع.
          </p>
          <button type="button" className="btn accent" onClick={() => openModal('project')}>
            <Plus size={14} /> ابدأ مشروعك الأول
          </button>
        </div>
      ) : (
        <>
          <div className="page-head">
            <h2 style={{ fontSize: 15 }}>آخر المشاريع</h2>
            <button type="button" className="btn small ghost" onClick={() => setRoute({ name: 'projects' })}>
              عرض كل المشاريع
            </button>
          </div>
          <div className="card-grid">
            {recent.map((project) => {
              const count = sentences.filter((s) => !s.deletedAt && s.projectId === project.id).length;
              const tokens = colorTokens(project.color);
              return (
                <div
                  key={project.id}
                  className="card clickable"
                  onClick={() => openProject(project.id)}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(event) => event.key === 'Enter' && openProject(project.id)}
                >
                  <div className="card-title">
                    <span className="project-dot" style={{ background: tokens.solid }}>
                      <ProjectIcon name={project.icon} size={11} />
                    </span>
                    {project.name}
                  </div>
                  <div className="card-desc">{project.description || 'بدون وصف'}</div>
                  <div className="card-meta">
                    <span>{count} جملة</span>
                    <span>•</span>
                    <span>{new Date(project.updatedAt).toLocaleDateString('ar-EG')}</span>
                  </div>
                </div>
              );
            })}
          </div>

          {recentSentences.length > 0 ? (
            <>
              <h2 style={{ fontSize: 15, marginTop: 4 }}>آخر الجمل اللي اشتغلت عليها</h2>
              <div className="list">
                {recentSentences.map((sentence) => {
                  const project = projects.find((p) => p.id === sentence.projectId);
                  const tokens = colorTokens(sentence.colorOverride ?? sentence.color);
                  return (
                    <button
                      key={sentence.id}
                      type="button"
                      className="list-row"
                      style={{ textAlign: 'start' }}
                      onClick={() => openProject(sentence.projectId)}
                    >
                      <span style={{ width: 6, height: 22, borderRadius: 4, background: tokens.solid }} />
                      <span style={{ flex: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                        {sentence.content}
                      </span>
                      {sentence.favorite ? <Star size={12} className="muted" fill="currentColor" /> : null}
                      <span className="hint">{project?.name ?? ''}</span>
                    </button>
                  );
                })}
              </div>
            </>
          ) : null}
        </>
      )}

      <div className="card-grid">
        <div className="card">
          <div className="card-title">
            <Zap size={15} /> نصيحة سريعة
          </div>
          <p className="muted" style={{ margin: 0, fontSize: 12 }}>
            حدد كذا جملة (Shift+كليك) وافتح «دمج الجمل» تحت — ترتّبهم وتختار الفاصل وتشوف المعاينة قبل الحفظ.
          </p>
        </div>
        <div className="card">
          <div className="card-title">
            <Layers size={15} /> المجموعات
          </div>
          <p className="muted" style={{ margin: 0, fontSize: 12 }}>
            تقدر تجمّع جمل في مجموعة من غير ما تدمجها. المجموعة تتطوى وتتسمى وتتلون، والجمل تفضل قابلة للتعديل لوحدها.
          </p>
        </div>
        <div className="card">
          <div className="card-title">
            <FolderKanban size={15} /> تابات متعددة
          </div>
          <p className="muted" style={{ margin: 0, fontSize: 12 }}>
            افتح أكتر من مشروع في تابات فوق — كل تاب بيفضل محتفظ بمكان السكرول والتحديد بتاعه حتى بعد تحديث الصفحة.
          </p>
        </div>
        <div className="card">
          <div className="card-title">
            <Trash2 size={15} /> الحذف مش نهائي
          </div>
          <p className="muted" style={{ margin: 0, fontSize: 12 }}>
            أي حذف بيروح لسلة المحذوفات، وتقدر ترجّعه. الحذف النهائي بيبقى بقرارك من صفحة السلة.
          </p>
        </div>
      </div>
    </div>
  );
}
