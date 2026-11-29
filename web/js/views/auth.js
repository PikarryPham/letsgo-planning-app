// Sign in / create account.
import { html, render } from '../core/html.js';
import { api } from '../core/api.js';
import { state } from '../core/store.js';
import { submitForm, field } from '../core/ui.js';

export const title = 'Đăng nhập';

export async function mount(el, { mode, query, navigate }) {
  const isLogin = mode === 'login';
  const next = query.get('next');
  const safeNext = next && next.startsWith('/app/') && !next.startsWith('//') ? next : '/';
  render(el, html`
    <main id="main" class="auth">
      <div class="auth-card card">
        <div class="brand">${brandMark()}<span>Kế hoạch du lịch</span></div>
        <h1>${isLogin ? 'Đăng nhập' : 'Tạo tài khoản'}</h1>
        <p class="muted">${isLogin ? 'Cùng nhau lên kế hoạch chuyến đi: lịch trình, chỗ ở, chi tiêu chung và việc cần chuẩn bị.' : 'Một tài khoản cho mọi chuyến đi. Mời bạn bè bằng mã mời.'}</p>
        <form class="form" novalidate>
          ${isLogin ? '' : field('Tên hiển thị', html`<input name="display_name" autocomplete="name" required maxlength="60">`, 'Hiển thị cho những người đi cùng bạn')}
          ${field('Email', html`<input name="email" type="email" autocomplete="email" required maxlength="254">`)}
          ${field('Mật khẩu', html`<input name="password" type="password" autocomplete="${isLogin ? 'current-password' : 'new-password'}" required minlength="${isLogin ? 1 : 8}" maxlength="200">`, isLogin ? '' : 'Ít nhất 8 ký tự')}
          <button class="btn btn-primary btn-block" type="submit">${isLogin ? 'Đăng nhập' : 'Tạo tài khoản'}</button>
        </form>
        <p class="auth-switch">${isLogin
          ? html`Bạn mới dùng? <a href="/app/register${next ? '?next=' + encodeURIComponent(next) : ''}">Tạo tài khoản</a>`
          : html`Đã có tài khoản? <a href="/app/login${next ? '?next=' + encodeURIComponent(next) : ''}">Đăng nhập</a>`}</p>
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
