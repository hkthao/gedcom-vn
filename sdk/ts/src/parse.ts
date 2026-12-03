/**
 * Đọc văn bản GEDCOM (5.5.1 hoặc 7.0) thành cây dòng. Không phụ thuộc thư viện ngoài.
 * Chỉ phân tích cú pháp; kiểm tra quy tắc GEDCOM-VN nằm ở validate.ts.
 */

export interface GedNode {
  level: number;
  /** Con trỏ định nghĩa, ví dụ "@I1@" (chỉ ở mức 0). */
  xref?: string;
  tag: string;
  /** Giá trị đã nối CONT/CONC. */
  value: string;
  /** Số dòng (1-based) trong tệp gốc, để báo lỗi. */
  line: number;
  children: GedNode[];
}

export interface ParseIssue {
  code: "syntax" | "level-skip" | "empty";
  message: string;
  line: number;
}

export interface ParseResult {
  /** Các bản ghi mức 0, theo thứ tự trong tệp. */
  records: GedNode[];
  issues: ParseIssue[];
}

// level, tuỳ chọn @xref@, TAG, tuỳ chọn giá trị. Tag: chữ, số, gạch dưới (kể cả bắt đầu bằng "_").
const LINE_RE = /^(\d{1,2})[ \t]+(?:(@[^@\s]+@)[ \t]+)?([A-Za-z0-9_]+)(?:[ \t](.*))?$/;

export function parseGedcom(input: string): ParseResult {
  const text = input.charCodeAt(0) === 0xfeff ? input.slice(1) : input;
  const rawLines = text.split(/\r\n|\n|\r/);
  const records: GedNode[] = [];
  const issues: ParseIssue[] = [];
  const stack: GedNode[] = [];

  rawLines.forEach((raw, idx) => {
    const lineNo = idx + 1;
    if (raw.trim() === "") return; // dòng trống được bỏ qua
    const m = LINE_RE.exec(raw.replace(/^[ \t]+/, ""));
    if (!m) {
      issues.push({ code: "syntax", message: `Dòng không đúng cú pháp GEDCOM: "${raw.slice(0, 60)}"`, line: lineNo });
      return;
    }
    const level = Number(m[1]);
    const node: GedNode = {
      level,
      ...(m[2] ? { xref: m[2] } : {}),
      tag: m[3]!,
      value: m[4] ?? "",
      line: lineNo,
      children: [],
    };

    if (level === 0) {
      stack.length = 0;
      records.push(node);
      stack.push(node);
      return;
    }
    // Thoái lui về đúng cha: cha phải có mức = level - 1.
    while (stack.length > 0 && stack[stack.length - 1]!.level >= level) stack.pop();
    const parent = stack[stack.length - 1];
    if (!parent || parent.level !== level - 1) {
      issues.push({
        code: "level-skip",
        message: `Mức ${level} không có cha ở mức ${level - 1} ngay trước đó`,
        line: lineNo,
      });
      return;
    }
    // CONT / CONC nối vào giá trị cha, không tạo nút con.
    if (node.tag === "CONT") {
      parent.value += "\n" + node.value;
      return;
    }
    if (node.tag === "CONC") {
      parent.value += node.value;
      return;
    }
    parent.children.push(node);
    stack.push(node);
  });

  return { records, issues };
}

/** Tìm nút con đầu tiên theo tag. */
export function child(node: GedNode, tag: string): GedNode | undefined {
  return node.children.find((c) => c.tag === tag);
}

/** Tất cả nút con theo tag. */
export function children(node: GedNode, tag: string): GedNode[] {
  return node.children.filter((c) => c.tag === tag);
}

/** Duyệt toàn bộ cây (tiền thứ tự). */
export function* walk(nodes: GedNode[]): Generator<GedNode> {
  for (const n of nodes) {
    yield n;
    yield* walk(n.children);
  }
}
