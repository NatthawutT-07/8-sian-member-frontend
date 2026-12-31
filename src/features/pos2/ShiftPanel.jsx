import { useEffect, useRef, useState } from 'react';
import { api, money } from './api.js';
import { CommandNotice, useCommand } from './useCommand.jsx';

const denominations = [1000, 500, 100, 50, 20, 10, 5, 2, 1];

function CashCount({ counts, setCounts, closing }) {
  const [selected, setSelected] = useState(denominations[0]);

  function press(key) {
    setCounts(previous => {
      const current = previous[selected] || '';
      let next;
      if (key === 'clear') next = '';
      else if (key === 'backspace') next = current.slice(0, -1);
      else next = (current + key).replace(/^0+(?=\d)/, '');
      if (next.length > 7) return previous;
      return { ...previous, [selected]: next };
    });
  }

  function handleKey(event) {
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    const key = event.key;
    if (/^\d$/.test(key)) press(key);
    else if (key === 'Backspace') press('backspace');
    else if (key === 'Delete') press('clear');
    else return;
    event.preventDefault();
  }

  return (
    <fieldset className="p2-cash-count" onKeyDown={handleKey}>
      <legend>{closing ? 'นับเงินสดในลิ้นชัก รวมเงินตั้งต้น' : 'นับเงินสดตั้งต้น'}</legend>
      <div className="p2-cash-grid">
        {denominations.map(value => (
          <label key={value}>
            {value.toLocaleString('th-TH')} บาท
            <input
              name={`cashCount${value}`}
              inputMode="none"
              readOnly
              className={selected === value ? 'p2-amount-active' : ''}
              onFocus={() => setSelected(value)}
              onClick={() => setSelected(value)}
              placeholder="0"
              value={counts[value] || ''}
            />
          </label>
        ))}
      </div>
      <div className="p2-cash-pad">
        <strong aria-live="polite">กำลังนับชนิด {selected.toLocaleString('th-TH')} บาท</strong>
        <div className="p2-number-pad" role="group" aria-label="แป้นตัวเลขนับเงินสด">
          {['7', '8', '9', '4', '5', '6', '1', '2', '3', 'clear', '0', 'backspace'].map(key => (
            <button
              key={key}
              type="button"
              data-key={key}
              aria-label={key === 'backspace' ? 'ลบตัวเลขท้ายสุด' : key === 'clear' ? 'ล้างจำนวนช่องนี้' : key}
              onClick={() => press(key)}
            >
              {key === 'backspace' ? '⌫' : key === 'clear' ? 'ล้าง' : key}
            </button>
          ))}
        </div>
      </div>
    </fieldset>
  );
}

function Difference({ satang }) {
  if (satang === 0) return <strong>เงินสดตรงยอด</strong>;
  return <strong className="p2-discrepancy">เงินสด{satang < 0 ? 'ขาด' : 'เกิน'} {money(Math.abs(satang))} บาท</strong>;
}

function ShiftSummary({ shift, summary, expectedCashSatang }) {
  const rows = [
    ['เงินตั้งต้น', shift.openingCashSatang],
    ['เงินสดรับจากลูกค้า', summary.cashReceivedSatang],
    ['เงินทอน', -summary.cashChangeSatang],
    ['รับเพิ่ม / คืนเงินสด', summary.cashAdjustmentSatang],
    ['เงินสดสุทธิ', summary.cashSatang],
    ['เงินโอนสุทธิ', summary.transferSatang],
    ['ยอดขายสุทธิ', summary.totalSatang],
    ['เงินสดที่ควรมีในลิ้นชัก', expectedCashSatang],
  ];
  return (
    <>
      <p>เปิดกะ {new Date(shift.openedAt).toLocaleString('th-TH', { timeZone: 'Asia/Bangkok' })}</p>
      <div className="p2-shift-bills">
        <strong>ชำระแล้ว {summary.count} บิล</strong>
        {summary.cashBillCount != null && (
          <span>สด {summary.cashBillCount} · โอน {summary.transferBillCount} · จ่ายผสม {summary.mixedBillCount} บิล</span>
        )}
      </div>
      {summary.mixedBillCount > 0 && <small>บิลผสมอยู่ทั้งกลุ่มสดและโอน ยอดรวมบิลนับครั้งเดียว</small>}
      <dl>
        {rows.map(([label, value]) => value != null && (
          <div key={label}><dt>{label}</dt><dd>{money(value)} บาท</dd></div>
        ))}
      </dl>
    </>
  );
}

export default function ShiftPanel({ disabled }) {
  const dialog = useRef(null);
  const [data, setData] = useState(null);
  const [counts, setCounts] = useState({});
  const [note, setNote] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const command = useCommand('shift', async (result) => {
    setData(result);
    setCounts({});
    setNote('');
    setError('');
  });

  useEffect(() => {
    let current = true;
    api('/shift').then(state => {
      if (current && !dialog.current.open) setData(previous => previous ?? state);
    }).catch(() => {
      // Opening the dialog retries and displays any connection error.
    });
    return () => { current = false; };
  }, []);

  async function load() {
    setLoading(true);
    setError('');
    command.setError('');
    try {
      const next = await api('/shift');
      if (next.shift?.id !== data?.shift?.id) {
        setCounts({});
        setNote('');
      }
      setData(next);
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }

  const shift = data?.shift;
  const closed = !!shift?.closedAt;
  const opening = shift && !closed && !data.summary;
  const expected = closed
    ? shift.expectedCashSatang
    : data?.expectedCashSatang ?? (data?.summary && shift.openingCashSatang + data.summary.cashSatang);
  const valid = denominations.every(value => /^\d*$/.test(counts[value] || ''));
  const total = denominations.reduce((sum, value) => sum + value * Number(counts[value] || 0) * 100, 0);
  const blocked = loading || command.busy || !!command.pending;
  const trigger = shift && !closed ? 'ปิดกะ / นับเงินสด' : 'เปิดกะ';
  const title = closed ? 'สรุปปิดกะ' : opening ? 'เปิดกะแล้ว' : trigger;

  function submit(event) {
    event.preventDefault();
    if (blocked || !valid || total > 100000000 || data.openCount || closed || opening) return;
    if (shift) {
      command.submit('/shift/close', {
        shiftId: shift.id, version: shift.version, countedCashSatang: total, note,
      });
    } else {
      command.submit('/shift/open', { openingCashSatang: total });
    }
  }

  return (
    <>
      <button
        className="p2-secondary p2-shift-control"
        type="button"
        disabled={disabled || loading}
        onClick={() => {
          dialog.current.showModal();
          load();
        }}
      >
        {command.pending ? 'ตรวจสอบรายการกะ' : data ? trigger : 'เปิด / ปิดกะ'}
      </button>
      <dialog ref={dialog} className="p2-shift" aria-labelledby="p2-shift-title"
        onCancel={e => { if (command.busy || loading) e.preventDefault(); }}>
        <header>
          <h2 id="p2-shift-title">{loading ? 'ตรวจสอบกะ' : title}</h2>
          <button type="button" className="p2-secondary" disabled={command.busy || loading}
            onClick={() => dialog.current.close()}>ปิดหน้าต่าง</button>
        </header>
        <CommandNotice command={command} />
        {loading && <p role="status">กำลังตรวจสอบกะ…</p>}
        {error && <p role="alert" className="p2-alert">{error}</p>}
        {!loading && !closed && !opening && (
          <button type="button" className="p2-secondary" disabled={blocked} onClick={load}>รีเฟรชยอด</button>
        )}
        {!loading && !error && data && (
          <>
            {shift && data.summary && <ShiftSummary shift={shift} summary={data.summary} expectedCashSatang={expected} />}
            {closed ? (
              <p role="status">นับจริง {money(shift.countedCashSatang)} บาท · <Difference satang={shift.cashDifferenceSatang} /></p>
            ) : opening ? (
              <p role="status">เงินสดตั้งต้น {money(shift.openingCashSatang)} บาท</p>
            ) : data.openCount ? (
              <p className="p2-alert" role="alert">ยังมีบิลเปิดอยู่ {data.openCount} บิล กรุณาปิดบิลให้ครบก่อนปิดกะ</p>
            ) : (
              <form onSubmit={submit}>
                <fieldset disabled={blocked}>
                  <CashCount counts={counts} setCounts={setCounts} closing={!!shift} />
                  <div className="p2-cash-total" aria-live="polite">
                    {!valid ? 'กรอกจำนวนเป็นจำนวนเต็มตั้งแต่ 0' : total > 100000000 ? 'ยอดเงินสดเกิน 1,000,000 บาท' : (
                      <>
                        <strong>{shift ? 'นับจริง' : 'เงินตั้งต้น'} {money(total)} บาท</strong>
                        {shift && <Difference satang={total - expected} />}
                      </>
                    )}
                  </div>
                  {shift && <label>หมายเหตุปิดกะ<input maxLength={500} value={note} onChange={e => setNote(e.target.value)} /></label>}
                  <button type="submit" className="p2-primary p2-wide" disabled={!valid || total > 100000000}>
                    {command.busy ? 'กำลังบันทึก…' : shift ? 'ยืนยันปิดกะ' : 'ยืนยันเปิดกะ'}
                  </button>
                </fieldset>
              </form>
            )}
          </>
        )}
      </dialog>
    </>
  );
}
