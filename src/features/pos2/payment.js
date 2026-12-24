import { bahtToSatang } from './api.js';

function amount(value) {
  try {
    return bahtToSatang(value);
  } catch {
    return null;
  }
}
export function paymentPreview(total, payment) {
  const method = payment?.method;
  const transfer =
    method === 'TRANSFER' ? total : method === 'MIXED' ? amount(payment.transfer) : 0;
  const cash = method === 'TRANSFER' ? 0 : amount(payment?.received);
  const cashDue = Math.max(0, total - (transfer ?? 0));
  const received = (transfer ?? 0) + (cash ?? 0);
  const validTransfer = method === 'MIXED' ? transfer > 0 && transfer < total : transfer !== null;
  return {
    transfer,
    cash,
    cashDue,
    received,
    change: Math.max(0, (cash ?? 0) - cashDue),
    valid:
      ['CASH', 'TRANSFER', 'MIXED'].includes(method) &&
      validTransfer &&
      cash !== null &&
      cash >= cashDue &&
      received <= 100000000,
  };
}
export function paymentPayload(total, payment) {
  const preview = paymentPreview(total, payment);
  if (!preview.valid) throw new Error('กรุณาตรวจยอดเงินสดและยอดโอนให้ครบตามยอดบิล');
  return {
    method: payment.method,
    transferSatang: preview.transfer,
    receivedSatang: preview.received,
  };
}
