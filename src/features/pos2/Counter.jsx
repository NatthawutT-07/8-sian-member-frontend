import ShiftPanel from './ShiftPanel.jsx';
import { useEffect, useRef, useState } from 'react';
import { Plus, RefreshCw, Printer, Send, ReceiptText } from 'lucide-react';
import { api, money, statusName } from './api.js';
import { Basket, basketLines, Lines, MenuPicker, GroupedMenuPicker } from './components.jsx';
import { addonGroups } from './catalog-groups.js';
import { CommandNotice, useCommand } from './useCommand.jsx';
import Receipt from './Receipt.jsx';
import { appLink, isAndroid, publicOrderUrl } from './android.js';
import { receiptLines } from './bill-summary.js';
import PaymentForm from './PaymentForm.jsx';
import { paymentPayload, paymentPreview } from './payment.js';
import { automaticPrintFor } from './automatic-print.js';
import RequestBillCorrection from './RequestBillCorrection.jsx';

export default function Counter() {
  const selection = useRef(0);
  const [detailLoading, setDetailLoading] = useState(false);
  const [catalog, setCatalog] = useState([]);
  const [bills, setBills] = useState([]);
  const [history, setHistory] = useState(false);
  const [bill, setBill] = useState(null);
  const [tickets, setTickets] = useState([]);
  const [billChanges, setBillChanges] = useState([]);
  const [basket, setBasket] = useState({});
  const [tableLabel, setTableLabel] = useState('');
  const [note, setNote] = useState('');
  const [kind, setKind] = useState('MAIN');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [loading, setLoading] = useState(true);
  const [printBill, setPrintBill] = useState(null);
  const [payment, setPayment] = useState(null);
  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => setNotice(''), 3500);
    return () => clearTimeout(timer);
  }, [notice]);
  async function refresh() {
    const [menu, list] = await Promise.all([
      api('/catalog'),
      api(`/bills?status=${history ? 'PAID' : 'OPEN'}`),
    ]);
    setCatalog(menu.items);
    setBills(list.bills);
    setError('');
    setLoading(false);
  }
  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const [menu, list] = await Promise.all([
          api('/catalog'),
          api(`/bills?status=${history ? 'PAID' : 'OPEN'}`),
        ]);
        if (active) {
          setCatalog(menu.items);
          setBills(list.bills);
          setError('');
        }
      } catch (e) {
        if (active) setError(e.message);
      } finally {
        if (active) setLoading(false);
      }
    }
    load();

    return () => {
      active = false;
    };
  }, [history]);
  const command = useCommand('counter', async (data, operation) => {
    setBill(data.bill);
    setBasket({});
    setNote('');
    setPayment(null);
    const printKey = automaticPrintFor(operation);
    if (printKey) setPrintBill({ bill: data.bill, autoPrintKey: printKey });
    setNotice(
      data.bill.status === 'PAID'
        ? 'รับชำระเงินและปิดบิลแล้ว'
        : data.ticket
          ? 'บันทึกบิลและส่งเมนูรองเข้าครัวแล้ว'
          : 'บันทึกแพ็กเกจแล้ว',
    );
    await refresh();
    const detail = await api(`/bills/${data.bill.id}`);
    setBill(detail.bill);
    setBillChanges(detail.changes || []);
    setTickets(detail.tickets);
  });
  const disabled = command.busy || !!command.pending || detailLoading;
  const selectedItems = basketLines(basket);
  const hasDraft = !bill || selectedItems.length > 0;
  const canPay = payment && bill && paymentPreview(bill.totalSatang, payment).valid;
  const activeItems = catalog.filter((item) => item.active);
  const mainItemIds = [
    ...(bill?.items || []).filter((item) => item.kind === 'MAIN').map((item) => item.itemId),
    ...catalog.filter((item) => item.kind === 'MAIN' && basket[item.id] > 0).map((item) => item.id),
  ];
  const packageKey = [...new Set(mainItemIds)].sort().join(',');
  useEffect(() => {
    const allowed = new Set(
      addonGroups(catalog, packageKey.split(',')).flatMap((group) =>
        group.items.map((item) => item.id),
      ),
    );
    setBasket((current) => {
      const invalid = catalog.filter(
        (item) => item.kind === 'ADDON' && current[item.id] && !allowed.has(item.id),
      );
      if (!invalid.length) return current;
      const next = { ...current };
      invalid.forEach((item) => delete next[item.id]);
      return next;
    });
  }, [catalog, packageKey]);
  const basketTotal = catalog.reduce(
    (total, item) => total + item.priceSatang * (basket[item.id] || 0),
    0,
  );
  function newBill() {
    setBillChanges([]);
    selection.current++;
    setDetailLoading(false);
    setBill(null);
    setTickets([]);
    setBasket({});
    setTableLabel('');
    setNote('');
    setKind('MAIN');
    setPayment(null);
    setNotice('');
  }
  async function selectBill(next, checkout = false) {
    setBillChanges([]);
    const request = ++selection.current;
    setDetailLoading(true);
    setBill(next);
    setTickets([]);
    setBasket({});
    setNote('');
    setPayment(null);
    setNotice('');
    setKind('ADDON');
    try {
      const detail = await api(`/bills/${next.id}`);
      if (request !== selection.current) return;
      setBill(detail.bill);
      setBillChanges(detail.changes || []);
      setTickets(detail.tickets);
      setBills((current) => current.map((row) => (row.id === detail.bill.id ? detail.bill : row)));
      setError('');
      if (checkout && detail.bill.status === 'OPEN') {
        if (detail.changes?.some((change) => change.status === 'PENDING')) {
          setError('รอแอดมินแก้ไขบิลก่อนรับชำระ');
        } else if (detail.tickets.some((ticket) => ['NEW', 'PREPARING'].includes(ticket.status))) {
          setError('ยังมีรายการรออาหาร กรุณารอครัวจัดเตรียมเสร็จก่อนรับชำระ');
        } else
          setPayment({
            method: 'CASH',
            received: (detail.bill.totalSatang / 100).toFixed(2),
            transfer: '',
            cashEdited: false,
          });
      }
    } catch (e) {
      if (request === selection.current) {
        setError(e.message);
        setBill(null);
      }
    } finally {
      if (request === selection.current) setDetailLoading(false);
    }
  }
  async function save(e) {
    e.preventDefault();
    setNotice('');
    if (!selectedItems.length) return command.setError('กรุณาเลือกรายการ');
    if (bill)
      await command.submit(`/bills/${bill.id}/items`, {
        version: bill.version,
        items: selectedItems,
        note,
      });
    else
      await command.submit('/bills', { tableLabel: tableLabel.trim(), items: selectedItems, note });
  }
  function pay(e) {
    e.preventDefault();
    try {
      command.submit(`/bills/${bill.id}/pay`, {
        version: bill.version,
        ...paymentPayload(bill.totalSatang, payment),
      });
    } catch (e) {
      command.setError(e.message);
    }
  }
  return (
    <div className="p2-counter-screen">
      <details className="p2-shift-control"><summary>เปิด / ปิดกะ</summary><ShiftPanel /></details>
      <h1 className="p2-sr-only">เคาน์เตอร์หน้าร้าน</h1>
      <div className="p2-counter-alerts">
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
      </div>
      <div className="p2-counter-layout">
        <aside className="p2-panel p2-tables">
          <div className="p2-panel-head">
            <h2>{history ? 'บิลชำระแล้ว' : 'โต๊ะที่เปิดอยู่'}</h2>
            <span className="p2-badge">{bills.length}</span>
          </div>
          <button className="p2-primary p2-wide" onClick={newBill} disabled={disabled}>
            <Plus size={17} />
            เปิดโต๊ะใหม่
          </button>
          <div className="p2-tabs p2-small-tabs">
            <button onClick={() => setHistory(false)} className={!history ? 'active' : ''}>
              เปิดอยู่
            </button>
            <button onClick={() => setHistory(true)} className={history ? 'active' : ''}>
              ชำระแล้ว
            </button>
          </div>
          <div className="p2-table-list" aria-label="รายการโต๊ะ">
            {loading ? (
              <p role="status">กำลังโหลด…</p>
            ) : !bills.length ? (
              <p className="p2-empty">ยังไม่มีบิลในรายการนี้</p>
            ) : (
              bills.map((entry) => (
                <button
                  key={entry.id}
                  disabled={disabled}
                  className={`p2-table-card ${bill?.id === entry.id ? 'selected' : ''}`}
                  onClick={() => selectBill(entry)}
                >
                  <span>
                    โต๊ะ {entry.tableLabel}
                    <small>
                      {entry.items
                        .filter((i) => i.kind === 'MAIN')
                        .reduce((s, i) => s + i.quantity, 0)}{' '}
                      คน · {entry.status === 'OPEN' ? 'เปิดบิล' : 'ชำระแล้ว'}
                    </small>
                  </span>
                  <strong>฿{money(entry.totalSatang)}</strong>
                </button>
              ))
            )}
          </div>
          <p className="p2-muted p2-table-hint">ล่าสุดไม่เกิน 100 บิล</p>
        </aside>
        <section className="p2-menu-section">
          <div className="p2-menu-toolbar">
            <div className="p2-tabs">
              <button
                disabled={bill?.status === 'PAID'}
                className={kind === 'MAIN' ? 'active' : ''}
                onClick={() => setKind('MAIN')}
              >
                แพ็กเกจหลัก / คน
              </button>
              <button
                disabled={bill?.status === 'PAID'}
                className={kind === 'ADDON' ? 'active' : ''}
                onClick={() => setKind('ADDON')}
              >
                เมนูรอง / Add-on
              </button>
            </div>
            <button
              className="p2-secondary p2-refresh"
              disabled={disabled}
              aria-label="โหลดข้อมูล"
              title="โหลดข้อมูล"
              onClick={() => {
                refresh().catch((e) => setError(e.message));
                if (bill) selectBill(bill);
              }}
            >
              <RefreshCw size={16} />
              <span className="p2-sr-only">โหลดข้อมูล</span>
            </button>
          </div>
          <div className="p2-menu-scroll">
            {bill?.status === 'PAID' ? (
              <div className="p2-panel">
                <h3>บิลนี้ชำระเงินแล้ว</h3>
                <p>ดูรายการและพิมพ์บิลหลักได้จากสรุปด้านขวา</p>
              </div>
            ) : (
              <>
                {kind === 'ADDON' ? (
                  <GroupedMenuPicker
                    items={activeItems.filter((item) => item.kind === 'ADDON')}
                    mainItemIds={mainItemIds}
                    basket={basket}
                    setBasket={setBasket}
                    disabled={disabled}
                  />
                ) : (
                  <MenuPicker
                    items={activeItems.filter((item) => item.kind === kind)}
                    basket={basket}
                    setBasket={setBasket}
                    disabled={disabled}
                  />
                )}
                {!activeItems.some((item) => item.kind === kind) && (
                  <div className="p2-panel p2-empty">
                    ยังไม่มี{kind === 'MAIN' ? 'แพ็กเกจหลัก' : 'เมนูรอง'}ที่เปิดขาย{' '}
                    {!isAndroid ? (
                      <a href={appLink('manage')}>ไปจัดการเมนู (แอดมิน)</a>
                    ) : (
                      <p>ให้แอดมินเพิ่มเมนูที่หน้าเว็บ /pos-v2/manage</p>
                    )}
                  </div>
                )}
              </>
            )}
            {!!tickets.length && (
              <details className="p2-panel p2-order-history">
                <summary>
                  รายการที่ส่งครัวแล้ว <span className="p2-badge">{tickets.length}</span>
                </summary>
                {tickets.map((ticket) => (
                  <div key={ticket.id} className="p2-history-item">
                    <div className="p2-panel-head">
                      <time>
                        {new Date(ticket.createdAt).toLocaleTimeString('th-TH', {
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </time>
                      <span className={`p2-status ${ticket.status.toLowerCase()}`}>
                        {statusName[ticket.status]}
                      </span>
                    </div>
                    <p>
                      {ticket.items.map((item) => `${item.name} × ${item.quantity}`).join(' · ')}
                    </p>
                    {ticket.note && <small>หมายเหตุ: {ticket.note}</small>}
                  </div>
                ))}
              </details>
            )}
          </div>
        </section>
        <aside className={`p2-panel p2-bill-panel ${payment ? 'p2-bill-panel-paying' : ''}`}>
          <div className="p2-panel-head">
            <h2>
              <ReceiptText size={17} />
              {bill ? `บิลโต๊ะ ${bill.tableLabel}` : 'เปิดบิลใหม่'}
            </h2>
            {bill && (
              <span className="p2-badge">{bill.status === 'PAID' ? 'ชำระแล้ว' : 'เปิดอยู่'}</span>
            )}
          </div>
          <div className="p2-bill-scroll" aria-label="รายละเอียดบิล">
            {bill && (
              <>
                {billChanges.some((change) => change.status === 'PENDING') ? (
                  <p className="p2-notice">
                    แจ้งแอดมินแล้ว รอแก้ไขบิล · แตะโต๊ะอีกครั้งเพื่อโหลดผลล่าสุด
                  </p>
                ) : (
                  <RequestBillCorrection
                    key={bill.id}
                    bill={bill}
                    disabled={disabled}
                    onSent={() => selectBill(bill)}
                  />
                )}
                {billChanges
                  .filter((change) => change.status === 'RESOLVED')
                  .map((change) => (
                    <p key={change.id} className="p2-notice">
                      แอดมินแก้ไขแล้ว: {change.resolutionReason}
                      {change.differenceSatang !== 0 && change.settlement !== 'NONE'
                        ? ` · ${change.differenceSatang < 0 ? 'คืนเงิน' : 'รับเพิ่ม'} ฿${money(Math.abs(change.differenceSatang))} (${change.settlement === 'CASH' ? 'เงินสด' : 'เงินโอน'})`
                        : ''}
                    </p>
                  ))}
              </>
            )}
            {payment ? (
              <PaymentForm
                bill={bill}
                payment={payment}
                setPayment={setPayment}
                disabled={disabled}
                onPay={pay}
              />
            ) : (
              <>
                {bill && (
                  <>
                    <h3 className="p2-subheading">รายการอาหาร</h3>
                    <Lines items={receiptLines(bill.items)} />
                  </>
                )}
                {bill?.status !== 'PAID' && (
                  <form id="p2-counter-order" onSubmit={save}>
                    <fieldset disabled={disabled}>
                      {hasDraft && (
                        <>
                          {!bill && (
                            <label>
                              หมายเลขโต๊ะ
                              <input
                                required
                                maxLength={30}
                                placeholder="เช่น A01"
                                value={tableLabel}
                                onChange={(e) => setTableLabel(e.target.value)}
                              />
                            </label>
                          )}
                          <div className="p2-basket-heading">
                            <h3 className="p2-subheading">
                              {bill ? 'รายการที่กำลังเพิ่ม' : 'รายการที่เลือก'}
                            </h3>
                            {!!selectedItems.length && (
                              <button
                                type="button"
                                className="p2-ghost"
                                onClick={() => setBasket({})}
                              >
                                ล้างรายการที่เลือก
                              </button>
                            )}
                          </div>
                          <Basket basket={basket} catalog={catalog} />
                          <label>
                            หมายเหตุถึงครัว
                            <input
                              maxLength={200}
                              placeholder="เช่น ไม่เผ็ด / แยกน้ำยำ"
                              value={note}
                              onChange={(e) => setNote(e.target.value)}
                            />
                          </label>
                        </>
                      )}
                    </fieldset>
                  </form>
                )}
              </>
            )}
          </div>
          <div className="p2-bill-actions">
            <div className="p2-new-total">
              <span>ยอดชำระทั้งหมด</span>
              <strong>฿{money(bill ? bill.totalSatang : basketTotal)}</strong>
            </div>
            {payment ? (
              <>
                <button
                  type="submit"
                  form="p2-counter-payment"
                  className="p2-primary p2-wide"
                  disabled={disabled || !canPay}
                >
                  ยืนยันรับเงินและปิดบิล
                </button>
                <button
                  type="button"
                  className="p2-secondary p2-wide"
                  disabled={disabled}
                  onClick={() => setPayment(null)}
                >
                  ย้อนกลับ
                </button>
              </>
            ) : (
              <>
                {bill?.status !== 'PAID' && hasDraft && (
                  <>
                    {bill && (
                      <div className="p2-draft-total">
                        <span>ยอดรายการใหม่</span>
                        <strong>฿{money(basketTotal)}</strong>
                      </div>
                    )}
                    <button
                      type="submit"
                      form="p2-counter-order"
                      className="p2-primary p2-wide"
                      disabled={disabled || !selectedItems.length || loading}
                    >
                      <Send size={16} />
                      {command.busy
                        ? 'กำลังบันทึก…'
                        : bill
                          ? 'เพิ่มรายการ / ส่งครัว'
                          : 'เปิดบิล / ส่งครัว'}
                    </button>
                  </>
                )}
                {bill && (
                  <div className="p2-bill-tools">
                    <button className="p2-secondary" onClick={() => setPrintBill({ bill })}>
                      <Printer size={16} />
                      พิมพ์ใบเสร็จ
                    </button>
                    {bill.status === 'OPEN' && (
                      <button
                        className="p2-pay"
                        disabled={disabled || !!selectedItems.length}
                        onClick={() => selectBill(bill, true)}
                      >
                        รับชำระ / ปิดบิล
                      </button>
                    )}
                  </div>
                )}
                {bill?.status === 'OPEN' && !isAndroid && (
                  <a
                    className="p2-link"
                    href={publicOrderUrl(bill.orderToken)}
                    target="_blank"
                    rel="noreferrer"
                  >
                    เปิดหน้าเว็บของโต๊ะนี้ ↗
                  </a>
                )}
              </>
            )}
          </div>
        </aside>
      </div>
      {printBill && (
        <Receipt
          key={`${printBill.bill.id}:${printBill.autoPrintKey || 'manual'}`}
          {...printBill}
          onClose={() => setPrintBill(null)}
        />
      )}
    </div>
  );
}
