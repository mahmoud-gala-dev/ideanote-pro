import { useApp } from '../store/store';
import { Modal } from './Modal';

const SHORTCUTS: { keys: string; label: string }[] = [
  { keys: 'Ctrl + N', label: 'جملة جديدة' },
  { keys: 'Ctrl + A', label: 'تحديد كل الجمل' },
  { keys: 'Ctrl + D', label: 'تكرار الجمل المحددة' },
  { keys: 'Ctrl + سحب الجملة', label: 'نسخة من الجملة في المكان الجديد (الأصل يفضل مكانه)' },
  { keys: 'Ctrl + Z', label: 'تراجع' },
  { keys: 'Ctrl + Y / Ctrl + Shift + Z', label: 'إعادة' },
  { keys: 'Ctrl + F', label: 'بحث شامل' },
  { keys: 'Ctrl + S', label: 'حفظ فوري' },
  { keys: 'Ctrl + G', label: 'تجميع المحدد في مجموعة' },
  { keys: 'Ctrl + E', label: 'تصدير نص المشروع' },
  { keys: 'Delete', label: 'حذف الجمل المحددة' },
  { keys: 'Double click على مساحة فاضية', label: 'جملة جديدة (في المكان اللي بتدوس عليه)' },
  { keys: 'H', label: 'أداة اليد — سحب المساحة للتنقل في أي اتجاه' },
  { keys: 'C', label: 'أداة الربط — دوس على جملة وبعدين على جملة تانية وعمل سهم' },
  { keys: 'سحب من علامة الرابط', label: 'اسحب من علامة السهم على جنب الجملة لأي جملة تانية' },
  { keys: 'مسافة + سحب', label: 'تحريك المساحة مؤقتًا من غير ما تغيّر الوضع' },
  { keys: 'Alt + ↑ / ↓', label: 'تحريك الجملة المحددة لفوق أو لتحت' },
  { keys: 'B / I / U', label: 'عريض / مائل / تحته خط' },
  { keys: '+ / -', label: 'تكبير أو تصغير خط الجملة' },
  { keys: '1 / 2 / 3', label: 'وضع العرض: Flow / Vertical / Free' },
  { keys: 'F2', label: 'تعديل الجملة المحددة' },
  { keys: 'Enter (جوه الجملة)', label: 'حفظ الجملة وبدء جملة جديدة' },
  { keys: 'Shift + Enter', label: 'سطر جديد جوه نفس الجملة' },
  { keys: 'Esc', label: 'إلغاء التعديل / قفل البحث' },
  { keys: '?', label: 'فتح قائمة الاختصارات' },
];

export function ShortcutsModal() {
  const open = useApp((s) => s.shortcutsOpen);
  const setOpen = useApp((s) => s.setShortcutsOpen);
  return (
    <Modal
      open={open}
      title="اختصارات لوحة المفاتيح"
      onClose={() => setOpen(false)}
      footer={
        <button type="button" className="btn accent" onClick={() => setOpen(false)}>
          تمام
        </button>
      }
    >
      <div className="list">
        {SHORTCUTS.map((item) => (
          <div className="list-row" key={item.keys} style={{ padding: '7px 10px' }}>
            <span style={{ fontSize: 12.5 }}>{item.label}</span>
            <span className="spacer" />
            <span className="kbd">{item.keys}</span>
          </div>
        ))}
      </div>
    </Modal>
  );
}
