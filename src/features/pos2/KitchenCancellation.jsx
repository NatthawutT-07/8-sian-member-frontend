import { useEffect, useRef, useState } from 'react';
import { api } from './api.js';
import { operationKey } from './android.js';

export default function KitchenCancellation({ ticket, onClose, onConfirm }) {
  const dialog = useRef(null);
  const pending = useRef(null);
  const [scope, setScope] = useState('TICKET');
  const [indexes, setIndexes] = useState([]);
  const [reason, setReason] = useState('');
  const [reasons, setReasons] = useState([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  useEffect(() => {
    dialog.current.showModal();
    let active = true;
    api('/kitchen/reasons')
      .then((data) => {
        if (active) setReasons(data.reasons);
      })
      .catch((e) => {
        if (active) setError(e.message);
      });
    return () => {
      active = false;
    };
  }, []);
  async function submit(event) {
    event.preventDefault();
    if (busy) return;
    const body = {
      version: ticket.bill.version,
      scope,
      reason: reason.trim(),
      indexes: scope === 'ITEMS' ? indexes : [],
    };
    const signature = JSON.stringify(body);
    if (!pending.current || pending.current.signature !== signature)
      pending.current = { signature, key: operationKey() };
    setBusy(true);
    setError('');
    try {
      await onConfirm(ticket, { ...body, key: pending.current.key });
      onClose();
    } catch (e) {
      setError(e.message);
      setBusy(false);
    }
  }
  return (
    <dialog
      ref={dialog}
      className="p2-cancel-dialog"
      aria-labelledby="p2-cancel-title"
      onCancel={(event) => {
        event.preventDefault();
        if (!busy) onClose();
      }}
    >
      <form onSubmit={submit}>
        <fieldset disabled={busy}>
          <h2 id="p2-cancel-title">
            ยกเลิก · โต๊ะ {ticket.bill.tableLabel} · คิว #{ticket.queueNumber}
          </h2>
          <label>
            รายการที่ต้องการยกเลิก
            <select value={scope} onChange={(e) => setScope(e.target.value)}>
              <option value="TICKET">บิลย่อยนี้ทั้งหมด</option>
              <option value="ITEMS">เลือกเฉพาะรายการอาหาร</option>
              <option value="BILL">บิลโต๊ะทั้งหมด (รวมแพ็กเกจและทุกคิว)</option>
            </select>
          </label>
          {scope === 'ITEMS' ? (
            ticket.items.map((item, index) => (
              <label className="p2-check" key={index}>
                <input
                  type="checkbox"
                  checked={indexes.includes(index)}
                  onChange={(e) =>
                    setIndexes(
                      e.target.checked ? [...indexes, index] : indexes.filter((i) => i !== index),
                    )
                  }
                />
                {item.name} × {item.quantity}
              </label>
            ))
          ) : (
            <p className="p2-help">
              {scope === 'BILL'
                ? 'จะปิดบิลโต๊ะ ยกเลิกแพ็กเกจและอาหารทุกคิว พร้อมคืนโต๊ะให้เปิดบิลใหม่'
                : 'ยกเลิกอาหารทั้งหมดในคิวนี้ และหักยอดที่คิดเงินแล้วออกจากบิลโต๊ะ'}
            </p>
          )}
          <p>เลือกเหตุผลลัด หรือพิมพ์เพิ่มเติม</p>
          <div className="p2-cancel-shortcuts">
            {reasons.map((item) => (
              <button
                type="button"
                className="p2-secondary"
                key={item.id}
                aria-pressed={reason === item.name}
                onClick={() => setReason(item.name)}
              >
                {item.name}
              </button>
            ))}
          </div>
          <label>
            เหตุผลที่ยกเลิก (ส่งให้หลังบ้าน)
            <textarea
              required
              maxLength={500}
              rows={3}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
            />
          </label>
          {error && (
            <p className="p2-alert" role="alert">
              {error}
            </p>
          )}
          <div className="p2-cancel-buttons">
            <button type="button" className="p2-secondary" onClick={onClose}>
              กลับ
            </button>
            <button
              className="p2-primary"
              disabled={!reason.trim() || (scope === 'ITEMS' && !indexes.length)}
            >
              {busy
                ? 'กำลังยกเลิก…'
                : scope === 'BILL'
                  ? 'ยืนยันยกเลิกทั้งโต๊ะ'
                  : 'ยืนยันยกเลิกรายการ'}
            </button>
          </div>
        </fieldset>
      </form>
    </dialog>
  );
}
