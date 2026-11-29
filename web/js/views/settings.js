// Trip settings: details, "You are", travellers, members & roles, invites (share), exchange rates, delete.
import { html, render } from '../core/html.js';
import { api } from '../core/api.js';
import { state, canEdit, isOwner, syncNow, tripPath } from '../core/store.js';
import { openModal, confirmDialog, submitForm, field, icon, toast, attempt } from '../core/ui.js';
import { dateLong, ago } from '../core/format.js';

// Role names stay English (glossary); a Vietnamese hint explains them.
const ROLE_HINT = { owner: 'toàn quyền', editor: 'được sửa kế hoạch', viewer: 'chỉ xem (vẫn góp ý được)' };

export async function mount(el, { query, navigate }) {
  const draw = async () => {
    const v = state.view;
    const t = v.trip;
    const invites = isOwner() ? (await api.get(tripPath('/invites'))).invites : [];
    const edit = canEdit();
    render(el, html`<div class="page settings">
      <div class="tools"><div class="toolbar"><h2 class="grow">Cài đặt chuyến đi</h2><span class="chip" title="${ROLE_HINT[v.role] || ''}">Bạn là ${v.role}</span></div></div>
      ${query.get('welcome') ? html`<div class="notice">${icon('info')}<span>Chào mừng bạn. Hãy chọn tên của bạn bên dưới để góp ý, đánh dấu và khoản chi được ghi đúng cho bạn.</span></div>` : ''}

      <section class="card set-sec" id="you"><h3>Bạn là</h3>
        <p class="small muted">Chọn người đi là bạn trong chuyến đi này. Góp ý, đánh dấu “xong” và khoản chi được ghi dưới tên này.</p>
        <div class="row gap wrap-row">${v.people.map((p) => {
          const mine = v.me && v.me.person_id === p.id;
          const taken = p.user_id && !mine;
          return html`<button type="button" class="btn ${mine ? 'btn-primary' : ''}" data-claim="${p.id}" ${taken ? 'disabled' : ''} title="${taken ? 'Thành viên khác đã nhận tên này' : ''}">
            <span class="dot pc-${p.color}"></span>${p.name}${mine ? ' (bạn)' : taken ? ' · đã có người nhận' : ''}</button>`;
        })}</div></section>

      <section class="card set-sec"><h3>Thông tin chuyến đi</h3>
        <form class="form" data-trip novalidate>
          <div class="grid2">${field('Tên', html`<input name="title" required maxlength="120" value="${t.title}" ${edit ? '' : 'disabled'}>`)}
            ${field('Emoji / cờ', html`<input name="flag" maxlength="16" value="${t.flag || ''}" ${edit ? '' : 'disabled'}>`)}</div>
          ${field('Tuyến đi', html`<input name="subtitle" maxlength="300" value="${t.subtitle || ''}" ${edit ? '' : 'disabled'}>`, 'Ngăn cách các nơi bằng " · ", hiển thị dưới tên chuyến đi')}
          <div class="grid3">${field('Ngày đầu', html`<input type="date" name="start_date" value="${t.start_date || ''}" ${edit ? '' : 'disabled'}>`)}
            ${field('Ngày cuối', html`<input type="date" name="end_date" value="${t.end_date || ''}" ${edit ? '' : 'disabled'}>`)}
            ${field('Số người đi (để tính giá mỗi người)', html`<input type="number" name="pax" data-type="int" min="1" max="50" value="${t.pax}" ${edit ? '' : 'disabled'}>`)}</div>
          <div class="grid2">${field('Tiền tệ chính', html`<input name="base_currency" maxlength="3" value="${t.base_currency}" ${edit ? '' : 'disabled'}>`, 'Các khoản tổng và giá mỗi người tính theo tiền tệ này')}
            ${field('Ghi chú chuyến đi', html`<textarea name="notes" data-type="lines" rows="2" ${edit ? '' : 'disabled'}>${(t.notes || []).join('\n')}</textarea>`, 'Mỗi dòng một ghi chú')}</div>
          ${edit ? html`<div class="form-actions"><button class="btn btn-primary" type="submit">Lưu thông tin</button></div>` : ''}
        </form></section>

      <section class="card set-sec"><h3>Người đi</h3>
        <ul class="set-list">${v.people.map((p) => html`<li><span class="dot pc-${p.color}"></span><b class="grow">${p.name}</b>
          <span class="small faint">${p.user_id ? (v.members.find((m) => m.user_id === p.user_id) || {}).display_name || 'thành viên' : 'chưa có người nhận'}</span>
          ${edit ? html`<button type="button" class="icon-btn" data-rename="${p.id}" aria-label="Đổi tên ${p.name}">${icon('edit')}</button>
            <button type="button" class="icon-btn" data-remove-person="${p.id}" aria-label="Xóa ${p.name}">${icon('trash')}</button>` : ''}</li>`)}</ul>
        ${edit ? html`<form class="row gap" data-add-person novalidate><input name="name" maxlength="40" placeholder="Thêm người đi" required><button class="btn" type="submit">${icon('plus')}Thêm</button></form>` : ''}
      </section>

      <section class="card set-sec"><h3>Thành viên</h3>
        <ul class="set-list">${v.members.map((m) => html`<li><b class="grow">${m.display_name}${m.user_id === state.user.id ? ' (bạn)' : ''}</b>
          ${m.email ? html`<span class="small faint">${m.email}</span>` : ''}
          ${isOwner() && m.user_id !== state.user.id
            ? html`<select data-role="${m.user_id}" aria-label="Vai trò của ${m.display_name}">${['owner', 'editor', 'viewer'].map((r) => html`<option value="${r}" ${m.role === r ? 'selected' : ''}>${r} · ${ROLE_HINT[r]}</option>`)}</select>
              <button type="button" class="icon-btn" data-kick="${m.user_id}" aria-label="Xóa ${m.display_name}">${icon('trash')}</button>`
            : html`<span class="chip" title="${ROLE_HINT[m.role] || ''}">${m.role}</span>`}</li>`)}</ul>
        <button type="button" class="btn btn-danger-ghost btn-sm" data-leave>${icon('logout')}Rời chuyến đi</button>
      </section>

      ${isOwner() ? html`<section class="card set-sec" id="share"><h3>Chia sẻ · mã mời</h3>
        <p class="small muted">Gửi mã mời (hoặc đường dẫn) cho bạn bè. Họ đăng nhập, tham gia bằng mã, rồi chọn tên của mình. Mã chỉ hiển thị một lần, bạn có thể tạo mã mới bất cứ lúc nào.</p>
        <form class="row gap wrap-row" data-invite novalidate>
          <select name="role" aria-label="Vai trò"><option value="editor">Editor · được sửa kế hoạch</option><option value="viewer">Viewer · chỉ xem (vẫn góp ý được)</option></select>
          <select name="expires_days" data-type="int" aria-label="Hết hạn"><option value="7">Hết hạn sau 7 ngày</option><option value="30">30 ngày</option><option value="">Không hết hạn</option></select>
          <select name="max_uses" data-type="int" aria-label="Số lượt dùng"><option value="1">1 người</option><option value="5">Tối đa 5 người</option><option value="">Không giới hạn</option></select>
          <button class="btn btn-primary" type="submit">${icon('share')}Tạo mã mời</button></form>
        <div class="invite-new"></div>
        ${invites.length ? html`<ul class="set-list">${invites.map((i) => html`<li class="${i.revoked_at ? 'faint' : ''}"><span class="mono">…${i.code_hint}</span><span class="chip">${i.role}</span>
          <span class="small faint grow">tạo ${ago(i.created_at)} · đã dùng ${i.uses}${i.max_uses ? `/${i.max_uses}` : ''}${i.expires_at ? ` · hết hạn ${dateLong(i.expires_at.slice(0, 10))}` : ''}${i.revoked_at ? ' · đã thu hồi' : ''}</span>
          ${i.revoked_at ? '' : html`<button type="button" class="btn btn-sm" data-revoke="${i.id}">Thu hồi</button>`}</li>`)}</ul>` : ''}
      </section>` : ''}

      <section class="card set-sec"><h3>Tỷ giá</h3>
        <p class="small muted">Tỷ giá của kế hoạch: 1 đơn vị tiền tệ bằng bao nhiêu ${t.base_currency}. Dùng cho giá nội tệ và khoản chi mới (mỗi khoản chi giữ tỷ giá lúc được lưu).</p>
        <ul class="set-list">${v.fx.map((f) => html`<li><b class="mono">1 ${f.currency}</b><span class="grow">= ${f.rate_to_base} ${t.base_currency}</span><span class="small faint">${f.as_of || ''} ${f.source || ''}</span>
          ${edit ? html`<button type="button" class="icon-btn" data-del-fx="${f.currency}" aria-label="Xóa ${f.currency}">${icon('trash')}</button>` : ''}</li>`)}</ul>
        ${edit ? html`<form class="row gap wrap-row" data-fx novalidate><input name="currency" maxlength="3" placeholder="JPY" class="mono fx-cur" required>
          <input name="rate_to_base" data-type="number" type="number" step="any" min="0" placeholder="Tỷ giá" required class="fx-rate">
          <input name="as_of" type="date" class="fx-date" aria-label="Ngày áp dụng"><input name="source" maxlength="200" placeholder="Nguồn" class="fx-src">
          <button class="btn" type="submit">Lưu tỷ giá</button></form>` : ''}
      </section>

      ${isOwner() ? html`<section class="card set-sec danger"><h3>Xóa chuyến đi</h3><p class="small muted">Xóa chuyến đi và mọi dữ liệu bên trong cho tất cả thành viên. Không thể hoàn tác.</p>
        <button type="button" class="btn btn-danger" data-delete-trip>${icon('trash')}Xóa chuyến đi…</button></section>` : ''}
    </div>`);
    wire();
  };

  const wire = () => {
    const v = state.view;
    el.querySelectorAll('[data-claim]').forEach((b) => b.addEventListener('click', () => attempt(async () => { await api.post(tripPath(`/people/${b.dataset.claim}/claim`)); await syncNow(); }, 'Đã lưu: đây là bạn')));
    el.querySelector('[data-trip]')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      const r = await submitForm(e.target, (d) => api.patch(tripPath(''), { ...d, base_currency: (d.base_currency || '').toUpperCase(), notes: d.notes || [], version: state.trip.version }), { onConflict: () => syncNow() });
      if (r) { await syncNow(); toast('Đã lưu thông tin chuyến đi', { kind: 'ok' }); }
    });
    el.querySelector('[data-add-person]')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      const r = await submitForm(e.target, (d) => api.post(tripPath('/people'), d));
      if (r) await syncNow();
    });
    el.querySelectorAll('[data-rename]').forEach((b) => b.addEventListener('click', () => {
      const p = v.people.find((x) => x.id === b.dataset.rename);
      openModal({ title: `Đổi tên ${p.name}`, body: html`<form class="form" novalidate>${field('Tên', html`<input name="name" required maxlength="40" value="${p.name}">`)}
        ${field('Màu', html`<select name="color" data-type="int">${[1, 2, 3, 4, 5, 6, 7, 8].map((c) => html`<option value="${c}" ${p.color === c ? 'selected' : ''}>Màu ${c}</option>`)}</select>`)}
        <div class="form-actions"><button class="btn btn-primary" type="submit">Lưu</button></div></form>`,
      onMount: (dlg, close) => dlg.querySelector('form').addEventListener('submit', async (e) => {
        e.preventDefault();
        const r = await submitForm(e.target, (d) => api.patch(tripPath(`/people/${p.id}`), { ...d, version: p.version }));
        if (r) { close(); await syncNow(); }
      }) });
    }));
    el.querySelectorAll('[data-remove-person]').forEach((b) => b.addEventListener('click', async () => {
      const p = v.people.find((x) => x.id === b.dataset.removePerson);
      if (await confirmDialog(`Xóa ${p.name} khỏi danh sách người đi? Các góp ý của người này cũng bị xóa.`, { okLabel: 'Xóa', danger: true })) await attempt(async () => { await api.del(tripPath(`/people/${p.id}`), { version: p.version }); await syncNow(); });
    }));
    el.querySelectorAll('[data-role]').forEach((s) => s.addEventListener('change', () => attempt(async () => { await api.patch(tripPath(`/members/${s.dataset.role}`), { role: s.value }); await syncNow(); }, 'Đã cập nhật vai trò')));
    el.querySelectorAll('[data-kick]').forEach((b) => b.addEventListener('click', async () => {
      if (await confirmDialog('Xóa thành viên này khỏi chuyến đi?', { okLabel: 'Xóa', danger: true })) await attempt(async () => { await api.del(tripPath(`/members/${b.dataset.kick}`)); await syncNow(); });
    }));
    el.querySelector('[data-leave]').addEventListener('click', async () => {
      if (await confirmDialog('Rời chuyến đi? Bạn sẽ cần một mã mời mới để quay lại.', { okLabel: 'Rời chuyến đi', danger: true })) {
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
      render(el.querySelector('.invite-new'), html`<div class="card card-soft invite-box"><div class="eyebrow">Mã mời mới · ${r.invite.role} · chỉ hiển thị một lần</div>
        <div class="row gap wrap-row"><code class="mono invite-code">${r.invite.code}</code><button type="button" class="btn btn-sm" data-copy="${link}">${icon('copy')}Sao chép đường dẫn</button></div>
        <p class="tiny faint">${link}</p></div>`);
      el.querySelector('[data-copy]').addEventListener('click', async (ev) => {
        try { await navigator.clipboard.writeText(ev.currentTarget.dataset.copy); toast('Đã sao chép đường dẫn', { kind: 'ok' }); } catch { toast('Không sao chép được, hãy chọn đường dẫn rồi sao chép', { kind: 'warn' }); }
      });
    });
    el.querySelectorAll('[data-revoke]').forEach((b) => b.addEventListener('click', () => attempt(async () => { await api.del(tripPath(`/invites/${b.dataset.revoke}`)); await draw(); }, 'Đã thu hồi mã mời')));
    el.querySelector('[data-fx]')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      const r = await submitForm(e.target, (d) => api.put(tripPath(`/fx/${encodeURIComponent((d.currency || '').toUpperCase())}`), { rate_to_base: d.rate_to_base, as_of: d.as_of, source: d.source }));
      if (r) { await syncNow(); }
    });
    el.querySelectorAll('[data-del-fx]').forEach((b) => b.addEventListener('click', () => attempt(async () => { await api.del(tripPath(`/fx/${b.dataset.delFx}`)); await syncNow(); })));
    el.querySelector('[data-delete-trip]')?.addEventListener('click', () => {
      openModal({ title: 'Xóa chuyến đi', body: html`<form class="form" novalidate><p>Nhập <b>${state.trip.title}</b> để xác nhận.</p>${field('Tên chuyến đi', html`<input name="confirm_title" required autocomplete="off">`)}
        <div class="form-actions"><button type="button" class="btn" data-close>Hủy</button><button class="btn btn-danger" type="submit">Xóa vĩnh viễn</button></div></form>`,
      onMount: (dlg, close) => dlg.querySelector('form').addEventListener('submit', async (e) => {
        e.preventDefault();
        const r = await submitForm(e.target, (d) => api.del(tripPath(''), d));
        if (r) { close(); state.trip = null; navigate('/'); toast('Đã xóa chuyến đi'); }
      }) });
    });
  };

  await draw();
  if (location.hash === '#you' || location.hash === '#share') el.querySelector(location.hash)?.scrollIntoView();
  return { refresh: draw };
}
