'use strict';
// Chạy server thật trên thư mục dữ liệu tạm + cổng trống; không bao giờ đụng tới ./data
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { spawn } = require('node:child_process');
const { once } = require('node:events');
const crypto = require('node:crypto');
const fs = require('node:fs');
const net = require('node:net');
const os = require('node:os');
const path = require('node:path');

const PNG = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==';
const PASSWORD = crypto.randomBytes(12).toString('hex');
const servers = [];
let dir; let base; let cookie; let today; let tomorrow;
let seq = 0;
let ipSeq = 0;

async function call(method, url, body, headers = {}) {
  const r = await fetch(base + url, {
    method, headers: { 'content-type': 'application/json', ...headers }, body: body && JSON.stringify(body),
  });
  return { status: r.status, headers: r.headers, body: await r.json() };
}
const admin = (method, url, body) => call(method, '/api/admin' + url, body, { cookie });
async function ok(p) { const r = await p; assert.equal(r.status, 200, JSON.stringify(r.body)); return r.body; }
const settings = (s) => ok(admin('PUT', '/settings', s));
const act = (b, action) => ok(admin('POST', `/bookings/${b.id}/action`, { action }));
const poll = (token) => ok(call('GET', `/api/checkin/${token}`));
const events = async (b, type) => (await ok(admin('GET', `/bookings/${b.id}`))).events.filter((e) => e.type === type).length;

// Mỗi booking một phòng riêng để không trùng lịch
async function newBooking(extra = {}) {
  const n = ++seq;
  const room = await ok(admin('POST', '/rooms', { number: String(100 + n), door_code: `DOOR${n}`, key_box: `Ô ${n}` }));
  return ok(admin('POST', '/bookings', {
    code: `KDTEST${n}`, guest_name: 'Nguyen Van An', phone: '0900005678', check_in: today, check_out: tomorrow,
    adults: 1, room_id: room.id, total_amount: 500000, paid_amount: 500000, ...extra,
  }));
}
// Server giới hạn 10 lượt tra cứu / 15 phút / IP nên mỗi lượt giả một IP khác (server chạy TRUST_PROXY=loopback)
const lookup = (b, verify = '5678') => call('POST', '/api/checkin/lookup', { code: b.code, verify }, { 'x-forwarded-for': `198.51.100.${++ipSeq}` });
const register = (token) => ok(call('POST', `/api/checkin/${token}/register`, { agree: true, guests: [{ id_photo: PNG }] }));
const setDates = (b, check_in, check_out) => ok(admin('PUT', `/bookings/${b.id}`, { ...b, check_in, check_out }));
const day = (n) => new Date(Date.parse(today) + n * 86400000).toISOString().slice(0, 10);
const uploads = () => fs.readdirSync(path.join(dir, 'uploads')).sort();
async function registered(extra) {
  const b = await newBooking(extra);
  const { token } = await ok(lookup(b));
  return { b, token, view: await register(token) };
}
function assertHeld(v) {
  assert.equal(v.status, 'registered');
  assert.equal(v.key, undefined);
}

async function startServer(env) {
  const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'kd-test-'));
  const probe = net.createServer().listen(0);
  await once(probe, 'listening');
  const { port } = probe.address();
  probe.close();
  await once(probe, 'close');
  const url = `http://127.0.0.1:${port}`;
  const child = spawn(process.execPath, ['server.js'], {
    cwd: path.join(__dirname, '..'), stdio: ['ignore', 'ignore', 'inherit'],
    env: { ...process.env, DATA_DIR: dataDir, PORT: String(port), ADMIN_PASSWORD: PASSWORD, TZ_HOTEL: 'Asia/Ho_Chi_Minh', ...env },
  });
  servers.push({ child, dataDir });
  for (let i = 0; ; i++) {
    assert.equal(child.exitCode, null, 'server thoát sớm');
    try { await fetch(url + '/api/public/settings'); break; } catch (e) { if (i >= 300) throw e; }
    await new Promise((r) => setTimeout(r, 100));
  }
  return { url, dataDir };
}

before(async () => {
  ({ url: base, dataDir: dir } = await startServer({ TRUST_PROXY: 'loopback' }));
  const login = await call('POST', '/api/admin/login', { password: PASSWORD });
  cookie = login.headers.get('set-cookie').split(';')[0];
  today = (await ok(admin('GET', '/me'))).now.slice(0, 10); // ngày theo giờ Việt Nam
  tomorrow = day(1);
  assert.equal((await ok(admin('GET', '/settings'))).require_id_check, '1', 'mặc định phải bật');
  await settings({ checkin_time: '00:00' });
});

after(async () => {
  for (const { child, dataDir } of servers) {
    if (child.exitCode === null) { child.kill(); await once(child, 'exit'); }
    fs.rmSync(dataDir, { recursive: true, force: true, maxRetries: 10, retryDelay: 100 });
  }
});

test('API quản trị cần đăng nhập', async () => {
  assert.equal((await call('GET', '/api/admin/bookings')).status, 401);
  assert.equal((await call('POST', '/api/admin/bookings/1/action', { action: 'id_checked' })).status, 401);
});

test('bật: giữ phòng tới khi nhân viên xem giấy tờ gốc; reset phải xem lại', async () => {
  const b = await newBooking();
  assert.equal((await lookup(b, '0000')).status, 404);
  const { token } = await ok(lookup(b));
  let v = await register(token);
  for (let i = 0; i < 3; i++) {
    assertHeld(v);
    assert.equal(v.idCheck, true);
    assert.equal(v.idOk, false);
    v = await poll(token);
  }
  assert.equal(await events(b, 'id_check_needed'), 1);

  await act(b, 'id_checked');
  v = await poll(token);
  assert.equal(v.status, 'checked_in');
  assert.equal(v.key.door_code, 'DOOR1');

  const r = await act(b, 'reset');
  assert.equal(r.status, 'confirmed');
  assert.equal(r.id_checked_at, null);
  assert.equal((await call('GET', `/api/checkin/${token}`)).status, 404, 'link cũ phải hết hiệu lực');
  assert.equal(await events(b, 'id_check_needed'), 0);
  const again = await ok(lookup(b));
  assert.notEqual(again.token, token);
  assertHeld(await register(again.token));
  assert.equal(await events(b, 'id_check_needed'), 1, 'phải báo lại sau khi đặt lại');
});

test('tắt: đã trả đủ thì nhận phòng ngay', async () => {
  await settings({ require_id_check: '0' });
  try {
    const { view } = await registered();
    assert.equal(view.status, 'checked_in');
    assert.ok(view.key.door_code);
  } finally { await settings({ require_id_check: '1' }); }
});

test('đã xem giấy tờ nhưng chưa trả tiền thì vẫn chưa giao phòng', async () => {
  const { b, token } = await registered({ paid_amount: 0 });
  await act(b, 'id_checked');
  assertHeld(await poll(token));
  await act(b, 'mark_paid');
  assert.equal((await poll(token)).status, 'checked_in');
});

test('id_checked bị từ chối khi chưa khai báo hoặc đã trả phòng; force_checkin bỏ qua điều kiện', async () => {
  const early = await newBooking();
  assert.equal((await admin('POST', `/bookings/${early.id}/action`, { action: 'id_checked' })).status, 400);
  const { b, token } = await registered();
  await act(b, 'force_checkin');
  const v = await poll(token);
  assert.equal(v.status, 'checked_in');
  assert.ok(v.key.door_code);
  await act(b, 'check_out');
  assert.equal((await admin('POST', `/bookings/${b.id}/action`, { action: 'id_checked' })).status, 400);
});

test('thẻ từ: cần cả ghi thẻ lẫn xem giấy tờ, theo thứ tự nào cũng được', async () => {
  await settings({ key_mode: 'card_box' });
  try {
    for (const [first, second] of [['card_ready', 'id_checked'], ['id_checked', 'card_ready']]) {
      const { b, token, view } = await registered();
      assertHeld(view);
      assert.equal(await events(b, 'card_missing'), 1);
      assert.equal(await events(b, 'id_check_needed'), 1);
      await act(b, first);
      assertHeld(await poll(token));
      await act(b, second);
      const v = await poll(token);
      assert.equal(v.status, 'checked_in');
      assert.ok(v.key.box_code);
    }
  } finally { await settings({ key_mode: 'pin' }); }
});

test('tra cứu: cần họ tên đầy đủ (thứ tự nào cũng được) hoặc 4 số cuối', async () => {
  const b = await newBooking({ guest_name: 'Nguyễn Văn Ân' });
  for (const one of ['nguyen', 'Ân', 'van an']) assert.equal((await lookup(b, one)).status, 404, one);
  for (const full of ['nguyen van an', 'Ân Nguyễn  Văn', '5678']) assert.equal((await lookup(b, full)).status, 200, full);
  const c = await newBooking({ guest_name: 'Smith, John' });
  assert.equal((await lookup(c, 'John Smith')).status, 200, 'dấu câu trong tên không cản khách');
});

test('tra cứu: 5 lần sai cho một mã thì khoá mã đó, kể cả mã không tồn tại', async () => {
  for (const b of [await newBooking(), { code: 'KDKHONGCO' }]) {
    for (let i = 0; i < 5; i++) assert.equal((await lookup(b, '0000')).status, 404);
    assert.equal((await lookup(b, '0000')).status, 429);
    assert.equal((await lookup(b)).status, 429);
  }
});

test('khách không thấy SĐT / email; khai báo không ghi đè SĐT đã có', async () => {
  const phoneOf = async (b) => (await ok(admin('GET', `/bookings/${b.id}`))).booking.phone;
  const declare = (token) => ok(call('POST', `/api/checkin/${token}/register`, { agree: true, phone: '0911111111', guests: [{ id_photo: PNG }] }));
  const b = await newBooking({ email: 'an@example.com' });
  const { token } = await ok(lookup(b));
  const v = await poll(token);
  assert.equal(v.has_phone, true);
  assert.ok(!('phone' in v) && !('email' in v));
  await declare(token);
  assert.equal(await phoneOf(b), '0900005678');

  const short = await newBooking({ phone: '5678' });
  const t2 = (await ok(lookup(short))).token;
  assert.equal((await poll(t2)).has_phone, false);
  await declare(t2);
  assert.equal(await phoneOf(short), '0911111111');
});

test('hết ngày trả phòng: link hết hiệu lực, không tự giao phòng, việc trả phòng vẫn còn', async () => {
  const { b, token } = await registered();
  await act(b, 'id_checked');
  assert.equal((await poll(token)).status, 'checked_in');
  await setDates(b, day(-1), today);
  await poll(token); // ngày trả phòng: link còn dùng được
  await setDates(b, day(-3), day(-2));
  assert.equal((await call('GET', `/api/checkin/${token}`)).status, 404);
  const { bookings } = await ok(admin('GET', '/bookings?view=today'));
  assert.ok(bookings.some((x) => x.id === b.id && x.status === 'checked_in'));

  const held = await registered();
  await setDates(held.b, day(-3), day(-2));
  assert.equal((await act(held.b, 'id_checked')).status, 'registered');
});

test('khách tới sau 0h: vẫn nhận phòng được tới giờ trả phòng', async () => {
  const b = await newBooking({ check_in: day(-1), check_out: today });
  const late = await newBooking({ check_in: day(-1), check_out: today });
  try {
    await settings({ checkout_time: '23:59' });
    const { token } = await ok(lookup(b));
    assertHeld(await register(token));
    assert.equal((await act(b, 'id_checked')).status, 'checked_in');
    await settings({ checkout_time: '00:00' });
    const r = await lookup(late);
    assert.equal(r.status, 409);
    assert.equal(r.body.error, 'expired');
  } finally { await settings({ checkout_time: '12:00' }); }
});

test('body quá lớn / JSON hỏng bị từ chối; ảnh lớn và file CSV lớn vẫn nhận', async () => {
  const big = 'A'.repeat(2 * 1024 * 1024);
  assert.equal((await lookup({ code: 'KDBIG' }, big)).status, 413);
  const broken = await fetch(base + '/api/checkin/lookup', { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{oops' });
  assert.equal(broken.status, 400);
  assert.deepEqual(await broken.json(), { error: 'bad_request' });

  const csv = `code,guest_name,phone,check_in,check_out,notes\nKDCSV1,Tran Thi B,0900001234,${today},${tomorrow},${big}`;
  assert.equal((await ok(admin('POST', '/import', { csv }))).summary.created, 1);
  assert.equal((await call('POST', '/api/admin/import', { csv })).status, 401);

  // Hai lượt gửi song song: booking phải được kiểm tra lại sau khi đọc xong ảnh, chỉ một lượt được nhận
  const b = await newBooking();
  const { token } = await ok(lookup(b));
  const send = () => call('POST', `/api/checkin/${token}/register`, { agree: true, guests: [{ id_photo: 'data:image/jpeg;base64,' + big }] });
  const both = await Promise.all([send(), send()]);
  assert.deepEqual(both.map((r) => r.status).sort(), [200, 409]);
  assert.equal((await ok(admin('GET', `/bookings/${b.id}`))).guests.length, 1);
});

test('khai báo bị từ chối không để lại file; tối đa 10 lượt / giờ / booking', async () => {
  const b = await newBooking({ adults: 2 });
  const { token } = await ok(lookup(b));
  const files = uploads();
  const bad = { agree: true, signature: PNG, guests: [{ id_photo: PNG }, { id_photo: 'data:image/gif;base64,AAAA' }] };
  for (let i = 0; i < 10; i++) {
    const r = await call('POST', `/api/checkin/${token}/register`, bad);
    assert.equal(r.status, 400);
    assert.equal(r.body.error, 'photo_required');
  }
  assert.deepEqual(uploads(), files);
  assert.equal((await call('POST', `/api/checkin/${token}/register`, bad)).status, 429);
});

test('đổi mật khẩu đăng xuất mọi phiên khác', async () => {
  const other = (await call('POST', '/api/admin/login', { password: PASSWORD })).headers.get('set-cookie').split(';')[0];
  assert.equal((await call('GET', '/api/admin/me', undefined, { cookie: other })).status, 200);
  await ok(admin('POST', '/password', { current: PASSWORD, next: crypto.randomBytes(12).toString('hex') }));
  assert.equal((await call('GET', '/api/admin/me', undefined, { cookie: other })).status, 401);
  await ok(admin('GET', '/me'));
});

test('SePay: cộng tiền đúng booking khi mã này là phần đầu của mã kia', async () => {
  const key = crypto.randomBytes(12).toString('hex');
  await settings({ sepay_api_key: key });
  const a = await newBooking({ code: 'KD1001', paid_amount: 0 });
  const b = await newBooking({ code: 'KD10012', paid_amount: 0 });
  const paid = async (x) => (await ok(admin('GET', `/bookings/${x.id}`))).booking.paid_amount;
  const pay = (id, content) => ok(call('POST', '/api/integrations/sepay', { id, transferType: 'in', transferAmount: 500000, content }, { authorization: `Apikey ${key}` }));
  await pay(1, 'KD1001 2 dem');
  assert.deepEqual([await paid(a), await paid(b)], [500000, 0]);
  await pay(2, 'MBVCB.99.KD10012.CT tu 0123');
  assert.deepEqual([await paid(a), await paid(b)], [500000, 500000]);
});

test('khách báo đã tới: chỉ khi đã khai báo, tối đa một tin / 5 phút', async () => {
  const b = await newBooking();
  const { token } = await ok(lookup(b));
  const arrive = () => ok(call('POST', `/api/checkin/${token}/arrived`, {}));
  await arrive();
  assert.equal(await events(b, 'guest_arrived'), 0, 'chưa khai báo thì không báo');
  await register(token);
  assertHeld(await arrive());
  assertHeld(await arrive());
  assert.equal(await events(b, 'guest_arrived'), 1);
  const unpaid = await registered({ paid_amount: 0 });
  await ok(call('POST', `/api/checkin/${unpaid.token}/arrived`, {}));
  assert.equal(await events(unpaid.b, 'guest_arrived'), 0, 'còn nợ tiền thì chưa gọi nhân viên');
});

test('TRUST_PROXY=true: đổi X-Forwarded-For liên tục vẫn bị giới hạn', async () => {
  const { url } = await startServer({ TRUST_PROXY: 'true' });
  // Proxy nối IP thật vào bên phải; phần bên trái do khách tự khai
  const hit = async (i, ip) => (await fetch(url + '/api/checkin/lookup', {
    method: 'POST', headers: { 'content-type': 'application/json', 'x-forwarded-for': `10.9.8.${i}, ${ip}` },
    body: JSON.stringify({ code: 'KDNONE' + i, verify: '0000' }),
  })).status;
  for (let i = 0; i < 10; i++) assert.equal(await hit(i, '203.0.113.7'), 404);
  assert.equal(await hit(10, '203.0.113.7'), 429);
  assert.equal(await hit(11, '203.0.113.8'), 404, 'khách khác không bị ảnh hưởng');
});

test('webhook: khách đang ở gia hạn thì lùi ngày trả phòng, không đổi ngày nhận', async () => {
  const { b, token } = await registered();
  assert.equal((await act(b, 'id_checked')).status, 'checked_in');
  const { integration_secret: secret } = await ok(admin('GET', '/integrations'));
  const push = (check_in, check_out) => ok(call('POST', '/api/integrations/bookings', { code: b.code, guest_name: b.guest_name, check_in, check_out }, { 'x-kd-secret': secret }));
  await push(day(1), day(3));
  const { booking } = await ok(admin('GET', `/bookings/${b.id}`));
  assert.equal(booking.check_out, day(3));
  assert.equal(booking.check_in, today);
  assert.equal((await poll(token)).status, 'checked_in');
});
