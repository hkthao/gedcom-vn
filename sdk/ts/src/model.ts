/** Mô hình dữ liệu trung gian của GEDCOM-VN. Mọi tham chiếu giữa các bản ghi dùng UID, không dùng con trỏ @I1@. */

export type Calendar = "gregorian" | "julian";

export interface DateValue {
  year?: number;
  /** 1–12 */
  month?: number;
  /** 1–31, chỉ có nghĩa khi có month */
  day?: number;
  /** Mặc định gregorian. Ngày trước 15/10/1582 nên là julian (SPEC §6.4). */
  calendar?: Calendar;
  qualifier?: "ABT" | "BEF" | "AFT";
  /** Cụm chữ nguyên văn đi kèm ngày (ví dụ niên hiệu). */
  phrase?: string;
  /** Giá trị nguyên văn cho dạng chưa hỗ trợ có cấu trúc (BET…AND, lịch Do Thái…). Được ghi lại y nguyên. */
  raw?: string;
}

export interface Lunar {
  year?: number;
  month?: number;
  day?: number;
  /** Tháng nhuận; chỉ hợp lệ khi có month. */
  leap?: boolean;
}

export interface Era {
  name: string;
  year?: number;
}

export interface EventData {
  date?: DateValue;
  place?: string;
  lunar?: Lunar;
  era?: Era;
}

export interface PersonName {
  surname?: string;
  given?: string;
}

export type Sex = "M" | "F" | "U" | "X";
export type Pedigree = "birth" | "adopted" | "foster";

export interface Person {
  uid: string;
  name: PersonName;
  sex?: Sex;
  courtesyName?: string;
  nickname?: string;
  posthumousName?: string;
  generation?: number;
  isRoot?: boolean;
  branchUid?: string;
  birthOrder?: number;
  birth?: EventData;
  /** Có đối tượng (kể cả rỗng) = đã mất; vắng = còn sống / chưa rõ. */
  death?: EventData;
  burial?: EventData;
  /** Ngày giỗ hằng năm (âm lịch, không có năm). */
  anniversary?: Lunar;
  notes?: string;
  /** RESN PRIVACY: không hiển thị công khai (đặt khi ẩn người còn sống). */
  restricted?: boolean;
}

export interface FamilyChild {
  personUid: string;
  pedigree?: Pedigree;
}

export interface Family {
  uid: string;
  husbandUid?: string;
  wifeUid?: string;
  children: FamilyChild[];
  spouseOrder?: number;
  union?: "marriage" | "remarriage" | "other";
  marriage?: EventData;
  notes?: string;
}

export interface Branch {
  uid: string;
  name: string;
  /** Nhà thờ họ của chi. */
  house?: string;
  headUid?: string;
  notes?: string;
}

export interface Clan {
  name?: string;
  description?: string;
}

export interface GedcomVnTree {
  clan?: Clan;
  persons: Person[];
  families: Family[];
  branches: Branch[];
}
