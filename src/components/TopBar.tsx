import { useRef, useState } from 'react';
import {
  ChevronDown,
  Download,
  FileDown,
  FileJson,
  FileText,
  HardDriveDownload,
  HardDriveUpload,
  Menu,
  Plus,
  Save,
  Search,
  Upload,
  X,
} from 'lucide-react';
import { useApp } from '../store/store';
import { useActiveProject, useProjectSentences } from '../store/selectors';
import { flushPersistence } from '../lib/persist';
import { emptyData } from '../lib/storage';
import {
  buildBackupFile,
  buildMarkdown,
  buildPlainText,
  buildProjectDocx,
  buildProjectFile,
  downloadBytes,
  downloadTextFile,
  printProjectPdf,
  safeFilename,
} from '../lib/exporters';
import { DOCX_MIME } from '../lib/docx';
import { parseBackupFile, parseProjectFile, readFileAsText } from '../lib/importers';
import { Modal } from './Modal';
import type { AppData } from '../types';

export function TopBar({ onToggleSidebar }: { onToggleSidebar: () => void }) {
  const ui = useApp((s) => s.ui);
  const projects = useApp((s) => s.projects);
  const groups = useApp((s) => s.groups);
  const sentencesAll = useApp((s) => s.sentences);
  const snippets = useApp((s) => s.snippets);
  const categories = useApp((s) => s.categories);
  const types = useApp((s) => s.types);
  const revisions = useApp((s) => s.revisions);
  const settings = useApp((s) => s.settings);
  const activeProject = useActiveProject();
  const sentences = useProjectSentences(activeProject?.id ?? null);
  const openProject = useApp((s) => s.openProject);
  const closeTab = useApp((s) => s.closeTab);
  const setSearchOpen = useApp((s) => s.setSearchOpen);
  const addSentence = useApp((s) => s.addSentence);
  const setSelection = useApp((s) => s.setSelection);
  const setEditing = useApp((s) => s.setEditing);
  const showToast = useApp((s) => s.showToast);
  const mergeData = useApp((s) => s.mergeData);
  const replaceAllData = useApp((s) => s.replaceAllData);

  const [exportOpen, setExportOpen] = useState(false);
  const [pendingBackup, setPendingBackup] = useState<AppData | null>(null);
  const projectInput = useRef<HTMLInputElement | null>(null);
  const backupInput = useRef<HTMLInputElement | null>(null);

  const openTabs = ui.openProjectIds
    .map((id) => projects.find((p) => p.id === id))
    .filter((p): p is NonNullable<typeof p> => Boolean(p) && !p?.deletedAt);

  const save = () => {
    flushPersistence();
    showToast('تم الحفظ في المتصفح', 'ok');
  };

  const newSentence = () => {
    if (!activeProject) {
      showToast('افتح مشروع الأول', 'info');
      return;
    }
    const id = addSentence(activeProject.id);
    if (id) {
      setSelection([id]);
      setEditing(id);
    }
  };

  const exportItems = [
    {
      id: 'txt',
      label: 'نص TXT',
      icon: <FileText size={14} />,
      run: () => {
        if (!activeProject) return;
        downloadTextFile(`${safeFilename(activeProject.name)}.txt`, buildPlainText(activeProject, sentences));
        showToast('تم تصدير TXT', 'ok');
      },
    },
    {
      id: 'md',
      label: 'Markdown',
      icon: <FileDown size={14} />,
      run: () => {
        if (!activeProject) return;
        downloadTextFile(
          `${safeFilename(activeProject.name)}.md`,
          buildMarkdown(activeProject, sentences),
          'text/markdown;charset=utf-8',
        );
        showToast('تم تصدير Markdown', 'ok');
      },
    },
    {
      id: 'docx',
      label: 'Word DOCX',
      icon: <FileDown size={14} />,
      run: () => {
        if (!activeProject) return;
        downloadBytes(
          `${safeFilename(activeProject.name)}.docx`,
          buildProjectDocx(activeProject, sentences, groups),
          DOCX_MIME,
        );
        showToast('تم تصدير ملف Word', 'ok');
      },
    },
    {
      id: 'pdf',
      label: 'PDF (طباعة/حفظ)',
      icon: <FileText size={14} />,
      run: () => {
        if (!activeProject) return;
        const ok = printProjectPdf(activeProject, sentences);
        showToast(ok ? 'افتح نافذة الطباعة واختار Save as PDF' : 'المتصفح منع فتح نافذة الطباعة', ok ? 'ok' : 'error');
      },
    },
    {
      id: 'json',
      label: 'مشروع JSON',
      icon: <FileJson size={14} />,
      run: () => {
        if (!activeProject) return;
        downloadTextFile(
          `${safeFilename(activeProject.name)}.ideanote.json`,
          buildProjectFile(activeProject, sentences, groups, useApp.getState().links),
          'application/json',
        );
        showToast('تم تصدير ملف المشروع', 'ok');
      },
    },
    {
      id: 'backup',
      label: 'نسخة احتياطية كاملة',
      icon: <HardDriveDownload size={14} />,
      run: () => {
        const data: AppData = {
          ...emptyData(),
          projects,
          sentences: sentencesAll,
          snippets,
          categories,
          groups,
          types,
          revisions,
          settings,
          ui,
        };
        downloadTextFile(
          `ideanote-backup-${new Date().toISOString().slice(0, 10)}.json`,
          buildBackupFile(data),
          'application/json',
        );
        showToast('تم تنزيل النسخة الاحتياطية', 'ok');
      },
    },
    {
      id: 'import-project',
      label: 'استيراد مشروع',
      icon: <Upload size={14} />,
      run: () => projectInput.current?.click(),
    },
    {
      id: 'restore',
      label: 'استعادة نسخة احتياطية',
      icon: <HardDriveUpload size={14} />,
      run: () => backupInput.current?.click(),
    },
  ];

  const handleProjectFile = async (file: File | undefined) => {
    if (!file) return;
    try {
      const raw = await readFileAsText(file);
      const result = parseProjectFile(raw);
      if (!result.ok || !result.project) {
        showToast(result.error ?? 'ملف غير صالح', 'error');
        return;
      }
      mergeData({
        ...emptyData(),
        projects: [result.project],
        sentences: result.sentences ?? [],
        groups: result.groups ?? [],
        links: result.links ?? [],
      });
      showToast('تم استيراد المشروع', 'ok');
    } catch (error) {
      showToast(error instanceof Error ? error.message : 'تعذّر قراءة الملف', 'error');
    }
  };

  const handleBackupFile = async (file: File | undefined) => {
    if (!file) return;
    try {
      const raw = await readFileAsText(file);
      const result = parseBackupFile(raw);
      if (!result.ok || !result.data) {
        showToast(result.error ?? 'نسخة غير صالحة', 'error');
        return;
      }
      setPendingBackup(result.data);
    } catch (error) {
      showToast(error instanceof Error ? error.message : 'تعذّر قراءة الملف', 'error');
    }
  };

  return (
    <header className="topbar">
      <button type="button" className="icon-btn" onClick={onToggleSidebar} title="القائمة" aria-label="القائمة">
        <Menu size={17} />
      </button>

      <div className="tabs-strip">
        {openTabs.length === 0 ? (
          <span className="hint">مفيش تاب مفتوح — افتح مشروع من القائمة</span>
        ) : (
          openTabs.map((project) => (
            <div
              key={project.id}
              className={`tab${ui.activeProjectId === project.id ? ' active' : ''}`}
              onClick={() => openProject(project.id)}
              role="button"
              tabIndex={0}
              onKeyDown={(event) => {
                if (event.key === 'Enter') openProject(project.id);
              }}
            >
              <span className="tab-title">{project.name}</span>
              <button
                type="button"
                className="tab-close"
                aria-label={`إغلاق ${project.name}`}
                onClick={(event) => {
                  event.stopPropagation();
                  closeTab(project.id);
                }}
              >
                <X size={12} />
              </button>
            </div>
          ))
        )}
      </div>

      <div className="search-field" onClick={() => setSearchOpen(true)} role="button" tabIndex={0}>
        <Search size={15} />
        <input
          readOnly
          placeholder="بحث في الجمل والمشاريع…"
          onFocus={() => setSearchOpen(true)}
          aria-label="بحث شامل"
        />
        <span className="kbd">Ctrl F</span>
      </div>

      <div className="top-actions">
        <button type="button" className="btn" onClick={newSentence} title="جملة جديدة (Ctrl+N)">
          <Plus size={14} /> جملة جديدة
        </button>
        <button type="button" className="btn" onClick={save} title="حفظ (Ctrl+S)">
          <Save size={14} /> حفظ
        </button>
        <div className="dropdown">
          <button type="button" className="btn accent" onClick={() => setExportOpen((v) => !v)}>
            <Download size={14} /> تصدير <ChevronDown size={12} />
          </button>
          {exportOpen ? (
            <div className="dropdown-menu" onMouseLeave={() => setExportOpen(false)}>
              {exportItems.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  className="menu-item"
                  disabled={
                    !activeProject &&
                    !item.id.startsWith('import') &&
                    item.id !== 'backup' &&
                    item.id !== 'restore'
                  }
                  onClick={() => {
                    setExportOpen(false);
                    item.run();
                  }}
                >
                  {item.icon}
                  {item.label}
                </button>
              ))}
            </div>
          ) : null}
        </div>
      </div>

      <input
        ref={projectInput}
        type="file"
        accept=".json,application/json"
        style={{ display: 'none' }}
        onChange={(event) => {
          void handleProjectFile(event.target.files?.[0]);
          event.target.value = '';
        }}
      />
      <input
        ref={backupInput}
        type="file"
        accept=".json,application/json"
        style={{ display: 'none' }}
        onChange={(event) => {
          void handleBackupFile(event.target.files?.[0]);
          event.target.value = '';
        }}
      />

      <Modal
        open={pendingBackup !== null}
        title="استعادة نسخة احتياطية"
        onClose={() => setPendingBackup(null)}
        footer={
          <>
            <button type="button" className="btn ghost" onClick={() => setPendingBackup(null)}>
              إلغاء
            </button>
            <button
              type="button"
              className="btn"
              onClick={() => {
                if (pendingBackup) {
                  mergeData(pendingBackup);
                  showToast('تم دمج النسخة مع بياناتك الحالية', 'ok');
                }
                setPendingBackup(null);
              }}
            >
              دمج مع الحالي
            </button>
            <button
              type="button"
              className="btn danger"
              onClick={() => {
                if (pendingBackup) {
                  replaceAllData(pendingBackup);
                  showToast('تم استبدال كل البيانات بالنسخة الاحتياطية', 'ok');
                }
                setPendingBackup(null);
              }}
            >
              استبدال الكل
            </button>
          </>
        }
      >
        <p style={{ margin: 0, fontSize: 13, color: 'var(--text-dim)' }}>
          النسخة فيها {pendingBackup?.projects.length ?? 0} مشروع و{pendingBackup?.sentences.length ?? 0} جملة و
          {pendingBackup?.snippets.length ?? 0} مقتطف. تختار دمجها مع بياناتك الحالية أو استبدال كل حاجة؟
        </p>
      </Modal>
    </header>
  );
}
