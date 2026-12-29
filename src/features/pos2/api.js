import { android, isAndroid } from './android.js';

const baseUrl = (import.meta.env.VITE_API_URL || '').replace(/\/+$/, '');

export function watchOrder(token, onChange) {
  const source = new EventSource(`${baseUrl}/api/pos2/order/${token}/events`, {
    withCredentials: true,
  });
  source.addEventListener('changed', onChange);
  return () => source.close();
}

export async function api(path, method = 'GET', body) {
  if (isAndroid) {
    const result = await android('api', { route: path.replace(/^\//, ''), method, body });
    if (!result.ok) {
      if (result.status === 401) window.dispatchEvent(new Event('pos2-session-expired'));
      const error = new Error(result.data?.message || 'ทำรายการไม่สำเร็จ');
      error.status = result.status;
      throw error;
    }
    return result.data;
  }
  let response;
  try {
    response = await fetch(`${baseUrl}/api/pos2${path}`, {
      method,
      credentials: 'include',
      cache: 'no-store',
      headers: { 'Content-Type': 'application/json' },
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: AbortSignal.timeout(15000),
    });
  } catch {
    throw new Error('เชื่อมต่อไม่สำเร็จ กรุณาลองอีกครั้ง');
  }
  const data = await response.json();
  if (!response.ok) {
    if (response.status === 401) window.dispatchEvent(new Event('pos2-session-expired'));
    const error = new Error(data.message || 'ทำรายการไม่สำเร็จ');
    error.status = response.status;
    error.retryAfter = Number(data.retryAfter || response.headers.get('Retry-After')) || 0;
    throw error;
  }
  return data;
}

export const money = (satang) =>
  new Intl.NumberFormat('th-TH', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(satang / 100);
export const sum = (items, kind) =>
  items
    .filter((i) => !kind || i.kind === kind)
    .reduce((total, i) => total + i.priceSatang * i.quantity, 0);
export const statusName = {
  NEW: 'รอรับออเดอร์',
  PREPARING: 'กำลังจัดเตรียม',
  DONE: 'จัดเตรียมแล้ว',
  CANCELLED: 'ยกเลิกแล้ว',
};
export function bahtToSatang(value) {
  if (!/^\d+(\.\d{1,2})?$/.test(String(value)))
    throw new Error('กรอกราคาเป็นบาท ทศนิยมไม่เกิน 2 ตำแหน่ง');
  const [whole, fraction = ''] = String(value).split('.');
  const result = Number(whole) * 100 + Number(fraction.padEnd(2, '0'));
  if (!Number.isSafeInteger(result) || result > 100000000)
    throw new Error('จำนวนเงินเกินขอบเขตที่รองรับ');
  return result;
}
