# 001-basic-7.0

Dữ liệu **hư cấu**. Kiểm tra các điểm sau khi nhập:

- Hai vợ (`_SPOUSE_ORDER` 1 và 2) của cùng một người.
- Ngày mất ghi bằng niên hiệu **Gia Long 3** (trước 1800 không áp dụng, đây là ca 1804 để thử `_ERA`
  cùng ngày âm 2/1 ↔ dương 12/02/1804).
- Ngày sinh **tháng nhuận** (15 tháng 4 nhuận năm 2020 = 6/6/2020).
- Chi/phái là bản ghi riêng, tham chiếu bằng con trỏ.
- Ngày giỗ hằng năm (`_GIO`) không có năm.

Kết quả mong đợi (`expected`) sẽ được thêm ở Pha 1 cùng SDK.
