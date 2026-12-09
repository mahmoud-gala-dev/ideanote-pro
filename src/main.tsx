import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import './styles/global.css';
import { createRepository, STORAGE_KEY } from './lib/storage';
import { attachPersistence } from './lib/persist';
import { useApp } from './store/store';

const repository = createRepository(window.localStorage, STORAGE_KEY);
const loaded = repository.load();

if (loaded) {
  const data = loaded.data;
  const activeId = data.ui.activeProjectId;
  useApp.setState({
    ...data,
    route: activeId ? { name: 'project', projectId: activeId } : { name: 'home' },
    selection: activeId ? data.ui.tabs[activeId]?.selection ?? [] : [],
    lastSavedAt: new Date().toISOString(),
    dirty: false,
  });
} else if (window.localStorage.getItem(STORAGE_KEY)) {
  useApp.getState().showToast('البيانات المحفوظة كانت تالفة — بدأنا مساحة جديدة، والنسخة القديمة محفوظة تحت مفتاح corrupt', 'error');
}

attachPersistence(window.localStorage);

const container = document.getElementById('root');
if (!container) throw new Error('Root element missing');
createRoot(container).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
