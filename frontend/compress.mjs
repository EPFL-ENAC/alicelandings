// Writes a .br and a .gz copy next to each script and style file of the
// build, so that nginx sends them with no compression work at each request.
// Usage: node compress.mjs dist/assets
import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import process from "node:process";
import { brotliCompressSync, constants, gzipSync } from "node:zlib";

const dir = process.argv[2];
for (const name of readdirSync(dir).filter((n) => /\.(js|css)$/.test(n))) {
  const file = join(dir, name);
  const data = readFileSync(file);
  writeFileSync(
    `${file}.br`,
    brotliCompressSync(data, {
      params: { [constants.BROTLI_PARAM_QUALITY]: 11 },
    })
  );
  writeFileSync(`${file}.gz`, gzipSync(data, { level: 9 }));
}
