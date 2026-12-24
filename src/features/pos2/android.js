export const isAndroid =
  typeof window !== 'undefined' && typeof window.Pos2Native?.postMessage === 'function';
const pending = new Map();
let sequence = 0;
if (isAndroid) {
  window.__pos2NativeResult = (id, result) => {
    const job = pending.get(id);
    if (!job) return;
    pending.delete(id);
    clearTimeout(job.timer);
    result.ok
      ? job.resolve(result.value)
      : job.reject(new Error(result.error || 'ดำเนินการไม่สำเร็จ'));
  };
}
export function android(action, input = {}) {
  if (!isAndroid) return Promise.reject(new Error('ใช้ได้เฉพาะแอป POS V2 Android'));
  return new Promise((resolve, reject) => {
    const id = ++sequence;
    const timer = setTimeout(
      () => {
        pending.delete(id);
        reject(
          new Error(
            action === 'api'
              ? 'เชื่อมต่อช้าเกินไป กรุณาตรวจผลรายการเดิม'
              : 'อุปกรณ์ตอบกลับช้า อาจดำเนินการไปแล้ว กรุณาตรวจผลก่อนลองใหม่',
          ),
        );
      },
      action === 'api' ? 35000 : 330000,
    );
    pending.set(id, { resolve, reject, timer });
    try {
      window.Pos2Native.postMessage(JSON.stringify({ id, action, input }));
    } catch (error) {
      clearTimeout(timer);
      pending.delete(id);
      reject(error);
    }
  });
}
export const appLink = (page) => (isAndroid ? `#${page}` : `/pos-v2/${page}`);
export const publicOrderUrl = (token) =>
  new URL(
    `/pos-v2/order/${token}`,
    import.meta.env.VITE_POS2_PUBLIC_URL ||
      (isAndroid ? 'https://8sianracha.com' : window.location.origin),
  ).href;

// WebViews predating crypto.randomUUID still provide secure getRandomValues.
export function operationKey() {
  if (typeof crypto.randomUUID === 'function') return crypto.randomUUID();
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  bytes[6] = (bytes[6] & 15) | 64;
  bytes[8] = (bytes[8] & 63) | 128;
  const hex = Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}
