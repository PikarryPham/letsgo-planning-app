// Account: display name, password, sign out.
// Sign out with writes still waiting on this device (offline outbox): try to send them first, then warn that the rest
// will be lost and clear the queue of this user (privacy on shared devices).
import { html, render } from '../core/html.js';
import { api, outbox } from '../core/api.js';
import { state } from '../core/store.js';
import { submitForm, field, icon, toast, confirmDialog } from '../core/ui.js';

export const title = 'Tài khoản';

export async function mount(el, { navigate }) {
  const u = state.user;
  render(el, html`<main id="main" class="auth"><div class="auth-card card">
    <a class="btn btn-ghost btn-sm" href="/app/">${icon('back')}Chuyến đi của bạn</a>
    <h1>Tài khoản</h1><p class="muted">${u.email}</p>
    <form class="form" data-name novalidate>
      ${field('Tên hiển thị', html`<input name="display_name" required maxlength="60" value="${u.display_name}">`)}
      <button class="btn" type="submit">Lưu tên</button>
    </form>
    <form class="form" data-pw novalidate>
      <h2 class="h3">Đổi mật khẩu</h2>
      ${field('Mật khẩu hiện tại', html`<input name="current_password" type="password" autocomplete="current-password">`)}
      ${field('Mật khẩu mới', html`<input name="new_password" type="password" autocomplete="new-password" minlength="8">`)}
      <button class="btn" type="submit">Đổi mật khẩu</button>
    </form>
    <button class="btn btn-danger-ghost btn-block" type="button" data-logout>${icon('logout')}Đăng xuất</button>
  </div></main>`);
  el.querySelector('[data-name]').addEventListener('submit', async (e) => {
    e.preventDefault();
    const r = await submitForm(e.target, (d) => api.patch('/auth/me', d));
    if (r) { state.user = r.user; toast('Đã lưu', { kind: 'ok' }); }
  });
  el.querySelector('[data-pw]').addEventListener('submit', async (e) => {
    e.preventDefault();
    const r = await submitForm(e.target, (d) => api.patch('/auth/me', d));
    if (r) { e.target.reset(); toast('Đã đổi mật khẩu', { kind: 'ok' }); }
  });
  el.querySelector('[data-logout]').addEventListener('click', async (ev) => {
    const btn = ev.currentTarget;
    btn.disabled = true;
    try {
      if (outbox.count()) await outbox.flush();
      const n = outbox.count();
      if (n) {
        const ok = await confirmDialog(`${n} thay đổi trên thiết bị này chưa được gửi (không có kết nối). Nếu đăng xuất bây giờ, các thay đổi này sẽ mất. Vẫn đăng xuất?`, { okLabel: 'Đăng xuất và bỏ thay đổi', danger: true });
        if (!ok) return;
      }
      try { await api.post('/auth/logout'); } catch (e) { toast(e.status === 0 ? 'Bạn đang ngoại tuyến: cần có kết nối để đăng xuất.' : e.message, { kind: 'error' }); return; }
      outbox.clear();
      outbox.setUser(null);
      state.user = null;
      navigate('/login', { replace: true });
    } finally {
      btn.disabled = false;
    }
  });
}
