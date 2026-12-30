import { request } from '../../lib/api.js';

async function ownerRequest(path, options) {
  try {
    return await request(`/api/admin${path}`, options);
  } catch (error) {
    if (error.status === 401) window.dispatchEvent(new Event('pos2-owner-session-expired'));
    throw error;
  }
}
export const ownerApi = (path, method = 'GET', body) =>
  ownerRequest(path, {
    method,
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });
export const catalogApi = (path, method, body) => ownerApi(`/pos2${path}`, method, body);
export const uploadCatalogImage = (id, image) =>
  ownerRequest(`/pos2/catalog/${id}/image`, {
    method: 'PUT',
    headers: { 'Content-Type': image.type },
    signal: AbortSignal.timeout(60000),
    body: image,
  });
