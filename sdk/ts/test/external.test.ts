import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { child, parseGedcom, validateGedcom } from "../src/index.js";

const path = join(dirname(fileURLToPath(import.meta.url)), "..", "..", "..", "fixtures", "external", "gramps-style-5.5.1.ged");
const text = readFileSync(path, "utf8");

describe("tệp kiểu Gramps (không phải GEDCOM-VN)", () => {
  it("đọc được, không lỗi cú pháp", () => {
    expect(parseGedcom(text).issues).toEqual([]);
  });

  it("nối CONC/CONT trong bản ghi NOTE", () => {
    const note = parseGedcom(text).records.find((r) => r.tag === "NOTE")!;
    expect(note.value).toBe(
      "Ghi chú dài được cắt dòng theo kiểu Gramps: phần đầu của câu, phần nối tiếp ngay sau đó không xuống dòng,\nvà đây là dòng mới sau CONT.",
    );
  });

  it("nhận hồ sơ 5.5.1 nhưng không coi là GEDCOM-VN", () => {
    const r = validateGedcom(text);
    expect(r.profile).toBe("5.5.1");
    expect(r.ok).toBe(false);
    const codes = new Set(r.issues.map((i) => i.code));
    expect(codes.has("missing-gedcomvn")).toBe(true);
    expect(codes.has("missing-uid")).toBe(true);
    // Không có lỗi nào ngoài hai loại "chưa phải GEDCOM-VN":
    expect([...codes].filter((c) => c !== "missing-gedcomvn" && c !== "missing-uid")).toEqual([]);
  });

  it("giữ nguyên ngày lịch Julian và khoảng ngày", () => {
    const recs = parseGedcom(text).records;
    const tổ = recs.find((r) => r.xref === "@I0000@")!;
    expect(child(child(tổ, "DEAT")!, "DATE")!.value).toBe("@#DJULIAN@ 18 JAN 1200");
    const cả = recs.find((r) => r.xref === "@I0001@")!;
    expect(child(child(cả, "BIRT")!, "DATE")!.value).toBe("BET 1795 AND 1800");
  });
});
