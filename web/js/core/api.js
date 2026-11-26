// Fetch wrapper for /api. Throws ApiError with { status, code, message, fields, current }.

export class ApiError extends Error {
  constructor(status, body) {
    const e = (body && body.error) || {};
    super(e.message || `Request failed (${status})`);
    this.status = status;
    this.code = e.code;
    this.fields = e.fields || {};
    this.current = e.current; // present on 409 conflicts: the latest server row
  }
}

async function call(method, path, body) {
  const opts = { method, headers: { 'X-Requested-With': 'travelplan' }, credentials: 'same-origin' };
  if (body !== undefined) { opts.headers['Content-Type'] = 'application/json'; opts.body = JSON.stringify(body); }
  let res;
  try { res = await fetch('/api' + path, opts); } catch { throw new ApiError(0, { error: { message: 'You appear to be offline. Changes were not saved.' } }); }
  const text = await res.text();
  let data = null;
  try { data = text ? JSON.parse(text) : null; } catch { data = null; }
  if (!res.ok) {
    if (res.status === 401 && !path.startsWith('/auth/')) window.dispatchEvent(new CustomEvent('tp:signed-out'));
    throw new ApiError(res.status, data);
  }
  return data;
}

export const api = {
  get: (p) => call('GET', p),
  post: (p, b = {}) => call('POST', p, b),
  patch: (p, b = {}) => call('PATCH', p, b),
  put: (p, b = {}) => call('PUT', p, b),
  del: (p, b = {}) => call('DELETE', p, b),
};
