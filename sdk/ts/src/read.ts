import { parseDate, type Profile } from "./date.js";
import type {
  Branch,
  EventData,
  Family,
  FamilyChild,
  GedcomVnTree,
  Lunar,
  Pedigree,
  Person,
  PersonName,
  Sex,
} from "./model.js";
import { child, children, parseGedcom, type GedNode } from "./parse.js";

export type ReadIssueCode =
  | "syntax"
  | "level-skip"
  | "uid-generated"
  | "legacy-tag"
  | "ignored-tag"
  | "dangling-pointer";

export interface ReadIssue {
  code: ReadIssueCode;
  message: string;
  line: number;
}

export interface ReadOptions {
  /** Sinh UID cho bản ghi không có UID (SPEC §4). Mặc định: crypto.randomUUID(). */
  generateUid?: () => string;
}

export interface ReadResult {
  tree: GedcomVnTree;
  profile: Profile;
  issues: ReadIssue[];
}

/** Tag cấp INDI mà bộ đọc hiểu hoặc cố ý bỏ qua mà không cần cảnh báo. */
const INDI_KNOWN = new Set([
  "UID", "_UID", "NAME", "SEX", "RESN", "_COURTESY", "_NICKNAME", "_POSTHUMOUS", "_ROOT", "_GEN", "_BRANCH",
  "_BIRTH_ORDER", "BIRT", "DEAT", "BURI", "_GIO", "NOTE", "FAMC", "FAMS", "CHAN", "_LUNAR_BIRTH", "_LUNAR_DEATH",
  "_INLAW",
]);
const FAM_KNOWN = new Set(["UID", "_UID", "HUSB", "WIFE", "CHIL", "_SPOUSE_ORDER", "_UNION", "MARR", "NOTE", "CHAN"]);

export function readGedcomVn(text: string, opts: ReadOptions = {}): ReadResult {
  const parsed = parseGedcom(text);
  const issues: ReadIssue[] = parsed.issues.map((p) => ({
    code: p.code === "empty" ? "syntax" : p.code,
    message: p.message,
    line: p.line,
  }));
  const gen = opts.generateUid ?? (() => globalThis.crypto.randomUUID());
  const { records } = parsed;

  const head = records.find((r) => r.tag === "HEAD");
  const vers = head ? child(child(head, "GEDC") ?? head, "VERS")?.value.trim() : undefined;
  const profile: Profile = vers && vers.startsWith("7") ? "7.0" : "5.5.1";

  const unesc = (v: string): string =>
    profile === "5.5.1" ? v.replace(/@@/g, "@") : v.startsWith("@@") ? v.slice(1) : v;
  const isPtr = (v: string) => /^@[^@\s]+@$/.test(v);

  // Ghi chú dạng bản ghi riêng (kiểu Gramps): xref → nội dung.
  const noteRecords = new Map<string, string>();
  for (const r of records) if (r.tag === "NOTE" && r.xref) noteRecords.set(r.xref, unesc(r.value));
  const noteText = (nodes: GedNode[]): string | undefined => {
    const parts = nodes
      .map((x) => (isPtr(x.value) ? noteRecords.get(x.value) : unesc(x.value)))
      .filter((s): s is string => !!s);
    return parts.length ? parts.join("\n\n") : undefined;
  };

  // Lượt 1: gán UID cho INDI / FAM / _BRANCH theo con trỏ.
  const uidOf = new Map<string, string>();
  for (const r of records) {
    if (!r.xref || !(r.tag === "INDI" || r.tag === "FAM" || r.tag === "_BRANCH")) continue;
    const u = (child(r, "UID") ?? child(r, "_UID"))?.value.trim();
    if (u) uidOf.set(r.xref, u);
    else {
      uidOf.set(r.xref, gen());
      issues.push({ code: "uid-generated", message: `${r.tag} ${r.xref} không có UID, đã sinh UID mới`, line: r.line });
    }
  }
  const refUid = (v: string | undefined, line: number): string | undefined => {
    if (!v) return undefined;
    const u = uidOf.get(v.trim());
    if (!u) issues.push({ code: "dangling-pointer", message: `Con trỏ ${v} không tồn tại`, line });
    return u;
  };

  const num = (nd: GedNode | undefined): number | undefined => {
    if (!nd) return undefined;
    const x = Number(nd.value.trim());
    return Number.isInteger(x) ? x : undefined;
  };
  const lunarOf = (nd: GedNode | undefined): Lunar | undefined => {
    if (!nd) return undefined;
    const l: Lunar = {};
    const y = num(child(nd, "YEAR")), m = num(child(nd, "MONTH")), d = num(child(nd, "DAY"));
    if (y !== undefined) l.year = y;
    if (m !== undefined) l.month = m;
    if (d !== undefined) l.day = d;
    if (child(nd, "LEAP")?.value.trim().toUpperCase() === "Y") l.leap = true;
    return Object.keys(l).length ? l : undefined;
  };
  const eventOf = (nd: GedNode | undefined): EventData | undefined => {
    if (!nd) return undefined;
    const e: EventData = {};
    const dn = child(nd, "DATE");
    if (dn) {
      const dv = parseDate(dn.value);
      const phrase = (child(dn, "PHRASE") ?? child(dn, "NOTE"))?.value;
      if (phrase) dv.phrase = unesc(phrase);
      if (Object.keys(dv).length) e.date = dv;
    }
    const pl = child(nd, "PLAC");
    if (pl && pl.value) e.place = unesc(pl.value);
    const lu = lunarOf(child(nd, "_LUNAR"));
    if (lu) e.lunar = lu;
    const era = child(nd, "_ERA");
    if (era) {
      const name = child(era, "NAME")?.value;
      if (name) {
        const ey = num(child(era, "YEAR"));
        e.era = ey === undefined ? { name: unesc(name) } : { name: unesc(name), year: ey };
      }
    }
    return e;
  };
  const parseName = (nd: GedNode | undefined): PersonName => {
    if (!nd) return {};
    const given = child(nd, "GIVN")?.value;
    const surname = child(nd, "SURN")?.value;
    if (given !== undefined || surname !== undefined) {
      return { ...(surname ? { surname: unesc(surname) } : {}), ...(given ? { given: unesc(given) } : {}) };
    }
    const m = /^(.*?)\/(.*?)\/(.*)$/.exec(nd.value);
    if (m) {
      const g = `${m[1] ?? ""} ${m[3] ?? ""}`.trim();
      const s = (m[2] ?? "").trim();
      return { ...(s ? { surname: unesc(s) } : {}), ...(g ? { given: unesc(g) } : {}) };
    }
    const g = nd.value.trim();
    return g ? { given: unesc(g) } : {};
  };

  // Chi / phái
  const branches: Branch[] = [];
  const branchByName = new Map<string, string>();
  for (const r of records.filter((x) => x.tag === "_BRANCH" && x.xref)) {
    const b: Branch = { uid: uidOf.get(r.xref!)!, name: unesc(child(r, "NAME")?.value ?? "") };
    const house = child(r, "_HOUSE")?.value;
    if (house) b.house = unesc(house);
    const hd = child(r, "_HEAD");
    if (hd) {
      const u = refUid(hd.value, hd.line);
      if (u) b.headUid = u;
    }
    const notes = noteText(children(r, "NOTE"));
    if (notes) b.notes = notes;
    branches.push(b);
    branchByName.set(b.name, b.uid);
  }

  // Người
  const persons: Person[] = [];
  const ignored = new Set<string>();
  for (const r of records.filter((x) => x.tag === "INDI" && x.xref)) {
    const p: Person = { uid: uidOf.get(r.xref!)!, name: parseName(child(r, "NAME")) };
    const sex = child(r, "SEX")?.value.trim().toUpperCase();
    if (sex === "M" || sex === "F" || sex === "U" || sex === "X") p.sex = sex as Sex;
    if (child(r, "RESN")?.value.trim().toLowerCase() === "privacy") p.restricted = true;
    const cn = child(r, "_COURTESY")?.value;
    if (cn) p.courtesyName = unesc(cn);
    const nn = child(r, "_NICKNAME")?.value;
    if (nn) p.nickname = unesc(nn);
    const ph = child(r, "_POSTHUMOUS")?.value;
    if (ph) p.posthumousName = unesc(ph);
    if (child(r, "_ROOT")?.value.trim().toUpperCase() === "Y") p.isRoot = true;
    const gn = num(child(r, "_GEN"));
    if (gn !== undefined) p.generation = gn;
    const bo = num(child(r, "_BIRTH_ORDER"));
    if (bo !== undefined) p.birthOrder = bo;

    const br = child(r, "_BRANCH");
    if (br) {
      if (isPtr(br.value)) {
        const u = refUid(br.value, br.line);
        if (u) p.branchUid = u;
      } else if (br.value) {
        // Tag cũ: _BRANCH mang tên chuỗi (SPEC §11) → tạo/dùng chi theo tên.
        const name = unesc(br.value);
        let u = branchByName.get(name);
        if (!u) {
          u = gen();
          branches.push({ uid: u, name });
          branchByName.set(name, u);
        }
        p.branchUid = u;
        issues.push({ code: "legacy-tag", message: `_BRANCH dạng chuỗi (cũ): "${name}"`, line: br.line });
      }
    }

    const birth = eventOf(child(r, "BIRT"));
    const death = eventOf(child(r, "DEAT"));
    const burial = eventOf(child(r, "BURI"));
    // Tag cũ _LUNAR_BIRTH / _LUNAR_DEATH
    for (const [tag, ev, key] of [["_LUNAR_BIRTH", birth, "birth"], ["_LUNAR_DEATH", death, "death"]] as const) {
      const legacy = child(r, tag);
      if (!legacy) continue;
      issues.push({ code: "legacy-tag", message: `Tag cũ ${tag}`, line: legacy.line });
      const lu = lunarOf(legacy);
      if (!lu) continue;
      if (ev) ev.lunar ??= lu;
      else if (key === "birth") p.birth = { lunar: lu };
      else p.death = { lunar: lu };
    }
    if (birth) p.birth = { ...p.birth, ...birth };
    if (death) p.death = { ...p.death, ...death };
    if (burial) p.burial = burial;
    const gio = lunarOf(child(r, "_GIO"));
    if (gio) p.anniversary = gio;
    const notes = noteText(children(r, "NOTE"));
    if (notes) p.notes = notes;

    for (const c of r.children) {
      if (!INDI_KNOWN.has(c.tag) && !ignored.has(c.tag)) {
        ignored.add(c.tag);
        issues.push({ code: "ignored-tag", message: `Tag ${c.tag} (INDI) chưa được SDK hỗ trợ, bỏ qua`, line: c.line });
      }
    }
    persons.push(p);
  }

  // Gia đình. PEDI nằm ở FAMC của người con, nên gom trước.
  const pedigree = new Map<string, Pedigree>(); // `${personXref}|${famXref}`
  for (const r of records.filter((x) => x.tag === "INDI" && x.xref)) {
    for (const fc of children(r, "FAMC")) {
      const pd = child(fc, "PEDI")?.value.trim().toLowerCase();
      if (pd === "birth" || pd === "adopted" || pd === "foster") pedigree.set(`${r.xref}|${fc.value.trim()}`, pd);
    }
  }
  const families: Family[] = [];
  for (const r of records.filter((x) => x.tag === "FAM" && x.xref)) {
    const f: Family = { uid: uidOf.get(r.xref!)!, children: [] };
    const hu = child(r, "HUSB");
    if (hu) {
      const u = refUid(hu.value, hu.line);
      if (u) f.husbandUid = u;
    }
    const wi = child(r, "WIFE");
    if (wi) {
      const u = refUid(wi.value, wi.line);
      if (u) f.wifeUid = u;
    }
    for (const ch of children(r, "CHIL")) {
      const u = refUid(ch.value, ch.line);
      if (!u) continue;
      const fc: FamilyChild = { personUid: u };
      const pd = pedigree.get(`${ch.value.trim()}|${r.xref}`);
      if (pd) fc.pedigree = pd;
      f.children.push(fc);
    }
    const so = num(child(r, "_SPOUSE_ORDER"));
    if (so !== undefined) f.spouseOrder = so;
    const un = child(r, "_UNION")?.value.trim();
    if (un === "marriage" || un === "remarriage" || un === "other") f.union = un;
    const mar = eventOf(child(r, "MARR"));
    if (mar && Object.keys(mar).length) f.marriage = mar;
    const notes = noteText(children(r, "NOTE"));
    if (notes) f.notes = notes;
    for (const c of r.children) {
      if (!FAM_KNOWN.has(c.tag) && !ignored.has(c.tag)) {
        ignored.add(c.tag);
        issues.push({ code: "ignored-tag", message: `Tag ${c.tag} (FAM) chưa được SDK hỗ trợ, bỏ qua`, line: c.line });
      }
    }
    families.push(f);
  }

  const tree: GedcomVnTree = { persons, families, branches };
  const clan = head ? child(head, "_CLAN") : undefined;
  if (clan) {
    const name = child(clan, "NAME")?.value;
    const desc = child(clan, "NOTE")?.value;
    tree.clan = { ...(name ? { name: unesc(name) } : {}), ...(desc ? { description: unesc(desc) } : {}) };
  }
  return { tree, profile, issues };
}
