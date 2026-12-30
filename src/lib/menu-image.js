function encode(canvas, type, quality) {
  return new Promise((resolve) => canvas.toBlob(resolve, type, quality));
}

async function encodeThumbnail(canvas) {
  const maxBytes = 48 * 1024;
  // Browsers without WebP encoding may return PNG for a WebP request.
  let type = 'image/webp';
  for (const quality of [0.8, 0.68, 0.55]) {
    let photo = await encode(canvas, type, quality);
    if (photo?.type !== type && type === 'image/webp') {
      type = 'image/jpeg';
      photo = await encode(canvas, type, quality);
    }
    if (photo?.size && photo.size <= maxBytes) return photo;
  }
  const small = document.createElement('canvas');
  small.width = Math.max(1, Math.round(canvas.width / 2));
  small.height = Math.max(1, Math.round(canvas.height / 2));
  small.getContext('2d').drawImage(canvas, 0, 0, small.width, small.height);
  const photo = await encode(small, 'image/jpeg', 0.7);
  if (!photo?.size || photo.size > maxBytes)
    throw new Error('ย่อรูปไม่ได้ กรุณาเลือกไฟล์รูปใหม่');
  return photo;
}

export async function prepareMenuImage(file, { thumbnail = false } = {}) {
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type))
    throw new Error('กรุณาเลือกรูป JPG, PNG หรือ WebP');
  if (file.size > 15 * 1024 * 1024) throw new Error('กรุณาเลือกรูปต้นฉบับไม่เกิน 15 MB');
  const url = URL.createObjectURL(file);
  try {
    const image = new Image();
    image.src = url;
    try {
      await image.decode();
    } catch {
      throw new Error('เปิดรูปนี้ไม่ได้ กรุณาเลือกไฟล์รูปใหม่');
    }
    const maxEdge = thumbnail ? 480 : 1200;
    const scale = Math.min(1, maxEdge / Math.max(image.naturalWidth, image.naturalHeight));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
    canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
    const context = canvas.getContext('2d');
    context.fillStyle = '#ffffff';
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.drawImage(image, 0, 0, canvas.width, canvas.height);
    if (thumbnail) return await encodeThumbnail(canvas);
    const blob = await encode(canvas, 'image/jpeg', 0.85);
    if (!blob || blob.size > 2 * 1024 * 1024)
      throw new Error('รูปยังใหญ่เกินไป กรุณาเลือกรูปขนาดเล็กลง');
    return blob;
  } finally {
    URL.revokeObjectURL(url);
  }
}
