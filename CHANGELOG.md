# Changelog

## 0.1 (nháp)
- Bản nháp đặc tả đầu tiên (`spec/SPEC.md`) và tệp mẫu `fixtures/valid/001-basic-7.0.ged`.
- §6.4: ngày trước 15/10/1582 dùng lịch Julian (phải ghi rõ lịch); ngày dương suy từ âm lịch trước 1800 chỉ là ước chừng. Kết quả kiểm chứng chéo ở §13-1; thêm `tools/calendar-check/`.
- Thêm JSON Schema `spec/schema/{extension,manifest}.schema.json`, fixture hợp lệ/không hợp lệ cho lớp 2 và `tools/check-schema`.
- Sự kiện và cải táng có thêm `calendar` (gregorian/julian); `isYearly` bắt buộc có `lunar.month/day`.
- SDK TypeScript bản đầu (`sdk/ts`): `parseGedcom`, `validateGedcom`; fixture lớp 1: `003-julian-pre-1582`, `004-profile-5.5.1`, và 9 tệp `invalid/1xx-*.ged` kèm `*.expect.json`.
- Thêm `fixtures/external/gramps-style-5.5.1.ged` (viết tay, mô phỏng Gramps) và test độ chịu tải của bộ đọc.
- SDK: `serializeGedcom` (7.0 và 5.5.1) và `readGedcomVn` (đọc về mô hình, sinh UID khi thiếu, đọc tag cũ); test round-trip.
- SPEC §18: danh mục tag mở rộng có neo `#_TÊN`; URI trong `SCHMA` trỏ tới neo này.
- SDK: gói `.gpvn` (`writeGpvn`/`readGpvn`, ZIP tự viết không phụ thuộc), kiểm tham chiếu liên tệp, `redactLiving`/`redactExtension`, `RESN PRIVACY`. 74 test, gồm kiểm thử tấn công ZIP (zip-slip, bom giải nén, CRC, mã hoá, trùng tên).
- SPEC §14.1: quy tắc an toàn khi đọc gói.
