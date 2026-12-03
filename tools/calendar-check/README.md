# calendar-check

Kiểm tra chéo bảng quy đổi âm → dương cho mùng 1 Tết từng năm. `lunar_indep.py` là bản cài đặt
độc lập thuật toán thiên văn (Meeus, theo cách trình bày của Hồ Ngọc Đức), không dùng bảng tra.

```
python3 -I lunar_indep.py tet.json
```

`tet.json`: `{"1200": "1200-01-18", ...}` — ngày dương của mùng 1 Tết mỗi năm do thư viện cần kiểm tra
cung cấp; chuỗi trước 15/10/1582 được đọc là lịch **Julian**. Kết quả in số năm trùng với múi giờ GMT+7 và GMT+8.

Kết quả đợt đầu (03/12/2026) xem `spec/SPEC.md` §6.4 và §13.
Giấy phép: MIT.
