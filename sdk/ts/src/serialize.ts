import { formatDate, type Profile } from "./date.js";
import type { EventData, Family, GedcomVnTree, Lunar, Person } from "./model.js";

/** Phiên bản chuẩn mà bản SDK này ghi ra. */
export const GEDCOM_VN_VERSION = "0.1";
const SPEC_URI = "https://github.com/hkthao/gedcom-vn/blob/main/spec/SPEC.md";

export interface SerializeOptions {
  /** Mặc định "7.0". */
  profile?: Profile;
  /** Ngày ghi ở HEAD. Mặc định: hiện tại. */
  now?: Date;
  generator?: { name: string; version?: string };
}

interface Node {
  tag: string;
  value?: string;
  xref?: string;
  /** Giá trị ghi nguyên văn, không escape '@' (con trỏ @I1@, escape lịch @#DJULIAN@). */
  pointer?: boolean;
  children: Node[];
}

const n = (tag: string, value?: string | number, children: Node[] = []): Node => ({
  tag,
  ...(value === undefined ? {} : { value: String(value) }),
  children,
});
const ptr = (tag: string, target: string): Node => ({ tag, value: target, pointer: true, children: [] });
/** Nút mà giá trị phải ghi nguyên văn. */
const verbatim = (tag: string, value: string, children: Node[] = []): Node => ({ tag, value, pointer: true, children });
const compact = (xs: Array<Node | undefined | false>): Node[] => xs.filter((x): x is Node => !!x);

const MONTH_ABBR = ["JAN", "FEB", "MAR", "APR", "MAY", "JUN", "JUL", "AUG", "SEP", "OCT", "NOV", "DEC"];

export function serializeGedcom(tree: GedcomVnTree, opts: SerializeOptions = {}): string {
  const profile: Profile = opts.profile ?? "7.0";
  const uidTag = profile === "7.0" ? "UID" : "_UID";
  const now = opts.now ?? new Date();

  const personPtr = new Map(tree.persons.map((p, i) => [p.uid, `@I${i + 1}@`]));
  const famPtr = new Map(tree.families.map((f, i) => [f.uid, `@F${i + 1}@`]));
  const branchPtr = new Map(tree.branches.map((b, i) => [b.uid, `@B${i + 1}@`]));
  const pp = (uid: string | undefined) => (uid ? personPtr.get(uid) : undefined);

  const lunarNode = (l: Lunar | undefined): Node | undefined => {
    if (!l) return undefined;
    const kids = compact([
      l.year !== undefined && n("YEAR", l.year),
      l.month !== undefined && n("MONTH", l.month),
      l.day !== undefined && n("DAY", l.day),
      l.leap && l.month !== undefined && n("LEAP", "Y"),
    ]);
    return kids.length ? n("_LUNAR", undefined, kids) : undefined;
  };

  const eventNode = (tag: string, e: EventData | undefined, yIfEmpty = false): Node | undefined => {
    if (!e) return undefined;
    const dateStr = e.date ? formatDate(e.date, profile) : null;
    const dateNode = dateStr
      ? verbatim("DATE", dateStr, e.date?.phrase ? [n(profile === "7.0" ? "PHRASE" : "NOTE", e.date.phrase)] : [])
      : undefined;
    const kids = compact([
      dateNode,
      e.place ? n("PLAC", e.place) : undefined,
      lunarNode(e.lunar),
      e.era ? n("_ERA", undefined, compact([n("NAME", e.era.name), e.era.year !== undefined && n("YEAR", e.era.year)])) : undefined,
    ]);
    if (!kids.length) return yIfEmpty ? n(tag, "Y") : undefined;
    return n(tag, undefined, kids);
  };

  const personNode = (p: Person): Node => {
    const { surname, given } = p.name;
    const nameValue = surname ? `/${surname}/${given ? " " + given : ""}` : (given ?? "");
    const famsOf = tree.families.filter((f) => f.husbandUid === p.uid || f.wifeUid === p.uid);
    const famcOf = tree.families.flatMap((f) => f.children.filter((c) => c.personUid === p.uid).map((c) => ({ f, c })));
    return {
      tag: "INDI",
      xref: personPtr.get(p.uid)!,
      children: compact([
        n(uidTag, p.uid),
        n("NAME", nameValue, compact([given ? n("GIVN", given) : undefined, surname ? n("SURN", surname) : undefined])),
        p.sex ? n("SEX", p.sex) : undefined,
        p.restricted ? n("RESN", profile === "7.0" ? "PRIVACY" : "privacy") : undefined,
        p.courtesyName ? n("_COURTESY", p.courtesyName) : undefined,
        p.nickname ? n("_NICKNAME", p.nickname) : undefined,
        p.posthumousName ? n("_POSTHUMOUS", p.posthumousName) : undefined,
        p.isRoot ? n("_ROOT", "Y") : undefined,
        p.generation !== undefined ? n("_GEN", p.generation) : undefined,
        p.branchUid && branchPtr.has(p.branchUid) ? ptr("_BRANCH", branchPtr.get(p.branchUid)!) : undefined,
        p.birthOrder !== undefined ? n("_BIRTH_ORDER", p.birthOrder) : undefined,
        eventNode("BIRT", p.birth),
        eventNode("DEAT", p.death, true),
        eventNode("BURI", p.burial),
        p.anniversary && lunarNode(p.anniversary)
          ? n("_GIO", undefined, lunarNode(p.anniversary)!.children)
          : undefined,
        p.notes ? n("NOTE", p.notes) : undefined,
        ...famcOf.map(({ f, c }) => ({
          ...ptr("FAMC", famPtr.get(f.uid)!),
          children: c.pedigree ? [n("PEDI", profile === "7.0" ? c.pedigree.toUpperCase() : c.pedigree)] : [],
        })),
        ...famsOf.map((f) => ptr("FAMS", famPtr.get(f.uid)!)),
      ]),
    };
  };

  const familyNode = (f: Family): Node => ({
    tag: "FAM",
    xref: famPtr.get(f.uid)!,
    children: compact([
      n(uidTag, f.uid),
      pp(f.husbandUid) ? ptr("HUSB", pp(f.husbandUid)!) : undefined,
      pp(f.wifeUid) ? ptr("WIFE", pp(f.wifeUid)!) : undefined,
      ...f.children.filter((c) => pp(c.personUid)).map((c) => ptr("CHIL", pp(c.personUid)!)),
      f.spouseOrder !== undefined ? n("_SPOUSE_ORDER", f.spouseOrder) : undefined,
      f.union ? n("_UNION", f.union) : undefined,
      eventNode("MARR", f.marriage),
      f.notes ? n("NOTE", f.notes) : undefined,
    ]),
  });

  const records: Node[] = [
    ...tree.branches.map<Node>((b) => ({
      tag: "_BRANCH",
      xref: branchPtr.get(b.uid)!,
      children: compact([
        n(uidTag, b.uid),
        n("NAME", b.name),
        b.house ? n("_HOUSE", b.house) : undefined,
        pp(b.headUid) ? ptr("_HEAD", pp(b.headUid)!) : undefined,
        b.notes ? n("NOTE", b.notes) : undefined,
      ]),
    })),
    ...tree.persons.map(personNode),
    ...tree.families.map(familyNode),
  ];

  // HEAD — khai báo SCHMA cho mọi tag mở rộng thực sự được dùng (hồ sơ 7.0).
  const clanNode =
    tree.clan && (tree.clan.name || tree.clan.description)
      ? n("_CLAN", undefined, compact([tree.clan.name ? n("NAME", tree.clan.name) : undefined, tree.clan.description ? n("NOTE", tree.clan.description) : undefined]))
      : undefined;
  const headKids: Node[] = compact([
    n("GEDC", undefined, profile === "7.0" ? [n("VERS", "7.0")] : [n("VERS", "5.5.1"), n("FORM", "LINEAGE-LINKED")]),
    profile === "5.5.1" ? n("CHAR", "UTF-8") : undefined,
    n("_GEDCOMVN", GEDCOM_VN_VERSION),
    n("SOUR", opts.generator?.name ?? "gedcom-vn-sdk", opts.generator?.version ? [n("VERS", opts.generator.version)] : [n("VERS", "0.0.1")]),
    n("DATE", `${now.getUTCDate()} ${MONTH_ABBR[now.getUTCMonth()]} ${now.getUTCFullYear()}`),
    n("LANG", "vi"),
    clanNode,
  ]);
  if (profile === "7.0") {
    const used = new Set<string>();
    const collect = (ns: Node[]) => {
      for (const x of ns) {
        if (x.tag.startsWith("_")) used.add(x.tag);
        collect(x.children);
      }
    };
    collect(headKids);
    collect(records);
    headKids.push(n("SCHMA", undefined, [...used].sort().map((t) => n("TAG", `${t} ${SPEC_URI}#${t}`))));
  }

  const out: string[] = [];
  print(out, { tag: "HEAD", children: headKids }, 0, profile);
  for (const r of records) print(out, r, 0, profile);
  out.push("0 TRLR");
  return out.join("\n") + "\n";
}

const MAX_LINE = 200;

function escapeText(v: string, profile: Profile): string {
  return profile === "5.5.1" ? v.replace(/@/g, "@@") : v.startsWith("@") ? "@" + v : v;
}

/** Cắt chuỗi dài thành nhiều đoạn, không cắt giữa cặp thay thế (surrogate pair). */
function chunk(s: string): string[] {
  const parts: string[] = [];
  let i = 0;
  while (i < s.length) {
    let end = Math.min(i + MAX_LINE, s.length);
    if (end < s.length) {
      const c = s.charCodeAt(end - 1);
      if (c >= 0xd800 && c <= 0xdbff) end--;
    }
    parts.push(s.slice(i, end));
    i = end;
  }
  return parts.length ? parts : [""];
}

function print(out: string[], node: Node, level: number, profile: Profile): void {
  const head = `${level}${node.xref ? " " + node.xref : ""} ${node.tag}`;
  if (node.value === undefined) {
    out.push(head);
  } else if (node.pointer) {
    out.push(`${head} ${node.value}`);
  } else {
    const lines = escapeText(node.value, profile).split(/\r\n|\n|\r/);
    const first = lines[0] ?? "";
    const pieces = profile === "5.5.1" ? chunk(first) : [first];
    out.push(pieces[0] === "" ? head : `${head} ${pieces[0]}`);
    for (const extra of pieces.slice(1)) out.push(`${level + 1} CONC ${extra}`);
    for (const line of lines.slice(1)) {
      const ps = profile === "5.5.1" ? chunk(line) : [line];
      out.push(ps[0] === "" ? `${level + 1} CONT` : `${level + 1} CONT ${ps[0]}`);
      for (const extra of ps.slice(1)) out.push(`${level + 1} CONC ${extra}`);
    }
  }
  for (const c of node.children) print(out, c, level + 1, profile);
}
