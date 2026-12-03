import { readdirSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { parseGedcom, validateGedcom } from "../src/index.js";

const root = join(dirname(fileURLToPath(import.meta.url)), "..", "..", "..", "fixtures");
const read = (p: string) => readFileSync(join(root, p), "utf8");
const gedFiles = (dir: string) => readdirSync(join(root, dir)).filter((n) => n.endsWith(".ged"));

describe("fixtures/valid/*.ged", () => {
  for (const f of gedFiles("valid")) {
    it(`${f} hợp lệ, không lỗi`, () => {
      const r = validateGedcom(read(`valid/${f}`));
      expect(r.issues.filter((i) => i.severity === "error")).toEqual([]);
      expect(r.ok).toBe(true);
    });
  }
});

describe("fixtures/invalid/*.ged", () => {
  for (const f of gedFiles("invalid")) {
    const expectFile = f.replace(/\.ged$/, ".expect.json");
    it(`${f} bị từ chối đúng lý do`, () => {
      const { codes } = JSON.parse(read(`invalid/${expectFile}`)) as { codes: string[] };
      const r = validateGedcom(read(`invalid/${f}`));
      expect(r.ok).toBe(false);
      const got = new Set(r.issues.filter((i) => i.severity === "error").map((i) => i.code));
      for (const c of codes) expect(got.has(c as never), `thiếu mã lỗi ${c}; có: ${[...got]}`).toBe(true);
    });
  }
});

describe("parseGedcom", () => {
  it("nối CONT/CONC vào giá trị cha, chịu CRLF và BOM", () => {
    const r = parseGedcom("﻿0 HEAD\r\n1 NOTE a\r\n2 CONT b\r\n2 CONC c\r\n0 TRLR\r\n");
    expect(r.issues).toEqual([]);
    expect(r.records[0]!.children[0]!.value).toBe("a\nbc");
  });
  it("báo dòng sai cú pháp", () => {
    expect(parseGedcom("0 HEAD\nxyz\n0 TRLR").issues[0]!.code).toBe("syntax");
  });
  it("đọc đúng tên Unicode tiếng Việt", () => {
    const r = parseGedcom("0 @I1@ INDI\n1 NAME /Nguyễn/ Văn Tổ\n");
    expect(r.records[0]!.children[0]!.value).toBe("/Nguyễn/ Văn Tổ");
  });
});
