import { useEffect } from 'react';
import { AlertCircle, CheckCircle2, Info } from 'lucide-react';
import { useApp } from '../store/store';

export function ToastStack() {
  const toast = useApp((state) => state.toast);
  const dismiss = useApp((state) => state.dismissToast);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(dismiss, 3600);
    return () => window.clearTimeout(timer);
  }, [toast, dismiss]);

  if (!toast) return null;
  const Icon = toast.tone === 'error' ? AlertCircle : toast.tone === 'info' ? Info : CheckCircle2;
  return (
    <div className="toast-stack" aria-live="polite">
      <div className={`toast ${toast.tone}`} role="status">
        <Icon size={16} />
        <span>{toast.text}</span>
      </div>
    </div>
  );
}
