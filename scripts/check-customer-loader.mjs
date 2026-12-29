import test from 'node:test';
import assert from 'node:assert/strict';
import { createCustomerLoader } from '../src/features/pos2/customer-loader.js';

const flush = async () => {
  for (let i = 0; i < 8; i++) await Promise.resolve();
};
function clock() {
  let time = 0,
    sequence = 0;
  const tasks = new Map();
  return {
    options: {
      now: () => time,
      schedule: (fn, delay) => {
        const id = ++sequence;
        tasks.set(id, { fn, at: time + delay });
        return id;
      },
      cancel: (id) => tasks.delete(id),
    },
    async advance(ms) {
      const end = time + ms;
      while (true) {
        const next = [...tasks].sort((a, b) => a[1].at - b[1].at)[0];
        if (!next || next[1].at > end) break;
        time = next[1].at;
        tasks.delete(next[0]);
        next[1].fn();
        await flush();
      }
      time = end;
      await flush();
    },
  };
}
test('refresh/SSE bursts merge into one read and obey minimum spacing', async () => {
  const timer = clock();
  let calls = 0;
  const loader = createCustomerLoader(async () => ++calls, timer.options);
  const first = Array.from({ length: 50 }, () => loader.request());
  await timer.advance(0);
  assert.deepEqual(await Promise.all(first), Array(50).fill(1));
  const next = Array.from({ length: 50 }, () => loader.request());
  await timer.advance(1499);
  assert.equal(calls, 1);
  await timer.advance(1);
  assert.deepEqual(await Promise.all(next), Array(50).fill(2));
  loader.dispose();
});
test('reads never overlap and an event during a read gets one fresh follow-up', async () => {
  const timer = clock();
  let finish,
    calls = 0;
  const loader = createCustomerLoader(() => {
    calls++;
    return calls === 1
      ? new Promise((resolve) => {
          finish = resolve;
        })
      : Promise.resolve('fresh');
  }, timer.options);
  const first = loader.request();
  await timer.advance(0);
  const next = Array.from({ length: 20 }, () => loader.request());
  await timer.advance(3000);
  assert.equal(calls, 1);
  finish('initial');
  await flush();
  await timer.advance(0);
  assert.equal(await first, 'initial');
  assert.deepEqual(await Promise.all(next), Array(20).fill('fresh'));
  assert.equal(calls, 2);
  loader.dispose();
});
test('429 Retry-After delays queued refreshes and disposal cancels them', async () => {
  const timer = clock();
  let calls = 0;
  const loader = createCustomerLoader(async () => {
    if (++calls === 1) throw Object.assign(new Error('wait'), { status: 429, retryAfter: 5 });
    return 'ok';
  }, timer.options);
  const failure = loader.request().catch((error) => error.status);
  await timer.advance(0);
  assert.equal(await failure, 429);
  const next = loader.request();
  await timer.advance(4999);
  assert.equal(calls, 1);
  await timer.advance(1);
  assert.equal(await next, 'ok');
  const cancelled = loader.request();
  loader.dispose();
  await timer.advance(10000);
  assert.equal(await cancelled, null);
  assert.equal(calls, 2);
});
