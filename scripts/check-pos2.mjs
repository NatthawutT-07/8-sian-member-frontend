import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { createServer } from 'vite';
const server = await createServer({
  root: fileURLToPath(new URL('..', import.meta.url)),
  server: { middlewareMode: true, hmr: false },
  appType: 'custom',
  optimizeDeps: { noDiscovery: true, include: [] },
});
try {
  const { paymentPayload, paymentPreview } = await server.ssrLoadModule(
    '/src/features/pos2/payment.js',
  );
  const { receiptLines } = await server.ssrLoadModule('/src/features/pos2/bill-summary.js');
  const { receiptDocument } = await server.ssrLoadModule('/src/features/pos2/receipt-document.js');
  const { claimAutomaticPrint, automaticPrintFor } = await server.ssrLoadModule(
    '/src/features/pos2/automatic-print.js',
  );
  const store = new Map();
  const storage = {
    getItem: (key) => store.get(key) || null,
    setItem: (key, value) => store.set(key, value),
  };
  assert.equal(claimAutomaticPrint(storage, 'once'), true);
  assert.equal(claimAutomaticPrint(storage, 'once'), false);
  const unavailableStorage = { getItem() { throw new Error('Storage blocked'); } };
  assert.equal(claimAutomaticPrint(unavailableStorage, 'blocked-storage'), true);
  assert.equal(claimAutomaticPrint(unavailableStorage, 'blocked-storage'), false);
  assert.equal(claimAutomaticPrint(undefined, 'missing-storage'), true);
  assert.equal(claimAutomaticPrint(undefined, 'missing-storage'), false);
  const corruptStorage = { getItem: () => '{broken', setItem() {} };
  assert.equal(claimAutomaticPrint(corruptStorage, 'corrupt-storage'), true);
  assert.equal(claimAutomaticPrint(corruptStorage, 'corrupt-storage'), false);
  const fullStorage = { getItem: () => '[]', setItem() { throw new Error('Quota exceeded'); } };
  assert.equal(claimAutomaticPrint(fullStorage, 'full-storage'), true);
  assert.equal(claimAutomaticPrint(fullStorage, 'full-storage'), false);
  assert.equal(automaticPrintFor({ path: '/bills', body: { key: 'open' } }), 'open');
  assert.equal(
    automaticPrintFor({
      path: '/bills/20000000-0000-4000-8000-000000000001/pay',
      body: { key: 'paid' },
    }),
    'paid',
  );
  assert.equal(
    automaticPrintFor({
      path: '/bills/20000000-0000-4000-8000-000000000001/items',
      body: { key: 'add' },
    }),
    null,
  );
  const receiptBill = {
    id: 'bill',
    status: 'OPEN',
    tableLabel: '5',
    items: [
      { itemId: 'main', name: 'Package', kind: 'MAIN', priceSatang: 19900, quantity: 3 },
      { itemId: 'paid', name: 'Paid food', kind: 'ADDON', priceSatang: 5900, quantity: 2 },
      { itemId: 'free', name: 'Included food', kind: 'ADDON', priceSatang: 0, quantity: 2 },
    ],
    totalSatang: 71500,
  };
  const entryDocument = receiptDocument(receiptBill);
  assert.equal(entryDocument.mode, 'ENTRY');
  assert.equal('number' in entryDocument, false);
  assert.equal(entryDocument.totalSatang, 59700);
  assert.equal(entryDocument.items.length, 1);
  const paidDocument = receiptDocument({
    ...receiptBill,
    status: 'PAID',
    paymentMethod: 'MIXED',
    receivedSatang: 80000,
    transferSatang: 30000,
    changeSatang: 8500,
  });
  assert.equal(paidDocument.mode, 'RECEIPT');
  assert.equal('number' in paidDocument, false);
  assert.equal(paidDocument.totalSatang, 71500);
  assert.equal(paidDocument.items.length, 2);
  assert.ok(paidDocument.payments.some((line) => line.value === '500.00'));
  assert.ok(paidDocument.payments.some((line) => line.value === '85.00'));
  const correctedPaid = receiptDocument({
    ...receiptBill,
    status: 'PAID',
    paymentMethod: 'TRANSFER',
    receivedSatang: 71500,
    totalSatang: 51600,
    adjustments: [{ differenceSatang: -19900, settlement: 'TRANSFER' }],
  });
  assert.ok(
    correctedPaid.payments.some((line) => line.label === 'ชำระเดิม' && line.value === '715.00'),
  );
  assert.ok(
    correctedPaid.payments.some(
      (line) => line.label.includes('คืนเงิน') && line.value === '199.00',
    ),
  );
  assert.equal(correctedPaid.totalSatang, 51600);
  const { addonGroups } = await server.ssrLoadModule('/src/features/pos2/catalog-groups.js');
  const groupedItems = [
    {
      id: 'free',
      name: 'Included',
      kind: 'ADDON',
      active: true,
      priceSatang: 0,
      category: {
        id: 'included',
        name: 'Included',
        billingMode: 'FREE',
        active: true,
        sortOrder: 1,
        parentMainItemId: 'pork',
      },
    },
    {
      id: 'drink',
      name: 'Drink',
      kind: 'ADDON',
      active: true,
      priceSatang: 2500,
      category: {
        id: 'drinks',
        name: 'Drinks',
        billingMode: 'PAID',
        active: true,
        sortOrder: 2,
        parentMainItemId: null,
      },
    },
  ];
  assert.deepEqual(
    addonGroups(groupedItems, ['sea']).map((group) => group.id),
    ['drinks'],
  );
  assert.deepEqual(
    addonGroups(groupedItems, ['pork']).map((group) => group.id),
    ['included', 'drinks'],
  );
  assert.equal(receiptLines([{ kind: 'ADDON', priceSatang: 0, quantity: 3 }]).length, 0);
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
