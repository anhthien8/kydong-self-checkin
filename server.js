'use strict';
const express = require('express');
const path = require('path');
const fs = require('fs');
const os = require('os');
const crypto = require('crypto');
const QRCode = require('qrcode');
const { db, DATA_DIR, UPLOAD_DIR, DEFAULT_SETTINGS, getSettings, setSettings, transaction } = require('./db');

const PORT = Number(process.env.PORT) || 3000;
const TZ = process.env.TZ_HOTEL || 'Asia/Ho_Chi_Minh';

const app = express();
// Chỉ bật khi chạy sau reverse proxy (Nginx, Cloudflare Tunnel...) để lấy đúng IP khách.
// Không dùng `true` của Express: khi đó khách tự khai IP qua X-Forwarded-For và né được giới hạn số lần thử.
const TP = process.env.TRUST_PROXY;
if (TP) app.set('trust proxy', TP === 'true' ? 'loopback' : /^\d+$/.test(TP) ? Number(TP) : TP);
if (TP === 'true') console.log('TRUST_PROXY=true chỉ tin proxy chạy CÙNG MÁY (loopback). Proxy ở máy khác: đặt TRUST_PROXY=<IP của proxy>.');
app.disable('x-powered-by');
const jsonParser = express.json({ limit: '1mb' });
const bigJson = express.json({ limit: '30mb' }); // ảnh giấy tờ, file CSV: chỉ đọc sau khi đã xác thực
// Webhook booking tự đọc body (chấp nhận cả JSON do AI viết, có ```json …```), xem integrations.js
const OWN_BODY = /^\/api\/(integrations\/bookings|admin\/import|checkin\/[^/]+\/register)\/?$/i;
app.use((req, res, next) => (OWN_BODY.test(req.path) ? next() : jsonParser(req, res, next)));
app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'no-referrer'); // link check-in chứa token, không để lộ qua Referer
  res.setHeader('X-Frame-Options', 'DENY');
  next();
});

/* ----------------------------- Tiện ích ----------------------------- */

function nowLocal() {
  // "YYYY-MM-DD HH:mm" theo giờ Việt Nam
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat('en-GB', {
      timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit',
      hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
    }).formatToParts(new Date()).map((p) => [p.type, p.value]),
  );
  return `${parts.year}-${parts.month}-${parts.day} ${parts.hour}:${parts.minute}`;
}
const todayLocal = () => nowLocal().slice(0, 10);
function addDays(dateStr, n) {
  const d = new Date(dateStr + 'T00:00:00Z');
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}
const stayEnded = (b) => todayLocal() > b.check_out;
function nightsBetween(a, b) {
  return Math.round((new Date(b + 'T00:00:00Z') - new Date(a + 'T00:00:00Z')) / 86400000);
}
const isDate = (s) => /^\d{4}-\d{2}-\d{2}$/.test(String(s || '')) && !Number.isNaN(Date.parse(s));
const normalize = (s) => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/gi, 'd').toLowerCase().trim();
const str = (v, max = 200) => String(v ?? '').trim().slice(0, max);
const int = (v) => { const n = Math.round(Number(v)); return Number.isFinite(n) && n >= 0 ? n : 0; };
const money = (n) => Number(n || 0).toLocaleString('vi-VN') + 'đ';

function genCode() {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  for (;;) {
    let c = 'KD';
    for (let i = 0; i < 6; i++) c += chars[crypto.randomInt(chars.length)];
    if (!db.prepare('SELECT 1 FROM bookings WHERE code = ?').get(c)) return c;
  }
}

function saveDataUrl(dataUrl, prefix) {
  const m = /^data:image\/(jpeg|png|webp);base64,([A-Za-z0-9+/=]+)$/.exec(String(dataUrl || ''));
  if (!m) return null;
  const buf = Buffer.from(m[2], 'base64');
  if (!buf.length || buf.length > 8 * 1024 * 1024) return null;
  const ext = m[1] === 'jpeg' ? 'jpg' : m[1];
  const name = `${prefix}-${Date.now()}-${crypto.randomBytes(6).toString('hex')}.${ext}`;
  fs.writeFileSync(path.join(UPLOAD_DIR, name), buf);
  return name;
}

const attempts = new Map();
function rateLimit(key, max, windowMs) {
  const now = Date.now();
  let a = attempts.get(key);
  if (!a || a.reset < now) { a = { count: 0, reset: now + windowMs }; attempts.set(key, a); }
  a.count++;
  return a.count <= max;
}
setInterval(() => { const now = Date.now(); for (const [k, a] of attempts) if (a.reset < now) attempts.delete(k); }, 60000).unref();

async function notify(text) {
  const s = getSettings();
  if (!s.telegram_bot_token || !s.telegram_chat_id) return;
  try {
    const r = await fetch(`https://api.telegram.org/bot${s.telegram_bot_token}/sendMessage`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ chat_id: s.telegram_chat_id, text }),
    });
    if (!r.ok) console.error('[telegram]', r.status, await r.text());
  } catch (e) {
    console.error('[telegram]', e.message);
  }
}

function logEvent(bookingId, type, message, push = true) {
  db.prepare('INSERT INTO events(booking_id, type, message) VALUES (?, ?, ?)').run(bookingId, type, message);
  if (push) notify(`🏨 ${message}`);
}

/* ------------------------- Trạng thái booking ------------------------- */

const getBooking = (id) => db.prepare('SELECT * FROM bookings WHERE id = ?').get(id);
const hasPhone = (b) => String(b.phone || '').replace(/\D/g, '').length >= 8;
const getRoom = (id) => (id ? db.prepare('SELECT * FROM rooms WHERE id = ?').get(id) : null);

function bookingState(b, s = getSettings()) {
  const balance = Math.max(0, (b.total_amount || 0) - (b.paid_amount || 0));
  const requirePrepay = s.require_prepayment === '1';
  const earliest = `${b.check_in} ${s.checkin_time || '14:00'}`;
  const cardMode = s.key_mode === 'card_box';
  const idCheck = s.require_id_check === '1';
  return {
    balance,
    requirePrepay,
    paymentOk: balance === 0 || !requirePrepay,
    paymentClaimed: !!b.payment_claimed_at,
    timeOk: !!b.early_release || nowLocal() >= earliest,
    earliest,
    roomOk: !!b.room_id,
    cardMode,
    cardOk: !cardMode || !!b.card_ready,
    idCheck,
    idOk: !idCheck || !!b.id_checked_at,
    autoPay: !!s.sepay_api_key,
  };
}

// Tự động giao phòng khi đủ điều kiện: đã khai báo + đã thanh toán + đến giờ nhận phòng + đã gán phòng
// (+ đã ghi thẻ & bỏ vào hộp nếu dùng thẻ từ) (+ nhân viên đã xem giấy tờ gốc nếu bật require_id_check)
function tryRelease(b) {
  if (!b || b.status !== 'registered' || stayEnded(b)) return b;
  const st = bookingState(b);
  if (!(st.paymentOk && st.timeOk && st.roomOk)) return b;
  if (!st.cardOk) {
    // Khách đã sẵn sàng nhưng thẻ chưa có trong hộp: báo gấp cho chủ (1 lần)
    if (!db.prepare("SELECT 1 FROM events WHERE booking_id = ? AND type = 'card_missing'").get(b.id)) {
      const room = getRoom(b.room_id);
      logEvent(b.id, 'card_missing', `🚨 ${b.guest_name} (${b.code}) đã sẵn sàng nhận phòng ${room ? room.number : ''} nhưng THẺ PHÒNG CHƯA ĐƯỢC GHI / BỎ VÀO HỘP. Vui lòng xử lý ngay rồi bấm "Đã ghi thẻ".`);
    }
  }
  if (!st.idOk && !db.prepare("SELECT 1 FROM events WHERE booking_id = ? AND type = 'id_check_needed'").get(b.id)) {
    const room = getRoom(b.room_id);
    logEvent(b.id, 'id_check_needed', `🆔 ${b.guest_name} (${b.code}) đã sẵn sàng nhận phòng ${room ? room.number : ''} — cần XEM GIẤY TỜ GỐC của khách rồi bấm "Đã xem giấy tờ".`);
  }
  if (!st.cardOk || !st.idOk) return b;
  db.prepare("UPDATE bookings SET status = 'checked_in', checked_in_at = datetime('now') WHERE id = ? AND status = 'registered'").run(b.id);
  const room = getRoom(b.room_id);
  logEvent(b.id, 'checked_in', `✅ ${b.guest_name} (${b.code}) đã tự nhận phòng ${room ? room.number : ''}.`);
  return getBooking(b.id);
}

function guestView(b) {
  const s = getSettings();
  const room = getRoom(b.room_id);
  const v = {
    code: b.code,
    guest_name: b.guest_name,
    has_phone: hasPhone(b),
    canNotify: !!(s.telegram_bot_token && s.telegram_chat_id), // có Telegram mới hiện nút "Tôi đã tới"
    check_in: b.check_in,
    check_out: b.check_out,
    nights: nightsBetween(b.check_in, b.check_out),
    adults: b.adults,
    children: b.children,
    room_type: room ? room.type : null,
    total_amount: b.total_amount,
    paid_amount: b.paid_amount,
    status: b.status,
    ...bookingState(b, s),
  };
  if (b.status === 'checked_in' && room) {
    const code = b.door_code || room.door_code || '';
    v.key = s.key_mode === 'card_box'
      ? { mode: 'card_box', room_number: room.number, floor: room.floor, key_box: room.key_box || '', box_code: code, directions: room.directions || '' }
      : { mode: 'pin', room_number: room.number, floor: room.floor, door_code: code, directions: room.directions || '' };
  }
  return v;
}

const PUBLIC_SETTING_KEYS = [
  'hotel_name', 'address', 'hotline', 'zalo', 'maps_url', 'checkin_time', 'checkout_time',
  'wifi_name', 'wifi_password', 'welcome_vi', 'welcome_en', 'house_rules_vi', 'house_rules_en',
  'require_prepayment', 'require_id_photo', 'bank_bin', 'bank_name', 'bank_account', 'bank_account_name',
  'key_mode', 'card_instructions_vi', 'card_instructions_en',
];
function publicSettings(includeWifi = false) {
  const s = getSettings();
  const out = {};
  for (const k of PUBLIC_SETTING_KEYS) out[k] = s[k] || '';
  if (!includeWifi) { delete out.wifi_name; delete out.wifi_password; }
  return out;
}

/* ------------------------- API cho khách ------------------------- */

app.get('/api/public/settings', (req, res) => res.json(publicSettings(false)));

app.post('/api/checkin/lookup', (req, res) => {
  if (!rateLimit('lookup:' + req.ip, 10, 15 * 60 * 1000)) return res.status(429).json({ error: 'too_many' });
  const code = str(req.body.code, 40).toUpperCase().replace(/\s+/g, '');
  const verify = str(req.body.verify, 80);
  // Đếm lần xác minh sai theo mã khách gõ (kể cả mã không tồn tại, để không lộ mã nào có thật)
  const failKey = 'lookupfail:' + code;
  const dayKey = 'lookupfailday:' + code; // trần theo ngày: dò hết 4 số điện thoại sẽ mất hơn 1 năm
  const over = (k, max) => { const a = attempts.get(k); return !!a && a.reset > Date.now() && a.count >= max; };
  if (over(failKey, 5) || over(dayKey, 20)) return res.status(429).json({ error: 'too_many' });
  const failed = () => { rateLimit(failKey, 5, 15 * 60 * 1000); rateLimit(dayKey, 20, 24 * 3600 * 1000); return res.status(404).json({ error: 'not_found' }); };
  // Khách có thể nhập mã của OTA (đã lưu làm mã booking) hoặc mã của channel manager (ext_id)
  const b = code
    ? db.prepare('SELECT * FROM bookings WHERE upper(code) = ?').get(code)
      || db.prepare("SELECT * FROM bookings WHERE ext_id IS NOT NULL AND upper(ext_id) = ? AND status != 'cancelled' ORDER BY id DESC").get(code)
    : null;
  if (!b || !verify) return failed();

  // Xác minh: 4 số cuối điện thoại HOẶC họ tên đầy đủ của người đặt (thứ tự nào cũng được)
  const phoneDigits = String(b.phone || '').replace(/\D/g, '');
  const vDigits = verify.replace(/\D/g, '');
  // Dấu câu coi như khoảng trắng: "Smith, John" khớp "John Smith"
  const words = (s) => normalize(s).replace(/[^\p{L}\p{N}]+/gu, ' ').split(' ').filter(Boolean).sort().join(' ');
  const phoneMatch = vDigits.length >= 4 && phoneDigits.length >= 4 && phoneDigits.slice(-4) === vDigits.slice(-4);
  const nameMatch = !!words(verify) && words(verify) === words(b.guest_name);
  if (!phoneMatch && !nameMatch) return failed();

  if (b.status === 'cancelled') return res.status(409).json({ error: 'cancelled' });
  if (b.status === 'checked_out') return res.status(409).json({ error: 'checked_out' });
  if (todayLocal() < addDays(b.check_in, -1)) return res.status(409).json({ error: 'too_early', check_in: b.check_in });
  // Khách tới sau 0h của đêm đã đặt vẫn nhận phòng được, tới giờ trả phòng mới hết hạn
  const checkoutAt = `${b.check_out} ${getSettings().checkout_time || '12:00'}`;
  if (stayEnded(b) || (b.status !== 'checked_in' && nowLocal() >= checkoutAt)) return res.status(409).json({ error: 'expired' });

  let token = b.guest_token;
  if (!token) {
    token = crypto.randomBytes(24).toString('base64url');
    db.prepare('UPDATE bookings SET guest_token = ? WHERE id = ?').run(token, b.id);
    logEvent(b.id, 'lookup', `Khách ${b.guest_name} (${b.code}) vừa quét QR và bắt đầu tự check-in.`, false);
  }
  res.json({ token });
});

function bookingByToken(req, res, next) {
  const b = db.prepare('SELECT * FROM bookings WHERE guest_token = ?').get(String(req.params.token || ''));
  if (!b || b.status === 'cancelled' || stayEnded(b)) return res.status(404).json({ error: 'not_found' });
  req.booking = b;
  next();
}

app.get('/api/checkin/:token', bookingByToken, (req, res) => {
  const b = tryRelease(req.booking);
  const out = guestView(b);
  if (b.status === 'checked_in') out.hotel = publicSettings(true); // wifi chỉ hiện sau khi nhận phòng
  res.json(out);
});

const ID_TYPES = ['cccd', 'passport', 'other'];

const registerLimit = (req, res, next) => (rateLimit('register:' + req.booking.id, 10, 3600 * 1000) ? next() : res.status(429).json({ error: 'too_many' }));
// bookingByToken chạy lại sau khi đọc body: trong lúc tải ảnh, booking có thể đã được khai báo / huỷ / đặt lại
app.post('/api/checkin/:token/register', bookingByToken, registerLimit, bigJson, bookingByToken, (req, res) => {
  const b = req.booking;
  if (b.status !== 'confirmed') return res.status(409).json({ error: 'already_registered' });
  const s = getSettings();
  const body = req.body || {};
  const guests = Array.isArray(body.guests) ? body.guests : [];
  const maxGuests = Math.max(1, (b.adults || 1) + (b.children || 0));
  if (!guests.length || guests.length > maxGuests) return res.status(400).json({ error: 'invalid_guests' });
  if (body.agree !== true) return res.status(400).json({ error: 'must_agree' });

  const clean = [];
  for (const [i, g] of guests.entries()) {
    const row = {
      full_name: str(g.full_name, 120) || (i === 0 ? b.guest_name : `Khách ${i + 1}`),
      dob: str(g.dob, 10),
      gender: ['male', 'female', 'other'].includes(g.gender) ? g.gender : '',
      nationality: str(g.nationality, 60),
      id_type: ID_TYPES.includes(g.id_type) ? g.id_type : '',
      id_number: str(g.id_number, 40),
      address: str(g.address, 255),
      photo: g.id_photo,
    };
    // Tối giản: chỉ cần ẢNH giấy tờ; không có ảnh thì phải có số giấy tờ nhập tay.
    const hasPhoto = String(row.photo || '').startsWith('data:image/');
    if (row.dob && !isDate(row.dob)) return res.status(400).json({ error: 'invalid_guest', index: i });
    if (s.require_id_photo === '1' && !hasPhoto) return res.status(400).json({ error: 'photo_required', index: i });
    if (!hasPhoto && !row.id_number) return res.status(400).json({ error: 'invalid_guest', index: i });
    if (!hasPhoto) row.photo = null;
    clean.push(row);
  }

  // Chữ ký không còn bắt buộc (khách tick đồng ý); vẫn lưu nếu có gửi kèm.
  const sigFile = String(body.signature || '').startsWith('data:image/png;base64,') ? saveDataUrl(body.signature, `sig-${b.code}`) : null;
  const photoFiles = clean.map((g, i) => (g.photo ? saveDataUrl(g.photo, `id-${b.code}-${i + 1}`) : null));
  const bad = clean.findIndex((g, i) => !photoFiles[i] && (s.require_id_photo === '1' || !g.id_number));
  if (bad >= 0) {
    for (const f of [sigFile, ...photoFiles]) if (f) fs.rmSync(path.join(UPLOAD_DIR, f), { force: true });
    return res.status(400).json({ error: s.require_id_photo === '1' ? 'photo_required' : 'invalid_guest', index: bad });
  }

  transaction(() => {
    const ins = db.prepare(`INSERT INTO guests(booking_id, is_primary, full_name, dob, gender, nationality, id_type, id_number, address, id_photo)
                            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`);
    clean.forEach((g, i) => ins.run(b.id, i === 0 ? 1 : 0, g.full_name, g.dob, g.gender, g.nationality, g.id_type, g.id_number, g.address, photoFiles[i]));
    db.prepare(`UPDATE bookings SET status = 'registered', registered_at = datetime('now'), signature = ?,
                phone = COALESCE(NULLIF(?, ''), phone) WHERE id = ?`)
      .run(sigFile, hasPhone(b) ? '' : str(body.phone, 30), b.id); // không cho ghi đè SĐT đã có
  });

  const nb = getBooking(b.id);
  const st = bookingState(nb, s);
  const room = getRoom(nb.room_id);
  const pending = [];
  if (!st.roomOk) pending.push('⚠️ CHƯA GÁN PHÒNG');
  if (!st.paymentOk) pending.push(`💰 còn phải thu ${money(st.balance)}`);
  if (!st.timeOk) pending.push(`⏰ chờ đến ${st.earliest}`);
  if (!st.cardOk) pending.push('💳 CHƯA GHI THẺ PHÒNG');
  if (!st.idOk) pending.push('🆔 CHƯA XEM GIẤY TỜ GỐC');
  logEvent(b.id, 'registered',
    `📝 ${nb.guest_name} (${nb.code}) đã khai báo ${clean.length} khách. Phòng: ${room ? room.number : 'chưa gán'}.` +
    (pending.length ? `\nĐang chờ: ${pending.join(', ')}` : ''));

  res.json(guestView(tryRelease(nb)));
});

app.post('/api/checkin/:token/payment-claim', bookingByToken, (req, res) => {
  const b = req.booking;
  if (!rateLimit('claim:' + b.id, 1, 2 * 60 * 1000)) return res.json(guestView(b));
  db.prepare("UPDATE bookings SET payment_claimed_at = datetime('now') WHERE id = ?").run(b.id);
  const st = bookingState(b);
  logEvent(b.id, 'payment_claimed',
    `💸 ${b.guest_name} (${b.code}) báo đã chuyển khoản ${money(st.balance)}. Vui lòng kiểm tra tài khoản và bấm "Đã thu đủ" trên trang quản trị.`);
  res.json(guestView(getBooking(b.id)));
});

app.post('/api/checkin/:token/arrived', bookingByToken, (req, res) => {
  const b = req.booking;
  const st = bookingState(b);
  // Chỉ báo khi đúng là chỉ còn chờ xem giấy tờ (cùng điều kiện với nút trên trang khách)
  if (b.status === 'registered' && st.paymentOk && st.timeOk && st.roomOk && !st.idOk && rateLimit('arrived:' + b.id, 1, 5 * 60 * 1000)) {
    const room = getRoom(b.room_id);
    logEvent(b.id, 'guest_arrived',
      `🙋 ${b.guest_name} (${b.code}) báo ĐÃ TỚI khách sạn. Phòng: ${room ? room.number : 'chưa gán'}. Vui lòng xem giấy tờ gốc của khách rồi bấm "Đã xem giấy tờ".`);
  }
  res.json(guestView(b));
});

/* ------------------------- Xác thực quản trị ------------------------- */

function hashPw(pw, salt = crypto.randomBytes(16).toString('hex')) {
  return salt + ':' + crypto.scryptSync(pw, salt, 32).toString('hex');
}
function checkPw(pw, stored) {
  if (!stored || !stored.includes(':')) return false;
  const [salt, h] = stored.split(':');
  const a = crypto.scryptSync(String(pw), salt, 32);
  const b = Buffer.from(h, 'hex');
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

(function initAdminPassword() {
  if (process.env.ADMIN_PASSWORD) {
    setSettings({ admin_password_hash: hashPw(process.env.ADMIN_PASSWORD) });
    return;
  }
  if (!getSettings().admin_password_hash) {
    const pw = crypto.randomBytes(6).toString('base64url');
    setSettings({ admin_password_hash: hashPw(pw) });
    const file = path.join(DATA_DIR, 'admin-password.txt');
    fs.writeFileSync(file, `Mật khẩu quản trị ban đầu: ${pw}\nHãy đổi mật khẩu trong mục Cài đặt rồi xoá file này.\n`);
    console.log(`\n🔑 Mật khẩu quản trị ban đầu: ${pw}  (đã lưu ở ${file})\n`);
  }
})();

const sessions = new Map();
const SESSION_MS = 7 * 24 * 3600 * 1000;
function parseCookies(req) {
  const out = {};
  for (const part of String(req.headers.cookie || '').split(';')) {
    const i = part.indexOf('=');
    if (i > 0) out[part.slice(0, i).trim()] = decodeURIComponent(part.slice(i + 1).trim());
  }
  return out;
}
function requireAdmin(req, res, next) {
  const t = parseCookies(req).kd_admin;
  const exp = t && sessions.get(t);
  if (!exp || exp < Date.now()) return res.status(401).json({ error: 'unauthorized' });
  next();
}

app.post('/api/admin/login', (req, res) => {
  if (!rateLimit('login:' + req.ip, 8, 15 * 60 * 1000)) return res.status(429).json({ error: 'too_many' });
  if (!checkPw(req.body.password, getSettings().admin_password_hash)) return res.status(401).json({ error: 'wrong_password' });
  const t = crypto.randomBytes(32).toString('base64url');
  sessions.set(t, Date.now() + SESSION_MS);
  res.setHeader('Set-Cookie', `kd_admin=${t}; HttpOnly; SameSite=Strict; Path=/; Max-Age=${SESSION_MS / 1000}${req.secure ? '; Secure' : ''}`);
  res.json({ ok: true });
});
app.post('/api/admin/logout', (req, res) => {
  sessions.delete(parseCookies(req).kd_admin);
  res.setHeader('Set-Cookie', 'kd_admin=; HttpOnly; SameSite=Strict; Path=/; Max-Age=0');
  res.json({ ok: true });
});
app.get('/api/admin/me', requireAdmin, (req, res) => res.json({ ok: true, now: nowLocal() }));

app.post('/api/admin/password', requireAdmin, (req, res) => {
  const { current, next: nw } = req.body || {};
  if (!checkPw(current, getSettings().admin_password_hash)) return res.status(400).json({ error: 'Mật khẩu hiện tại không đúng' });
  if (!nw || String(nw).length < 8) return res.status(400).json({ error: 'Mật khẩu mới cần ít nhất 8 ký tự' });
  setSettings({ admin_password_hash: hashPw(String(nw)) });
  const mine = parseCookies(req).kd_admin;
  for (const t of sessions.keys()) if (t !== mine) sessions.delete(t); // đăng xuất mọi phiên khác
  res.json({ ok: true });
});

/* ------------------------- API quản trị ------------------------- */

const admin = express.Router();
admin.use(requireAdmin);
admin.use('/import', bigJson);

function adminBookingRow(b) {
  const room = getRoom(b.room_id);
  const guestCount = db.prepare('SELECT COUNT(*) AS n FROM guests WHERE booking_id = ?').get(b.id).n;
  return { ...b, guest_token: undefined, room_number: room ? room.number : null, guest_count: guestCount, ...bookingState(b) };
}

admin.get('/bookings', (req, res) => {
  const where = [];
  const params = [];
  const today = todayLocal();
  const view = req.query.view || 'upcoming';
  if (view === 'today') { where.push("(check_in = ? OR (check_in <= ? AND (status = 'checked_in' OR (status = 'registered' AND check_out >= ?))))"); params.push(today, today, today); }
  else if (view === 'upcoming') { where.push('check_out >= ?'); params.push(addDays(today, -1)); }
  if (req.query.status) { where.push('status = ?'); params.push(String(req.query.status)); }
  if (req.query.q) {
    where.push('(code LIKE ? OR guest_name LIKE ? OR phone LIKE ?)');
    const q = `%${str(req.query.q, 60)}%`;
    params.push(q, q, q);
  }
  const sql = `SELECT * FROM bookings ${where.length ? 'WHERE ' + where.join(' AND ') : ''} ORDER BY check_in ${view === 'upcoming' ? 'ASC' : 'DESC'}, id DESC LIMIT 500`;
  const out = { today, now: nowLocal(), bookings: db.prepare(sql).all(...params).map(adminBookingRow) };
  if (view === 'today') {
    out.key_mode = getSettings().key_mode;
    out.cards = cardsToPrepare(today, addDays(today, 1)).map(adminBookingRow);
    out.unmatched_payments = db.prepare("SELECT * FROM payments WHERE status = 'unmatched' AND created_at >= datetime('now', '-14 days') ORDER BY id DESC").all();
  }
  res.json(out);
});

// Booking sắp đến (từ..đến) chưa ghi thẻ — chỉ dùng ở chế độ thẻ từ
function cardsToPrepare(from, to) {
  if (getSettings().key_mode !== 'card_box') return [];
  return db.prepare(`SELECT * FROM bookings WHERE check_in BETWEEN ? AND ? AND status IN ('confirmed','registered')
                     AND COALESCE(card_ready, 0) = 0 ORDER BY check_in, id`).all(from, to);
}

function readBookingBody(body, existing) {
  const b = {
    code: str(body.code, 40).toUpperCase().replace(/\s+/g, ''),
    guest_name: str(body.guest_name, 120),
    phone: str(body.phone, 30),
    email: str(body.email, 120),
    check_in: str(body.check_in, 10),
    check_out: str(body.check_out, 10),
    adults: Math.max(1, Math.min(10, int(body.adults) || 1)),
    children: Math.min(10, int(body.children)),
    room_id: body.room_id ? int(body.room_id) : null,
    door_code: str(body.door_code, 40),
    total_amount: int(body.total_amount),
    paid_amount: int(body.paid_amount),
    source: str(body.source, 60),
    notes: str(body.notes, 1000),
  };
  if (!b.guest_name) return { error: 'Thiếu tên khách' };
  if (!isDate(b.check_in) || !isDate(b.check_out) || b.check_out <= b.check_in) return { error: 'Ngày nhận/trả phòng không hợp lệ' };
  if (!b.phone && !existing) return { error: 'Cần số điện thoại để khách xác minh khi check-in' };
  if (b.room_id && !getRoom(b.room_id)) return { error: 'Phòng không tồn tại' };
  if (!b.code) b.code = existing ? existing.code : genCode();
  if (!/^[A-Z0-9-]{4,40}$/.test(b.code)) return { error: 'Mã đặt phòng chỉ gồm chữ, số, dấu gạch (4-40 ký tự)' };
  const dup = db.prepare('SELECT id FROM bookings WHERE code = ? AND id != ?').get(b.code, existing ? existing.id : 0);
  if (dup) return { error: 'Mã đặt phòng đã tồn tại' };
  if (b.room_id) {
    const clash = db.prepare(`SELECT code FROM bookings WHERE room_id = ? AND id != ? AND status NOT IN ('cancelled','checked_out')
                              AND check_in < ? AND check_out > ?`).get(b.room_id, existing ? existing.id : 0, b.check_out, b.check_in);
    if (clash) return { error: `Phòng này đã được gán cho booking ${clash.code} trong khoảng ngày trùng` };
  }
  return { data: b };
}

admin.post('/bookings', (req, res) => {
  const { error, data } = readBookingBody(req.body || {});
  if (error) return res.status(400).json({ error });
  const cols = Object.keys(data);
  const r = db.prepare(`INSERT INTO bookings(${cols.join(',')}) VALUES (${cols.map(() => '?').join(',')})`).run(...cols.map((c) => data[c]));
  logEvent(Number(r.lastInsertRowid), 'created', `Tạo booking ${data.code} cho ${data.guest_name}`, false);
  res.json(adminBookingRow(getBooking(r.lastInsertRowid)));
});

admin.put('/bookings/:id', (req, res) => {
  const existing = getBooking(int(req.params.id));
  if (!existing) return res.status(404).json({ error: 'Không tìm thấy booking' });
  const { error, data } = readBookingBody(req.body || {}, existing);
  if (error) return res.status(400).json({ error });
  if (!data.phone) data.phone = existing.phone;
  // Đổi phòng / đổi ngày thì thẻ đã ghi không còn đúng → phải ghi lại
  if (existing.card_ready && existing.status !== 'checked_in'
      && (data.room_id !== existing.room_id || data.check_in !== existing.check_in || data.check_out !== existing.check_out)) {
    data.card_ready = 0;
  }
  const cols = Object.keys(data);
  db.prepare(`UPDATE bookings SET ${cols.map((c) => `${c} = ?`).join(', ')} WHERE id = ?`).run(...cols.map((c) => data[c]), existing.id);
  res.json(adminBookingRow(tryRelease(getBooking(existing.id))));
});

admin.get('/bookings/:id', (req, res) => {
  const b = getBooking(int(req.params.id));
  if (!b) return res.status(404).json({ error: 'Không tìm thấy booking' });
  res.json({
    booking: adminBookingRow(b),
    checkin_link: b.guest_token ? `/checkin/?t=${b.guest_token}` : null,
    guests: db.prepare('SELECT * FROM guests WHERE booking_id = ? ORDER BY is_primary DESC, id').all(b.id),
    events: db.prepare('SELECT * FROM events WHERE booking_id = ? ORDER BY id DESC LIMIT 50').all(b.id),
    payments: db.prepare('SELECT * FROM payments WHERE booking_id = ? ORDER BY id DESC').all(b.id),
  });
});

admin.post('/bookings/:id/action', (req, res) => {
  const b = getBooking(int(req.params.id));
  if (!b) return res.status(404).json({ error: 'Không tìm thấy booking' });
  const action = String(req.body.action || '');
  switch (action) {
    case 'mark_paid':
      db.prepare('UPDATE bookings SET paid_amount = total_amount WHERE id = ?').run(b.id);
      logEvent(b.id, action, `Đã xác nhận thu đủ tiền booking ${b.code}`, false);
      break;
    case 'card_ready':
      if (!b.room_id) return res.status(400).json({ error: 'Cần gán phòng trước khi ghi thẻ' });
      db.prepare('UPDATE bookings SET card_ready = 1 WHERE id = ?').run(b.id);
      logEvent(b.id, action, `💳 Đã ghi thẻ & bỏ vào hộp cho ${b.code}`, false);
      break;
    case 'card_unready':
      db.prepare('UPDATE bookings SET card_ready = 0 WHERE id = ?').run(b.id);
      logEvent(b.id, action, `Đánh dấu thẻ phòng ${b.code} chưa sẵn sàng`, false);
      break;
    case 'id_checked':
      if (b.status !== 'registered') return res.status(400).json({ error: 'Chỉ xác nhận giấy tờ sau khi khách đã khai báo và chưa nhận phòng' });
      db.prepare("UPDATE bookings SET id_checked_at = datetime('now') WHERE id = ?").run(b.id);
      logEvent(b.id, action, `🆔 Đã xem giấy tờ gốc của khách ${b.code}`, false);
      break;
    case 'release_early':
      db.prepare('UPDATE bookings SET early_release = 1 WHERE id = ?').run(b.id);
      logEvent(b.id, action, `Cho phép nhận phòng sớm booking ${b.code}`, false);
      break;
    case 'force_checkin':
      if (!b.room_id) return res.status(400).json({ error: 'Cần gán phòng trước' });
      db.prepare("UPDATE bookings SET status = 'checked_in', checked_in_at = COALESCE(checked_in_at, datetime('now')) WHERE id = ?").run(b.id);
      logEvent(b.id, action, `Quản trị mở mã phòng thủ công cho ${b.code}`, false);
      break;
    case 'check_out':
      db.prepare("UPDATE bookings SET status = 'checked_out', checked_out_at = datetime('now'), guest_token = NULL WHERE id = ?").run(b.id);
      logEvent(b.id, action, `Đã trả phòng booking ${b.code}`, false);
      break;
    case 'cancel':
      db.prepare("UPDATE bookings SET status = 'cancelled', guest_token = NULL WHERE id = ?").run(b.id);
      logEvent(b.id, action, `Đã huỷ booking ${b.code}`, false);
      break;
    case 'reset': {
      // Cho khách khai báo lại từ đầu (xoá thông tin khách đã nhập)
      const files = db.prepare('SELECT id_photo FROM guests WHERE booking_id = ?').all(b.id).map((g) => g.id_photo);
      if (b.signature) files.push(b.signature);
      transaction(() => {
        db.prepare('DELETE FROM guests WHERE booking_id = ?').run(b.id);
        db.prepare("UPDATE bookings SET status = 'confirmed', registered_at = NULL, checked_in_at = NULL, checked_out_at = NULL, signature = NULL, payment_claimed_at = NULL, id_checked_at = NULL, guest_token = NULL WHERE id = ?").run(b.id);
        db.prepare("DELETE FROM events WHERE booking_id = ? AND type IN ('id_check_needed','card_missing')").run(b.id); // để báo lại lần sau
      });
      for (const f of files) if (f) fs.rm(path.join(UPLOAD_DIR, path.basename(f)), { force: true }, () => {});
      logEvent(b.id, action, `Đặt lại khai báo booking ${b.code}`, false);
      break;
    }
    default:
      return res.status(400).json({ error: 'Hành động không hợp lệ' });
  }
  res.json(adminBookingRow(tryRelease(getBooking(b.id))));
});

admin.get('/rooms', (req, res) => res.json(db.prepare('SELECT * FROM rooms ORDER BY number').all()));
function readRoom(body) {
  const r = {
    number: str(body.number, 20), floor: str(body.floor, 20), type: str(body.type, 60),
    door_code: str(body.door_code, 40), key_box: str(body.key_box, 40), directions: str(body.directions, 1000), active: body.active === false || body.active === 0 ? 0 : 1,
  };
  return r.number ? r : null;
}
admin.post('/rooms', (req, res) => {
  const r = readRoom(req.body || {});
  if (!r) return res.status(400).json({ error: 'Thiếu số phòng' });
  if (db.prepare('SELECT 1 FROM rooms WHERE number = ?').get(r.number)) return res.status(400).json({ error: 'Số phòng đã tồn tại' });
  const x = db.prepare('INSERT INTO rooms(number, floor, type, door_code, key_box, directions, active) VALUES (?,?,?,?,?,?,?)')
    .run(r.number, r.floor, r.type, r.door_code, r.key_box, r.directions, r.active);
  res.json(getRoom(x.lastInsertRowid));
});
admin.put('/rooms/:id', (req, res) => {
  const id = int(req.params.id);
  const r = readRoom(req.body || {});
  if (!r) return res.status(400).json({ error: 'Thiếu số phòng' });
  if (db.prepare('SELECT 1 FROM rooms WHERE number = ? AND id != ?').get(r.number, id)) return res.status(400).json({ error: 'Số phòng đã tồn tại' });
  db.prepare('UPDATE rooms SET number=?, floor=?, type=?, door_code=?, key_box=?, directions=?, active=? WHERE id=?')
    .run(r.number, r.floor, r.type, r.door_code, r.key_box, r.directions, r.active, id);
  res.json(getRoom(id));
});
admin.delete('/rooms/:id', (req, res) => {
  const id = int(req.params.id);
  const used = db.prepare("SELECT code FROM bookings WHERE room_id = ? AND status NOT IN ('cancelled','checked_out')").get(id);
  if (used) return res.status(400).json({ error: `Phòng đang được dùng cho booking ${used.code}` });
  db.prepare('DELETE FROM rooms WHERE id = ?').run(id);
  res.json({ ok: true });
});

const EDITABLE_SETTINGS = Object.keys(DEFAULT_SETTINGS);
admin.get('/settings', (req, res) => {
  const s = getSettings();
  const out = {};
  for (const k of EDITABLE_SETTINGS) out[k] = s[k] ?? '';
  res.json(out);
});
admin.put('/settings', (req, res) => {
  const body = req.body || {};
  const upd = {};
  for (const k of EDITABLE_SETTINGS) if (k in body) upd[k] = str(body[k], 5000);
  if (upd.checkin_time && !/^\d{2}:\d{2}$/.test(upd.checkin_time)) return res.status(400).json({ error: 'Giờ nhận phòng dạng HH:mm' });
  if (upd.checkout_time && !/^\d{2}:\d{2}$/.test(upd.checkout_time)) return res.status(400).json({ error: 'Giờ trả phòng dạng HH:mm' });
  if (upd.base_url) upd.base_url = upd.base_url.replace(/\/+$/, '');
  if (upd.card_reminder_time && !/^\d{2}:\d{2}$/.test(upd.card_reminder_time)) return res.status(400).json({ error: 'Giờ nhắc ghi thẻ dạng HH:mm' });
  if ('key_mode' in upd && !['pin', 'card_box'].includes(upd.key_mode)) return res.status(400).json({ error: 'Cách giao chìa khoá không hợp lệ' });
  if ('cloudbeds_sync_minutes' in upd) upd.cloudbeds_sync_minutes = String(Math.min(1440, int(upd.cloudbeds_sync_minutes)));
  setSettings(upd);
  res.json({ ok: true });
});
admin.post('/test-telegram', async (req, res) => {
  const s = getSettings();
  if (!s.telegram_bot_token || !s.telegram_chat_id) return res.status(400).json({ error: 'Chưa nhập Bot token / Chat ID' });
  await notify('✅ Kết nối thông báo tự check-in thành công!');
  res.json({ ok: true });
});

admin.get('/uploads/:name', (req, res) => {
  const name = path.basename(String(req.params.name));
  const file = path.join(UPLOAD_DIR, name);
  if (!fs.existsSync(file)) return res.status(404).end();
  res.setHeader('Cache-Control', 'private, no-store');
  res.sendFile(file);
});

function lanUrls() {
  const out = [];
  for (const list of Object.values(os.networkInterfaces())) {
    for (const i of list || []) if (i.family === 'IPv4' && !i.internal) out.push(`http://${i.address}:${PORT}`);
  }
  return out;
}

admin.get('/qr', async (req, res) => {
  const s = getSettings();
  const base = s.base_url || `${req.protocol}://${req.get('host')}`;
  const url = `${base}/checkin/`;
  const png = await QRCode.toDataURL(url, { width: 720, margin: 1, errorCorrectionLevel: 'M' });
  res.json({ url, png, lan: lanUrls(), base_url_set: !!s.base_url });
});

admin.get('/export.csv', (req, res) => {
  const from = isDate(req.query.from) ? req.query.from : addDays(todayLocal(), -30);
  const to = isDate(req.query.to) ? req.query.to : todayLocal();
  const rows = db.prepare(`
    SELECT b.code, b.check_in, b.check_out, r.number AS room, g.full_name, g.dob, g.gender, g.nationality,
           g.id_type, g.id_number, g.address, b.phone, b.status
    FROM guests g JOIN bookings b ON b.id = g.booking_id LEFT JOIN rooms r ON r.id = b.room_id
    WHERE b.check_in BETWEEN ? AND ? ORDER BY b.check_in, b.code, g.is_primary DESC`).all(from, to);
  const head = ['Mã booking', 'Ngày đến', 'Ngày đi', 'Phòng', 'Họ tên', 'Ngày sinh', 'Giới tính', 'Quốc tịch', 'Loại giấy tờ', 'Số giấy tờ', 'Địa chỉ', 'SĐT', 'Trạng thái'];
  const esc = (v) => {
    let s = String(v ?? '');
    if (/^[=+\-@]/.test(s)) s = "'" + s; // chống chèn công thức Excel
    return `"${s.replace(/"/g, '""')}"`;
  };
  const csv = [head, ...rows.map((r) => Object.values(r))].map((r) => r.map(esc).join(',')).join('\r\n');
  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', `attachment; filename="khach-luu-tru-${from}_${to}.csv"`);
  res.send('\uFEFF' + csv);
});

/* ------------------------- Kết nối ngoài (SePay, Cloudbeds, nhập booking) ------------------------- */

require('./integrations')({
  app, admin,
  h: { db, getSettings, setSettings, transaction, logEvent, notify, tryRelease, getBooking, getRoom,
    todayLocal, nowLocal, addDays, isDate, normalize, str, int, money },
});

app.use('/api/admin', admin);

/* ------------------------- Nhắc ghi thẻ phòng mỗi ngày ------------------------- */

function cardReminder() {
  const s = getSettings();
  if (s.key_mode !== 'card_box') return;
  const now = nowLocal();
  const today = now.slice(0, 10);
  if (now.slice(11, 16) < (s.card_reminder_time || '11:00') || s.card_reminder_last === today) return;
  setSettings({ card_reminder_last: today });
  const list = cardsToPrepare(today, today);
  if (!list.length) return;
  const lines = list.map((b) => {
    const room = getRoom(b.room_id);
    return room
      ? `• Phòng ${room.number} → ô hộp ${room.key_box || '?'} (mã ô ${b.door_code || room.door_code || '?'}) — ${b.guest_name} (${b.code})`
      : `• ${b.guest_name} (${b.code}) — CHƯA GÁN PHÒNG`;
  });
  notify(`💳 Hôm nay cần ghi ${list.length} thẻ phòng và bỏ vào hộp khoá:\n${lines.join('\n')}\n\nGhi xong bấm "Đã ghi thẻ" trong trang quản trị.`);
}
setInterval(cardReminder, 60000).unref();

/* ------------------------- Trang tĩnh ------------------------- */

app.use(express.static(path.join(__dirname, 'public'), { extensions: ['html'] }));
app.get('/', (req, res) => res.redirect('/checkin/'));
app.use('/api', (req, res) => res.status(404).json({ error: 'not_found' }));
app.use((err, req, res, next) => {
  // Lỗi do body gửi lên (quá lớn, JSON hỏng): không ghi log vì có thể chứa ảnh giấy tờ
  if (err.status >= 400 && err.status < 500) return res.status(err.status).json({ error: err.status === 413 ? 'too_large' : 'bad_request' });
  console.error(err);
  res.status(500).json({ error: 'server_error' });
});

app.listen(PORT, () => {
  console.log(`\n🏨 Tự check-in Kỳ Đồng đang chạy:`);
  console.log(`   • Trang khách:     http://localhost:${PORT}/checkin/`);
  console.log(`   • Trang quản trị:  http://localhost:${PORT}/admin/`);
  for (const u of lanUrls()) console.log(`   • Trong mạng LAN:  ${u}/checkin/`);
  console.log('');
});
