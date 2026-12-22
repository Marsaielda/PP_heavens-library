/**
 * Prints every layer of a library with all its teleports, like the Java prototype's debugMaze.
 * It shows everything the game hides, so it's only for checking how libraries are built.
 *
 *   npm run map                  a random 10x4 library
 *   npm run map -- 8 4 3         width 8, half-height 4, seed 3
 */
import { drawLibraryMap } from "../src/debug/textMap.ts";
import { Game } from "../src/model/Game.ts";

const [width = "10", height = "4", seed] = process.argv.slice(2);
const chosenSeed = seed === undefined ? Game.randomSeed() : BigInt(seed);
const game = Game.create(Number(width), Number(height), chosenSeed);
console.log(`Maze seed: ${chosenSeed}`);
process.stdout.write(drawLibraryMap(game.map()));
