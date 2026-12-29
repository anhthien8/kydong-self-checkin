'use strict';
/* Ứng dụng tự check-in cho khách — Khách sạn Kỳ Đồng */

const I18N = {
  vi: {
    welcome_title: 'Tự check-in',
    welcome_steps: ['Nhập mã đặt phòng', 'Khai báo thông tin & chụp giấy tờ tuỳ thân', 'Đồng ý nội quy & ký xác nhận', 'Thanh toán (nếu còn)', 'Nhận số phòng & mã mở cửa'],
    welcome_time: 'Chỉ mất khoảng 3 phút.',
    start: 'Bắt đầu check-in',
    lookup_title: 'Tìm đặt phòng của bạn',
    code: 'Mã đặt phòng',
    code_hint: 'Có trong tin nhắn/email xác nhận đặt phòng',
    verify: '4 số cuối điện thoại hoặc họ tên đầy đủ người đặt',
    verify_hint: 'Ví dụ: 5678 hoặc Nguyễn Văn An',
    find: 'Tìm đặt phòng',
    no_booking: 'Chưa đặt phòng? Vui lòng gọi hotline để được hỗ trợ.',
    err_not_found: 'Không tìm thấy đặt phòng. Vui lòng kiểm tra lại mã và thông tin xác minh.',
    err_too_many: 'Bạn đã thử quá nhiều lần. Vui lòng đợi 15 phút hoặc gọi hotline.',
    err_cancelled: 'Đặt phòng này đã bị huỷ. Vui lòng liên hệ hotline.',
    err_checked_out: 'Đặt phòng này đã trả phòng.',
    err_too_early: 'Bạn chỉ có thể check-in từ 1 ngày trước ngày nhận phòng ({d}).',
    err_expired: 'Đặt phòng này đã hết hạn. Vui lòng liên hệ hotline.',
    err_network: 'Lỗi kết nối. Vui lòng kiểm tra mạng và thử lại.',
    err_generic: 'Có lỗi xảy ra. Vui lòng thử lại hoặc gọi hotline.',
    confirm_title: 'Xác nhận đặt phòng',
    booking_code: 'Mã đặt phòng',
    guest_name: 'Người đặt',
    checkin: 'Nhận phòng',
    checkout: 'Trả phòng',
    nights: 'Số đêm',
    guests: 'Số khách',
    adults: 'người lớn',
    children: 'trẻ em',
    room_type: 'Loại phòng',
    total: 'Tổng tiền',
    paid: 'Đã thanh toán',
    balance: 'Còn lại',
    correct: 'Đúng, tiếp tục',
    not_me: 'Không phải tôi',
    guests_title: 'Thông tin khách lưu trú',
    guests_note: 'Theo quy định, khách sạn cần khai báo lưu trú cho tất cả khách với cơ quan công an. Thông tin của bạn được bảo mật.',
    guest_n: 'Khách {n}',
    primary: 'Người đại diện',
    full_name: 'Họ và tên (như trên giấy tờ)',
    dob: 'Ngày sinh',
    gender: 'Giới tính',
    male: 'Nam', female: 'Nữ', other: 'Khác',
    nationality: 'Quốc tịch',
    id_type: 'Loại giấy tờ',
    cccd: 'CCCD / CMND', passport: 'Hộ chiếu', other_id: 'Khác',
    id_number: 'Số giấy tờ',
    address: 'Địa chỉ thường trú',
    id_photo: 'Ảnh mặt trước giấy tờ',
    take_photo: '📷 Chụp / chọn ảnh',
    retake: '📷 Chụp lại',
    phone: 'Số điện thoại liên hệ',
    email: 'Email (không bắt buộc)',
    add_guest: '+ Thêm khách',
    remove: 'Xoá',
    next: 'Tiếp tục',
    back: 'Quay lại',
    required: 'Vui lòng điền đầy đủ các mục bắt buộc của {g}.',
    photo_required: 'Vui lòng chụp ảnh giấy tờ của {g}.',
    processing_photo: 'Đang xử lý ảnh…',
    rules_title: 'Nội quy khách sạn',
    sign: 'Chữ ký của bạn',
    sign_here: 'Ký vào đây',
    clear: 'Ký lại',
    must_agree: 'Vui lòng đồng ý với nội quy và điều khoản dữ liệu.',
    must_sign: 'Vui lòng ký xác nhận.',
    submit: 'Hoàn tất khai báo',
    submitting: 'Đang gửi…',
    status_title: 'Sắp xong rồi!',
    st_info: 'Đã khai báo thông tin',
    st_paid: 'Đã thanh toán',
    st_pay: 'Cần thanh toán {a}',
    st_time_ok: 'Phòng đã sẵn sàng',
    st_time: 'Phòng sẵn sàng từ {t} ngày {d}',
    st_room_ok: 'Đã sắp xếp phòng',
    st_room: 'Khách sạn đang chuẩn bị phòng cho bạn',
    st_card_ok: 'Thẻ phòng đã sẵn sàng trong hộp khoá',
    st_card: 'Khách sạn đang chuẩn bị thẻ phòng cho bạn',
    st_id_ok: 'Nhân viên đã xem giấy tờ gốc',
    st_id: 'Đưa giấy tờ gốc (CCCD / hộ chiếu) cho nhân viên xem',
    welcome_last_card: 'Nhận số phòng & mã mở hộp khoá để lấy thẻ phòng',
    pay_auto: 'Hệ thống tự xác nhận khi nhận được tiền (thường dưới 1 phút). Vui lòng giữ nguyên nội dung chuyển khoản là mã đặt phòng.',
    key_box: 'Ô hộp khoá', box_code: 'Mã mở ô', card_title: 'Lấy thẻ phòng',
    pay_title: 'Thanh toán chuyển khoản',
    pay_scan: 'Quét mã bằng app ngân hàng — số tiền và nội dung đã điền sẵn.',
    bank: 'Ngân hàng', account: 'Số tài khoản', account_name: 'Chủ tài khoản', amount: 'Số tiền', content: 'Nội dung',
    copy: 'Sao chép', copied: 'Đã chép',
    paid_btn: 'Tôi đã chuyển khoản',
    pay_claimed: 'Đã nhận thông báo. Khách sạn đang xác nhận giao dịch, thường trong vài phút. Trang này sẽ tự cập nhật.',
    pay_contact: 'Vui lòng liên hệ hotline để thanh toán.',
    auto_refresh: 'Trang tự cập nhật — bạn không cần tải lại.',
    done_title: 'Chào mừng bạn!',
    your_room: 'Phòng của bạn',
    door_code: 'Mã mở cửa',
    floor: 'Tầng',
    directions: 'Hướng dẫn đến phòng',
    wifi: 'Wi-Fi',
    wifi_name: 'Tên mạng', wifi_pass: 'Mật khẩu',
    checkout_at: 'Trả phòng trước {t} ngày {d}.',
    pay_at_checkout: 'Số tiền còn lại {a} vui lòng thanh toán khi trả phòng.',
    save_page: 'Hãy lưu lại trang này (hoặc chụp màn hình) để xem lại thông tin phòng và mã bất cứ lúc nào.',
    map: 'Xem bản đồ',
    need_help: 'Cần hỗ trợ?',
    call: 'Gọi hotline',
    checked_out_msg: 'Cảm ơn bạn đã lưu trú tại khách sạn. Hẹn gặp lại!',
    // --- giao diện tối giản ---
    lookup_title: "Tự nhận phòng",
    lookup_sub: "Nhập mã đặt phòng để bắt đầu. Chỉ mất khoảng 2 phút.",
    find: "Tiếp tục",
    hello: "Xin chào {n} 👋",
    nights_unit: "đêm",
    id_title: "Chụp giấy tờ tuỳ thân",
    id_note: "Mỗi khách một ảnh CCCD hoặc hộ chiếu (mặt có ảnh), theo quy định khai báo lưu trú. Ảnh được bảo mật.",
    take_photo: "📷 Chụp CCCD / hộ chiếu",
    retake: "Chụp lại",
    manual: "Không chụp được? Nhập tay",
    full_name: "Họ và tên",
    id_number: "Số CCCD / hộ chiếu",
    phone: "Số điện thoại (Zalo) để khách sạn liên hệ",
    need_id: "Vui lòng chụp giấy tờ của {g}, hoặc nhập tay họ tên và số giấy tờ.",
    need_phone: "Vui lòng nhập số điện thoại.",
    view_rules: "Xem nội quy khách sạn",
    agree_all: "Tôi đồng ý nội quy khách sạn và đồng ý cho khách sạn xử lý dữ liệu cá nhân của tôi, gồm cả ảnh giấy tờ, để phục vụ lưu trú và khai báo lưu trú bắt buộc, theo Luật Bảo vệ dữ liệu cá nhân 2025.",
    must_agree: "Vui lòng tick đồng ý nội quy để tiếp tục.",
    submit: "Nhận phòng",
    pay_head: "Chuyển khoản {a} để nhận phòng",
    wait_title: "Sắp xong rồi!",
    id_head: "Đưa giấy tờ gốc cho nhân viên để nhận phòng",
    arrived_btn: "Tôi đã tới khách sạn",
    arrived_ok: "Đã báo nhân viên. Vui lòng chờ trong giây lát.",
    save_qr: "⬇️ Lưu ảnh QR",
    qr_how: "Lưu ảnh QR → mở app ngân hàng → Quét QR → chọn ảnh vừa lưu. Hoặc sao chép thông tin bên dưới.",
    qr_hold: "Nhấn giữ vào ảnh QR để lưu về máy.",
    zalo: "Nhắn Zalo",
    call: "Gọi khách sạn",
  },
  en: {
    welcome_title: 'Self check-in',
    welcome_steps: ['Enter your booking code', 'Fill in guest details & photo of ID/passport', 'Accept house rules & sign', 'Pay the balance (if any)', 'Get your room number & door code'],
    welcome_time: 'It only takes about 3 minutes.',
    start: 'Start check-in',
    lookup_title: 'Find your booking',
    code: 'Booking code',
    code_hint: 'Found in your confirmation message/email',
    verify: 'Last 4 digits of phone or booker\'s full name',
    verify_hint: 'e.g. 5678 or John Smith',
    find: 'Find booking',
    no_booking: 'No booking yet? Please call our hotline.',
    err_not_found: 'Booking not found. Please check the code and verification details.',
    err_too_many: 'Too many attempts. Please wait 15 minutes or call our hotline.',
    err_cancelled: 'This booking has been cancelled. Please contact our hotline.',
    err_checked_out: 'This booking has already checked out.',
    err_too_early: 'Online check-in opens 1 day before arrival ({d}).',
    err_expired: 'This booking has expired. Please contact our hotline.',
    err_network: 'Connection error. Please check your network and try again.',
    err_generic: 'Something went wrong. Please try again or call our hotline.',
    confirm_title: 'Confirm your booking',
    booking_code: 'Booking code',
    guest_name: 'Booked by',
    checkin: 'Check-in',
    checkout: 'Check-out',
    nights: 'Nights',
    guests: 'Guests',
    adults: 'adults',
    children: 'children',
    room_type: 'Room type',
    total: 'Total',
    paid: 'Paid',
    balance: 'Balance',
    correct: 'Yes, continue',
    not_me: 'This is not me',
    guests_title: 'Guest details',
    guests_note: 'By Vietnamese law, hotels must register every guest with the local police. Your data is kept confidential.',
    guest_n: 'Guest {n}',
    primary: 'Main guest',
    full_name: 'Full name (as on ID/passport)',
    dob: 'Date of birth',
    gender: 'Gender',
    male: 'Male', female: 'Female', other: 'Other',
    nationality: 'Nationality',
    id_type: 'Document type',
    cccd: 'Vietnamese ID card', passport: 'Passport', other_id: 'Other',
    id_number: 'Document number',
    address: 'Home address',
    id_photo: 'Photo of ID / passport page',
    take_photo: '📷 Take / choose photo',
    retake: '📷 Retake',
    phone: 'Contact phone',
    email: 'Email (optional)',
    add_guest: '+ Add guest',
    remove: 'Remove',
    next: 'Continue',
    back: 'Back',
    required: 'Please fill in all required fields for {g}.',
    photo_required: 'Please add a photo of the ID for {g}.',
    processing_photo: 'Processing photo…',
    rules_title: 'House rules',
    sign: 'Your signature',
    sign_here: 'Sign here',
    clear: 'Clear',
    must_agree: 'Please accept the house rules and data consent.',
    must_sign: 'Please sign to confirm.',
    submit: 'Complete registration',
    submitting: 'Submitting…',
    status_title: 'Almost there!',
    st_info: 'Guest details submitted',
    st_paid: 'Payment complete',
    st_pay: 'Payment due: {a}',
    st_time_ok: 'Room is ready',
    st_time: 'Room available from {t} on {d}',
    st_room_ok: 'Room assigned',
    st_room: 'We are preparing your room',
    st_card_ok: 'Your key card is ready in the lockbox',
    st_card: 'We are preparing your key card',
    st_id_ok: 'ID checked by staff',
    st_id: 'Show your original ID / passport to our staff',
    welcome_last_card: 'Get your room number & lockbox code to pick up your key card',
    pay_auto: 'Your payment is confirmed automatically once received (usually under 1 minute). Please keep the booking code as the transfer reference.',
    key_box: 'Lockbox compartment', box_code: 'Compartment code', card_title: 'Pick up your key card',
    pay_title: 'Bank transfer',
    pay_scan: 'Scan with your banking app — amount and reference are pre-filled.',
    bank: 'Bank', account: 'Account no.', account_name: 'Account name', amount: 'Amount', content: 'Reference',
    copy: 'Copy', copied: 'Copied',
    paid_btn: 'I have transferred',
    pay_claimed: 'Thank you! The hotel is verifying your transfer, usually within a few minutes. This page updates automatically.',
    pay_contact: 'Please call our hotline to arrange payment.',
    auto_refresh: 'This page refreshes automatically.',
    done_title: 'Welcome!',
    your_room: 'Your room',
    door_code: 'Door code',
    floor: 'Floor',
    directions: 'How to get to your room',
    wifi: 'Wi-Fi',
    wifi_name: 'Network', wifi_pass: 'Password',
    checkout_at: 'Check-out before {t} on {d}.',
    pay_at_checkout: 'Remaining balance of {a} is payable at check-out.',
    save_page: 'Bookmark this page (or take a screenshot) to see your room details and codes anytime.',
    map: 'Open map',
    need_help: 'Need help?',
    call: 'Call hotline',
    checked_out_msg: 'Thank you for staying with us. See you again!',
    // --- giao diện tối giản ---
    lookup_title: "Self check-in",
    lookup_sub: "Enter your booking code to start. It takes about 2 minutes.",
    find: "Continue",
    hello: "Hello {n} 👋",
    nights_unit: "night(s)",
    id_title: "Photo of your ID",
    id_note: "One photo of the passport or ID card (photo page) per guest, as required by Vietnamese residence registration. Photos are kept confidential.",
    take_photo: "📷 Take photo of passport / ID",
    retake: "Retake",
    manual: "Can't take a photo? Type it in",
    full_name: "Full name",
    id_number: "Passport / ID number",
    phone: "Phone number (WhatsApp/Zalo) so we can reach you",
    need_id: "Please take a photo of the ID of {g}, or type in the name and ID number.",
    need_phone: "Please enter your phone number.",
    view_rules: "View house rules",
    agree_all: "I accept the house rules and agree that the hotel processes my personal data, including the photo of my ID, for my stay and the legally required residence registration, under Vietnam's Personal Data Protection Law 2025.",
    must_agree: "Please tick the box to accept the house rules.",
    submit: "Check in",
    pay_head: "Transfer {a} to get your room",
    wait_title: "Almost there!",
    id_head: "Show your ID to our staff to get your room",
    arrived_btn: "I have arrived",
    arrived_ok: "Staff notified. Please wait a moment.",
    save_qr: "⬇️ Save QR image",
    qr_how: "Save the QR image → open your banking app → Scan QR → pick the saved image. Or copy the details below.",
    qr_hold: "Press and hold the QR image to save it.",
    zalo: "Zalo chat",
    call: "Call hotel",
  },
};

const COUNTRIES = ['Việt Nam', 'Hàn Quốc / Korea', 'Trung Quốc / China', 'Nhật Bản / Japan', 'Đài Loan / Taiwan', 'Mỹ / USA', 'Úc / Australia', 'Anh / UK', 'Pháp / France', 'Đức / Germany', 'Nga / Russia', 'Thái Lan / Thailand', 'Singapore', 'Malaysia', 'Ấn Độ / India', 'Canada'];

const state = {
  lang: localStorage.getItem('kd_lang') || ((navigator.language || 'vi').startsWith('vi') ? 'vi' : 'en'),
  settings: {},
  token: null,
  booking: null,
  step: 'loading',
  guests: [],
  phone: '',
  askPhone: false,
  agree: false,
  arrived: false,
  error: '',
  busy: false,
  pollTimer: null,
};

const $app = document.getElementById('app');
const t = (k, vars) => {
  let s = (I18N[state.lang] && I18N[state.lang][k]) ?? I18N.vi[k] ?? k;
  if (vars && typeof s === 'string') for (const [a, b] of Object.entries(vars)) s = s.replace(`{${a}}`, b);
  return s;
};
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fmtDate = (d) => (d ? d.split('-').reverse().join('/') : '');
const fmtMoney = (n) => Number(n || 0).toLocaleString('vi-VN') + ' đ';

async function api(path, opts = {}) {
  const res = await fetch(path, {
    method: opts.method || 'GET',
    headers: opts.body ? { 'content-type': 'application/json' } : {},
    body: opts.body ? JSON.stringify(opts.body) : undefined,
  });
  let data = {};
  try { data = await res.json(); } catch { /* ignore */ }
  if (!res.ok) { const e = new Error(data.error || 'error'); e.status = res.status; e.data = data; throw e; }
  return data;
}

/* ------------------------------ Khung ------------------------------ */

const STEP_PROGRESS = { lookup: 10, register: 45, status: 80, done: 100, closed: 100 };

function setStep(step) {
  state.step = step;
  state.error = '';
  render();
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function render() {
  document.documentElement.lang = state.lang;
  document.querySelectorAll('.lang button').forEach((b) => b.classList.toggle('on', b.dataset.lang === state.lang));
  document.getElementById('progressBar').style.width = (STEP_PROGRESS[state.step] || 0) + '%';
  const s = state.settings;
  document.getElementById('hotelName').textContent = s.hotel_name || 'Khách sạn Kỳ Đồng';
  document.title = `${t('lookup_title')} · ${s.hotel_name || 'Khách sạn Kỳ Đồng'}`;
  renderFooter();
  const views = { lookup: vLookup, register: vRegister, status: vStatus, done: vDone, closed: vClosed };
  (views[state.step] || (() => {}))();
}

// Thanh trợ giúp cố định: không có lễ tân nên Zalo / gọi điện luôn trong tầm ngón tay.
function renderFooter() {
  const s = state.settings;
  const digits = (v) => String(v || '').replace(/[^0-9]/g, '');
  const btns = [];
  if (s.zalo) btns.push(`<a class="zalo" href="https://zalo.me/${esc(digits(s.zalo))}" target="_blank" rel="noopener">💬 ${esc(t('zalo'))}</a>`);
  if (s.hotline) btns.push(`<a href="tel:${esc(digits(s.hotline))}">📞 ${esc(t('call'))}</a>`);
  const foot = document.getElementById('foot');
  foot.innerHTML = btns.join('');
  foot.classList.toggle('hidden', !btns.length);
}

const errBox = () => (state.error ? `<div class="alert err" role="alert">${esc(state.error)}</div>` : '');

/* ------------------------------ Các bước ------------------------------ */

function vLookup() {
  const q = new URLSearchParams(location.search);
  const s = state.settings;
  const preset = q.get('code') || '';
  $app.innerHTML = `
    <div class="hero">
      <h1>${esc(t('lookup_title'))}</h1>
      <p class="muted">${esc((state.lang === 'vi' ? s.welcome_vi : s.welcome_en) || t('lookup_sub'))}</p>
    </div>
    ${errBox()}
    <form class="card" id="f" novalidate>
      <label for="code">${esc(t('code'))} <span class="hint">— ${esc(t('code_hint'))}</span></label>
      <input id="code" class="big" type="text" autocomplete="off" autocapitalize="characters" spellcheck="false" required value="${esc(preset)}" placeholder="KD7H2M9Q">
      <label for="verify">${esc(t('verify'))}</label>
      <input id="verify" class="big" type="text" autocomplete="off" required placeholder="${esc(t('verify_hint'))}">
      <div style="height:1rem"></div>
      <button class="btn block" type="submit" ${state.busy ? 'disabled' : ''}>${state.busy ? '<span class="spinner"></span>' : esc(t('find')) + ' →'}</button>
    </form>
    <p class="muted center">${esc(t('no_booking'))}</p>`;
  // Quét QR từ tin nhắn đã có sẵn mã → chỉ còn 1 ô phải gõ
  if (preset && !state.busy) document.getElementById('verify').focus({ preventScroll: true });
  document.getElementById('f').onsubmit = async (e) => {
    e.preventDefault();
    const code = document.getElementById('code').value.trim();
    const verify = document.getElementById('verify').value.trim();
    if (!code || !verify) return;
    state.busy = true; state.error = ''; render();
    document.getElementById('code').value = code; document.getElementById('verify').value = verify;
    try {
      const r = await api('/api/checkin/lookup', { method: 'POST', body: { code, verify } });
      setToken(r.token);
      state.busy = false;
      await loadBooking();
    } catch (err) {
      state.busy = false;
      state.error = err.status ? t('err_' + err.message, { d: fmtDate(err.data && err.data.check_in) }) : t('err_network');
      if (state.error.startsWith('err_')) state.error = t('err_generic');
      render();
      document.getElementById('code').value = code; document.getElementById('verify').value = verify;
    }
  };
}

/* Một màn hình duy nhất: xem lại booking → chụp giấy tờ → đồng ý → nhận phòng */

function initGuests() {
  const b = state.booking;
  state.phone = '';
  state.askPhone = !b.has_phone;
  state.agree = false;
  const n = Math.max(1, b.adults || 1);
  state.guests = Array.from({ length: n }, (_, i) => newGuest(i === 0 ? b.guest_name : ''));
}
function newGuest(name = '') {
  return { full_name: name, id_number: '', id_photo: null, manual: false };
}

function guestCard(g, i) {
  const removable = i >= Math.max(1, state.booking.adults || 1);
  const photoReq = state.settings.require_id_photo === '1';
  return `
    <div class="card guest-card" data-i="${i}">
      <h3><span>${esc(t('guest_n', { n: i + 1 }))}${g.id_photo ? ' <span class="tick">✓</span>' : ''}</span>
        ${removable ? `<button type="button" class="btn ghost small" data-remove="${i}">${esc(t('remove'))}</button>` : ''}</h3>
      <div class="photo-pick">
        ${g.id_photo ? `<img src="${g.id_photo}" alt="">` : ''}
        <button type="button" class="btn ${g.id_photo ? 'ghost' : ''}" data-photo="${i}">${esc(g.id_photo ? t('retake') : t('take_photo'))}</button>
        <input type="file" accept="image/*" class="hidden" data-file="${i}">
      </div>
      ${photoReq || g.id_photo ? '' : `
      <details class="manual" ${g.manual ? 'open' : ''}>
        <summary>${esc(t('manual'))}</summary>
        <label>${esc(t('full_name'))}</label>
        <input type="text" data-f="full_name" value="${esc(g.full_name)}" autocomplete="${i === 0 ? 'name' : 'off'}">
        <label>${esc(t('id_number'))}</label>
        <input type="text" data-f="id_number" value="${esc(g.id_number)}" autocomplete="off">
      </details>`}
    </div>`;
}

function vRegister() {
  const b = state.booking;
  const s = state.settings;
  if (!state.guests.length) initGuests();
  const max = Math.max(1, (b.adults || 1) + (b.children || 0));
  const guests = `${b.adults} ${t('adults')}${b.children ? `, ${b.children} ${t('children')}` : ''}`;
  $app.innerHTML = `
    <h1>${esc(t('hello', { n: b.guest_name }))}</h1>
    <div class="card summary">
      <div><b>${esc(fmtDate(b.check_in))} → ${esc(fmtDate(b.check_out))}</b> · ${b.nights} ${esc(t('nights_unit'))}</div>
      <div class="muted">${esc(b.code)}${b.room_type ? ' · ' + esc(b.room_type) : ''} · ${esc(guests)}</div>
      ${b.balance > 0 ? `<div>${esc(t('balance'))}: <b>${esc(fmtMoney(b.balance))}</b></div>` : ''}
      <button type="button" class="link" id="no">${esc(t('not_me'))}</button>
    </div>
    <h2>${esc(t('id_title'))}</h2>
    <p class="muted" style="margin-top:0">🔒 ${esc(t('id_note'))}</p>
    <form id="f" novalidate>
      ${state.guests.map(guestCard).join('')}
      ${state.guests.length < max ? `<button type="button" class="btn ghost block" id="add">${esc(t('add_guest'))}</button><div style="height:1rem"></div>` : ''}
      ${state.askPhone ? `<div class="card">
        <label for="phone">${esc(t('phone'))}</label>
        <input id="phone" class="big" type="tel" inputmode="tel" autocomplete="tel" value="${esc(state.phone)}" required>
      </div>` : ''}
      <details class="rules-box"><summary>${esc(t('view_rules'))}</summary><div class="rules">${esc(state.lang === 'vi' ? s.house_rules_vi : s.house_rules_en)}</div></details>
      <label class="check"><input type="checkbox" id="ag" ${state.agree ? 'checked' : ''}> <span>${esc(t('agree_all'))}</span></label>
      ${errBox()}
      <button class="btn block ok" type="submit" ${state.busy ? 'disabled' : ''}>${state.busy ? `<span class="spinner"></span> ${esc(t('submitting'))}` : esc(t('submit')) + ' →'}</button>
    </form>`;

  $app.querySelectorAll('.guest-card').forEach((card) => {
    const i = Number(card.dataset.i);
    card.querySelectorAll('[data-f]').forEach((el) => {
      el.addEventListener('input', () => { state.guests[i][el.dataset.f] = el.value; });
    });
    const det = card.querySelector('details.manual');
    if (det) det.addEventListener('toggle', () => { state.guests[i].manual = det.open; });
    const file = card.querySelector('[data-file]');
    card.querySelector('[data-photo]').onclick = () => file.click();
    file.onchange = async () => {
      if (!file.files[0]) return;
      const btn = card.querySelector('[data-photo]');
      btn.disabled = true; btn.textContent = t('processing_photo');
      try { state.guests[i].id_photo = await compressImage(file.files[0]); state.error = ''; } catch { /* ignore */ }
      render();
    };
  });
  $app.querySelectorAll('[data-remove]').forEach((btn) => {
    btn.onclick = () => { state.guests.splice(Number(btn.dataset.remove), 1); render(); };
  });
  const add = document.getElementById('add');
  if (add) add.onclick = () => { state.guests.push(newGuest()); render(); };
  const phone = document.getElementById('phone');
  if (phone) phone.oninput = (e) => { state.phone = e.target.value; };
  document.getElementById('ag').onchange = (e) => { state.agree = e.target.checked; };
  document.getElementById('no').onclick = () => { clearToken(); setStep('lookup'); };
  document.getElementById('f').onsubmit = (e) => { e.preventDefault(); submitRegistration(); };
}

function compressImage(file, maxSide = 1600, quality = 0.82) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      const scale = Math.min(1, maxSide / Math.max(img.width, img.height));
      const c = document.createElement('canvas');
      c.width = Math.round(img.width * scale);
      c.height = Math.round(img.height * scale);
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(url);
      resolve(c.toDataURL('image/jpeg', quality));
    };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('bad image')); };
    img.src = url;
  });
}

async function submitRegistration() {
  const photoReq = state.settings.require_id_photo === '1';
  const fail = (msg, i) => {
    if (i !== undefined && !photoReq) state.guests[i].manual = true;
    state.error = msg; render();
    const el = i !== undefined && document.querySelector(`.guest-card[data-i="${i}"]`);
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'center' });
  };
  for (const [i, g] of state.guests.entries()) {
    if (g.id_photo) continue;
    const name = t('guest_n', { n: i + 1 });
    if (photoReq) return fail(t('photo_required', { g: name }), i);
    if (!g.full_name.trim() || !g.id_number.trim()) return fail(t('need_id', { g: name }), i);
  }
  if (state.askPhone && state.phone.replace(/\D/g, '').length < 8) return fail(t('need_phone'));
  if (!state.agree) return fail(t('must_agree'));
  state.busy = true; state.error = ''; render();
  try {
    const body = {
      guests: state.guests.map((g) => ({ full_name: g.full_name.trim(), id_number: g.id_number.trim(), id_photo: g.id_photo })),
      phone: state.phone.trim(),
      agree: true,
    };
    state.booking = await api(`/api/checkin/${state.token}/register`, { method: 'POST', body });
    state.busy = false;
    state.guests = [];
    routeByStatus();
  } catch (err) {
    state.busy = false;
    if (err.message === 'already_registered') { await loadBooking(); return; }
    if (err.message === 'invalid_guest' || err.message === 'photo_required') {
      return fail(t(err.message === 'photo_required' ? 'photo_required' : 'need_id', { g: t('guest_n', { n: (err.data.index ?? 0) + 1 }) }), err.data.index ?? 0);
    }
    state.error = err.status ? t('err_generic') : t('err_network');
    render();
  }
}

function bindCopy() {
  $app.querySelectorAll('[data-copy]').forEach((btn) => {
    btn.onclick = async () => {
      const label = btn.textContent;
      try {
        await navigator.clipboard.writeText(btn.dataset.copy);
        btn.textContent = '✓ ' + t('copied');
        setTimeout(() => { btn.textContent = label; }, 1500);
      } catch { /* ignore */ }
    };
  });
}

// Khách đang cầm chính chiếc điện thoại này nên không thể "quét" màn hình:
// lưu ảnh QR về máy rồi chọn ảnh trong app ngân hàng.
async function saveQr(url, name) {
  const hint = document.getElementById('qrHint');
  try {
    const blob = await (await fetch(url, { referrerPolicy: 'no-referrer' })).blob();
    const file = new File([blob], name, { type: 'image/png' });
    const ios = /iPhone|iPad|iPod/.test(navigator.userAgent);
    if (ios && navigator.canShare && navigator.canShare({ files: [file] })) { await navigator.share({ files: [file] }); return; }
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = name;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  } catch (e) {
    if (e && e.name === 'AbortError') return;
    if (hint) { hint.textContent = t('qr_hold'); hint.classList.add('strong'); }
  }
}

function vStatus() {
  const b = state.booking;
  const s = state.settings;
  const item = (ok, okText, waitText) => `<li class="${ok ? 'done' : 'wait'}"><span class="ic">${ok ? '✓' : '…'}</span><span>${esc(ok ? okText : waitText)}</span></li>`;
  const [d, tm] = b.earliest.split(' ');
  let payBlock = '';
  let qr = '';
  if (!b.paymentOk) {
    const hasBank = s.bank_bin && s.bank_account;
    qr = hasBank
      ? `https://img.vietqr.io/image/${encodeURIComponent(s.bank_bin)}-${encodeURIComponent(s.bank_account)}-compact2.png?amount=${b.balance}&addInfo=${encodeURIComponent(b.code)}&accountName=${encodeURIComponent(s.bank_account_name || '')}`
      : '';
    const copyRow = (label, shown, value) => `<div class="copy"><span><span class="muted">${esc(label)}</span><br><b>${esc(shown)}</b></span><button type="button" class="btn ghost small" data-copy="${esc(value)}">${esc(t('copy'))}</button></div>`;
    const owner = [s.bank_name, s.bank_account_name].filter(Boolean).join(' · ');
    payBlock = `
      <div class="card">
        ${hasBank ? `
          <img class="vietqr" src="${esc(qr)}" alt="VietQR" referrerpolicy="no-referrer">
          <button type="button" class="btn block" id="saveQr">${esc(t('save_qr'))}</button>
          <p class="muted small-note" id="qrHint">${esc(t('qr_how'))}</p>
          ${copyRow(t('account'), s.bank_account + (owner ? ' — ' + owner : ''), s.bank_account)}
          ${copyRow(t('amount'), fmtMoney(b.balance), String(b.balance))}
          ${copyRow(t('content'), b.code, b.code)}
          <div style="height:.8rem"></div>
          ${b.autoPay
            ? `<div class="alert info">⚡ ${esc(t('pay_auto'))}</div>`
            : b.paymentClaimed
              ? `<div class="alert ok">${esc(t('pay_claimed'))}</div>`
              : `<button class="btn block ok" id="claim">${esc(t('paid_btn'))}</button>`}
        ` : `<div class="alert warn">${esc(t('pay_contact'))}</div>`}
      </div>`;
  }
  // Chỉ còn thiếu bước xem giấy tờ: cho khách báo là đã tới để nhân viên ra gặp
  const canArrive = b.canNotify && b.paymentOk && b.timeOk && b.roomOk && !b.idOk;
  $app.innerHTML = `
    <h1>${esc(!b.paymentOk ? t('pay_head', { a: fmtMoney(b.balance) }) : b.timeOk && b.roomOk && !b.idOk ? t('id_head') : t('wait_title'))}</h1>
    ${payBlock}
    ${!canArrive ? '' : state.arrived
    ? `<div class="alert ok" role="status">${esc(t('arrived_ok'))}</div>`
    : `<div class="card"><button type="button" class="btn block ok" id="arrived">${esc(t('arrived_btn'))}</button></div>`}
    <div class="card">
      <ul class="status-list">
        ${item(true, t('st_info'), '')}
        ${item(b.paymentOk, t('st_paid'), t('st_pay', { a: fmtMoney(b.balance) }))}
        ${item(b.timeOk, t('st_time_ok'), t('st_time', { t: tm, d: fmtDate(d) }))}
        ${item(b.roomOk, t('st_room_ok'), t('st_room'))}
        ${b.cardMode ? item(b.cardOk, t('st_card_ok'), t('st_card')) : ''}
        ${b.idCheck ? item(b.idOk, t('st_id_ok'), t('st_id')) : ''}
      </ul>
    </div>
    <p class="muted center"><span class="spinner" style="width:14px;height:14px;border-width:2px"></span> ${esc(t('auto_refresh'))}</p>`;
  bindCopy();
  const save = document.getElementById('saveQr');
  if (save) save.onclick = () => saveQr(qr, `VietQR-${b.code}.png`);
  const claim = document.getElementById('claim');
  if (claim) {
    claim.onclick = async () => {
      claim.disabled = true;
      try { state.booking = await api(`/api/checkin/${state.token}/payment-claim`, { method: 'POST', body: {} }); } catch { /* ignore */ }
      render();
    };
  }
  const arrived = document.getElementById('arrived');
  if (arrived) {
    arrived.onclick = async () => {
      arrived.disabled = true;
      try { state.booking = await api(`/api/checkin/${state.token}/arrived`, { method: 'POST', body: {} }); state.arrived = true; } catch { /* ignore */ }
      // Server nhận lại sau 5 phút: hiện lại nút để khách báo lần nữa nếu chưa ai ra
      setTimeout(() => { state.arrived = false; if (state.step === 'status') render(); }, 5 * 60 * 1000);
      render();
    };
  }
}

function vDone() {
  const b = state.booking;
  const k = b.key || {};
  const h = b.hotel || state.settings;
  $app.innerHTML = `
    <div class="hero"><div class="icon">🎉</div><h1>${esc(t('done_title'))} ${esc(b.guest_name)}</h1></div>
    <div class="card key">
      <div class="label">${esc(t('your_room'))}</div>
      <div class="room">${esc(k.room_number)}</div>
      ${k.floor ? `<div class="floor">${esc(t('floor'))} ${esc(k.floor)}</div>` : ''}
      ${k.mode === 'card_box' ? `
        ${k.key_box ? `<div style="margin-top:.8rem" class="label">${esc(t('key_box'))}</div><div class="code">${esc(k.key_box)}</div>` : ''}
        ${k.box_code ? `<div style="margin-top:.8rem" class="label">${esc(t('box_code'))}</div><div class="code">${esc(k.box_code)}</div>` : ''}`
    : k.door_code ? `<div style="margin-top:.8rem" class="label">${esc(t('door_code'))}</div><div class="code">${esc(k.door_code)}</div>` : ''}
    </div>
    ${k.mode === 'card_box' ? `<div class="card"><h3>💳 ${esc(t('card_title'))}</h3><p style="white-space:pre-line;margin:0">${esc(state.lang === 'vi' ? state.settings.card_instructions_vi : state.settings.card_instructions_en)}</p></div>` : ''}
    ${k.directions ? `<div class="card"><h3>🧭 ${esc(t('directions'))}</h3><p style="white-space:pre-line;margin:0">${esc(k.directions)}</p></div>` : ''}
    ${h.wifi_name ? `<div class="card"><h3>📶 ${esc(t('wifi'))}: ${esc(h.wifi_name)}</h3>
      ${h.wifi_password ? `<div class="copy"><span><span class="muted">${esc(t('wifi_pass'))}</span><br><b>${esc(h.wifi_password)}</b></span><button type="button" class="btn ghost small" data-copy="${esc(h.wifi_password)}">${esc(t('copy'))}</button></div>` : ''}</div>` : ''}
    <div class="card">
      <p>🕛 ${esc(t('checkout_at', { t: h.checkout_time || '12:00', d: fmtDate(b.check_out) }))}</p>
      ${b.balance > 0 ? `<p>💳 ${esc(t('pay_at_checkout', { a: fmtMoney(b.balance) }))}</p>` : ''}
      <p class="muted" style="margin:0">🔖 ${esc(t('save_page'))}</p>
    </div>
    ${h.maps_url ? `<a class="btn ghost block" href="${esc(h.maps_url)}" target="_blank" rel="noopener">📍 ${esc(t('map'))}</a>` : ''}`;
  bindCopy();
}

function vClosed() {
  $app.innerHTML = `<div class="hero"><div class="icon">👋</div><h1>${esc(t('checked_out_msg'))}</h1></div>`;
}

/* ------------------------------ Điều hướng ------------------------------ */

function setToken(tok) {
  state.token = tok;
  localStorage.setItem('kd_token', tok);
  const u = new URL(location.href);
  u.searchParams.delete('code');
  u.searchParams.set('t', tok);
  history.replaceState(null, '', u);
}
function clearToken() {
  state.token = null; state.booking = null; state.guests = []; state.arrived = false;
  localStorage.removeItem('kd_token');
  const u = new URL(location.href);
  u.searchParams.delete('t');
  history.replaceState(null, '', u);
  stopPolling();
}

function routeByStatus() {
  const b = state.booking;
  stopPolling();
  if (b.status === 'confirmed') return setStep('register');
  if (b.status === 'registered') { setStep('status'); startPolling(); return; }
  if (b.status === 'checked_in') return setStep('done');
  return setStep('closed');
}

async function loadBooking() {
  try {
    state.booking = await api(`/api/checkin/${state.token}`);
    routeByStatus();
  } catch (err) {
    if (err.status === 404) { clearToken(); setStep('lookup'); return; }
    setStep('lookup');
    state.error = t('err_network'); render();
  }
}

function startPolling() {
  stopPolling();
  state.pollTimer = setInterval(async () => {
    try {
      const prev = JSON.stringify(state.booking);
      const b = await api(`/api/checkin/${state.token}`);
      state.booking = b;
      if (b.status !== 'registered') routeByStatus();
      else if (JSON.stringify(b) !== prev) render();
    } catch (err) {
      if (err.status === 404) { clearToken(); setStep('lookup'); } // link hết hiệu lực (khách sạn cho khai báo lại, trả phòng…)
      /* lỗi khác: thử lại lần sau */
    }
  }, 8000);
}
function stopPolling() { if (state.pollTimer) clearInterval(state.pollTimer); state.pollTimer = null; }

document.querySelectorAll('.lang button').forEach((btn) => {
  btn.onclick = () => {
    state.lang = btn.dataset.lang;
    localStorage.setItem('kd_lang', state.lang);
    // giữ nguyên dữ liệu đang nhập ở bước tra cứu
    const code = document.getElementById('code'); const verify = document.getElementById('verify');
    const keep = code ? [code.value, verify.value] : null;
    render();
    if (keep && document.getElementById('code')) { document.getElementById('code').value = keep[0]; document.getElementById('verify').value = keep[1]; }
  };
});

(async function init() {
  try { state.settings = await api('/api/public/settings'); } catch { /* dùng mặc định */ }
  const q = new URLSearchParams(location.search);
  const tok = q.get('t') || localStorage.getItem('kd_token');
  if (tok) { setToken(tok); await loadBooking(); }
  else setStep('lookup');
})();
