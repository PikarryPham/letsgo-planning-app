// "Your review" block — Confirm / Reject toggles (save at once) + comment (Save or Ctrl/⌘+Enter),
// then everyone else's review. Used by Timeline, Board, Stays and Checklist modals.
//
//   mountReview(el, { targetType, targetId, feedback, onSaved, label })
//     feedback: all feedback rows (any target) — the block filters its own
//     onSaved(row): called after a successful save (caller usually calls store.syncNow())
//     label: optional target title, shown in the offline queue ("Review: <label>")
// Offline (AC-FR-19 / AC-CL-13): a save that cannot reach the server is queued in the outbox and shown at once with
// "Saved in this browser only: it is sent on your next visit". A server rejection reverts to the last saved review.
import { html, render } from '../core/html.js';
import { api, outbox, isQueued } from '../core/api.js';
import { state, canEdit, personName, personColor, tripPath } from '../core/store.js';
import { icon, toast } from '../core/ui.js';
import { ago } from '../core/format.js';

// Version that shipped an addressed review = first version published at/after addressed_at (else "the next version").
let versionsCache = null;
function addressedIn(at) {
  const v = (versionsCache || []).filter((x) => x.created_at >= at).sort((a, b) => (a.created_at < b.created_at ? -1 : 1))[0];
  return v ? v.label : 'phiên bản kế tiếp';
}

export function reviewsFor(feedback, targetType, targetId) {
  return (feedback || []).filter((f) => f.target_type === targetType && f.target_id === targetId);
}

const PENDING = 'Đã lưu trên trình duyệt này: sẽ gửi khi bạn quay lại';

/** Apply a review PUT body ({status?, note?}) to my row, as the server would (absent fields are kept). */
function applyReview(row, patch, base) {
  const r = row ? { ...row } : { id: 'pending', ...base, status: null, note: null, addressed_at: null };
  if (patch.status !== undefined) r.status = patch.status;
  if (patch.note !== undefined) r.note = patch.note;
  r.updated_at = new Date().toISOString();
  r.pending = true;
  return r;
}

/** My queued (not yet sent) review saves for a target, in order. */
export function pendingReviews(targetType, targetId) {
  if (!state.trip) return [];
  return outbox.pending(state.trip.id, 'review').filter((e) => e.meta.targetType === targetType && e.meta.targetId === targetId);
}

export function mountReview(el, { targetType, targetId, feedback, onSaved, label = '' }) {
  let rows = reviewsFor(feedback, targetType, targetId);
  const me = state.view.me;
  let saving = Promise.resolve();
  let flash = ''; // survives re-renders ("Saved")
  const base = me ? { target_type: targetType, target_id: targetId, person_id: me.person_id } : null;
  const setMine = (row) => { rows = rows.filter((x) => x.person_id !== me.person_id).concat(row); };
  if (me) {
    const queued = pendingReviews(targetType, targetId).filter((e) => e.meta.personId === me.person_id);
    if (queued.length) {
      let mine = rows.find((r) => r.person_id === me.person_id) || null;
      for (const e of queued) mine = applyReview(mine, e.body || {}, base);
      setMine(mine);
      flash = PENDING;
    }
  }

  if (!versionsCache && rows.some((r) => r.addressed_at)) {
    api.get(tripPath('/versions')).then((r) => { versionsCache = r.versions; draw(); }).catch(() => { versionsCache = []; });
  }
  const draw = () => {
    const mine = me && rows.find((r) => r.person_id === me.person_id);
    const others = rows.filter((r) => !me || r.person_id !== me.person_id);
    render(el, html`
      <section class="review" aria-label="Góp ý">
        ${me ? html`
          <div class="review-mine pc-${personColor(me.person_id)}">
            <div class="review-head"><span class="eyebrow">Góp ý của bạn</span><span class="chip person">${me.name}</span><span class="review-status small faint" aria-live="polite">${flash}</span></div>
            <div class="row gap wrap-row">
              <button type="button" class="btn btn-sm review-btn" data-status="confirmed" aria-pressed="${mine?.status === 'confirmed'}">${icon('check')}Đồng ý</button>
              <button type="button" class="btn btn-sm review-btn" data-status="rejected" aria-pressed="${mine?.status === 'rejected'}">${icon('x')}Không đồng ý</button>
            </div>
            <textarea class="review-note" rows="2" maxlength="4000" placeholder="Nhận xét của bạn để điều chỉnh kế hoạch">${mine?.note || ''}</textarea>
            <div class="row gap"><button type="button" class="btn btn-sm" data-save>Lưu</button><span class="tiny faint">hoặc Ctrl + Enter</span></div>
          </div>`
        : html`<div class="notice">${icon('info')}<span>Để góp ý, trước hết hãy chọn bạn là ai trong chuyến đi này: <a href="/app/t/${state.trip.id}/settings">Cài đặt chuyến đi → Bạn là</a>.</span></div>`}
        ${others.filter((r) => r.status || r.note).map((r) => html`
          <div class="review-other pc-${personColor(r.person_id)}">
            <div class="small"><span class="eyebrow">Góp ý của</span> <span class="person">${personName(r.person_id)}</span>
              · ${r.status === 'confirmed' ? html`<span class="chip chip-ok">Đã đồng ý</span>` : r.status === 'rejected' ? html`<span class="chip chip-bad">Không đồng ý</span>` : html`<span class="chip">Ghi chú</span>`}
              · <span class="faint">${ago(r.updated_at)}</span>
              ${r.addressed_at ? html` · <span class="chip chip-accent">Đã xử lý trong ${addressedIn(r.addressed_at)}</span>` : ''}
              ${canEdit() && r.note && !r.addressed_at ? html` <button type="button" class="btn-link small" data-addressed="${r.id}">Đánh dấu đã xử lý</button>` : ''}</div>
            ${r.note ? html`<p class="review-note-text">${r.note}</p>` : ''}
          </div>`)}
      </section>`);
    if (!me) return;
    const status = el.querySelector('.review-status');
    const note = el.querySelector('.review-note');
    const save = (patch) => {
      saving = saving.then(async () => {
        flash = 'Đang lưu…'; status.textContent = flash;
        try {
          const r = await api.put(tripPath(`/feedback/${targetType}/${targetId}`), patch, {
            queue: { label: label ? `Góp ý: ${label}` : 'Góp ý của bạn', meta: { kind: 'review', targetType, targetId, personId: me.person_id } },
          });
          if (isQueued(r)) {
            setMine(applyReview(rows.find((x) => x.person_id === me.person_id) || null, patch, base));
            flash = PENDING; status.textContent = flash;
            return true;
          }
          rows = rows.filter((x) => x.person_id !== me.person_id).concat(r.feedback);
          flash = 'Đã lưu'; status.textContent = flash;
          onSaved && onSaved(r.feedback);
          return true;
        } catch (e) {
          flash = ''; status.textContent = '';
          toast(`Chưa lưu: ${e.message}. Thẻ đã quay về góp ý đã lưu gần nhất của bạn.`, { kind: 'error', timeout: 7000 });
          draw();
          return false;
        }
      });
      return saving;
    };
    el.querySelectorAll('.review-btn').forEach((b) => b.addEventListener('click', async () => {
      const current = (rows.find((r) => r.person_id === me.person_id) || {}).status || null;
      const next = current === b.dataset.status ? null : b.dataset.status;
      el.querySelectorAll('.review-btn').forEach((x) => x.setAttribute('aria-pressed', String(x.dataset.status === next)));
      if (await save({ status: next, note: note.value.trim() || null })) draw();
    }));
    const saveNote = () => {
      const current = (rows.find((r) => r.person_id === me.person_id) || {}).note || '';
      if (note.value.trim() === current.trim()) return;
      save({ note: note.value.trim() || null });
    };
    el.querySelector('[data-save]').addEventListener('click', saveNote);
    note.addEventListener('keydown', (e) => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); saveNote(); } });
    el.querySelectorAll('[data-addressed]').forEach((b) => b.addEventListener('click', async () => {
      try {
        const r = await api.post(tripPath(`/feedback/${b.dataset.addressed}/addressed`), { addressed: true });
        rows = rows.map((x) => (x.id === r.feedback.id ? r.feedback : x));
        draw();
        onSaved && onSaved(r.feedback);
      } catch (e) { toast(e.message, { kind: 'error' }); }
    }));
    // Auto-save a dirty note when the surrounding dialog closes.
    el.closest('dialog')?.addEventListener('close', saveNote, { once: true });
  };
  draw();
  return { get rows() { return rows; } };
}
