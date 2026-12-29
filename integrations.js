'use strict';
/*
 * Kết nối bên ngoài:
 *  1. SePay  — webhook báo tiền vào tài khoản → tự cộng tiền vào booking theo mã đặt phòng.
 *  2. Cloudbeds — đồng bộ booking (Booking.com, Agoda… đi qua channel manager) bằng API + webhook.
 *  3. Nhập booking chung — webhook JSON + file CSV (cho ezCloud hoặc hệ thống khác chưa có API công khai).
 */
const crypto = require('crypto');

module.exports = function mountIntegrations({ app, admin, h }) {
  const { db, getSettings, setSettings, transaction, logEvent, notify, tryRelease, getBooking, getRoom,
    todayLocal, nowLocal, addDays, isDate, normalize, str, int, money } = h;

  const safeEqual = (a, b) => {
    const x = Buffer.from(String(a)); const y = Buffer.from(String(b));
    return x.length === y.length && crypto.timingSafeEqual(x, y);
  };

  // Khoá bí mật cho webhook đồng bộ booking (tạo 1 lần)
  if (!getSettings().integration_secret) setSettings({ integration_secret: crypto.randomBytes(18).toString('base64url') });
  const secretOk = (req) => {
    const given = req.get('x-kd-secret') || req.query.key || '';
    return !!given && safeEqual(given, getSettings().integration_secret);
  };

  /* ============================== 1. SePay ============================== */

  const compact = (s) => String(s || '').toUpperCase().replace(/[^A-Z0-9]/g, '');

  // Tìm booking có mã nằm trong nội dung chuyển khoản. Ngân hàng hay bỏ dấu cách/gạch và thêm tiền tố,
  // nên so khớp trên chuỗi đã bỏ ký tự đặc biệt. Mã toàn số (VD mã Booking.com) phải đứng thành cụm riêng
  // để tránh trùng nhầm với số tài khoản / mã giao dịch. Khớp càng rõ hạng càng cao:
  // 3 = đúng nguyên cụm (kể cả gạch), 2 = đúng một cụm chữ/số, 1 = nằm lẫn trong chuỗi. Cùng hạng cao nhất → chủ gán tay.
  function findBookingForTransfer(content, code) {
    const text = compact(content);
    const tokens = new Set(String(content || '').toUpperCase().split(/[^A-Z0-9]+/).filter(Boolean));
    const words = new Set(String(content || '').toUpperCase().split(/\s+/).map(compact));
    const codeC = compact(code);
    const list = db.prepare(`SELECT * FROM bookings WHERE status IN ('confirmed','registered','checked_in')
                             AND check_out >= ?`).all(addDays(todayLocal(), -7));
    const hits = [];
    for (const b of list) {
      for (const raw of [b.code, b.ext_id]) {
        const c = compact(raw);
        if (c.length < 6) continue;
        const numeric = /^\d+$/.test(c);
        const rank = codeC === c || words.has(c) ? 3 : tokens.has(c) ? 2 : !numeric && text.includes(c) ? 1 : 0;
        if (rank) { hits.push({ b, rank }); break; }
      }
    }
    const top = Math.max(...hits.map((x) => x.rank));
    const best = hits.filter((x) => x.rank === top);
    return best.length === 1 ? best[0].b : null;
  }

  function applyPayment(paymentId, b, amount, via) {
    transaction(() => {
      db.prepare('UPDATE bookings SET paid_amount = paid_amount + ?, payment_claimed_at = NULL WHERE id = ?').run(amount, b.id);
      db.prepare("UPDATE payments SET booking_id = ?, status = 'matched' WHERE id = ?").run(b.id, paymentId);
    });
    const nb = getBooking(b.id);
    const balance = Math.max(0, nb.total_amount - nb.paid_amount);
    logEvent(b.id, 'payment_received',
      `💰 ${via}: nhận ${money(amount)} cho ${nb.code} (${nb.guest_name}). Đã trả ${money(nb.paid_amount)}/${money(nb.total_amount)}` +
      (balance > 0 ? ` — còn thiếu ${money(balance)}.` : ' — ĐỦ.'));
    return tryRelease(nb);
  }

  app.post('/api/integrations/sepay', (req, res) => {
    const s = getSettings();
    const m = /^Apikey\s+(.+)$/i.exec(String(req.get('authorization') || '').trim());
    if (!s.sepay_api_key || !m || !safeEqual(m[1].trim(), s.sepay_api_key)) return res.status(401).json({ success: false, error: 'unauthorized' });
    const t = req.body || {};
    const ok = () => res.status(200).json({ success: true });
    const extId = String(t.id ?? '').trim();
    if (!extId) return res.status(400).json({ success: false, error: 'missing_id' });
    if (extId === '0') { notify('🔔 Đã nhận webhook thử từ SePay — kết nối hoạt động.'); return ok(); }
    if (t.transferType !== 'in') return ok();
    const amount = int(t.transferAmount);
    if (!amount) return ok();
    const account = str(t.accountNumber || t.subAccount, 40);
    if (s.sepay_account && compact(s.sepay_account) !== compact(t.accountNumber) && compact(s.sepay_account) !== compact(t.subAccount)) return ok();

    let paymentId;
    try {
      paymentId = Number(db.prepare('INSERT INTO payments(provider, ext_id, amount, content, account, txn_date) VALUES (?,?,?,?,?,?)')
        .run('sepay', extId, amount, str(t.content, 500), account, str(t.transactionDate, 30)).lastInsertRowid);
    } catch (e) {
      if (/UNIQUE/i.test(e.message)) return ok(); // SePay gửi lại giao dịch đã xử lý
      throw e;
    }
    const b = findBookingForTransfer(t.content, t.code);
    if (b) applyPayment(paymentId, b, amount, 'SePay');
    else notify(`💰 SePay: nhận ${money(amount)}, nội dung "${str(t.content, 200)}" — KHÔNG khớp booking nào. Vào trang quản trị → Hôm nay để gán.`);
    ok();
  });

  admin.post('/payments/:id/assign', (req, res) => {
    const p = db.prepare('SELECT * FROM payments WHERE id = ?').get(int(req.params.id));
    if (!p) return res.status(404).json({ error: 'Không tìm thấy giao dịch' });
    if (p.status === 'matched') return res.status(400).json({ error: 'Giao dịch đã được gán' });
    const code = str(req.body.code, 40).toUpperCase();
    const b = db.prepare('SELECT * FROM bookings WHERE upper(code) = ? OR upper(ext_id) = ?').get(code, code);
    if (!b) return res.status(404).json({ error: 'Không tìm thấy booking ' + code });
    applyPayment(p.id, b, p.amount, 'Gán tay');
    res.json({ ok: true });
  });
  admin.post('/payments/:id/ignore', (req, res) => {
    db.prepare("UPDATE payments SET status = 'ignored' WHERE id = ? AND status = 'unmatched'").run(int(req.params.id));
    res.json({ ok: true });
  });

  /* ================= Ghi booking từ nguồn ngoài (dùng chung) ================= */

  const MONTHS = { jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, oct: 10, nov: 11, dec: 12 };
  const ymd = (y, m, d) => { const s = `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`; return isDate(s) ? s : ''; };
  function parseDate(v) {
    const s = String(v ?? '').trim();
    // ISO có giờ + múi giờ (Make, Zapier hay gửi dạng 2026-11-12T17:00:00.000Z) → đổi về ngày giờ Việt Nam
    if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}.*(Z|[+-]\d{2}:?\d{2})$/.test(s)) {
      const t = new Date(s);
      if (!Number.isNaN(t.getTime())) return new Date(t.getTime() + 7 * 3600e3).toISOString().slice(0, 10);
    }
    if (isDate(s.slice(0, 10)) && /^\d{4}-\d{2}-\d{2}/.test(s)) return s.slice(0, 10);
    let m = /^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})/.exec(s);
    if (m) return ymd(m[3], m[2], m[1]);
    const n = normalize(s);
    // 12 tháng 11 năm 2026 / 12 thang 11, 2026
    m = /(\d{1,2})\s*thang\s*(\d{1,2})\D+(\d{4})/.exec(n);
    if (m) return ymd(m[3], m[2], m[1]);
    // 12 Nov 2026 / Thu, 12 November 2026
    m = /(\d{1,2})\s+([a-z]{3})[a-z]*\.?,?\s+(\d{4})/.exec(n);
    if (m && MONTHS[m[2]]) return ymd(m[3], MONTHS[m[2]], m[1]);
    // Nov 12, 2026
    m = /([a-z]{3})[a-z]*\.?\s+(\d{1,2}),?\s+(\d{4})/.exec(n);
    if (m && MONTHS[m[1]]) return ymd(m[3], MONTHS[m[1]], m[2]);
    return '';
  }
  function parseMoney(v) {
    if (typeof v === 'number') return Math.max(0, Math.round(v));
    const s = String(v ?? '').replace(/[^\d.,]/g, '');
    // Phần thập phân: "45.50", "1,200,000.00", "1.200.000,50" — nhưng "1.200" / "1,200" là nghìn
    const m = /^(.*\d)([.,])(\d{1,2})$/.exec(s);
    if (m && (!/[.,]/.test(m[1]) || !m[1].includes(m[2]))) return int(m[1].replace(/[^\d]/g, '')) + (Number(m[3].padEnd(2, '0')) >= 50 ? 1 : 0);
    return int(s.replace(/[^\d]/g, ''));
  }
  const cleanCode = (v) => String(v ?? '').toUpperCase().replace(/\s+/g, '').replace(/[^A-Z0-9-]/g, '');

  function matchRoom(name) {
    const n = String(name || '').trim();
    if (!n) return null;
    const rooms = db.prepare('SELECT * FROM rooms WHERE active = 1').all();
    return rooms.find((r) => r.number.toLowerCase() === n.toLowerCase())
      || rooms.find((r) => r.number.replace(/\D/g, '') && r.number.replace(/\D/g, '') === n.replace(/\D/g, ''))
      || null;
  }
  const roomFree = (roomId, selfId, ci, co) => !db.prepare(`SELECT 1 FROM bookings WHERE room_id = ? AND id != ?
      AND status NOT IN ('cancelled','checked_out') AND check_in < ? AND check_out > ?`).get(roomId, selfId || 0, co, ci);
  // OTA thường chỉ cho biết LOẠI phòng (VD "Deluxe Double") → chọn phòng trống đầu tiên có Loại khớp ở tab Phòng
  function roomByType(type, selfId, ci, co) {
    const t = normalize(type).replace(/[^a-z0-9]+/g, ' ').trim();
    if (!t || !ci || !co) return null;
    const rooms = db.prepare("SELECT * FROM rooms WHERE active = 1 AND COALESCE(type, '') != '' ORDER BY number").all()
      .filter((r) => { const rt = normalize(r.type).replace(/[^a-z0-9]+/g, ' ').trim(); return rt && (rt === t || t.includes(rt) || rt.includes(t)); });
    return rooms.find((r) => roomFree(r.id, selfId, ci, co)) || null;
  }

  /**
   * rec: { ext_source, ext_id, ext_modified, code, guest_name, phone, email, check_in, check_out, adults, children,
   *        rooms: [tên phòng], total, paid, source, cancelled, notes }
   * Trả về { action: created|updated|cancelled|unchanged|skipped|error, code, message }
   */
  function upsertExternal(rec) {
    const src = rec.ext_source || 'import';
    let code = cleanCode(rec.code);
    let b = rec.ext_id ? db.prepare('SELECT * FROM bookings WHERE ext_source = ? AND ext_id = ?').get(src, String(rec.ext_id)) : null;
    if (!b && code) {
      const byCode = db.prepare('SELECT * FROM bookings WHERE upper(code) = ?').get(code);
      if (byCode && (!byCode.ext_source || byCode.ext_source === src)) b = byCode; // nhận booking tạo tay trước đó
    }

    const ci = parseDate(rec.check_in); const co = parseDate(rec.check_out);
    const roomNames = (rec.rooms || []).map((x) => String(x || '').trim()).filter(Boolean);
    const extraNotes = [];
    if (roomNames.length > 1) extraNotes.push(`⚠️ Đặt ${roomNames.length} phòng: ${roomNames.join(', ')} — hệ thống chỉ gán phòng đầu tiên, các phòng còn lại cần tạo booking riêng.`);
    if (rec.notes) extraNotes.push(str(rec.notes, 500));
    const label = rec.source ? `${rec.source}` : src;

    if (!b) {
      if (rec.cancelled) return { action: 'skipped', code, message: 'Booking đã huỷ ở nguồn' };
      if (!str(rec.guest_name)) return { action: 'error', code, message: 'Thiếu tên khách' };
      if (!ci || !co || co <= ci) return { action: 'error', code, message: 'Ngày nhận/trả phòng không hợp lệ' };
      if (co < todayLocal()) return { action: 'skipped', code, message: 'Booking đã qua' };
      if (!/^[A-Z0-9-]{4,40}$/.test(code) || db.prepare('SELECT 1 FROM bookings WHERE upper(code) = ?').get(code)) {
        code = src === 'cloudbeds' && rec.ext_id ? cleanCode('CB' + rec.ext_id) : '';
        if (!code || db.prepare('SELECT 1 FROM bookings WHERE upper(code) = ?').get(code)) return { action: 'error', code: rec.code, message: 'Mã booking không hợp lệ hoặc bị trùng' };
      }
      let roomId = null;
      const room = matchRoom(roomNames[0]);
      if (room && roomFree(room.id, 0, ci, co)) roomId = room.id;
      else if (roomNames[0] && (room || !rec.room_type)) extraNotes.push(room ? `⚠️ Phòng ${room.number} đang trùng lịch với booking khác — chưa gán.` : `⚠️ Không tìm thấy phòng "${roomNames[0]}" trong danh sách phòng — chưa gán.`);
      if (!roomId && rec.room_type) {
        const byType = roomByType(rec.room_type, 0, ci, co);
        if (byType) { roomId = byType.id; extraNotes.push(`Tự gán phòng ${byType.number} theo loại phòng "${str(rec.room_type, 80)}" — kiểm tra lại nếu cần.`); }
        else extraNotes.push(`⚠️ Loại phòng "${str(rec.room_type, 80)}": không còn phòng trống cùng loại (hoặc chưa nhập Loại ở tab Phòng) — chưa gán.`);
      }
      const total = parseMoney(rec.total);
      const r = db.prepare(`INSERT INTO bookings(code, guest_name, phone, email, check_in, check_out, adults, children, room_id,
          total_amount, paid_amount, source, notes, ext_source, ext_id, ext_modified) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`)
        .run(code, str(rec.guest_name, 120), str(rec.phone, 30), str(rec.email, 120), ci, co,
          Math.max(1, Math.min(10, int(rec.adults) || 1)), Math.min(10, int(rec.children)), roomId,
          total, parseMoney(rec.paid), str(label, 60), extraNotes.join('\n'),
          src, rec.ext_id ? String(rec.ext_id) : code, rec.ext_modified || null);
      const id = Number(r.lastInsertRowid);
      logEvent(id, 'synced', `🛎 Booking mới từ ${label}: ${code} — ${str(rec.guest_name, 120)}, ${ci} → ${co}, phòng ${roomId ? getRoom(roomId).number : 'CHƯA GÁN'}.` +
        (extraNotes.length ? '\n' + extraNotes.join('\n') : ''));
      return { action: 'created', code, message: '' };
    }

    // Booking đã có
    const setExt = () => db.prepare('UPDATE bookings SET ext_source = ?, ext_id = COALESCE(ext_id, ?), ext_modified = ? WHERE id = ?')
      .run(src, rec.ext_id ? String(rec.ext_id) : b.code, rec.ext_modified || null, b.id);
    if (b.status === 'cancelled' || b.status === 'checked_out') { setExt(); return { action: 'unchanged', code: b.code, message: 'Booking đã đóng' }; }
    if (rec.cancelled) {
      setExt();
      if (b.status === 'checked_in') {
        logEvent(b.id, 'synced', `⚠️ ${label} báo huỷ booking ${b.code} nhưng khách ĐÃ NHẬN PHÒNG — vui lòng kiểm tra.`);
        return { action: 'unchanged', code: b.code, message: 'Khách đã nhận phòng' };
      }
      db.prepare("UPDATE bookings SET status = 'cancelled', guest_token = NULL WHERE id = ?").run(b.id);
      logEvent(b.id, 'synced', `❌ ${label} đã huỷ booking ${b.code} (${b.guest_name}).`);
      return { action: 'cancelled', code: b.code, message: '' };
    }

    const upd = {}; const changes = [];
    const set = (col, val, labelTxt) => { if (val !== undefined && val !== null && val !== '' && val !== b[col]) { upd[col] = val; if (labelTxt) changes.push(labelTxt); } };
    set('guest_name', str(rec.guest_name, 120));
    set('phone', str(rec.phone, 30));
    set('email', str(rec.email, 120));
    if (rec.adults !== undefined && int(rec.adults)) set('adults', Math.min(10, int(rec.adults)));
    if (rec.children !== undefined && rec.children !== '') set('children', Math.min(10, int(rec.children)));
    if (rec.total !== undefined && rec.total !== '') set('total_amount', parseMoney(rec.total), 'tổng tiền');
    if (rec.paid !== undefined && rec.paid !== '') { const p = parseMoney(rec.paid); if (p > b.paid_amount) set('paid_amount', p, 'đã thanh toán'); }
    if (b.status !== 'checked_in') {
      if (ci && co && co > ci && (ci !== b.check_in || co !== b.check_out)) { upd.check_in = ci; upd.check_out = co; changes.push(`ngày ${ci} → ${co}`); }
      const room = matchRoom(roomNames[0]);
      if (room && room.id !== b.room_id) {
        if (roomFree(room.id, b.id, upd.check_in || b.check_in, upd.check_out || b.check_out)) { upd.room_id = room.id; changes.push(`phòng ${room.number}`); }
        else changes.push(`⚠️ muốn đổi sang phòng ${room.number} nhưng trùng lịch`);
      }
      if (!room && !b.room_id && rec.room_type) {
        const byType = roomByType(rec.room_type, b.id, upd.check_in || b.check_in, upd.check_out || b.check_out);
        if (byType) { upd.room_id = byType.id; changes.push(`tự gán phòng ${byType.number} theo loại "${str(rec.room_type, 80)}"`); }
      }
      if ((upd.room_id || upd.check_in) && b.card_ready) { upd.card_ready = 0; changes.push('cần GHI LẠI THẺ'); }
    } else if (co && co > b.check_out) {
      // Khách đang ở gia hạn trên OTA/PMS: chỉ lùi ngày trả phòng, nếu không link của khách hết hiệu lực giữa kỳ ở
      if (!b.room_id || roomFree(b.room_id, b.id, b.check_in, co)) { upd.check_out = co; changes.push(`gia hạn tới ${co}`); }
      else changes.push(`⚠️ muốn gia hạn tới ${co} nhưng phòng trùng lịch`);
    }
    if (extraNotes.length && !String(b.notes || '').includes(extraNotes[0])) upd.notes = [b.notes, ...extraNotes].filter(Boolean).join('\n').slice(0, 1000);
    setExt();
    const cols = Object.keys(upd);
    if (!cols.length) return { action: 'unchanged', code: b.code, message: '' };
    db.prepare(`UPDATE bookings SET ${cols.map((c) => `${c} = ?`).join(', ')} WHERE id = ?`).run(...cols.map((c) => upd[c]), b.id);
    const important = upd.check_in || upd.check_out || upd.room_id || upd.card_ready === 0;
    logEvent(b.id, 'synced', `🔄 ${label} cập nhật booking ${b.code}${changes.length ? ': ' + changes.join(', ') : ''}.`, !!important);
    tryRelease(getBooking(b.id));
    return { action: 'updated', code: b.code, message: changes.join(', ') };
  }

  /* ===================== 3. Webhook + CSV nhập booking ===================== */

  const FIELD_ALIASES = {
    code: ['code', 'ma', 'ma dat phong', 'ma booking', 'booking code', 'booking id', 'reservation id', 'so dat phong'],
    guest_name: ['guest_name', 'ten', 'ten khach', 'ho ten', 'khach', 'guest', 'guest name', 'name'],
    phone: ['phone', 'sdt', 'so dien thoai', 'dien thoai', 'mobile', 'tel'],
    email: ['email', 'e-mail'],
    check_in: ['check_in', 'checkin', 'check-in', 'ngay den', 'ngay nhan phong', 'nhan phong', 'arrival'],
    check_out: ['check_out', 'checkout', 'check-out', 'ngay di', 'ngay tra phong', 'tra phong', 'departure'],
    adults: ['adults', 'nguoi lon', 'so nguoi lon', 'nl'],
    children: ['children', 'tre em', 'so tre em', 'te'],
    room: ['room', 'phong', 'so phong', 'room number', 'room name', 'room_number'],
    room_type: ['room_type', 'room type', 'loai phong', 'hang phong', 'roomtype'],
    nights: ['nights', 'so dem', 'dem', 'night'],
    total: ['total', 'tong tien', 'tong', 'thanh tien', 'amount'],
    paid: ['paid', 'da tra', 'da thanh toan', 'tien da tra', 'deposit', 'dat coc'],
    source: ['source', 'nguon', 'kenh', 'channel', 'ota'],
    status: ['status', 'trang thai', 'action', 'event'],
    notes: ['notes', 'ghi chu', 'note'],
  };
  const aliasMap = new Map();
  for (const [k, list] of Object.entries(FIELD_ALIASES)) for (const a of list) aliasMap.set(a, k);
  const isCancelled = (v) => /cancel|huy|no.?show/.test(normalize(v));

  function toRecord(obj, src) {
    const r = {};
    for (const [k, v] of Object.entries(obj || {})) {
      const key = aliasMap.get(normalize(k).replace(/_/g, ' ')) || aliasMap.get(normalize(k));
      if (key && r[key] === undefined) r[key] = v;
    }
    let checkOut = r.check_out;
    if (!parseDate(checkOut) && parseDate(r.check_in) && int(r.nights) > 0) checkOut = addDays(parseDate(r.check_in), Math.min(60, int(r.nights)));
    const rooms = r.room === undefined || r.room === null ? [] : Array.isArray(r.room) ? r.room : [r.room];
    return {
      ext_source: src, ext_id: r.code ? cleanCode(r.code) : '', code: r.code, guest_name: r.guest_name, phone: r.phone, email: r.email,
      check_in: r.check_in, check_out: checkOut, adults: r.adults, children: r.children, rooms, room_type: r.room_type,
      total: r.total, paid: r.paid, source: r.source, notes: r.notes, cancelled: r.status ? isCancelled(r.status) : false,
    };
  }

  function parseCsv(text) {
    let s = String(text || '');
    if (s.charCodeAt(0) === 0xFEFF) s = s.slice(1);
    const firstLine = s.split(/\r?\n/, 1)[0];
    const delim = (firstLine.match(/;/g) || []).length > (firstLine.match(/,/g) || []).length ? ';' : (firstLine.includes('\t') && !firstLine.includes(',') ? '\t' : ',');
    const rows = []; let row = []; let cell = ''; let q = false;
    for (let i = 0; i < s.length; i++) {
      const c = s[i];
      if (q) {
        if (c === '"') { if (s[i + 1] === '"') { cell += '"'; i++; } else q = false; } else cell += c;
      } else if (c === '"') q = true;
      else if (c === delim) { row.push(cell); cell = ''; }
      else if (c === '\n' || c === '\r') { if (c === '\r' && s[i + 1] === '\n') i++; row.push(cell); rows.push(row); row = []; cell = ''; }
      else cell += c;
    }
    if (cell || row.length) { row.push(cell); rows.push(row); }
    const nonEmpty = rows.filter((r) => r.some((x) => String(x).trim()));
    if (!nonEmpty.length) return [];
    const head = nonEmpty[0].map((x) => String(x).trim());
    return nonEmpty.slice(1).map((r) => Object.fromEntries(head.map((h2, i) => [h2, String(r[i] ?? '').trim()])));
  }

  function importMany(objs, src) {
    const results = [];
    for (const o of objs.slice(0, 1000)) {
      try { results.push(upsertExternal(toRecord(o, src))); } catch (e) { results.push({ action: 'error', code: o.code || '', message: e.message }); }
    }
    const count = (a) => results.filter((r) => r.action === a).length;
    return { summary: { created: count('created'), updated: count('updated'), cancelled: count('cancelled'), unchanged: count('unchanged'), skipped: count('skipped'), error: count('error') }, results };
  }

  // Webhook chung: hệ thống khác (ezCloud qua đối tác, Zapier/Make, Google Sheet…) POST booking dạng JSON
  // Đọc body: JSON chuẩn, hoặc chữ do AI viết (có thể bọc trong ```json … ``` hay kèm câu dẫn)
  function parseLooseJson(text) {
    let s = String(text || '').trim();
    if (s.charCodeAt(0) === 0xFEFF) s = s.slice(1).trim();
    try { return JSON.parse(s); } catch { /* không phải JSON thuần */ }
    const fence = /```(?:json)?\s*([\s\S]*?)```/i.exec(s);
    if (fence) s = fence[1].trim();
    try { return JSON.parse(s); } catch { /* thử cắt phần JSON */ }
    const a = s.search(/[[{]/); const z = Math.max(s.lastIndexOf('}'), s.lastIndexOf(']'));
    if (a >= 0 && z > a) { try { return JSON.parse(s.slice(a, z + 1)); } catch { /* ignore */ } }
    return undefined;
  }
  const rawBody = require('express').text({ type: () => true, limit: '2mb' });
  app.post('/api/integrations/bookings', rawBody, (req, res) => {
    if (!secretOk(req)) return res.status(401).json({ error: 'unauthorized' });
    let body = parseLooseJson(req.body);
    if (body === undefined) return res.status(400).json({ error: 'Không đọc được JSON trong nội dung gửi lên' });
    if (body && !Array.isArray(body) && typeof body.data === 'string') body = parseLooseJson(body.data) ?? body; // Make gửi {"data": "<chữ AI>"}
    // {"skip": true}: AI xác định email không phải booking → bỏ qua, không báo lỗi
    const list = (Array.isArray(body) ? body : Array.isArray(body?.bookings) ? body.bookings : [body]).filter((x) => x && typeof x === 'object' && !x.skip);
    if (!list.length) return res.json({ summary: { created: 0, updated: 0, cancelled: 0, unchanged: 0, skipped: 0, error: 0 }, results: [] });
    const out = importMany(list, 'import');
    const base = getSettings().base_url || `${req.protocol}://${req.get('host')}`;
    for (const r of out.results) if (r.code && (r.action === 'created' || r.action === 'updated' || r.action === 'unchanged')) r.checkin_link = `${base}/checkin/?code=${encodeURIComponent(r.code)}`;
    // Toàn bộ lỗi → trả 422 để Make/Zapier báo lỗi (và gửi email cảnh báo cho bạn)
    res.status(out.summary.error && out.summary.error === out.results.length ? 422 : 200).json(out);
  });

  admin.post('/import', (req, res) => {
    const rows = parseCsv(String((req.body || {}).csv || ''));
    if (!rows.length) return res.status(400).json({ error: 'File CSV trống hoặc sai định dạng' });
    res.json(importMany(rows, 'import'));
  });
  admin.get('/import-template.csv', (req, res) => {
    const t = todayLocal();
    const csv = ['code,guest_name,phone,email,check_in,check_out,adults,children,room,total,paid,source,status,notes',
      `BK123456,Nguyễn Văn A,0901234567,,${t},${addDays(t, 2)},2,0,101,1200000,0,Booking.com,confirmed,`,
      `AG998877,Tran Thi B,0987654321,b@example.com,${addDays(t, 1).split('-').reverse().join('/')},${addDays(t, 3).split('-').reverse().join('/')},1,0,,900000,900000,Agoda,,Khách đến muộn`].join('\r\n');
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="mau-nhap-booking.csv"');
    res.send(String.fromCharCode(0xFEFF) + csv);
  });

  /* ============================ 2. Cloudbeds ============================ */

  const CB_BASE = (process.env.CLOUDBEDS_API_BASE || 'https://api.cloudbeds.com/api/v1.3').replace(/\/+$/, '');

  async function cbRequest(method, endpoint, params = {}) {
    const s = getSettings();
    if (!s.cloudbeds_api_key) throw new Error('Chưa nhập API key Cloudbeds');
    const all = { ...params };
    if (s.cloudbeds_property_id) all.propertyID = s.cloudbeds_property_id;
    const url = new URL(`${CB_BASE}/${endpoint}`);
    const init = { method, headers: { 'x-api-key': s.cloudbeds_api_key, accept: 'application/json' }, signal: AbortSignal.timeout(25000) };
    if (method === 'GET') for (const [k, v] of Object.entries(all)) url.searchParams.set(k, String(v));
    else { init.headers['content-type'] = 'application/x-www-form-urlencoded'; init.body = new URLSearchParams(all).toString(); }
    const r = await fetch(url, init);
    const j = await r.json().catch(() => ({}));
    if (!r.ok || j.success === false) throw new Error(`Cloudbeds ${endpoint}: ${j.message || 'HTTP ' + r.status}`);
    return j;
  }
  const sleep = (ms) => new Promise((ok) => setTimeout(ok, ms));

  function mapCloudbeds(d) {
    const rooms = [...(d.assigned || [])];
    const people = [...(d.assigned || []), ...(d.unassigned || [])];
    const guests = Object.values(d.guestList || {});
    const main = guests.find((g) => g.isMainGuest) || guests[0] || {};
    const third = cleanCode(d.thirdPartyIdentifier);
    const total = Math.round(Number(d.total) || 0);
    const balance = Math.round(Number(d.balance) || 0);
    return {
      ext_source: 'cloudbeds',
      ext_id: String(d.reservationID),
      ext_modified: String(d.dateModified || d.lastModified || ''),
      code: third.length >= 4 ? third : 'CB' + d.reservationID,
      guest_name: d.guestName || [main.guestFirstName, main.guestLastName].filter(Boolean).join(' '),
      phone: main.guestCellPhone || main.guestPhone || '',
      email: d.guestEmail || main.guestEmail || '',
      check_in: d.startDate, check_out: d.endDate,
      adults: people.reduce((n, x) => n + int(x.adults), 0) || 1,
      children: people.reduce((n, x) => n + int(x.children), 0),
      rooms: rooms.map((x) => x.roomName),
      total, paid: Math.max(0, total - balance),
      source: d.sourceName || 'Cloudbeds',
      cancelled: ['canceled', 'cancelled', 'no_show'].includes(String(d.status)),
    };
  }

  async function syncCloudbedsReservation(reservationID) {
    const j = await cbRequest('GET', 'getReservation', { reservationID });
    return upsertExternal(mapCloudbeds(j.data || {}));
  }

  let cbRunning = false;
  async function syncCloudbeds() {
    if (cbRunning) return { busy: true };
    cbRunning = true;
    const started = nowLocal();
    const sum = { checked: 0, created: 0, updated: 0, cancelled: 0, unchanged: 0, skipped: 0, error: 0, errors: [] };
    try {
      const today = todayLocal();
      for (let page = 1; page <= 20; page++) {
        const j = await cbRequest('GET', 'getReservations', { checkInFrom: addDays(today, -2), checkInTo: addDays(today, 90), pageNumber: page, pageSize: 100 });
        const list = j.data || [];
        for (const it of list) {
          sum.checked++;
          const local = db.prepare("SELECT ext_modified FROM bookings WHERE ext_source = 'cloudbeds' AND ext_id = ?").get(String(it.reservationID));
          const mod = String(it.dateModified || '');
          if (local && mod && local.ext_modified === mod) { sum.unchanged++; continue; }
          try {
            const r = await syncCloudbedsReservation(it.reservationID);
            sum[r.action] = (sum[r.action] || 0) + 1;
            if (r.action === 'error') sum.errors.push(`${r.code}: ${r.message}`);
          } catch (e) { sum.error++; sum.errors.push(`${it.reservationID}: ${e.message}`); }
          await sleep(250); // tránh vượt giới hạn tần suất của Cloudbeds
        }
        if (list.length < 100) break;
      }
      setSettings({ cloudbeds_last_sync: started, cloudbeds_last_result: JSON.stringify({ ok: true, ...sum, errors: sum.errors.slice(0, 10) }) });
      return sum;
    } catch (e) {
      setSettings({ cloudbeds_last_sync: started, cloudbeds_last_result: JSON.stringify({ ok: false, message: e.message }) });
      throw e;
    } finally { cbRunning = false; }
  }

  // Webhook Cloudbeds: có thay đổi booking → lấy chi tiết về ngay
  app.post('/api/integrations/cloudbeds', (req, res) => {
    if (!secretOk(req)) return res.status(401).json({ error: 'unauthorized' });
    res.json({ ok: true });
    const id = (req.body || {}).reservationID || (req.body || {}).reservationId;
    if (id && getSettings().cloudbeds_api_key) {
      syncCloudbedsReservation(String(id)).catch((e) => console.error('[cloudbeds webhook]', e.message));
    }
  });

  admin.post('/cloudbeds/sync', async (req, res) => {
    try { res.json(await syncCloudbeds()); } catch (e) { res.status(400).json({ error: e.message }); }
  });
  admin.post('/cloudbeds/webhook', async (req, res) => {
    const s = getSettings();
    if (!/^https:\/\//.test(s.base_url || '')) return res.status(400).json({ error: 'Cần nhập "Địa chỉ web công khai" dạng https:// trước' });
    const endpointUrl = `${s.base_url}/api/integrations/cloudbeds?key=${encodeURIComponent(s.integration_secret)}`;
    const done = []; const failed = [];
    for (const action of ['created', 'status_changed', 'dates_changed', 'accommodation_changed', 'details_changed']) {
      try { await cbRequest('POST', 'postWebhook', { object: 'reservation', action, endpointUrl }); done.push(action); } catch (e) { failed.push(`${action}: ${e.message}`); }
    }
    if (!done.length) return res.status(400).json({ error: failed.join('; ') });
    res.json({ ok: true, done, failed });
  });

  // Tự đồng bộ định kỳ
  setInterval(() => {
    const s = getSettings();
    const every = int(s.cloudbeds_sync_minutes);
    if (!s.cloudbeds_api_key || !every || cbRunning) return;
    const last = s.cloudbeds_last_sync ? Date.parse(s.cloudbeds_last_sync.replace(' ', 'T') + ':00+07:00') : 0;
    if (Date.now() - last < every * 60000) return;
    syncCloudbeds().catch((e) => console.error('[cloudbeds sync]', e.message));
  }, 60000).unref();

  /* ============================ Trạng thái ============================ */

  admin.get('/integrations', (req, res) => {
    const s = getSettings();
    const base = s.base_url || `${req.protocol}://${req.get('host')}`;
    let last = null;
    try { last = s.cloudbeds_last_result ? JSON.parse(s.cloudbeds_last_result) : null; } catch { /* ignore */ }
    res.json({
      sepay_url: `${base}/api/integrations/sepay`,
      sepay_last: db.prepare("SELECT COALESCE(txn_date, datetime(created_at, '+7 hours')) AS at, amount, status FROM payments WHERE provider = 'sepay' ORDER BY id DESC LIMIT 1").get() || null,
      cloudbeds_url: `${base}/api/integrations/cloudbeds?key=${s.integration_secret}`,
      cloudbeds_last_sync: s.cloudbeds_last_sync || '',
      cloudbeds_last_result: last,
      bookings_url: `${base}/api/integrations/bookings`,
      integration_secret: s.integration_secret,
      base_url_set: !!s.base_url,
    });
  });
  admin.post('/integrations/secret', (req, res) => {
    setSettings({ integration_secret: crypto.randomBytes(18).toString('base64url') });
    res.json({ ok: true });
  });

  return { syncCloudbeds, upsertExternal, findBookingForTransfer, mapCloudbeds, parseCsv };
};
