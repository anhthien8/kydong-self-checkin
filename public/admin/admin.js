'use strict';
/* Trang quản trị tự check-in — Khách sạn Kỳ Đồng */

const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fmtDate = (d) => (d ? d.split('-').reverse().join('/') : '');
const fmtMoney = (n) => Number(n || 0).toLocaleString('vi-VN') + 'đ';
const STATUS = { confirmed: 'Chờ check-in', registered: 'Đã khai báo', checked_in: 'Đã nhận phòng', checked_out: 'Đã trả phòng', cancelled: 'Đã huỷ' };

const state = { tab: 'today', rooms: [], settings: {}, bookings: [], view: 'upcoming', q: '', refresh: null };

async function api(path, opts = {}) {
  const res = await fetch('/api/admin' + path, {
    method: opts.method || 'GET',
    headers: opts.body ? { 'content-type': 'application/json' } : {},
    body: opts.body ? JSON.stringify(opts.body) : undefined,
    credentials: 'same-origin',
  });
  let data = {};
  try { data = await res.json(); } catch { /* ignore */ }
  if (res.status === 401 && !opts.noRedirect) { showLogin(); throw new Error('Phiên đăng nhập hết hạn'); }
  if (!res.ok) throw new Error(data.error || 'Lỗi máy chủ');
  return data;
}

function toast(msg, isErr = false) {
  const el = $('#toast');
  el.textContent = msg;
  el.className = 'toast' + (isErr ? ' err' : '');
  clearTimeout(toast.t);
  toast.t = setTimeout(() => el.classList.add('hidden'), 3000);
}

/* ------------------------------ Đăng nhập ------------------------------ */

function showLogin() {
  $('#shell').classList.add('hidden');
  $('#login').classList.remove('hidden');
  clearInterval(state.refresh);
  setTimeout(() => $('#pw').focus(), 50);
}
$('#loginForm').onsubmit = async (e) => {
  e.preventDefault();
  try {
    await api('/login', { method: 'POST', body: { password: $('#pw').value }, noRedirect: true });
    $('#pw').value = '';
    $('#loginErr').innerHTML = '';
    start();
  } catch (err) {
    $('#loginErr').innerHTML = `<div class="alert err">${err.message === 'wrong_password' ? 'Sai mật khẩu' : err.message === 'too_many' ? 'Thử quá nhiều lần, đợi 15 phút' : esc(err.message)}</div>`;
  }
};
$('#logout').onclick = async () => { await api('/logout', { method: 'POST', body: {} }).catch(() => {}); showLogin(); };

async function start() {
  $('#login').classList.add('hidden');
  $('#shell').classList.remove('hidden');
  await Promise.all([loadRooms(), loadSettings()]);
  switchTab(state.tab);
  clearInterval(state.refresh);
  state.refresh = setInterval(() => {
    if ((state.tab === 'today' || state.tab === 'bookings') && !$('#modal').open && document.visibilityState === 'visible') renderTab(true);
  }, 20000);
}

async function loadRooms() { state.rooms = await api('/rooms'); }
async function loadSettings() {
  state.settings = await api('/settings');
  $('#hotelName').textContent = state.settings.hotel_name || 'Kỳ Đồng';
}

$$('#tabs button').forEach((b) => { b.onclick = () => switchTab(b.dataset.tab); });
function switchTab(tab) {
  state.tab = tab;
  $$('#tabs button').forEach((b) => b.classList.toggle('on', b.dataset.tab === tab));
  renderTab();
}
function renderTab(silent) {
  const fn = { today: tToday, bookings: tBookings, rooms: tRooms, qr: tQR, settings: tSettings }[state.tab];
  return fn(silent).catch((e) => toast(e.message, true));
}

/* ------------------------------ Hôm nay ------------------------------ */

function flags(b) {
  const out = [];
  if (b.status === 'cancelled' || b.status === 'checked_out') return '';
  if (!b.room_id) out.push('<span class="flag red">Chưa gán phòng</span>');
  if (b.balance > 0) out.push(`<span class="flag ${b.requirePrepay ? 'red' : ''}">Còn ${fmtMoney(b.balance)}</span>`);
  if (b.paymentClaimed && b.balance > 0) out.push('<span class="flag">💸 Khách báo đã CK</span>');
  if (b.status === 'registered' && !b.timeOk) out.push(`<span class="flag">Chờ giờ ${esc(b.earliest.slice(11))}</span>`);
  if (b.cardMode && !b.cardOk && b.status !== 'checked_in') out.push(`<span class="flag ${b.check_in <= (state.today || '') ? 'red' : ''}">💳 Chưa ghi thẻ</span>`);
  if (b.idCheck && !b.idOk && b.status === 'registered') out.push('<span class="flag red">🆔 Chưa xem giấy tờ</span>');
  if (b.ext_source === 'cloudbeds') out.push('<span class="flag">☁ Cloudbeds</span>');
  return out.length ? `<div class="flags">${out.join('')}</div>` : '';
}

function quickActions(b) {
  const a = [];
  if (['confirmed', 'registered', 'checked_in'].includes(b.status) && b.balance > 0) a.push(`<button class="btn small ok" data-act="mark_paid" data-id="${b.id}">Đã thu đủ</button>`);
  if (b.status === 'registered' && !b.timeOk) a.push(`<button class="btn small ghost" data-act="release_early" data-id="${b.id}">Cho nhận sớm</button>`);
  if (b.cardMode && !b.cardOk && b.room_id && ['confirmed', 'registered'].includes(b.status)) a.push(`<button class="btn small ok" data-act="card_ready" data-id="${b.id}">Đã ghi thẻ</button>`);
  if (b.idCheck && !b.idOk && b.status === 'registered') a.push(`<button class="btn small ok" data-act="id_checked" data-id="${b.id}">Đã xem giấy tờ</button>`);
  if (b.status === 'checked_in') a.push(`<button class="btn small ghost" data-act="check_out" data-id="${b.id}">Trả phòng</button>`);
  return `<div class="actions">${a.join('')}</div>`;
}

function bookingTable(list, withActions) {
  if (!list.length) return '<div class="card muted center">Không có đặt phòng nào.</div>';
  return `<div class="tbl-wrap"><table>
    <thead><tr><th>Mã</th><th>Khách</th><th>Ngày</th><th>Phòng</th><th>Trạng thái</th>${withActions ? '<th></th>' : ''}</tr></thead>
    <tbody>${list.map((b) => `
      <tr class="click" data-open="${b.id}">
        <td><b>${esc(b.code)}</b><div class="muted" style="font-size:.8rem">${esc(b.source || '')}</div></td>
        <td>${esc(b.guest_name)}<div class="muted" style="font-size:.85rem">${esc(b.phone || '')} · ${b.adults} NL${b.children ? ` ${b.children} TE` : ''}</div></td>
        <td>${fmtDate(b.check_in)} → ${fmtDate(b.check_out)}</td>
        <td><b>${esc(b.room_number || '—')}</b></td>
        <td><span class="badge ${b.status}">${STATUS[b.status] || b.status}</span>${flags(b)}</td>
        ${withActions ? `<td>${quickActions(b)}</td>` : ''}
      </tr>`).join('')}</tbody></table></div>`;
}

function bindTable(root) {
  $$('[data-open]', root).forEach((tr) => {
    tr.onclick = (e) => { if (!e.target.closest('button')) openDetail(Number(tr.dataset.open)); };
  });
  $$('[data-act]', root).forEach((btn) => {
    btn.onclick = async (e) => {
      e.stopPropagation();
      await doAction(Number(btn.dataset.id), btn.dataset.act);
    };
  });
}

const ACTION_CONFIRM = {
  mark_paid: 'Xác nhận đã nhận đủ tiền cho booking này?',
  check_out: 'Đánh dấu khách đã trả phòng? Link check-in của khách sẽ bị vô hiệu.',
  cancel: 'Huỷ booking này?',
  reset: 'Xoá toàn bộ thông tin khách đã khai báo để khách làm lại từ đầu?',
  force_checkin: 'Mở mã phòng cho khách ngay (bỏ qua điều kiện thanh toán/giờ/xem giấy tờ gốc)?',
  card_ready: 'Xác nhận đã GHI THẺ đúng phòng và BỎ THẺ VÀO Ô HỘP KHOÁ?',
  id_checked: 'Xác nhận bạn ĐÃ XEM GIẤY TỜ GỐC của khách và khớp với thông tin đã khai?',
};
async function doAction(id, action) {
  if (ACTION_CONFIRM[action] && !confirm(ACTION_CONFIRM[action])) return;
  try {
    await api(`/bookings/${id}/action`, { method: 'POST', body: { action } });
    toast('Đã cập nhật');
    if ($('#modal').open) openDetail(id);
    renderTab(true);
  } catch (e) { toast(e.message, true); }
}

async function tToday() {
  const r = await api('/bookings?view=today');
  state.today = r.today;
  const list = r.bookings.filter((b) => b.status !== 'cancelled');
  const arrivals = list.filter((b) => b.check_in === r.today);
  const done = arrivals.filter((b) => b.status === 'checked_in');
  const cards = r.cards || [];
  const unmatched = r.unmatched_payments || [];
  const roomOf = (b) => state.rooms.find((x) => x.id === b.room_id);
  const who = (b) => `${esc(b.guest_name)} <span class="muted">· ${esc(b.code)} · ${fmtDate(b.check_in)} → ${fmtDate(b.check_out)}</span>`;

  // Mỗi việc = 1 dòng + 1 nút. Làm hết danh sách này là xong việc trong ngày.
  const tasks = [];
  const seen = new Set();
  for (const b of [...arrivals, ...cards, ...list.filter((x) => x.status === 'registered')]) {
    if (b.room_id || seen.has(b.id) || ['checked_in', 'checked_out'].includes(b.status)) continue;
    seen.add(b.id);
    tasks.push({ b, icon: '🛏', title: 'Gán phòng', sub: who(b), btn: `<button class="btn small" data-assign="${b.id}">Gán phòng</button>` });
  }
  for (const b of list.filter((x) => x.paymentClaimed && x.balance > 0)) {
    tasks.push({ b, icon: '💸', title: `Kiểm tra tiền về: ${fmtMoney(b.balance)}`, sub: `${who(b)} — khách báo đã chuyển khoản`, btn: `<button class="btn small ok" data-act="mark_paid" data-id="${b.id}">Đã nhận tiền</button>` });
  }
  for (const b of cards) {
    const room = roomOf(b);
    if (!room) continue;
    const box = [room.key_box ? `bỏ vào ô <b>${esc(room.key_box)}</b>` : '', (b.door_code || room.door_code) ? `mã ô <code>${esc(b.door_code || room.door_code)}</code>` : ''].filter(Boolean).join(', ');
    tasks.push({ b, icon: '💳', title: `Ghi thẻ phòng ${esc(room.number)}${b.check_in > r.today ? ' (cho ngày mai)' : ''}`, sub: `${box ? box + ' — ' : ''}${who(b)}`, btn: `<button class="btn small ok" data-act="card_ready" data-id="${b.id}">Đã ghi thẻ</button>` });
  }
  for (const b of list.filter((x) => x.status === 'registered' && x.idCheck && !x.idOk)) {
    tasks.push({ b, icon: '🆔', title: 'Xem giấy tờ gốc', sub: who(b), btn: `<button class="btn small ok" data-act="id_checked" data-id="${b.id}">Đã xem giấy tờ</button>` });
  }
  for (const b of list.filter((x) => x.status === 'checked_in' && x.check_out <= r.today)) {
    tasks.push({ b, icon: '🧹', title: `Trả phòng ${esc(b.room_number || '')}`, sub: who(b) + (b.balance > 0 ? ` — <b>còn thu ${fmtMoney(b.balance)}</b>` : ''), btn: `<button class="btn small ghost" data-act="check_out" data-id="${b.id}">Trả phòng</button>` });
  }

  $('#view').innerHTML = `
    <div class="toolbar"><h1>Hôm nay · ${fmtDate(r.today)}</h1>
      <button class="btn" id="newB">+ Booking mới</button></div>
    <p class="muted" style="margin-top:0">Khách đến hôm nay: <b>${arrivals.length}</b> · Đã tự nhận phòng: <b>${done.length}</b></p>
    <h2>Cần làm ngay${tasks.length ? ` (${tasks.length})` : ''}</h2>
    ${tasks.length ? `<div class="tasks">${tasks.map((t) => `
      <div class="task click" data-open="${t.b.id}">
        <span class="t-ic">${t.icon}</span>
        <div class="t-main"><b>${t.title}</b><div class="t-sub">${t.sub}</div></div>
        ${t.btn}
      </div>`).join('')}</div>` : '<div class="card center task-empty">✅ Không có việc cần làm.</div>'}
    ${unmatched.length ? `<h2 style="margin-top:1.2rem">💰 Tiền vào chưa khớp booking (SePay)</h2>${paymentTable(unmatched)}` : ''}
    <h2 style="margin-top:1.2rem">Khách đang / sắp lưu trú</h2>
    ${bookingTable(list, true)}`;
  $('#newB').onclick = () => openForm();
  bindTable($('#view'));
  bindPayments($('#view'));
  $$('.tasks [data-assign]').forEach((btn) => {
    btn.onclick = async (e) => {
      e.stopPropagation();
      try { const d = await api(`/bookings/${btn.dataset.assign}`); openForm(d.booking); } catch (err) { toast(err.message, true); }
    };
  });
}

function paymentTable(list) {
  return `<div class="tbl-wrap"><table>
    <thead><tr><th>Thời gian</th><th>Số tiền</th><th>Nội dung chuyển khoản</th><th></th></tr></thead>
    <tbody>${list.map((p) => `<tr>
      <td>${esc(p.txn_date || p.created_at)}</td><td><b>${fmtMoney(p.amount)}</b></td>
      <td>${esc(p.content)}</td>
      <td><div class="actions"><button class="btn small" data-assign="${p.id}">Gán cho booking…</button>
        <button class="btn small ghost" data-ignore="${p.id}">Bỏ qua</button></div></td></tr>`).join('')}</tbody></table></div>`;
}

function bindPayments(root) {
  $$('[data-assign]', root).forEach((btn) => {
    btn.onclick = async () => {
      const code = prompt('Nhập mã booking để cộng khoản tiền này vào:');
      if (!code) return;
      try { await api(`/payments/${btn.dataset.assign}/assign`, { method: 'POST', body: { code: code.trim() } }); toast('Đã cộng tiền vào booking'); renderTab(true); } catch (e) { toast(e.message, true); }
    };
  });
  $$('[data-ignore]', root).forEach((btn) => {
    btn.onclick = async () => {
      if (!confirm('Bỏ qua giao dịch này (không phải tiền phòng)?')) return;
      try { await api(`/payments/${btn.dataset.ignore}/ignore`, { method: 'POST', body: {} }); renderTab(true); } catch (e) { toast(e.message, true); }
    };
  });
}

/* ------------------------------ Đặt phòng ------------------------------ */

async function tBookings(silent) {
  const qs = new URLSearchParams({ view: state.view, q: state.q });
  const r = await api('/bookings?' + qs);
  const focused = document.activeElement && document.activeElement.id === 'q';
  $('#view').innerHTML = `
    <div class="toolbar"><h1>Đặt phòng</h1>
      <input id="q" type="text" placeholder="Tìm mã, tên, SĐT…" value="${esc(state.q)}">
      <select id="v"><option value="upcoming">Sắp tới & đang ở</option><option value="all">Tất cả</option></select>
      <button class="btn" id="newB">+ Booking mới</button></div>
    ${bookingTable(r.bookings, false)}
    <div style="height:1.5rem"></div>
    <fieldset><legend>📤 Xuất danh sách khách lưu trú (CSV, mở bằng Excel)</legend>
      <p class="muted" style="margin:.4rem 0">Dùng để khai báo lưu trú với công an / lưu sổ.</p>
      <div class="toolbar" style="margin:0">
        <label style="margin:0">Từ</label><input type="date" id="exFrom" value="${addDays(r.today, -7)}">
        <label style="margin:0">Đến</label><input type="date" id="exTo" value="${r.today}">
        <button class="btn ghost" id="exBtn">Tải file CSV</button></div>
    </fieldset>
    <fieldset><legend>📥 Nhập booking từ file CSV (ezCloud, Excel, Google Sheet…)</legend>
      <p class="muted" style="margin:.4rem 0">Xuất danh sách đặt phòng từ phần mềm quản lý / channel manager ra CSV rồi nhập vào đây.
        Booking trùng mã sẽ được cập nhật, không tạo trùng. Cột trạng thái chứa "huỷ/cancel" sẽ huỷ booking.
        <a href="/api/admin/import-template.csv">Tải file mẫu</a>.</p>
      <div class="toolbar" style="margin:0"><input type="file" id="csvFile" accept=".csv,text/csv"><button class="btn ghost" id="csvBtn">Nhập</button></div>
      <div id="csvOut">${state.importHtml || ''}</div>
    </fieldset>`;
  state.today = r.today;
  $('#csvBtn').onclick = async () => {
    const file = $('#csvFile').files[0];
    if (!file) return toast('Chọn file CSV trước', true);
    try {
      const out = await api('/import', { method: 'POST', body: { csv: await file.text() } });
      const s = out.summary;
      const label = { created: 'Tạo mới', updated: 'Cập nhật', cancelled: 'Huỷ', unchanged: 'Không đổi', skipped: 'Bỏ qua', error: 'Lỗi' };
      state.importHtml = `<div class="alert ${s.error ? 'warn' : 'ok'}" style="margin-top:.8rem">
        Tạo mới <b>${s.created}</b> · Cập nhật <b>${s.updated}</b> · Huỷ <b>${s.cancelled}</b> · Không đổi ${s.unchanged} · Bỏ qua ${s.skipped} · Lỗi <b>${s.error}</b>
        <ul style="margin:.5rem 0 0">${out.results.filter((x) => x.action !== 'unchanged').map((x) => `<li>${esc(x.code || '?')}: ${label[x.action] || x.action}${x.message ? ' — ' + esc(x.message) : ''}</li>`).join('')}</ul></div>`;
      await tBookings(true);
    } catch (e) { toast(e.message, true); }
  };
  $('#v').value = state.view;
  $('#v').onchange = (e) => { state.view = e.target.value; tBookings(); };
  let deb;
  $('#q').oninput = (e) => { clearTimeout(deb); deb = setTimeout(() => { state.q = e.target.value; tBookings(); }, 300); };
  if (focused && !silent) { const q = $('#q'); q.focus(); q.setSelectionRange(q.value.length, q.value.length); }
  $('#newB').onclick = () => openForm();
  $('#exBtn').onclick = () => { location.href = `/api/admin/export.csv?from=${$('#exFrom').value}&to=${$('#exTo').value}`; };
  bindTable($('#view'));
}
function addDays(d, n) { const x = new Date(d + 'T00:00:00Z'); x.setUTCDate(x.getUTCDate() + n); return x.toISOString().slice(0, 10); }

function openModal(html) {
  $('#modalBody').innerHTML = html;
  const m = $('#modal');
  if (!m.open) m.showModal();
  $$('[data-close]', m).forEach((b) => { b.onclick = () => m.close(); });
}

function openForm(b = null) {
  const today = new Date().toISOString().slice(0, 10);
  const v = b || { check_in: today, check_out: addDays(today, 1), adults: 2, children: 0, total_amount: 0, paid_amount: 0 };
  const rooms = state.rooms.filter((r) => r.active || r.id === v.room_id);
  openModal(`
    <form id="bf">
      <div class="modal-head"><h2>${b ? 'Sửa booking ' + esc(b.code) : 'Booking mới'}</h2><button type="button" class="btn ghost small" data-close>✕</button></div>
      <div class="grid2">
        <div><label>Tên khách đặt *</label><input name="guest_name" type="text" required value="${esc(v.guest_name)}"></div>
        <div><label>Số điện thoại * <span class="hint">(khách dùng 4 số cuối để xác minh)</span></label><input name="phone" type="tel" value="${esc(v.phone)}"></div>
        <div><label>Email</label><input name="email" type="email" value="${esc(v.email)}"></div>
        <div><label>Mã đặt phòng <span class="hint">(để trống sẽ tự tạo; có thể dùng mã OTA)</span></label><input name="code" type="text" value="${esc(v.code)}" style="text-transform:uppercase"></div>
        <div><label>Ngày nhận phòng *</label><input name="check_in" type="date" required value="${esc(v.check_in)}"></div>
        <div><label>Ngày trả phòng *</label><input name="check_out" type="date" required value="${esc(v.check_out)}"></div>
      </div>
      <div class="grid3">
        <div><label>Người lớn</label><input name="adults" type="number" min="1" max="10" value="${v.adults}"></div>
        <div><label>Trẻ em</label><input name="children" type="number" min="0" max="10" value="${v.children}"></div>
        <div><label>Nguồn</label><input name="source" type="text" list="sources" value="${esc(v.source)}"></div>
      </div>
      <datalist id="sources"><option value="Trực tiếp"><option value="Booking.com"><option value="Agoda"><option value="Traveloka"><option value="Airbnb"><option value="Facebook/Zalo"></datalist>
      <div class="grid2">
        <div><label>Phòng</label><select name="room_id"><option value="">— Chưa gán —</option>
          ${rooms.map((r) => `<option value="${r.id}" ${r.id === v.room_id ? 'selected' : ''}>${esc(r.number)}${r.type ? ' · ' + esc(r.type) : ''}</option>`).join('')}</select></div>
        <div><label>${cardMode() ? 'Mã mở ô hộp thẻ riêng cho lượt này' : 'Mã cửa riêng cho lượt ở này'} <span class="hint">(trống = dùng mã mặc định của phòng)</span></label><input name="door_code" type="text" value="${esc(v.door_code)}"></div>
        <div><label>Tổng tiền (đ)</label><input name="total_amount" type="number" min="0" step="1000" value="${v.total_amount}"></div>
        <div><label>Đã thanh toán (đ)</label><input name="paid_amount" type="number" min="0" step="1000" value="${v.paid_amount}"></div>
      </div>
      <label>Ghi chú</label><textarea name="notes">${esc(v.notes)}</textarea>
      <div id="formErr"></div>
      <div style="height:1rem"></div>
      <div class="actions" style="justify-content:flex-end"><button type="button" class="btn ghost" data-close>Huỷ</button><button class="btn" type="submit">Lưu</button></div>
    </form>`);
  $('#bf').onsubmit = async (e) => {
    e.preventDefault();
    const data = Object.fromEntries(new FormData(e.target));
    try {
      const saved = await api(b ? `/bookings/${b.id}` : '/bookings', { method: b ? 'PUT' : 'POST', body: data });
      toast('Đã lưu booking ' + saved.code);
      openDetail(saved.id);
      renderTab(true);
    } catch (err) { $('#formErr').innerHTML = `<div class="alert err">${esc(err.message)}</div>`; }
  };
}

const cardMode = () => state.settings.key_mode === 'card_box';

// Tin nhắn ngắn, vừa một màn hình Zalo: khách chỉ cần bấm link.
function guestMessage(b) {
  const s = state.settings;
  const base = s.base_url || location.origin;
  const key = cardMode() ? 'số phòng + mã hộp khoá lấy thẻ' : 'số phòng + mã mở cửa';
  return [
    `Chào ${b.guest_name}, ${s.hotel_name || 'Khách sạn Kỳ Đồng'} xác nhận phòng ${fmtDate(b.check_in)} → ${fmtDate(b.check_out)} (mã ${b.code}).`,
    s.require_id_check === '1'
      ? `Khi đến, anh/chị vui lòng đưa giấy tờ gốc (CCCD/hộ chiếu) cho nhân viên xem để nhận ${key}. Mở link, chụp CCCD/hộ chiếu để làm thủ tục trước:`
      : `Khách sạn TỰ NHẬN PHÒNG, không cần chờ lễ tân. Anh/chị mở link, chụp CCCD/hộ chiếu là nhận ${key}:`,
    `${base}/checkin/?code=${b.code}`,
    'Xác minh bằng 4 số cuối SĐT đặt phòng (hoặc họ tên đầy đủ).',
    b.balance > 0 ? `Còn thanh toán ${fmtMoney(b.balance)}: chuyển khoản theo mã QR trong link${s.sepay_api_key ? `, giữ đúng nội dung ${b.code} để hệ thống tự xác nhận` : ''}.` : '',
    `Nhận phòng từ ${s.checkin_time || '14:00'}, trả phòng trước ${s.checkout_time || '12:00'}.${s.hotline ? ` Cần hỗ trợ: ${s.hotline}` : ''}`,
  ].filter(Boolean).join('\n');
}

// zalo.me nhận số dạng 0xxxxxxxxx (VN) hoặc mã quốc gia + số
function zaloLink(phone) {
  let d = String(phone || '').replace(/[^0-9]/g, '');
  if (d.startsWith('84') && d.length >= 11) d = '0' + d.slice(2);
  return d.length >= 9 ? `https://zalo.me/${d}` : '';
}

async function openDetail(id) {
  const r = await api(`/bookings/${id}`);
  const b = r.booking;
  const room = state.rooms.find((x) => x.id === b.room_id);
  const doorCode = b.door_code || (room && room.door_code) || '';
  const act = (a, label, cls = 'ghost') => `<button class="btn small ${cls}" data-act="${a}" data-id="${b.id}">${label}</button>`;
  const actions = [];
  if (b.status !== 'cancelled' && b.status !== 'checked_out') {
    actions.push(`<button class="btn small" id="edit">Sửa</button>`);
    if (b.balance > 0) actions.push(act('mark_paid', 'Đã thu đủ', 'ok'));
    if (b.cardMode && b.status !== 'checked_in') {
      if (!b.card_ready) { if (b.room_id) actions.push(act('card_ready', '💳 Đã ghi thẻ & bỏ vào hộp', 'ok')); }
      else actions.push(act('card_unready', 'Đánh dấu thẻ chưa sẵn sàng'));
    }
    if (b.idCheck && !b.idOk && b.status === 'registered') actions.push(act('id_checked', '🆔 Đã xem giấy tờ', 'ok'));
    if (!b.early_release && b.status !== 'checked_in') actions.push(act('release_early', 'Cho nhận phòng sớm'));
    if (b.status !== 'checked_in') actions.push(act('force_checkin', 'Mở mã phòng ngay'));
    if (b.status === 'checked_in') actions.push(act('check_out', 'Trả phòng'));
    if (b.status !== 'confirmed') actions.push(act('reset', 'Cho khai báo lại'));
    actions.push(act('cancel', 'Huỷ booking', 'danger'));
  } else {
    actions.push(act('reset', 'Mở lại booking'));
  }
  openModal(`
    <div class="modal-head"><h2>${esc(b.code)} · ${esc(b.guest_name)}</h2><button type="button" class="btn ghost small" data-close>✕</button></div>
    <p><span class="badge ${b.status}">${STATUS[b.status]}</span> ${flags(b)}</p>
    <div class="grid2">
      <dl class="kv">
        <dt>Điện thoại</dt><dd>${esc(b.phone || '—')}</dd>
        <dt>Email</dt><dd>${esc(b.email || '—')}</dd>
        <dt>Ngày</dt><dd>${fmtDate(b.check_in)} → ${fmtDate(b.check_out)}</dd>
        <dt>Khách</dt><dd>${b.adults} NL${b.children ? `, ${b.children} TE` : ''}</dd>
        <dt>Nguồn</dt><dd>${esc(b.source || '—')}</dd>
      </dl>
      <dl class="kv">
        <dt>Phòng</dt><dd>${esc(b.room_number || 'Chưa gán')}</dd>
        ${b.cardMode ? `<dt>Ô hộp thẻ</dt><dd>${esc((room && room.key_box) || '—')}</dd>
        <dt>Mã mở ô</dt><dd>${esc(doorCode || '—')}</dd>
        <dt>Thẻ phòng</dt><dd>${b.card_ready ? '✅ Đã ghi & bỏ vào hộp' : '<b style="color:#b91c1c">Chưa ghi</b>'}</dd>`
    : `<dt>Mã cửa</dt><dd>${esc(doorCode || '—')}</dd>`}
        ${b.idCheck ? `<dt>Giấy tờ gốc</dt><dd>${b.id_checked_at ? `✅ Đã xem ${esc(b.id_checked_at)} UTC` : ['confirmed', 'registered'].includes(b.status) ? '<b style="color:#b91c1c">Chưa xem</b>' : '—'}</dd>` : ''}
        <dt>Tổng tiền</dt><dd>${fmtMoney(b.total_amount)}</dd>
        <dt>Đã trả</dt><dd>${fmtMoney(b.paid_amount)}</dd>
        <dt>Còn lại</dt><dd>${fmtMoney(b.balance)}</dd>
      </dl>
    </div>
    ${b.notes ? `<div class="alert info" style="white-space:pre-line">${esc(b.notes)}</div>` : ''}
    <div class="actions" style="margin:1rem 0">${actions.join('')}</div>

    <h3>Khách đã khai báo (${r.guests.length})</h3>
    ${r.guests.length ? r.guests.map((g) => `
      <div class="guest">
        <div>
          <b>${esc(g.full_name)}</b> ${g.is_primary ? '<span class="badge">Đại diện</span>' : ''}
          <div class="muted" style="font-size:.9rem">
            ${[g.dob ? 'Sinh ' + fmtDate(g.dob) : '', esc({ male: 'Nam', female: 'Nữ', other: 'Khác' }[g.gender] || ''), esc(g.nationality || '')].filter(Boolean).join(' · ')}
            ${g.id_number ? `<div>${esc({ cccd: 'CCCD', passport: 'Hộ chiếu', other: 'Giấy tờ' }[g.id_type] || 'Số giấy tờ')}: <b>${esc(g.id_number)}</b></div>` : (g.id_photo ? '<div>Thông tin giấy tờ: xem ảnh →</div>' : '')}
            ${esc(g.address || '')}
          </div>
        </div>
        ${g.id_photo ? `<a href="/api/admin/uploads/${encodeURIComponent(g.id_photo)}" target="_blank"><img src="/api/admin/uploads/${encodeURIComponent(g.id_photo)}" alt="Giấy tờ"></a>` : '<span class="muted">Không có ảnh</span>'}
      </div>`).join('') : '<p class="muted">Khách chưa khai báo.</p>'}
    ${b.signature ? `<p class="muted" style="margin-bottom:.2rem">Chữ ký đồng ý nội quy:</p><img class="sig" src="/api/admin/uploads/${encodeURIComponent(b.signature)}" alt="Chữ ký">` : ''}

    <h3 style="margin-top:1rem">Tin nhắn gửi khách trước khi đến</h3>
    <div class="msgbox" id="msg">${esc(guestMessage(b))}</div>
    <div class="actions" style="margin-top:.5rem">
      ${zaloLink(b.phone) ? '<button class="btn small" id="zaloMsg">💬 Gửi qua Zalo</button>' : ''}
      <button class="btn small ghost" id="copyMsg">Sao chép tin nhắn</button>
      ${r.checkin_link ? `<button class="btn small ghost" id="copyLink">Sao chép link check-in riêng của khách</button>` : ''}</div>

    ${r.payments && r.payments.length ? `<h3 style="margin-top:1rem">Tiền chuyển khoản tự nhận (SePay)</h3>
    <div class="events">${r.payments.map((p) => `<div>${esc(p.txn_date || p.created_at)} — <b>${fmtMoney(p.amount)}</b> — ${esc(p.content)}</div>`).join('')}</div>` : ''}

    <h3 style="margin-top:1rem">Lịch sử</h3>
    <div class="events">${r.events.map((e) => `<div>${esc(e.created_at)} UTC — ${esc(e.message)}</div>`).join('') || '—'}</div>`);
  const edit = $('#edit');
  if (edit) edit.onclick = () => openForm(b);
  $$('#modalBody [data-act]').forEach((btn) => { btn.onclick = () => doAction(b.id, btn.dataset.act); });
  $('#copyMsg').onclick = () => copy(guestMessage(b));
  const zl = $('#zaloMsg');
  if (zl) zl.onclick = async () => {
    // Zalo không cho điền sẵn nội dung: chép tin nhắn rồi mở khung chat, chỉ cần dán & gửi.
    try { await navigator.clipboard.writeText(guestMessage(b)); toast('Đã chép tin nhắn — dán vào Zalo rồi gửi'); } catch { /* vẫn mở Zalo */ }
    window.open(zaloLink(b.phone), '_blank', 'noopener');
  };
  const cl = $('#copyLink');
  if (cl) cl.onclick = () => copy((state.settings.base_url || location.origin) + r.checkin_link);
}

async function copy(text) {
  try { await navigator.clipboard.writeText(text); toast('Đã sao chép'); } catch { prompt('Sao chép:', text); }
}

/* ------------------------------ Phòng ------------------------------ */

async function tRooms() {
  await loadRooms();
  $('#view').innerHTML = `
    <div class="toolbar"><h1>Phòng</h1><button class="btn" id="newR">+ Thêm phòng</button></div>
    <p class="muted">${cardMode()
    ? 'Chế độ <b>thẻ từ + hộp khoá</b>: mỗi phòng gắn với 1 ô trong hộp khoá. Khách nhận phòng sẽ thấy số ô và mã mở ô. Nên đổi mã ô sau mỗi lượt khách (hoặc nhập mã riêng trong từng booking).'
    : 'Mã cửa mặc định sẽ hiện cho khách sau khi check-in. Nên đổi mã khoá sau mỗi lượt khách và cập nhật ở đây (hoặc nhập "mã cửa riêng" trong từng booking).'}</p>
    ${state.rooms.length ? `<div class="tbl-wrap"><table><thead><tr><th>Phòng</th><th>Tầng</th><th>Loại</th>${cardMode() ? '<th>Ô hộp thẻ</th><th>Mã mở ô</th>' : '<th>Mã cửa mặc định</th>'}<th>Hướng dẫn</th><th></th></tr></thead><tbody>
      ${state.rooms.map((r) => `<tr class="click" data-room="${r.id}">
        <td><b>${esc(r.number)}</b>${r.active ? '' : ' <span class="badge cancelled">Ngưng</span>'}</td><td>${esc(r.floor)}</td><td>${esc(r.type)}</td>
        ${cardMode() ? `<td>${esc(r.key_box || '—')}</td>` : ''}<td><code>${esc(r.door_code)}</code></td><td class="muted" style="max-width:320px">${esc(r.directions)}</td>
        <td><button class="btn small ghost" data-del="${r.id}">Xoá</button></td></tr>`).join('')}
    </tbody></table></div>` : '<div class="card muted center">Chưa có phòng nào. Bấm "+ Thêm phòng".</div>'}`;
  $('#newR').onclick = () => roomForm();
  $$('[data-room]').forEach((tr) => { tr.onclick = (e) => { if (!e.target.closest('button')) roomForm(state.rooms.find((r) => r.id === Number(tr.dataset.room))); }; });
  $$('[data-del]').forEach((btn) => {
    btn.onclick = async () => {
      if (!confirm('Xoá phòng này?')) return;
      try { await api(`/rooms/${btn.dataset.del}`, { method: 'DELETE' }); toast('Đã xoá'); tRooms(); } catch (e) { toast(e.message, true); }
    };
  });
}

function roomForm(r = null) {
  const v = r || { active: 1 };
  openModal(`
    <form id="rf">
      <div class="modal-head"><h2>${r ? 'Sửa phòng ' + esc(r.number) : 'Thêm phòng'}</h2><button type="button" class="btn ghost small" data-close>✕</button></div>
      <div class="grid3">
        <div><label>Số phòng *</label><input name="number" type="text" required value="${esc(v.number)}"></div>
        <div><label>Tầng</label><input name="floor" type="text" value="${esc(v.floor)}"></div>
        <div><label>Loại phòng</label><input name="type" type="text" list="types" value="${esc(v.type)}"></div>
      </div>
      <datalist id="types"><option value="Phòng đơn"><option value="Phòng đôi"><option value="Phòng 2 giường"><option value="Phòng gia đình"><option value="Deluxe"></datalist>
      <div class="grid2">
        <div><label>${cardMode() ? 'Mã mở ô hộp thẻ' : 'Mã cửa mặc định'} <span class="hint">(${cardMode() ? 'mã của ô chứa thẻ phòng này' : 'khoá số / hộp chìa khoá'})</span></label><input name="door_code" type="text" value="${esc(v.door_code)}"></div>
        <div><label>Ô hộp khoá chứa thẻ <span class="hint">(VD: Ô 3 — dùng khi giao thẻ từ)</span></label><input name="key_box" type="text" value="${esc(v.key_box)}"></div>
      </div>
      <label>Hướng dẫn đến phòng</label><textarea name="directions" placeholder="VD: Đi thang máy lên tầng 2, rẽ phải, phòng thứ 3 bên trái. Chìa khoá trong hộp khoá số cạnh cửa.">${esc(v.directions)}</textarea>
      <label class="check" style="display:flex;gap:.5rem;align-items:center"><input type="checkbox" name="active" ${v.active ? 'checked' : ''} style="width:20px;height:20px"> Đang hoạt động</label>
      <div id="formErr"></div>
      <div class="actions" style="justify-content:flex-end;margin-top:1rem"><button type="button" class="btn ghost" data-close>Huỷ</button><button class="btn" type="submit">Lưu</button></div>
    </form>`);
  $('#rf').onsubmit = async (e) => {
    e.preventDefault();
    const fd = new FormData(e.target);
    const data = Object.fromEntries(fd);
    data.active = fd.has('active');
    try {
      await api(r ? `/rooms/${r.id}` : '/rooms', { method: r ? 'PUT' : 'POST', body: data });
      $('#modal').close();
      toast('Đã lưu phòng');
      tRooms();
    } catch (err) { $('#formErr').innerHTML = `<div class="alert err">${esc(err.message)}</div>`; }
  };
}

/* ------------------------------ Mã QR ------------------------------ */

async function tQR() {
  const r = await api('/qr');
  const s = state.settings;
  const local = /localhost|127\.0\.0\.1/.test(r.url);
  $('#view').innerHTML = `
    <div class="toolbar"><h1>Mã QR tự check-in</h1><button class="btn" id="print">🖨 In poster A4</button></div>
    <div class="qr-wrap">
      <div><img src="${r.png}" alt="QR"><p class="center"><a href="${esc(r.url)}" target="_blank">${esc(r.url)}</a></p></div>
      <div>
        ${local || !r.base_url_set ? `<div class="alert warn">
          <b>Lưu ý:</b> mã QR đang trỏ tới <code>${esc(r.url)}</code>. ${local ? 'Điện thoại của khách sẽ <b>không mở được</b> địa chỉ localhost.' : ''}
          Vào <b>Cài đặt → Địa chỉ web công khai</b> để nhập tên miền thật (VD: <code>https://checkin.example.com</code>), sau đó in lại QR.
          ${r.lan.length ? `<br>Để thử trong mạng Wi-Fi của khách sạn, có thể dùng: ${r.lan.map((u) => `<code>${esc(u)}</code>`).join(', ')}` : ''}
        </div>` : '<div class="alert ok">Mã QR đang dùng địa chỉ công khai đã cài đặt.</div>'}
        <div class="card">
          <h3>Gợi ý đặt mã QR</h3>
          <ul>
            <li>Dán poster ở cửa chính / sảnh, ngang tầm mắt, nơi đủ sáng.</li>
            <li>Có thể dán thêm một bản nhỏ cạnh hộp chìa khoá / cửa phòng.</li>
            <li>Gửi kèm link check-in trong tin nhắn xác nhận đặt phòng (mục chi tiết booking → "Sao chép tin nhắn").</li>
            <li>Đảm bảo khu vực sảnh có Wi-Fi mở hoặc sóng 4G tốt để khách truy cập.</li>
          </ul>
        </div>
      </div>
    </div>`;
  $('#print').onclick = () => {
    $('#printArea').innerHTML = `
      <div class="poster">
        <p class="h">${esc(s.hotel_name || 'Khách sạn Kỳ Đồng')}</p>
        <p class="sub">TỰ CHECK-IN – QUÉT MÃ ĐỂ NHẬN PHÒNG</p>
        <p class="sub2">Self check-in – Scan to get your room</p>
        <img src="${r.png}" alt="QR">
        <div><ol>
          <li>Mở camera điện thoại, quét mã QR / <i>Scan the QR code</i></li>
          <li>Nhập mã đặt phòng / <i>Enter your booking code</i></li>
          <li>Khai báo thông tin & giấy tờ / <i>Fill in guest details & ID</i></li>
          ${cardMode()
    ? '<li>Nhận số phòng & mã mở ô hộp khoá, lấy thẻ phòng / <i>Get your room number & lockbox code, pick up your key card</i></li>'
    : '<li>Nhận số phòng & mã cửa / <i>Get room number & door code</i></li>'}
        </ol></div>
        ${s.hotline ? `<p class="help">Cần hỗ trợ / Need help? ☎ <b>${esc(s.hotline)}</b>${s.zalo ? ` · Zalo <b>${esc(s.zalo)}</b>` : ''}</p>` : ''}
        ${s.wifi_name ? `<p class="help">Wi-Fi: <b>${esc(s.wifi_name)}</b></p>` : ''}
        <p class="url">${esc(r.url)}</p>
      </div>`;
    const img = $('#printArea img');
    if (img.complete) window.print(); else img.onload = () => window.print();
  };
}

/* ------------------------------ Cài đặt ------------------------------ */

async function tSettings() {
  await loadSettings();
  const s = state.settings;
  const integ = await api('/integrations');
  const cb = integ.cloudbeds_last_result;
  const cbStatus = !integ.cloudbeds_last_sync ? 'Chưa đồng bộ lần nào.'
    : cb && cb.ok ? `Lần cuối ${esc(integ.cloudbeds_last_sync)}: kiểm tra ${cb.checked}, mới ${cb.created}, cập nhật ${cb.updated}, huỷ ${cb.cancelled}, lỗi ${cb.error}.${cb.errors && cb.errors.length ? '<br>' + cb.errors.map(esc).join('<br>') : ''}`
      : `Lần cuối ${esc(integ.cloudbeds_last_sync)}: <b style="color:#b91c1c">LỖI</b> — ${esc(cb && cb.message)}`;
  const f = (key, label, type = 'text', hint = '') => `<div><label>${label}${hint ? ` <span class="hint">${hint}</span>` : ''}</label><input name="${key}" type="${type}" value="${esc(s[key])}"></div>`;
  const ta = (key, label, hint = '') => `<label>${label}${hint ? ` <span class="hint">${hint}</span>` : ''}</label><textarea name="${key}" rows="6">${esc(s[key])}</textarea>`;
  const yn = (key, label) => `<label class="check" style="display:flex;gap:.5rem;align-items:center"><input type="checkbox" name="${key}" ${s[key] === '1' ? 'checked' : ''} style="width:20px;height:20px"> ${label}</label>`;
  $('#view').innerHTML = `
    <div class="toolbar"><h1>Cài đặt</h1></div>
    <form id="sf">
      <fieldset><legend>Thông tin khách sạn</legend><div class="grid2">
        ${f('hotel_name', 'Tên khách sạn')}${f('address', 'Địa chỉ')}
        ${f('hotline', 'Hotline')}${f('zalo', 'Số Zalo')}
        ${f('maps_url', 'Link Google Maps', 'url')}${f('base_url', 'Địa chỉ web công khai', 'url', '(dùng cho mã QR, VD https://checkin.example.com)')}
      </div></fieldset>
      <fieldset><legend>Giờ nhận/trả phòng & Wi-Fi</legend><div class="grid2">
        ${f('checkin_time', 'Giờ nhận phòng', 'time')}${f('checkout_time', 'Giờ trả phòng', 'time')}
        ${f('wifi_name', 'Tên Wi-Fi')}${f('wifi_password', 'Mật khẩu Wi-Fi')}
      </div><p class="hint">Wi-Fi chỉ hiển thị cho khách sau khi nhận phòng thành công.</p></fieldset>
      <fieldset><legend>Lời chào & Nội quy</legend><div class="grid2">
        <div>${ta('welcome_vi', 'Lời chào (Tiếng Việt)')}</div><div>${ta('welcome_en', 'Lời chào (English)')}</div>
        <div>${ta('house_rules_vi', 'Nội quy (Tiếng Việt)', 'mỗi dòng 1 điều')}</div><div>${ta('house_rules_en', 'Nội quy (English)')}</div>
      </div></fieldset>
      <fieldset><legend>Quy tắc check-in</legend>
        ${yn('require_prepayment', 'Bắt buộc thanh toán đủ trước khi giao mã phòng')}
        ${yn('require_id_photo', 'Bắt buộc chụp ảnh giấy tờ tuỳ thân cho mỗi khách')}
        ${yn('require_id_check', 'Phải có người xem giấy tờ gốc trước khi giao phòng')}
      </fieldset>
      <fieldset><legend>Thanh toán chuyển khoản (VietQR)</legend><div class="grid2">
        ${f('bank_bin', 'Mã BIN ngân hàng', 'text', '(VD Vietcombank 970436, Techcombank 970407, MB 970422, BIDV 970418, VietinBank 970415, ACB 970416)')}
        ${f('bank_name', 'Tên ngân hàng')}
        ${f('bank_account', 'Số tài khoản')}${f('bank_account_name', 'Tên chủ tài khoản')}
      </div><p class="hint">Khách sẽ thấy mã VietQR có sẵn số tiền còn lại và nội dung = mã đặt phòng.</p></fieldset>
      <fieldset><legend>💰 Tự xác nhận chuyển khoản (SePay)</legend>
        <p class="hint">Trên my.sepay.vn → <b>Tích hợp WebHooks</b> → Thêm webhook: sự kiện <b>Có tiền vào</b>, URL bên dưới, kiểu chứng thực <b>API Key</b> (dán đúng key ở đây).
          Khi khách chuyển khoản có ghi mã đặt phòng, hệ thống tự cộng tiền — không cần bấm "Đã thu đủ". Phòng được giao khi đủ các điều kiện còn lại (đến giờ, đã xem giấy tờ gốc…).</p>
        <label>URL webhook</label><div class="toolbar" style="margin:0"><code>${esc(integ.sepay_url)}</code><button type="button" class="btn ghost small" data-copy="${esc(integ.sepay_url)}">Sao chép</button></div>
        ${integ.base_url_set ? '' : '<div class="alert warn" style="margin-top:.5rem">Cần nhập <b>Địa chỉ web công khai</b> (https) để SePay gọi tới được.</div>'}
        <div class="grid2">
          <div><label>API Key <span class="hint">(tự đặt, giống hệt ở SePay)</span></label>
            <div class="toolbar" style="margin:0"><input name="sepay_api_key" type="text" value="${esc(s.sepay_api_key)}" style="flex:1"><button type="button" class="btn ghost small" id="genKey">Tạo ngẫu nhiên</button></div></div>
          ${f('sepay_account', 'Chỉ nhận từ số tài khoản', 'text', '(trống = mọi tài khoản trong SePay)')}
        </div>
        <p class="hint">${integ.sepay_last ? `Giao dịch gần nhất: ${esc(integ.sepay_last.at)} · ${fmtMoney(integ.sepay_last.amount)} · ${integ.sepay_last.status === 'matched' ? 'đã khớp' : integ.sepay_last.status === 'ignored' ? 'bỏ qua' : 'chưa khớp'}` : 'Chưa nhận giao dịch nào.'}</p>
      </fieldset>
      <fieldset><legend>💳 Giao chìa khoá</legend>
        <label>Cách giao chìa khoá cho khách</label>
        <select name="key_mode">
          <option value="pin" ${s.key_mode !== 'card_box' ? 'selected' : ''}>Khoá mã số — hiện mã cửa cho khách</option>
          <option value="card_box" ${s.key_mode === 'card_box' ? 'selected' : ''}>Thẻ từ ghi sẵn, đặt trong hộp khoá có mã</option>
        </select>
        <p class="hint">Thẻ từ: mỗi ngày bạn ghi thẻ trên máy ghi thẻ, bỏ vào ô hộp khoá của phòng rồi bấm "Đã ghi thẻ". Khách chỉ nhận được số ô + mã mở ô khi thẻ đã sẵn sàng.</p>
        <div class="grid2">
          ${f('card_reminder_time', 'Giờ nhắc ghi thẻ qua Telegram', 'time')}
          <div></div>
          <div>${ta('card_instructions_vi', 'Hướng dẫn lấy thẻ (Tiếng Việt)')}</div><div>${ta('card_instructions_en', 'Hướng dẫn lấy thẻ (English)')}</div>
        </div>
      </fieldset>
      <fieldset><legend>☁ Đồng bộ booking từ Cloudbeds (Booking.com, Agoda… qua channel manager)</legend>
        <p class="hint">Cloudbeds → Settings → Apps & Integrations → API Credentials: tạo API key (quyền đọc reservation). Booking mới/đổi/huỷ sẽ tự về đây; phòng được gán theo <b>tên phòng</b> trùng với số phòng ở tab Phòng.</p>
        <div class="grid2">
          ${f('cloudbeds_api_key', 'API key', 'password')}
          ${f('cloudbeds_property_id', 'Property ID', 'text', '(trống nếu chỉ có 1 khách sạn)')}
          ${f('cloudbeds_sync_minutes', 'Tự đồng bộ mỗi (phút)', 'number', '(0 = tắt)')}
        </div>
        <p class="hint" style="margin-top:.6rem">${cbStatus}</p>
        <div class="actions"><button type="button" class="btn ghost small" id="cbSync">Đồng bộ ngay</button>
          <button type="button" class="btn ghost small" id="cbHook">Đăng ký webhook (cập nhật tức thì)</button></div>
      </fieldset>
      <fieldset><legend>🔗 Nhận booking từ hệ thống khác (ezCloud, Zapier, Make…)</legend>
        <p class="hint">Gửi POST JSON tới URL dưới (header <code>x-kd-secret</code>). Mỗi booking gồm: code, guest_name, phone, email, check_in, check_out, adults, children, room, total, paid, source, status. Hoặc nhập file CSV ở tab <b>Đặt phòng</b>.</p>
        <label>URL</label><div class="toolbar" style="margin:0"><code>${esc(integ.bookings_url)}</code><button type="button" class="btn ghost small" data-copy="${esc(integ.bookings_url)}">Sao chép</button></div>
        <label>Khoá bí mật</label><div class="toolbar" style="margin:0"><code id="secret">••••••••</code>
          <button type="button" class="btn ghost small" id="showSecret">Hiện</button>
          <button type="button" class="btn ghost small" data-copy="${esc(integ.integration_secret)}">Sao chép</button>
          <button type="button" class="btn ghost small" id="newSecret">Đổi khoá</button></div>
      </fieldset>
      <fieldset><legend>Thông báo Telegram cho chủ khách sạn</legend><div class="grid2">
        ${f('telegram_bot_token', 'Bot token', 'password', '(tạo bằng @BotFather)')}${f('telegram_chat_id', 'Chat ID', 'text', '(ID nhóm/cá nhân nhận thông báo)')}
      </div><button type="button" class="btn ghost small" id="tg" style="margin-top:.8rem">Gửi thử thông báo</button></fieldset>
      <button class="btn" type="submit">💾 Lưu cài đặt</button>
    </form>
    <div style="height:1.5rem"></div>
    <form id="pf"><fieldset><legend>Đổi mật khẩu quản trị</legend><div class="grid2">
      <div><label>Mật khẩu hiện tại</label><input type="password" name="current" autocomplete="current-password" required></div>
      <div><label>Mật khẩu mới (≥ 8 ký tự)</label><input type="password" name="next" autocomplete="new-password" minlength="8" required></div>
    </div><div style="height:.8rem"></div><button class="btn ghost" type="submit">Đổi mật khẩu</button></fieldset></form>`;
  $('#sf').onsubmit = async (e) => {
    e.preventDefault();
    const fd = new FormData(e.target);
    const data = Object.fromEntries(fd);
    data.require_prepayment = fd.has('require_prepayment') ? '1' : '0';
    data.require_id_photo = fd.has('require_id_photo') ? '1' : '0';
    data.require_id_check = fd.has('require_id_check') ? '1' : '0';
    try { await api('/settings', { method: 'PUT', body: data }); await loadSettings(); toast('Đã lưu cài đặt'); } catch (err) { toast(err.message, true); }
  };
  $$('[data-copy]').forEach((b) => { b.onclick = () => copy(b.dataset.copy); });
  $('#genKey').onclick = () => {
    const a = new Uint8Array(24); crypto.getRandomValues(a);
    $('[name=sepay_api_key]').value = 'kd_' + [...a].map((x) => x.toString(16).padStart(2, '0')).join('');
    toast('Đã tạo key — nhớ bấm Lưu cài đặt và dán key này vào SePay');
  };
  $('#showSecret').onclick = () => { $('#secret').textContent = integ.integration_secret; };
  $('#newSecret').onclick = async () => {
    if (!confirm('Đổi khoá bí mật? Các hệ thống đang dùng khoá cũ (và webhook Cloudbeds) phải cập nhật lại.')) return;
    try { await api('/integrations/secret', { method: 'POST', body: {} }); toast('Đã đổi khoá'); tSettings(); } catch (e) { toast(e.message, true); }
  };
  const saveFirst = async () => {
    const fd = Object.fromEntries(new FormData($('#sf')));
    await api('/settings', { method: 'PUT', body: { cloudbeds_api_key: fd.cloudbeds_api_key, cloudbeds_property_id: fd.cloudbeds_property_id, cloudbeds_sync_minutes: fd.cloudbeds_sync_minutes } });
  };
  $('#cbSync').onclick = async (e) => {
    e.target.disabled = true; e.target.textContent = 'Đang đồng bộ…';
    try { await saveFirst(); const r = await api('/cloudbeds/sync', { method: 'POST', body: {} }); toast(r.busy ? 'Đang có lượt đồng bộ khác chạy' : `Xong: mới ${r.created}, cập nhật ${r.updated}, huỷ ${r.cancelled}, lỗi ${r.error}`); tSettings(); } catch (err) { toast(err.message, true); e.target.disabled = false; e.target.textContent = 'Đồng bộ ngay'; }
  };
  $('#cbHook').onclick = async () => {
    try { await saveFirst(); const r = await api('/cloudbeds/webhook', { method: 'POST', body: {} }); toast(`Đã đăng ký ${r.done.length} webhook${r.failed.length ? `, lỗi ${r.failed.length}` : ''}`); } catch (err) { toast(err.message, true); }
  };
  $('#tg').onclick = async () => {
    try {
      const fd = Object.fromEntries(new FormData($('#sf')));
      await api('/settings', { method: 'PUT', body: { telegram_bot_token: fd.telegram_bot_token, telegram_chat_id: fd.telegram_chat_id } });
      await api('/test-telegram', { method: 'POST', body: {} });
      toast('Đã gửi — kiểm tra Telegram của bạn');
    } catch (err) { toast(err.message, true); }
  };
  $('#pf').onsubmit = async (e) => {
    e.preventDefault();
    try { await api('/password', { method: 'POST', body: Object.fromEntries(new FormData(e.target)) }); e.target.reset(); toast('Đã đổi mật khẩu'); } catch (err) { toast(err.message, true); }
  };
}

/* ------------------------------ Khởi động ------------------------------ */

fetch('/api/admin/me', { credentials: 'same-origin' }).then((r) => (r.ok ? start() : showLogin())).catch(showLogin);
