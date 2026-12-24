import { useEffect, useRef, useState } from 'react';
import { createPortal, flushSync } from 'react-dom';
import QRCode from 'qrcode';
import { money } from './api.js';
import { receiptLines } from './bill-summary.js';
import { android, isAndroid, operationKey, publicOrderUrl } from './android.js';

export default function Receipt({ bill, onClose }) {
  const [qr, setQr] = useState('');
  const [error, setError] = useState('');
  const [printedAt, setPrintedAt] = useState(() => new Date());
  const [printing, setPrinting] = useState(false);
  const [printNotice, setPrintNotice] = useState('');
  const packages = bill.items.filter((item) => item.kind === 'MAIN');
  const items = receiptLines(bill.items);
  const guests = packages.reduce((total, item) => total + item.quantity, 0);
  const modal = useRef(null);
  const orderUrl = publicOrderUrl(bill.orderToken);
  async function print() {
    if (!isAndroid) return window.print();
    if (printing) return;
    setPrinting(true);
    setError('');
    setPrintNotice('');
    setPrintedAt(new Date());
    try {
      const result = await android('printBill', { billId: bill.id, key: operationKey() });
      setPrintNotice(result.warning || 'ส่งข้อมูลเข้าเครื่องพิมพ์แล้ว กรุณาตรวจใบพิมพ์ที่เครื่อง');
    } catch (e) {
      setError(e.message);
    } finally {
      setPrinting(false);
    }
  }
  useEffect(() => {
    const updatePrintTime = () => flushSync(() => setPrintedAt(new Date()));
    window.addEventListener('beforeprint', updatePrintTime);
    return () => window.removeEventListener('beforeprint', updatePrintTime);
  }, []);
  useEffect(() => {
    let active = true;
    QRCode.toDataURL(orderUrl, { width: 240, margin: 2 })
      .then((value) => {
        if (active) setQr(value);
      })
      .catch(() => {
        if (active) setError('สร้าง QR ไม่สำเร็จ กรุณาปิดแล้วเปิดใหม่');
      });
    return () => {
      active = false;
    };
  }, [orderUrl]);
  useEffect(() => {
    const previousFocus = document.activeElement;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    modal.current?.focus();
    const key = (e) => {
      if (e.key === 'Escape') onClose();
      if (e.key !== 'Tab') return;
      const focusable = [...modal.current.querySelectorAll('button:not(:disabled), a[href]')];
      const first = focusable[0],
        last = focusable[focusable.length - 1];
      if (
        e.shiftKey &&
        (document.activeElement === first || document.activeElement === modal.current)
      ) {
        e.preventDefault();
        last?.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first?.focus();
      }
    };
    window.addEventListener('keydown', key);
    return () => {
      window.removeEventListener('keydown', key);
      document.body.style.overflow = previousOverflow;
      previousFocus?.focus();
    };
  }, []);
  return createPortal(
    <div className="p2-print-portal p2-app">
      <div className="p2-modal-backdrop">
        <section
          className="p2-receipt-modal"
          role="dialog"
          aria-modal="true"
          aria-labelledby="p2-receipt-title"
          tabIndex={-1}
          ref={modal}
        >
          <div className="p2-receipt-actions">
            <button className="p2-secondary" onClick={onClose} disabled={printing}>
              ปิด
            </button>
            <button
              className="p2-primary"
              onClick={print}
              disabled={printing || (bill.status === 'OPEN' && !qr)}
            >
              {printing ? 'กำลังส่งงานพิมพ์…' : 'พิมพ์ใบเสร็จ'}
            </button>
          </div>
          {error && <p role="alert">{error}</p>}
          {printNotice && (
            <p role="status" className="p2-print-notice">
              {printNotice}
            </p>
          )}
          <div className="p2-receipt">
            {bill.status === 'OPEN' && (
              <div className="p2-receipt-qr">
                {qr && <img src={qr} width="200" height="200" alt="QR สำหรับสั่งอาหารโต๊ะนี้" />}
                <h3 id="p2-receipt-title">สแกนเพื่อสั่งอาหาร</h3>
              </div>
            )}
            <div className="p2-receipt-details">
              <p className="p2-receipt-guests">
                <span>โต๊ะ : {bill.tableLabel}</span>
                <span>จำนวน : {guests} ท่าน</span>
              </p>
              <p>ชื่อพนักงาน : 8SIAN</p>
              <p>
                พิมพ์ :{' '}
                {printedAt.toLocaleString('th-TH', {
                  timeZone: 'Asia/Bangkok',
                  day: '2-digit',
                  month: '2-digit',
                  year: 'numeric',
                  hour: '2-digit',
                  minute: '2-digit',
                  second: '2-digit',
                  hour12: false,
                })}
              </p>
            </div>
            <h3
              className="p2-receipt-items-title"
              id={bill.status !== 'OPEN' ? 'p2-receipt-title' : undefined}
            >
              รายการ
            </h3>
            <div className="p2-receipt-items">
              {items.map((item, index) => (
                <div className="p2-receipt-item" key={index}>
                  <span>{item.quantity}</span>
                  <span>{item.name}</span>
                  <strong>{money(item.quantity * item.priceSatang)}</strong>
                </div>
              ))}
            </div>
            <div className="p2-receipt-total">
              <strong>ยอดชำระ</strong>
              <strong>{money(bill.totalSatang)}</strong>
            </div>
          </div>
        </section>
      </div>
    </div>,
    document.body,
  );
}
