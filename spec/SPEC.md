# Đặc tả GEDCOM-VN — bản nháp 0.1

> **Trạng thái: nháp, chưa ổn định.** Mọi tag, tên trường và quy ước có thể đổi
> cho đến khi phát hành 1.0. Đây là phần mở rộng của GEDCOM, **không phải** chuẩn
> chính thức của GEDCOM hay FamilySearch. Giấy phép tài liệu: CC0 1.0.

Từ khoá MUST / SHOULD / MAY theo nghĩa của RFC 2119.

## 1. Mục tiêu và phạm vi

GEDCOM-VN cho phép một dòng họ xuất toàn bộ gia phả thành một tệp và nhập vào phần
mềm khác mà không mất những thông tin riêng của gia phả Việt Nam: ngày âm lịch,
đời thứ, chi/phái, tên tự/hiệu/thụy, thứ tự vợ, mộ phần và tro cốt, ngày giỗ, di sản.

Trong phạm vi v1: người, gia đình, tên, ngày (dương lịch, âm lịch, niên hiệu, ngày trước 1800),
chi/phái, nguồn trích dẫn, mộ phần & tro cốt, sự kiện & giỗ, di sản & văn hoá, ẩn người còn sống.

Ngoài phạm vi v1 (có thể thêm ở bản sau): phòng trưng bày ảnh, quỹ dòng họ, bài viết,
miếu hiệu và niên đại trị vì của vua chúa, liên kết thông gia giữa các dòng họ (chỉ giữ ở dạng chuỗi, xem §11).

Không nằm trong chuẩn: giao thức mạng, xác thực, đồng bộ thời gian thực. GEDCOM-VN chỉ là **định dạng tệp**.

## 2. Hai lớp

| Lớp | Tệp | Nội dung | Ai cần |
|---|---|---|---|
| 1 | `.ged` | người, gia đình, tên, ngày, chi/phái, nguồn | mọi phần mềm |
| 2 | `.gpvn` (zip) | `tree.ged` + `extension.json` + `media/` + `manifest.json` | phần mềm muốn mang đủ dữ liệu |

- Tệp `.ged` hợp lệ MUST đọc được độc lập, không cần lớp 2.
- Phần mềm chỉ hỗ trợ lớp 1 MUST bỏ qua `extension.json` và `media/` mà không báo lỗi.
- Mọi thứ lớp 2 tham chiếu người/gia đình bằng **UID** (§4) lấy từ `tree.ged`.

## 3. Hồ sơ phiên bản GEDCOM

Writer MUST cho chọn một trong hai hồ sơ; Reader MUST đọc cả hai.

| | Hồ sơ **7.0** (mặc định) | Hồ sơ **5.5.1** (đường lùi) |
|---|---|---|
| `HEAD.GEDC.VERS` | `7.0` | `5.5.1` (kèm `FORM LINEAGE-LINKED`, `CHAR UTF-8`) |
| Định danh ổn định | tag chuẩn `UID` | tag `_UID` (không chuẩn nhưng phổ biến) |
| Khai báo tag mở rộng | `HEAD.SCHMA.TAG` (§12) | không có; chỉ cần `HEAD._GEDCOMVN` |
| Cụm ghi chú ngày | `PHRASE` dưới `DATE` | `NOTE` dưới `DATE` |
| `PEDI` | `ADOPTED`, `BIRTH`, `FOSTER`… (chữ hoa) | `adopted`, `birth`, `foster`… (chữ thường) |
| Ẩn riêng tư | `RESN PRIVACY` | `RESN PRIVACY` |

Mã hoá luôn là **UTF-8**. Ngắt dòng `LF` hoặc `CRLF` đều được, Reader MUST chịu cả hai.

Dấu hiệu nhận biết: tệp GEDCOM-VN MUST có `HEAD._GEDCOMVN` mang số phiên bản chuẩn:

```
0 HEAD
1 _GEDCOMVN 0.1
```

## 4. Định danh

- Mỗi `INDI`, `FAM`, và mỗi bản ghi `_BRANCH` MUST có một UID dạng UUID (RFC 4122).
- Giá trị UID **không đổi** giữa các lần xuất của cùng một dữ liệu; đó là cơ sở để nhập lại
  mà không nhân đôi người.
- Con trỏ `@I1@`, `@F1@` chỉ có ý nghĩa trong một tệp, KHÔNG dùng làm định danh bền.
- Khi nhập, Reader NÊN so UID với dữ liệu hiện có và cho người dùng chọn: bỏ qua / cập nhật / tạo mới.
- Hai tệp từ hai nguồn khác nhau có thể cùng mô tả một người nhưng khác UID. Chuẩn này **không**
  giải bài toán gộp hai nguồn; phần mềm tự phát hiện trùng.

## 5. Tên

Dùng cấu trúc `NAME` chuẩn:

```
1 NAME /Nguyễn/ Văn Tổ
2 GIVN Văn Tổ
2 SURN Nguyễn
```

- `SURN` là **họ**; `GIVN` là **tên đệm + tên**. Dấu gạch chéo bao họ, họ có thể đứng đầu
  (thứ tự tự nhiên của tên Việt) hoặc cuối; Reader MUST chấp nhận cả hai.
- Tên có dấu giữ nguyên Unicode, dạng chuẩn hoá NFC.

Tag mở rộng (mức 1 dưới `INDI`), tất cả MAY lặp lại khi một người có nhiều tên:

| Tag | Nghĩa | Ví dụ |
|---|---|---|
| `_COURTESY` | tên tự | `Hy Văn` |
| `_NICKNAME` | hiệu / biệt danh / tên thường gọi | `Cả Lộc` |
| `_POSTHUMOUS` | tên thụy (đặt sau khi mất) | `Văn Trinh` |

> Câu hỏi mở §13-3: có tách "hiệu" khỏi "biệt danh" thành hai tag riêng hay không.

## 6. Ngày tháng

### 6.1 Dương lịch (`DATE` chuẩn)

- `DATE` MUST là dương lịch (proleptic Gregorian) trừ khi có chỉ định lịch khác bằng
  escape chuẩn (`@#DJULIAN@`).
- Độ chính xác bằng cách bỏ bớt thành phần: `15 JUN 1920`, `JUN 1920`, `1920`.
- Độ chắc chắn dùng từ khoá chuẩn: `ABT` (khoảng), `BEF` (trước), `AFT` (sau), `BET … AND …`.
- Ngày dương lịch là bản mà phần mềm bất kỳ cũng hiểu; **không bao giờ bỏ** dù đã có âm lịch,
  trừ khi thật sự không biết.

### 6.2 Âm lịch (`_LUNAR`)

Đặt dưới sự kiện (`BIRT`, `DEAT`, `MARR`, `BURI`…), song song với `DATE`:

```
1 BIRT
2 DATE 6 JUN 2020
2 _LUNAR
3 YEAR 2020
3 MONTH 4
3 DAY 15
3 LEAP Y
```

| Tag | Giá trị | Ghi chú |
|---|---|---|
| `YEAR` | số nguyên | năm âm lịch |
| `MONTH` | 1–12 | |
| `DAY` | 1–30 | |
| `LEAP` | `Y` hoặc vắng | `Y` = tháng nhuận. Vắng = không nhuận |

Quy tắc:
- Cả `YEAR`, `MONTH`, `DAY` đều là tuỳ chọn; ghi được thiếu (chỉ năm, hoặc năm + tháng).
- Reader MUST NOT tự suy âm lịch từ dương lịch rồi ghi đè. Nếu có cả hai và chúng **lệch nhau**
  theo bảng quy đổi của Reader, Reader NÊN giữ cả hai và đánh dấu để người dùng xem.
- Ngày giỗ hằng năm (không có năm) dùng tag riêng ở mức `INDI`:

```
1 _GIO
2 MONTH 11
2 DAY 3
2 LEAP Y
```

- Phần mềm tự suy âm/dương khi hiển thị phải nêu **nguồn quy đổi** (thư viện, phiên bản).
  Lịch Việt Nam dùng múi giờ GMT+7 và lệch lịch Trung Quốc một ngày ở vài thời điểm mỗi năm;
  quy ước của chuẩn là **lịch Việt Nam (GMT+7)**.

### 6.3 Can chi (tuỳ chọn)

`_CANCHI` dưới `_LUNAR` ghi can chi của năm khi nguồn gốc có ghi, ví dụ `Kỷ Dậu`. Chỉ để lưu lại
nguyên văn tài liệu gốc; Reader MUST NOT dựa vào nó để tính ngày.

### 6.4 Niên hiệu và ngày trước 1800

Tài liệu cổ thường chỉ ghi niên hiệu, không có năm dương lịch. Cho phép ghi nguyên văn:

```
1 DEAT
2 DATE 12 FEB 1804
3 PHRASE Gia Long năm thứ 3
2 _ERA
3 NAME Gia Long
3 YEAR 3
2 _LUNAR
3 YEAR 1804
3 MONTH 1
3 DAY 2
```

(`PHRASE` chỉ có ở hồ sơ 7.0.)

- `_ERA`: `NAME` tên niên hiệu, `YEAR` năm thứ mấy của niên hiệu đó. Không bắt buộc có `DATE`.
- Khi Writer đã quy đổi niên hiệu ra dương lịch, nên ghi `DATE` kèm `ABT` nếu quy đổi dựa trên suy luận.
- Hồ sơ 5.5.1 không có `PHRASE`: đặt nguyên văn vào `NOTE` dưới `DATE`.
- Ngày trước 1582 ghi theo proleptic Gregorian. Ngày sau cải lịch dùng Gregorian thường.
  *(Xem §13-1: cần xác minh bảng quy đổi trước 1800 dùng lịch nào.)*
- Nhà cung cấp dữ liệu lịch sử SHOULD kèm nguồn trích dẫn (§9) cho từng ngày chưa chắc chắn.

## 7. Gia đình và quan hệ

Dùng `FAM`/`HUSB`/`WIFE`/`CHIL`/`FAMC`/`FAMS` chuẩn.

Mở rộng dưới `FAM`:

| Tag | Giá trị | Nghĩa |
|---|---|---|
| `_SPOUSE_ORDER` | số nguyên ≥ 1 | thứ tự của gia đình này trong các gia đình của cùng một người (vợ cả = 1, thứ = 2…) |
| `_UNION` | `marriage` \| `remarriage` \| `other` | loại quan hệ vợ chồng |

Dưới `INDI`:

| Tag | Nghĩa |
|---|---|
| `_BIRTH_ORDER` | thứ tự sinh trong gia đình gốc (số nguyên ≥ 1) |
| `FAMC` + `PEDI` | `BIRTH` cho con đẻ; `ADOPTED` cho con nuôi / thừa tự |

Một người có thể có hai `FAMC`: một `PEDI BIRTH` và một `PEDI ADOPTED`.
`_SPOUSE_ORDER` thiếu thì Reader dùng thứ tự xuất hiện trong tệp.

## 8. Đời thứ, chi/phái, thuỷ tổ

Dưới `INDI`:

| Tag | Giá trị | Nghĩa |
|---|---|---|
| `_GEN` | số nguyên ≥ 1 | đời thứ mấy kể từ Thuỷ tổ (theo cách tính của dòng họ) |
| `_ROOT` | `Y` | người là Thuỷ tổ. Mỗi tệp NÊN có tối đa một |
| `_BRANCH` | con trỏ `@B1@` | chi/phái của người |

Bản ghi mức 0:

```
0 @B1@ _BRANCH
1 UID 1b9d6bcd-bbfd-4b2d-9b5d-ab8dfbbd4bed
1 NAME Chi 2
1 _HOUSE Nhà thờ họ Nguyễn, thôn Đông
1 _HEAD @I3@
1 NOTE …
```

`_HOUSE` là nhà thờ họ của chi; `_HEAD` là trưởng chi. Với tệp cũ, `_BRANCH` mức 1 có thể là
chuỗi tên thay vì con trỏ; Reader MUST chấp nhận (§11).

## 9. Nguồn trích dẫn

Dùng `SOUR` chuẩn (bản ghi mức 0 + `SOUR @S1@` kèm `PAGE`, `DATA`, `QUAY` ở sự kiện).
Mở rộng: `_CONF` dưới trích dẫn, giá trị `confirmed` | `single_source` | `disputed` | `legendary`
để nói độ tin cậy của một khẳng định.

## 10. Chức tước, địa chỉ, ghi chú

- Chức tước: `TITL` chuẩn dưới `INDI`; thời gian giữ chức dùng `DATE FROM … TO …`.
- Nơi sinh, nơi mất, nơi an táng: `PLAC` chuẩn. Tên địa danh ghi theo **tên gọi tại thời điểm nhập liệu**,
  chỉ là chuỗi văn bản; chuẩn KHÔNG quy định bảng mã tỉnh/xã vì địa giới hành chính đã đổi nhiều lần.
- Ghi chú: `NOTE` văn bản thuần. Định dạng đậm/nghiêng nếu cần đưa vào `extension.json`.
- Mộ phần: `BURI` ở lớp 1 chỉ mang `PLAC` (và `DATE` nếu có). Chi tiết đầy đủ ở §14.

## 11. Tên tag cũ (tương thích ngược)

Reader MUST nhận các tag dưới đây (do các phiên bản trước của một số phần mềm đã ghi ra) và
đổi sang tag chuẩn khi nhập. Writer MUST NOT ghi dạng cũ.

| Tag cũ | Thay bằng |
|---|---|
| `_LUNAR_BIRTH` (mức 1) | `_LUNAR` dưới `BIRT` |
| `_LUNAR_DEATH` (mức 1) | `_LUNAR` dưới `DEAT` |
| `_BRANCH <chuỗi tên>` | `_BRANCH @B…@` |
| `_INLAW` | giữ nguyên là chuỗi, không tạo liên kết; xem ghi chú |

`_INLAW` mô tả liên kết thông gia sang dòng họ khác. Vì dòng họ kia có thể không tồn tại ở nơi nhập,
Reader giữ nguyên nội dung dưới dạng ghi chú và không tái tạo liên kết.

## 12. Khai báo tag mở rộng

Hồ sơ 7.0 MUST khai báo mọi tag `_` dùng trong tệp ở `HEAD.SCHMA`:

```
1 SCHMA
2 TAG _GIO https://github.com/hkthao/gedcom-vn/blob/main/spec/SPEC.md#6-ngày-tháng
```

URI trỏ về tài liệu này. Danh sách đầy đủ tag v0.1: `_GEDCOMVN`, `_COURTESY`, `_NICKNAME`,
`_POSTHUMOUS`, `_GEN`, `_ROOT`, `_BRANCH`, `_HOUSE`, `_HEAD`, `_BIRTH_ORDER`, `_SPOUSE_ORDER`,
`_UNION`, `_LUNAR`, `_CANCHI`, `_ERA`, `_GIO`, `_CONF`, `_CLAN`.
Phần mềm khác thêm tag riêng MUST dùng tiền tố `_` kèm tên không trùng danh sách trên.

`_CLAN` dưới `HEAD` mô tả dòng họ: `NAME` (tên dòng họ), `NOTE` (mô tả).

## 13. Câu hỏi còn mở (cần xác minh trước khi phát hành 0.2)

1. **Lịch trước 1800.** Bảng quy đổi âm → dương cho giai đoạn cổ dùng lịch nào, Gregorian
   proleptic hay Julian trước 1582? Cần đối chiếu với một nguồn độc lập (ví dụ bảng của Hồ Ngọc Đức)
   trên ít nhất 20 ngày mẫu rải từ 1200 đến 1800.
2. **`LEAP` khi thiếu `MONTH`.** Có hợp lệ ghi `LEAP Y` mà không có `MONTH` hay không (nên cấm).
3. **Tách hiệu và biệt danh** thành hai tag (§5).
4. **Thứ tự vợ** khi nhiều gia đình có cùng `_SPOUSE_ORDER` (dữ liệu bẩn): Reader nên làm gì.
5. **Tên Hán Nôm.** Có cho phép `NAME` thứ hai với `TYPE OTHER` ghi chữ Hán / Nôm hay cần tag riêng (`_HANNOM`).
6. **Người nhiều họ / con nuôi đổi họ**: ghi thế nào để không mất họ gốc.

## 14. Lớp 2: gói `.gpvn` và `extension.json`

> Mục này mô tả hình dạng dữ liệu. Bản JSON Schema chính thức sẽ nằm ở `spec/schema/` ở Pha 1.

### 14.1 Cấu trúc gói

```
manifest.json
tree.ged
extension.json
media/<uid>.<ext>
```

`manifest.json`:

```json
{
  "gedcomVn": "0.1",
  "profile": "7.0",
  "generator": { "name": "tên phần mềm", "version": "x.y.z" },
  "createdAt": "2026-12-03T00:00:00Z",
  "redactedLiving": false,
  "files": [{ "path": "tree.ged", "sha256": "…" }]
}
```

Đường dẫn trong gói MUST là tương đối, dùng `/`, và MUST NOT chứa `..` hay bắt đầu bằng `/`
(Reader MUST từ chối để tránh ghi ra ngoài thư mục đích).

### 14.2 `extension.json`

```json
{
  "gedcomVn": "0.1",
  "restingPlaces": [],
  "events": [],
  "heritage": []
}
```

Khoá chưa biết MUST bị bỏ qua. Mỗi mục có `uid` (UUID). Người được tham chiếu bằng `personUid`
khớp `UID` trong `tree.ged`.

**`restingPlaces[]`** (mộ phần & tro cốt)

| Trường | Kiểu | Ghi chú |
|---|---|---|
| `uid` | uuid | |
| `kind` | `grave` \| `ashes_temple` \| `columbarium` \| `scattered` \| `other` | mộ chôn / gửi chùa / nhà lưu tro, tháp họ / rải tro |
| `name` | string? | nhãn, ví dụ "Mộ cụ Tổ" |
| `locationName`, `locationDetail` | string? | nghĩa trang hoặc chùa; lô–hàng–số hoặc ngăn/kệ |
| `address` | string? | chuỗi tự do |
| `latitude`, `longitude` | number? | WGS84 |
| `orientation` | string? | hướng mộ |
| `status` | `existing` \| `relocated` \| `lost` | |
| `builtYear` | int? | |
| `material`, `notes` | string? | |
| `cemetery` | `{name, address?, latitude?, longitude?, notes?}`? | nghĩa trang dùng chung |
| `occupants[]` | `{personUid, note?}` | một nơi gắn nhiều người (mộ đôi, tháp họ) |
| `relocations[]` | `{fromLabel?, movedOn?, note?}` | lịch sử cải táng |
| `photos[]` | `{path, caption?, sort}` | `path` trong `media/` |

**`events[]`** (sự kiện, giỗ, tảo mộ)

| Trường | Kiểu | Ghi chú |
|---|---|---|
| `uid` | uuid | |
| `type` | `custom` \| `reunion` \| `memorial` \| `tomb_visit` | |
| `title` | string | |
| `solarDate` | `YYYY-MM-DD`? | |
| `lunar` | `{year?, month, day, leap}`? | |
| `isYearly` | bool | lặp hằng năm theo âm lịch |
| `relatedPersonUid`, `restingPlaceUid` | uuid? | |
| `notes` | string? | |

**`heritage[]`** (di sản & văn hoá)

| Trường | Kiểu | Ghi chú |
|---|---|---|
| `uid` | uuid | |
| `category` | `place` \| `custom` \| `story` \| `artifact` | địa điểm / phong tục / câu chuyện / hiện vật |
| `status` | `active` \| `draft` \| `archived` | |
| `title`, `summary`, `body` | string | |
| `builtYear` | int? | |
| `locationName`, `address` | string? | |
| `latitude`, `longitude` | number? | |
| `people[]` | `{personUid, roleNote?}` | |
| `media[]` | `{kind, path?, externalUrl?, caption?, durationSec?, sort}` | `kind` = `photo` \| `audio` \| `video` |

Mã tỉnh/xã KHÔNG nằm trong chuẩn: chỉ ghi tên địa danh dạng chuỗi (§10).

## 15. Người còn sống và riêng tư

- Mỗi `INDI` còn sống MUST được nhận biết; cách khuyến nghị: không có `DEAT`, hoặc `DEAT` rỗng.
- Writer MUST cung cấp tuỳ chọn **ẩn người còn sống**. Khi bật:
  - giữ cấu trúc cây (quan hệ, UID), thay `NAME` bằng chuỗi trung tính (`Người còn sống`);
  - bỏ `DATE`, `_LUNAR`, `_GIO`, `PLAC`, `NOTE`, `SOUR`, ảnh, và mọi tag định danh khác;
  - đặt `RESN PRIVACY` trên bản ghi;
  - `manifest.redactedLiving` = `true`.
- Reader MUST tôn trọng `RESN PRIVACY` khi hiển thị công khai.
- Ngoại lệ: người dùng có thể chọn giữ **chỉ năm sinh**.

## 16. Phiên bản

Số phiên bản chuẩn dạng `MAJOR.MINOR`:
- Thêm tag hoặc trường tuỳ chọn → tăng MINOR; Reader cũ MUST bỏ qua mà không lỗi.
- Đổi nghĩa hoặc bỏ tag → tăng MAJOR.
- Trước 1.0, MINOR có thể phá tương thích; mỗi bản nháp ghi rõ trong `CHANGELOG.md`.

## 17. Tuân thủ

- **Writer**: ghi `HEAD._GEDCOMVN`, UID cho mọi `INDI`/`FAM`/`_BRANCH`, ngày dương lịch kèm âm lịch
  khi có, không ghi tag cũ (§11), có tuỳ chọn ẩn người sống.
- **Reader**: đọc cả hai hồ sơ (§3), chấp nhận tag cũ, bỏ qua tag và khoá lạ, không suy ghi đè
  ngày âm/dương, từ chối đường dẫn nguy hiểm trong gói (§14.1).
- Bộ tệp mẫu kiểm tra tuân thủ nằm ở `fixtures/`.
