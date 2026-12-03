import { child, children, parseGedcom, walk, type GedNode, type ParseResult } from "./parse.js";

export type Severity = "error" | "warning";

export type IssueCode =
  | "syntax"
  | "level-skip"
  | "missing-head"
  | "missing-trlr"
  | "unsupported-version"
  | "missing-gedcomvn"
  | "missing-uid"
  | "bad-uid"
  | "duplicate-uid"
  | "dangling-pointer"
  | "lunar-range"
  | "leap-needs-month"
  | "undeclared-tag"
  | "legacy-tag";

export interface Issue {
  code: IssueCode;
  severity: Severity;
  message: string;
  line: number;
}

export interface ValidateResult {
  ok: boolean;
  profile: "7.0" | "5.5.1" | null;
  issues: Issue[];
}

const UUID_RE = /^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$/;
/** Tag cũ (SPEC §11): đọc được nhưng Writer không được ghi. */
const LEGACY_TAGS = new Set(["_LUNAR_BIRTH", "_LUNAR_DEATH"]);
/** Bản ghi mức 0 cần UID. */
const UID_RECORDS = new Set(["INDI", "FAM", "_BRANCH"]);
/** Tag mà giá trị là con trỏ tới bản ghi khác. */
const POINTER_TAGS = new Set(["HUSB", "WIFE", "CHIL", "FAMC", "FAMS", "_HEAD", "_BRANCH"]);

function isPointer(v: string): boolean {
  return /^@[^@\s]+@$/.test(v);
}

/**
 * Kiểm tra tệp lớp 1 theo quy tắc Writer của SPEC (§3, §4, §6, §8, §12, §17).
 * Chỉ đọc; không sửa gì. `ok` = không có lỗi mức "error".
 */
export function validateGedcom(input: string | ParseResult): ValidateResult {
  const parsed = typeof input === "string" ? parseGedcom(input) : input;
  const issues: Issue[] = parsed.issues.map((p) => ({
    code: p.code === "empty" ? "syntax" : p.code,
    severity: "error" as const,
    message: p.message,
    line: p.line,
  }));
  const add = (code: IssueCode, message: string, line: number, severity: Severity = "error") =>
    issues.push({ code, severity, message, line });

  const { records } = parsed;
  const head = records.find((r) => r.tag === "HEAD");
  let profile: "7.0" | "5.5.1" | null = null;

  if (!head) {
    add("missing-head", "Thiếu bản ghi HEAD", 1);
  } else {
    const vers = child(child(head, "GEDC") ?? head, "VERS")?.value.trim();
    if (vers === "7.0" || vers === "5.5.1") profile = vers;
    else add("unsupported-version", `GEDC.VERS "${vers ?? ""}" không được hỗ trợ (cần 7.0 hoặc 5.5.1)`, head.line);
    if (!child(head, "_GEDCOMVN")) {
      add("missing-gedcomvn", "Thiếu HEAD._GEDCOMVN (dấu hiệu nhận biết GEDCOM-VN)", head.line);
    }
  }
  if (!records.some((r) => r.tag === "TRLR")) {
    add("missing-trlr", "Thiếu bản ghi TRLR cuối tệp", records.at(-1)?.line ?? 1);
  }

  // UID
  const uidTag = profile === "5.5.1" ? "_UID" : "UID";
  const seenUid = new Map<string, number>();
  for (const r of records) {
    if (!UID_RECORDS.has(r.tag)) continue;
    const u = child(r, uidTag);
    if (!u) {
      add("missing-uid", `${r.tag} ${r.xref ?? ""} thiếu ${uidTag}`, r.line);
      continue;
    }
    const v = u.value.trim();
    if (!UUID_RE.test(v)) add("bad-uid", `${uidTag} "${v}" không phải UUID`, u.line);
    const prev = seenUid.get(v.toLowerCase());
    if (prev !== undefined) add("duplicate-uid", `UID "${v}" trùng với dòng ${prev}`, u.line);
    else seenUid.set(v.toLowerCase(), u.line);
  }

  // Con trỏ
  const defined = new Set(records.map((r) => r.xref).filter((x): x is string => !!x));
  for (const n of walk(records)) {
    if (POINTER_TAGS.has(n.tag) && n.level > 0 && isPointer(n.value) && !defined.has(n.value)) {
      add("dangling-pointer", `${n.tag} trỏ tới ${n.value} không tồn tại`, n.line);
    }
  }

  // Âm lịch
  for (const n of walk(records)) {
    if (n.tag === "_LUNAR" || n.tag === "_GIO") {
      checkLunar(n, add);
    }
    if (LEGACY_TAGS.has(n.tag)) {
      add("legacy-tag", `Tag cũ ${n.tag}; Writer không được ghi (SPEC §11)`, n.line, "warning");
    }
  }

  // Khai báo tag mở rộng (chỉ hồ sơ 7.0)
  if (profile === "7.0" && head) {
    const declared = new Set(
      children(child(head, "SCHMA") ?? head, "TAG").map((t) => t.value.trim().split(/\s+/)[0]!),
    );
    const reported = new Set<string>();
    for (const n of walk(records)) {
      if (!n.tag.startsWith("_")) continue;
      if (!declared.has(n.tag) && !reported.has(n.tag)) {
        reported.add(n.tag);
        add("undeclared-tag", `Tag ${n.tag} chưa khai báo trong HEAD.SCHMA`, n.line);
      }
    }
  }

  issues.sort((a, b) => a.line - b.line);
  return { ok: !issues.some((i) => i.severity === "error"), profile, issues };
}

function checkLunar(
  n: GedNode,
  add: (code: IssueCode, message: string, line: number, severity?: Severity) => void,
): void {
  const num = (tag: string) => {
    const c = child(n, tag);
    return c ? Number(c.value.trim()) : undefined;
  };
  const month = num("MONTH");
  const day = num("DAY");
  const leap = child(n, "LEAP");
  if (month !== undefined && !(Number.isInteger(month) && month >= 1 && month <= 12)) {
    add("lunar-range", `MONTH ${month} ngoài 1–12`, child(n, "MONTH")!.line);
  }
  if (day !== undefined && !(Number.isInteger(day) && day >= 1 && day <= 30)) {
    add("lunar-range", `DAY ${day} ngoài 1–30`, child(n, "DAY")!.line);
  }
  if (leap && month === undefined) {
    add("leap-needs-month", "LEAP chỉ hợp lệ khi có MONTH", leap.line);
  }
}
