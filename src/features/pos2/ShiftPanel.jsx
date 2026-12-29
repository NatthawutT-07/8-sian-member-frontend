import { useEffect, useState } from 'react';
import { api, money, bahtToSatang } from './api.js';
import { CommandNotice, useCommand } from './useCommand.jsx';

export default function ShiftPanel() {
  const [data, setData] = useState(null);
  const [amount, setAmount] = useState('');
  const [note, setNote] = useState('');
  const [error, setError] = useState('');
  const [closed, setClosed] = useState(null);
  async function load() {
    try { setData(await api('/shift')); setError(''); } catch (e) { setError(e.message); }
  }
  useEffect(() => { load(); }, []);
  const command = useCommand('shift', async (result) => {
    setClosed(result.shift.closedAt ? result.shift : null);
    setAmount(''); setNote(''); await load();
  });
  const shift = data?.shift;
  function submit(e) {
    e.preventDefault();
    try {
      const satang = bahtToSatang(amount);
      command.submit(`/shift/${shift ? 'close' : 'open'}`, shift
        ? { shiftId: shift.id, countedCashSatang: satang, note }
        : { openingCashSatang: satang });
    } catch (e) { command.setError(e.message); }
  }
  return <section className="p2-panel p2-shift">
    <h2>{shift ? 'กะเปิดอยู่' : 'เปิดกะขาย'}</h2>
    {error && <p className="p2-alert" role="alert">{error}</p>}
    <CommandNotice command={command} />
    <button type="button" className="p2-secondary" disabled={command.busy} onClick={load}>รีเฟรชกะ</button>
    {closed && <p role="status">ปิดกะแล้ว · เงินสดควรมี {money(closed.expectedCashSatang)} · นับจริง {money(closed.countedCashSatang)} · ขาด/เกิน {money(closed.cashDifferenceSatang)} บาท</p>}
    {data && <form onSubmit={submit}>
      {shift && <p>เปิด {new Date(shift.openedAt).toLocaleString('th-TH')} · เงินตั้งต้น {money(shift.openingCashSatang)} · ยอดขาย {money(data.summary.totalSatang)} · เงินสดควรมี {money(shift.openingCashSatang + data.summary.cashSatang)} บาท</p>}
      <fieldset disabled={command.busy || !!command.pending}>
        <label>{shift ? 'เงินสดนับจริง (บาท)' : 'เงินสดตั้งต้น (บาท)'}<input required inputMode="decimal" value={amount} onChange={e => setAmount(e.target.value)} /></label>
        {shift && <label>หมายเหตุปิดกะ<input maxLength={500} value={note} onChange={e => setNote(e.target.value)} /></label>}
        {shift && <p className="p2-muted">ตรวจเงินสดและปิดบิลทั้งหมดก่อนปิดกะ</p>}
        <button className="p2-primary">{command.busy ? 'กำลังบันทึก…' : shift ? 'ยืนยันปิดกะ' : 'เปิดกะ'}</button>
      </fieldset>
    </form>}
  </section>;
}
