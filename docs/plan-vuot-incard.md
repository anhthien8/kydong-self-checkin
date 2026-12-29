# Plan: làm tốt hơn InCard cho mảng lưu trú

Ngày lập: 23/12/2026. Nguồn: 5 trang incard.biz (trang chủ, AI Lễ tân, AI Self Check-in, AI hỗ trợ khai báo lưu trú, AI trả lời đánh giá), anychat.one, yupito.vn/giai-phap, hướng dẫn đăng nhập của cổng tbltkbtt.bocongan.gov.vn.

**Cập nhật vòng 2 (23/12/2026, soát lại 24/12/2026):** bạn chốt đồng bộ lịch bằng iCal cho Booking.com, Agoda, Airbnb, Traveloka, Expedia và kênh nội địa; giá cập nhật sau. Mình cho 12 nhóm tra cứu, mỗi nhóm có một lượt kiểm chứng độc lập mở lại nguồn; sau đó hai lượt soát đối chiếu plan này với dữ liệu. Kết quả đổi mục 4, 5, 7, 8 và thêm mục 4b, 9. Dữ liệu thô của vòng tra cứu (`research-ical-2026-12-23.json`) giữ riêng, không có trong repo công khai.

**Quyết định 30/12/2026:** Kỳ Đồng giữ channel manager để khoá lịch và đẩy giá (đường A ở mục 4b). iCal (GĐ 2a) để dành cho homestay, chưa làm cho tới khi có cơ sở homestay chạy thử. Cùng ngày, cho GĐ 0: Kỳ Đồng là công ty; chưa có tài khoản cổng khai báo; giấy tờ chọn cách có ảnh cho cả CCCD và hộ chiếu; trong lúc chờ trả lời pháp lý thì tạm có người xem giấy tờ gốc.

**Cách đọc nhãn:** "đã xác nhận" nghĩa là đọc được trên trang chính thức của kênh hoặc của cổng. "Chưa xác nhận" nghĩa là chưa có nguồn chính thức. **Chưa ý nào trong tài liệu này được thử trên tài khoản thật.**

**Từ dùng trong tài liệu:**
- OTA: kênh bán phòng trực tuyến (Booking.com, Agoda, Airbnb...).
- Extranet: trang quản lý của cơ sở trên từng kênh. Của Traveloka gọi là TERA.
- Channel manager: phần mềm trung gian tự cập nhật số phòng trống và giá lên các kênh. Cloudbeds và ezCms của ezCloud là loại này.
- PMS: phần mềm quản lý khách sạn.
- Tin mẫu ZBS: tin Zalo trả tiền, gửi theo số điện thoại.

**Kết luận chính của vòng 2:** iCal không có số lượng phòng, chỉ biết một phòng kín hay trống.
- Booking.com, Agoda và Expedia chỉ cho dùng iCal khi mỗi loại phòng có đúng 1 phòng. Booking.com và Expedia còn yêu cầu không nối channel manager; với Agoda điều này mới do nhà cung cấp phần mềm nói.
- Traveloka: không tìm thấy iCal trên trang công khai. Chưa đăng nhập TERA để kiểm.
- Go2Joy, Mytour, iVIVU, Klook: không thấy có iCal.
- Nên iCal hợp với homestay, villa, căn hộ. Nó không hợp với khách sạn bán nhiều phòng chung một loại phòng (Kỳ Đồng đi theo hướng channel manager, quyết định 30/12/2026), trừ khi đăng lại từng phòng riêng. Cách đăng lại mới chắc trên Booking.com; Agoda và Expedia phải thử thật.

## 1. InCard đang ở đâu

| Mảng | InCard có gì | Điểm yếu họ tự công bố |
|---|---|---|
| AI Lễ tân | Chat 24/7 trên Zalo, Messenger, web; trả lời theo dữ liệu phòng/giá đã duyệt; 3 mức kiểm soát (duyệt từng câu / tự làm trong phạm vi / chỉ soạn sẵn); yêu cầu trong phòng thành phiếu việc | Đang chạy thử ở 1 cơ sở (Weal Apartment, Đà Nẵng), chưa có số liệu |
| Self check-in | QR, 4 bước: tìm booking → quét hộ chiếu → nội quy → số phòng + mã hộp khoá; trang trong kỳ lưu trú; bảng việc; trả phòng + phụ thu | Chỉ hộp khoá mã. Gói Lite chỉ cho khách Việt, tối đa 100 lượt/tháng |
| Khai báo lưu trú | Chỉ quét giấy tờ, lưu dữ liệu có cấu trúc | **Không** điền, không xuất file, không nộp. "Đang phát triển" |
| Trả lời đánh giá | Chỉ là mô hình: AI soạn, người duyệt | **Chưa bán**, chưa có ngày |
| Thương mại | 990k (≤10 phòng, Lite) · 1,9tr (<20) · 2,9tr (20–50) · 4,9tr (51–100) mỗi tháng, chưa VAT | Cam kết tối thiểu 6 tháng, phải khảo sát trước, không có dùng thử |

Điều đáng học: giữ nguyên PMS, không cần app/kiosk, nói thẳng cái gì chưa có, AI không tự quyết việc tiền và khiếu nại.

### 1b. Yupito (yupito.vn/giai-phap) — bổ sung 23/12/2026

Yupito là PMS trọn gói: channel manager, khai báo công an, dọn phòng, QR phòng, folio, POS bếp. Nỗi đau họ bán, và mình xử lý thế nào:

| Nỗi đau Yupito nêu | Yupito làm | Mình làm |
|---|---|---|
| Trùng phòng giữa Booking, Agoda, Airbnb | Channel manager | Nhập và xuất lịch iCal cho phòng đăng riêng lẻ (GĐ 2a). **Không làm** tồn kho theo loại phòng, không đẩy giá; cơ sở cần hai thứ đó thì giữ hoặc mua channel manager (mục 4b) |
| Chép tay khai báo công an, sợ phạt | Lễ tân gõ form 1 lần, xuất Excel/XML | Khách tự quét hoặc chụp giấy tờ, hệ thống xuất file nhập thẳng vào cổng (GĐ 0). Chủ chỉ xác nhận vài trường giấy tờ không có |
| Khách phải xuống hỏi lễ tân | QR phòng: gọi đồ ăn, dọn phòng, taxi, giặt là; 5 ngôn ngữ | Trang trong kỳ lưu trú + phiếu việc (GĐ 1) |
| Không có bếp vẫn muốn bán đồ ăn | Nối quán gần đó, hoa hồng 15–20% | Menu quán đối tác trên trang trong kỳ lưu trú (GĐ 2) |
| Nhóm Zalo, bộ đàm dọn phòng | Nhân viên vào bằng SĐT, không cài app, bấm "Hoàn thành" | Link dọn phòng không cần cài, trạng thái phòng sạch/bẩn (GĐ 1) |
| Cãi nhau tiền lúc trả phòng | Folio gộp phòng + dịch vụ, khách xem qua QR | Bảng tiền gộp trên trang của khách (GĐ 2) |
| Hoá đơn điện tử | Viettel S-Invoice | Chưa làm. Xuất danh sách cho kế toán; hỏi kế toán trước |
| Mất 15–25% hoa hồng OTA | Form đặt phòng trên website | AI Lễ tân chốt phòng + VietQR cọc ngay trong chat (GĐ 1) |
| Sợ triển khai lâu, sợ mua thiết bị | Dùng ngay trong ngày, thử 7 ngày, hỗ trợ Zalo 15 phút | Thử 14 ngày, tự cài 30 phút (GĐ 4) |

Chỗ Yupito không có: check-in không lễ tân (họ vẫn cần lễ tân bấm "Check-in"), AI chat, đọc giấy tờ tự động, trả lời đánh giá. Mình giữ vị trí "lớp không lễ tân" đặt cạnh PMS, không biến thành PMS. Hai hệ quả phải nói rõ: cơ sở không có PMS (homestay) thì lịch trong hệ thống mình là lịch gốc cho các kênh iCal; cơ sở có PMS thì booking tạo ở hệ thống mình chưa tự đẩy ngược về PMS (mục 4b).

## 2. Mình đã có gì (Kỳ Đồng)

- Self check-in 3 màn hình, tiếng Việt/Anh, chụp CCCD hoặc hộ chiếu, một ô tick nội quy. **Giữ đúng 3 màn hình**, mọi thứ thêm vào không được tăng số màn.
- VietQR + SePay tự xác nhận tiền. InCard không nêu thanh toán tự động trong luồng.
- Thẻ từ + hộp khoá mã, hoặc mã cửa.
- Đồng bộ booking: Cloudbeds, ezCloud (webhook/Make).
- Trang chủ cơ sở "Cần làm ngay", gửi tin qua Zalo, xuất CSV khách.

Còn thiếu so với InCard: AI chat, trang trong kỳ lưu trú + phiếu việc, trả phòng, đọc giấy tờ tự động (hiện CSV để trống ngày sinh/quốc tịch/số giấy tờ).

## 3. Chỗ để thắng

1. **Khai báo lưu trú làm đến nơi.** InCard dừng ở quét. Mình đọc giấy tờ, xuất file đúng mẫu để nhập một lần, và nhắc hạn. Đây là nỗi đau lớn nhất của homestay không lễ tân.
2. **Thanh toán nằm trong luồng.** Đã có. Giữ làm điểm bán chính.
3. **Tự cài trong 30 phút, trả theo tháng, không cam kết.** Ngược hẳn mô hình khảo sát + 6 tháng.
4. **Chế độ theo mô hình lưu trú** (mục 5), InCard chỉ có một luồng chung.
5. **Bán được trả lời đánh giá trước họ**, bắt đầu từ Google.

## 4. Lộ trình

### Giai đoạn 0 — Khai báo lưu trú (khoảng 2 tuần công, làm trước)

**Điều kiện bắt đầu:** có file mẫu của cổng (câu 4 mục 8) và đã chốt cách lấy giấy tờ (câu 8). Phần khách nước ngoài chỉ bật sau khi có trả lời câu 10.

**Căn cứ (đã kiểm chứng trên bản sao văn bản ở cơ sở dữ liệu luật, chưa đối chiếu Công báo):**
- Một cổng duy nhất tbltkbtt.bocongan.gov.vn, chạy từ 21/5/2026, dùng cho cả khách Việt và khách nước ngoài. Khách nước ngoài theo Thông tư 87/2026/TT-BCA (hiệu lực 24/7/2026); khách Việt theo Luật Cư trú Điều 30 và Thông tư 116/2026.
- **Khách nước ngoài: khai trên cổng ngay khi khách đến.** Hạn 12 giờ (24 giờ ở vùng sâu, vùng xa) chỉ áp dụng cho phiếu giấy NA17.
- **Khách Việt: trước 23:00 ngày đến;** khách đến sau 23:00 thì trước 08:00 hôm sau. Một thông báo cho cả kỳ lưu trú, tối đa 30 ngày.
- Mức phạt theo NĐ 282/2025 (mức cá nhân, áp dụng cả cho hộ kinh doanh; công ty gấp đôi), tính theo số người chưa khai:

| Số người | Khách Việt (Điều 10) | Khách nước ngoài (Điều 21) |
|---|---|---|
| 1–3 | 2–4 triệu | 3–5 triệu |
| 4–8 | 4–8 triệu | 10–15 triệu |
| từ 9 | 8–12 triệu | 15–20 triệu |

Kỳ Đồng là công ty (trả lời 30/12/2026) nên mức áp dụng gấp đôi bảng trên.

**Việc làm:**
1. **Việc đầu tiên, cần bạn** (30/12/2026: Kỳ Đồng chưa có tài khoản, chủ cơ sở đăng ký trước)**:** đăng nhập cổng, tải file mẫu Excel, mẫu XML và tài liệu "hướng dẫn tích hợp API" trong menu của cổng. Chưa có mẫu chính thức thì chưa viết phần ghép cột. Nếu Kỳ Đồng chưa có tài khoản thì chủ cơ sở đăng ký trước.
2. Lấy thông tin giấy tờ **1 lần, do khách tự làm** ở màn hình 2, không thêm màn. Cách lấy phụ thuộc quyết định về dữ liệu cá nhân ở dưới.
3. Hỏi số người ở trên màn hình đã có; **mỗi người một giấy tờ**, vì phạt tính theo đầu người.
4. Các trường giấy tờ không có: thời gian dự kiến lưu trú và địa chỉ lưu trú điền sẵn từ booking; lý do lưu trú điền mặc định. Riêng **thời hạn được tạm trú** của khách nước ngoài không có trong booking, khách tự nhập ở màn hình 2 theo thị thực hoặc dấu nhập cảnh. Khách hoặc chủ xác nhận trước khi xuất file.
5. Đọc không chắc hoặc tên không khớp booking: không chặn khách, tạo việc "Kiểm tra giấy tờ" ở tab Hôm nay.
6. Xuất file Excel/XML đúng mẫu để nhập hàng loạt vào cổng (cổng nhận cả hai: đã xác nhận). Đây là sản phẩm đầu tiên.
7. Tab Hôm nay: khách nước ngoài hiện việc "Khai báo ngay"; khách Việt hiện "Khai báo trước 23:00" có đếm ngược. Mỗi hồ sơ theo dõi 3 trạng thái: chờ khai, đã nhận, bị từ chối. Nhắc cập nhật cổng khi khách trả sớm, gia hạn, đổi phòng (lấy từ phần hỏi đáp của cổng, chưa xem trong tài khoản thật).
8. Lưu sổ khách dạng chữ ít nhất 36 tháng (NĐ 96/2016 Điều 44.6). Ảnh giấy tờ, nếu có giữ, xoá sau số ngày bạn chốt (câu 12); câu đồng ý ghi rõ cả hai thời hạn.
9. **(Đã làm 30/12/2026)** Sửa README mục 5: đang chỉ chủ sang ứng dụng ASM (đã đóng ở TP.HCM từ 21/5/2026) và câu đồng ý còn dẫn Nghị định 13/2023; đổi sang Luật 91/2025 và Nghị định 356/2025.
10. Nộp đơn xin quyền dùng API trả lời đánh giá của Google bằng tài khoản Google Business Profile của Kỳ Đồng (cần bạn cấp quyền), để GĐ 3 không phải chờ.

**Nộp tự động qua API: chưa làm.** Cổng có API tích hợp cho phần mềm lưu trú (cổng tự nêu trong menu và trong thông báo bảo trì). Chi tiết mới chỉ có từ bản sao không chính thức; chưa biết tài khoản nào cũng dùng được hay phải xin duyệt, và phần mềm bên thứ ba giữ mật khẩu cổng của chủ có được phép không. Làm khi có tài liệu chính thức.

**Quyết định về dữ liệu cá nhân (phải chốt trước khi viết code, áp dụng ngay cho Kỳ Đồng chứ không đợi lúc bán):** ảnh CCCD là dữ liệu cá nhân nhạy cảm (NĐ 356/2025 Điều 4). **Đã chốt 30/12/2026: cách có ảnh cho cả CCCD và hộ chiếu**, nên các việc liệt kê ở "cách có ảnh" dưới đây là việc bắt buộc của GĐ 0.
- **Cách không ảnh (mình đề xuất cho CCCD):** điện thoại của khách tự quét mã QR trên thẻ, chỉ gửi về các trường chữ; ảnh không rời máy khách. Hộ chiếu theo cách này thì khách tự gõ. Nhẹ nhất về pháp lý cho phần giấy tờ, với điều kiện các trường chữ lưu trên máy chủ đặt tại Việt Nam (lưu trên đám mây của nhà cung cấp nước ngoài cũng bị tính là chuyển dữ liệu ra nước ngoài, NĐ 356/2025 Điều 17.1(a)). Không tốn tiền AI. *Đề xuất của mình, chưa thử trên thẻ thật và chưa có trong vòng tra cứu.*
- **Cách có ảnh:** nhận ảnh, gửi AI ở nước ngoài đọc. Phải có:
  - Ô đồng ý riêng, không tick sẵn, nói rõ là dữ liệu nhạy cảm. Nên nêu tên bên nhận ở nước ngoài (lượt kiểm chứng đọc từ NĐ 330/2026 Điều 56.2 trên bản sao, chưa có kết luận riêng).
  - Hợp đồng với bên xử lý trước khi gửi dữ liệu.
  - Hồ sơ đánh giá chuyển dữ liệu ra nước ngoài, nộp trong 60 ngày từ lần chuyển đầu.
  - Nếu Kỳ Đồng là hộ kinh doanh hoặc doanh nghiệp siêu nhỏ thì mất phần miễn giảm: phải lập thêm hồ sơ đánh giá tác động xử lý dữ liệu cá nhân trong 60 ngày từ lần xử lý đầu, và có người hoặc dịch vụ phụ trách bảo vệ dữ liệu (Luật 91/2025 Điều 21, 33.2).
- Chọn cách không ảnh **không** bỏ được câu hỏi chuyển dữ liệu ra nước ngoài: đường email OTA → Make đang chạy và AI chat (GĐ 1) cũng gửi tên, số điện thoại khách cho dịch vụ nước ngoài. Chưa rõ ngoại lệ "khách sạn" ở NĐ 356/2025 Điều 17.3(đ) có bao trùm không (câu 11).
- "Một ô tick nội quy" vẫn giữ cho nội quy. Nếu chọn cách có ảnh thì có thêm một ô đồng ý dữ liệu trên cùng màn hình.

**Câu hỏi pháp lý chặn, cần trả lời bằng văn bản từ công an phường hoặc luật sư:** Thông tư 116/2026 Điều 14.3.a (quy định cho khách Việt) và NĐ 96/2016 Điều 44 (mọi khách) buộc người đại diện cơ sở yêu cầu khách xuất trình giấy tờ và kiểm tra trước khi khách vào phòng. Báo đưa tin Công an TP.HCM (27/11/2026) yêu cầu xem hộ chiếu gốc, không dựa vào ảnh. Chưa ai xác nhận ảnh hoặc mã QR do khách tự gửi có đáp ứng không, cho cả khách Việt lẫn khách nước ngoài.
- Khách nước ngoài: chưa bật tự check-in cho tới khi có trả lời.
- Khách Việt: luồng tự chụp CCCD đang chạy ở Kỳ Đồng nằm trong chính câu hỏi này. **Đã chốt 30/12/2026: tạm có người xem giấy tờ gốc.** **Đã làm 30/12/2026:** cài đặt "Phải có người xem giấy tờ gốc trước khi giao phòng" (mặc định bật), việc và nút "Đã xem giấy tờ" ở tab Hôm nay, nút "Tôi đã tới khách sạn" trên trang của khách (báo Telegram). Tắt được trong Cài đặt khi có trả lời pháp lý.

**Nghiệm thu (theo lựa chọn ở câu 8):** nếu quét QR, lấy đủ các trường cần khai trên 20 CCCD thật; nếu AI đọc ảnh, đúng ≥ 95% số trường trên 20 CCCD + 10 hộ chiếu thật. Cả hai cách: file nhập được vào cổng không sửa tay.

### Giai đoạn 0b — Phần dự phòng (chỉ làm nếu cần)

Vòng 2 cho thấy extension trình duyệt không còn là đường chính:

- **Điền cổng khai báo bằng extension:** chỉ làm nếu nhập file Excel/XML trên tài khoản thật không dùng được. Nhập file đã bỏ được việc gõ lại.
- **Tên, số điện thoại, mã đặt chỗ, số tiền của booking:** dự kiến lấy từ đường email OTA → Make đã có sẵn trong hệ thống. Chưa kiểm tra email của từng OTA hiện có số điện thoại không và có ghép được vào booking iCal không; Agoda được báo là không chuyển thông tin liên hệ của khách.
- **Extension đọc trang quản lý OTA:** chỉ làm nếu đường email thiếu dữ liệu.
  - Airbnb, Expedia: không đụng, điều khoản cấm truy cập tự động.
  - Agoda: điều khoản nội dung công khai của Partner Hub cấm truy cập tự động; hợp đồng cơ sở nằm sau đăng nhập, chưa đọc.
  - Booking.com: điều khoản đối tác không nhắc tới bot, nhưng cấm chia sẻ đăng nhập và mọi việc ảnh hưởng tới extranet.
  - Traveloka, Trip.com: chưa tìm thấy điều khoản.
  - Chưa tìm thấy trường hợp bị khoá tài khoản nào.

### Giai đoạn 1 — AI Lễ tân (2 tuần)

- **Kho kiến thức**: dùng luôn bảng cài đặt hiện có + bảng FAQ mới (câu hỏi, trả lời, đã duyệt). Phòng trống đọc từ dữ liệu booking. **Giá đọc từ bảng giá do chủ nhập trong hệ thống** (theo loại phòng và ngày); hệ thống hiện chưa lưu giá phòng, phải làm thêm bảng này (câu 15). Chưa có giá thì AI không báo giá, chuyển người.
- **Kênh Zalo**: nối Zalo OA thẳng vào server qua OpenAPI. AnyChat **không có Zalo OA**; mục "Zalo" của họ là Zalo Bot, bản thử. Điều kiện: OA đã xác thực và gói Tăng trưởng (2,5 triệu/năm).
  - Qua API chỉ gửi được trong 7 ngày kể từ lần tương tác cuối của khách; 48 giờ đầu miễn phí.
  - Sau 7 ngày, gửi tự động phải dùng tin mẫu ZBS (khoảng 300đ mỗi số điện thoại, chưa VAT). Nhân viên vẫn gửi tay được từ OA Manager trong 365 ngày, tính vào hạn mức gói hoặc 55đ mỗi tin.
  - Zalo OA không đi qua AnyChat, nên chỗ duyệt câu trả lời và chuyển người cho Zalo phải chốt: màn hình hội thoại trong trang quản trị của mình (phải làm thêm) hoặc app Zalo OA Manager.
- **Kênh còn lại** (Messenger, Instagram, WhatsApp, chat trên web): AnyChat làm hộp thư chung và chuyển người, 9–19 USD/tháng. Họ có REST API và webhook (chưa rõ gói nào được dùng API): server mình nhận webhook → gọi AI → trả lời qua API.
- **Tin nhắn trên OTA**: Booking.com, Airbnb, Agoda chỉ mở API tin nhắn cho đối tác đã chứng nhận. Link check-in gửi qua mẫu tin hẹn giờ trong Extranet của Booking.com hoặc qua email (chưa thử).
- **Công cụ cho AI**: tra phòng trống + giá; tra booking theo mã + 4 số cuối điện thoại (cùng quy tắc với trang check-in, chỉ có mã thì không đọc ra thông tin booking); gửi link check-in; tạo phiếu việc; chuyển người.
- **3 mức kiểm soát** theo từng loại việc, có nút dừng. Luôn chuyển người: khiếu nại, hoàn tiền, đổi thanh toán, giấy tờ không khớp, an toàn.
- **Trang trong kỳ lưu trú**: chính link check-in của khách, thêm ô hỏi trợ lý và 4 nút (dọn phòng, báo sự cố, trả muộn, khác). Mỗi yêu cầu là một phiếu, hiện ở "Cần làm ngay" và bắn về nhóm Telegram/Zalo của cơ sở.
- **Dọn phòng**: phiếu dọn phòng mở bằng một link, nhân viên không cài app, bấm "Xong" → phòng chuyển sang sạch, tab Hôm nay biết phòng nào đón khách được.
- **Đặt trực tiếp**: khách hỏi phòng trong chat → AI báo giá từ bảng giá → gửi VietQR cọc → SePay xác nhận → tạo booking. Không qua OTA.
  - Cơ sở dùng channel manager (mục 4b, đường A): mỗi booking tạo trong hệ thống mình sinh một việc ở tab Hôm nay "Nhập booking này vào Cloudbeds/ezCloud để các kênh đóng phòng", vì chưa có đường đẩy tự động (câu 14). Thiếu bước này thì các kênh vẫn bán phòng đó.
- Nghiệm thu: bộ 50 câu hỏi thật của Kỳ Đồng, AI trả lời đúng hoặc chuyển người đúng ≥ 90%, 0 câu bịa giá.

### Giai đoạn 2 — Self check-in theo mô hình (2 tuần)

- Khách vãng lai không có booking: chọn phòng trống → trả tiền → nhận mã. Cơ sở đi đường A cũng sinh việc nhập vào channel manager như ở GĐ 1.
- Tính tiền theo giờ, tự cộng phụ thu quá giờ.
- Trả phòng trên điện thoại, xin trả muộn có giá sẵn, chủ duyệt một nút.
- Bảng tiền gộp (phòng + phụ thu + dịch vụ) khách xem được trên trang của mình trước khi trả phòng.
- Menu quán đối tác trên trang trong kỳ lưu trú: khách đặt, đơn bắn về quán và chủ. Chỉ làm khi có quán chịu nhận.
- Thêm tiếng Hàn, tiếng Trung.
- Khoá thông minh cấp mã theo thời gian lưu trú: chỉ làm khi có cơ sở dùng, chọn 1 hãng.
- Bán theo giờ trên phòng đang đăng OTA: iCal chỉ khoá được nguyên ngày, nên cần quy tắc riêng (ví dụ chỉ bán giờ khi đêm đó chưa có booking và đóng đêm đó trên OTA trước). Chưa thiết kế; chưa có quy tắc thì không bật bán theo giờ cho phòng đang đăng OTA.

### Giai đoạn 2a — Đồng bộ lịch iCal

**Trạng thái: hoãn** (quyết định 30/12/2026). Kỳ Đồng không dùng iCal; giai đoạn này chờ có cơ sở homestay chạy thử.

**Ước lượng:** bản thiết kế tính 5,5 ngày công, chưa cộng các sửa đổi sau lượt phản biện; mình ước khoảng 8 ngày. **Chỉ bắt đầu khi** đã chốt câu 3 và câu 9 ở mục 8 cho cơ sở homestay đó và đã thử thật trên tin đăng của họ.

**Dùng được cho:** phòng hoặc căn được đăng riêng lẻ, mỗi tin đăng một phòng. Tức là homestay, villa, căn hộ, hoặc khách sạn chịu đăng lại từng phòng (Booking.com: đã xác nhận, Booking.com tự nêu cách này là hợp lệ; Agoda: chưa xác nhận; Expedia: suy ra từ quy tắc tồn kho tối đa 1, chưa thử).

| Kênh | iCal | Điều kiện | Kênh tự kéo lịch | Mức chắc |
|---|---|---|---|---|
| Airbnb | Có, hai chiều | Mỗi phòng một tin đăng; link nhập phải kết thúc bằng `.ics` | 3 giờ, có nút Refresh | Đã xác nhận |
| Booking.com | Có, hai chiều | Tối đa 20 loại phòng, **mỗi loại đúng 1 phòng**, không nối channel manager | 2 giờ, có nút "Import now" | Điều kiện đã xác nhận; chưa rõ có nhận link từ tên miền của mình |
| Agoda | Có, hai chiều | Chỉ loại phòng có **đúng 1 phòng**; có thể bị tự tắt nếu loại đó thành nhiều phòng; không dùng chung với channel manager (theo Cloudbeds, AirHost; Agoda không ghi) | "Vài lần mỗi ngày", có nút Refresh | Điều kiện 1 phòng đã xác nhận; chưa rõ tài khoản loại khách sạn có mục Calendar connections và Agoda có nhận link của mình |
| Expedia | Có, hai chiều | Từng phòng tồn kho tối đa 1, không nối channel manager/PMS | 2,5 giờ; kết nối "kéo dài tối đa 12 tháng" | Đã xác nhận trên trợ giúp của Expedia; chưa thử ở tài khoản Việt Nam |
| Vrbo | Có | Chỗ ở riêng tư kiểu nhà nghỉ dưỡng; tin đăng phải quản lý bằng trang hoặc app chủ nhà của Vrbo | 30 phút | Cách đồng bộ đã xác nhận; chưa rõ chủ nhà ở Việt Nam đăng và nhận tiền qua Vrbo được không |
| tiket.com | Hạn chế | Chỉ villa, căn hộ nguyên căn đã dùng iCal trên OTA khác; tối đa 2 link nhập | — | Đã xác nhận |
| Trip.com | Chưa rõ | Chỉ hai trang của nhà cung cấp phần mềm nói có | — | Chưa xác nhận |
| Traveloka | Không thấy | Chỉ thấy API dành cho channel manager | — | Chỉ xem trang công khai, chưa đăng nhập TERA |
| Go2Joy, Klook | Không thấy | Quản lý bằng app, extranet hoặc API | — | Xem trang công khai; Go2Joy có tài liệu API đối tác |
| Mytour, iVIVU | Không thấy | — | — | Chỉ xem trang công khai, chưa xem được extranet |
| Luxstay, Vntrip | Bỏ | Không còn là kênh đặt phòng | — | Luxstay đã xác nhận |

**Cổng chặn trước khi viết code — thử thật vài ngày:** đặt một file lịch thử ở đúng tên miền và đường dẫn sẽ dùng, dán vào từng kênh, rồi ghi lại:
- Kênh có nhận link không; lịch rỗng thì sao.
- Bao lâu thì ngày bị khoá, và bao lâu thì mở lại khi sự kiện biến mất.
- File xuất của kênh chứa gì; mã sự kiện có ổn định qua hai lần tải cách nhau vài giờ không.
- Kênh có trả lại chính các ngày mình vừa khoá không.
- Booking đã tới ngày nhận phòng có còn nằm trong lịch của kênh không.
- Khi server mình tắt thì kênh giữ hay bỏ lịch cũ.

**Thiết kế (đã có một lượt phản biện trên code thật):**
- Một link nhập và một link xuất cho mỗi phòng trên mỗi kênh. Bảng mới `ical_feeds`; mỗi sự kiện thành một booking qua hàm nhập có sẵn.
- Kéo lịch 15 phút một lần. Link chỉ nhận https, đúng tên miền của kênh, không chuyển hướng, có giới hạn thời gian và dung lượng. Chỉ lưu các trường đã tách, không lưu nguyên văn.
- Link xuất `/ical/<mã ngẫu nhiên>.ics`: chỉ ghi "Reserved" và ngày, không có tên, số điện thoại, giá hay mã booking. Bỏ qua các booking đến từ chính kênh đó.
- **Bản đầu không tự huỷ.** Booking biến mất khỏi lịch của kênh thì gắn cờ và tạo việc ở tab Hôm nay; chủ tự huỷ. Không cấp mã cửa cho booking đang bị gắn cờ mà chưa bắt đầu ở. Cách xử lý khi booking biến mất đúng ngày đến chỉ chốt sau khi thử thật: nếu kênh bỏ kỳ ở khỏi lịch khi khách tới, quy tắc này sẽ khoá nhầm khách đang đến.
- Booking từ iCal không có tên, số điện thoại đầy đủ, số tiền. Riêng Airbnb có mã đặt chỗ và 4 số cuối điện thoại trong lịch, đủ để khách tự tìm booking mà chủ không phải nhập (đã xác nhận). Kênh khác: chủ mở form có sẵn điền mã đặt chỗ OTA, tên, số điện thoại, tiền, hoặc lấy từ đường email OTA → Make nếu ghép được (GĐ 0b). Cách khách tìm booking bằng mã + 4 số cuối giữ nguyên; **không** cho tìm chỉ bằng mã.
- Chưa nhập tiền thì chưa cấp mã cửa, trừ kênh thu tiền trước như Airbnb.
- Khi đã có link iCal, booking tạo trong hệ thống bắt buộc gán phòng, nếu không kênh vẫn bán tiếp.
- Cùng một đặt chỗ đến từ iCal và từ Make/Cloudbeds thì gộp khi trùng kênh + phòng + ngày. Có hơn một dòng khớp thì không tự gộp, tạo việc cho chủ.
- Chủ muốn khoá phòng bằng tay thì tạo một booking giữ chỗ trong hệ thống mình. Khoá tay trong app Airbnb không phân biệt được khi nhập (đã xác nhận); với Booking.com mới có báo cáo của lập trình viên, chờ thử thật.
- **Chống trùng:** sau mỗi booking tạo tại chỗ cho 48 giờ tới, tab Hôm nay hiện việc bấm "Import now" trên Booking.com, "Refresh" trên Airbnb và Agoda.
- Expedia: tab Hôm nay nhắc tạo lại kết nối lịch trước khi đủ 12 tháng, cho tới khi hiểu rõ giới hạn này.
- Kiểm thử: thêm bộ `node --test` chạy server trên thư mục dữ liệu tạm với một máy chủ OTA giả.

**Không bảo đảm được:** trùng phòng vẫn có thể xảy ra giữa hai lần kênh kéo lịch: 2 giờ với Booking.com, 2,5 giờ với Expedia, 3 giờ với Airbnb; Agoda chưa có con số. Độ trễ của cả chuỗi (kênh nguồn cập nhật file + 15 phút mình kéo + kênh đích nhập) chưa ai đo, có thể dài hơn. Với Booking.com, đặt trùng là xác nhận ngay: cơ sở phải tự lo chỗ ở tương đương cho khách và chịu chi phí; hoa hồng vẫn tính, trừ khi cơ sở mới đăng dưới 30 ngày hoặc có không quá 4 lần đặt trùng trong 12 tháng.

**Chưa có trong thiết kế:** villa bán vừa nguyên căn vừa từng phòng (đặt nguyên căn phải khoá mọi phòng và ngược lại).

### Giai đoạn 3 — Trả lời đánh giá (1 tuần)

- Sau trả phòng: hỏi 1–5 sao trên trang của khách (link check-in) hoặc qua Zalo OA. Zalo chỉ tự gửi được trong 7 ngày kể từ lần khách nhắn OA; ngoài ra phải dùng tin mẫu ZBS và cần số điện thoại. Khách OTA không có số điện thoại thì chỉ hỏi được trên trang của khách. 4–5 sao mời đánh giá Google; 1–3 sao thành phiếu việc cho chủ, không mời công khai.
- Google: kéo đánh giá về, AI soạn theo giọng cơ sở, người bấm duyệt mới đăng.
- Booking.com, Agoda: AI soạn, chủ sao chép và dán. Không tự đăng.
- Phàn nàn: chỉ soạn nháp sau khi chủ đánh dấu đã liên hệ khách.

### Giai đoạn 4 — Đóng gói bán (sau khi Kỳ Đồng chạy ổn 1 tháng)

- Trình cài đặt 30 phút: phòng → ngân hàng → khoá → FAQ → in QR.
- Mỗi cơ sở một bản cài riêng (thư mục dữ liệu riêng). Chưa làm đa khách hàng chung một CSDL cho tới khi có 3 cơ sở trả tiền.
- Giá gợi ý: theo tháng, không cam kết, thấp hơn InCard một bậc ở mỗi nhóm phòng; khai báo lưu trú nằm trong mọi gói.
- Dùng thử 14 ngày không cần thẻ (Yupito cho 7 ngày, InCard không cho). Hỗ trợ qua Zalo.

## 4b. Khoá lịch và giá: ba đường cho phòng cùng loại

Khách sạn bán nhiều phòng chung một loại phòng không bật được iCal trên Booking.com, Agoda, Expedia. Chủ chọn một trong ba:

| Đường | Làm gì | Được | Mất |
|---|---|---|---|
| **A. Giữ hoặc mua channel manager** (mình đề xuất cho khách sạn; **Kỳ Đồng chọn đường này, 30/12/2026**) | Channel manager khoá lịch và đẩy giá; hệ thống mình chỉ đọc booking từ nó. Kỳ Đồng đã có đường Cloudbeds và ezCloud | Khoá gần như tức thì, có cả giá, có Traveloka | Tốn phí hằng tháng. Booking tạo trong hệ thống mình (chat, vãng lai, theo giờ) chưa có đường đẩy ngược lại, phải nhập tay vào channel manager theo việc nhắc: ezCloud chưa có API công khai (chưa rõ có mở riêng cho đối tác không), kết nối Cloudbeds hiện chỉ đọc |
| **B. Đăng lại từng phòng thành một loại phòng riêng** rồi dùng iCal | Mỗi phòng một tin đăng trên mỗi kênh | Không tốn phí hằng tháng. Dùng được GĐ 2a trên Booking.com (đã xác nhận); Agoda và Expedia chưa chắc | Nếu đang nối channel manager thì phải ngắt nó trên Booking.com, Expedia (nhiều khả năng cả Agoda) cho các phòng đó, tức mất khoá lịch tức thì và đẩy giá. Chưa rõ đánh giá, thứ hạng và booking đang mở của tin đăng cũ sẽ ra sao. Agoda: tên phòng chọn từ danh sách có sẵn, chưa rõ có cho nhiều loại phòng trùng tên. Mỗi phòng một bảng giá trên mỗi kênh. Booking.com tối đa 20 loại phòng. Chậm ít nhất 2–3 giờ, Agoda chưa rõ. Không có Traveloka |
| **C. Sửa tồn kho bằng tay** | Hệ thống mình nhắc chủ vào từng extranet giảm số phòng sau mỗi booking. Việc nhắc này chưa nằm trong giai đoạn nào; nếu chọn C thì thêm vào GĐ 1 | Không đổi gì trên OTA | Phụ thuộc người bấm. Trên Agoda phải đóng phòng chứ không đặt số phòng về 0, vì Auto Top-up có thể tự mở bán lại; Agoda cũng có thể vẫn bán bằng tồn kho lấy từ đối tác như Booking.com (lượt kiểm chứng đọc từ trợ giúp của Agoda, chưa thử ở tài khoản thật) |

**Giá ("cập nhật giá sau"):** iCal không mang giá. Hiện tại giá sửa tay trên extranet hoặc app của từng kênh. Đường tự động về sau là thuê API của một channel manager có sẵn, không phải API trực tiếp của OTA: Booking.com đang tạm dừng nhận nhà cung cấp kết nối mới, Airbnb không nhận đối tác API mới, còn Agoda, Traveloka, Expedia chỉ cấp cho channel manager đã chứng nhận.

| Lựa chọn | Giá niêm yết | Ghi chú |
|---|---|---|
| Beds24 | 14,90 EUR/tháng + 3 EUR mỗi phòng + 0,65 EUR mỗi liên kết loại phòng–kênh. Lượt kiểm chứng tự tính khoảng 50 EUR/tháng cho 10 phòng, 2 loại phòng, 4 kênh | Rẻ hơn Channex cho 1–2 cơ sở đầu; API đặt được giá; không có môi trường thử |
| Channex | 130 USD/tháng + 7 USD mỗi khách sạn | Rẻ hơn từ khoảng 3–5 cơ sở (phép tính của lượt kiểm chứng, khác loại tiền); phải qua chứng nhận của Channex |
| ezCloud Advanced | 48.000đ, tính tối thiểu 20 phòng: ít nhất khoảng 960.000đ/tháng nếu đơn vị là mỗi phòng mỗi tháng (bảng giá chỉ ghi rõ đơn vị này cho gói Basic) | Có đồng bộ OTA qua ezCms; chưa có API công khai |

Lưu ý: nối channel manager thì **phải gỡ iCal** trên Booking.com và Expedia cho các phòng đó (quy tắc chính thức của hai kênh). Với Agoda và Airbnb, các nhà cung cấp phần mềm (AirHost, Cloudbeds, OwnerRez) cũng nói phải gỡ; chưa có nguồn chính thức. Nên coi bước "giá" là **thay thế** iCal chứ không cộng thêm, và phải chốt câu 9 trước khi làm GĐ 2a. Ngoại lệ chưa kiểm chứng: PriceLabs nói kết nối chỉ đẩy giá của họ vẫn chạy cùng iCal trên Booking.com. Chưa xác nhận: kết nối Agoda, Traveloka, Trip.com của Channex và Beds24 có chạy cho cơ sở ở Việt Nam không.

## 5. Khác biệt theo mô hình lưu trú

| Mô hình | Cần riêng | Khoá lịch | Giai đoạn |
|---|---|---|---|
| Homestay (ưu tiên) | Không lễ tân, không PMS; báo người dọn khi khách trả. Chưa xếp giai đoạn: nhiều căn nhiều địa chỉ, hướng dẫn tìm nhà có ảnh | iCal (GĐ 2a), hợp nhất với mô hình này; lịch trong hệ thống mình là lịch gốc | 0, 1, 2 (trả phòng), 2a |
| Khách sạn (ưu tiên) | Giữ PMS; thẻ từ; phiếu việc theo bộ phận; khách đoàn nhiều giấy tờ | Channel manager (mục 4b, đường A) | 0, 1 |
| Love hotel | Theo giờ, vãng lai, trả tiền trước, ít tiếp xúc. Chưa xếp giai đoạn: tin nhắn kín đáo | iCal không khoá được theo giờ. Go2Joy không có iCal, có API đối tác (tài liệu công khai; cần hợp đồng hợp tác và chứng nhận của Go2Joy). Theo phần lượt kiểm chứng đọc thêm, chưa kiểm lần hai: tồn kho tách theo giờ, qua đêm, theo ngày; họ đang tự làm PMS nên cũng là đối thủ. Chưa rõ họ có nhận nhà cung cấp nhỏ | 2 |
| Staycation, villa | Bán thêm (nhận sớm, trả muộn, BBQ, đồ ăn); nhóm đông. Chưa xếp giai đoạn: đặt cọc hư hại | iCal; thêm Vrbo nếu chủ nhà ở Việt Nam đăng được (chưa rõ); cần khoá phụ thuộc nếu bán cả nguyên căn lẫn từng phòng | 1, 2, 2a |

Khách theo giờ không qua đêm có phải thông báo lưu trú không: **luật chưa rõ**. Luật Cư trú Điều 30 nói "qua đêm"; NĐ 96/2016 Điều 44.4 nói cả theo giờ. Phải hỏi công an phường trước khi làm chế độ love hotel (câu 10).

## 6. Kỹ thuật

- Giữ nguyên: Node + Express + SQLite + JS thuần. Bảng mới: `faq`, `tickets`, `reviews`, bảng giá phòng (GĐ 1), `ical_feeds` (GĐ 2a). Thêm 1 file `ai.js`. Thư mục `extension/` chỉ tạo nếu phải làm GĐ 0b. Bộ đọc và ghi iCal tự viết, không thêm thư viện.
- AI: Claude API. Model nhỏ cho chat, model lớn hơn cho soạn trả lời đánh giá; AI chỉ đọc ảnh giấy tờ nếu câu 8 chọn cách có ảnh. Chốt model khi làm, đo chi phí thật trên Kỳ Đồng trước khi định giá.
- Thực thi: theo quy tắc phân model của bạn, mỗi giai đoạn giao cho Opus 5.5.

## 7. Rủi ro và việc phải kiểm tra trước khi làm

**Đã giải quyết ở vòng 2** (chi tiết ở các mục trên): AnyChat không có Zalo OA; cổng khai báo nhận file Excel và XML; hạn khai báo và bảng mức phạt; điều kiện iCal của từng kênh.

**Còn mở, xếp theo mức chặn:**
- **Kiểm tra giấy tờ gốc** (GĐ 0): chưa biết ảnh hoặc mã QR do khách tự gửi có đáp ứng nghĩa vụ kiểm tra giấy tờ trước khi vào phòng không. Chặn việc cho khách nước ngoài tự check-in; với khách Việt cũng chưa rõ, hỏi cùng lúc.
- **Dữ liệu cá nhân** (GĐ 0): đã chọn cách có ảnh (30/12/2026), nên phải có ô đồng ý riêng, hợp đồng với bên xử lý và hồ sơ nộp trong 60 ngày. Câu hỏi chuyển dữ liệu ra nước ngoài cũng đặt ra cho đường email OTA → Make đang chạy và cho AI chat. Chưa rõ: ngoại lệ "khách sạn" ở NĐ 356/2025 Điều 17.3(đ) bao trùm tới đâu; ảnh trang hộ chiếu có là dữ liệu nhạy cảm không; bán phần mềm này có biến mình thành "dịch vụ xử lý dữ liệu cá nhân" phải xin chứng nhận không (ảnh hưởng GĐ 4). Nên hỏi luật sư (câu 11).
- **Tài liệu chính thức của cổng** (GĐ 0): mẫu Excel/XML và tài liệu API chưa có trong tay; các cột hiện biết là từ bản sao không chính thức.
- **Bảng giá phòng** (GĐ 1): hệ thống chưa lưu giá. AI báo giá, đặt trực tiếp, vãng lai, tính giờ đều cần bảng này.
- **Booking tạo trong hệ thống mình không tự về channel manager** (GĐ 1, 2): phải nhập tay, nếu sót thì trùng phòng.
- ~~Cách Kỳ Đồng đang đăng phòng~~: không còn chặn, Kỳ Đồng đi đường A (quyết định 30/12/2026).
- **iCal chỉ biết qua thử thật**: kênh có mở lại ngày khi sự kiện biến mất không; Agoda và Booking.com có nhận link từ tên miền riêng không; file xuất của Booking.com, Agoda, Expedia chứa gì; kênh làm gì khi server mình tắt. README đang khuyên chạy sau Cloudflare Tunnel, mà có báo cáo Cloudflare chặn bộ nhập iCal.
- **Trùng phòng**: không loại bỏ được với iCal (xem GĐ 2a).
- **Bán theo giờ trên phòng đang đăng OTA** (GĐ 2): chưa có quy tắc.
- **Extension**: rủi ro điều khoản OTA và hỏng khi OTA đổi giao diện; giờ chỉ là phương án dự phòng (GĐ 0b).
- **Zalo**: booking từ iCal không có số điện thoại nên không gửi được tin mẫu ZBS cho khách OTA; giới hạn 8 tin trả lời miễn phí mỗi lượt tương tác lấy từ một trang Zalo không ghi ngày.
- **Lời hứa "tự cài 30 phút"** không bao gồm việc dán hai link cho mỗi phòng trên mỗi kênh, và càng không bao gồm việc đăng lại phòng.
- **Google**: API trả lời đánh giá phải xin duyệt quyền truy cập, có thể mất vài tuần (nhận định từ vòng 1, vòng 2 không tra cứu). Đã đưa thành việc 10 của GĐ 0.
- **AI nói sai giá**: giá chỉ đến từ bảng giá trong hệ thống; không có dữ liệu thì chuyển người.

## 8. Cần bạn quyết

Câu nào chặn giai đoạn nào: GĐ 0 còn chờ câu 4 (đăng ký tài khoản cổng, lấy file mẫu), câu 12 (số ngày giữ ảnh) và phần chưa trả lời của câu 10, 11; câu 8 đã trả lời 30/12/2026. GĐ 1 cần câu 2, 14, 15. GĐ 2 cần câu 3. GĐ 2a đang hoãn; khi làm lại cần câu 3 và 9 cho cơ sở homestay đó. Câu 7 và 13 đã trả lời 30/12/2026.

1. Mục tiêu là dùng cho Kỳ Đồng trước rồi mới bán, hay làm sản phẩm bán ngay? Plan này theo hướng đầu.
2. Khách nhắn nhiều nhất qua đâu: Zalo, Messenger hay tin nhắn trên OTA? Lưu ý: AI không nối được Zalo cá nhân và tin nhắn OTA. Muốn AI trả lời trên Zalo, Kỳ Đồng phải có Zalo OA đã xác thực và mua gói Tăng trưởng 2,5 triệu/năm: đã có OA xác thực chưa, và có chịu khoản này không?
3. Có cơ sở love hotel hoặc homestay nào sẵn sàng chạy thử không? Nếu chưa: lùi phần theo giờ, vãng lai của GĐ 2 và cả GĐ 2a; phần trả phòng và bảng tiền gộp của GĐ 2 vẫn làm cho Kỳ Đồng.
4. Kỳ Đồng đã có tài khoản trên tbltkbtt.bocongan.gov.vn chưa? Nếu có, gửi mình file mẫu Excel, mẫu XML, tài liệu hướng dẫn tích hợp API và ảnh chụp form thêm khách (che thông tin thật). Nếu chưa, chủ cơ sở đăng ký trước. **Trả lời 30/12/2026: chưa có.** Phần ghép cột và xuất file chờ tài khoản và file mẫu.
5. ~~Extension kéo booking từ kênh nào trước?~~ **Đã trả lời 23/12/2026** (iCal cho Booking.com, Agoda, Airbnb, Traveloka, Expedia và kênh nội địa; giá cập nhật sau), **nhưng vòng 2 cho thấy không làm được nguyên như vậy:** Traveloka và kênh nội địa không thấy có iCal; Booking.com, Agoda, Expedia chỉ cho loại phòng có đúng 1 phòng. Cần quyết lại ở câu 6, 7, 9.
6. ~~Kỳ Đồng đang đăng phòng thế nào?~~ **Không còn chặn** sau quyết định 30/12/2026. Còn cần một ý cho câu 14: các kênh của Kỳ Đồng đang nối qua Cloudbeds hay ezCloud?
7. ~~Với loại phòng có nhiều phòng: chọn đường A, B hay C ở mục 4b?~~ **Đã trả lời 30/12/2026:** Kỳ Đồng chọn đường A, giữ channel manager.
8. Giấy tờ, quyết riêng hai loại. **Trả lời 30/12/2026: chụp ảnh gửi AI đọc cho cả (a) và (b).**
   - (a) CCCD: khách tự quét mã QR trên thẻ, không gửi ảnh (mình đề xuất; chưa thử trên thẻ thật), hay chụp ảnh gửi AI đọc?
   - (b) Hộ chiếu: khách tự gõ các trường, hay chụp ảnh gửi AI ở nước ngoài đọc?
   - Chọn chụp ảnh ở câu nào thì phải làm thêm: ô đồng ý riêng, hợp đồng với bên xử lý, hồ sơ nộp trong 60 ngày (chi tiết ở GĐ 0).
9. "Cập nhật giá". Với Kỳ Đồng: giá sửa trong channel manager đang dùng, hệ thống mình không đẩy giá (suy ra từ quyết định 30/12/2026). Còn mở cho cơ sở homestay về sau:
   - (a) hệ thống tự đẩy giá lên các kênh: phải thuê channel manager (Beds24 khoảng 50 EUR/tháng) và nó thay thế iCal trên Booking.com, Expedia, nên phải chốt trước khi làm GĐ 2a; hay
   - (b) hệ thống chỉ nhắc, chủ vào từng kênh sửa tay: không tốn phí, giữ được iCal?
10. Bạn xin được trả lời bằng văn bản của công an phường (hoặc luật sư) cho hai câu này không?
    - (a) Khách tự quét mã QR trên CCCD hoặc tự chụp giấy tờ, không ai xem giấy tờ gốc, có đáp ứng nghĩa vụ kiểm tra giấy tờ trước khi khách vào phòng không. Hỏi riêng cho khách Việt và khách nước ngoài.
    - (b) Khách theo giờ không qua đêm có phải thông báo lưu trú không.
    - Trong lúc chờ: luồng tự check-in đang chạy ở Kỳ Đồng giữ nguyên, hay tạm có người xem giấy tờ gốc? **Trả lời 30/12/2026: tạm có người xem.**
11. Dữ liệu cá nhân: Kỳ Đồng đăng ký là hộ kinh doanh hay công ty? **Trả lời 30/12/2026: công ty.** Còn mở: bạn có thuê luật sư trả lời các câu ở mục 7 không? Đường email OTA → Make đang chạy: giữ nguyên trong lúc chờ, hay tạm tắt?
12. Nếu có giữ ảnh giấy tờ: giữ bao nhiêu ngày sau khi khách trả phòng?
13. ~~Nếu Kỳ Đồng không bật được iCal: bỏ GĐ 2a hay vẫn làm để bán sau?~~ **Đã trả lời 30/12/2026:** hoãn GĐ 2a tới khi có cơ sở homestay. Khi làm lại: thử thật trên tin đăng của cơ sở đó (cần ít nhất một phòng đăng riêng lẻ trên Airbnb, Booking.com, Agoda) và chốt ai dán link vào từng kênh.
14. Ở Kỳ Đồng, ai nhập lại booking do hệ thống mình tạo (chat, vãng lai) vào Cloudbeds/ezCloud, và nhập tay có chấp nhận được không?
15. Giá bán trực tiếp lấy theo đâu, và bạn có chịu nhập, giữ một bảng giá trong hệ thống mình (thêm một nơi phải sửa giá) không?

## 9. Nguồn chính của vòng 2

- Booking.com, điều kiện đồng bộ lịch: https://partner.booking.com/en-gb/help/rates-availability/extranet-calendar/how-synchronise-your-calendars-across-channels
- Booking.com tạm dừng nhận nhà cung cấp kết nối mới: https://connect.booking.com
- Agoda, kết nối lịch: https://partnerhub.agoda.com/how-do-i-connect-my-agoda-calendar-with-other-websites/
- Airbnb, đồng bộ lịch: https://www.airbnb.com/help/article/99
- Cổng khai báo, hướng dẫn đăng nhập: https://tbltkbtt.bocongan.gov.vn/HD%C4%90N_KBTT_CSLT.pdf
- AnyChat, danh sách kênh: https://anychat.one/product/channels
- Zalo OA, bảng giá gói: https://zalo.solutions/oa/pricing
- Các nguồn còn lại (Expedia, Traveloka, Go2Joy, văn bản luật, Beds24, Channex) nằm trong file dữ liệu thô (giữ riêng, không có trong repo), kèm kết luận xác nhận, bác bỏ hoặc chưa kiểm chứng được cho từng ý của lượt tra cứu. Các ý do lượt kiểm chứng tự thêm thì không có kết luận riêng; trong plan này chúng được ghi kèm chữ "chưa xác nhận" hoặc "lượt kiểm chứng đọc".
