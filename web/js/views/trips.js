// Trip list (home after sign-in): my trips, create a trip, join with a code, link to the legacy Japan deck.
import { html, render } from '../core/html.js';
import { api } from '../core/api.js';
import { state } from '../core/store.js';
import { openModal, submitForm, field, icon, emptyState } from '../core/ui.js';
import { dateRange, daysBetween, todayISO, plural } from '../core/format.js';
import { brandMark } from './auth.js';

export const title = 'Chuyến đi của bạn';

export async function mount(el, { navigate }) {
  const { trips } = await api.get('/trips');
  const today = todayISO();
  const phase = (t) => (!t.start_date ? 'Đang lên kế hoạch' : t.end_date && t.end_date < today ? 'Đã đi' : t.start_date <= today ? 'Đang đi' : 'Sắp tới');
  render(el, html`
    <header class="topbar">
      <a class="brand" href="/app/">${brandMark()}<span>Kế hoạch du lịch</span></a>
      <nav class="topbar-actions">
        <a class="btn btn-ghost" href="/app/account">${icon('user')}<span>${state.user.display_name}</span></a>
      </nav>
    </header>
    <main id="main" class="wrap trips">
      <div class="trips-head">
        <div><h1>Chuyến đi của bạn</h1><p class="muted">${plural(trips.length, 'chuyến đi')}. Mọi người bạn mời cùng lên kế hoạch ở một nơi.</p></div>
        <div class="row gap">
          <button class="btn" type="button" data-join>${icon('link')}Tham gia bằng mã mời</button>
          <button class="btn btn-primary" type="button" data-new>${icon('plus')}Chuyến đi mới</button>
        </div>
      </div>
      ${trips.length ? html`<ul class="trip-grid">${trips.map((t) => html`
        <li><a class="trip-card card" href="/app/t/${t.id}/timeline">
          <div class="trip-card-top"><span class="flag">${t.flag || '✈️'}</span><span class="chip">${phase(t)}</span><span class="chip chip-soft">${t.role}</span></div>
          <h2>${t.title}</h2>
          ${t.subtitle ? html`<p class="muted clamp2">${t.subtitle}</p>` : ''}
          <p class="trip-card-meta">${t.start_date ? html`${icon('clock')} ${dateRange(t.start_date, t.end_date)} ${t.start_date && t.end_date ? html`· ${plural(daysBetween(t.start_date, t.end_date) + 1, 'ngày')}` : ''}` : 'Chưa đặt ngày'}
            · ${icon('user')} ${plural(t.people_count, 'người đi')}</p>
        </a></li>`)}</ul>`
        : emptyState('Chưa có chuyến đi nào', 'Tạo chuyến đi đầu tiên, hoặc tham gia bằng mã mời bạn bè gửi cho bạn.', html`<button class="btn btn-primary" type="button" data-new>${icon('plus')}Chuyến đi mới</button>`)}
      <section class="legacy card">
        <div><div class="eyebrow">Tài liệu trước đây</div><h2>Bộ slide Nhật Bản mùa thu</h2><p class="muted">Bộ slide kế hoạch Kansai – Hokuriku và mô hình ngân sách ban đầu (chỉ xem).</p></div>
        <div class="row gap wrap-row"><a class="btn" href="/home.html">Trang chính</a><a class="btn" href="/index.html">Slide lịch trình</a><a class="btn" href="/budget/">Slide ngân sách</a></div>
      </section>
    </main>`);

  el.querySelectorAll('[data-new]').forEach((b) => b.addEventListener('click', () => newTrip(navigate)));
  el.querySelector('[data-join]').addEventListener('click', () => navigate('/join'));
}

function newTrip(navigate) {
  openModal({
    title: 'Chuyến đi mới',
    body: html`<form class="form" novalidate>
      ${field('Tên chuyến đi', html`<input name="title" required maxlength="120" placeholder="Nhật Bản mùa thu">`)}
      <div class="grid2">
        ${field('Emoji / cờ', html`<input name="flag" maxlength="16" placeholder="🇯🇵">`)}
        ${field('Tiền tệ chính', html`<input name="base_currency" maxlength="3" value="VND" pattern="[A-Za-z]{3}">`, 'Mọi khoản tổng được hiển thị theo tiền tệ này')}
      </div>
      ${field('Tuyến đi', html`<input name="subtitle" maxlength="300" placeholder="Osaka · Kyoto · Kanazawa">`)}
      <div class="grid2">
        ${field('Ngày đầu', html`<input name="start_date" type="date">`)}
        ${field('Ngày cuối', html`<input name="end_date" type="date">`)}
      </div>
      ${field('Tên của bạn trong chuyến đi', html`<input name="my_name" maxlength="40" value="${state.user.display_name}">`)}
      ${field('Người đi khác', html`<textarea name="people" data-type="lines" rows="2" placeholder="Mỗi dòng một tên"></textarea>`, 'Họ có thể nhận tên của mình sau khi tham gia bằng mã mời')}
      <div class="form-actions"><button class="btn" type="button" data-close>Hủy</button><button class="btn btn-primary" type="submit">Tạo chuyến đi</button></div>
    </form>`,
    onMount: (dlg, close) => {
      const form = dlg.querySelector('form');
      form.elements.title.focus();
      form.addEventListener('submit', async (e) => {
        e.preventDefault();
        const r = await submitForm(form, (d) => api.post('/trips', { ...d, base_currency: (d.base_currency || 'VND').toUpperCase(), people: d.people || [] }));
        if (r) { close(); navigate(`/t/${r.trip.id}/settings`); }
      });
    },
  });
}
