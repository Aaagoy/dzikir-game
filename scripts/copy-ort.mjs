import { copyFileSync, mkdirSync, readdirSync } from "node:fs";
import path from "node:path";

const root = process.cwd();
const src = path.join(root, "node_modules", "onnxruntime-web", "dist");
const dest = path.join(root, "public", "ort");

mkdirSync(dest, { recursive: true });
const files = readdirSync(src).filter((f) => /^ort-wasm.*\.(wasm|mjs)$/.test(f));
for (const f of files) copyFileSync(path.join(src, f), path.join(dest, f));
console.log(`copy-ort: ${files.length} files -> public/ort`);
