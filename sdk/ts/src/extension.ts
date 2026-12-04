/** Lớp 2 của GEDCOM-VN: kiểu dữ liệu `extension.json` và kiểm tra tham chiếu liên tệp. */

import { isSafeArchivePath } from "./zip.js";

export interface ExtLunar {
  year?: number;
  month?: number;
  day?: number;
  leap?: boolean;
}

export interface RestingPlaceExt {
  uid: string;
  kind: "grave" | "ashes_temple" | "columbarium" | "scattered" | "other";
  name?: string;
  locationName?: string;
  locationDetail?: string;
  address?: string;
  latitude?: number;
  longitude?: number;
  orientation?: string;
  status?: "existing" | "relocated" | "lost";
  builtYear?: number;
  material?: string;
  notes?: string;
  cemetery?: { name: string; address?: string; latitude?: number; longitude?: number; notes?: string };
  occupants?: Array<{ personUid: string; note?: string }>;
  relocations?: Array<{ fromLabel?: string; movedOn?: string; calendar?: "gregorian" | "julian"; note?: string }>;
  photos?: Array<{ path: string; caption?: string; sort?: number }>;
}

export interface EventExt {
  uid: string;
  type: "custom" | "reunion" | "memorial" | "tomb_visit";
  title: string;
  solarDate?: string;
  calendar?: "gregorian" | "julian";
  lunar?: ExtLunar;
  isYearly?: boolean;
  relatedPersonUid?: string;
  restingPlaceUid?: string;
  notes?: string;
}

export interface HeritageExt {
  uid: string;
  category: "place" | "custom" | "story" | "artifact";
  status?: "active" | "draft" | "archived";
  title: string;
  summary?: string;
  body?: string;
  sections?: Array<{ heading: string; body: string }>;
  builtYear?: number;
  locationName?: string;
  address?: string;
  latitude?: number;
  longitude?: number;
  sort?: number;
  people?: Array<{ personUid: string; roleNote?: string }>;
  media?: Array<{
    kind: "photo" | "audio" | "video";
    path?: string;
    externalUrl?: string;
    caption?: string;
    durationSec?: number;
    sort?: number;
  }>;
}

export interface ExtensionData {
  gedcomVn: string;
  restingPlaces?: RestingPlaceExt[];
  events?: EventExt[];
  heritage?: HeritageExt[];
  [unknown: string]: unknown;
}

export type ExtensionIssueCode =
  | "bad-shape"
  | "duplicate-uid"
  | "unknown-person"
  | "unknown-resting-place"
  | "missing-media"
  | "unsafe-media-path"
  | "unreferenced-media";

export interface ExtensionIssue {
  code: ExtensionIssueCode;
  severity: "error" | "warning";
  message: string;
  /** Vị trí trong extension.json, ví dụ "restingPlaces[0].occupants[1]". */
  at: string;
}

export interface ExtensionContext {
  /** UID của mọi người trong tree.ged. */
  personUids: ReadonlySet<string>;
  /** Đường dẫn các tệp trong gói (null = không kiểm tra tồn tại tệp, ví dụ khi chưa đóng gói). */
  mediaPaths: ReadonlySet<string> | null;
}

const isObj = (x: unknown): x is Record<string, unknown> => typeof x === "object" && x !== null && !Array.isArray(x);

/**
 * Kiểm tra những gì JSON Schema không làm được: hình dạng tối thiểu để duyệt an toàn,
 * UID trùng, tham chiếu người / nơi an nghỉ / tệp media không tồn tại, đường dẫn media nguy hiểm.
 * Cấu trúc chi tiết từng trường do `spec/schema/extension.schema.json` bảo đảm (dùng Ajv).
 */
export function checkExtension(ext: unknown, ctx: ExtensionContext): ExtensionIssue[] {
  const issues: ExtensionIssue[] = [];
  const add = (code: ExtensionIssueCode, at: string, message: string, severity: "error" | "warning" = "error") =>
    issues.push({ code, severity, message, at });

  if (!isObj(ext)) {
    add("bad-shape", "$", "extension.json phải là một đối tượng JSON");
    return issues;
  }
  const arr = (key: string): unknown[] => {
    const v = ext[key];
    if (v === undefined) return [];
    if (!Array.isArray(v)) {
      add("bad-shape", key, `${key} phải là mảng`);
      return [];
    }
    return v;
  };
  const items = (key: string): Array<Record<string, unknown>> =>
    arr(key).flatMap((x, i) => {
      if (!isObj(x)) {
        add("bad-shape", `${key}[${i}]`, "mỗi mục phải là đối tượng");
        return [];
      }
      return [x];
    });

  const seenUid = new Map<string, string>();
  const uidOf = (o: Record<string, unknown>, at: string): string | undefined => {
    const u = o.uid;
    if (typeof u !== "string") {
      add("bad-shape", at, "thiếu uid dạng chuỗi");
      return undefined;
    }
    const prev = seenUid.get(u);
    if (prev) add("duplicate-uid", at, `uid ${u} trùng với ${prev}`);
    else seenUid.set(u, at);
    return u;
  };
  const usedMedia = new Set<string>();
  const checkPerson = (uid: unknown, at: string) => {
    if (typeof uid !== "string") return add("bad-shape", at, "personUid phải là chuỗi");
    if (!ctx.personUids.has(uid)) add("unknown-person", at, `personUid ${uid} không có trong tree.ged`);
  };
  const checkMedia = (path: unknown, at: string) => {
    if (typeof path !== "string") return add("bad-shape", at, "path phải là chuỗi");
    if (!path.startsWith("media/") || !isSafeArchivePath(path)) {
      return add("unsafe-media-path", at, `Đường dẫn media không an toàn: ${path}`);
    }
    usedMedia.add(path);
    if (ctx.mediaPaths && !ctx.mediaPaths.has(path)) add("missing-media", at, `Thiếu tệp ${path} trong gói`);
  };
  const subItems = (o: Record<string, unknown>, key: string, at: string): Array<Record<string, unknown>> => {
    const v = o[key];
    if (v === undefined) return [];
    if (!Array.isArray(v)) {
      add("bad-shape", `${at}.${key}`, `${key} phải là mảng`);
      return [];
    }
    return v.flatMap((x, i) => {
      if (!isObj(x)) {
        add("bad-shape", `${at}.${key}[${i}]`, "mỗi mục phải là đối tượng");
        return [];
      }
      return [x];
    });
  };

  const restingUids = new Set<string>();
  items("restingPlaces").forEach((rp, i) => {
    const at = `restingPlaces[${i}]`;
    const u = uidOf(rp, at);
    if (u) restingUids.add(u);
    subItems(rp, "occupants", at).forEach((o, j) => checkPerson(o.personUid, `${at}.occupants[${j}]`));
    subItems(rp, "photos", at).forEach((ph, j) => checkMedia(ph.path, `${at}.photos[${j}].path`));
  });
  items("events").forEach((ev, i) => {
    const at = `events[${i}]`;
    uidOf(ev, at);
    if (ev.relatedPersonUid !== undefined) checkPerson(ev.relatedPersonUid, `${at}.relatedPersonUid`);
    if (ev.restingPlaceUid !== undefined) {
      if (typeof ev.restingPlaceUid !== "string" || !restingUids.has(ev.restingPlaceUid)) {
        add("unknown-resting-place", `${at}.restingPlaceUid`, `restingPlaceUid ${String(ev.restingPlaceUid)} không có trong restingPlaces`);
      }
    }
  });
  items("heritage").forEach((h, i) => {
    const at = `heritage[${i}]`;
    uidOf(h, at);
    subItems(h, "people", at).forEach((o, j) => checkPerson(o.personUid, `${at}.people[${j}]`));
    subItems(h, "media", at).forEach((m, j) => {
      if (m.path !== undefined) checkMedia(m.path, `${at}.media[${j}].path`);
    });
  });

  if (ctx.mediaPaths) {
    for (const p of ctx.mediaPaths) {
      if (p.startsWith("media/") && !usedMedia.has(p)) add("unreferenced-media", p, `Tệp ${p} không được tham chiếu`, "warning");
    }
  }
  return issues;
}
