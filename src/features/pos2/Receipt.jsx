import { useEffect, useRef, useState } from 'react';
import { createPortal, flushSync } from 'react-dom';
import QRCode from 'qrcode';
import { receiptDocument } from './receipt-document.js';
import { claimAutomaticPrint } from './automatic-print.js';
import { android, isAndroid, operationKey, publicOrderUrl } from './android.js';

export default function Receipt({ bill, autoPrintKey, onClose }) {
  const [qr, setQr] = useState('');
  const [error, setError] = useState('');
  const [printedAt, setPrintedAt] = useState(() => new Date());
  const [printing, setPrinting] = useState(false);
  const [printNotice, setPrintNotice] = useState('');
  const modal = useRef(null);
  const printingNow = useRef(false);
  const automaticStarted = useRef(false);
  const doc = receiptDocument(bill, printedAt);
  const entry = doc.mode === 'ENTRY';
  const orderUrl = publicOrderUrl(bill.orderToken);
  async function print({ key = operationKey() } = {}) {
    if (printingNow.current) return;
    printingNow.current = true;
    setPrinting(true);
    setError('');
    setPrintNotice('');
    setPrintedAt(new Date());
    try {
      // Let the receipt and QR appear on screen before invoking either printer.
      await document.fonts.ready;
      await Promise.all(
        [...modal.current.querySelectorAll('img')].map((image) => image.decode()),
      );
      await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
      if (isAndroid) {
        const result = await android('printBill', { billId: bill.id, key, mode: doc.mode });
        setPrintNotice(result.warning || 'ส่งข้อมูลเข้าเครื่องพิมพ์แล้ว');
      } else {
        window.print();
        setPrintNotice('เปิดหน้าต่างพิมพ์แล้ว หากต้องพิมพ์ซ้ำให้ตรวจใบเดิมก่อน');
      }
    } catch (e) {
      setError(e.message);
    } finally {
      printingNow.current = false;
      setPrinting(false);
    }
  }
  useEffect(() => {
    const updateTime = () => flushSync(() => setPrintedAt(new Date()));
    window.addEventListener('beforeprint', updateTime);
    return () => window.removeEventListener('beforeprint', updateTime);
  }, []);
  useEffect(() => {
    if (!entry) return;
    let active = true;
    // SVG remains vector-sharp in the browser print dialog. Native uses integer-dot QR modules.
    QRCode.toString(orderUrl, { type: 'svg', errorCorrectionLevel: 'M', margin: 4 })
      .then((svg) => {
        if (active) setQr('data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg));
      })
      .catch(() => {
        if (active) setError('สร้าง QR ไม่สำเร็จ กรุณาปิดแล้วเปิดใหม่');
      });
    return () => {
      active = false;
    };
  }, [orderUrl, entry]);
  useEffect(() => {
    if (!autoPrintKey || automaticStarted.current || (entry && !qr)) return;
    automaticStarted.current = true;
    let storage;
    try { storage = isAndroid ? localStorage : sessionStorage; } catch { /* Use in-memory deduplication. */ }
    if (!claimAutomaticPrint(storage, autoPrintKey)) {
      setPrintNotice('เคยเรียกพิมพ์อัตโนมัติสำหรับรายการนี้แล้ว กรุณาตรวจใบเดิมก่อนพิมพ์ซ้ำ');
      return;
    }
    void print({ key: autoPrintKey });
  }, [autoPrintKey, qr, entry]);
  useEffect(() => {
    const previousFocus = document.activeElement,
      previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    modal.current?.focus();
    const key = (e) => {
      if (e.key === 'Escape' && !printingNow.current) onClose();
      if (e.key !== 'Tab') return;
      const focusable = [...modal.current.querySelectorAll('button:not(:disabled), a[href]')];
      if (!focusable.length) {
        e.preventDefault();
        return;
      }
      const first = focusable[0],
        last = focusable[focusable.length - 1];
      if (
        e.shiftKey &&
        (document.activeElement === first || document.activeElement === modal.current)
      ) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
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
              onClick={() => print()}
              disabled={printing || (entry && !qr)}
            >
              {printing ? 'กำลังส่งงานพิมพ์…' : autoPrintKey ? 'พิมพ์ซ้ำ' : entry ? 'พิมพ์ใบเปิดโต๊ะ' : 'พิมพ์ใบเสร็จ'}
            </button>
          </div>
          {error && <p role="alert">{error}</p>}
          {printNotice && (
            <p role="status" className="p2-print-notice">
              {printNotice}
            </p>
          )}
          <div className="p2-receipt" data-document-type={doc.mode}>
            {entry && (
              <div className="p2-receipt-qr">
                {qr && <img src={qr} width="240" height="240" alt="QR สำหรับสั่งอาหารโต๊ะนี้" />}
                <h3>สแกนเพื่อสั่งอาหาร</h3>
              </div>
            )}
            <div className="p2-receipt-brand">
              {!entry && (
                <img
                  className="p2-receipt-logo"
                  src={doc.shop.logo}
                  width="128"
                  height="117"
                  alt="โลโก้ 8 เซียนราชาหมูกระทะ"
                />
              )}
              <h2>{doc.shop.name}</h2>
              {!entry && (
                <>
                  <p>{doc.shop.address}</p>
                  <p>{doc.shop.phone}</p>
                </>
              )}
              <h3 id="p2-receipt-title">{doc.title}</h3>
            </div>
            <div className="p2-receipt-details">
              <p className="p2-receipt-guests">
                <span>โต๊ะ : {doc.tableLabel}</span>
                <span>จำนวน : {doc.guests} ท่าน</span>
              </p>
              <p>ชื่อพนักงาน : {doc.staff}</p>
              <p>พิมพ์ : {doc.printedAt}</p>
            </div>
            <h3 className="p2-receipt-items-title">รายการ</h3>
            <div className="p2-receipt-items">
              {doc.items.map((item, index) => (
                <div className="p2-receipt-item" key={index}>
                  <span>{item.quantity}</span>
                  <span>{item.name}</span>
                  <strong>{item.amount}</strong>
                </div>
              ))}
            </div>
            <div className="p2-receipt-total">
              <strong>{doc.totalLabel}</strong>
              <strong>{doc.total}</strong>
            </div>
            {!!doc.payments.length && (
              <div className="p2-receipt-payments">
                {doc.payments.map((line) => (
                  <div key={line.label}>
                    <span>{line.label}</span>
                    <strong>{line.value}</strong>
                  </div>
                ))}
              </div>
            )}
            <p className="p2-receipt-thanks">{doc.footer}</p>
          </div>
        </section>
      </div>
    </div>,
    document.body,
  );
}
