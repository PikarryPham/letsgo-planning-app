// Outbox: a persistent FIFO of writes that could not reach the server (offline, network error, 5xx/429).
// Scoped per signed-in user (one storage key per user id; every entry also carries its trip id).
// Pure module: storage and the network send are injected, so it runs in Node tests too.
//
//   const ob = createOutbox({ storage, send, isOnline })
//   ob.setUser(userId)                       // entries are read/written for this user only
//   ob.make({ method, path, body, label, meta }) → entry (not stored yet)
//   ob.add(entry) · ob.remove(id) · ob.clear(userId?) · ob.list({ tripId, userId }) · ob.count({ tripId, userId })
//   ob.flush() → Promise<{ sent, dropped, left, stopped }>   strictly in order; stops at the first network failure
//   ob.on(fn) → unsubscribe; events: change · sent{entry,data} · dropped{entry,status,message} · flushed{sent,dropped,left,stopped}
//
// Replay rule (ADR-0003 + reference): 2xx → sent; network error / 408 / 425 / 429 / 5xx → keep and stop;
// 401 → keep and stop (sign in again); any other 4xx (400/403/404/409/413/422…) → drop, reported once.

export const OUTBOX_KEY = 'tp-outbox-v1:';

/** True when a failed send should stay queued (and the flush stop). status 0 = network failure. */
export const isRetryable = (status) => status === 0 || status === 408 || status === 425 || status === 429 || status >= 500;

/** "/trips/<id>/…" → "<id>" (null for non-trip paths). */
export const tripOfPath = (path) => { const m = /^\/trips\/([A-Za-z0-9_-]+)/.exec(path || ''); return m ? m[1] : null; };

function randomId() {
  const c = globalThis.crypto;
  if (c && typeof c.randomUUID === 'function') return c.randomUUID();
  let s = '';
  for (let i = 0; i < 32; i++) s += Math.floor(Math.random() * 16).toString(16);
  return s;
}

export function createOutbox({ storage = null, send, isOnline = () => true, now = () => Date.now(), newId = randomId } = {}) {
  let user = null;
  let degraded = !storage;       // storage unusable → memory only (until reload)
  const mem = new Map();          // userId → entries (mirror; the only copy when degraded)
  const listeners = new Set();
  let flushing = null;

  const keyOf = (u) => OUTBOX_KEY + u;
  const emit = (type, detail = {}) => listeners.forEach((fn) => { try { fn({ type, ...detail }); } catch { /* a listener must not break the queue */ } });

  function read(u) {
    if (!u) return [];
    if (!degraded) {
      try {
        const s = storage.getItem(keyOf(u));
        const list = s ? JSON.parse(s) : [];
        const ok = Array.isArray(list) ? list : [];
        mem.set(u, ok);
        return ok.slice();
      } catch { degraded = true; }
    }
    return (mem.get(u) || []).slice();
  }

  function write(u, list) {
    if (!u) return;
    mem.set(u, list.slice());
    if (degraded) return;
    try {
      if (list.length) storage.setItem(keyOf(u), JSON.stringify(list)); else storage.removeItem(keyOf(u));
    } catch { degraded = true; }
  }

  const ob = {
    get user() { return user; },
    get flushing() { return !!flushing; },
    /** Memory-only (storage blocked or full): the queue is lost when the tab closes. */
    get degraded() { return degraded; },
    online: () => { try { return isOnline() !== false; } catch { return true; } },

    setUser(id) {
      const next = id || null;
      if (next === user) return;
      user = next;
      emit('change');
    },

    make({ method, path, body, label = '', meta = null }) {
      return { id: newId(), userId: user, tripId: tripOfPath(path), method, path, body: body === undefined ? null : body, label, meta, createdAt: new Date(now()).toISOString(), attempts: 0, lastError: null };
    },

    add(entry) {
      const u = entry.userId || user;
      if (!u) throw new Error('outbox: no signed-in user');
      const list = read(u);
      list.push({ ...entry, userId: u });
      write(u, list);
      emit('change');
      return entry;
    },

    remove(id, u = user) {
      const list = read(u);
      const next = list.filter((e) => e.id !== id);
      if (next.length !== list.length) { write(u, next); emit('change'); }
    },

    update(id, patch, u = user) {
      const list = read(u);
      const i = list.findIndex((e) => e.id === id);
      if (i < 0) return;
      list[i] = { ...list[i], ...patch };
      write(u, list);
    },

    list({ tripId = null, userId = user } = {}) {
      const all = read(userId);
      return tripId ? all.filter((e) => e.tripId === tripId) : all;
    },

    count(opts) { return ob.list(opts).length; },

    /** Pending entries of one kind (meta.kind) in a trip — views lay these over the server data. */
    pending(tripId, kind) { return ob.list({ tripId }).filter((e) => e.meta && e.meta.kind === kind); },

    clear(u = user) {
      if (!u) return;
      mem.delete(u);
      if (!degraded) { try { storage.removeItem(keyOf(u)); } catch { degraded = true; } }
      emit('change');
    },

    /** Another tab changed the queue (window 'storage' event): tell listeners to re-read. */
    notify() { emit('change'); },

    on(fn) { listeners.add(fn); return () => listeners.delete(fn); },

    flush() {
      if (flushing) return flushing;
      flushing = (async () => {
        const u = user;
        let sent = 0; let dropped = 0; let stopped = null;
        if (u && typeof send === 'function') {
          for (let guard = 0; guard < 1000; guard++) {
            if (user !== u) { stopped = 'user'; break; }
            const head = read(u)[0];
            if (!head) break;
            let res;
            try { res = await send(head); } catch (e) { res = { status: 0, data: null, error: e }; }
            const status = res && typeof res.status === 'number' ? res.status : 0;
            const okStatuses = (head.meta && head.meta.okStatuses) || [];
            if ((status >= 200 && status < 300) || okStatuses.includes(status)) {
              ob.remove(head.id, u);
              sent += 1;
              emit('sent', { entry: head, data: res.data });
              continue;
            }
            const message = (res && res.data && res.data.error && res.data.error.message) || (status ? `Yêu cầu thất bại (${status})` : 'Không có kết nối');
            if (status === 401 || isRetryable(status)) {
              ob.update(head.id, { attempts: (head.attempts || 0) + 1, lastError: message, lastTriedAt: new Date(now()).toISOString() }, u);
              stopped = status === 401 ? 'auth' : status ? 'server' : 'offline';
              break;
            }
            ob.remove(head.id, u);
            dropped += 1;
            emit('dropped', { entry: head, status, message });
          }
        }
        const left = ob.count({ userId: u });
        emit('flushed', { sent, dropped, left, stopped });
        return { sent, dropped, left, stopped };
      })().finally(() => { flushing = null; });
      return flushing;
    },
  };
  return ob;
}
