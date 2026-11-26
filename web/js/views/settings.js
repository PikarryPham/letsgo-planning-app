// Trip settings: details, "You are", travellers, members & roles, invites (share), exchange rates, delete.
import { html, render } from '../core/html.js';
import { api } from '../core/api.js';
import { state, canEdit, isOwner, syncNow, tripPath } from '../core/store.js';
import { openModal, confirmDialog, submitForm, field, icon, toast, attempt } from '../core/ui.js';
import { dateLong, ago } from '../core/format.js';

export async function mount(el, { query, navigate }) {
  const draw = async () => {
    const v = state.view;
    const t = v.trip;
    const invites = isOwner() ? (await api.get(tripPath('/invites'))).invites : [];
    const edit = canEdit();
    render(el, html`<div class="page settings">
      <div class="tools"><div class="toolbar"><h2 class="grow">Trip settings</h2><span class="chip">You are ${v.role}</span></div></div>
      ${query.get('welcome') ? html`<div class="notice">${icon('info')}<span>Welcome! Pick your name below so your reviews, ticks and expenses are attributed to you.</span></div>` : ''}

      <section class="card set-sec" id="you"><h3>You are</h3>
        <p class="small muted">Pick the traveller you are in this trip. Reviews, “done” ticks and expenses are recorded under this name.</p>
        <div class="row gap wrap-row">${v.people.map((p) => {
          const mine = v.me && v.me.person_id === p.id;
          const taken = p.user_id && !mine;
          return html`<button type="button" class="btn ${mine ? 'btn-primary' : ''}" data-claim="${p.id}" ${taken ? 'disabled' : ''} title="${taken ? 'Already claimed by another member' : ''}">
            <span class="dot pc-${p.color}"></span>${p.name}${mine ? ' (you)' : taken ? ' · taken' : ''}</button>`;
        })}</div></section>

      <section class="card set-sec"><h3>Trip details</h3>
        <form class="form" data-trip novalidate>
          <div class="grid2">${field('Name', html`<input name="title" required maxlength="120" value="${t.title}" ${edit ? '' : 'disabled'}>`)}
            ${field('Emoji / flag', html`<input name="flag" maxlength="16" value="${t.flag || ''}" ${edit ? '' : 'disabled'}>`)}</div>
          ${field('Route / subtitle', html`<input name="subtitle" maxlength="300" value="${t.subtitle || ''}" ${edit ? '' : 'disabled'}>`, 'Separate places with " · " — shown under the title')}
          <div class="grid3">${field('First day', html`<input type="date" name="start_date" value="${t.start_date || ''}" ${edit ? '' : 'disabled'}>`)}
            ${field('Last day', html`<input type="date" name="end_date" value="${t.end_date || ''}" ${edit ? '' : 'disabled'}>`)}
            ${field('Travellers (for per-person prices)', html`<input type="number" name="pax" data-type="int" min="1" max="50" value="${t.pax}" ${edit ? '' : 'disabled'}>`)}</div>
          <div class="grid2">${field('Home currency', html`<input name="base_currency" maxlength="3" value="${t.base_currency}" ${edit ? '' : 'disabled'}>`, 'Totals and per-person prices are in this currency')}
            ${field('Trip notes', html`<textarea name="notes" data-type="lines" rows="2" ${edit ? '' : 'disabled'}>${(t.notes || []).join('\n')}</textarea>`, 'One note per line')}</div>
          ${edit ? html`<div class="form-actions"><button class="btn btn-primary" type="submit">Save details</button></div>` : ''}
        </form></section>

      <section class="card set-sec"><h3>Travellers</h3>
        <ul class="set-list">${v.people.map((p) => html`<li><span class="dot pc-${p.color}"></span><b class="grow">${p.name}</b>
          <span class="small faint">${p.user_id ? (v.members.find((m) => m.user_id === p.user_id) || {}).display_name || 'member' : 'not claimed'}</span>
          ${edit ? html`<button type="button" class="icon-btn" data-rename="${p.id}" aria-label="Rename ${p.name}">${icon('edit')}</button>
            <button type="button" class="icon-btn" data-remove-person="${p.id}" aria-label="Remove ${p.name}">${icon('trash')}</button>` : ''}</li>`)}</ul>
        ${edit ? html`<form class="row gap" data-add-person novalidate><input name="name" maxlength="40" placeholder="Add a traveller" required><button class="btn" type="submit">${icon('plus')}Add</button></form>` : ''}
      </section>

      <section class="card set-sec"><h3>Members</h3>
        <ul class="set-list">${v.members.map((m) => html`<li><b class="grow">${m.display_name}${m.user_id === state.user.id ? ' (you)' : ''}</b>
          ${m.email ? html`<span class="small faint">${m.email}</span>` : ''}
          ${isOwner() && m.user_id !== state.user.id
            ? html`<select data-role="${m.user_id}" aria-label="Role of ${m.display_name}">${['owner', 'editor', 'viewer'].map((r) => html`<option value="${r}" ${m.role === r ? 'selected' : ''}>${r}</option>`)}</select>
              <button type="button" class="icon-btn" data-kick="${m.user_id}" aria-label="Remove ${m.display_name}">${icon('trash')}</button>`
            : html`<span class="chip">${m.role}</span>`}</li>`)}</ul>
        <button type="button" class="btn btn-danger-ghost btn-sm" data-leave>${icon('logout')}Leave this trip</button>
      </section>

      ${isOwner() ? html`<section class="card set-sec" id="share"><h3>Share · invite codes</h3>
        <p class="small muted">Send a code (or the link) to a friend. They sign in, join with the code, then pick their name. Codes are shown once — create a new one any time.</p>
        <form class="row gap wrap-row" data-invite novalidate>
          <select name="role" aria-label="Role"><option value="editor">Can edit</option><option value="viewer">Can view & review</option></select>
          <select name="expires_days" data-type="int" aria-label="Expires"><option value="7">Expires in 7 days</option><option value="30">30 days</option><option value="">Never expires</option></select>
          <select name="max_uses" data-type="int" aria-label="Uses"><option value="1">1 person</option><option value="5">Up to 5 people</option><option value="">Unlimited</option></select>
          <button class="btn btn-primary" type="submit">${icon('share')}Create invite</button></form>
        <div class="invite-new"></div>
        ${invites.length ? html`<ul class="set-list">${invites.map((i) => html`<li class="${i.revoked_at ? 'faint' : ''}"><span class="mono">…${i.code_hint}</span><span class="chip">${i.role}</span>
          <span class="small faint grow">created ${ago(i.created_at)} · used ${i.uses}${i.max_uses ? `/${i.max_uses}` : ''}${i.expires_at ? ` · expires ${dateLong(i.expires_at.slice(0, 10))}` : ''}${i.revoked_at ? ' · revoked' : ''}</span>
          ${i.revoked_at ? '' : html`<button type="button" class="btn btn-sm" data-revoke="${i.id}">Revoke</button>`}</li>`)}</ul>` : ''}
      </section>` : ''}

      <section class="card set-sec"><h3>Exchange rates</h3>
        <p class="small muted">The plan's rates: 1 unit of a currency = how many ${t.base_currency}. Used for local prices and new expenses (an expense keeps the rate it was saved with).</p>
        <ul class="set-list">${v.fx.map((f) => html`<li><b class="mono">1 ${f.currency}</b><span class="grow">= ${f.rate_to_base} ${t.base_currency}</span><span class="small faint">${f.as_of || ''} ${f.source || ''}</span>
          ${edit ? html`<button type="button" class="icon-btn" data-del-fx="${f.currency}" aria-label="Delete ${f.currency}">${icon('trash')}</button>` : ''}</li>`)}</ul>
        ${edit ? html`<form class="row gap wrap-row" data-fx novalidate><input name="currency" maxlength="3" placeholder="JPY" class="mono fx-cur" required>
          <input name="rate_to_base" data-type="number" type="number" step="any" min="0" placeholder="Rate" required class="fx-rate">
          <input name="as_of" type="date" class="fx-date" aria-label="As of"><input name="source" maxlength="200" placeholder="Source" class="fx-src">
          <button class="btn" type="submit">Save rate</button></form>` : ''}
      </section>

      ${isOwner() ? html`<section class="card set-sec danger"><h3>Delete trip</h3><p class="small muted">Deletes the trip and everything in it for every member. This cannot be undone.</p>
        <button type="button" class="btn btn-danger" data-delete-trip>${icon('trash')}Delete trip…</button></section>` : ''}
    </div>`);
    wire();
  };

  const wire = () => {
    const v = state.view;
    el.querySelectorAll('[data-claim]').forEach((b) => b.addEventListener('click', () => attempt(async () => { await api.post(tripPath(`/people/${b.dataset.claim}/claim`)); await syncNow(); }, 'Saved: this is you')));
    el.querySelector('[data-trip]')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      const r = await submitForm(e.target, (d) => api.patch(tripPath(''), { ...d, base_currency: (d.base_currency || '').toUpperCase(), notes: d.notes || [], version: state.trip.version }), { onConflict: () => syncNow() });
      if (r) { await syncNow(); toast('Trip details saved', { kind: 'ok' }); }
    });
    el.querySelector('[data-add-person]')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      const r = await submitForm(e.target, (d) => api.post(tripPath('/people'), d));
      if (r) await syncNow();
    });
    el.querySelectorAll('[data-rename]').forEach((b) => b.addEventListener('click', () => {
      const p = v.people.find((x) => x.id === b.dataset.rename);
      openModal({ title: `Rename ${p.name}`, body: html`<form class="form" novalidate>${field('Name', html`<input name="name" required maxlength="40" value="${p.name}">`)}
        ${field('Colour', html`<select name="color" data-type="int">${[1, 2, 3, 4, 5, 6, 7, 8].map((c) => html`<option value="${c}" ${p.color === c ? 'selected' : ''}>Colour ${c}</option>`)}</select>`)}
        <div class="form-actions"><button class="btn btn-primary" type="submit">Save</button></div></form>`,
      onMount: (dlg, close) => dlg.querySelector('form').addEventListener('submit', async (e) => {
        e.preventDefault();
        const r = await submitForm(e.target, (d) => api.patch(tripPath(`/people/${p.id}`), { ...d, version: p.version }));
        if (r) { close(); await syncNow(); }
      }) });
    }));
    el.querySelectorAll('[data-remove-person]').forEach((b) => b.addEventListener('click', async () => {
      const p = v.people.find((x) => x.id === b.dataset.removePerson);
      if (await confirmDialog(`Remove ${p.name} from the travellers? Their reviews are removed too.`, { okLabel: 'Remove', danger: true })) await attempt(async () => { await api.del(tripPath(`/people/${p.id}`), { version: p.version }); await syncNow(); });
    }));
    el.querySelectorAll('[data-role]').forEach((s) => s.addEventListener('change', () => attempt(async () => { await api.patch(tripPath(`/members/${s.dataset.role}`), { role: s.value }); await syncNow(); }, 'Role updated')));
    el.querySelectorAll('[data-kick]').forEach((b) => b.addEventListener('click', async () => {
      if (await confirmDialog('Remove this member from the trip?', { okLabel: 'Remove', danger: true })) await attempt(async () => { await api.del(tripPath(`/members/${b.dataset.kick}`)); await syncNow(); });
    }));
    el.querySelector('[data-leave]').addEventListener('click', async () => {
      if (await confirmDialog('Leave this trip? You will need a new invite to come back.', { okLabel: 'Leave', danger: true })) {
        const ok = await attempt(() => api.del(tripPath(`/members/${state.user.id}`)));
        if (ok) { state.trip = null; navigate('/'); }
      }
    });
    el.querySelector('[data-invite]')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      const r = await submitForm(e.target, (d) => api.post(tripPath('/invites'), d));
      if (!r) return;
      const link = `${location.origin}/app/join?code=${encodeURIComponent(r.invite.code)}`;
      await draw();
      render(el.querySelector('.invite-new'), html`<div class="card card-soft invite-box"><div class="eyebrow">New invite · ${r.invite.role} · shown once</div>
        <div class="row gap wrap-row"><code class="mono invite-code">${r.invite.code}</code><button type="button" class="btn btn-sm" data-copy="${link}">${icon('copy')}Copy link</button></div>
        <p class="tiny faint">${link}</p></div>`);
      el.querySelector('[data-copy]').addEventListener('click', async (ev) => {
        try { await navigator.clipboard.writeText(ev.currentTarget.dataset.copy); toast('Link copied', { kind: 'ok' }); } catch { toast('Copy failed — select the link and copy it', { kind: 'warn' }); }
      });
    });
    el.querySelectorAll('[data-revoke]').forEach((b) => b.addEventListener('click', () => attempt(async () => { await api.del(tripPath(`/invites/${b.dataset.revoke}`)); await draw(); }, 'Invite revoked')));
    el.querySelector('[data-fx]')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      const r = await submitForm(e.target, (d) => api.put(tripPath(`/fx/${encodeURIComponent((d.currency || '').toUpperCase())}`), { rate_to_base: d.rate_to_base, as_of: d.as_of, source: d.source }));
      if (r) { await syncNow(); }
    });
    el.querySelectorAll('[data-del-fx]').forEach((b) => b.addEventListener('click', () => attempt(async () => { await api.del(tripPath(`/fx/${b.dataset.delFx}`)); await syncNow(); })));
    el.querySelector('[data-delete-trip]')?.addEventListener('click', () => {
      openModal({ title: 'Delete trip', body: html`<form class="form" novalidate><p>Type <b>${state.trip.title}</b> to confirm.</p>${field('Trip name', html`<input name="confirm_title" required autocomplete="off">`)}
        <div class="form-actions"><button type="button" class="btn" data-close>Cancel</button><button class="btn btn-danger" type="submit">Delete forever</button></div></form>`,
      onMount: (dlg, close) => dlg.querySelector('form').addEventListener('submit', async (e) => {
        e.preventDefault();
        const r = await submitForm(e.target, (d) => api.del(tripPath(''), d));
        if (r) { close(); state.trip = null; navigate('/'); toast('Trip deleted'); }
      }) });
    });
  };

  await draw();
  if (location.hash === '#you' || location.hash === '#share') el.querySelector(location.hash)?.scrollIntoView();
  return { refresh: draw };
}
