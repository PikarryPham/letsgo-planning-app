// Sign in / create account.
import { html, render } from '../core/html.js';
import { api } from '../core/api.js';
import { state } from '../core/store.js';
import { submitForm, field } from '../core/ui.js';

export const title = 'Sign in';

export async function mount(el, { mode, query, navigate }) {
  const isLogin = mode === 'login';
  const next = query.get('next');
  const safeNext = next && next.startsWith('/app/') && !next.startsWith('//') ? next : '/';
  render(el, html`
    <main id="main" class="auth">
      <div class="auth-card card">
        <div class="brand">${brandMark()}<span>Travel Plan</span></div>
        <h1>${isLogin ? 'Sign in' : 'Create your account'}</h1>
        <p class="muted">${isLogin ? 'Plan trips together: timeline, stays, shared money and checklists.' : 'One account for all your trips. Invite friends with a code.'}</p>
        <form class="form" novalidate>
          ${isLogin ? '' : field('Your name', html`<input name="display_name" autocomplete="name" required maxlength="60">`, 'Shown to the people you travel with')}
          ${field('Email', html`<input name="email" type="email" autocomplete="email" required maxlength="254">`)}
          ${field('Password', html`<input name="password" type="password" autocomplete="${isLogin ? 'current-password' : 'new-password'}" required minlength="${isLogin ? 1 : 8}" maxlength="200">`, isLogin ? '' : 'At least 8 characters')}
          <button class="btn btn-primary btn-block" type="submit">${isLogin ? 'Sign in' : 'Create account'}</button>
        </form>
        <p class="auth-switch">${isLogin
          ? html`New here? <a href="/app/register${next ? '?next=' + encodeURIComponent(next) : ''}">Create an account</a>`
          : html`Already have an account? <a href="/app/login${next ? '?next=' + encodeURIComponent(next) : ''}">Sign in</a>`}</p>
      </div>
    </main>`);
  const form = el.querySelector('form');
  form.elements[0].focus();
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const r = await submitForm(form, (d) => api.post(isLogin ? '/auth/login' : '/auth/register', d));
    if (r) { state.user = r.user; navigate(safeNext, { replace: true }); }
  });
}

export const brandMark = () => html`<svg class="brand-mark" viewBox="0 0 32 32" aria-hidden="true"><rect width="32" height="32" rx="9" fill="currentColor"/><path d="M8 21l6-11 4 7 2-3 4 7z" fill="var(--bg)"/><circle cx="22" cy="10" r="2" fill="var(--bg)"/></svg>`;
