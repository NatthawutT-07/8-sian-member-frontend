const API = (import.meta.env.VITE_API_URL || '').replace(/\/$/, '');
export const lineLoginUrl = `${API}/api/auth/line`;
export const apiAssetUrl = (path) => (path ? `${API}${path}` : '');
export async function request(path, options = {}) {
  let response;
  try {
    response = await fetch(`${API}${path}`, {
      ...options,
      credentials: 'include',
      cache: 'no-store',
      headers: { 'Content-Type': 'application/json', ...options.headers },
      signal: options.signal ?? AbortSignal.timeout(15000),
    });
  } catch (error) {
    if (error.name === 'TimeoutError') throw new Error('หมดเวลารอการตอบกลับจากระบบ กรุณาลองใหม่');
    throw new Error('เชื่อมต่อระบบไม่สำเร็จ กรุณาตรวจสอบการเชื่อมต่อแล้วลองใหม่');
  }
  const data = await response.json().catch(() => null);
  if (response.ok && !data) throw new Error('ระบบส่งข้อมูลกลับมาไม่ครบ กรุณาโหลดใหม่');
  if (!response.ok) {
    const error = new Error(data?.message || (response.status === 413
      ? 'เซิร์ฟเวอร์ปฏิเสธข้อมูลเพราะขนาดเกินกำหนด (HTTP 413)'
      : `ไม่สามารถทำรายการได้ (HTTP ${response.status})`));
    error.status = response.status;
    if (response.status === 429) {
      const seconds = Number(response.headers.get('Retry-After'));
      error.retryAfter =
        Number.isFinite(seconds) && seconds > 0 ? Math.min(Math.ceil(seconds), 900) : 60;
    }
    throw error;
  }
  return data;
}
