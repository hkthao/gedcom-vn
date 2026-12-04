import type { ExtensionData } from "./extension.js";
import type { GedcomVnTree, Person } from "./model.js";

export interface RedactOptions {
  /** Coi người sinh trước năm này mà không có ngày mất là đã mất (mặc định: không suy đoán). */
  assumeDeceasedIfBornBefore?: number;
  /** Giữ lại năm sinh của người còn sống (SPEC §15, ngoại lệ). */
  keepBirthYear?: boolean;
  /** Chuỗi thay cho tên. Mặc định "Người còn sống". */
  placeholderName?: string;
}

/** Còn sống = không có thông tin mất (SPEC §15). */
export function isLiving(p: Person, opts: RedactOptions = {}): boolean {
  if (p.death) return false;
  const cutoff = opts.assumeDeceasedIfBornBefore;
  const by = p.birth?.date?.year;
  return !(cutoff !== undefined && by !== undefined && by < cutoff);
}

/**
 * Ẩn người còn sống (SPEC §15): giữ cấu trúc cây (quan hệ, UID, đời, chi), thay tên bằng chuỗi trung tính,
 * bỏ ngày, nơi chốn, âm lịch, giỗ, ghi chú và các tên khác, đặt RESN PRIVACY.
 * Gia đình mà một bên còn sống thì bỏ sự kiện hôn nhân và ghi chú. Không sửa đối tượng đầu vào.
 */
export function redactLiving(tree: GedcomVnTree, opts: RedactOptions = {}): GedcomVnTree {
  const living = new Set(tree.persons.filter((p) => isLiving(p, opts)).map((p) => p.uid));
  const placeholder = opts.placeholderName ?? "Người còn sống";
  return {
    ...(tree.clan ? { clan: { ...tree.clan } } : {}),
    branches: tree.branches.map((b) => ({ ...b })),
    persons: tree.persons.map((p) => {
      if (!living.has(p.uid)) return structuredClone(p);
      const out: Person = {
        uid: p.uid,
        name: { given: placeholder },
        restricted: true,
        ...(p.sex ? { sex: p.sex } : {}),
        ...(p.generation !== undefined ? { generation: p.generation } : {}),
        ...(p.isRoot ? { isRoot: true } : {}),
        ...(p.branchUid ? { branchUid: p.branchUid } : {}),
        ...(p.birthOrder !== undefined ? { birthOrder: p.birthOrder } : {}),
      };
      const by = p.birth?.date?.year;
      if (opts.keepBirthYear && by !== undefined) out.birth = { date: { year: by } };
      return out;
    }),
    families: tree.families.map((f) => {
      const touchesLiving = (f.husbandUid && living.has(f.husbandUid)) || (f.wifeUid && living.has(f.wifeUid));
      const { marriage: _m, notes: _n, ...rest } = structuredClone(f);
      return touchesLiving ? rest : structuredClone(f);
    }),
  };
}

/**
 * Ẩn phần lớp 2 liên quan người còn sống: bỏ người đó khỏi `occupants` / `people`,
 * bỏ sự kiện gắn với họ. Trả bản mới, không sửa đầu vào.
 */
export function redactExtension(ext: ExtensionData, tree: GedcomVnTree, opts: RedactOptions = {}): ExtensionData {
  const living = new Set(tree.persons.filter((p) => isLiving(p, opts)).map((p) => p.uid));
  const out = structuredClone(ext);
  for (const rp of out.restingPlaces ?? []) {
    if (rp.occupants) rp.occupants = rp.occupants.filter((o) => !living.has(o.personUid));
  }
  if (out.events) out.events = out.events.filter((e) => !(e.relatedPersonUid && living.has(e.relatedPersonUid)));
  for (const h of out.heritage ?? []) {
    if (h.people) h.people = h.people.filter((o) => !living.has(o.personUid));
  }
  return out;
}
