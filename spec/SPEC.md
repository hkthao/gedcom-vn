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

> Câu hỏi mở §13-4: có tách "hiệu" khỏi "biệt danh" thành hai tag riêng hay không.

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
- **Ngày trước 15/10/1582 dùng lịch Julian.** Các bảng quy đổi âm → dương phổ biến (kể cả bảng của Hồ Ngọc Đức)
  trả về ngày Julian cho giai đoạn này. Writer MUST ghi rõ lịch: hồ sơ 7.0 `DATE JULIAN 18 JAN 1200`,
  hồ sơ 5.5.1 `DATE @#DJULIAN@ 18 JAN 1200`. Reader lưu vào hệ thống dùng Gregorian thuần (ví dụ cột `date` của
  PostgreSQL) MUST đổi Julian → Gregorian (chênh 7–9 ngày ở thế kỷ 13–16).
- **Ngày trước 1800 quy đổi từ âm lịch chỉ là ước chừng.** Kiểm chứng chéo (§13-1) cho thấy khoảng 12% năm
  có Tết lệch giữa hai nguồn: lệch 1 ngày hoặc lệch cả một tháng (do khác cách đặt tháng nhuận). Vì vậy:
  - Writer SHOULD coi `_LUNAR` là nguồn gốc và ghi `DATE` dương lịch chỉ ở mức **năm** (hoặc `ABT` kèm ngày)
    khi ngày dương được suy ra từ âm lịch;
  - Reader MUST NOT tự đổi `DATE` dương trước 1800 thành ngày âm để hiển thị thay cho `_LUNAR` đã có.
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
2 TAG _GIO https://github.com/hkthao/gedcom-vn/blob/main/spec/SPEC.md#_GIO
```

URI trỏ về neo `#_TÊN` của tag trong tài liệu này (§18). Danh sách đầy đủ tag v0.1: `_GEDCOMVN`, `_COURTESY`, `_NICKNAME`,
`_POSTHUMOUS`, `_GEN`, `_ROOT`, `_BRANCH`, `_HOUSE`, `_HEAD`, `_BIRTH_ORDER`, `_SPOUSE_ORDER`,
`_UNION`, `_LUNAR`, `_CANCHI`, `_ERA`, `_GIO`, `_CONF`, `_CLAN`.
Phần mềm khác thêm tag riêng MUST dùng tiền tố `_` kèm tên không trùng danh sách trên.

`_CLAN` dưới `HEAD` mô tả dòng họ: `NAME` (tên dòng họ), `NOTE` (mô tả).

## 13. Câu hỏi còn mở (cần xác minh trước khi phát hành 0.2)

1. **Lịch trước 1800 — đã kiểm chứng một phần (03/12/2026), còn mở.** So bản tính thiên văn độc lập
   (`tools/calendar-check/`) với bảng của một thư viện phổ biến trên 600 mùng 1 Tết (1200–1799):
   - 528 năm trùng khớp ngày; 46 năm lệch +1 ngày; 1 năm lệch −1; **25 năm lệch cả tháng** (29–30 ngày,
     khác chỗ đặt tháng nhuận). Lệch tập trung ở thế kỷ 13 (32/100 năm), sau đó 3–13/100 mỗi thế kỷ.
   - Ngày dương của thư viện trước 15/10/1582 là **lịch Julian** (đã xác nhận bằng đối chiếu).
   - Chưa có nguồn thứ ba để biết bên nào đúng. Cần đối chiếu với lịch sử có ghi chép (ví dụ ngày được
     chép trong sử cũ) trước khi gỡ cảnh báo ở §6.4.
2. **Múi giờ của lịch.** Lịch Việt thời xưa dựa theo lịch Trung Hoa; quy ước hiện đại GMT+7 (Hà Nội).
   Trong 600 năm mẫu, GMT+7 và GMT+8 cho Tết khác nhau ở 26 năm. Chuẩn hiện ghi GMT+7 (§6.2); cần nguồn
   về thời điểm chuyển đổi từng giai đoạn trước khi áp dụng cho ngày thế kỷ 20 trở về trước.
3. **`LEAP` khi thiếu `MONTH`.** Có hợp lệ ghi `LEAP Y` mà không có `MONTH` hay không (nên cấm).
4. **Tách hiệu và biệt danh** thành hai tag (§5).
5. **Thứ tự vợ** khi nhiều gia đình có cùng `_SPOUSE_ORDER` (dữ liệu bẩn): Reader nên làm gì.
6. **Tên Hán Nôm.** Có cho phép `NAME` thứ hai với `TYPE OTHER` ghi chữ Hán / Nôm hay cần tag riêng (`_HANNOM`).
7. **Người nhiều họ / con nuôi đổi họ**: ghi thế nào để không mất họ gốc.

## 14. Lớp 2: gói `.gpvn` và `extension.json`

> JSON Schema (draft 2020-12) là bản chính thức, nằm ở `spec/schema/extension.schema.json` và
> `spec/schema/manifest.schema.json`. Bảng dưới là bản đọc cho người; nếu hai bên lệch nhau thì schema thắng.
> Kiểm tra bằng `tools/check-schema` (chạy với `fixtures/valid` và `fixtures/invalid`).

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

Đường dẫn trong gói MUST là tương đối, dùng `/`, và MUST NOT chứa `..`, đoạn rỗng hoặc `.`, `\`, `:`,
ký tự điều khiển, hay bắt đầu bằng `/` (Reader MUST từ chối cả gói để tránh ghi ra ngoài thư mục đích).

Gói là tệp ZIP thường. Khuyến nghị chặt chẽ cho Reader vì gói là dữ liệu từ nguồn không tin cậy:
- Chỉ cần hỗ trợ phương thức `store` và `deflate`; MUST từ chối mục mã hoá và ZIP64.
- MUST kiểm CRC-32 từng mục và SHA-256 theo `manifest.files`; lệch checksum là lỗi.
- MUST ép giới hạn khi **giải nén thực tế**, không chỉ tin kích thước khai báo (chống bom giải nén), và giới hạn
  số mục, dung lượng từng mục, tổng dung lượng. Giá trị mặc định của SDK: 10 000 mục, 64 MiB/mục, 512 MiB tổng.
- MUST từ chối tên mục trùng nhau.
- `tree.ged` và `manifest.json` là bắt buộc; `extension.json` tuỳ chọn.
- Mọi `personUid` / `restingPlaceUid` trong `extension.json` MUST tồn tại; mọi `path` MUST bắt đầu bằng `media/`
  và MUST có trong gói. Tệp trong `media/` không được tham chiếu chỉ là cảnh báo.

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
| `relocations[]` | `{fromLabel?, movedOn?, calendar?, note?}` | lịch sử cải táng; `movedOn` dạng `YYYY-MM-DD` |
| `photos[]` | `{path, caption?, sort?}` | `path` bắt đầu bằng `media/`, không chứa `..` hay `\` |

**`events[]`** (sự kiện, giỗ, tảo mộ)

| Trường | Kiểu | Ghi chú |
|---|---|---|
| `uid` | uuid | |
| `type` | `custom` \| `reunion` \| `memorial` \| `tomb_visit` | |
| `title` | string | |
| `solarDate` | `YYYY-MM-DD`? | |
| `calendar` | `gregorian` \| `julian`? | lịch của `solarDate`; mặc định `gregorian`; ngày trước 15/10/1582 nên là `julian` (§6.4) |
| `lunar` | `{year?, month?, day?, leap?}`? | `leap` chỉ hợp lệ khi có `month`. Nếu `isYearly` = true thì BẮT BUỘC có `month` và `day` |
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
| `sections[]` | `{heading, body}` | nội dung nhiều đoạn; rỗng thì dùng `body` |
| `media[]` | `{kind, path?, externalUrl?, caption?, durationSec?, sort?}` | `kind` = `photo` \| `audio` \| `video`; phải có `path` hoặc `externalUrl` (http/https) |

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

## 18. Danh mục tag mở rộng

Mỗi tag có một neo (`#_TÊN`) để dùng làm URI trong `HEAD.SCHMA` (§12).

| Tag | Nằm dưới | Ý nghĩa |
|---|---|---|
| <a id="_GEDCOMVN"></a>`_GEDCOMVN` | HEAD | Số phiên bản chuẩn của tệp (§3) |
| <a id="_CLAN"></a>`_CLAN` | HEAD | Thông tin dòng họ: NAME, NOTE (§12) |
| <a id="_COURTESY"></a>`_COURTESY` | INDI | Tên tự (§5) |
| <a id="_NICKNAME"></a>`_NICKNAME` | INDI | Hiệu / biệt danh (§5) |
| <a id="_POSTHUMOUS"></a>`_POSTHUMOUS` | INDI | Tên thụy (§5) |
| <a id="_GEN"></a>`_GEN` | INDI | Đời thứ (§8) |
| <a id="_ROOT"></a>`_ROOT` | INDI | Thuỷ tổ (§8) |
| <a id="_BRANCH"></a>`_BRANCH` | INDI / bản ghi mức 0 | Chi/phái (§8) |
| <a id="_HOUSE"></a>`_HOUSE` | _BRANCH | Nhà thờ họ của chi (§8) |
| <a id="_HEAD"></a>`_HEAD` | _BRANCH | Trưởng chi (§8) |
| <a id="_BIRTH_ORDER"></a>`_BIRTH_ORDER` | INDI | Thứ tự sinh (§7) |
| <a id="_SPOUSE_ORDER"></a>`_SPOUSE_ORDER` | FAM | Thứ tự vợ/chồng (§7) |
| <a id="_UNION"></a>`_UNION` | FAM | Loại quan hệ vợ chồng (§7) |
| <a id="_LUNAR"></a>`_LUNAR` | BIRT, DEAT, MARR, BURI… | Ngày âm lịch (§6.2) |
| <a id="_CANCHI"></a>`_CANCHI` | _LUNAR | Can chi nguyên văn (§6.3) |
| <a id="_ERA"></a>`_ERA` | BIRT, DEAT… | Niên hiệu (§6.4) |
| <a id="_GIO"></a>`_GIO` | INDI | Ngày giỗ hằng năm (§6.2) |
| <a id="_CONF"></a>`_CONF` | SOUR citation | Độ tin cậy (§9) |
