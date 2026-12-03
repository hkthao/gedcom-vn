# GEDCOM-VN

Chuẩn mở để lưu và trao đổi **gia phả Việt Nam**: mở rộng GEDCOM với những thứ
gia phả Việt cần mà GEDCOM chưa có — ngày âm lịch, đời thứ, chi/phái, tên húy/tự/hiệu/thụy,
thứ tự vợ, mộ phần & tro cốt, ngày giỗ, di sản. Kèm SDK nhẹ cho nhà phát triển.

*An open extension of GEDCOM for Vietnamese genealogy, with a lightweight SDK.*

> **Trạng thái: bản nháp, chưa có phiên bản phát hành.** Đây là phần mở rộng của
> GEDCOM, **không phải** chuẩn chính thức của GEDCOM hay FamilySearch.

## Vì sao

Mỗi phần mềm gia phả ghi dữ liệu một kiểu, nên dòng họ đã mất hàng tháng nhập liệu
vào một phần mềm thì khó chuyển sang phần mềm khác. GEDCOM-VN muốn dữ liệu xuất ra
một tệp và mở được ở bất kỳ phần mềm nào hỗ trợ chuẩn, không mất thông tin.

## Thiết kế (dự kiến)

- **Lớp 1: tệp `.ged`** theo GEDCOM 7.0 (xuất được cả 5.5.1), thêm tag mở rộng khai báo
  qua `SCHMA`. Phần mềm cũ bỏ qua tag lạ nên tệp vẫn nhập được.
- **Lớp 2: gói `.gpvn`** (zip): `tree.ged` + `extension.json` (mộ phần, sự kiện/giỗ, di sản)
  + `media/` + `manifest.json`.
- **SDK TypeScript** không phụ thuộc thư viện ngoài, cùng bộ tệp mẫu kiểm tra tuân thủ.

## Cấu trúc

| Thư mục | Nội dung |
|---|---|
| `spec/` | Bản đặc tả |
| `sdk/` | SDK |
| `fixtures/` | Tệp mẫu hợp lệ / không hợp lệ để kiểm tra tuân thủ |

## Giấy phép

- Đặc tả, tài liệu, tệp mẫu (`spec/`, `fixtures/`): **CC0 1.0**, xem `LICENSE-SPEC`.
- Mã nguồn SDK (`sdk/`): **MIT**, xem `LICENSE`.

## Đóng góp

Đang ở giai đoạn soạn nháp, mọi ý kiến đều quý: mở Issue hoặc Discussion để trao đổi
về trường dữ liệu, cách ghi ngày âm lịch, hay nhu cầu của ứng dụng bạn đang làm.
