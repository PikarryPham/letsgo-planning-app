// Account: display name, password, sign out.
// Sign out with writes still waiting on this device (offline outbox): try to send them first, then warn that the rest
// will be lost and clear the queue of this user (privacy on shared devices).
import { html, render } from '../core/html.js';
import { api, outbox } from '../core/api.js';
import { state } from '../core/store.js';
import { submitForm, field, icon, toast, confirmDialog } from '../core/ui.js';

export const title = 'Account';

export async function mount(el, { navigate }) {
  const u = state.user;
  render(el, html`<main id="main" class="auth"><div class="auth-card card">
    <a class="btn btn-ghost btn-sm" href="/app/">${icon('back')}Your trips</a>
    <h1>Account</h1><p class="muted">${u.email}</p>
    <form class="form" data-name novalidate>
      ${field('Display name', html`<input name="display_name" required maxlength="60" value="${u.display_name}">`)}
      <button class="btn" type="submit">Save name</button>
    </form>
    <form class="form" data-pw novalidate>
      <h2 class="h3">Change password</h2>
      ${field('Current password', html`<input name="current_password" type="password" autocomplete="current-password">`)}
      ${field('New password', html`<input name="new_password" type="password" autocomplete="new-password" minlength="8">`)}
      <button class="btn" type="submit">Change password</button>
    </form>
    <button class="btn btn-danger-ghost btn-block" type="button" data-logout>${icon('logout')}Sign out</button>
  </div></main>`);
  el.querySelector('[data-name]').addEventListener('submit', async (e) => {
    e.preventDefault();
    const r = await submitForm(e.target, (d) => api.patch('/auth/me', d));
    if (r) { state.user = r.user; toast('Saved', { kind: 'ok' }); }
  });
  el.querySelector('[data-pw]').addEventListener('submit', async (e) => {
    e.preventDefault();
    const r = await submitForm(e.target, (d) => api.patch('/auth/me', d));
    if (r) { e.target.reset(); toast('Password changed', { kind: 'ok' }); }
  });
  el.querySelector('[data-logout]').addEventListener('click', async (ev) => {
    const btn = ev.currentTarget;
    btn.disabled = true;
    try {
      if (outbox.count()) await outbox.flush();
      const n = outbox.count();
      if (n) {
        const what = n === 1 ? '1 change made on this device has' : `${n} changes made on this device have`;
        const ok = await confirmDialog(`${what} not been sent yet (no connection). If you sign out now, ${n === 1 ? 'it is' : 'they are'} lost. Sign out anyway?`, { okLabel: 'Sign out and discard', danger: true });
        if (!ok) return;
      }
      try { await api.post('/auth/logout'); } catch (e) { toast(e.status === 0 ? 'You are offline: signing out needs a connection.' : e.message, { kind: 'error' }); return; }
      outbox.clear();
      outbox.setUser(null);
      state.user = null;
      navigate('/login', { replace: true });
    } finally {
      btn.disabled = false;
    }
  });
}
