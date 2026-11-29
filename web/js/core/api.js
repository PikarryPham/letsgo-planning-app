// Fetch wrapper for /api. Throws ApiError with { status, code, message, fields, current }.
//
// Offline write queue (opt-in, AC-FR-19 / AC-MO-15 / AC-CL-13 / AC-PU-11):
//   api.post|patch|put|del(path, body, { queue: { label, meta } })   or   api.send(method, path, body, { queue })
//   → server answer as usual when it gets through;
//   → { queued: true, entry } when the network failed (or 5xx/429): the write waits in the outbox
//     (web/js/core/outbox.js) and is re-sent in order on the next load, on 'online', or after any successful request;
//   → throws ApiError for a server rejection (4xx): the caller reverts its optimistic change and shows the reason.
// Queued writes carry an Idempotency-Key header (= outbox entry id) so a replay never creates a duplicate.
import { createOutbox, isRetryable } from './outbox.js';

export class ApiError extends Error {
  constructor(status, body) {
    const e = (body && body.error) || {};
    super(e.message || `Yêu cầu thất bại (${status})`);
    this.status = status;
    this.code = e.code;
    this.fields = e.fields || {};
    this.current = e.current; // present on 409 conflicts: the latest server row
  }
}

const OFFLINE = 'Có vẻ bạn đang ngoại tuyến. Thay đổi chưa được lưu.';
const SEND_TIMEOUT_MS = 20000;

/** One HTTP round trip. Resolves { status, ok, data }; rejects only on a network failure / timeout. */
async function transport(method, path, body, { headers = {}, timeout = 0 } = {}) {
  const opts = { method, headers: { 'X-Requested-With': 'travelplan', ...headers }, credentials: 'same-origin' };
  if (body !== undefined && body !== null) { opts.headers['Content-Type'] = 'application/json'; opts.body = JSON.stringify(body); }
  let timer = null;
  if (timeout && typeof AbortController !== 'undefined') {
    const ctrl = new AbortController();
    opts.signal = ctrl.signal;
    timer = setTimeout(() => ctrl.abort(), timeout);
  }
  try {
    const res = await fetch('/api' + path, opts);
    const text = await res.text();
    let data = null;
    try { data = text ? JSON.parse(text) : null; } catch { data = null; }
    return { status: res.status, ok: res.ok, data };
  } finally {
    if (timer) clearTimeout(timer);
  }
}

function browserStorage() {
  try { return typeof localStorage !== 'undefined' && localStorage ? localStorage : null; } catch { return null; }
}

const signedOut = () => { if (typeof window !== 'undefined') window.dispatchEvent(new CustomEvent('tp:signed-out')); };

export const outbox = createOutbox({
  storage: browserStorage(),
  send: (e) => transport(e.method, e.path, e.body, { headers: { 'Idempotency-Key': e.id }, timeout: SEND_TIMEOUT_MS }),
  isOnline: () => typeof navigator === 'undefined' || navigator.onLine !== false,
});

async function call(method, path, body, opts = {}) {
  if (opts.queue && outbox.user && method !== 'GET') return queued(method, path, body, opts.queue);
  let res;
  try { res = await transport(method, path, body); } catch { throw new ApiError(0, { error: { message: OFFLINE } }); }
  if (!res.ok) {
    if (res.status === 401 && !path.startsWith('/auth/')) signedOut();
    throw new ApiError(res.status, res.data);
  }
  // A request got through: we are online, so send whatever waits (in the background).
  if (outbox.user && !outbox.flushing && outbox.count()) outbox.flush();
  return res.data;
}

async function queued(method, path, body, q) {
  const entry = outbox.make({ method, path, body, label: q.label || '', meta: q.meta || null });
  // Older writes wait: never overtake them (strict order). Also skip the attempt when the browser knows it is offline.
  if (outbox.count() || !outbox.online()) {
    outbox.add(entry);
    if (outbox.online()) outbox.flush();
    return { queued: true, entry };
  }
  let res;
  try { res = await transport(method, path, body, { headers: { 'Idempotency-Key': entry.id }, timeout: SEND_TIMEOUT_MS }); } catch {
    outbox.add(entry);
    return { queued: true, entry };
  }
  if (res.ok) return res.data;
  if (res.status === 401) { signedOut(); throw new ApiError(401, res.data); }
  if (isRetryable(res.status)) { outbox.add(entry); return { queued: true, entry }; }
  throw new ApiError(res.status, res.data);
}

/** True for the `{ queued: true }` answer of a queued write. */
export const isQueued = (r) => !!(r && r.queued === true);

export const api = {
  get: (p) => call('GET', p),
  post: (p, b = {}, o) => call('POST', p, b, o),
  patch: (p, b = {}, o) => call('PATCH', p, b, o),
  put: (p, b = {}, o) => call('PUT', p, b, o),
  del: (p, b = {}, o) => call('DELETE', p, b, o),
  send: (method, p, b = {}, o) => call(method, p, b, o),
};
