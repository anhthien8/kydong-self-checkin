'use strict';
// Tạo dữ liệu mẫu để chạy thử: 4 phòng + 2 booking cho hôm nay.  Chạy: npm run seed
const { db } = require('./db');

const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Ho_Chi_Minh' }).format(new Date());
const plus = (n) => { const d = new Date(today + 'T00:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };

const rooms = [
  ['101', '1', 'Phòng đôi', '1357', 'Từ sảnh đi thẳng, phòng thứ 2 bên tay phải. Nhập mã trên khoá cửa rồi bấm ✓.'],
  ['102', '1', 'Phòng 2 giường', '2468', 'Từ sảnh đi thẳng, phòng cuối hành lang bên tay trái.'],
  ['201', '2', 'Phòng gia đình', '9753', 'Đi cầu thang lên tầng 2, rẽ phải, phòng đầu tiên.'],
  ['202', '2', 'Deluxe', '8642', 'Đi cầu thang lên tầng 2, rẽ trái, phòng có ban công.'],
];
const insRoom = db.prepare('INSERT OR IGNORE INTO rooms(number, floor, type, door_code, directions) VALUES (?,?,?,?,?)');
for (const r of rooms) insRoom.run(...r);
const roomId = (n) => db.prepare('SELECT id FROM rooms WHERE number = ?').get(n).id;

const insB = db.prepare(`INSERT OR IGNORE INTO bookings(code, guest_name, phone, email, check_in, check_out, adults, children, room_id, total_amount, paid_amount, source)
                         VALUES (?,?,?,?,?,?,?,?,?,?,?,?)`);
insB.run('KDDEMO01', 'Nguyễn Văn An', '0912345678', '', today, plus(2), 2, 0, roomId('101'), 1200000, 1200000, 'Trực tiếp');
insB.run('KDDEMO02', 'John Smith', '+84 987 654 321', 'john@example.com', today, plus(1), 1, 0, roomId('202'), 850000, 0, 'Booking.com');

console.log('Đã tạo dữ liệu mẫu:');
console.log('  • KDDEMO01 — Nguyễn Văn An — xác minh: 5678 hoặc "Nguyễn Văn An" (đã thanh toán đủ)');
console.log('  • KDDEMO02 — John Smith — xác minh: 4321 hoặc "John Smith" (còn nợ 850.000đ)');
