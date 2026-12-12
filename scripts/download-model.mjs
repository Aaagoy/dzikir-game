import { createWriteStream, existsSync, mkdirSync, renameSync, rmSync, statSync } from "node:fs";
import { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";
import path from "node:path";

const NAME = "zipformer_a0w_ep1_a05.int8.onnx";
const URL_MODEL =
  "https://github.com/yazinsai/tilawa/releases/download/zipformer-a0w-ep1-a0.5/" + NAME;
const MIN_SIZE = 60 * 1024 * 1024;

const dir = path.join(process.cwd(), "public", "models");
const finalPath = path.join(dir, NAME);
const partPath = finalPath + ".part";

if (process.env.NEXT_PUBLIC_MODEL_URL || process.env.VERCEL) {
  console.log("download-model: skipped (NEXT_PUBLIC_MODEL_URL or VERCEL is set; model is not hosted on Vercel)");
  process.exit(0);
}

if (existsSync(finalPath) && statSync(finalPath).size > MIN_SIZE) {
  console.log(`download-model: ${NAME} already present, skipped`);
  process.exit(0);
}

mkdirSync(dir, { recursive: true });
console.log(`download-model: downloading ${NAME}`);
try {
  const res = await fetch(URL_MODEL, { redirect: "follow" });
  if (!res.ok || !res.body) {
    throw new Error(`HTTP ${res.status} from ${URL_MODEL}`);
  }
  const total = Number(res.headers.get("content-length")) || 0;
  let received = 0;
  let nextMark = 10;
  const body = Readable.fromWeb(res.body);
  body.on("data", (chunk) => {
    received += chunk.length;
    if (total && (received / total) * 100 >= nextMark) {
      console.log(`download-model: ${nextMark}%`);
      nextMark += 10;
    }
  });
  await pipeline(body, createWriteStream(partPath));
  const size = statSync(partPath).size;
  if (size <= MIN_SIZE || (total && size !== total)) {
    throw new Error(`incomplete download (${size} of ${total} bytes)`);
  }
  renameSync(partPath, finalPath);
  console.log(`download-model: done (${size} bytes)`);
} catch (err) {
  rmSync(partPath, { force: true });
  console.error(`download-model: failed: ${err.message}`);
  process.exit(1);
}
