// Session + current-trip state, and near-real-time sync by polling the trip revision.
// When another member changes the trip, `revision` moves → listeners re-fetch their data.
import { api, outbox } from './api.js';

const listeners = new Set();
export const state = { user: null, trip: null, view: null, summary: null };

export const on = (fn) => { listeners.add(fn); return () => listeners.delete(fn); };
const emit = (type, detail) => listeners.forEach((fn) => fn(type, detail));

export async function loadUser() {
  const r = await api.get('/auth/me');
  state.user = r.user;
  outbox.setUser(state.user ? state.user.id : null); // the offline queue (outbox) is scoped per user
  return state.user;
}

/** Load (or reload) the trip header view: trip, role, me, people, members, fx, summary. */
export async function loadTrip(tripId) {
  const [view, summary] = await Promise.all([api.get(`/trips/${tripId}`), api.get(`/trips/${tripId}/summary`).catch(() => null)]);
  state.view = view;
  state.trip = view.trip;
  state.summary = summary;
  lastRevision = view.trip.revision;
  emit('trip', view);
  return view;
}

let timer = null;
let lastRevision = null;
let busy = false;
const POLL_MS = 12000;

/** Start polling. A change by anyone (including this tab) → reload header + notify views. */
export function watchTrip(tripId) {
  stopWatching();
  const tick = async () => {
    if (document.hidden || busy || !state.trip || state.trip.id !== tripId) return;
    busy = true;
    try {
      const { revision } = await api.get(`/trips/${tripId}/revision`);
      if (revision !== lastRevision) await syncNow();
    } catch { /* offline: try again next tick */ } finally { busy = false; }
  };
  timer = setInterval(tick, POLL_MS);
  document.addEventListener('visibilitychange', tick);
  stopWatching.tick = tick;
}
export function stopWatching() {
  if (timer) clearInterval(timer);
  timer = null;
  if (stopWatching.tick) document.removeEventListener('visibilitychange', stopWatching.tick);
}

/** Call after this tab saved something: refreshes header + current view immediately. Offline: no-op (polling retries). */
export async function syncNow() {
  if (!state.trip) return;
  try { await loadTrip(state.trip.id); } catch (e) { if (e && e.status === 0) return; throw e; }
  emit('changed', state.view);
}

/** Helpers for views. */
export const canEdit = () => !!state.view && (state.view.role === 'editor' || state.view.role === 'owner');
export const isOwner = () => !!state.view && state.view.role === 'owner';
export const tripPath = (sub = '') => `/trips/${state.trip.id}${sub}`;
export const personName = (id) => (state.view?.people.find((p) => p.id === id) || {}).name || '—';
export const personColor = (id) => (state.view?.people.find((p) => p.id === id) || {}).color || 0;
