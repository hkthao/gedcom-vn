import { checkExtension, type ExtensionData, type ExtensionIssue } from "./extension.js";
import type { Profile } from "./date.js";
import type { GedcomVnTree } from "./model.js";
import { readGedcomVn, type ReadIssue } from "./read.js";
import { redactExtension, redactLiving, type RedactOptions } from "./redact.js";
import { GEDCOM_VN_VERSION, serializeGedcom } from "./serialize.js";
import { validateGedcom, type ValidateResult } from "./validate.js";
import { createZip, isSafeArchivePath, readZip, ZipError, type ZipLimits } from "./zip.js";

export class GpvnError extends Error {
  constructor(
    public readonly code:
      | "missing-manifest"
      | "missing-tree"
      | "bad-json"
      | "invalid-extension"
      | "missing-media"
      | "zip",
    message: string,
    public readonly issues: ExtensionIssue[] = [],
  ) {
    super(message);
    this.name = "GpvnError";
  }
}

export interface Manifest {
  gedcomVn: string;
  profile: Profile;
  generator: { name: string; version?: string };
  createdAt: string;
  redactedLiving: boolean;
  files: Array<{ path: string; sha256: string }>;
}

export interface WriteGpvnInput {
  tree: GedcomVnTree;
  extension?: Omit<ExtensionData, "gedcomVn"> & { gedcomVn?: string };
  /** Tệp media, khoá là đường dẫn trong gói (bắt đầu bằng "media/"). */
  media?: ReadonlyMap<string, Uint8Array>;
  profile?: Profile;
  now?: Date;
  generator?: { name: string; version?: string };
  /** Ẩn người còn sống (SPEC §15). Truyền `true` hoặc tuỳ chọn chi tiết. */
  redactLiving?: boolean | RedactOptions;
}

async function sha256Hex(data: Uint8Array): Promise<string> {
  const d = await globalThis.crypto.subtle.digest("SHA-256", data as BufferSource);
  return [...new Uint8Array(d)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

const enc = new TextEncoder();
const dec = new TextDecoder("utf-8", { fatal: true });

/** Đóng gói `.gpvn`. Ném GpvnError nếu extension tham chiếu người/tệp không tồn tại. */
export async function writeGpvn(input: WriteGpvnInput): Promise<Uint8Array> {
  const profile = input.profile ?? "7.0";
  const redact = input.redactLiving ? (input.redactLiving === true ? {} : input.redactLiving) : undefined;
  const tree = redact ? redactLiving(input.tree, redact) : input.tree;
  const sourceExt: ExtensionData = { ...(input.extension ?? {}), gedcomVn: input.extension?.gedcomVn ?? GEDCOM_VN_VERSION };
  // Ẩn phần lớp 2 dựa trên cây GỐC (cần biết ai còn sống), không phải cây đã ẩn.
  const ext = redact ? redactExtension(sourceExt, input.tree, redact) : sourceExt;
  ext.gedcomVn = GEDCOM_VN_VERSION;

  const media = input.media ?? new Map<string, Uint8Array>();
  const issues = checkExtension(ext, {
    personUids: new Set(tree.persons.map((p) => p.uid)),
    mediaPaths: new Set(media.keys()),
  });
  const errors = issues.filter((i) => i.severity === "error");
  if (errors.length) throw new GpvnError("invalid-extension", `extension.json không hợp lệ: ${errors[0]!.message}`, errors);

  // Chỉ đóng gói media được tham chiếu (sau khi ẩn).
  const referenced = new Set<string>();
  for (const rp of ext.restingPlaces ?? []) for (const ph of rp.photos ?? []) referenced.add(ph.path);
  for (const h of ext.heritage ?? []) for (const m of h.media ?? []) if (m.path) referenced.add(m.path);

  const files: Array<{ path: string; data: Uint8Array }> = [
    { path: "tree.ged", data: enc.encode(serializeGedcom(tree, { profile, ...(input.now ? { now: input.now } : {}), ...(input.generator ? { generator: input.generator } : {}) })) },
    { path: "extension.json", data: enc.encode(JSON.stringify(ext, null, 2) + "\n") },
    ...[...referenced].sort().map((path) => ({ path, data: media.get(path)! })),
  ];
  const manifest: Manifest = {
    gedcomVn: GEDCOM_VN_VERSION,
    profile,
    generator: input.generator ?? { name: "gedcom-vn-sdk", version: "0.0.1" },
    createdAt: (input.now ?? new Date()).toISOString().replace(/\.\d{3}Z$/, "Z"),
    redactedLiving: !!redact,
    files: await Promise.all(files.map(async (f) => ({ path: f.path, sha256: await sha256Hex(f.data) }))),
  };
  return createZip([{ path: "manifest.json", data: enc.encode(JSON.stringify(manifest, null, 2) + "\n") }, ...files]);
}

export type GpvnIssueCode =
  | "bad-manifest"
  | "checksum-mismatch"
  | "missing-file"
  | "unlisted-file"
  | "version-newer";

export interface GpvnIssue {
  code: GpvnIssueCode;
  severity: "error" | "warning";
  message: string;
  path?: string;
}

export interface ReadGpvnResult {
  manifest: Manifest | null;
  tree: GedcomVnTree;
  /** Văn bản tree.ged gốc. */
  treeText: string;
  /** Kết quả kiểm tra quy tắc Writer cho tree.ged. */
  validation: ValidateResult;
  treeIssues: ReadIssue[];
  extension: ExtensionData | null;
  extensionIssues: ExtensionIssue[];
  media: Map<string, Uint8Array>;
  issues: GpvnIssue[];
  /** Không có lỗi mức "error" ở bất kỳ nhóm nào (không tính cảnh báo). */
  ok: boolean;
}

export interface ReadGpvnOptions extends ZipLimits {
  generateUid?: () => string;
}

function parseJson(data: Uint8Array, what: string): unknown {
  try {
    return JSON.parse(dec.decode(data));
  } catch {
    throw new GpvnError("bad-json", `${what} không phải JSON/UTF-8 hợp lệ`);
  }
}

/**
 * Đọc gói `.gpvn` từ byte. Ném GpvnError khi gói không dùng được (không phải zip, thiếu manifest/tree,
 * đường dẫn nguy hiểm, vượt giới hạn). Mọi vấn đề còn lại nằm trong các danh sách `issues`.
 */
export async function readGpvn(bytes: Uint8Array, opts: ReadGpvnOptions = {}): Promise<ReadGpvnResult> {
  let entries;
  try {
    entries = await readZip(bytes, opts);
  } catch (e) {
    if (e instanceof ZipError) throw new GpvnError("zip", `${e.code}: ${e.message}`);
    throw e;
  }
  const files = new Map(entries.map((e) => [e.path, e.data]));
  const manifestData = files.get("manifest.json");
  if (!manifestData) throw new GpvnError("missing-manifest", "Gói thiếu manifest.json");
  const treeData = files.get("tree.ged");
  if (!treeData) throw new GpvnError("missing-tree", "Gói thiếu tree.ged");

  const issues: GpvnIssue[] = [];
  const add = (code: GpvnIssueCode, message: string, severity: "error" | "warning" = "error", path?: string) =>
    issues.push({ code, severity, message, ...(path ? { path } : {}) });

  // manifest
  const rawManifest = parseJson(manifestData, "manifest.json") as Partial<Manifest> | null;
  let manifest: Manifest | null = null;
  if (
    rawManifest && typeof rawManifest === "object" &&
    typeof rawManifest.gedcomVn === "string" && /^\d+\.\d+$/.test(rawManifest.gedcomVn) &&
    (rawManifest.profile === "7.0" || rawManifest.profile === "5.5.1") &&
    Array.isArray(rawManifest.files)
  ) {
    manifest = rawManifest as Manifest;
    const [maj, min] = rawManifest.gedcomVn.split(".").map(Number) as [number, number];
    const [cmaj, cmin] = GEDCOM_VN_VERSION.split(".").map(Number) as [number, number];
    if (maj > cmaj || (maj === cmaj && min > cmin)) {
      add("version-newer", `Gói theo chuẩn ${rawManifest.gedcomVn} mới hơn SDK (${GEDCOM_VN_VERSION}); một số trường có thể bị bỏ qua`, "warning");
    }
    const listed = new Set<string>();
    for (const f of manifest.files) {
      if (!f || typeof f.path !== "string" || typeof f.sha256 !== "string" || !isSafeArchivePath(f.path)) {
        add("bad-manifest", "Mục files có đường dẫn hoặc sha256 không hợp lệ", "error");
        continue;
      }
      listed.add(f.path);
      const data = files.get(f.path);
      if (!data) add("missing-file", `Manifest liệt kê ${f.path} nhưng gói không có`, "error", f.path);
      else if ((await sha256Hex(data)) !== f.sha256.toLowerCase()) {
        add("checksum-mismatch", `SHA-256 của ${f.path} không khớp manifest`, "error", f.path);
      }
    }
    for (const p of files.keys()) {
      if (p !== "manifest.json" && !listed.has(p)) add("unlisted-file", `${p} có trong gói nhưng không được liệt kê`, "warning", p);
    }
  } else {
    add("bad-manifest", "manifest.json thiếu hoặc sai các trường bắt buộc (gedcomVn, profile, files)", "error");
  }

  // tree.ged
  const treeText = dec.decode(treeData);
  const validation = validateGedcom(treeText);
  const read = readGedcomVn(treeText, opts.generateUid ? { generateUid: opts.generateUid } : {});

  // extension.json
  let extension: ExtensionData | null = null;
  let extensionIssues: ExtensionIssue[] = [];
  const media = new Map<string, Uint8Array>();
  for (const [p, d] of files) if (p.startsWith("media/")) media.set(p, d);
  const extData = files.get("extension.json");
  if (extData) {
    const parsed = parseJson(extData, "extension.json");
    extensionIssues = checkExtension(parsed, {
      personUids: new Set(read.tree.persons.map((p) => p.uid)),
      mediaPaths: new Set(media.keys()),
    });
    if (!extensionIssues.some((i) => i.code === "bad-shape" && i.at === "$")) extension = parsed as ExtensionData;
  }

  return {
    manifest,
    tree: read.tree,
    treeText,
    validation,
    treeIssues: read.issues,
    extension,
    extensionIssues,
    media,
    issues,
    ok: validation.ok && !issues.some((i) => i.severity === "error") && !extensionIssues.some((i) => i.severity === "error"),
  };
}
