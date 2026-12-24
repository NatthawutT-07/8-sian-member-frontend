import { bahtToSatang, money } from './api.js';
import { paymentPreview } from './payment.js';

export default function PaymentForm({ bill, payment, setPayment, disabled, onPay }) {
  const preview = paymentPreview(bill.totalSatang, payment);
  function choose(method) {
    setPayment({
      method,
      received: method === 'CASH' ? (bill.totalSatang / 100).toFixed(2) : '',
      transfer: '',
      cashEdited: false,
    });
  }
  function transferChanged(value) {
    let received = payment.received;
    if (!payment.cashEdited) {
      try {
        const transfer = bahtToSatang(value);
        received =
          transfer > 0 && transfer < bill.totalSatang
            ? ((bill.totalSatang - transfer) / 100).toFixed(2)
            : '';
      } catch {
        received = '';
      }
    }
    setPayment({ ...payment, transfer: value, received });
  }
  return (
    <form id="p2-counter-payment" className="p2-payment" onSubmit={onPay}>
      <fieldset disabled={disabled}>
        <h3>รับชำระทั้งโต๊ะ</h3>
        <div className="p2-payment-methods" role="group" aria-label="วิธีชำระ">
          {[
            ['CASH', 'เงินสด'],
            ['TRANSFER', 'เงินโอน'],
            ['MIXED', 'เงินสดและเงินโอน'],
          ].map(([method, label]) => (
            <button
              key={method}
              type="button"
              aria-pressed={payment.method === method}
              className={`p2-payment-method ${payment.method === method ? 'active' : ''}`}
              disabled={disabled || (method === 'MIXED' && bill.totalSatang < 2)}
              onClick={() => choose(method)}
            >
              {label}
            </button>
          ))}
        </div>
        {payment.method === 'MIXED' && (
          <>
            <label htmlFor="p2-transfer-amount">ยอดโอน (บาท)</label>
            <input
              id="p2-transfer-amount"
              required
              type="number"
              inputMode="decimal"
              min="0.01"
              max={(bill.totalSatang - 1) / 100}
              step="0.01"
              placeholder="กรอกยอดที่ลูกค้าโอน"
              value={payment.transfer}
              onChange={(e) => transferChanged(e.target.value)}
            />
            <div className="p2-payment-breakdown">
              <span>เงินสดที่ต้องชำระ</span>
              <strong>฿{money(preview.cashDue)}</strong>
            </div>
          </>
        )}
        {payment.method !== 'TRANSFER' && (
          <>
            <label htmlFor="p2-cash-received">รับเงินสด (บาท)</label>
            <input
              id="p2-cash-received"
              required
              type="number"
              inputMode="decimal"
              min={preview.cashDue / 100}
              max="1000000"
              step="0.01"
              value={payment.received}
              onChange={(e) =>
                setPayment({ ...payment, received: e.target.value, cashEdited: true })
              }
            />
            <div className="p2-payment-breakdown p2-change">
              <span>เงินทอน</span>
              <strong>฿{money(preview.change)}</strong>
            </div>
          </>
        )}
        {payment.method !== 'CASH' && <p className="p2-help">ตรวจยอดเงินโอนเข้าจริงก่อนยืนยัน</p>}
      </fieldset>
    </form>
  );
}
