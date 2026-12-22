/**
 * Checks that the libraries haven't changed by accident. reference.txt holds the debug maps of 24 libraries,
 * each after a "### width height seed" line.
 *
 * They were first made by the Java prototype (MazeMaker), to prove that this port builds exactly the same
 * libraries. Since then the rules have changed on purpose (the garden doorway now works by walking back into
 * its turn), so the file is updated whenever a rule changes on purpose:
 *
 *   npm run check                 compares the libraries with reference.txt
 *   npm run check -- --update     saves the current libraries as the new reference
 */
import { readFileSync, writeFileSync } from "node:fs";
import { drawLibraryMap } from "../src/debug/textMap.ts";
import { Game } from "../src/model/Game.ts";

const file = new URL("reference.txt", import.meta.url);
const reference = readFileSync(file, "utf8").replaceAll("\r", "");
const cases = reference.split(/^### /m).filter((part) => part.length > 0);
const update = process.argv.includes("--update");
let failures = 0;
let updated = "";
for (const part of cases) {
  const newline = part.indexOf("\n");
  const header = part.slice(0, newline);
  const [width, height, seed] = header.split(" ");
  const expected = part.slice(newline + 1);
  const actual = drawLibraryMap(Game.create(Number(width), Number(height), BigInt(seed)).map());
  updated += `### ${header}\n${actual}`;
  if (actual !== expected) {
    failures++;
    console.log(`DIFFERENT: ${width}x${height} seed ${seed}`);
  }
}
if (update) {
  writeFileSync(file, updated);
  console.log(`Saved ${cases.length} libraries as the new reference (${failures} had changed).`);
} else {
  console.log(failures === 0 ? `OK: all ${cases.length} libraries match the reference` : `${failures} of ${cases.length} differ`);
  process.exitCode = failures === 0 ? 0 : 1;
}
