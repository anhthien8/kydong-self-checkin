# Nhận booking ezCloud / OTA tự động qua Make.com

ezCloud chưa có API công khai, nhưng mỗi booking mới, sửa hoặc huỷ đều có **email thông báo**: email Booking.com, Agoda… gửi thẳng cho khách sạn, hoặc email từ ezCloud/ezCms nếu bạn bật thông báo. Kịch bản Make dưới đây đọc các email đó, dùng AI để lấy dữ liệu, rồi đẩy vào hệ thống tự check-in:

```
Gmail (lọc & chuyển tiếp) → [1] Make Mailhook → [2] AI trích booking ra JSON → [3] HTTP POST vào hệ thống
                                                                               └→ (tuỳ chọn) gửi link check-in cho khách / báo lỗi
```

Hệ thống tự xử lý:
- **Booking mới**: tạo booking. Nếu email chỉ có *loại phòng*, hệ thống tự gán một phòng trống cùng loại.
- **Sửa booking**: cập nhật ngày, số khách, tiền… theo mã booking. Không tạo trùng.
- **Huỷ booking**: huỷ, trừ khi khách đã nhận phòng.
- **Email không phải booking** (quảng cáo, tin nhắn khách…): bỏ qua.

> Thời gian cài đặt khoảng 20–30 phút. Cần tài khoản Make (gói Free dùng thử được) và Gmail của khách sạn.

---

## Bước 0 — Chuẩn bị trong hệ thống

1. **Tab Phòng**: điền cột **Loại** cho từng phòng, đặt tên giống hoặc gần giống tên loại phòng trên OTA. VD phòng 301 có Loại `Deluxe Double`, khớp với email "Deluxe Double Room". Không điền Loại thì hệ thống không tự gán phòng được.
2. **Cài đặt → 🔗 Nhận booking từ hệ thống khác**: lấy **địa chỉ webhook** và **khoá bí mật** (nút *Hiện* / *Sao chép*).
   - Địa chỉ phải là https công khai (xem README mục 2), ví dụ `https://checkin.example.com/api/integrations/bookings`.
   - Giữ kín khoá bí mật. Ai có khoá đều tạo được booking. Bị lộ thì bấm **Đổi khoá** rồi dán khoá mới vào Make.

## Bước 1 — Make: tạo Mailhook (nhận email)

1. Vào make.com → **Create a new scenario**.
2. Thêm module **Webhooks → Custom mailhook** → **Create a mailhook**, đặt tên `KyDong booking email`.
3. Make cấp một địa chỉ dạng `abc123...@hook.eu2.make.com`. Sao chép lại.
4. Bấm **Run once** để Make chờ email đầu tiên. Bước sau cần dùng.

## Bước 2 — Gmail: tự chuyển tiếp email booking sang Mailhook

1. Gmail → ⚙️ **Xem tất cả chế độ cài đặt** → tab **Chuyển tiếp và POP/IMAP** → **Thêm địa chỉ chuyển tiếp** → dán địa chỉ mailhook.
2. Gmail gửi một email xác nhận tới mailhook. Trong Make, mở kết quả của module Mailhook (bong bóng số 1), tìm **mã xác nhận** hoặc **đường link xác nhận** trong phần *Text*.
   - Có mã thì nhập mã vào Gmail.
   - Có link thì mở link.
3. Tạo bộ lọc: ô tìm kiếm Gmail → biểu tượng ☰ (tuỳ chọn tìm kiếm) → ô **Từ** nhập:
   ```
   booking.com OR agoda.com OR expedia OR traveloka OR trip.com OR ezcloud OR ezcms
   ```
   - Có thể thêm ô **Tiêu đề**: `booking OR reservation OR đặt phòng OR huỷ OR hủy OR cancel`. Thêm vào thì đỡ tốn lượt Make.
   - Bấm **Tạo bộ lọc** → tick **Chuyển tiếp tới:** địa chỉ mailhook → **Tạo bộ lọc**.

> ⚠️ **Bộ lọc Gmail không phải là xác thực.** Ai gửi được email lọt qua bộ lọc đều tạo được booking ghi là *đã thanh toán*. Vì vậy:
> - Ở ô **Từ**, thay các từ khoá trên bằng **đúng địa chỉ người gửi** bạn thấy trong email booking thật.
> - Giữ bật **Cài đặt → Phải có người xem giấy tờ gốc trước khi giao phòng**.
> - Đối chiếu booking trả trước với trang extranet của OTA trước khi giao phòng.

> Booking vừa về qua email OTA vừa qua email ezCloud cũng không sao: cùng mã booking thì hệ thống chỉ *cập nhật*, không tạo trùng. Chỉ cần AI lấy đúng **mã của OTA** (xem prompt bên dưới).

## Bước 3 — Make: thêm module AI trích dữ liệu

Bấm dấu **+** sau Mailhook và chọn một trong hai:

- **Anthropic Claude → Simple Text Prompt**: không cần tài khoản Anthropic, trừ credit của Make. Chọn model **Claude Haiku 5.5**: rẻ, nhanh, đủ dùng.
- **Anthropic Claude → Create a Prompt** (dùng API key Anthropic riêng), hoặc **OpenAI → Create a Completion**: dùng khi bạn đã có tài khoản.

Dán prompt sau vào ô Prompt/Message. Phần trong `{{ }}` là chỗ **map** dữ liệu: xoá chữ đó đi rồi bấm chọn trường tương ứng của module Mailhook (Subject, Sender, Text). Riêng `{{formatDate(now; "YYYY-MM-DD")}}` thì gõ đúng như vậy.

```
Bạn là bộ trích xuất dữ liệu đặt phòng cho Khách sạn Kỳ Đồng (Việt Nam).
Hôm nay là {{formatDate(now; "YYYY-MM-DD")}}.

Đọc email dưới đây.
- Nếu email KHÔNG phải là xác nhận đặt phòng mới, thay đổi đặt phòng, hoặc huỷ đặt phòng: chỉ trả về {"skip": true}
- Ngược lại: chỉ trả về JSON, không giải thích, không markdown, theo mẫu:
{
  "code": "mã đặt phòng của OTA (Booking.com/Agoda/Expedia...), nếu không có thì mã của ezCloud — BẮT BUỘC",
  "guest_name": "họ tên khách",
  "phone": "số điện thoại nếu có, không có thì để trống",
  "email": "email khách nếu có",
  "check_in": "YYYY-MM-DD",
  "check_out": "YYYY-MM-DD",
  "adults": 2,
  "children": 0,
  "room_type": "tên loại phòng đúng như trong email",
  "room": "số phòng nếu email có ghi, không có thì để trống",
  "total": 0,
  "paid": 0,
  "source": "Booking.com | Agoda | Expedia | Traveloka | Trip.com | ezCloud | ...",
  "status": "new | modified | cancelled",
  "notes": "yêu cầu đặc biệt, giờ đến dự kiến (ngắn gọn)"
}
Quy tắc:
- total = tổng tiền phòng bằng VND, chỉ ghi số (VD 1200000). Nếu email ghi ngoại tệ thì ghi số đó và nêu đơn vị ở notes.
- paid = số tiền khách ĐÃ trả trước cho OTA/khách sạn. Nếu OTA đã thu hộ toàn bộ (Agoda prepaid, "Payments by Booking.com", Expedia Collect...) thì paid = total. Khách trả tại khách sạn thì paid = 0.
- Năm không ghi rõ thì chọn năm gần nhất tính từ hôm nay trở đi.
- Email đặt NHIỀU phòng: trả về mảng JSON, mỗi phòng một đối tượng. Phòng đầu giữ nguyên code, các phòng sau thêm hậu tố chữ cái viết liền "B", "C"... (không dùng dấu gạch hay số). Chia đều total và paid cho các phòng.

Tiêu đề: {{1.subject}}
Người gửi: {{1.sender.address}}
Nội dung:
{{1.text}}
```

> Email chỉ có HTML (phần Text trống) thì map `{{1.html}}` thay cho `{{1.text}}`.
> Hệ thống tự hiểu cả khi AI bọc JSON trong ```json … ```, ghi ngày kiểu "12 Nov 2026", hay ghi số đêm (`nights`) thay cho `check_out`.

## Bước 4 — Make: HTTP gửi vào hệ thống

Thêm module **HTTP → Make a request**:

| Ô | Giá trị |
|---|---|
| URL | địa chỉ webhook ở Bước 0, VD `https://checkin.example.com/api/integrations/bookings` |
| Method | `POST` |
| Headers | Name `x-kd-secret`, Value = **khoá bí mật** |
| Body type / Body content type | **Raw** (hoặc *Custom*) |
| Content type | `text/plain` (khuyên dùng: Make không kiểm tra JSON, hệ thống tự đọc) |
| Request content / Body | map **kết quả** của module AI (trường *Text* / *Result* / *Content*) |
| Parse response | **Yes** |
| Evaluate all states as errors | **No** (để lỗi được xử lý ở Bước 5, scenario không bị dừng) |

> Cách khác: thay header bằng `?key=<khoá>` ở cuối URL. Đừng chụp màn hình hay chia sẻ URL đó.

Hệ thống trả về, ví dụ:

```json
{
  "summary": { "created": 1, "updated": 0, "cancelled": 0, "unchanged": 0, "skipped": 0, "error": 0 },
  "results": [
    { "action": "created", "code": "4589123377", "message": "...", "checkin_link": "https://.../checkin/?code=4589123377" }
  ]
}
```

| Mã HTTP | Ý nghĩa |
|---|---|
| 200 | Thành công, hoặc email bị bỏ qua (`{"skip": true}`) |
| 401 | Sai khoá bí mật |
| 400 | AI không trả ra JSON đọc được |
| 422 | Có JSON nhưng mọi booking đều lỗi (thiếu tên, ngày sai, mã trùng…). Xem `results[].message` |

## Bước 5 (tuỳ chọn) — Báo lỗi & gửi link check-in cho khách

Sau module HTTP, thêm **Router** với 2 nhánh:

1. **Báo lỗi**: filter `Status code` ≥ `400`, rồi dùng **Gmail → Send an email** (hoặc **Telegram Bot → Send a Text Message**) gửi cho chính bạn. Nội dung gồm tiêu đề email gốc và `Data` của HTTP, để bạn nhập tay booking đó.
2. **Gửi link cho khách**: filter `Status code` = `200` **và** `results[1].action` = `created` **và** email khách tồn tại. Rồi **Gmail → Send an email** tới email khách:
   > Kính gửi {{guest_name}}, trước khi đến Khách sạn Kỳ Đồng, vui lòng mở link sau để khai báo thông tin và thanh toán (nếu có): {{results[1].checkin_link}}. Khi đến, vui lòng đưa giấy tờ gốc (CCCD/hộ chiếu) cho nhân viên xem để nhận phòng.

   Địa chỉ ẩn danh của Booking.com (`...@guest.booking.com`) vẫn nhận được email, **với điều kiện** bạn gửi từ đúng email đã đăng ký trên Extranet.

## Bước 6 — Thử & bật

1. Bấm **Run once**, rồi tự chuyển tiếp một email booking cũ (còn hạn, chưa qua ngày trả phòng) tới địa chỉ mailhook.
2. Xem từng bong bóng: AI ra JSON đúng chưa, HTTP trả `created` chưa.
3. Vào tab **Đặt phòng** trong trang quản trị và kiểm tra booking, phòng được gán, ghi chú (⚠️ nếu cần xử lý tay).
4. Bật **Scheduling: ON** (Immediately). Từ giờ email nào khớp bộ lọc Gmail cũng tự chạy.

## Chi phí & lưu ý

- Mỗi email tốn khoảng 3 thao tác Make (Mailhook + AI + HTTP), cộng credit theo số token nếu dùng *Simple Text Prompt*. Lọc Gmail càng chặt càng đỡ tốn.
- AI có thể đọc sai, nhất là email lạ. Mọi booking tự tạo đều có ghi chú nguồn, nên kiểm tra nhanh tab Đặt phòng mỗi ngày.
- Khách chưa có số điện thoại: trên trang check-in khách vẫn xác minh được bằng **mã booking + họ tên đầy đủ**.
- Email chỉ báo "bạn có booking mới, đăng nhập để xem" mà không có ngày/tên thì hệ thống trả 422 → nhánh báo lỗi nhắc bạn nhập tay.
- Nếu dùng **Cloudbeds** thì không cần kịch bản này: dùng kết nối Cloudbeds có sẵn (README mục 9).
