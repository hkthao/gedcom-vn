# external

Tệp **không phải GEDCOM-VN**, mô phỏng những gì phần mềm khác xuất ra, để thử độ chịu tải của bộ đọc.

- `gramps-style-5.5.1.ged`: **viết tay**, bắt chước định dạng Gramps (`@I0000@`, bản ghi `NOTE`/`SOUR`/`SUBM`
  riêng, `CHAN`, `CONC`/`CONT`, `DATE ABT/BET/BEF`, lịch Julian). Không phải tệp xuất thật. Khi có tệp xuất
  thật từ Gramps/MyHeritage/FamilySearch (đã ẩn danh) thì thay hoặc thêm vào đây.

Kỳ vọng: `parseGedcom` đọc được, không lỗi cú pháp; `validateGedcom` KHÔNG báo hợp lệ (vì thiếu
`_GEDCOMVN` và UID) nhưng cũng không báo con trỏ treo hay lỗi cú pháp.
