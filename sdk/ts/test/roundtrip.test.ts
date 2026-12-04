import { readdirSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { readGedcomVn, serializeGedcom, validateGedcom, type GedcomVnTree, type Profile } from "../src/index.js";

const root = join(dirname(fileURLToPath(import.meta.url)), "..", "..", "..", "fixtures");
const NOW = new Date(Date.UTC(2026, 11, 3));
let seq = 0;
const gen = () => `00000000-0000-4000-8000-${String(++seq).padStart(12, "0")}`;

const U = (s: string) => `5d1f5f0c-7a43-4a55-9b5e-0a1d2b3c${s}`;
/** Cây tự dựng, phủ mọi trường của mô hình. */
const rich: GedcomVnTree = {
  clan: { name: "Họ Nguyễn @ mẫu", description: "Dòng 1\nDòng 2" },
  branches: [{ uid: U("4b01"), name: "Chi 1", house: "Nhà thờ họ", headUid: U("4a01"), notes: "Ghi chú chi" }],
  persons: [
    {
      uid: U("4a01"), name: { surname: "Nguyễn", given: "Văn Tổ" }, sex: "M",
      courtesyName: "Hy Văn", nickname: "Cả Lộc", posthumousName: "Văn Trinh",
      generation: 1, isRoot: true, branchUid: U("4b01"), birthOrder: 1,
      birth: { date: { year: 1200, month: 1, day: 18, calendar: "julian" }, place: "Làng Mẫu", lunar: { year: 1200, month: 1, day: 1 } },
      death: {
        date: { year: 1804, month: 2, day: 12, phrase: "Gia Long năm thứ 3" },
        lunar: { year: 1804, month: 1, day: 2 }, era: { name: "Gia Long", year: 3 },
      },
      burial: { place: "Nghĩa trang mẫu" },
      anniversary: { month: 1, day: 2 },
      notes: "Dòng đầu\n\nSau dòng trống @email và @@kép",
    },
    { uid: U("4a02"), name: { surname: "Trần", given: "Thị Cả" }, sex: "F" },
    { uid: U("4a03"), name: { surname: "Lê", given: "Thị Hai" }, sex: "F" },
    {
      uid: U("4a04"), name: { surname: "Nguyễn", given: "Văn Nhuận" }, sex: "M", generation: 2, birthOrder: 1,
      birth: { date: { year: 2020, month: 6, day: 6, qualifier: "ABT" }, lunar: { year: 2020, month: 4, day: 15, leap: true } },
      death: {},
    },
    { uid: U("4a05"), name: { given: "Chỉ tên" }, sex: "U", birth: { date: { raw: "BET 1795 AND 1800" } } },
  ],
  families: [
    {
      uid: U("4f01"), husbandUid: U("4a01"), wifeUid: U("4a02"), spouseOrder: 1, union: "marriage",
      marriage: { date: { year: 1815 }, place: "Làng Mẫu" }, notes: "Gia đình 1",
      children: [{ personUid: U("4a04"), pedigree: "birth" }, { personUid: U("4a05"), pedigree: "adopted" }],
    },
    { uid: U("4f02"), husbandUid: U("4a01"), wifeUid: U("4a03"), spouseOrder: 2, union: "remarriage", children: [] },
  ],
};

for (const profile of ["7.0", "5.5.1"] as Profile[]) {
  describe(`serialize → read (hồ sơ ${profile})`, () => {
    it("round-trip giữ nguyên toàn bộ mô hình", () => {
      const text = serializeGedcom(rich, { profile, now: NOW });
      const back = readGedcomVn(text);
      expect(back.profile).toBe(profile);
      expect(back.issues).toEqual([]);
      expect(back.tree).toEqual(rich);
    });

    it("tệp xuất ra vượt validateGedcom, không lỗi", () => {
      const r = validateGedcom(serializeGedcom(rich, { profile, now: NOW }));
      expect(r.issues).toEqual([]);
      expect(r.ok).toBe(true);
      expect(r.profile).toBe(profile);
    });

    it("xuất hai lần cho kết quả giống hệt (ổn định)", () => {
      const a = serializeGedcom(rich, { profile, now: NOW });
      const b = serializeGedcom(readGedcomVn(a).tree, { profile, now: NOW });
      expect(b).toBe(a);
    });
  });
}

describe("serializeGedcom: chi tiết định dạng", () => {
  const a = serializeGedcom(rich, { profile: "7.0", now: NOW });
  const b = serializeGedcom(rich, { profile: "5.5.1", now: NOW });
  it("7.0: UID, JULIAN, PHRASE, PEDI chữ hoa, SCHMA đủ tag đã dùng", () => {
    expect(a).toContain("\n1 UID " + U("4a01"));
    expect(a).toContain("2 DATE JULIAN 18 JAN 1200");
    expect(a).toContain("3 PHRASE Gia Long năm thứ 3");
    expect(a).toContain("2 PEDI ADOPTED");
    expect(a).toContain("2 TAG _LUNAR https://github.com/hkthao/gedcom-vn/blob/main/spec/SPEC.md#_LUNAR");
    expect(a).toContain("2 DATE ABT 6 JUN 2020");
    expect(a).not.toContain("CHAR");
  });
  it("5.5.1: _UID, @#DJULIAN@, NOTE dưới DATE, PEDI chữ thường, CHAR, không SCHMA", () => {
    expect(b).toContain("\n1 _UID " + U("4a01"));
    expect(b).toContain("2 DATE @#DJULIAN@ 18 JAN 1200");
    expect(b).toContain("3 NOTE Gia Long năm thứ 3");
    expect(b).toContain("2 PEDI adopted");
    expect(b).toContain("1 CHAR UTF-8");
    expect(b).not.toContain("SCHMA");
  });
  it("escape @: 7.0 chỉ ở đầu giá trị, 5.5.1 mọi chỗ", () => {
    const t: GedcomVnTree = { persons: [{ uid: U("4a09"), name: { given: "@đầu và giữa@" } }], families: [], branches: [] };
    expect(serializeGedcom(t, { profile: "7.0", now: NOW })).toContain("1 NAME @@đầu và giữa@");
    expect(serializeGedcom(t, { profile: "5.5.1", now: NOW })).toContain("1 NAME @@đầu và giữa@@");
    for (const profile of ["7.0", "5.5.1"] as Profile[]) {
      expect(readGedcomVn(serializeGedcom(t, { profile, now: NOW })).tree.persons[0]!.name.given).toBe("@đầu và giữa@");
    }
  });
  it("5.5.1 cắt dòng dài bằng CONC, round-trip giữ nguyên, không cắt giữa cặp thay thế", () => {
    const long = "ab😀".repeat(200); // > 200 đơn vị UTF-16
    const t: GedcomVnTree = { persons: [{ uid: U("4a09"), name: { given: "x" }, notes: long }], families: [], branches: [] };
    const text = serializeGedcom(t, { profile: "5.5.1", now: NOW });
    expect(text).toContain("CONC");
    for (const line of text.split("\n")) expect(line.length).toBeLessThanOrEqual(215);
    expect(readGedcomVn(text).tree.persons[0]!.notes).toBe(long);
  });
});

describe("readGedcomVn: tệp có sẵn", () => {
  const dirs = ["valid"];
  for (const d of dirs) {
    for (const f of readdirSync(join(root, d)).filter((x) => x.endsWith(".ged"))) {
      for (const profile of ["7.0", "5.5.1"] as Profile[]) {
        it(`${d}/${f} → mô hình → xuất ${profile} → đọc lại bằng nhau, hợp lệ`, () => {
          const first = readGedcomVn(readFileSync(join(root, d, f), "utf8"));
          const text = serializeGedcom(first.tree, { profile, now: NOW });
          expect(validateGedcom(text).issues).toEqual([]);
          expect(readGedcomVn(text).tree).toEqual(first.tree);
        });
      }
    }
  }

  it("001: thứ tự vợ, chi/phái, niên hiệu, nhuận được đọc đúng", () => {
    const { tree } = readGedcomVn(readFileSync(join(root, "valid/001-basic-7.0.ged"), "utf8"));
    expect(tree.families.map((f) => f.spouseOrder)).toEqual([1, 2]);
    expect(tree.branches[0]).toMatchObject({ name: "Chi 1", headUid: tree.persons[0]!.uid });
    expect(tree.persons[0]!.death).toMatchObject({ era: { name: "Gia Long", year: 3 }, date: { year: 1804, month: 2, day: 12, phrase: "Gia Long năm thứ 3" } });
    expect(tree.persons[3]!.birth!.lunar).toEqual({ year: 2020, month: 4, day: 15, leap: true });
  });

  it("tệp kiểu Gramps (không UID): sinh UID mới, đọc NOTE dạng bản ghi, báo tag bị bỏ qua; xuất ra hợp lệ", () => {
    seq = 0;
    const text = readFileSync(join(root, "external/gramps-style-5.5.1.ged"), "utf8");
    const r = readGedcomVn(text, { generateUid: gen });
    expect(r.tree.persons).toHaveLength(5);
    expect(r.tree.families).toHaveLength(2);
    expect(r.issues.filter((i) => i.code === "uid-generated")).toHaveLength(7);
    expect(r.tree.persons[0]!.notes).toContain("Ghi chú dài");
    expect(r.tree.persons[0]!.death!.date).toEqual({ year: 1200, month: 1, day: 18, calendar: "julian" });
    expect(r.tree.persons[0]!.birth!.date).toEqual({ year: 1790, qualifier: "ABT" });
    expect(r.tree.persons[1]!.birth!.date).toEqual({ raw: "BET 1795 AND 1800" });
    expect(r.tree.families[0]!.children[0]!.pedigree).toBe("birth");
    const ignored = r.issues.filter((i) => i.code === "ignored-tag").map((i) => i.message);
    expect(ignored.join("|")).toMatch(/OBJE/);
    for (const profile of ["7.0", "5.5.1"] as Profile[]) {
      expect(validateGedcom(serializeGedcom(r.tree, { profile, now: NOW })).ok).toBe(true);
    }
  });

  it("tag cũ _LUNAR_BIRTH và _BRANCH dạng chuỗi được chuyển sang dạng chuẩn", () => {
    const old = [
      "0 HEAD", "1 GEDC", "2 VERS 5.5.1", "1 CHAR UTF-8",
      "0 @I1@ INDI", "1 NAME /A/ B", "1 _BRANCH Chi cũ", "1 _LUNAR_BIRTH", "2 YEAR 1900", "2 MONTH 2", "2 DAY 3", "0 TRLR",
    ].join("\n");
    const r = readGedcomVn(old, { generateUid: gen });
    expect(r.tree.branches).toHaveLength(1);
    expect(r.tree.persons[0]!.branchUid).toBe(r.tree.branches[0]!.uid);
    expect(r.tree.persons[0]!.birth!.lunar).toEqual({ year: 1900, month: 2, day: 3 });
    expect(r.issues.filter((i) => i.code === "legacy-tag")).toHaveLength(2);
    const out = serializeGedcom(r.tree, { now: NOW });
    expect(out).not.toContain("_LUNAR_BIRTH");
    expect(validateGedcom(out).ok).toBe(true);
  });
});
