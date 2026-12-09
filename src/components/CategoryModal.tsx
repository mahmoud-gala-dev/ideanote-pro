import { useEffect, useState } from 'react';
import { useApp } from '../store/store';
import { useModal } from '../store/modals';
import { Modal } from './Modal';
import { SENTENCE_COLORS } from '../lib/palette';
import type { ColorKey } from '../types';

export function CategoryModal() {
  const kind = useModal((s) => s.kind);
  const close = useModal((s) => s.close);
  const createCategory = useApp((s) => s.createCategory);
  const showToast = useApp((s) => s.showToast);
  const [name, setName] = useState('');
  const [color, setColor] = useState<ColorKey>('cyan');

  useEffect(() => {
    if (kind === 'category') {
      setName('');
      setColor('cyan');
    }
  }, [kind]);

  return (
    <Modal
      open={kind === 'category'}
      title="تصنيف جديد للمقتطفات"
      onClose={close}
      footer={
        <>
          <button type="button" className="btn ghost" onClick={close}>
            إلغاء
          </button>
          <button
            type="button"
            className="btn accent"
            onClick={() => {
              if (!name.trim()) return;
              createCategory(name.trim(), color);
              showToast('تم إضافة التصنيف', 'ok');
              close();
            }}
          >
            إضافة التصنيف
          </button>
        </>
      }
    >
      <div className="form-grid">
        <div className="form-field">
          <label htmlFor="cat-name">اسم التصنيف</label>
          <input id="cat-name" value={name} autoFocus onChange={(event) => setName(event.target.value)} />
        </div>
        <div className="form-field">
          <label>اللون</label>
          <div className="swatches">
            {SENTENCE_COLORS.map((token) => (
              <button
                key={token.key}
                type="button"
                className={`swatch${color === token.key ? ' active' : ''}`}
                style={{ background: token.solid }}
                onClick={() => setColor(token.key)}
              />
            ))}
          </div>
        </div>
      </div>
    </Modal>
  );
}
