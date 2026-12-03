// Kiểm tra: mọi tệp fixtures/valid/*.json phải hợp lệ, mọi tệp fixtures/invalid/*.json phải bị từ chối.
// Loại schema chọn theo đuôi tên: *.manifest.json → manifest, *.extension.json → extension.
import Ajv2020 from "ajv/dist/2020.js";
import { readFileSync, readdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { join, dirname } from "node:path";

const root = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const load = (p) => JSON.parse(readFileSync(join(root, p), "utf8"));
const ajv = new Ajv2020({ allErrors: true, strict: true, strictRequired: false }) // anyOf:[{required}] là cách viết hợp lệ;
const schemas = {
  extension: ajv.compile(load("spec/schema/extension.schema.json")),
  manifest: ajv.compile(load("spec/schema/manifest.schema.json")),
};

let failed = 0;
for (const [dir, expectValid] of [["valid", true], ["invalid", false]]) {
  for (const f of readdirSync(join(root, "fixtures", dir)).filter((n) => /\.(extension|manifest)\.json$/.test(n))) {
    const kind = f.includes(".manifest.") ? "manifest" : "extension";
    const ok = schemas[kind](load(`fixtures/${dir}/${f}`));
    const pass = ok === expectValid;
    if (!pass) failed++;
    const why = !expectValid && !ok ? "  [" + [...new Set(schemas[kind].errors.map((e) => e.instancePath + " " + e.keyword))].join("; ") + "]" : "";
    console.log(`${pass ? "OK  " : "FAIL"} ${dir}/${f}${pass ? why : ` → mong đợi ${expectValid ? "hợp lệ" : "bị từ chối"}`}`);
    if (!pass && !ok) console.log("     ", JSON.stringify(schemas[kind].errors?.slice(0, 3)));
  }
}
console.log(failed ? `\n${failed} lỗi` : "\nTất cả đạt");
process.exit(failed ? 1 : 0);
