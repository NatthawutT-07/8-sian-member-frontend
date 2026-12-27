import { useRef, useState } from 'react';
import { api } from './api.js';
import { operationKey } from './android.js';
export default function RequestBillCorrection({ bill, disabled, onSent }) {
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const pending = useRef(null);
  async function send(event) {
    event.preventDefault();
    setBusy(true);
    setError('');
    const signature = JSON.stringify({ version: bill.version, reason: reason.trim() });
    if (!pending.current || pending.current.signature !== signature)
      pending.current = { signature, key: operationKey() };
    try {
      await api(`/bills/${bill.id}/change-requests`, 'POST', {
        key: pending.current.key,
        version: bill.version,
        reason: reason.trim(),
      });
      setOpen(false);
      setReason('');
      pending.current = null;
      await onSent();
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <div>
      <button
        type="button"
        className="p2-secondary p2-wide"
        disabled={disabled || busy}
        onClick={() => setOpen(!open)}
      >
        แจ้งแอดมินแก้ไขบิล
      </button>
      {open && (
        <form className="p2-correction-form" onSubmit={send}>
          <label>
            แจ้งเหตุผล เช่น เปิด 8 คน มาจริง 7 คน
            <textarea
              required
              minLength={3}
              maxLength={500}
              value={reason}
              disabled={busy}
              onChange={(e) => setReason(e.target.value)}
            />
          </label>
          <button className="p2-primary" disabled={disabled || busy}>
            ส่งคำขอให้แอดมิน
          </button>
        </form>
      )}
      {error && (
        <p className="p2-alert" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}
