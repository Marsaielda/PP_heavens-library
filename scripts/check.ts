/**
 * Checks that this TypeScript port still builds exactly the same libraries as the Java prototype (MazeMaker).
 * java-reference.txt holds the Java debug maps of a few libraries, each after a "### width height seed" line.
 * Run it with: npm run check
 */
import { readFileSync } from "node:fs";
import { drawLibraryMap } from "../src/debug/textMap.ts";
import { Game } from "../src/model/Game.ts";

const reference = readFileSync(new URL("java-reference.txt", import.meta.url), "utf8").replaceAll("\r", "");
const cases = reference.split(/^### /m).filter((part) => part.length > 0);
let failures = 0;
for (const part of cases) {
  const newline = part.indexOf("\n");
  const [width, height, seed] = part.slice(0, newline).split(" ");
  const expected = part.slice(newline + 1);
  const actual = drawLibraryMap(Game.create(Number(width), Number(height), BigInt(seed)).map());
  if (actual !== expected) {
    failures++;
    console.log(`DIFFERENT: ${width}x${height} seed ${seed}`);
  }
}
console.log(failures === 0 ? `OK: all ${cases.length} libraries match the Java version` : `${failures} of ${cases.length} differ`);
process.exitCode = failures === 0 ? 0 : 1;
