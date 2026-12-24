import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { createServer } from 'vite';
const server = await createServer({
  root: fileURLToPath(new URL('..', import.meta.url)),
  server: { middlewareMode: true, hmr: false },
  appType: 'custom',
});
try {
  const { paymentPayload, paymentPreview } = await server.ssrLoadModule(
    '/src/features/pos2/payment.js',
  );
  const { receiptLines } = await server.ssrLoadModule('/src/features/pos2/bill-summary.js');
  assert.deepEqual(paymentPayload(57300, { method: 'CASH', received: '600' }), {
    method: 'CASH',
    transferSatang: 0,
    receivedSatang: 60000,
  });
  assert.deepEqual(paymentPayload(57300, { method: 'TRANSFER' }), {
    method: 'TRANSFER',
    transferSatang: 57300,
    receivedSatang: 57300,
  });
  assert.deepEqual(paymentPayload(57300, { method: 'MIXED', transfer: '300', received: '300' }), {
    method: 'MIXED',
    transferSatang: 30000,
    receivedSatang: 60000,
  });
  assert.equal(
    paymentPreview(57300, { method: 'MIXED', transfer: '300', received: '300' }).change,
    2700,
  );
  assert.deepEqual(paymentPayload(30, { method: 'MIXED', transfer: '0.10', received: '0.20' }), {
    method: 'MIXED',
    transferSatang: 10,
    receivedSatang: 30,
  });
  for (const payment of [
    { method: 'MIXED', transfer: '', received: '573' },
    { method: 'MIXED', transfer: '573', received: '0' },
    { method: 'MIXED', transfer: '300', received: '272.99' },
    { method: 'CASH', received: '1e3' },
    { method: 'CASH', received: '-1' },
  ])
    assert.equal(paymentPreview(57300, payment).valid, false);
  const items = [
    { itemId: 'a', name: 'หมูกระทะ', kind: 'MAIN', priceSatang: 19900, quantity: 1 },
    { itemId: 'a', name: 'หมูกระทะ', kind: 'MAIN', priceSatang: 19900, quantity: 2 },
    { itemId: 'a', name: 'หมูกระทะ', kind: 'MAIN', priceSatang: 20900, quantity: 1 },
    { itemId: 'b', name: 'ยำกุ้งสด', kind: 'ADDON', priceSatang: 5900, quantity: 2 },
  ];
  const original = JSON.stringify(items);
  const rows = receiptLines(items);
  assert.equal(rows.length, 3);
  assert.equal(rows[0].quantity, 3);
  assert.equal(rows[1].priceSatang, 20900);
  assert.equal(JSON.stringify(items), original);
  console.log(
    'PASS POS2 UI: tender payloads, cash change, exact satang decimals, invalid split rejection and unified receipt rows preserving historical prices.',
  );
} finally {
  await server.close();
}
