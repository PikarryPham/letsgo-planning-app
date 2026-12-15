// Today page: countdown before the trip; during it today's day (times, prices, paid state), what was spent today
// (Money expenses), the local clock in the day's time zone, and a preview of tomorrow (before the trip: the first day).
// Rules live in web/js/shared/today.js (unit-tested). Read-only page: rows open the Timeline.
import { html, render, md } from '../core/html.js';
import { api } from '../core/api.js';
import { state, tripPath } from '../core/store.js';
import { icon, toast, emptyState } from '../core/ui.js';
import { money, dateLong, dateShort, dayName, plural } from '../core/format.js';
import { tripPhase, pickDays, spentOn, clockIn, utcText, dayAgenda, payState, localDate } from '../shared/today.js';

export const title = 'Hôm nay';

const PAY = { paid: ['Đã trả', 'ok'], booked: ['Đã đặt', 'ok'], free: ['Miễn phí', 'soft'], unpaid: ['Chưa trả', 'warn'], none: ['', ''] };
const PREVIEW_ROWS = 6;

export async function mount(el) {
  let days = [];
  let expenses = null;   // null = Money module unavailable
  let loaded = false;
  let timer = null;

  async function load() {
    try {
      const [tl, m] = await Promise.all([api.get(tripPath('/timeline')), api.get(tripPath('/money')).catch(() => null)]);
      days = tl.days || [];
      expenses = m ? m.expenses || [] : null;
    } catch (e) { toast(e.message, { kind: 'error' }); }
    loaded = true;
  }

  const cur = () => state.trip.base_currency;
  const price = (it) => (it.price_pp === null || it.price_pp === undefined ? '' : it.price_pp === 0 ? 'Miễn phí' : money(it.price_pp, cur(), { glance: true }));
  const href = () => `/app/t/${state.trip.id}/timeline`;

  const row = (it) => {
    const [label, tone] = PAY[payState(it)];
    return html`<li class="td-row">
      <span class="td-time">${it.time_start || '—'}</span>
      <span class="td-main"><span class="td-title">${md(it.short_title || it.title)}</span>${it.location || it.sub ? html`<span class="tiny faint">${it.location || it.sub}</span>` : ''}</span>
      <span class="td-price">${price(it)}${label && label !== 'Miễn phí' ? html`<span class="chip chip-${tone} td-pay">${label}</span>` : ''}</span>
    </li>`;
  };

  const dayHead = (d, i, label) => html`<div class="td-dayhead">
    <span class="eyebrow">${label}</span>
    <h2 class="td-dayname">${dayName(d.date)} ${dateShort(d.date)} <span class="small faint">· Ngày ${i + 1}</span></h2>
    <p class="small muted">${d.flag ? html`<span class="flag">${d.flag}</span> ` : ''}${d.city || d.place || 'Chưa có thành phố'}${d.title ? html` · ${md(d.title)}` : ''}</p>
  </div>`;

  function draw() {
    const today = localDate();
    const trip = state.trip;
    const ph = tripPhase(trip, today);
    const { current, next, index } = pickDays(days, today);
    const tz = current ? current.tz_offset : null;
    const spent = expenses ? spentOn(expenses, today) : null;
    const agenda = current ? dayAgenda(current) : [];
    const plannedToday = agenda.reduce((s, it) => s + (Number(it.price_pp) || 0), 0);

    const hero = ph.phase === 'before'
      ? html`<div class="td-count"><span class="td-big">${ph.days}</span><span>ngày nữa là khởi hành</span><span class="small faint">${icon('clock')} ${dateLong(trip.start_date)}</span></div>`
      : ph.phase === 'during'
        ? html`<div class="td-count"><span class="td-big">Ngày ${ph.dayNo}</span><span>${ph.total ? `trong ${ph.total} ngày` : 'của chuyến đi'}</span><span class="small faint">${dateLong(today)}</span></div>`
        : ph.phase === 'after'
          ? html`<div class="td-count"><span class="td-big">Đã về</span><span>Chuyến đi kết thúc ${ph.daysAgo === 1 ? 'hôm qua' : `${ph.daysAgo} ngày trước`}</span></div>`
          : html`<div class="td-count"><span class="td-big">—</span><span>Chưa đặt ngày chuyến đi</span><a class="small" href="/app/t/${trip.id}/settings">Đặt ngày trong Cài đặt</a></div>`;

    const clock = html`<div class="td-stat"><span class="eyebrow">Giờ địa phương</span><b class="td-clock" data-clock>${clockIn(new Date(), tz)}</b>
      <span class="small faint">${current && tz !== null && tz !== undefined ? `${current.city || 'Nơi đến'} · ${utcText(tz)}` : 'Giờ trên thiết bị này'}</span></div>`;
    const spentBox = spent ? html`<a class="td-stat td-link" href="/app/t/${trip.id}/money"><span class="eyebrow">Đã chi hôm nay</span><b>${money(spent.total, cur())}</b>
      <span class="small faint">${spent.count ? plural(spent.count, 'khoản chi') : 'Chưa có khoản chi nào'}</span></a>` : '';

    render(el, html`<div class="page td-page">
      <div class="td-top">${hero}${clock}${spentBox}</div>
      ${!days.length && loaded ? emptyState('Chưa có ngày nào', 'Lịch trình chưa có ngày nào. Thêm các ngày trong Lịch trình để xem kế hoạch hôm nay.', html`<a class="btn" href="/app/t/${trip.id}/timeline">Mở Lịch trình</a>`) : ''}
      ${current ? html`<section class="td-day card">
        ${dayHead(current, index(current), 'Hôm nay')}
        ${agenda.length ? html`<ol class="td-list">${agenda.map(row)}</ol>
          <p class="small faint td-sum">${plural(agenda.length, 'mục')}${plannedToday ? html` · dự kiến <b>${money(plannedToday, cur(), { glance: true })}</b> mỗi người` : ''} · <a href="${href(current)}">Xem trong Lịch trình →</a></p>`
          : html`<p class="small muted">Hôm nay chưa có mục nào trong kế hoạch.</p>`}
      </section>` : days.length && ph.phase === 'during' ? html`<p class="small muted">Hôm nay không có trong lịch trình.</p>` : ''}
      ${next ? html`<section class="td-day td-next card">
        ${dayHead(next, index(next), current || ph.phase !== 'before' ? 'Ngày mai' : 'Ngày đầu tiên')}
        ${dayAgenda(next).length ? html`<ol class="td-list">${dayAgenda(next).slice(0, PREVIEW_ROWS).map(row)}</ol>
          ${dayAgenda(next).length > PREVIEW_ROWS ? html`<p class="small faint">và ${plural(dayAgenda(next).length - PREVIEW_ROWS, 'mục')} khác · <a href="${href(next)}">Xem tất cả</a></p>` : ''}`
          : html`<p class="small muted">Chưa có mục nào.</p>`}
      </section>` : ''}
      ${ph.phase === 'after' && days.length ? html`<p class="small muted">Xem lại toàn bộ chuyến đi trong <a href="/app/t/${trip.id}/timeline">Lịch trình</a> hoặc <a href="/app/t/${trip.id}/money">Chi tiêu</a>.</p>` : ''}
    </div>`);
  }

  await load();
  draw();
  timer = setInterval(() => {
    const c = el.querySelector('[data-clock]');
    const { current } = pickDays(days, localDate());
    if (c) c.textContent = clockIn(new Date(), current ? current.tz_offset : null);
  }, 30000);

  return {
    refresh: async () => { await load(); draw(); },
    unmount: () => { if (timer) clearInterval(timer); },
  };
}
