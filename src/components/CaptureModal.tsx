import { useEffect, useState } from 'react';
import { Camera, Download, Image as ImageIcon, Loader2, Share2 } from 'lucide-react';
import { Modal } from './Modal';
import { dataUrlToBlob, downloadDataUrl, shareImage } from '../lib/capture';

export type CaptureMode = 'visible' | 'all';

export interface CaptureShot {
  dataUrl: string;
  width: number;
  height: number;
  scaledDown: boolean;
  mode: CaptureMode;
  fileName: string;
}

interface Props {
  open: boolean;
  onClose: () => void;
  projectName: string;
  onCapture: (mode: CaptureMode) => Promise<CaptureShot>;
}

export function CaptureModal({ open, onClose, projectName, onCapture }: Props) {
  const [busy, setBusy] = useState<CaptureMode | null>(null);
  const [shot, setShot] = useState<CaptureShot | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [canShare, setCanShare] = useState(false);

  useEffect(() => {
    if (!open) {
      setShot(null);
      setError(null);
      setBusy(null);
    }
  }, [open]);

  useEffect(() => {
    const nav = navigator as Navigator & { canShare?: (data?: ShareData) => boolean };
    setCanShare(typeof nav.share === 'function' && typeof nav.canShare === 'function');
  }, []);

  const run = async (mode: CaptureMode) => {
    setBusy(mode);
    setError(null);
    try {
      setShot(await onCapture(mode));
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'تعذّر أخذ اللقطة');
    } finally {
      setBusy(null);
    }
  };

  const download = () => {
    if (!shot) return;
    downloadDataUrl(shot.fileName, shot.dataUrl);
  };

  const share = async () => {
    if (!shot) return;
    try {
      await shareImage(dataUrlToBlob(shot.dataUrl), shot.fileName, projectName);
    } catch {
      setError('المشاركة اتلغت');
    }
  };

  return (
    <Modal
      open={open}
      title="لقطة من مساحة العمل"
      onClose={onClose}
      wide
      footer={
        <>
          <button type="button" className="btn ghost" onClick={onClose}>
            إغلاق
          </button>
          {shot ? (
            <>
              {canShare ? (
                <button type="button" className="btn ghost" onClick={() => void share()}>
                  <Share2 size={14} /> مشاركة
                </button>
              ) : null}
              <button type="button" className="btn accent" onClick={download}>
                <Download size={14} /> تنزيل PNG
              </button>
            </>
          ) : null}
        </>
      }
    >
      <div className="capture-choices">
        <button type="button" className="capture-choice" onClick={() => void run('visible')} disabled={busy !== null}>
          {busy === 'visible' ? <Loader2 size={18} className="spin" /> : <Camera size={18} />}
          <span className="capture-choice-title">اللي قدامي</span>
          <span className="hint">الجزء الظاهر من المساحة دلوقتي</span>
        </button>
        <button type="button" className="capture-choice" onClick={() => void run('all')} disabled={busy !== null}>
          {busy === 'all' ? <Loader2 size={18} className="spin" /> : <ImageIcon size={18} />}
          <span className="capture-choice-title">المساحة كلها</span>
          <span className="hint">كل الجمل، حتى اللي برّه الشاشة</span>
        </button>
      </div>

      {busy ? <p className="hint">بنجهّز الصورة…</p> : null}
      {error ? <p className="hint danger-text">{error}</p> : null}
      {shot ? (
        <div className="capture-preview">
          <img src={shot.dataUrl} alt="لقطة من مساحة العمل" />
          <p className="hint">
            {shot.width}×{shot.height} بكسل
            {shot.scaledDown ? ' — اتصغّرت شوية لأن المساحة كبيرة، الجودة لسه واضحة' : ''}
          </p>
        </div>
      ) : (
        <p className="hint">
          الصورة بتتاخد من المساحة نفسها: الجمل وألوانها والأسهم، من غير الشريط الجانبي ولا أزرار التحكم.
        </p>
      )}
    </Modal>
  );
}
