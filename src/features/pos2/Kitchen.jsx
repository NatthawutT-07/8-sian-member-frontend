import { useEffect, useRef, useState } from 'react';
import { ChefHat, RefreshCw, Check, ClipboardList } from 'lucide-react';
import { api } from './api.js';
import { apiAssetUrl } from '../../lib/api.js';
import { isAndroid } from './android.js';
import KitchenCancellation from './KitchenCancellation.jsx';
import { kitchenCheckKey, readKitchenChecks, saveKitchenChecks, toggleKitchenCheck } from './kitchen-checklist.js';

const filters = [
  ['ALL', 'ทั้งหมด'],
  ['NEW', 'รอทำ'],
  ['PREPARING', 'กำลังทำ'],
];
const queueLabel = (ticket) =>
  ticket.queueNumber ? `#${String(ticket.queueNumber).padStart(4, '0')}` : '—';
const clock = (value) =>
  new Date(value).toLocaleTimeString('th-TH', { hour: '2-digit', minute: '2-digit' });

function KitchenPhoto({ name, path }) {
  const dialog = useRef(null);
  const [failed, setFailed] = useState(false);
  if (failed) return null;
  const src = isAndroid ? `https://api.8sianracha.com${path}` : apiAssetUrl(path);
  return (
    <>
      <button
        className="p2-food-thumbnail"
        type="button"
        aria-label={`ขยายรูป ${name}`}
        onClick={() => dialog.current.showModal()}
      >
        <img src={src} alt="" loading="lazy" onError={() => setFailed(true)} />
      </button>
      <dialog className="p2-food-preview" ref={dialog} aria-label={name}
        onClick={() => dialog.current.close()}>
        <img src={src} alt={name} loading="lazy" />
        <button type="button">ปิดรูป</button>
      </dialog>
    </>
  );
}

export default function Kitchen() {
  const [tickets, setTickets] = useState([]);
  const [imageUrls, setImageUrls] = useState({});
  const [filter, setFilter] = useState('ALL');
  const [selectedId, setSelectedId] = useState(null);
  const [error, setError] = useState('');
  const [busyId, setBusyId] = useState(null);
  const [loadedAt, setLoadedAt] = useState(null);
  const [cancelling, setCancelling] = useState(null);
  const [notice, setNotice] = useState('');
  const [checkedItems, setCheckedItems] = useState(readKitchenChecks);
  useEffect(() => { saveKitchenChecks(checkedItems); }, [checkedItems]);
  const alive = useRef(false);
  const latest = useRef(0);
  const mutating = useRef(false);
  const list = useRef(null);
  const visible = tickets.filter((ticket) => filter === 'ALL' || ticket.status === filter);
  const selected = visible.find((ticket) => ticket.id === selectedId) || visible[0];
  // Use the price at order time and keep original line indices for the local checklist.
  const included = [];
  const addOns = [];
  selected?.items.forEach((item, index) => {
    const group = item.priceSatang === 0 ? included : addOns;
    group.push({ item, index });
  });

  async function load() {
    const request = ++latest.current;
    try {
      const data = await api('/kitchen');
      if (alive.current && request === latest.current) {
        setTickets(data.tickets);
        setImageUrls(data.imageUrls || {});
        setLoadedAt(new Date());
        setError('');
      }
    } catch (e) {
      if (alive.current && request === latest.current) setError(e.message);
    }
  }
  useEffect(() => {
    alive.current = true;
    let active = true;
    let timer;
    async function poll() {
      if (!mutating.current) await load();
      if (active) timer = setTimeout(poll, 5000);
    }
    poll();
    return () => {
      active = false;
      alive.current = false;
      latest.current++;
      clearTimeout(timer);
    };
  }, []);
  useEffect(() => {
    list.current?.querySelector('[aria-pressed="true"]')?.scrollIntoView({ block: 'nearest' });
  }, [selected?.id, filter]);

  async function advance(ticket) {
    if (mutating.current) return;
    mutating.current = true;
    latest.current++;
    setBusyId(ticket.id);
    setError('');
    try {
      await api(`/kitchen/${ticket.id}`, 'PATCH', {
        status: ticket.status === 'NEW' ? 'PREPARING' : 'DONE',
      });
      await load();
    } catch (e) {
      await load();
      if (alive.current) setError(e.message);
    } finally {
      mutating.current = false;
      if (alive.current) setBusyId(null);
    }
  }

  async function cancel(ticket, input) {
    if (mutating.current) throw new Error('กำลังบันทึก กรุณารอสักครู่');
    mutating.current = true;
    latest.current++;
    setBusyId(ticket.id);
    try {
      await api(`/kitchen/${ticket.id}/cancel`, 'POST', input);
      setNotice('ยกเลิกแล้ว พร้อมบันทึกเหตุผลให้หลังบ้าน');
      await load();
    } finally {
      mutating.current = false;
      if (alive.current) setBusyId(null);
    }
  }

  return (
    <div className="p2-kitchen-screen">
      <h1 className="p2-sr-only">คิวครัว</h1>
      {cancelling && (
        <KitchenCancellation
          key={cancelling.id}
          ticket={cancelling}
          onClose={() => setCancelling(null)}
          onConfirm={cancel}
        />
      )}
      <div className="p2-kitchen-toolbar">
        <span>
          <ChefHat size={17} /> คิวครัว
        </span>
        <div>
          <time className="p2-kitchen-updated" dateTime={loadedAt?.toISOString()}>
            {loadedAt ? `อัปเดต ${clock(loadedAt)}` : 'กำลังโหลด…'}
          </time>
          <button
            type="button"
            className="p2-secondary"
            aria-label="โหลดคิวใหม่"
            disabled={!!busyId}
            onClick={load}
          >
            <RefreshCw size={16} />
          </button>
        </div>
      </div>
      {error && (
        <p className="p2-alert p2-kitchen-error" role="alert">
          {error}
        </p>
      )}
      {notice && (
        <p role="status" className="p2-notice">
          {notice}
        </p>
      )}
      <div className="p2-kitchen-board">
        <aside className="p2-kitchen-sidebar" aria-label="ลำดับคิวครัว">
          <div className="p2-kitchen-filters" role="group" aria-label="กรองสถานะคิว">
            {filters.map(([id, title]) => (
              <button
                key={id}
                type="button"
                className={filter === id ? 'active' : ''}
                aria-pressed={filter === id}
                disabled={!!busyId}
                onClick={() => {
                  setFilter(id);
                  setSelectedId(null);
                }}
              >
                {title}
                <span>
                  {id === 'ALL'
                    ? tickets.length
                    : tickets.filter((ticket) => ticket.status === id).length}
                </span>
              </button>
            ))}
          </div>
          <div className="p2-kitchen-list" ref={list} aria-label="รายการคิวเรียงเก่าก่อน">
            {!visible.length && loadedAt && (
              <p className="p2-kitchen-empty">
                ไม่มีออเดอร์
                {filter === 'NEW' ? 'รอทำ' : filter === 'PREPARING' ? 'ที่กำลังทำ' : 'ค้าง'}
              </p>
            )}
            {visible.map((ticket) => (
              <button
                key={ticket.id}
                type="button"
                data-ticket-id={ticket.id}
                className={`p2-kitchen-row ${ticket.status.toLowerCase()} ${selected?.id === ticket.id ? 'selected' : ''}`}
                aria-pressed={selected?.id === ticket.id}
                disabled={!!busyId}
                aria-label={`คิว ${queueLabel(ticket)} โต๊ะ ${ticket.bill.tableLabel}`}
                onClick={() => setSelectedId(ticket.id)}
              >
                <span className="p2-kitchen-row-meta">
                  <strong>คิว {queueLabel(ticket)}</strong>
                  <time dateTime={ticket.createdAt}>{clock(ticket.createdAt)}</time>
                </span>
                <span className="p2-kitchen-row-title">
                  <strong>โต๊ะ {ticket.bill.tableLabel}</strong>
                  <span className={`p2-status ${ticket.status.toLowerCase()}`}>
                    {ticket.status === 'NEW' ? 'รอทำ' : 'กำลังทำ'}
                  </span>
                </span>
                <span className="p2-kitchen-row-summary">
                  {ticket.items.map((item) => `${item.name} × ${item.quantity}`).join(' · ')}
                </span>
              </button>
            ))}
          </div>
        </aside>
        <section
          className={`p2-kitchen-detail ${selected?.status.toLowerCase() || ''}`}
          aria-label="รายละเอียดออเดอร์"
        >
          {selected ? (
            <>
              <header className="p2-kitchen-detail-head">
                <div>
                  <span className="p2-kitchen-number">คิว {queueLabel(selected)}</span>
                  <h2>โต๊ะ {selected.bill.tableLabel}</h2>
                </div>
                <div className="p2-kitchen-detail-meta">
                  <span className={`p2-status ${selected.status.toLowerCase()}`}>
                    {selected.status === 'NEW' ? 'รอทำ' : 'กำลังทำ'}
                  </span>
                  <time dateTime={selected.createdAt}>
                    {new Date(selected.createdAt).toLocaleString('th-TH', {
                      day: 'numeric',
                      month: 'short',
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                  </time>
                </div>
              </header>
              <div
                className="p2-kitchen-detail-scroll"
                key={selected.id}
                tabIndex={0}
                aria-label="อาหารและหมายเหตุ"
              >
                <div className="p2-kitchen-food-heading">
                  <span>รายการอาหาร</span>
                  <span>
                    เช็กแล้ว {selected.items.filter((_, index) => checkedItems[kitchenCheckKey(selected, index)]).length}/{selected.items.length} ·{' '}
                    {selected.items.reduce((total, item) => total + item.quantity, 0)} ที่
                  </span>
                </div>
                <div className="p2-kitchen-columns">
                  {[
                    { title: 'แพ็กเกจหมูกระทะ', lines: included },
                    { title: 'Add-on', lines: addOns },
                  ].map(({ title, lines }) => (
                    <section key={title} aria-label={title}>
                      <h3>{title}</h3>
                      {!lines.length && <p>ไม่มีรายการ</p>}
                      <ul className="p2-kitchen-foods">
                        {lines.map(({ item, index }) => {
                          const key = kitchenCheckKey(selected, index);
                          const checked = !!checkedItems[key];
                          const photo = imageUrls[item.itemId];
                          return <li key={key} className={checked ? 'is-checked' : ''}>
                            <button
                              type="button"
                              className="p2-kitchen-food-check"
                              aria-pressed={checked}
                              aria-label={`${checked ? 'เอาเครื่องหมายออก' : 'เช็กว่าทำแล้ว'} ${item.name}`}
                              title="เช็กเฉพาะเครื่องนี้ ไม่เปลี่ยนสถานะออเดอร์"
                              onClick={() => setCheckedItems(current => toggleKitchenCheck(current, key))}
                            ><Check size={16} aria-hidden="true" /></button>
                            {photo && <KitchenPhoto key={photo} name={item.name} path={photo} />}
                            <span className="p2-kitchen-food-name">{item.name}</span>
                            <strong>× {item.quantity}</strong>
                          </li>;
                        })}
                      </ul>
                    </section>
                  ))}
                </div>
                {selected.note && (
                  <p className="p2-kitchen-note">
                    <strong>หมายเหตุ</strong>
                    {selected.note}
                  </p>
                )}
              </div>
              <div className="p2-kitchen-detail-actions">
                <span>
                  คิว {queueLabel(selected)} · โต๊ะ {selected.bill.tableLabel}
                </span>
                <button
                  type="button"
                  className="p2-secondary p2-kitchen-cancel"
                  disabled={!!busyId}
                  onClick={() => {
                    setNotice('');
                    setCancelling(selected);
                  }}
                >
                  ยกเลิกบิล / รายการ
                </button>
                <button
                  className={`p2-kitchen-action ${selected.status === 'PREPARING' ? 'finish' : ''}`}
                  disabled={!!busyId}
                  onClick={() => advance(selected)}
                >
                  {busyId === selected.id ? (
                    'กำลังบันทึก…'
                  ) : selected.status === 'NEW' ? (
                    'รับออเดอร์ / เริ่มทำ'
                  ) : (
                    <>
                      <Check size={18} /> ทำเสร็จแล้ว
                    </>
                  )}
                </button>
              </div>
            </>
          ) : (
            <div className="p2-kitchen-placeholder">
              <ClipboardList size={36} />
              <h2>{loadedAt ? 'ไม่มีออเดอร์ในคิวนี้' : 'กำลังโหลดคิว…'}</h2>
              <p>เลือกคิวด้านซ้ายเพื่อดูรายการอาหาร</p>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
