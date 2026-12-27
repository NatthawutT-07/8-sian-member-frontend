import { useEffect, useRef, useState } from 'react';
import { catalogApi as api } from './admin-api.js';
import { money } from './api.js';
import { operationKey } from './android.js';

export default function BillCorrections() {
  const [requests, setRequests] = useState([]);
  const [selected, setSelected] = useState(null);
  const [quantities, setQuantities] = useState([]);
  const [reason, setReason] = useState('');
  const [settlement, setSettlement] = useState('NONE');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);
  const operation = useRef(null);
  async function load() {
    const data = await api('/bill-changes');
    setRequests(data.changes);
    return data.changes;
  }
  useEffect(() => {
    let active = true;
    const refresh = () =>
      api('/bill-changes')
        .then((data) => {
          if (active) setRequests(data.changes);
        })
        .catch((e) => {
          if (active) setError(e.message);
        });
    refresh();
    const timer = setInterval(() => {
      if (!document.hidden) refresh();
    }, 15000);
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, []);
  function choose(request) {
    setSelected(request);
    setQuantities(request.bill.items.map((item) => item.quantity));
    setReason('');
    setSettlement('NONE');
    setError('');
    setNotice('');
    operation.current = null;
  }
  const total =
    selected?.bill.items.reduce(
      (sum, item, index) => sum + item.priceSatang * Number(quantities[index] || 0),
      0,
    ) || 0;
  const difference = selected ? total - selected.bill.totalSatang : 0;
  async function save(event) {
    event.preventDefault();
    setBusy(true);
    setError('');
    const body = {
      version: selected.bill.version,
      quantities: quantities.map(Number),
      reason: reason.trim(),
      settlement: selected.bill.status === 'PAID' && difference !== 0 ? settlement : 'NONE',
    };
    const signature = JSON.stringify(body);
    if (!operation.current || operation.current.signature !== signature)
      operation.current = { signature, key: operationKey() };
    try {
      await api(`/bill-changes/${selected.id}/resolve`, 'POST', {
        ...body,
        key: operation.current.key,
      });
      setSelected(null);
      operation.current = null;
      setNotice('แก้ไขบิลและบันทึกประวัติแล้ว');
      await load();
    } catch (e) {
      setError(e.message);
      if (e.status === 409) {
        try {
          const list = await load();
          const next = list.find((r) => r.id === selected.id);
          if (next) choose(next);
          else setSelected(null);
          setError(e.message);
        } catch (refreshError) {
          setError(refreshError.message);
        }
      }
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="p2-manage-layout">
      <section className="p2-panel">
        <h2>คำขอแก้ไขบิล ({requests.length})</h2>
        <button
          className="p2-secondary"
          disabled={busy}
          onClick={() => load().catch((e) => setError(e.message))}
        >
          โหลดคำขอล่าสุด
        </button>
        {requests.length === 0 && <p>ไม่มีคำขอรอแก้ไข</p>}
        {requests.map((request) => (
          <button
            className="p2-secondary p2-wide"
            key={request.id}
            disabled={busy}
            onClick={() => choose(request)}
          >
            โต๊ะ {request.bill.tableLabel} ·{' '}
            {request.bill.status === 'PAID' ? 'ชำระแล้ว' : 'ยังไม่ชำระ'} · {request.requestReason}
          </button>
        ))}
      </section>
      <section className="p2-panel">
        {error && (
          <p role="alert" className="p2-alert">
            {error}
          </p>
        )}
        {notice && (
          <p role="status" className="p2-notice">
            {notice}
          </p>
        )}
        {selected ? (
          <form className="p2-correction-form" onSubmit={save}>
            <h2>แก้ไขบิลโต๊ะ {selected.bill.tableLabel}</h2>
            <p>{selected.requestReason}</p>
            {selected.bill.items.map((item, index) => (
              <label
                key={index}
                style={{
                  display: 'flex',
                  flexDirection: 'row',
                  gap: 12,
                  alignItems: 'center',
                  marginBottom: 8,
                }}
              >
                <span style={{ flex: 1 }}>
                  {item.name} · ฿{money(item.priceSatang)}
                </span>
                <input
                  aria-label={`จำนวน ${item.name} รายการ ${index + 1}`}
                  type="number"
                  min="0"
                  max="999"
                  step="1"
                  required
                  disabled={busy || item.kind !== 'MAIN'}
                  value={quantities[index]}
                  onChange={(e) =>
                    setQuantities((current) =>
                      current.map((q, i) => (i === index ? e.target.value : q)),
                    )
                  }
                  style={{ width: 90 }}
                />
              </label>
            ))}
            <p>
              ยอดเดิม ฿{money(selected.bill.totalSatang)} → ยอดใหม่ ฿{money(total)}
            </p>
            {selected.bill.status === 'PAID' && difference !== 0 && (
              <label>
                {difference < 0 ? 'คืนเงิน' : 'รับเพิ่ม'} ฿{money(Math.abs(difference))}
                <select
                  required
                  value={settlement}
                  disabled={busy}
                  onChange={(e) => setSettlement(e.target.value)}
                >
                  <option value="NONE">เลือกวิธีที่ดำเนินการจริง</option>
                  <option value="CASH">เงินสด</option>
                  <option value="TRANSFER">เงินโอน</option>
                </select>
              </label>
            )}
            <label>
              เหตุผลการแก้ไข
              <textarea
                required
                minLength={3}
                maxLength={500}
                value={reason}
                disabled={busy}
                onChange={(e) => setReason(e.target.value)}
              />
            </label>
            <p>แอดมินยืนยันว่าจำนวนคนถูกต้อง และดำเนินการรับหรือคืนเงินตามที่ระบุแล้ว</p>
            <button
              className="p2-primary"
              disabled={
                busy ||
                (selected.bill.status === 'PAID' && difference !== 0 && settlement === 'NONE')
              }
            >
              ยืนยันแก้ไขบิล
            </button>
          </form>
        ) : (
          <p>เลือกคำขอเพื่อแก้ไขจำนวนคนของแพ็กเกจ</p>
        )}
      </section>
    </div>
  );
}
