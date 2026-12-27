import { useEffect, useState } from 'react';
import { catalogApi as api } from './admin-api.js';
import { money } from './api.js';

const scopeName = { BILL: 'บิลโต๊ะทั้งหมด', TICKET: 'บิลย่อย', ITEMS: 'รายการอาหาร' };
export default function KitchenCancellationsAdmin() {
  const [reasons, setReasons] = useState([]);
  const [logs, setLogs] = useState([]);
  const [name, setName] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  async function load() {
    const [shortcuts, history] = await Promise.all([
      api('/cancellation-reasons'),
      api('/cancellations'),
    ]);
    setReasons(shortcuts.reasons);
    setLogs(history.cancellations);
  }
  useEffect(() => {
    load().catch((e) => setError(e.message));
  }, []);
  async function save(path, method, body) {
    if (busy) return;
    setBusy(true);
    setError('');
    try {
      await api(path, method, body);
      setName('');
      await load();
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="p2-cancellation-admin">
      {error && (
        <p role="alert" className="p2-alert">
          {error}
        </p>
      )}
      <section className="p2-panel">
        <h2>เหตุผลลัดสำหรับครัว</h2>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            save('/cancellation-reasons', 'POST', { name: name.trim(), active: true });
          }}
        >
          <fieldset disabled={busy}>
            <label>
              เพิ่มเหตุผล เช่น ของหมด / ลูกค้าเปลี่ยนใจ
              <input
                required
                maxLength={100}
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
            </label>
            <button className="p2-primary" disabled={!name.trim()}>
              เพิ่มเหตุผลลัด
            </button>
          </fieldset>
        </form>
        <div className="p2-cancel-shortcuts">
          {reasons.map((reason) => (
            <button
              key={reason.id}
              type="button"
              className="p2-secondary"
              disabled={busy}
              aria-pressed={reason.active}
              onClick={() =>
                save(`/cancellation-reasons/${reason.id}`, 'PUT', {
                  name: reason.name,
                  active: !reason.active,
                })
              }
            >
              {reason.name} · {reason.active ? 'เปิดใช้งาน' : 'ปิดใช้งาน'}
            </button>
          ))}
        </div>
      </section>
      <section className="p2-panel">
        <div className="p2-panel-head">
          <h2>ประวัติยกเลิกจากครัว</h2>
          <button
            type="button"
            className="p2-secondary"
            disabled={busy}
            onClick={() => load().catch((e) => setError(e.message))}
          >
            โหลดใหม่
          </button>
        </div>
        <p className="p2-help">แสดง 200 รายการล่าสุด พร้อมเหตุผลและยอดก่อน–หลังยกเลิก</p>
        {!logs.length && <p>ยังไม่มีประวัติยกเลิก</p>}
        {logs.map((log) => (
          <article key={log.id} className="p2-cancellation-log">
            <h3>
              โต๊ะ {log.tableLabel} · {scopeName[log.scope]}
            </h3>
            <p>
              <strong>เหตุผล: {log.reason}</strong>
            </p>
            <p className="p2-help">
              {new Date(log.createdAt).toLocaleString('th-TH')} · ผู้ยกเลิก {log.actorName}
            </p>
            <p>
              ยอดบิล ฿{money(log.before.totalSatang)} → ฿{money(log.after.totalSatang)}
            </p>
            <details>
              <summary>รายการที่ยกเลิกและเลขบิล</summary>
              <p>{log.before.receiptNumber}</p>
              <ul>
                {(Array.isArray(log.items) ? log.items : log.items.billed).map((item, index) => (
                  <li key={index}>
                    {item.name} × {item.quantity}
                  </li>
                ))}
              </ul>
              {!Array.isArray(log.items) &&
                log.items.tickets?.map((ticket) => (
                  <div key={ticket.id}>
                    <strong>คิว #{ticket.queueNumber}</strong>
                    <ul>
                      {ticket.items.map((item, index) => (
                        <li key={index}>
                          {item.name} × {item.quantity}
                        </li>
                      ))}
                    </ul>
                  </div>
                ))}
            </details>
          </article>
        ))}
      </section>
    </div>
  );
}
