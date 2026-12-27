import { useEffect, useState } from 'react';
import { ShoppingBag, RefreshCw } from 'lucide-react';
import { api, money, statusName, watchOrder } from './api.js';
import { Basket, basketLines, GroupedMenuPicker, Lines } from './components.jsx';
import { receiptLines } from './bill-summary.js';
import { CommandNotice, useCommand } from './useCommand.jsx';

export default function Customer({ token }) {
  const [data, setData] = useState(null);
  const [basket, setBasket] = useState({});
  const [note, setNote] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [closed, setClosed] = useState(false);
  async function load() {
    const next = await api(`/order/${token}`);
    setData(next);
    setError('');
  }
  useEffect(() => {
    if (closed) return;
    let active = true;
    async function poll() {
      try {
        const next = await api(`/order/${token}`);
        if (active) {
          setData(next);
          setError('');
        }
      } catch (e) {
        if (active) {
          setError(e.message);
          if (e.status === 410 || e.status === 404) setClosed(true);
        }
      }
    }
    poll();
    const stop = watchOrder(token, poll);
    return () => {
      active = false;
      stop();
    };
  }, [token, closed]);
  const command = useCommand(`customer:${token}`, async () => {
    setBasket({});
    setNote('');
    setNotice('ส่งรายการเข้าครัวแล้ว');
    await load();
  });
  const selected = basketLines(basket);
  const disabled = command.busy || !!command.pending || closed;
  const addedTotal =
    data?.catalog.reduce((total, item) => total + item.priceSatang * (basket[item.id] || 0), 0) ||
    0;
  function submit(e) {
    e.preventDefault();
    setNotice('');
    command.submit(`/order/${token}/items`, { version: data.bill.version, items: selected, note });
  }
  return (
    <main className="p2-customer">
      <header className="p2-customer-header">
        <div className="p2-brand-mark">8</div>
        <div>
          <p className="p2-eyebrow">8 SIAN · สั่งอาหารเพิ่มเติม</p>
          <h1>{data ? `โต๊ะ ${data.bill.tableLabel}` : 'ยินดีต้อนรับ'}</h1>
        </div>
        <button
          className="p2-secondary"
          aria-label="โหลดข้อมูล"
          onClick={() => load().catch((e) => setError(e.message))}
        >
          <RefreshCw size={17} />
        </button>
      </header>
      {error && (
        <p className="p2-alert" role="alert">
          {error}
        </p>
      )}
      {notice && (
        <p className="p2-notice" role="status">
          {notice}
        </p>
      )}
      <CommandNotice command={command} />
      {!data && !error && <p role="status">กำลังโหลดเมนู…</p>}
      {data && !closed && (
        <>
          <section className="p2-panel">
            <h2>แพ็กเกจของโต๊ะ</h2>
            <Lines items={data.bill.items} kind="MAIN" />
            <p className="p2-muted">ต้องการเพิ่มจำนวนคนหรือเปลี่ยนแพ็กเกจ กรุณาติดต่อเคาน์เตอร์</p>
          </section>
          <h2 className="p2-customer-section-title">เมนูรอง / สั่งเพิ่ม</h2>
          <p className="p2-muted">รายการที่เลือกจะส่งตรงเข้าครัว ชำระเงินที่เคาน์เตอร์</p>
          <GroupedMenuPicker
            showImages
            items={data.catalog}
            mainItemIds={data.bill.items
              .filter((item) => item.kind === 'MAIN')
              .map((item) => item.itemId)}
            basket={basket}
            setBasket={setBasket}
            disabled={disabled}
          />
          {!data.catalog.length && (
            <p className="p2-panel p2-empty">ยังไม่มีเมนูรองเปิดให้สั่ง กรุณาติดต่อพนักงาน</p>
          )}
          <form className="p2-panel p2-customer-basket" onSubmit={submit}>
            <fieldset disabled={disabled}>
              <h2>
                <ShoppingBag size={19} />
                รายการที่เลือก
              </h2>
              <Basket basket={basket} catalog={data.catalog} />
              {!!selected.length && (
                <button type="button" className="p2-ghost p2-wide" onClick={() => setBasket({})}>
                  ล้างรายการที่เลือก
                </button>
              )}
              <label>
                หมายเหตุถึงครัว
                <input
                  maxLength={200}
                  placeholder="เช่น ไม่เผ็ด"
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                />
              </label>
              <div className="p2-totals">
                <div className="grand">
                  <span>เพิ่มรอบนี้</span>
                  <strong>฿{money(addedTotal)}</strong>
                </div>
              </div>
              <button className="p2-primary p2-wide" disabled={!selected.length}>
                {command.busy
                  ? 'กำลังส่ง…'
                  : `ยืนยันสั่งเพิ่ม ${selected.reduce((s, i) => s + i.quantity, 0)} รายการ`}
              </button>
            </fieldset>
          </form>
          <section className="p2-panel">
            <h2>สถานะอาหารที่สั่ง</h2>
            {data.tickets.length ? (
              data.tickets.map((ticket) => (
                <div key={ticket.id} className="p2-history-item">
                  <div className="p2-panel-head">
                    <time>
                      {new Date(ticket.createdAt).toLocaleTimeString('th-TH', {
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </time>
                    <span className={`p2-status ${ticket.status.toLowerCase()}`}>
                      {ticket.status === 'NEW' ? 'รออาหาร' : statusName[ticket.status]}
                    </span>
                  </div>
                  <Lines items={ticket.items} />
                  {ticket.note && <p>หมายเหตุ: {ticket.note}</p>}
                </div>
              ))
            ) : (
              <p className="p2-empty">ยังไม่มีรายการสั่งเพิ่ม</p>
            )}
            <h2>รายการชำระเงิน</h2>
            <Lines items={receiptLines(data.bill.items)} />
            <div className="p2-totals">
              <div>
                <span>ค่าแพ็กเกจหลัก</span>
                <strong>฿{money(data.bill.packageSatang)}</strong>
              </div>
              <div>
                <span>ค่าเมนูรองทั้งหมด</span>
                <strong>฿{money(data.bill.addonSatang)}</strong>
              </div>
              <div className="grand">
                <span>รวมทั้งโต๊ะ</span>
                <strong>฿{money(data.bill.totalSatang)}</strong>
              </div>
            </div>
            <p className="p2-help">อาหารที่รอครัวจะรวมในยอดชำระเมื่อครัวจัดเตรียมเสร็จแล้ว</p>
          </section>
        </>
      )}
    </main>
  );
}
