// node diff.mjs DIR_A DIR_B OUT_DIR
// For each picture name that both folders hold: the number and the share of
// pixels that differ, and a picture of them in OUT_DIR.
import {
  mkdirSync,
  readdirSync,
  readFileSync,
  writeFileSync,
  existsSync,
} from "node:fs";
import pixelmatch from "pixelmatch";
import { PNG } from "pngjs";

const [a, b, out] = process.argv.slice(2);
if (!out) {
  console.error("usage: node diff.mjs DIR_A DIR_B OUT_DIR");
  process.exit(1);
}
mkdirSync(out, { recursive: true });
for (const file of readdirSync(a)
  .filter((name) => name.endsWith(".png"))
  .sort()) {
  if (!existsSync(`${b}/${file}`)) {
    console.log(file, "only in", a);
    continue;
  }
  const A = PNG.sync.read(readFileSync(`${a}/${file}`));
  const B = PNG.sync.read(readFileSync(`${b}/${file}`));
  if (A.width !== B.width || A.height !== B.height) {
    console.log(file, "different sizes");
    continue;
  }
  const D = new PNG({ width: A.width, height: A.height });
  const count = pixelmatch(A.data, B.data, D.data, A.width, A.height, {
    threshold: 0.1,
  });
  writeFileSync(`${out}/${file}`, PNG.sync.write(D));
  console.log(
    file,
    count,
    `${((100 * count) / (A.width * A.height)).toFixed(2)} %`,
  );
}
