# 001-basic-7.0

Dữ liệu **hư cấu**. Kiểm tra các điểm sau khi nhập:

- Hai vợ (`_SPOUSE_ORDER` 1 và 2) của cùng một người.
- Ngày mất ghi kèm niên hiệu **Gia Long 3** (`_ERA`), ngày âm 2/1 ↔ dương 12/02/1804.
  Chưa phải ca trước 1800; fixture trước 1800 sẽ thêm sau khi đối chiếu bảng quy đổi (SPEC §13-1).
- Ngày sinh **tháng nhuận** (15 tháng 4 nhuận năm 2020 = 6/6/2020).
- Chi/phái là bản ghi riêng, tham chiếu bằng con trỏ.
- Ngày giỗ hằng năm (`_GIO`) không có năm.

Kết quả mong đợi (`expected`) sẽ được thêm ở Pha 1 cùng SDK.
