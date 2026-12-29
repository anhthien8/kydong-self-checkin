# Tự check-in — Khách sạn Kỳ Đồng

Khách tự làm thủ tục trên điện thoại: **quét mã QR ở cửa → nhập mã booking → chụp CCCD/hộ chiếu & tick đồng ý nội quy → chuyển khoản (nếu còn nợ) → đưa giấy tờ gốc cho nhân viên xem → nhận số phòng + mã mở cửa**. Bước nhân viên xem giấy tờ gốc bật mặc định (lý do ở mục 5).

- Trang khách: `http://<địa-chỉ>/checkin/` (song ngữ Việt / Anh, tối ưu cho điện thoại)
- Trang quản trị: `http://<địa-chỉ>/admin/`

---

## 1. Cài đặt & chạy

Yêu cầu: **Node.js 22.13 trở lên** (khuyên dùng Node 24). Không cần cài database, dữ liệu lưu trong file SQLite ở thư mục `data/`.

```bash
npm install
npm run seed     # (tuỳ chọn) tạo 4 phòng + 2 booking mẫu để chạy thử
npm start        # chạy ở http://localhost:3000
npm test         # chạy kiểm thử (dùng thư mục dữ liệu tạm, không đụng tới data/)
```

**Mật khẩu quản trị**: lần chạy đầu tiên hệ thống tự tạo một mật khẩu ngẫu nhiên, in ra màn hình và lưu ở `data/admin-password.txt`. Đăng nhập xong, vào **Cài đặt → Đổi mật khẩu**, sau đó xoá file này.

Biến môi trường (không bắt buộc):

| Biến | Ý nghĩa | Mặc định |
|---|---|---|
| `PORT` | Cổng chạy server | `3000` |
| `ADMIN_PASSWORD` | Ép mật khẩu quản trị mỗi lần khởi động | (tự sinh) |
| `DATA_DIR` | Thư mục chứa database + ảnh giấy tờ | `./data` |
| `TRUST_PROXY` | Đặt `loopback` khi Nginx / Cloudflare Tunnel chạy trên cùng máy, để lấy đúng IP khách (`true` được hiểu là `loopback`). Proxy ở máy khác: điền IP của proxy hoặc số lớp proxy | tắt |
| `TZ_HOTEL` | Múi giờ khách sạn | `Asia/Ho_Chi_Minh` |

Booking mẫu để thử (sau `npm run seed`):
- `KDDEMO01`, xác minh bằng `5678` (4 số cuối SĐT) hoặc họ tên đầy đủ `Nguyễn Văn An`. Đã thanh toán đủ nên nhận mã cửa ngay sau khi bạn bấm **Đã xem giấy tờ** trong trang quản trị (trước 14:00 thì bấm thêm **Cho nhận phòng sớm**).
- `KDDEMO02`, xác minh bằng `4321` hoặc `John Smith`. Còn nợ 850.000đ, phải đợi xác nhận chuyển khoản.

---

## 2. Đưa lên mạng để khách dùng được

Điện thoại của khách phải mở được địa chỉ trang check-in, nên `localhost` là **không đủ**. Có 3 cách:

1. **Cloudflare Tunnel** (khuyên dùng, miễn phí, không cần mở cổng modem): chạy app trên một máy tính hoặc mini PC ở khách sạn, tạo tunnel trỏ tên miền (ví dụ `checkin.example.com`) về `http://localhost:3000`, rồi đặt `TRUST_PROXY=loopback`.
2. **VPS** (ví dụ VPS ở Việt Nam): chạy bằng `pm2` hoặc `systemd`, đặt Nginx + HTTPS (Let's Encrypt) phía trước, đặt `TRUST_PROXY=loopback`. Trong khối `location` của Nginx phải có dòng sau, nếu không ai cũng giả được IP và né giới hạn số lần thử:
   ```nginx
   proxy_set_header X-Forwarded-For $remote_addr;
   proxy_set_header X-Forwarded-Proto $scheme;   # để cookie quản trị có cờ Secure
   ```
   Nếu proxy chạy ở **máy khác** (hoặc trong Docker) thì `loopback` không nhận ra nó: đặt `TRUST_PROXY=<IP của proxy>`. Giá trị cũ `TRUST_PROXY=true` nay được hiểu là `loopback`.
3. **Chỉ dùng Wi-Fi nội bộ**: khách kết nối Wi-Fi khách sạn rồi mở địa chỉ LAN (tab **Mã QR** liệt kê sẵn). Cách này đơn giản nhưng khách phải vào được Wi-Fi trước, nên không khuyến khích.

Sau khi có tên miền: vào **Cài đặt → Địa chỉ web công khai** để nhập URL, rồi sang tab **Mã QR → In poster A4** để in mã QR dán ở cửa / sảnh.

> Nên chạy HTTPS: khách nhập giấy tờ tuỳ thân và nhận mã cửa qua trang này.

---

## 3. Quy trình vận hành hằng ngày

**Trước khi khách đến**
1. Tạo booking ở tab **Đặt phòng** (hoặc **+ Booking mới**): mã booking, tên, SĐT, ngày, số khách, tổng tiền, số tiền đã trả, và **gán phòng**.
2. Mở chi tiết booking, bấm **💬 Gửi qua Zalo** (tự chép tin nhắn và mở khung chat Zalo của khách, bạn chỉ cần dán & gửi) hoặc **Sao chép tin nhắn** để gửi qua SMS / OTA. Tin nhắn có sẵn link check-in kèm mã booking.

**Khi khách đến**
1. Khách quét QR, nhập mã booking + 4 số cuối SĐT (hoặc họ tên đầy đủ). Gõ sai 5 lần cho cùng một mã thì mã đó bị khoá tra cứu 15 phút (tối đa 20 lần sai mỗi ngày); khách đã có link thì không bị ảnh hưởng.
2. Trên **một màn hình duy nhất**: khách chụp ảnh CCCD / hộ chiếu của từng người, tick đồng ý nội quy, bấm **Nhận phòng**. Không phải gõ họ tên, ngày sinh hay ký tên. Nếu tắt "Bắt buộc ảnh giấy tờ" thì khách có thể nhập tay họ tên + số giấy tờ thay cho ảnh.
3. Mã cửa **tự hiện** khi đủ các điều kiện:
   - Đã thanh toán đủ (hoặc đã tắt "Yêu cầu thanh toán trước").
   - Đã tới giờ nhận phòng (mặc định 14:00), hoặc bạn đã bấm **Cho nhận phòng sớm**.
   - Booking đã được gán phòng.
   - Nhân viên đã xem **giấy tờ gốc** của khách và bấm **Đã xem giấy tờ** (khi bật "Phải có người xem giấy tờ gốc trước khi giao phòng", mặc định bật). Khi chỉ còn thiếu bước này, khách có nút **Tôi đã tới khách sạn** để báo bạn qua Telegram (nút chỉ hiện khi bạn đã cài Telegram ở mục 4; chưa cài thì khách dùng nút Zalo / Gọi ở cuối trang).
4. Nếu còn nợ: khách thấy mã VietQR, bấm **Lưu ảnh QR** để mở trong app ngân hàng (hoặc sao chép số tài khoản / số tiền / nội dung), chuyển khoản rồi bấm "Tôi đã chuyển khoản". Bạn nhận thông báo Telegram, kiểm tra tài khoản, rồi bấm **Đã thu đủ** trong trang quản trị. Điện thoại của khách tự cập nhật và hiện mã cửa trong vài giây (nếu các điều kiện ở bước 3 đã đủ, kể cả việc xem giấy tờ gốc). Nếu đã nối **SePay** (mục 7), tiền vào được tự cộng và bạn không cần bấm gì.

**Hằng ngày / khi trả phòng**
- Tab **Hôm nay** có danh sách **Cần làm ngay**: mỗi việc một dòng, một nút (Gán phòng · Đã nhận tiền · Đã ghi thẻ · Đã xem giấy tờ · Trả phòng). Danh sách trống nghĩa là hiện không có việc nào chờ bạn; khách khai báo xong mà chưa ai xem giấy tờ gốc sẽ hiện ở đây.
- Ở cuối trang của khách luôn có 2 nút lớn **Nhắn Zalo** / **Gọi khách sạn** (lấy từ Cài đặt → Hotline, Zalo). Hãy điền số Zalo có người trực.
- Bấm **Trả phòng** khi khách đi. Link của khách hết hiệu lực từ lúc này; nếu quên bấm, link tự hết hiệu lực sau ngày trả phòng và việc **Trả phòng** vẫn nằm ở tab **Hôm nay**.
- **Đổi mã cửa** sau mỗi lượt khách (khoá điện tử), rồi cập nhật ở tab **Phòng** hoặc sửa riêng trong booking. Khách đang ở luôn thấy mã mới nhất, nên hãy bấm **Trả phòng** cho khách cũ **trước khi** đổi mã: chưa bấm thì khách cũ vẫn xem được mã mới tới hết ngày trả phòng.

---

## 4. Cấu hình thêm (tab Cài đặt)

- **Thông tin khách sạn**: tên, địa chỉ, hotline, Zalo, link Google Maps, giờ nhận/trả phòng, Wi-Fi (chỉ hiện cho khách đã nhận phòng), lời chào, nội quy (song ngữ).
- **Chuyển khoản VietQR**: nhập mã BIN ngân hàng (ví dụ Vietcombank `970436`, Techcombank `970407`, MB `970422`, ACB `970416`, VietinBank `970415`, BIDV `970418`), số tài khoản và tên chủ tài khoản. Mã QR có sẵn số tiền và nội dung là mã booking.
- **Thông báo Telegram**:
  1. Chat với `@BotFather`, gõ `/newbot` và lấy *bot token*.
  2. Nhắn một tin bất kỳ cho bot vừa tạo.
  3. Mở `https://api.telegram.org/bot<TOKEN>/getUpdates` để lấy `chat.id`.
  4. Dán token và chat id vào mục Cài đặt, bấm **Gửi thử**.

  Bạn sẽ được báo mỗi khi khách khai báo xong, báo đã chuyển khoản hoặc nhận phòng.
- **Bắt buộc ảnh giấy tờ** và **Yêu cầu thanh toán trước**: bật/tắt tuỳ chính sách.
- **Phải có người xem giấy tờ gốc trước khi giao phòng** (mặc định bật): khách khai báo xong vẫn chưa thấy mã, tới khi bạn xem giấy tờ gốc và bấm **Đã xem giấy tờ**. Lý do ở mục 5.

---

## 5. Khai báo lưu trú (pháp lý)

- Khai báo tại cổng **tbltkbtt.bocongan.gov.vn** (dùng từ 21/5/2026) cho cả khách Việt Nam và khách nước ngoài. Từ ngày đó TP.HCM không còn dùng ứng dụng ASM.
- Thời hạn khai báo:
  - **Khách nước ngoài**: khai báo trên cổng ngay khi khách đến.
  - **Khách Việt Nam**: trước 23:00 ngày khách đến; khách đến sau 23:00 thì trước 08:00 ngày hôm sau.
- Hệ thống **không tự gửi** khai báo. Bạn vào tab **Đặt phòng → Xuất danh sách khách lưu trú**, chọn khoảng ngày, bấm **Tải file CSV** rồi nhập tay lên cổng. File CSV chưa theo mẫu nhập của cổng.
- Vì khách chỉ **chụp ảnh giấy tờ** (không gõ tay), các cột ngày sinh / quốc tịch / số giấy tờ trong CSV có thể trống. Khi khai báo, mở chi tiết booking và đọc thông tin từ ảnh.
- Cơ sở lưu trú phải **kiểm tra giấy tờ của khách trước khi khách vào phòng** (Nghị định 96/2016 Điều 44; Thông tư 116/2026/TT-BCA Điều 14). Vì vậy mục **Phải có người xem giấy tờ gốc trước khi giao phòng** được bật mặc định.
- Dữ liệu cá nhân của khách thuộc phạm vi **Luật Bảo vệ dữ liệu cá nhân** (số 91/2025/QH15, hiệu lực 1/1/2026) và **Nghị định 356/2025/NĐ-CP**. Trang khách chỉ có **một ô tick chung**: đồng ý nội quy và đồng ý cho khách sạn xử lý dữ liệu cá nhân (gồm ảnh giấy tờ) để phục vụ lưu trú và khai báo lưu trú. **Chưa có** ô đồng ý riêng cho dữ liệu nhạy cảm.
- Ảnh giấy tờ là dữ liệu cá nhân nhạy cảm, chỉ người đăng nhập quản trị xem được. Hãy sao lưu và **xoá định kỳ** dữ liệu cũ trong `data/` theo chính sách lưu giữ của khách sạn.

> Ghi chú pháp lý cập nhật 12/2026, chỉ để tham khảo; hãy xác nhận lại với công an phường.

---

## 6. Sao lưu

Mọi dữ liệu nằm trong thư mục `data/` (`hotel.db` và `uploads/`). Chỉ cần sao lưu thư mục này định kỳ.

---

## 7. Tự xác nhận chuyển khoản (SePay)

Khi khách chuyển khoản **có ghi mã booking** trong nội dung, hệ thống tự cộng tiền vào booking, không cần bạn bấm "Đã thu đủ". Phòng được giao khi đủ các điều kiện còn lại ở mục 3 (đến giờ, đã gán phòng, đã xem giấy tờ gốc…).

**Cài đặt**
1. Đăng ký [SePay](https://my.sepay.vn) và liên kết tài khoản ngân hàng nhận tiền (cùng tài khoản đang dùng cho VietQR).
2. Trong trang quản trị → **Cài đặt → Tự xác nhận chuyển khoản (SePay)**:
   - Bấm **Tạo ngẫu nhiên** để tạo API Key.
   - Có thể nhập *số tài khoản* để chỉ nhận giao dịch từ tài khoản đó.
   - Bấm **Lưu**.
3. Trên my.sepay.vn → **Tích hợp WebHooks → Thêm webhook**:
   - Sự kiện: **Có tiền vào**.
   - URL: `https://<địa-chỉ-web-của-bạn>/api/integrations/sepay` (bấm **Sao chép** trong trang Cài đặt để lấy).
   - Kiểu chứng thực: **API Key**, dán đúng key vừa tạo.
4. Bấm **Gửi thử** trên SePay. Trong trang Cài đặt sẽ hiện "Giao dịch gần nhất".

**Cách khớp tiền**
- Nội dung chuyển khoản chứa mã booking là khớp, kể cả khi ngân hàng chèn thêm chữ, bỏ dấu, viết thường hay chèn dấu cách (VD `KD PAY01` vẫn khớp `KDPAY01`). Mã OTA / mã Cloudbeds cũng khớp.
- Mã toàn số (VD `123456`) chỉ khớp khi đứng riêng, để tránh khớp nhầm vào số tham chiếu ngân hàng.
- Mỗi giao dịch chỉ được cộng **một lần**, kể cả khi SePay gửi lại.
- Tiền vào **không khớp** booking nào sẽ hiện ở tab **Hôm nay → Tiền vào chưa khớp booking**. Bấm **Gán cho booking…** rồi nhập mã, hoặc bấm **Bỏ qua**. Bạn cũng nhận thông báo Telegram.

> Cần địa chỉ web **https công khai** (mục 2) thì SePay mới gọi tới được.

---

## 8. Thẻ từ + hộp khoá có mã

Dùng khi khoá cửa là khoá **thẻ từ (RFID)** ghi bằng máy ghi thẻ. Máy ghi thẻ không có API nên bạn vẫn ghi thẻ tay; hệ thống lo phần còn lại.

**Cài đặt**
1. **Cài đặt → Giao chìa khoá**: chọn **Thẻ từ ghi sẵn, đặt trong hộp khoá có mã**. Đặt *Giờ nhắc ghi thẻ* (VD `10:00`) và sửa hướng dẫn lấy thẻ nếu cần.
2. Tab **Phòng**: mỗi phòng nhập **Ô hộp thẻ** (VD `Ô 3`) và **Mã mở ô**. Có thể đặt mã riêng cho từng booking trong chi tiết booking.

**Hằng ngày**
1. Đến giờ nhắc, Telegram gửi danh sách thẻ cần ghi hôm nay, gồm phòng, ô và mã ô.
2. Ghi thẻ trên máy ghi, bỏ vào đúng ô, rồi bấm **Đã ghi thẻ** (tab **Hôm nay** hoặc chi tiết booking).
3. Khách chỉ nhận được **số ô + mã mở ô** khi đã đủ tiền, đúng giờ, đã gán phòng, đã xem giấy tờ gốc (nếu bật) **và** thẻ đã sẵn sàng. Nếu khách đã sẵn sàng mà bạn chưa ghi thẻ, khách thấy "Đang chuẩn bị thẻ phòng" và bạn nhận cảnh báo 🚨 qua Telegram. Bấm **Đã ghi thẻ** là điện thoại khách tự cập nhật.
4. Đổi phòng hoặc đổi ngày sẽ tự bỏ trạng thái "Đã ghi thẻ", vì cần ghi lại thẻ.
5. Nên đổi mã ô sau mỗi lượt khách.

---

## 9. Đồng bộ booking (Booking.com, Agoda… qua channel manager)

**Cloudbeds (tự động hoàn toàn)**
1. Cloudbeds → *Settings → Apps & Integrations → API Credentials*: tạo API key có quyền đọc reservation.
2. **Cài đặt → Cloudbeds**:
   - Dán API key. *Property ID* để trống nếu chỉ có 1 khách sạn.
   - Đặt *Tự đồng bộ mỗi (phút)*, VD `10`.
   - Bấm **Đồng bộ ngay**.
3. Có địa chỉ https công khai thì bấm thêm **Đăng ký webhook** để booking mới/đổi/huỷ về ngay lập tức.
4. **Tên phòng trên Cloudbeds phải chứa số phòng** giống tab Phòng (VD `Room 102` hoặc `102`), thì hệ thống mới tự gán phòng. Nếu phòng bị trùng lịch hoặc không tìm thấy, booking vẫn được tạo nhưng chưa gán phòng, kèm ghi chú ⚠️.

Về hành vi đồng bộ:
- Booking mang mã OTA (VD mã Booking.com); nếu không có mã OTA thì mang mã `CB<số reservation>`. Khách tra cứu bằng mã OTA hoặc số reservation Cloudbeds đều được.
- Huỷ trên Cloudbeds thì tự huỷ ở đây, trừ khi khách đã nhận phòng.
- Không đổi phòng/ngày nhận của booking đã nhận phòng. Riêng **gia hạn** (ngày trả phòng lùi về sau) thì được cập nhật nếu phòng còn trống, để link của khách không hết hiệu lực giữa kỳ ở.
- Số tiền đã trả chỉ tăng, không giảm.

**ezCloud và phần mềm khác**

ezCloud chưa mở API công khai, nên dùng một trong hai cách:
- **Nhập CSV**: xuất danh sách đặt phòng ra Excel/CSV, rồi vào tab **Đặt phòng → Nhập booking từ file CSV**.
  - Nhận tiêu đề tiếng Việt hoặc tiếng Anh, ngày dạng `dd/mm/yyyy` hoặc `yyyy-mm-dd`, số tiền dạng `1.200.000`.
  - Nhập lại cùng file sẽ *cập nhật*, không tạo trùng. Cột trạng thái có chữ "huỷ/cancel" sẽ huỷ booking.
  - Có nút tải file mẫu.
- **Tự động qua Make.com (khuyên dùng)**: Gmail chuyển tiếp email booking (OTA / ezCloud) → Make Mailhook → AI trích dữ liệu → webhook bên dưới. Hướng dẫn từng bước + prompt AI có sẵn: [docs/make-ezcloud.md](docs/make-ezcloud.md).
  - ⚠️ Ai gửi được email lọt qua bộ lọc Gmail đều tạo được booking ghi là **đã thanh toán**. Hãy lọc theo đúng địa chỉ người gửi, giữ bật **Phải có người xem giấy tờ gốc**, và đối chiếu booking trả trước trên trang extranet của OTA.
- **Webhook JSON** (Make, Zapier, n8n, Google Apps Script…): gửi `POST` tới `https://<địa-chỉ>/api/integrations/bookings` với header `x-kd-secret: <khoá bí mật>` (hoặc `?key=<khoá>`). Xem/sao chép khoá trong Cài đặt.
  - Body là một booking, một mảng, `{"bookings": [...]}`, hoặc `{"data": "<văn bản AI trả về>"}`. Chấp nhận cả JSON bọc trong ```json … ```. Gửi `{"skip": true}` để bỏ qua.
  - Các trường: `code, guest_name, phone, email, check_in, check_out` (hoặc `nights`), `adults, children, room, room_type, total, paid, source, status, notes`.
  - Ngày nhận nhiều dạng: `2026-11-12`, `12/11/2026`, `12 Nov 2026`… `status` là `cancelled`/`huỷ` thì huỷ booking.
  - Không có `room` mà có `room_type` thì tự gán một phòng trống có **Loại** khớp (điền Loại ở tab Phòng).
  - Kết quả trả về có `checkin_link` của từng booking để gửi cho khách. Trả mã 422 nếu mọi booking đều lỗi.

---

## 10. Giới hạn hiện tại

- Thẻ từ vẫn ghi tay trên máy ghi thẻ (hãng khoá không có API mở). Hệ thống chỉ nhắc, theo dõi và giao mã hộp khoá.
- Kết nối Cloudbeds đã được kiểm thử với máy chủ giả lập theo tài liệu API v1.3. Lần đầu dùng tài khoản thật, hãy bấm **Đồng bộ ngay** và kiểm tra vài booking.
- ezCloud chỉ đồng bộ qua CSV hoặc qua email + Make (AI đọc email nên đôi khi có thể sai; kiểm tra tab Đặt phòng mỗi ngày).
- Chưa tự gửi khai báo lưu trú lên cổng công an (xem mục 5).
