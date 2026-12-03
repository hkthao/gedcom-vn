# sdk

SDK cho GEDCOM-VN. Giấy phép: MIT.

## `sdk/ts` — TypeScript (bản đầu, 0.0.1)

Không phụ thuộc thư viện ngoài khi chạy (chỉ `typescript`, `vitest` để phát triển).

| Hàm | Việc |
|---|---|
| `parseGedcom(text)` | đọc GEDCOM 5.5.1 / 7.0 thành cây; nối `CONT`/`CONC`, chịu CRLF và BOM, báo dòng sai cú pháp và nhảy mức |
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

### Chưa làm (kế hoạch Pha 1)
- `serializeGedcom`, nhập/xuất `.gpvn`, kiểm tra liên tệp (`personUid` có trong `tree.ged`, tệp `media/` tồn tại).
- Quy đổi âm ↔ dương (`lunar`), ẩn người còn sống (`redactLiving`).
