/**
 * Starts the game and connects the pieces (MVC):
 * - the model (Game) knows the maze and where the player is in it;
 * - the view (LibraryView) draws it in 3D;
 * - the controller (Controls and Walker) turns keys and mouse into smooth movement.
 *
 * For now the game is one layer: the lowest one, without teleports, with the entrance and the Last Gate closed.
 * The address can choose the library, for testing: ?width=10&height=4&seed=3
 */
import { Controls } from "./controller/Controls.ts";
import { Walker } from "./controller/Walker.ts";
import { Game } from "./model/Game.ts";
import { LibraryView } from "./view/LibraryView.ts";
import { layerSolids } from "./world.ts";

const params = new URLSearchParams(window.location.search);
const width = Number(params.get("width") ?? 10);
const height = Number(params.get("height") ?? 4);
const seed = params.has("seed") ? BigInt(params.get("seed")!) : Game.randomSeed();

const game = Game.create(width, height, seed);
const view = new LibraryView(document.getElementById("game")!);
const walker = new Walker();

const state = game.state();
const solids = layerSolids(state);
view.showLayer(state);
walker.setSolids([...solids.shelvesAlongX, ...solids.shelvesAlongZ, ...solids.posts]);
walker.placeAt(state.playerPosition);
document.getElementById("seed")!.textContent = `Library ${width}x${height}, seed ${seed}`;

const controls = new Controls(view.canvas, {
  look: (mouseX, mouseY) => walker.look(mouseX, mouseY),
  returnToStart: () => walker.placeAt(game.state().playerPosition),
});

// Called by the browser before every screen refresh, with the time in milliseconds.
let lastTime = performance.now();
function frame(time: number): void {
  const seconds = Math.min((time - lastTime) / 1000, 0.25); // after a long pause, don't jump far
  lastTime = time;
  if (controls.isPlaying()) {
    walker.walk(controls.forward(), controls.right(), seconds);
  }
  view.render(walker);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// Only on the local dev server (npm run dev), never on the website: lets the browser console reach the pieces,
// for example heavens.walker.walk(1, 0, 2) walks forward for two seconds.
if (import.meta.env.DEV) {
  Object.assign(window, { heavens: { game, view, walker, controls } });
}
