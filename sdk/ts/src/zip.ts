/**
 * Đọc/ghi ZIP tối thiểu, không phụ thuộc thư viện ngoài. Dùng cho gói .gpvn.
 *
 * Ghi: chỉ phương thức "store" (không nén), tên UTF-8, thời gian cố định để kết quả tái lập được.
 * Đọc: "store" và "deflate" (qua DecompressionStream có sẵn trong Node ≥18 và trình duyệt hiện đại).
 * Không hỗ trợ: ZIP64, mã hoá, nhiều đĩa. Đây là tệp từ nguồn không tin cậy nên mọi giới hạn đều được ép.
 */

export class ZipError extends Error {
  constructor(
    public readonly code:
      | "not-a-zip"
      | "unsupported"
      | "unsafe-path"
      | "duplicate-entry"
      | "too-many-entries"
      | "too-large"
      | "bad-crc"
      | "truncated",
    message: string,
  ) {
    super(message);
    this.name = "ZipError";
  }
}

export interface ZipEntry {
  path: string;
  data: Uint8Array;
}

export interface ZipLimits {
  /** Số mục tối đa. Mặc định 10 000. */
  maxEntries?: number;
  /** Dung lượng giải nén tối đa của một mục. Mặc định 64 MiB. */
  maxEntryBytes?: number;
  /** Tổng dung lượng giải nén tối đa. Mặc định 512 MiB. */
  maxTotalBytes?: number;
}

const CRC_TABLE = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c >>> 0;
  }
  return t;
})();

export function crc32(data: Uint8Array): number {
  let c = 0xffffffff;
  for (let i = 0; i < data.length; i++) c = CRC_TABLE[(c ^ data[i]!) & 0xff]! ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

/**
 * Đường dẫn an toàn trong gói: tương đối, dùng "/", không "..", không "." , không rỗng,
 * không ký tự điều khiển, không "\" hay ":" (tránh ổ đĩa Windows), không kết thúc bằng "/".
 */
export function isSafeArchivePath(p: string): boolean {
  if (p.length === 0 || p.length > 512) return false;
  if (p.startsWith("/") || p.endsWith("/")) return false;
  // eslint-disable-next-line no-control-regex
  if (/[\\:\u0000-\u001f\u007f]/.test(p)) return false;
  return p.split("/").every((seg) => seg !== "" && seg !== "." && seg !== "..");
}

const enc = new TextEncoder();
const dec = new TextDecoder("utf-8", { fatal: true });

const DOS_DATE_1980_01_01 = 0x0021;

/** Tạo tệp ZIP (store). Ném ZipError nếu có đường dẫn không an toàn hoặc trùng. */
export function createZip(entries: ZipEntry[]): Uint8Array {
  const seen = new Set<string>();
  const chunks: Uint8Array[] = [];
  const central: Uint8Array[] = [];
  let offset = 0;
  if (entries.length > 0xffff) throw new ZipError("too-many-entries", "Quá nhiều mục cho ZIP thường");
  for (const e of entries) {
    if (!isSafeArchivePath(e.path)) throw new ZipError("unsafe-path", `Đường dẫn không an toàn: ${e.path}`);
    if (seen.has(e.path)) throw new ZipError("duplicate-entry", `Trùng mục: ${e.path}`);
    seen.add(e.path);
    if (e.data.length >= 0xffffffff || offset >= 0xffffffff) throw new ZipError("too-large", "Vượt giới hạn ZIP thường");
    const name = enc.encode(e.path);
    const crc = crc32(e.data);

    const local = new DataView(new ArrayBuffer(30));
    local.setUint32(0, 0x04034b50, true);
    local.setUint16(4, 20, true); // version needed
    local.setUint16(6, 0x0800, true); // flags: tên UTF-8
    local.setUint16(8, 0, true); // method: store
    local.setUint16(10, 0, true); // time
    local.setUint16(12, DOS_DATE_1980_01_01, true);
    local.setUint32(14, crc, true);
    local.setUint32(18, e.data.length, true);
    local.setUint32(22, e.data.length, true);
    local.setUint16(26, name.length, true);
    local.setUint16(28, 0, true);
    chunks.push(new Uint8Array(local.buffer), name, e.data);

    const cd = new DataView(new ArrayBuffer(46));
    cd.setUint32(0, 0x02014b50, true);
    cd.setUint16(4, 20, true); // version made by
    cd.setUint16(6, 20, true);
    cd.setUint16(8, 0x0800, true);
    cd.setUint16(10, 0, true);
    cd.setUint16(12, 0, true);
    cd.setUint16(14, DOS_DATE_1980_01_01, true);
    cd.setUint32(16, crc, true);
    cd.setUint32(20, e.data.length, true);
    cd.setUint32(24, e.data.length, true);
    cd.setUint16(28, name.length, true);
    cd.setUint32(42, offset, true);
    central.push(new Uint8Array(cd.buffer), name);

    offset += 30 + name.length + e.data.length;
  }
  const cdSize = central.reduce((s, c) => s + c.length, 0);
  const end = new DataView(new ArrayBuffer(22));
  end.setUint32(0, 0x06054b50, true);
  end.setUint16(8, entries.length, true);
  end.setUint16(10, entries.length, true);
  end.setUint32(12, cdSize, true);
  end.setUint32(16, offset, true);
  const all = [...chunks, ...central, new Uint8Array(end.buffer)];
  const out = new Uint8Array(all.reduce((s, c) => s + c.length, 0));
  let p = 0;
  for (const c of all) {
    out.set(c, p);
    p += c.length;
  }
  return out;
}

async function inflateRaw(data: Uint8Array, expected: number, maxBytes: number): Promise<Uint8Array> {
  const stream = new Blob([data as BlobPart]).stream().pipeThrough(new DecompressionStream("deflate-raw"));
  const reader = stream.getReader();
  const parts: Uint8Array[] = [];
  let total = 0;
  for (;;) {
    let r: ReadableStreamReadResult<Uint8Array>;
    try {
      r = await reader.read();
    } catch {
      throw new ZipError("truncated", "Dữ liệu nén bị hỏng");
    }
    if (r.done) break;
    total += r.value.length;
    // Ép cả giới hạn khai báo lẫn giới hạn tuyệt đối: chặn "bom giải nén" khai báo dối kích thước.
    if (total > expected || total > maxBytes) {
      await reader.cancel();
      throw new ZipError("too-large", "Dữ liệu giải nén vượt kích thước khai báo hoặc giới hạn");
    }
    parts.push(r.value);
  }
  if (total !== expected) throw new ZipError("truncated", "Kích thước giải nén không khớp khai báo");
  const out = new Uint8Array(total);
  let p = 0;
  for (const c of parts) {
    out.set(c, p);
    p += c.length;
  }
  return out;
}

/** Đọc ZIP, kiểm tra mọi giới hạn và đường dẫn. Ném ZipError khi không an toàn hoặc hỏng. */
export async function readZip(bytes: Uint8Array, limits: ZipLimits = {}): Promise<ZipEntry[]> {
  const maxEntries = limits.maxEntries ?? 10_000;
  const maxEntryBytes = limits.maxEntryBytes ?? 64 * 1024 * 1024;
  const maxTotalBytes = limits.maxTotalBytes ?? 512 * 1024 * 1024;
  const dv = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);

  // Tìm bản ghi cuối (EOCD) lùi từ cuối tệp, tối đa 64 KiB chú thích.
  let eocd = -1;
  for (let i = bytes.length - 22; i >= Math.max(0, bytes.length - 22 - 0xffff); i--) {
    if (dv.getUint32(i, true) === 0x06054b50) {
      eocd = i;
      break;
    }
  }
  if (eocd < 0) throw new ZipError("not-a-zip", "Không phải tệp ZIP (thiếu bản ghi cuối)");
  const count = dv.getUint16(eocd + 10, true);
  const cdSize = dv.getUint32(eocd + 12, true);
  const cdOffset = dv.getUint32(eocd + 16, true);
  if (count === 0xffff || cdSize === 0xffffffff || cdOffset === 0xffffffff) {
    throw new ZipError("unsupported", "ZIP64 chưa được hỗ trợ");
  }
  if (count > maxEntries) throw new ZipError("too-many-entries", `Gói có ${count} mục, vượt giới hạn ${maxEntries}`);
  if (cdOffset + cdSize > bytes.length) throw new ZipError("truncated", "Thư mục trung tâm nằm ngoài tệp");

  const out: ZipEntry[] = [];
  const seen = new Set<string>();
  let total = 0;
  let p = cdOffset;
  for (let i = 0; i < count; i++) {
    if (p + 46 > bytes.length || dv.getUint32(p, true) !== 0x02014b50) {
      throw new ZipError("not-a-zip", "Thư mục trung tâm hỏng");
    }
    const flags = dv.getUint16(p + 8, true);
    const method = dv.getUint16(p + 10, true);
    const crc = dv.getUint32(p + 16, true);
    const csize = dv.getUint32(p + 20, true);
    const usize = dv.getUint32(p + 24, true);
    const nameLen = dv.getUint16(p + 28, true);
    const extraLen = dv.getUint16(p + 30, true);
    const commentLen = dv.getUint16(p + 32, true);
    const localOff = dv.getUint32(p + 42, true);
    if (p + 46 + nameLen > bytes.length) throw new ZipError("truncated", "Tên mục nằm ngoài tệp");
    let name: string;
    try {
      name = dec.decode(bytes.subarray(p + 46, p + 46 + nameLen));
    } catch {
      throw new ZipError("unsafe-path", "Tên mục không phải UTF-8 hợp lệ");
    }
    p += 46 + nameLen + extraLen + commentLen;

    if (name.endsWith("/")) continue; // mục thư mục
    if (flags & 1) throw new ZipError("unsupported", `Mục mã hoá không được hỗ trợ: ${name}`);
    if (csize === 0xffffffff || usize === 0xffffffff || localOff === 0xffffffff) {
      throw new ZipError("unsupported", "ZIP64 chưa được hỗ trợ");
    }
    if (!isSafeArchivePath(name)) throw new ZipError("unsafe-path", `Đường dẫn không an toàn trong gói: ${name}`);
    if (seen.has(name)) throw new ZipError("duplicate-entry", `Trùng tên mục: ${name}`);
    seen.add(name);
    if (usize > maxEntryBytes) throw new ZipError("too-large", `Mục ${name} khai báo ${usize} byte, vượt giới hạn`);
    total += usize;
    if (total > maxTotalBytes) throw new ZipError("too-large", "Tổng dung lượng giải nén vượt giới hạn");

    if (localOff + 30 > bytes.length || dv.getUint32(localOff, true) !== 0x04034b50) {
      throw new ZipError("not-a-zip", `Header cục bộ của ${name} hỏng`);
    }
    const start = localOff + 30 + dv.getUint16(localOff + 26, true) + dv.getUint16(localOff + 28, true);
    if (start + csize > bytes.length) throw new ZipError("truncated", `Dữ liệu của ${name} bị cắt`);
    const raw = bytes.subarray(start, start + csize);
    let data: Uint8Array;
    if (method === 0) {
      if (csize !== usize) throw new ZipError("bad-crc", `Kích thước ${name} không khớp`);
      data = raw.slice();
    } else if (method === 8) {
      data = await inflateRaw(raw, usize, maxEntryBytes);
    } else {
      throw new ZipError("unsupported", `Phương thức nén ${method} không được hỗ trợ (${name})`);
    }
    if (crc32(data) !== crc) throw new ZipError("bad-crc", `CRC không khớp ở ${name}`);
    out.push({ path: name, data });
  }
  return out;
}
