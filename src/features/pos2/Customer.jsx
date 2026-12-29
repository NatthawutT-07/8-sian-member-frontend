import { useEffect, useRef, useState } from 'react';
import { RefreshCw, UtensilsCrossed, Clock3, ReceiptText } from 'lucide-react';
import { api, money, statusName, watchOrder } from './api.js';
import { basketLines, GroupedMenuPicker, Lines } from './components.jsx';
import { receiptLines } from './bill-summary.js';
import { CommandNotice, useCommand } from './useCommand.jsx';
import { createCustomerLoader } from './customer-loader.js';
import CustomerReview from './CustomerReview.jsx';

export default function Customer({ token }) {
  const [data, setData] = useState(null);
  const [basket, setBasket] = useState({});
  const [note, setNote] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [closed, setClosed] = useState(false);
  const [page, setPage] = useState('menu');
  const [reviewing, setReviewing] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const refreshUntil = useRef(0);
  const loader = useRef(null);
  const logo = new URL('./assets/receipt-logo.png', import.meta.url).href;
  function navigate(next) {
    setPage(next);
    setReviewing(false);
    window.scrollTo({ top: 0, behavior: 'instant' });
  }
  async function load() {
    await loader.current?.request();
  }
  async function refresh() {
    if (closed || Date.now() < refreshUntil.current) return;
    refreshUntil.current = Date.now() + 5000;
    setRefreshing(true);
    try {
      await load();
    } catch {
      /* The shared loader displays the error. */
    }
  }
  useEffect(() => {
    if (!refreshing) return;
    let timer;
    const finish = () => {
      const remaining = refreshUntil.current - Date.now();
      if (remaining > 0) timer = setTimeout(finish, remaining);
      else setRefreshing(false);
    };
    timer = setTimeout(finish, Math.max(0, refreshUntil.current - Date.now()));
    return () => clearTimeout(timer);
  }, [refreshing]);
  useEffect(() => {
    if (closed) return;
    let active = true;
    const current = createCustomerLoader(async () => {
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
          if (e.status === 429) {
            refreshUntil.current = Date.now() + Math.max(5, e.retryAfter || 5) * 1000;
            setRefreshing(true);
          }
        }
        throw e;
      }
    });
    loader.current = current;
    const poll = () => {
      void current.request().catch(() => {});
    };
    poll();
    const stop = watchOrder(token, poll);
    return () => {
      active = false;
      stop();
      current.dispose();
      if (loader.current === current) loader.current = null;
    };
  }, [token, closed]);
  const command = useCommand(`customer:${token}`, async () => {
    setBasket({});
    setNote('');
    setNotice('ส่งรายการเข้าครัวแล้ว');
    navigate('orders');
    await load();
  });
  const selected = basketLines(basket);
  const selectedCount = selected.reduce((sum, item) => sum + item.quantity, 0);
  const exceedsLimit = selected.some((item) => item.quantity > 10);
  const disabled = command.busy || !!command.pending || closed;
  const addedTotal =
    data?.catalog.reduce((total, item) => total + item.priceSatang * (basket[item.id] || 0), 0) ||
    0;
  function submit(e) {
    e.preventDefault();
    if (!reviewing || !selectedCount || exceedsLimit || disabled) return;
    setNotice('');
    command.submit(`/order/${token}/items`, { version: data.bill.version, items: selected, note });
  }
  return (
    <main
      className={`p2-customer ${page === 'menu' && selectedCount > 0 ? 'p2-customer-with-checkout' : ''}`}
    >
      <header className="p2-customer-header">
        <img
          className="p2-customer-logo"
          src={logo}
          width="64"
          height="64"
          alt="8 เซียนราชาหมูกระทะ"
        />
        <div>
          <h1>{data ? `โต๊ะ ${data.bill.tableLabel}` : 'ยินดีต้อนรับ'}</h1>
        </div>
        <button
          className="p2-secondary"
          aria-label="โหลดข้อมูล"
          disabled={refreshing || closed}
          aria-busy={refreshing}
          onClick={refresh}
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
          <div className="p2-customer-view" id="p2-customer-menu" hidden={page !== 'menu'}>
            <div>
              <GroupedMenuPicker
                showImages
                maxQuantity={10}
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
            </div>
          </div>
          <div className="p2-customer-view" id="p2-customer-orders" hidden={page !== 'orders'}>
            <section className="p2-panel">
              <p className="p2-eyebrow">ติดตามรายการจากครัว</p>
              <h2>รอออเดอร์</h2>
              <p className="p2-muted">สถานะจะอัปเดตเมื่อครัวรับรายการและจัดเตรียมเสร็จ</p>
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
                <div className="p2-empty">
                  <Clock3 size={32} aria-hidden="true" />
                  <p>ยังไม่มีรายการสั่งเพิ่ม</p>
                  <button className="p2-secondary" onClick={() => navigate('menu')}>
                    เลือกอาหาร
                  </button>
                </div>
              )}
            </section>
          </div>
          <div className="p2-customer-view" id="p2-customer-payment" hidden={page !== 'payment'}>
            <section className="p2-panel">
              <p className="p2-eyebrow">สรุปค่าอาหารของโต๊ะ</p>
              <h2>ยอดการชำระเงิน</h2>
              <p className="p2-muted">ชำระเงินที่เคาน์เตอร์เมื่อรับประทานเสร็จ</p>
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
          </div>
          <div className="p2-customer-dock">
            {page === 'menu' && selectedCount > 0 && (
              <div className="p2-customer-checkout">
                <div className="p2-customer-checkout-total" aria-live="polite">
                  <span>ยอดรวม</span>
                  <strong>฿{money(addedTotal)}</strong>
                </div>
                <button
                  type="button"
                  className="p2-primary p2-wide"
                  disabled={disabled || exceedsLimit}
                  onClick={() => setReviewing(true)}
                >
                  {`ยืนยันสั่งอาหาร ${selectedCount} รายการ`}
                </button>
              </div>
            )}
            <nav className="p2-customer-nav" aria-label="เมนูลูกค้า">
              {[
                {
                  id: 'menu',
                  label: 'รายการอาหาร',
                  icon: UtensilsCrossed,
                  count: selected.reduce((sum, item) => sum + item.quantity, 0),
                },
                {
                  id: 'orders',
                  label: 'รอออเดอร์',
                  icon: Clock3,
                  count: data.tickets.filter((ticket) =>
                    ['NEW', 'PREPARING'].includes(ticket.status),
                  ).length,
                },
                { id: 'payment', label: 'ยอดชำระเงิน', icon: ReceiptText, count: 0 },
              ].map(({ id, label, icon: Icon, count }) => (
                <button
                  key={id}
                  type="button"
                  aria-current={page === id ? 'page' : undefined}
                  aria-controls={`p2-customer-${id}`}
                  onClick={() => navigate(id)}
                >
                  <span className="p2-customer-nav-icon">
                    <Icon size={22} aria-hidden="true" />
                    {count > 0 && (
                      <span className="p2-customer-nav-count" aria-label={`${count} รายการ`}>
                        {count}
                      </span>
                    )}
                  </span>
                  <span>{label}</span>
                </button>
              ))}
            </nav>
          </div>
          {reviewing && selectedCount > 0 && (
            <CustomerReview
              basket={basket}
              catalog={data.catalog}
              note={note}
              setNote={setNote}
              total={addedTotal}
              count={selectedCount}
              command={command}
              disabled={disabled || exceedsLimit}
              onSubmit={submit}
              onClose={() => setReviewing(false)}
              onClear={() => {
                setBasket({});
                setReviewing(false);
              }}
            />
          )}
        </>
      )}
    </main>
  );
}
