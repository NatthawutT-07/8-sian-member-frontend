export async function readApiResponse(response) {
  let data;
  try {
    data = await response.json();
  } catch {
    const error = new Error(
      response.ok
        ? 'ข้อมูลตอบกลับจากระบบไม่ถูกต้อง กรุณาลองใหม่อีกครั้ง'
        : 'เชื่อมต่อระบบ POS V2 ไม่สำเร็จ กรุณาตรวจสอบการเชื่อมต่อหรือติดต่อผู้ดูแลระบบ',
    );
    error.status = response.status;
    throw error;
  }
  if (!response.ok) {
    const error = new Error(data?.message || 'ทำรายการไม่สำเร็จ');
    error.status = response.status;
    error.code = data?.code;
    error.retryAfter = Number(data?.retryAfter || response.headers.get('Retry-After')) || 0;
    throw error;
  }
  return data;
}
