import { useEffect, useRef } from 'react';
import { ShoppingBag, X } from 'lucide-react';
import { Basket } from './components.jsx';
import { money } from './api.js';
import { CommandNotice } from './useCommand.jsx';

export default function CustomerReview({
  basket,
  catalog,
  note,
  setNote,
  total,
  count,
  command,
  disabled,
  onSubmit,
  onClose,
  onClear,
}) {
  const dialog = useRef(null);
  useEffect(() => {
    const previousFocus = document.activeElement;
    const previousOverflow = document.body.style.overflow;
    const panel = dialog.current;
    document.body.style.overflow = 'hidden';
    panel.showModal();
    return () => {
      if (panel.open) panel.close();
      document.body.style.overflow = previousOverflow;
      if (previousFocus?.isConnected) previousFocus.focus({ preventScroll: true });
    };
  }, []);
  return (
    <dialog
      ref={dialog}
      className="p2-customer-review"
      aria-labelledby="p2-customer-review-title"
      onCancel={(event) => {
        event.preventDefault();
        if (!command.busy) onClose();
      }}
    >
      <form id="p2-customer-order" className="p2-customer-basket" onSubmit={onSubmit}>
        <header className="p2-customer-review-head">
          <h2 id="p2-customer-review-title">
            <ShoppingBag size={19} aria-hidden="true" />
            รายการที่เลือก
          </h2>
          <button
            type="button"
            className="p2-secondary"
            aria-label="ปิดรายการที่เลือก"
            disabled={command.busy}
            onClick={onClose}
          >
            <X size={20} />
          </button>
        </header>
        <div className="p2-customer-review-body">
          <CommandNotice command={command} />
          <Basket basket={basket} catalog={catalog} />
          <fieldset disabled={disabled}>
            <button type="button" className="p2-ghost p2-wide" onClick={onClear}>
              ล้างรายการที่เลือก
            </button>
            <label>
              หมายเหตุถึงครัว
              <input
                maxLength={200}
                placeholder="เช่น ไม่เผ็ด"
                value={note}
                onChange={(event) => setNote(event.target.value)}
              />
            </label>
          </fieldset>
        </div>
        <footer className="p2-customer-review-footer">
          <div className="p2-customer-checkout-total">
            <span>ยอดรวม</span>
            <strong>฿{money(total)}</strong>
          </div>
          <button type="submit" className="p2-primary p2-wide" disabled={disabled}>
            {command.busy ? 'กำลังส่ง…' : `ส่งรายการเข้าครัว ${count} รายการ`}
          </button>
          <button
            type="button"
            className="p2-secondary p2-wide"
            disabled={command.busy}
            onClick={onClose}
          >
            กลับไปเลือกอาหาร
          </button>
        </footer>
      </form>
    </dialog>
  );
}
