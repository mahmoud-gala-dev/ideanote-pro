import { useMemo, useState } from 'react';
import { Database, FolderKanban, Keyboard, Palette, Plus, RotateCcw, Sparkles, Trash2 } from 'lucide-react';
import { useApp } from '../store/store';
import { useStats } from '../store/selectors';
import { SENTENCE_COLORS, colorTokens } from '../lib/palette';
import { buildBackupFile, downloadTextFile } from '../lib/exporters';
import { ConfirmDialog } from '../components/Modal';
import { emptyData } from '../lib/storage';
import { DEMO_MAIN_PROJECT_ID, demoStatus } from '../lib/demo';
import type { ColorKey } from '../types';

export function SettingsPage() {
  const settings = useApp((s) => s.settings);
  const updateSettings = useApp((s) => s.updateSettings);
  const types = useApp((s) => s.types);
  const sentences = useApp((s) => s.sentences);
  const categories = useApp((s) => s.categories);
  const snippets = useApp((s) => s.snippets);
  const createType = useApp((s) => s.createType);
  const updateType = useApp((s) => s.updateType);
  const deleteType = useApp((s) => s.deleteType);
  const createCategory = useApp((s) => s.createCategory);
  const deleteCategory = useApp((s) => s.deleteCategory);
  const setShortcutsOpen = useApp((s) => s.setShortcutsOpen);
  const resetAll = useApp((s) => s.resetAll);
  const showToast = useApp((s) => s.showToast);
  const loadDemo = useApp((s) => s.loadDemo);
  const removeDemo = useApp((s) => s.removeDemo);
  const openProject = useApp((s) => s.openProject);
  const projects = useApp((s) => s.projects);
  const demo = useMemo(() => demoStatus({ projects, sentences, snippets }), [projects, sentences, snippets]);
  const stats = useStats();

  const [newTypeName, setNewTypeName] = useState('');
  const [newTypeColor, setNewTypeColor] = useState<ColorKey>('blue');
  const [newCategory, setNewCategory] = useState('');
  const [confirmReset, setConfirmReset] = useState(false);

  const storageSize = useMemo(() => {
    const state = useApp.getState();
    const payload = JSON.stringify({
      projects: state.projects,
      sentences: state.sentences,
      snippets: state.snippets,
      revisions: state.revisions,
    });
    return (new Blob([payload]).size / 1024).toFixed(1);
  }, [sentences, snippets]);

  return (
    <div className="page">
      <div className="page-head">
        <div>
          <h1 className="page-title">الإعدادات</h1>
          <p className="page-sub">الشكل، ألوان الأنواع، التصنيفات، والبيانات.</p>
        </div>
        <button type="button" className="btn" onClick={() => setShortcutsOpen(true)}>
          <Keyboard size={14} /> الاختصارات
        </button>
      </div>

      <section className="card" style={{ gap: 12 }}>
        <div className="card-title">
          <Palette size={15} /> المظهر
        </div>
        <div className="row wrap">
          <span className="field-label">الوضع</span>
          <button
            type="button"
            className={`chip${settings.theme === 'dark' ? ' active' : ''}`}
            onClick={() => updateSettings({ theme: 'dark' })}
          >
            غامق
          </button>
          <button
            type="button"
            className={`chip${settings.theme === 'light' ? ' active' : ''}`}
            onClick={() => updateSettings({ theme: 'light' })}
          >
            فاتح
          </button>
        </div>
        <div className="row wrap">
          <span className="field-label">الخط</span>
          <select
            value={settings.fontFamily}
            onChange={(event) => updateSettings({ fontFamily: event.target.value as typeof settings.fontFamily })}
          >
            <option value="cairo">Cairo (افتراضي)</option>
            <option value="readex">Readex Pro</option>
            <option value="tajawal">Tajawal</option>
          </select>
          <span className="field-label">حجم الخط الأساسي</span>
          <input
            type="range"
            min={12}
            max={22}
            value={settings.baseFontSize}
            onChange={(event) => updateSettings({ baseFontSize: Number(event.target.value) })}
          />
          <span className="mono">{settings.baseFontSize}px</span>
        </div>
        <div className="row wrap">
          <label className="row hint" style={{ gap: 6 }}>
            <input
              type="checkbox"
              checked={settings.bilingualLabels}
              onChange={(event) => updateSettings({ bilingualLabels: event.target.checked })}
            />
            إظهار التسميات الإنجليزية جنب العربية
          </label>
        </div>
      </section>

      <section className="card" style={{ gap: 12 }}>
        <div className="card-title">
          <Sparkles size={15} /> الألوان الذكية — أنواع الجمل
        </div>
        <p className="hint" style={{ margin: 0 }}>
          كل نوع له لون. تغيير لون النوع بيغيّر كل جمل من غير لون مخصص فورًا. تقدر تضيف أنواع وتعدّل أسماءها.
        </p>
        <div className="list">
          {types.map((type) => {
            const usage = sentences.filter((s) => !s.deletedAt && s.typeId === type.id).length;
            return (
              <div className="list-row" key={type.id} style={{ gap: 8 }}>
                <span
                  style={{
                    width: 16,
                    height: 16,
                    borderRadius: 5,
                    background: colorTokens(type.color).solid,
                    flex: '0 0 16px',
                  }}
                />
                <input
                  value={type.name}
                  onChange={(event) => updateType(type.id, { name: event.target.value })}
                  style={{ flex: 1, maxWidth: 240, background: 'transparent', border: '1px solid transparent' }}
                  aria-label="اسم النوع"
                />
                <select
                  value={type.color}
                  onChange={(event) => updateType(type.id, { color: event.target.value as ColorKey })}
                  style={{ fontSize: 11.5, padding: '3px 6px' }}
                  aria-label="لون النوع"
                >
                  {SENTENCE_COLORS.map((color) => (
                    <option key={color.key} value={color.key}>
                      {color.labelAr}
                    </option>
                  ))}
                </select>
                <span className="hint">{usage} جملة</span>
                <button
                  type="button"
                  className="icon-btn"
                  style={{ width: 24, height: 24 }}
                  onClick={() => {
                    deleteType(type.id);
                    showToast('تم حذف النوع — الجمل احتفظت بلونها', 'ok');
                  }}
                  title="حذف النوع"
                >
                  <Trash2 size={13} />
                </button>
              </div>
            );
          })}
        </div>
        <div className="row wrap">
          <input
            value={newTypeName}
            onChange={(event) => setNewTypeName(event.target.value)}
            placeholder="نوع جديد (مثال: اقتباس)"
            style={{ flex: 1, minWidth: 180 }}
          />
          <select
            value={newTypeColor}
            onChange={(event) => setNewTypeColor(event.target.value as ColorKey)}
            style={{ fontSize: 12 }}
          >
            {SENTENCE_COLORS.map((color) => (
              <option key={color.key} value={color.key}>
                {color.labelAr}
              </option>
            ))}
          </select>
          <button
            type="button"
            className="btn small accent"
            onClick={() => {
              if (!newTypeName.trim()) return;
              createType(newTypeName.trim(), newTypeColor);
              setNewTypeName('');
              showToast('تم إضافة النوع', 'ok');
            }}
          >
            <Plus size={12} /> إضافة نوع
          </button>
        </div>
      </section>

      <section className="card" style={{ gap: 12 }}>
        <div className="card-title">
          <Database size={15} /> تصنيفات المقتطفات
        </div>
        <div className="row wrap">
          {categories.length === 0 ? <span className="hint">مفيش تصنيفات.</span> : null}
          {categories.map((category) => (
            <span key={category.id} className="chip">
              {category.name}
              <button
                type="button"
                onClick={() => {
                  deleteCategory(category.id);
                  showToast('تم حذف التصنيف (المقتطفات فضلت)', 'ok');
                }}
                title="حذف"
              >
                <Trash2 size={10} />
              </button>
            </span>
          ))}
        </div>
        <div className="row">
          <input
            value={newCategory}
            onChange={(event) => setNewCategory(event.target.value)}
            placeholder="تصنيف جديد"
            style={{ flex: 1, maxWidth: 240 }}
          />
          <button
            type="button"
            className="btn small"
            onClick={() => {
              if (!newCategory.trim()) return;
              createCategory(newCategory.trim());
              setNewCategory('');
              showToast('تم إضافة التصنيف', 'ok');
            }}
          >
            <Plus size={12} /> إضافة
          </button>
        </div>
      </section>

      <section className="card" style={{ gap: 12 }}>
        <div className="card-title">
          <Database size={15} /> البيانات
        </div>
        <div className="row wrap small muted">
          <span>{stats.projects} مشروع</span>
          <span>•</span>
          <span>{stats.sentences} جملة</span>
          <span>•</span>
          <span>{stats.snippets} مقتطف</span>
          <span>•</span>
          <span>حجم البيانات في المتصفح: {storageSize} كيلوبايت</span>
        </div>
        <p className="hint" style={{ margin: 0 }}>
          البيانات محفوظة في متصفحك (localStorage) ورا طبقة تخزين منفصلة، فلو أضفنا مزامنة سحابية بعدين مش هتضطر تعيد بناء
          حاجة. النسخة الاحتياطية هي وسيلتك لنقل البيانات لجهاز تاني.
        </p>
        <div className="row wrap">
          <button
            type="button"
            className="btn"
            onClick={() => {
              const state = useApp.getState();
              downloadTextFile(
                `ideanote-backup-${new Date().toISOString().slice(0, 10)}.json`,
                buildBackupFile({
                  ...emptyData(),
                  projects: state.projects,
                  sentences: state.sentences,
                  snippets: state.snippets,
                  categories: state.categories,
                  groups: state.groups,
                  types: state.types,
                  revisions: state.revisions,
                  settings: state.settings,
                  ui: state.ui,
                }),
                'application/json',
              );
              showToast('تم تنزيل النسخة الاحتياطية', 'ok');
            }}
          >
            تنزيل نسخة احتياطية
          </button>
          <button type="button" className="btn danger" onClick={() => setConfirmReset(true)}>
            <RotateCcw size={13} /> مسح كل البيانات
          </button>
        </div>
      </section>

      <section className="card" style={{ gap: 12 }}>
        <div className="card-title">
          <Sparkles size={15} /> المشروع التجريبي
        </div>
        {demo.present ? (
          <>
            <p className="hint" style={{ margin: 0 }}>
              المثال موجود دلوقتي: {demo.projects} مشروع، {demo.sentences} جملة، {demo.snippets} مقتطفات. هو جزء من بياناتك
              عادي — تعدّل فيه براحتك، ولو بوظته تقدر ترجّعه من الأول.
            </p>
            <div className="row wrap">
              <button type="button" className="btn accent" onClick={() => openProject(DEMO_MAIN_PROJECT_ID)}>
                <FolderKanban size={14} /> افتح المشروع التجريبي
              </button>
              <button
                type="button"
                className="btn"
                onClick={() => {
                  loadDemo();
                }}
              >
                <RotateCcw size={13} /> إرجاع المثال لحالته الأصلية
              </button>
              <button
                type="button"
                className="btn danger"
                onClick={() => {
                  removeDemo();
                }}
              >
                <Trash2 size={13} /> حذف المشروع التجريبي
              </button>
            </div>
            <p className="hint" style={{ margin: 0 }}>
              الحذف بيشيل المشروع ومجموعاته ومقتطفاته بس، ومش بيلمس أي مشروع من مشاريعك. وترجع أي حاجة بـCtrl+Z طول ما
              الصفحة مفتوحة.
            </p>
          </>
        ) : (
          <>
            <p className="hint" style={{ margin: 0 }}>
              مثال كامل جوه التطبيق: ترتيب بالسحب، مجموعات ومجموعة مطوية، ألوان وأنواع، تنسيق نص، ملاحظات، مفضلة، جملة في
              سلة المحذوفات، ومقتطفات جاهزة — عشان تشوف شكل الشغل قبل ما تبدأ.
            </p>
            <div className="row wrap">
              <button
                type="button"
                className="btn accent"
                onClick={() => {
                  loadDemo();
                }}
              >
                <Plus size={14} /> إضافة المشروع التجريبي
              </button>
            </div>
          </>
        )}
      </section>

      <section className="card" style={{ gap: 8 }}>
        <div className="card-title">عن التطبيق</div>
        <p className="muted" style={{ margin: 0, fontSize: 12 }}>
          IdeaNote Pro — محرر جمل ذكي بواجهة عربية RTL كاملة ودعم للمحتوى الإنجليزي LTR. React + TypeScript على GitHub
          Pages، والتخزين محلي في المتصفح. الإصدار 1.0.
        </p>
      </section>

      <ConfirmDialog
        open={confirmReset}
        title="مسح كل البيانات؟"
        message="هيتم حذف كل المشاريع والجمل والمقتطفات من المتصفح. ينفع ترجعها بالتراجع (Ctrl+Z) طول ما الصفحة مفتوحة، لكن مش بعد إعادة التحميل. خد نسخة احتياطية الأول لو محتاج."
        confirmLabel="امسح كل حاجة"
        onConfirm={() => {
          resetAll();
          showToast('تم مسح كل البيانات', 'ok');
        }}
        onClose={() => setConfirmReset(false)}
      />
    </div>
  );
}
