import test from 'node:test';
import assert from 'node:assert/strict';
import { readApiResponse } from '../src/features/pos2/api-response.js';

test('POS2 API reader handles proxy errors, malformed JSON, and structured errors', async () => {
  for (const body of ['', '<html>Bad gateway</html>']) {
    await assert.rejects(readApiResponse(new Response(body, { status: 502 })), (error) =>
      error.status === 502 && !error.message.includes('JSON'));
  }
  await assert.rejects(readApiResponse(new Response('invalid')), { status: 200 });
  await assert.rejects(readApiResponse(Response.json({ message: 'login required' }, { status: 401 })),
    { status: 401, message: 'login required' });
  await assert.rejects(readApiResponse(Response.json({ message: 'not ready', code: 'POS2_SCHEMA_NOT_READY' }, { status: 503 })),
    { status: 503, code: 'POS2_SCHEMA_NOT_READY', message: 'not ready' });
  await assert.rejects(readApiResponse(Response.json({}, { status: 429, headers: { 'Retry-After': '30' } })),
    { status: 429, retryAfter: 30 });
  assert.deepEqual(await readApiResponse(Response.json({ bills: [] })), { bills: [] });
});
