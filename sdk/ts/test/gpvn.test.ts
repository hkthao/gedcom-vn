import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { deflateRawSync } from "node:zlib";
import { describe, expect, it } from "vitest";
import {
  crc32, createZip, GpvnError, readGedcomVn, readGpvn, readZip, redactLiving, validateGedcom, writeGpvn,
  type ExtensionData, type GedcomVnTree,
} from "../src/index.js";

const root = join(dirname(fileURLToPath(import.meta.url)), "..", "..", "..", "fixtures");
const read = (p: string) => readFileSync(join(root, p), "utf8");
const NOW = new Date(Date.UTC(2026, 11, 3));
const enc = new TextEncoder();
const bytes = (s: string) => enc.encode(s);

const tree001 = readGedcomVn(read("valid/001-basic-7.0.ged")).tree;
const ext002 = JSON.parse(read("valid/002-extension.extension.json")) as ExtensionData;
const media = new Map([
  ["media/5d1f5f0c-7a43-4a55-9b5e-0a1d2b3c4c01.jpg", new Uint8Array([0xff, 0xd8, 1, 2, 3])],
  ["media/5d1f5f0c-7a43-4a55-9b5e-0a1d2b3c4c02.jpg", new Uint8Array([0xff, 0xd8, 4, 5, 6])],
]);

/** Dựng ZIP thô cho phép khai báo sai/độc hại (createZip từ chối những thứ này). */
interface RawEntry { name: string; data: Uint8Array; method?: 0 | 8; flags?: number; usize?: number; crc?: number; }
function rawZip(entries: RawEntry[]): Uint8Array {
  const parts: Uint8Array[] = [];
  const cds: Uint8Array[] = [];
  let off = 0;
  for (const e of entries) {
    const name = enc.encode(e.name);
    const body = e.method === 8 ? new Uint8Array(deflateRawSync(e.data)) : e.data;
    const usize = e.usize ?? e.data.length;
    const crc = e.crc ?? crc32(e.data);
    const l = new DataView(new ArrayBuffer(30));
    l.setUint32(0, 0x04034b50, true); l.setUint16(4, 20, true); l.setUint16(6, e.flags ?? 0x0800, true);
    l.setUint16(8, e.method ?? 0, true); l.setUint32(14, crc, true); l.setUint32(18, body.length, true);
    l.setUint32(22, usize, true); l.setUint16(26, name.length, true);
    parts.push(new Uint8Array(l.buffer), name, body);
    const c = new DataView(new ArrayBuffer(46));
    c.setUint32(0, 0x02014b50, true); c.setUint16(4, 20, true); c.setUint16(6, 20, true); c.setUint16(8, e.flags ?? 0x0800, true);
    c.setUint16(10, e.method ?? 0, true); c.setUint32(16, crc, true); c.setUint32(20, body.length, true);
    c.setUint32(24, usize, true); c.setUint16(28, name.length, true); c.setUint32(42, off, true);
    cds.push(new Uint8Array(c.buffer), name);
    off += 30 + name.length + body.length;
  }
  const cdSize = cds.reduce((s, x) => s + x.length, 0);
  const end = new DataView(new ArrayBuffer(22));
  end.setUint32(0, 0x06054b50, true); end.setUint16(8, entries.length, true); end.setUint16(10, entries.length, true);
  end.setUint32(12, cdSize, true); end.setUint32(16, off, true);
  const all = [...parts, ...cds, new Uint8Array(end.buffer)];
  const out = new Uint8Array(all.reduce((s, x) => s + x.length, 0));
  let p = 0;
  for (const x of all) { out.set(x, p); p += x.length; }
  return out;
}

const goodPackage = () => writeGpvn({ tree: tree001, extension: ext002, media, now: NOW });

describe("writeGpvn → readGpvn", () => {
  it("round-trip đầy đủ, không lỗi", async () => {
    const pkg = await goodPackage();
    const r = await readGpvn(pkg);
    expect(r.ok).toBe(true);
    expect(r.issues).toEqual([]);
    expect(r.extensionIssues).toEqual([]);
    expect(r.validation.issues).toEqual([]);
    expect(r.tree).toEqual(tree001);
    expect(r.manifest).toMatchObject({ gedcomVn: "0.1", profile: "7.0", redactedLiving: false });
    expect(r.manifest!.files.map((f) => f.path)).toEqual(["tree.ged", "extension.json", ...[...media.keys()].sort()]);
    expect(r.extension!.restingPlaces).toHaveLength(2);
    expect([...r.media.keys()].sort()).toEqual([...media.keys()].sort());
    expect(r.media.get([...media.keys()][0]!)).toEqual(media.get([...media.keys()][0]!));
  });

  it("tái lập: cùng đầu vào + cùng giờ → cùng từng byte", async () => {
    expect(await goodPackage()).toEqual(await goodPackage());
  });

  it("hồ sơ 5.5.1 cũng round-trip", async () => {
    const pkg = await writeGpvn({ tree: tree001, extension: ext002, media, now: NOW, profile: "5.5.1" });
    const r = await readGpvn(pkg);
    expect(r.ok).toBe(true);
    expect(r.manifest!.profile).toBe("5.5.1");
    expect(r.tree).toEqual(tree001);
  });

  it("chỉ đóng gói media được tham chiếu", async () => {
    const extra = new Map(media).set("media/khong-dung-den.jpg", new Uint8Array([9]));
    const r = await readGpvn(await writeGpvn({ tree: tree001, extension: ext002, media: extra, now: NOW }));
    expect(r.media.has("media/khong-dung-den.jpg")).toBe(false);
  });

  it("từ chối ghi khi extension tham chiếu người không có", async () => {
    const bad = structuredClone(ext002);
    bad.restingPlaces![0]!.occupants![0]!.personUid = "00000000-0000-4000-8000-00000000dead";
    await expect(writeGpvn({ tree: tree001, extension: bad, media, now: NOW })).rejects.toMatchObject({
      name: "GpvnError", code: "invalid-extension",
    });
  });

  it("từ chối ghi khi thiếu tệp media được tham chiếu", async () => {
    await expect(writeGpvn({ tree: tree001, extension: ext002, media: new Map(), now: NOW })).rejects.toBeInstanceOf(GpvnError);
  });

  it("từ chối ghi đường dẫn media nguy hiểm", async () => {
    const bad = structuredClone(ext002);
    bad.restingPlaces![0]!.photos![0]!.path = "media/../../x";
    await expect(writeGpvn({ tree: tree001, extension: bad, media, now: NOW })).rejects.toMatchObject({ code: "invalid-extension" });
  });
});

describe("kiểm tra liên tệp khi đọc", () => {
  it("báo person không tồn tại, nơi an nghỉ không tồn tại, media thiếu, media thừa", async () => {
    const ext = structuredClone(ext002);
    ext.restingPlaces![0]!.occupants![0]!.personUid = "00000000-0000-4000-8000-00000000dead";
    ext.events![1]!.restingPlaceUid = "00000000-0000-4000-8000-00000000beef";
    ext.restingPlaces![1]!.photos = [{ path: "media/thieu.jpg" }];
    const files = [
      { path: "manifest.json", data: bytes(JSON.stringify({ gedcomVn: "0.1", profile: "7.0", generator: { name: "t" }, createdAt: "2026-12-03T00:00:00Z", redactedLiving: false, files: [] })) },
      { path: "tree.ged", data: bytes(read("valid/001-basic-7.0.ged")) },
      { path: "extension.json", data: bytes(JSON.stringify(ext)) },
      { path: "media/thua.jpg", data: new Uint8Array([1]) },
    ];
    const r = await readGpvn(createZip(files));
    const codes = r.extensionIssues.map((i) => `${i.code}`);
    expect(codes).toContain("unknown-person");
    expect(codes).toContain("unknown-resting-place");
    expect(codes).toContain("missing-media");
    expect(codes).toContain("unreferenced-media");
    expect(r.ok).toBe(false);
  });

  it("báo sai checksum khi tree.ged bị sửa sau khi đóng gói", async () => {
    const pkg = await goodPackage();
    const entries = await readZip(pkg);
    const tree = entries.find((e) => e.path === "tree.ged")!;
    tree.data = bytes(new TextDecoder().decode(tree.data).replace("Văn Tổ", "Văn Xấu"));
    const r = await readGpvn(createZip(entries));
    expect(r.issues.map((i) => i.code)).toContain("checksum-mismatch");
    expect(r.ok).toBe(false);
  });

  it("manifest hỏng / thiếu file / thiếu tree", async () => {
    const m = bytes(JSON.stringify({ gedcomVn: "0.1", profile: "7.0", generator: { name: "t" }, createdAt: "2026-12-03T00:00:00Z", redactedLiving: false, files: [{ path: "tree.ged", sha256: "0".repeat(64) }, { path: "ghost.json", sha256: "0".repeat(64) }] }));
    const r = await readGpvn(createZip([{ path: "manifest.json", data: m }, { path: "tree.ged", data: bytes(read("valid/001-basic-7.0.ged")) }]));
    expect(r.issues.map((i) => i.code)).toEqual(expect.arrayContaining(["checksum-mismatch", "missing-file"]));
    await expect(readGpvn(createZip([{ path: "tree.ged", data: bytes("0 HEAD") }]))).rejects.toMatchObject({ code: "missing-manifest" });
    await expect(readGpvn(createZip([{ path: "manifest.json", data: m }]))).rejects.toMatchObject({ code: "missing-tree" });
    const bad = await readGpvn(createZip([{ path: "manifest.json", data: bytes("{}") }, { path: "tree.ged", data: bytes(read("valid/001-basic-7.0.ged")) }]));
    expect(bad.issues.map((i) => i.code)).toContain("bad-manifest");
  });

  it("cảnh báo khi gói theo chuẩn mới hơn SDK", async () => {
    const m = bytes(JSON.stringify({ gedcomVn: "9.0", profile: "7.0", generator: { name: "t" }, createdAt: "2026-12-03T00:00:00Z", redactedLiving: false, files: [] }));
    const r = await readGpvn(createZip([{ path: "manifest.json", data: m }, { path: "tree.ged", data: bytes(read("valid/001-basic-7.0.ged")) }]));
    expect(r.issues.map((i) => i.code)).toContain("version-newer");
  });
});

describe("an toàn khi đọc gói từ nguồn không tin cậy", () => {
  const ok = (name: string, over: Partial<RawEntry> = {}): RawEntry => ({ name, data: bytes("x"), ...over });

  for (const name of ["../evil.txt", "media/../../evil", "/etc/passwd", "a\\b", "C:/x", "a//b", "./a", "a/./b", "ctl\u0001x"]) {
    it(`từ chối đường dẫn nguy hiểm ${JSON.stringify(name)}`, async () => {
      await expect(readZip(rawZip([ok(name)]))).rejects.toMatchObject({ code: "unsafe-path" });
      await expect(readGpvn(rawZip([ok(name)]))).rejects.toMatchObject({ name: "GpvnError", code: "zip" });
    });
  }

  it("từ chối tên trùng", async () => {
    await expect(readZip(rawZip([ok("a"), ok("a")]))).rejects.toMatchObject({ code: "duplicate-entry" });
  });
  it("từ chối mục mã hoá", async () => {
    await expect(readZip(rawZip([ok("a", { flags: 0x0801 })]))).rejects.toMatchObject({ code: "unsupported" });
  });
  it("từ chối CRC sai", async () => {
    await expect(readZip(rawZip([ok("a", { crc: 123 })]))).rejects.toMatchObject({ code: "bad-crc" });
  });
  it("từ chối khi không phải ZIP", async () => {
    await expect(readZip(bytes("không phải zip"))).rejects.toMatchObject({ code: "not-a-zip" });
    await expect(readZip(new Uint8Array(0))).rejects.toMatchObject({ code: "not-a-zip" });
  });
  it("từ chối ZIP bị cắt cụt", async () => {
    const z = rawZip([ok("a", { data: new Uint8Array(100) })]);
    await expect(readZip(z.subarray(0, z.length - 40))).rejects.toBeDefined();
  });
  it("giới hạn số mục", async () => {
    await expect(readZip(rawZip([ok("a"), ok("b"), ok("c")]), { maxEntries: 2 })).rejects.toMatchObject({ code: "too-many-entries" });
  });
  it("giới hạn dung lượng khai báo của một mục và tổng", async () => {
    await expect(readZip(rawZip([ok("a", { data: new Uint8Array(1000) })]), { maxEntryBytes: 999 })).rejects.toMatchObject({ code: "too-large" });
    await expect(readZip(rawZip([ok("a", { data: new Uint8Array(600) }), ok("b", { data: new Uint8Array(600) })]), { maxTotalBytes: 1000 })).rejects.toMatchObject({ code: "too-large" });
  });
  it("chặn bom giải nén khai báo dối kích thước nhỏ", async () => {
    const bomb = new Uint8Array(5_000_000); // nén còn rất nhỏ
    await expect(readZip(rawZip([ok("a", { data: bomb, method: 8, usize: 100 })]))).rejects.toMatchObject({ code: "too-large" });
  });
  it("chặn bom khai báo đúng nhưng vượt giới hạn", async () => {
    const bomb = new Uint8Array(5_000_000);
    await expect(readZip(rawZip([ok("a", { data: bomb, method: 8 })]), { maxEntryBytes: 1_000_000 })).rejects.toMatchObject({ code: "too-large" });
  });
  it("đọc được mục deflate hợp lệ", async () => {
    const data = bytes("xin chào ".repeat(1000));
    const [e] = await readZip(rawZip([{ name: "a.txt", data, method: 8 }]));
    expect(e!.data).toEqual(data);
  });
  it("gói deflate đọc được ở cấp readGpvn", async () => {
    const m = bytes(JSON.stringify({ gedcomVn: "0.1", profile: "7.0", generator: { name: "t" }, createdAt: "2026-12-03T00:00:00Z", redactedLiving: false, files: [] }));
    const r = await readGpvn(rawZip([
      { name: "manifest.json", data: m, method: 8 },
      { name: "tree.ged", data: bytes(read("valid/001-basic-7.0.ged")), method: 8 },
    ]));
    expect(r.tree.persons).toHaveLength(4);
  });
  it("bỏ qua mục thư mục", async () => {
    const z = rawZip([{ name: "media/", data: new Uint8Array(0) }, ok("a")]);
    expect((await readZip(z)).map((e) => e.path)).toEqual(["a"]);
  });
});

describe("redactLiving", () => {
  const secret: GedcomVnTree = {
    persons: [
      { uid: "00000000-0000-4000-8000-000000000001", name: { surname: "Nguyễn", given: "Cụ Đã Mất" }, sex: "M", generation: 1, isRoot: true, birth: { date: { year: 1900 } }, death: { date: { year: 1970 } }, notes: "ghi chú cụ" },
      {
        uid: "00000000-0000-4000-8000-000000000002", name: { surname: "Nguyễn", given: "BíMậtTên" }, sex: "F", generation: 2,
        courtesyName: "BíMậtTự", nickname: "BíMậtHiệu", notes: "BíMậtGhiChú",
        birth: { date: { year: 1990, month: 5, day: 6 }, place: "BíMậtNơiSinh", lunar: { year: 1990, month: 4, day: 12 } },
        anniversary: { month: 3, day: 4 },
      },
    ],
    families: [{
      uid: "00000000-0000-4000-8000-0000000000f1", husbandUid: "00000000-0000-4000-8000-000000000001",
      wifeUid: "00000000-0000-4000-8000-000000000002", children: [], marriage: { date: { year: 1950 }, place: "BíMậtNơiCưới" }, notes: "BíMậtGia",
    }],
    branches: [],
  };
  const LIVING = "00000000-0000-4000-8000-000000000002";

  it("giữ cấu trúc, thay tên, bỏ mọi thông tin riêng, đặt restricted", () => {
    const r = redactLiving(secret);
    expect(r.persons[0]).toEqual(secret.persons[0]); // người đã mất giữ nguyên
    expect(r.persons[1]).toEqual({ uid: LIVING, name: { given: "Người còn sống" }, restricted: true, sex: "F", generation: 2 });
    expect(r.families[0]).toEqual({ uid: "00000000-0000-4000-8000-0000000000f1", husbandUid: secret.families[0]!.husbandUid, wifeUid: LIVING, children: [] });
    expect(secret.persons[1]!.name.given).toBe("BíMậtTên"); // không sửa đầu vào
  });
  it("keepBirthYear chỉ giữ năm sinh", () => {
    expect(redactLiving(secret, { keepBirthYear: true }).persons[1]!.birth).toEqual({ date: { year: 1990 } });
  });
  it("assumeDeceasedIfBornBefore coi người sinh quá xưa là đã mất", () => {
    const t: GedcomVnTree = { ...secret, persons: [{ uid: LIVING, name: { given: "Cổ" }, birth: { date: { year: 1700 } } }] };
    expect(redactLiving(t, { assumeDeceasedIfBornBefore: 1900 }).persons[0]!.name.given).toBe("Cổ");
    expect(redactLiving(t).persons[0]!.name.given).toBe("Người còn sống");
  });
  it("tệp xuất ra không còn chuỗi bí mật nào, vẫn hợp lệ, có RESN PRIVACY", async () => {
    const pkg = await writeGpvn({
      tree: secret, now: NOW, redactLiving: true,
      extension: {
        restingPlaces: [{ uid: "00000000-0000-4000-8000-0000000000a1", kind: "grave", occupants: [{ personUid: LIVING, note: "BíMậtOccupant" }, { personUid: secret.persons[0]!.uid }] }],
        events: [{ uid: "00000000-0000-4000-8000-0000000000a2", type: "custom", title: "Sinh nhật BíMậtSựKiện", relatedPersonUid: LIVING }],
        heritage: [{ uid: "00000000-0000-4000-8000-0000000000a3", category: "story", title: "t", people: [{ personUid: LIVING, roleNote: "BíMậtVaiTrò" }] }],
      },
    });
    const entries = await readZip(pkg);
    const all = entries.map((e) => new TextDecoder().decode(e.data)).join("\n");
    for (const s of ["BíMật", "1990", "Nơi", "Sinh nhật"]) expect(all, `lộ ${s}`).not.toContain(s);
    const tree = new TextDecoder().decode(entries.find((e) => e.path === "tree.ged")!.data);
    expect(tree).toContain("RESN PRIVACY");
    expect(validateGedcom(tree).ok).toBe(true);
    const r = await readGpvn(pkg);
    expect(r.manifest!.redactedLiving).toBe(true);
    expect(r.ok).toBe(true);
    expect(r.tree.persons[1]!.restricted).toBe(true);
    expect(r.extension!.restingPlaces![0]!.occupants).toHaveLength(1);
  });
});
