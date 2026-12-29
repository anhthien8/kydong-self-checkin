'use strict';
// Lưu trữ dữ liệu bằng SQLite tích hợp sẵn của Node (node:sqlite) — không cần cài thêm gì.
const { DatabaseSync } = require('node:sqlite');
const path = require('path');
const fs = require('fs');

const DATA_DIR = process.env.DATA_DIR || path.join(__dirname, 'data');
const UPLOAD_DIR = path.join(DATA_DIR, 'uploads');
fs.mkdirSync(UPLOAD_DIR, { recursive: true });

const db = new DatabaseSync(path.join(DATA_DIR, 'hotel.db'));

db.exec(`
PRAGMA journal_mode = WAL;
PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS settings (
  key   TEXT PRIMARY KEY,
  value TEXT
);

CREATE TABLE IF NOT EXISTS rooms (
  id         INTEGER PRIMARY KEY,
  number     TEXT UNIQUE NOT NULL,
  floor      TEXT,
  type       TEXT,
  door_code  TEXT,
  directions TEXT,
  active     INTEGER DEFAULT 1
);

CREATE TABLE IF NOT EXISTS bookings (
  id                INTEGER PRIMARY KEY,
  code              TEXT UNIQUE NOT NULL,
  guest_name        TEXT NOT NULL,
  phone             TEXT,
  email             TEXT,
  check_in          TEXT NOT NULL,          -- YYYY-MM-DD
  check_out         TEXT NOT NULL,          -- YYYY-MM-DD
  adults            INTEGER DEFAULT 1,
  children          INTEGER DEFAULT 0,
  room_id           INTEGER REFERENCES rooms(id) ON DELETE SET NULL,
  door_code         TEXT,                   -- mã cửa riêng cho lượt ở này (ghi đè mã mặc định của phòng)
  total_amount      INTEGER DEFAULT 0,
  paid_amount       INTEGER DEFAULT 0,
  source            TEXT,
  notes             TEXT,
  status            TEXT DEFAULT 'confirmed', -- confirmed | registered | checked_in | checked_out | cancelled
  early_release     INTEGER DEFAULT 0,
  guest_token       TEXT UNIQUE,
  payment_claimed_at TEXT,
  registered_at     TEXT,
  checked_in_at     TEXT,
  checked_out_at    TEXT,
  signature         TEXT,
  created_at        TEXT DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS guests (
  id          INTEGER PRIMARY KEY,
  booking_id  INTEGER NOT NULL REFERENCES bookings(id) ON DELETE CASCADE,
  is_primary  INTEGER DEFAULT 0,
  full_name   TEXT,
  dob         TEXT,
  gender      TEXT,
  nationality TEXT,
  id_type     TEXT,
  id_number   TEXT,
  address     TEXT,
  id_photo    TEXT,
  created_at  TEXT DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS events (
  id         INTEGER PRIMARY KEY,
  booking_id INTEGER,
  type       TEXT,
  message    TEXT,
  created_at TEXT DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_bookings_dates ON bookings(check_in, check_out);
CREATE INDEX IF NOT EXISTS idx_guests_booking ON guests(booking_id);

-- Giao dịch ngân hàng nhận qua webhook (SePay) — khoá (provider, ext_id) để không cộng tiền 2 lần
CREATE TABLE IF NOT EXISTS payments (
  id          INTEGER PRIMARY KEY,
  provider    TEXT NOT NULL,
  ext_id      TEXT NOT NULL,
  amount      INTEGER NOT NULL,
  content     TEXT,
  account     TEXT,
  txn_date    TEXT,
  booking_id  INTEGER REFERENCES bookings(id) ON DELETE SET NULL,
  status      TEXT DEFAULT 'unmatched',   -- matched | unmatched | ignored
  created_at  TEXT DEFAULT (datetime('now')),
  UNIQUE(provider, ext_id)
);
`);

// Nâng cấp CSDL cũ: thêm cột mới nếu chưa có
function addColumn(table, col, def) {
  const cols = db.prepare(`PRAGMA table_info(${table})`).all().map((c) => c.name);
  if (!cols.includes(col)) db.exec(`ALTER TABLE ${table} ADD COLUMN ${col} ${def}`);
}
addColumn('rooms', 'key_box', 'TEXT');                       // ô hộp khoá chứa thẻ phòng
addColumn('bookings', 'card_ready', 'INTEGER DEFAULT 0');    // đã ghi thẻ & bỏ vào hộp
addColumn('bookings', 'id_checked_at', 'TEXT');              // nhân viên đã xem giấy tờ gốc
addColumn('bookings', 'ext_source', 'TEXT');                 // cloudbeds | import
addColumn('bookings', 'ext_id', 'TEXT');
addColumn('bookings', 'ext_modified', 'TEXT');
db.exec('CREATE UNIQUE INDEX IF NOT EXISTS idx_bookings_ext ON bookings(ext_source, ext_id) WHERE ext_id IS NOT NULL');

const DEFAULT_SETTINGS = {
  hotel_name: 'Khách sạn Kỳ Đồng',
  address: '',
  hotline: '',
  zalo: '',
  maps_url: '',
  base_url: '',
  checkin_time: '14:00',
  checkout_time: '12:00',
  wifi_name: '',
  wifi_password: '',
  welcome_vi: 'Chào mừng quý khách đến với Khách sạn Kỳ Đồng! Vui lòng làm theo vài bước đơn giản để tự nhận phòng.',
  welcome_en: 'Welcome to Ky Dong Hotel! Please follow a few simple steps to check in by yourself.',
  house_rules_vi: [
    'Giờ nhận phòng từ 14:00, trả phòng trước 12:00.',
    'Không hút thuốc trong phòng (phạt 500.000đ).',
    'Không mang vật nuôi, chất cấm, vũ khí, chất dễ cháy nổ vào khách sạn.',
    'Giữ yên lặng sau 22:00.',
    'Không tự ý đưa thêm người lạ vào phòng khi chưa khai báo.',
    'Quý khách tự bảo quản tài sản cá nhân; vui lòng đóng cửa khi ra ngoài.',
    'Làm hỏng/mất tài sản của khách sạn sẽ phải bồi thường theo giá trị thực tế.',
  ].join('\n'),
  house_rules_en: [
    'Check-in from 14:00, check-out before 12:00.',
    'No smoking in rooms (500,000 VND fine).',
    'No pets, illegal substances, weapons or flammable items.',
    'Quiet hours after 22:00.',
    'Unregistered visitors are not allowed to stay overnight.',
    'Please keep your belongings safe and lock the door when leaving.',
    'Damaged or lost hotel property will be charged at actual value.',
  ].join('\n'),
  require_prepayment: '1',
  require_id_photo: '1',
  // Cơ sở lưu trú phải kiểm tra giấy tờ của khách trước khi khách vào phòng
  require_id_check: '1',
  bank_bin: '',
  bank_name: '',
  bank_account: '',
  bank_account_name: '',
  telegram_bot_token: '',
  telegram_chat_id: '',
  // Giao chìa khoá: 'pin' = khoá số (hiện mã cửa) | 'card_box' = thẻ từ đặt sẵn trong hộp khoá có mã
  key_mode: 'pin',
  card_instructions_vi: 'Thẻ phòng của bạn đã được đặt sẵn trong hộp khoá ở sảnh. Tìm đúng ô ghi ở trên, nhập mã để mở ô, lấy thẻ và chạm thẻ vào khoá cửa phòng. Khi trả phòng, vui lòng để thẻ lại vào khe trả thẻ ở sảnh.',
  card_instructions_en: 'Your key card is waiting in the key lockbox in the lobby. Find the compartment shown above, enter the code to open it, take the card and tap it on your room door lock. When checking out, please drop the card into the key return slot in the lobby.',
  card_reminder_time: '11:00',
  // SePay: webhook tự xác nhận chuyển khoản
  sepay_api_key: '',
  sepay_account: '',
  // Cloudbeds: đồng bộ booking từ channel manager
  cloudbeds_api_key: '',
  cloudbeds_property_id: '',
  cloudbeds_sync_minutes: '15',
};

// Gộp một giao dịch: 35 lệnh ghi rời làm lần khởi động đầu mất hơn 10 giây trên đĩa chậm
transaction(() => {
  const insert = db.prepare('INSERT OR IGNORE INTO settings(key, value) VALUES (?, ?)');
  for (const [k, v] of Object.entries(DEFAULT_SETTINGS)) insert.run(k, v);
  // Sửa câu chữ mặc định cũ (chỉ khi chủ khách sạn chưa tự sửa)
  const fix = db.prepare('UPDATE settings SET value = ? WHERE key = ? AND value = ?');
  fix.run(DEFAULT_SETTINGS.card_instructions_vi, 'card_instructions_vi', DEFAULT_SETTINGS.card_instructions_vi.replace('ghi ở trên', 'ghi bên dưới'));
  fix.run(DEFAULT_SETTINGS.card_instructions_en, 'card_instructions_en', DEFAULT_SETTINGS.card_instructions_en.replace('shown above', 'shown below'));
});

function getSettings() {
  const out = {};
  for (const row of db.prepare('SELECT key, value FROM settings').all()) out[row.key] = row.value;
  return out;
}

function setSettings(obj) {
  const up = db.prepare('INSERT INTO settings(key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value');
  for (const [k, v] of Object.entries(obj)) up.run(k, v == null ? '' : String(v));
}

function transaction(fn) {
  db.exec('BEGIN');
  try {
    const r = fn();
    db.exec('COMMIT');
    return r;
  } catch (e) {
    db.exec('ROLLBACK');
    throw e;
  }
}

module.exports = { db, DATA_DIR, UPLOAD_DIR, DEFAULT_SETTINGS, getSettings, setSettings, transaction };
