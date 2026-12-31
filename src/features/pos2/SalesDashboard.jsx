import { useEffect, useRef, useState } from 'react';
import { Banknote, CalendarDays, ChevronDown, Landmark, RefreshCw } from 'lucide-react';
import { catalogApi } from './admin-api.js';
import { money } from './api.js';

const timeZone = 'Asia/Bangkok';
const dayFormat = new Intl.DateTimeFormat('th-TH', { timeZone, dateStyle: 'medium' });
const timeFormat = new Intl.DateTimeFormat('th-TH', { timeZone, timeStyle: 'short' });
const dateTime = value => `${dayFormat.format(new Date(value))} · ${timeFormat.format(new Date(value))}`;
const baht = value => value == null ? '—' : `฿${money(value)}`;
const periods = ['วันนี้', 'เมื่อวาน', '7 วันล่าสุด', 'เดือนนี้'];
const methods = { CASH: 'เงินสด', TRANSFER: 'เงินโอน', MIXED: 'เงินสด + โอน' };

function periodRange(period) {
  const today = new Intl.DateTimeFormat('sv-SE', { timeZone }).format(new Date());
  const start = new Date(today + 'T00:00:00Z');
  if (period === 'เมื่อวาน') start.setUTCDate(start.getUTCDate() - 1);
  if (period === '7 วันล่าสุด') start.setUTCDate(start.getUTCDate() - 6);
  if (period === 'เดือนนี้') start.setUTCDate(1);
  const from = start.toISOString().slice(0, 10);
  return { from, to: period === 'เมื่อวาน' ? from : today };
}

function rangeLabel({ from, to }) {
  const first = dayFormat.format(new Date(from));
  return from === to ? first : `${first} – ${dayFormat.format(new Date(to))}`;
}

function SalesSummary({ summary, openCount }) {
  return (
    <>
      <div className="p2-sales-totals">
        <div className="p2-sales-net">
          <span>ยอดรับสุทธิ</span>
          <strong>{baht(summary.totalSatang)}</strong>
        </div>
        <div>
          <span><Banknote size={19} aria-hidden="true" />เงินสดสุทธิ</span>
          <strong>{baht(summary.cashSatang)}</strong>
        </div>
        <div>
          <span><Landmark size={18} aria-hidden="true" />เงินโอนสุทธิ</span>
          <strong>{baht(summary.transferSatang)}</strong>
        </div>
      </div>
      <dl className="p2-sales-counts">
        <div><dt>บิลชำระแล้ว</dt><dd>{summary.count} บิล</dd></div>
        <div><dt>บิลเปิดอยู่ตอนนี้</dt><dd>{openCount} บิล</dd></div>
        <div><dt>รับเพิ่ม / คืนเงินสุทธิ</dt><dd>{baht(summary.adjustmentSatang)}</dd></div>
      </dl>
      <p className="p2-sales-caption">ยอดขายนับตามวันชำระ ส่วนยอดรับเพิ่มและคืนเงินนับตามวันแก้ไขบิล</p>
    </>
  );
}

function ShiftList({ shifts }) {
  if (!shifts.length) return <p className="p2-sales-empty">ไม่มีกะที่เปิดในช่วงนี้</p>;
  return (
    <>
      <p className="p2-sales-caption">เรียงตามเวลาเปิดกะ ล่าสุดไม่เกิน 100 กะ</p>
      {shifts.map(shift => {
        const difference = shift.cashDifferenceSatang;
        const lines = [
          ['เงินสดสุทธิ', shift.summary?.cashSatang],
          ['เงินโอนสุทธิ', shift.summary?.transferSatang],
          ['เงินตั้งต้น', shift.openingCashSatang],
          ['เงินสดที่ควรมี', shift.expectedCashSatang],
          ['นับจริง', shift.countedCashSatang],
        ];
        return (
          <details className="p2-sales-shift" key={shift.id}>
            <summary>
              <span className={shift.closedAt ? 'p2-sales-closed' : 'p2-sales-open'}>
                {shift.closedAt ? 'ปิดแล้ว' : 'เปิดอยู่'}
              </span>
              <span>
                <strong>เปิด {dateTime(shift.openedAt)}</strong>
                {shift.closedAt && <small>ปิด {dateTime(shift.closedAt)}</small>}
              </span>
              <span className="p2-sales-shift-total">
                <strong>{shift.summary ? baht(shift.summary.totalSatang) : 'รอปิดกะ'}</strong>
                {shift.summary && <small>{shift.summary.count} บิลชำระแล้ว</small>}
              </span>
              <span className="p2-sales-balance" data-short={difference < 0}>
                {difference == null ? 'ยังไม่ได้นับเงิน' : difference === 0 ? 'เงินสดตรงยอด'
                  : `เงินสด${difference < 0 ? 'ขาด' : 'เกิน'} ${baht(Math.abs(difference))}`}
              </span>
              <ChevronDown size={18} aria-hidden="true" />
            </summary>
            <dl>
              {lines.map(([key, value]) => <div key={key}><dt>{key}</dt><dd>{baht(value)}</dd></div>)}
              <div><dt>เงินสดขาด / เกิน</dt><dd>{baht(difference)}</dd></div>
            </dl>
            {shift.note && <p className="p2-sales-note">หมายเหตุ · {shift.note}</p>}
          </details>
        );
      })}
    </>
  );
}

function Payments({ data, busy, onPage }) {
  if (!data.total) return <p className="p2-sales-empty">ไม่มีบิลรับชำระในช่วงนี้</p>;
  return (
    <>
      <table className="p2-sales-payments" aria-label="รายการรับชำระ">
        <thead>
          <tr><th>เลขบิล / โต๊ะ</th><th>เวลาชำระ</th><th>วิธีชำระ</th><th>ยอดรับเดิม</th><th>ยอดบิลปัจจุบัน</th></tr>
        </thead>
        <tbody>
          {data.bills.map(bill => (
            <tr key={bill.id}>
              <td><strong>โต๊ะ {bill.tableLabel}</strong><small>{bill.receiptNumber}</small></td>
              <td>{dateTime(bill.paidAt)}</td>
              <td>{methods[bill.paymentMethod] || '—'}</td>
              <td data-label="ยอดรับเดิม">{baht(bill.paidTotalSatang ?? bill.totalSatang)}</td>
              <td data-label="ยอดบิลปัจจุบัน"><strong>{baht(bill.totalSatang)}</strong></td>
            </tr>
          ))}
        </tbody>
      </table>
      {data.pages > 1 && (
        <div className="p2-sales-pages">
          <button className="p2-secondary" disabled={busy || data.page <= 1} onClick={() => onPage(data.page - 1)}>ก่อนหน้า</button>
          <span>หน้า {data.page} / {data.pages}</span>
          <button className="p2-secondary" disabled={busy || data.page >= data.pages} onClick={() => onPage(data.page + 1)}>ถัดไป</button>
        </div>
      )}
    </>
  );
}

export default function SalesDashboard() {
  const [range, setRange] = useState(() => periodRange('วันนี้'));
  const [period, setPeriod] = useState('วันนี้');
  const [custom, setCustom] = useState(false);
  const [view, setView] = useState('shifts');
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const request = useRef(0);

  async function load(filters, selected, page = 1) {
    const id = ++request.current;
    setBusy(true);
    setError('');
    try {
      const result = await catalogApi(`/reports?${new URLSearchParams({ ...filters, page })}`);
      if (id !== request.current) return;
      setData(result);
      setRange(filters);
      setPeriod(selected);
      setCustom(false);
    } catch (e) {
      if (id === request.current) setError(e.message);
    } finally {
      if (id === request.current) setBusy(false);
    }
  }

  useEffect(() => {
    load(periodRange('วันนี้'), 'วันนี้');
    return () => { request.current++; };
  }, []);

  return (
    <section className="p2-sales" aria-busy={busy}>
      <div className="p2-sales-heading">
        <div>
          <h1>ภาพรวมยอดขาย</h1>
          <p>{rangeLabel(range)} · เวลาไทย</p>
        </div>
        <button type="button" className="p2-secondary" disabled={busy} aria-label="รีเฟรชรายงาน"
          onClick={() => load(period ? periodRange(period) : range, period)}>
          <RefreshCw size={17} />
        </button>
      </div>
      <div className="p2-sales-period" role="group" aria-label="ช่วงวันที่">
        {periods.map(label => (
          <button key={label} aria-pressed={period === label} disabled={busy}
            onClick={() => load(periodRange(label), label)}>{label}</button>
        ))}
        <button aria-label="เลือกวันที่" aria-expanded={custom} aria-pressed={!period} disabled={busy}
          onClick={() => { setCustom(!custom); setError(''); }}>
          <CalendarDays size={18} aria-hidden="true" /><span>เลือกวันที่</span>
        </button>
      </div>
      {custom && (
        <form className="p2-sales-range" onSubmit={e => {
          e.preventDefault();
          const fields = new FormData(e.currentTarget);
          const from = fields.get('from');
          const to = fields.get('to');
          if (from > to) return setError('วันที่สิ้นสุดต้องอยู่ตั้งแต่วันเริ่มต้นเป็นต้นไป');
          if (Date.parse(to) - Date.parse(from) >= 366 * 86400000)
            return setError('เลือกช่วงวันที่ได้สูงสุด 366 วัน');
          load({ from, to }, null);
        }}>
          <label>ตั้งแต่วันที่<input type="date" name="from" required defaultValue={range.from} /></label>
          <label>ถึงวันที่<input type="date" name="to" required defaultValue={range.to} /></label>
          <button className="p2-primary" disabled={busy}>แสดงรายงาน</button>
        </form>
      )}
      {error && <p role="alert" className="p2-alert">{error}</p>}
      {busy && <p role="status" className="p2-sr-only">กำลังโหลดรายงาน…</p>}
      {data && (
        <>
          <SalesSummary summary={data.summary} openCount={data.openCount} />
          <div className="p2-sales-detail">
            <div className="p2-sales-tabs" role="group" aria-label="รายละเอียดรายงาน">
              <button aria-pressed={view === 'shifts'} onClick={() => setView('shifts')}>สรุปกะ</button>
              <button aria-pressed={view === 'payments'} onClick={() => setView('payments')}>รายการรับชำระ</button>
            </div>
            {view === 'shifts' ? <ShiftList shifts={data.shifts} /> : (
              <Payments data={data} busy={busy} onPage={page => load(range, period, page)} />
            )}
          </div>
        </>
      )}
    </section>
  );
}
