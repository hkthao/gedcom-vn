# gedcom-vn

[![npm](https://img.shields.io/npm/v/gedcom-vn.svg)](https://www.npmjs.com/package/gedcom-vn)
[![license](https://img.shields.io/npm/l/gedcom-vn.svg)](./LICENSE)
[![types](https://img.shields.io/npm/types/gedcom-vn.svg)](https://www.npmjs.com/package/gedcom-vn)

TypeScript SDK for **GEDCOM-VN**, an open standard that extends GEDCOM for Vietnamese family trees (*gia phả*): lunar dates, courtesy and posthumous names, clans and branches, multiple wives, graves and ancestral heritage.

Read, validate and write family-tree files so data can move between apps without being typed in again.

- **Zero runtime dependencies.** Runs in Node 18+, modern browsers and edge runtimes.
- **GEDCOM 7.0 and 5.5.1**: read both, write either.
- **Safe on untrusted input.** The `.gpvn` reader rejects zip-slip paths, duplicate names, encrypted entries and decompression bombs, and verifies CRC-32 and SHA-256.
- **Deterministic output.** Same input and timestamp give byte-identical files.
- **Privacy built in.** Hide living people before sharing (`redactLiving`).
- Fully typed, ESM only.

> Status: draft **0.1**. The spec and API may change before 1.0. Spec and issue tracker: <https://github.com/hkthao/gedcom-vn>

## Install

```sh
npm install gedcom-vn
```

## Quick start

### Read a GEDCOM file

```ts
import { readGedcomVn } from "gedcom-vn";

const { tree, profile, issues } = readGedcomVn(text);

for (const p of tree.persons) {
  console.log(p.uid, p.name.surname, p.name.given, p.birth?.lunar);
}
// Files without UIDs get new ones and an `uid-generated` issue (no silent guessing).
console.log(issues.filter((i) => i.code === "uid-generated").length);
```

### Write a GEDCOM file

```ts
import { serializeGedcom } from "gedcom-vn";

const ged = serializeGedcom(tree, { profile: "7.0" }); // or "5.5.1"
```

Extension tags are declared automatically in `HEAD.SCHMA` (7.0), so other tools can recognise or safely ignore them.

### Validate

```ts
import { validateGedcom } from "gedcom-vn";

const r = validateGedcom(text);
if (!r.ok) console.log(r.issues); // [{ code: "missing-uid", line: 58, ... }]
```

### Share a `.gpvn` package (tree + graves + events + heritage + photos)

```ts
import { writeGpvn, readGpvn } from "gedcom-vn";

const bytes = await writeGpvn({
  tree,
  extension: { restingPlaces, events, heritage },
  media, // Map<"media/photo.jpg", Uint8Array>
  redactLiving: true, // hide people without a death record
});

const pkg = await readGpvn(bytes); // throws GpvnError if the package is unusable
if (!pkg.ok) console.log(pkg.issues, pkg.extensionIssues);
```

### Hide living people

```ts
import { redactLiving } from "gedcom-vn";

const safe = redactLiving(tree, { assumeDeceasedIfBornBefore: 1925, keepBirthYear: false });
```

Structure is kept; names become "Người còn sống", and dates, places, lunar data, anniversaries and notes are dropped. Records get `RESN PRIVACY`.

## API

| Function | Purpose |
|---|---|
| `readGedcomVn(text, opts?)` | Parse a `.ged` file into a `GedcomVnTree`. Reads legacy tags (`_LUNAR_BIRTH`, string `_BRANCH`) and Gramps-style `NOTE` records. |
| `serializeGedcom(tree, opts?)` | Write a tree as 7.0 (default) or 5.5.1. Escapes `@`, wraps long lines with `CONC` (5.5.1). |
| `validateGedcom(text)` | Check the spec's Writer rules; returns issues with a code and line number. |
| `parseGedcom(text)` | Low-level GEDCOM line parser (handles `CONT`/`CONC`, CRLF, BOM). |
| `formatDate` / `parseDate` | GEDCOM date string ↔ `DateValue` (partial dates, `ABT`/`BEF`/`AFT`, Julian calendar). |
| `writeGpvn(input)` / `readGpvn(bytes, limits?)` | Create and read `.gpvn` packages with cross-file reference checks. |
| `redactLiving` / `redactExtension` / `isLiving` | Privacy redaction for the tree and the package extension. |
| `checkExtension` | Validate `extension.json` references (people, graves, media). |
| `createZip` / `readZip` / `crc32` / `isSafeArchivePath` | Low-level, hardened ZIP building blocks. |

Types such as `GedcomVnTree`, `Person`, `Family`, `Branch`, `DateValue`, `Lunar` and `Manifest` are exported.

## What GEDCOM-VN adds

| Need | Tag |
|---|---|
| Lunar date, leap month | `_LUNAR` (`YEAR`, `MONTH`, `DAY`, `LEAP`) |
| Death anniversary (giỗ) | `_GIO` |
| Courtesy / art / posthumous name | `_COURTESY`, `_NICKNAME`, `_POSTHUMOUS` |
| Era name (niên hiệu) | `_ERA` |
| Generation, root ancestor, branch | `_GEN`, `_ROOT`, `_BRANCH` records |
| Several wives, order of children | `_SPOUSE_ORDER`, `_UNION`, `_BIRTH_ORDER` |
| Stable identity | `UID` (7.0) / `_UID` (5.5.1) |

Pre-1582 dates are Julian and must be marked as such. Lunar values are never derived automatically from solar dates (or the reverse). Full rules: [SPEC.md](https://github.com/hkthao/gedcom-vn/blob/main/spec/SPEC.md).

## Limitations (0.1)

- Not carried yet: sources (`SOUR`), media objects (`OBJE`), titles (`TITL`), and events other than birth, death, burial and marriage. Unsupported tags at person or family level are reported as `ignored-tag`; when nested inside events they are dropped silently.
- Date ranges (`BET … AND …`) and non-Gregorian/Julian calendars are preserved verbatim, not structured.
- `writeGpvn` stores entries without compression.
- No solar ↔ lunar conversion in the SDK.
- Field-level validation of `extension.json` is done with the JSON Schemas in the repo (`spec/schema/`), not by the SDK.

## Contributing

Issues and pull requests are welcome, especially real-world `.ged` files from other genealogy apps (please anonymise living people). See the [repository](https://github.com/hkthao/gedcom-vn).

## License

Code: [MIT](./LICENSE). Specification and fixtures: CC0 1.0.

---

## Tiếng Việt

**gedcom-vn** là SDK TypeScript cho chuẩn mở GEDCOM-VN: định dạng gia phả Việt Nam dựa trên GEDCOM, để chuyển dữ liệu giữa các ứng dụng mà không phải nhập lại. SDK đọc, kiểm tra và ghi tệp `.ged` (GEDCOM 7.0 và 5.5.1) cùng gói `.gpvn` (kèm mộ phần, sự kiện, di sản, ảnh), hỗ trợ âm lịch và tháng nhuận, tên tự/hiệu/thuỵ, chi và đời, nhiều vợ, ẩn người còn sống trước khi chia sẻ. Không phụ thuộc thư viện ngoài. Đặc tả đầy đủ và cách đóng góp nằm ở <https://github.com/hkthao/gedcom-vn>.
