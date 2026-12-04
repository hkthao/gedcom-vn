# sdk

SDK cho GEDCOM-VN. Giấy phép: MIT.

## `sdk/ts` — TypeScript (bản đầu, 0.0.1)

Không phụ thuộc thư viện ngoài khi chạy (chỉ `typescript`, `vitest` để phát triển).

| Hàm | Việc |
|---|---|
| `parseGedcom(text)` | đọc GEDCOM 5.5.1 / 7.0 thành cây; nối `CONT`/`CONC`, chịu CRLF và BOM, báo dòng sai cú pháp và nhảy mức |
| `readGedcomVn(text)` | đọc tệp thành mô hình (`GedcomVnTree`); tệp không có UID thì sinh UID mới và báo `uid-generated`; đọc cả tag cũ (`_LUNAR_BIRTH`, `_BRANCH` chuỗi) và bản ghi `NOTE` riêng kiểu Gramps; báo `ignored-tag` cho tag chưa hỗ trợ |
| `serializeGedcom(tree, { profile })` | ghi mô hình thành `.ged` hồ sơ `"7.0"` (mặc định) hoặc `"5.5.1"`; tự khai báo `SCHMA` cho tag đã dùng; escape `@`, cắt dòng dài bằng `CONC` (5.5.1) |
| `formatDate` / `parseDate` | ngày GEDCOM ↔ `DateValue` (ngày thiếu thành phần, `ABT/BEF/AFT`, lịch Julian; dạng khác giữ nguyên trong `raw`) |
| `writeGpvn({ tree, extension, media, redactLiving })` | đóng gói `.gpvn` (store, tái lập từng byte); kiểm tham chiếu trước khi ghi, chỉ đóng media được tham chiếu, tính SHA-256 vào manifest |
| `readGpvn(bytes, limits)` | đọc gói, ép giới hạn và đường dẫn an toàn, kiểm CRC/SHA-256 và tham chiếu liên tệp; ném `GpvnError` khi gói không dùng được, còn lại trả `issues` |
| `redactLiving(tree)` / `redactExtension(ext, tree)` | ẩn người còn sống (SPEC §15): giữ cấu trúc, bỏ ngày/nơi/ghi chú/tên, đặt `RESN PRIVACY` |
| `readZip` / `createZip` / `checkExtension` | các khối dựng sẵn ở mức thấp |
| `validateGedcom(text)` | kiểm tra quy tắc **Writer** của SPEC (UID, con trỏ treo, âm lịch, khai báo `SCHMA`, `_GEDCOMVN`, `TRLR`) và trả danh sách lỗi có mã + số dòng |

```ts
import { validateGedcom } from "gedcom-vn";
const r = validateGedcom(text);
if (!r.ok) console.log(r.issues); // [{ code: "missing-uid", line: 58, ... }]
```

```
cd sdk/ts && npm install && npm test
```

Bộ test chạy mọi tệp `fixtures/valid/*.ged` (phải không lỗi) và `fixtures/invalid/*.ged`
(phải bị từ chối đúng mã lỗi ghi trong `*.expect.json`).

### Bảo đảm
- `serializeGedcom` → `readGedcomVn` giữ nguyên mô hình ở cả hai hồ sơ (test round-trip), và tệp ghi ra luôn qua `validateGedcom`.
- Xuất hai lần liên tiếp cho kết quả giống hệt nhau.

### Chưa làm
- **Chưa mang theo:** nguồn trích dẫn (`SOUR`), ảnh/đa phương tiện (`OBJE`), chức tước (`TITL`), sự kiện khác ngoài sinh/mất/an táng/hôn nhân. Bộ đọc báo `ignored-tag` ở mức người/gia đình nhưng **không báo** khi chúng nằm lồng trong sự kiện.
- Ngày dạng khoảng (`BET … AND …`, `FROM … TO …`) và lịch khác Gregorian/Julian chỉ được giữ nguyên văn, chưa có cấu trúc.
- `writeGpvn` chỉ ghi `store` (không nén). Chưa có kiểm tra cấu trúc `extension.json` ở mức từng trường: dùng JSON Schema (`spec/schema/`) với Ajv; SDK chỉ kiểm hình dạng tối thiểu và tham chiếu.
- Chưa có quy đổi âm ↔ dương trong SDK.
