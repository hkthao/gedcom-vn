import type { DateValue } from "./model.js";

export type Profile = "7.0" | "5.5.1";

const MONTHS = ["JAN", "FEB", "MAR", "APR", "MAY", "JUN", "JUL", "AUG", "SEP", "OCT", "NOV", "DEC"];

/** Ghi ngày theo GEDCOM. Trả null nếu không có gì để ghi. */
export function formatDate(d: DateValue, profile: Profile): string | null {
  if (d.year === undefined) return d.raw ?? null;
  const parts: string[] = [];
  if (d.month !== undefined && d.day !== undefined) parts.push(String(d.day));
  if (d.month !== undefined) parts.push(MONTHS[d.month - 1] ?? "");
  parts.push(String(d.year));
  let out = parts.filter(Boolean).join(" ");
  if (d.calendar === "julian") out = (profile === "7.0" ? "JULIAN " : "@#DJULIAN@ ") + out;
  if (d.qualifier) out = `${d.qualifier} ${out}`;
  return out;
}

/** Đọc ngày GEDCOM. Dạng chưa hỗ trợ có cấu trúc được giữ nguyên trong `raw`. */
export function parseDate(value: string): DateValue {
  const raw = value.trim();
  if (raw === "") return {};
  const tokens = raw.split(/\s+/);
  let i = 0;
  const out: DateValue = {};
  const first = tokens[0]!.toUpperCase();
  if (first === "ABT" || first === "BEF" || first === "AFT") {
    out.qualifier = first;
    i++;
  }
  const cal = (tokens[i] ?? "").toUpperCase();
  if (cal === "JULIAN" || cal === "@#DJULIAN@") {
    out.calendar = "julian";
    i++;
  } else if (cal === "GREGORIAN" || cal === "@#DGREGORIAN@") {
    i++;
  }
  const rest = tokens.slice(i);
  const nums = (s: string | undefined) => (s !== undefined && /^\d{1,4}$/.test(s) ? Number(s) : undefined);
  const monthIdx = (s: string | undefined) => (s === undefined ? -1 : MONTHS.indexOf(s.toUpperCase()));
  let year: number | undefined;
  if (rest.length === 1) {
    year = nums(rest[0]);
  } else if (rest.length === 2 && monthIdx(rest[0]) >= 0) {
    out.month = monthIdx(rest[0]) + 1;
    year = nums(rest[1]);
  } else if (rest.length === 3 && monthIdx(rest[1]) >= 0) {
    const day = nums(rest[0]);
    if (day !== undefined && day >= 1 && day <= 31) out.day = day;
    out.month = monthIdx(rest[1]) + 1;
    year = nums(rest[2]);
  }
  if (year === undefined || year < 1 || (rest.length === 3 && out.day === undefined)) return { raw };
  out.year = year;
  return out;
}
