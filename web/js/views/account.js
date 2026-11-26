// Account: display name, password, sign out.
import { html, render } from '../core/html.js';
import { api } from '../core/api.js';
import { state } from '../core/store.js';
import { submitForm, field, icon, toast } from '../core/ui.js';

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
  el.querySelector('[data-logout]').addEventListener('click', async () => {
    await api.post('/auth/logout');
    state.user = null;
    navigate('/login', { replace: true });
  });
}
