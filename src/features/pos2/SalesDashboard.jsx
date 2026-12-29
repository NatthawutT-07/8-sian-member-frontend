import { useEffect, useRef, useState } from 'react';
import { catalogApi } from './admin-api.js';
import { money } from './api.js';

const today = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Bangkok', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
const date = value => value ? new Date(value).toLocaleString('th-TH') : '—';
export default function SalesDashboard() {
  const [from, setFrom] = useState(today);
  const [to, setTo] = useState(today);
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const request = useRef(0);
  const applied = useRef({ from: today(), to: today() });
  async function load(page = 1, filters = applied.current) {
    const id = ++request.current;
    setBusy(true); setError('');
    try {
      const result = await catalogApi(`/reports?${new URLSearchParams({ ...filters, page })}`);
      if (id === request.current) { setData(result); applied.current = filters; }
    } catch (e) { if (id === request.current) setError(e.message); }
    finally { if (id === request.current) setBusy(false); }
  }
  useEffect(() => { load(); return () => { request.current++; }; }, []);
  return <section className="p2-panel">
    <h1>แดชบอร์ดยอดขาย POS V2</h1>
    <form className="p2-report-filters" onSubmit={e => { e.preventDefault(); load(1, { from, to }); }}>
      <label>ตั้งแต่วันที่<input type="date" required value={from} onChange={e => setFrom(e.target.value)} /></label>
      <label>ถึงวันที่<input type="date" required min={from} value={to} onChange={e => setTo(e.target.value)} /></label>
      <button className="p2-primary" disabled={busy}>แสดงรายงาน</button>
    </form>
    {error && <p role="alert" className="p2-alert">{error}</p>}
    {busy && <p role="status">กำลังโหลดรายงาน…</p>}
    {data && <>
      <p className="p2-muted">ข้อมูลช่วง {applied.current.from} ถึง {applied.current.to} ตามเวลาไทย · นับยอดตามวันรับชำระ รวมยอดรับเพิ่ม/คืนเงินตามวันที่แก้ไขบิล</p>
      <div className="p2-report-cards">{[
        ['ยอดรับสุทธิ', `${money(data.summary.totalSatang)} บาท`],
        ['เงินสดสุทธิ', `${money(data.summary.cashSatang)} บาท`],
        ['เงินโอนสุทธิ', `${money(data.summary.transferSatang)} บาท`],
        ['บิลชำระแล้ว', `${data.summary.count} บิล`],
        ['บิลเปิดอยู่ขณะนี้', `${data.openCount} บิล`],
        ['ยอดปรับปรุง/คืนเงิน', `${money(data.summary.adjustmentSatang)} บาท`],
      ].map(([label, value]) => <article key={label}><span>{label}</span><strong>{value}</strong></article>)}</div>
      <h2>รายการรับชำระ</h2>
      <div className="p2-report-table"><table><thead><tr><th>เลขบิล / โต๊ะ</th><th>รับชำระเมื่อ</th><th>วิธีชำระ</th><th>ยอดรับเดิม (บาท)</th><th>ยอดบิลปัจจุบัน (บาท)</th></tr></thead><tbody>
        {data.bills.map(bill => <tr key={bill.id}><td>{bill.receiptNumber}<br />โต๊ะ {bill.tableLabel}</td><td>{date(bill.paidAt)}</td><td>{{ CASH: 'เงินสด', TRANSFER: 'เงินโอน', MIXED: 'เงินสด + โอน' }[bill.paymentMethod]}</td><td>{money(bill.paidTotalSatang ?? bill.totalSatang)}</td><td>{money(bill.totalSatang)}</td></tr>)}
        {!data.bills.length && <tr><td colSpan={5}>ไม่มีบิลรับชำระในช่วงนี้</td></tr>}
      </tbody></table></div>
      <div className="p2-report-filters"><button disabled={busy || data.page <= 1} onClick={() => load(data.page - 1)}>ก่อนหน้า</button><span>หน้า {data.page} / {Math.max(1, data.pages)} · {data.total} บิล</span><button disabled={busy || data.page >= data.pages} onClick={() => load(data.page + 1)}>ถัดไป</button></div>
      <h2>กะที่เปิดในช่วงวันที่เลือก (ล่าสุด 100 กะ)</h2>
      <div className="p2-report-table"><table><thead><tr><th>เปิด / ปิด</th><th>สถานะ</th><th>ยอดรับสุทธิ</th><th>เงินตั้งต้น</th><th>ควรมี</th><th>นับจริง</th><th>ขาด/เกิน</th><th>หมายเหตุ</th></tr></thead><tbody>
        {data.shifts.map(shift => <tr key={shift.id}><td>{date(shift.openedAt)}<br />{date(shift.closedAt)}</td><td>{shift.closedAt ? 'ปิดแล้ว' : 'เปิดอยู่'}</td><td>{shift.summary ? money(shift.summary.totalSatang) : 'รอปิดกะ'}</td>{['openingCashSatang', 'expectedCashSatang', 'countedCashSatang', 'cashDifferenceSatang'].map(key => <td key={key}>{shift[key] == null ? '—' : money(shift[key])}</td>)}<td>{shift.note || '—'}</td></tr>)}
        {!data.shifts.length && <tr><td colSpan={8}>ไม่มีกะในช่วงนี้</td></tr>}
      </tbody></table></div>
    </>}
  </section>;
}
