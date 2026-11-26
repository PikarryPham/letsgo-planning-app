// Trip list (home after sign-in): my trips, create a trip, join with a code, link to the legacy Japan deck.
import { html, render } from '../core/html.js';
import { api } from '../core/api.js';
import { state } from '../core/store.js';
import { openModal, submitForm, field, icon, emptyState } from '../core/ui.js';
import { dateRange, daysBetween, todayISO, plural } from '../core/format.js';
import { brandMark } from './auth.js';

export const title = 'Your trips';

export async function mount(el, { navigate }) {
  const { trips } = await api.get('/trips');
  const today = todayISO();
  const phase = (t) => (!t.start_date ? 'Planning' : t.end_date && t.end_date < today ? 'Past' : t.start_date <= today ? 'Now' : 'Upcoming');
  render(el, html`
    <header class="topbar">
      <a class="brand" href="/app/">${brandMark()}<span>Travel Plan</span></a>
      <nav class="topbar-actions">
        <a class="btn btn-ghost" href="/app/account">${icon('user')}<span>${state.user.display_name}</span></a>
      </nav>
    </header>
    <main id="main" class="wrap trips">
      <div class="trips-head">
        <div><h1>Your trips</h1><p class="muted">${plural(trips.length, 'trip')}. Everyone you invite plans in the same place.</p></div>
        <div class="row gap">
          <button class="btn" type="button" data-join>${icon('link')}Join with a code</button>
          <button class="btn btn-primary" type="button" data-new>${icon('plus')}New trip</button>
        </div>
      </div>
      ${trips.length ? html`<ul class="trip-grid">${trips.map((t) => html`
        <li><a class="trip-card card" href="/app/t/${t.id}/timeline">
          <div class="trip-card-top"><span class="flag">${t.flag || '✈️'}</span><span class="chip">${phase(t)}</span><span class="chip chip-soft">${t.role}</span></div>
          <h2>${t.title}</h2>
          ${t.subtitle ? html`<p class="muted clamp2">${t.subtitle}</p>` : ''}
          <p class="trip-card-meta">${t.start_date ? html`${icon('clock')} ${dateRange(t.start_date, t.end_date)} ${t.start_date && t.end_date ? html`· ${plural(daysBetween(t.start_date, t.end_date) + 1, 'day')}` : ''}` : 'Dates not set'}
            · ${icon('user')} ${plural(t.people_count, 'traveller')}</p>
        </a></li>`)}</ul>`
        : emptyState('No trips yet', 'Create your first trip, or join one with the invite code a friend sent you.', html`<button class="btn btn-primary" type="button" data-new>${icon('plus')}New trip</button>`)}
      <section class="legacy card">
        <div><div class="eyebrow">Earlier work</div><h2>Japan autumn deck</h2><p class="muted">The original Kansai – Hokuriku planning deck and budget model (read-only).</p></div>
        <div class="row gap wrap-row"><a class="btn" href="/home.html">Hub</a><a class="btn" href="/index.html">Itinerary deck</a><a class="btn" href="/budget/">Budget deck</a></div>
      </section>
    </main>`);

  el.querySelectorAll('[data-new]').forEach((b) => b.addEventListener('click', () => newTrip(navigate)));
  el.querySelector('[data-join]').addEventListener('click', () => navigate('/join'));
}

function newTrip(navigate) {
  openModal({
    title: 'New trip',
    body: html`<form class="form" novalidate>
      ${field('Trip name', html`<input name="title" required maxlength="120" placeholder="Japan in autumn">`)}
      <div class="grid2">
        ${field('Emoji / flag', html`<input name="flag" maxlength="16" placeholder="🇯🇵">`)}
        ${field('Home currency', html`<input name="base_currency" maxlength="3" value="VND" pattern="[A-Za-z]{3}">`, 'All totals are shown in it')}
      </div>
      ${field('Subtitle', html`<input name="subtitle" maxlength="300" placeholder="Osaka · Kyoto · Kanazawa">`)}
      <div class="grid2">
        ${field('First day', html`<input name="start_date" type="date">`)}
        ${field('Last day', html`<input name="end_date" type="date">`)}
      </div>
      ${field('Your name in this trip', html`<input name="my_name" maxlength="40" value="${state.user.display_name}">`)}
      ${field('Other travellers', html`<textarea name="people" data-type="lines" rows="2" placeholder="One name per line"></textarea>`, 'They can claim their name after joining with an invite code')}
      <div class="form-actions"><button class="btn" type="button" data-close>Cancel</button><button class="btn btn-primary" type="submit">Create trip</button></div>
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
