import { receiptLines } from './bill-summary.js';

export const shop = {
  name: '8 เซียนราชาหมูกระทะ สาขาติวานนท์',
  address: '8/37 ถนนติวานนท์ ปากเกร็ด นนทบุรี 11120',
  phone: 'โทร 0923363626',
  logo: new URL('./assets/receipt-logo.png', import.meta.url).href,
};
export const receiptMoney = (n) =>
  (n / 100).toLocaleString('th-TH', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
export function receiptDocument(bill, printedAt = new Date()) {
  const entry = bill.status === 'OPEN';
  const packages = bill.items.filter((item) => item.kind === 'MAIN');
  const items = receiptLines(entry ? packages : bill.items);
  const totalSatang = entry
    ? items.reduce((sum, item) => sum + item.quantity * item.priceSatang, 0)
    : bill.totalSatang;
  const payments = [];
  if (!entry) {
    payments.push({
      label: 'การชำระ',
      value:
        { CASH: 'เงินสด', TRANSFER: 'เงินโอน', MIXED: 'เงินสด + เงินโอน' }[bill.paymentMethod] ||
        'ชำระแล้ว',
    });
    if (bill.paymentMethod === 'MIXED')
      payments.push({ label: 'เงินโอน', value: receiptMoney(bill.transferSatang || 0) });
    if (bill.paymentMethod === 'CASH' || bill.paymentMethod === 'MIXED') {
      payments.push({
        label: 'รับเงินสด',
        value: receiptMoney((bill.receivedSatang || 0) - (bill.transferSatang || 0)),
      });
      payments.push({ label: 'เงินทอน', value: receiptMoney(bill.changeSatang || 0) });
    } else
      payments.push({ label: 'ชำระเดิม', value: receiptMoney(bill.receivedSatang ?? totalSatang) });
    for (const adjustment of bill.adjustments || []) {
      payments.push({
        label: `${adjustment.differenceSatang < 0 ? 'คืนเงิน' : 'รับเพิ่ม'} (${adjustment.settlement === 'CASH' ? 'เงินสด' : 'โอน'})`,
        value: receiptMoney(Math.abs(adjustment.differenceSatang)),
      });
    }
  }
  return {
    mode: entry ? 'ENTRY' : 'RECEIPT',
    title: entry ? 'ใบเปิดโต๊ะ / แพ็กเกจ' : 'ใบเสร็จรับเงิน',
    shop,
    tableLabel: bill.tableLabel,
    guests: packages.reduce((sum, item) => sum + item.quantity, 0),
    staff: '8SIAN',
    printedAt: printedAt.toLocaleString('th-TH', {
      timeZone: 'Asia/Bangkok',
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: false,
    }),
    items: items.map((item) => ({
      ...item,
      amount: receiptMoney(item.priceSatang * item.quantity),
    })),
    totalSatang,
    total: receiptMoney(totalSatang),
    totalLabel: entry ? 'ค่าแพ็กเกจ' : 'ยอดชำระ',
    payments,
    footer: entry ? 'เมนูเพิ่มเติมคิดเงินเมื่อชำระที่เคาน์เตอร์' : 'ขอบพระคุณที่มาอุดหนุน',
  };
}
