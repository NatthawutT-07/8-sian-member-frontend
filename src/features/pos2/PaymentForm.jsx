import { useState } from 'react';
import { money } from './api.js';
import { paymentPreview } from './payment.js';

export default function PaymentForm({ bill, payment, setPayment, disabled, onPay }) {
  const preview = paymentPreview(bill.totalSatang, payment);
  const [activeAmount, setActiveAmount] = useState('received');
  const [replaceAmount, setReplaceAmount] = useState(true);
  function selectAmount(field) {
    setActiveAmount(field);
    setReplaceAmount(true);
  }
  function choose(method) {
    selectAmount(method === 'MIXED' ? 'transfer' : 'received');
    setPayment({
      method,
      received: method === 'CASH' ? (bill.totalSatang / 100).toFixed(2) : '',
      transfer: '',
      cashEdited: false,
    });
  }
  function transferChanged(value) {
    setPayment({ ...payment, transfer: value });
  }
  function enterAmount(key) {
    const field = payment.method === 'MIXED' ? activeAmount : 'received';
    const current = String(payment[field] || '');
    let value;
    if (key === 'clear') value = '';
    else if (key === 'backspace') value = current.slice(0, -1);
    else {
      const base = replaceAmount ? '' : current;
      if (key === '.' && base.includes('.')) return;
      value = base + key;
      if (value.startsWith('.')) value = `0${value}`;
      value = value.replace(/^0+(?=\d)/, '');
      if (!/^\d{0,7}(\.\d{0,2})?$/.test(value) || Number(value) > 1000000) return;
    }
    setReplaceAmount(false);
    if (field === 'transfer') transferChanged(value);
    else setPayment({ ...payment, received: value, cashEdited: true });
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
        <div
          className={`p2-payment-amounts ${payment.method === 'MIXED' ? 'p2-payment-amounts-mixed' : ''}`}
        >
          {payment.method === 'MIXED' && (
            <div>
              <label htmlFor="p2-transfer-amount">ยอดโอน (บาท)</label>
              <input
                id="p2-transfer-amount"
                required
                type="text"
                inputMode="none"
                readOnly
                className={activeAmount === 'transfer' ? 'p2-amount-active' : ''}
                onFocus={() => selectAmount('transfer')}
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
            </div>
          )}
          {payment.method !== 'TRANSFER' && (
            <div>
              <label htmlFor="p2-cash-received">รับเงินสด (บาท)</label>
              <input
                id="p2-cash-received"
                required
                type="text"
                inputMode="none"
                readOnly
                className={activeAmount === 'received' ? 'p2-amount-active' : ''}
                onFocus={() => selectAmount('received')}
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
            </div>
          )}
        </div>
        {payment.method !== 'TRANSFER' && (
          <div
            className="p2-number-pad"
            role="group"
            aria-label={`ปุ่มตัวเลข: ${payment.method === 'MIXED' && activeAmount === 'transfer' ? 'ยอดโอน' : 'รับเงินสด'}`}
          >
            {['7', '8', '9', 'backspace', '4', '5', '6', 'clear', '1', '2', '3', '.', '0'].map(
              (key) => (
                <button
                  key={key}
                  type="button"
                  className={key === '0' ? 'p2-number-pad-zero' : ''}
                  aria-label={
                    key === 'backspace' ? 'ลบตัวเลขท้ายสุด' : key === 'clear' ? 'ล้างยอด' : key
                  }
                  onClick={() => enterAmount(key)}
                >
                  {key === 'backspace' ? '⌫ ลบ' : key === 'clear' ? 'ล้าง' : key}
                </button>
              ),
            )}
          </div>
        )}
        {payment.method !== 'CASH' && <p className="p2-help">ตรวจยอดเงินโอนเข้าจริงก่อนยืนยัน</p>}
      </fieldset>
    </form>
  );
}
