import { request } from '../../lib/api.js';

export async function ownerApi(path, method = 'GET', body) {
  try {
    return await request(`/api/admin${path}`, {
      method,
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    });
  } catch (error) {
    if (error.status === 401) window.dispatchEvent(new Event('pos2-owner-session-expired'));
    throw error;
  }
}
export const catalogApi = (path, method, body) => ownerApi(`/pos2${path}`, method, body);
