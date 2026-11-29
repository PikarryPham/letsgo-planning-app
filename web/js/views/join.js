// Join a trip with an invite code (/app/join?code=XXXX).
import { html, render } from '../core/html.js';
import { api } from '../core/api.js';
import { submitForm, field, icon } from '../core/ui.js';
import { dateRange } from '../core/format.js';

export const title = 'Tham gia chuyến đi';

export async function mount(el, { query, navigate }) {
  render(el, html`<main id="main" class="auth"><div class="auth-card card">
    <a class="btn btn-ghost btn-sm" href="/app/">${icon('back')}Chuyến đi của bạn</a>
    <h1>Tham gia chuyến đi</h1>
    <p class="muted">Dán mã mời mà chủ chuyến đi đã gửi cho bạn.</p>
    <form class="form" novalidate>
      ${field('Mã mời', html`<input name="code" required maxlength="64" autocomplete="off" value="${query.get('code') || ''}" class="mono">`)}
      <div class="join-preview"></div>
      <button class="btn btn-primary btn-block" type="submit">Kiểm tra mã</button>
    </form></div></main>`);
  const form = el.querySelector('form');
  const preview = el.querySelector('.join-preview');
  let checked = null;
  form.elements.code.addEventListener('input', () => { checked = null; render(preview, ''); form.querySelector('[type=submit]').textContent = 'Kiểm tra mã'; });
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!checked) {
      const r = await submitForm(form, (d) => api.post('/invites/preview', { code: d.code }));
      if (r) {
        checked = form.elements.code.value;
        render(preview, html`<div class="card card-soft"><strong>${r.trip.flag || ''} ${r.trip.title}</strong><div class="muted">${dateRange(r.trip.start_date, r.trip.end_date)} · bạn sẽ tham gia với vai trò <b>${r.role}</b></div></div>`);
        form.querySelector('[type=submit]').textContent = 'Tham gia';
      }
      return;
    }
    const r = await submitForm(form, () => api.post('/invites/accept', { code: checked }));
    if (r) navigate(`/t/${r.trip_id}/settings?welcome=1`, { replace: true });
  });
  if (query.get('code')) form.requestSubmit();
}
