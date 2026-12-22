/**
 * Starts the game and connects the pieces (MVC):
 * - the model (Game) knows the library and where the player is in it, cell by cell;
 * - the view (LibraryView) draws it in 3D;
 * - the controller turns keys and mouse into smooth movement (Controls and Walker), and tells the model each
 *   time the player steps into another cell (Explorer).
 *
 * The address can choose the library, for testing: ?width=10&height=4&seed=3
 */
import { Controls } from "./controller/Controls.ts";
import { Explorer } from "./controller/Explorer.ts";
import { Walker } from "./controller/Walker.ts";
import { Game, type MoveResult } from "./model/Game.ts";
import { LibraryView } from "./view/LibraryView.ts";

const params = new URLSearchParams(window.location.search);
const width = Number(params.get("width") ?? 10);
const height = Number(params.get("height") ?? 4);
const seed = params.has("seed") ? BigInt(params.get("seed")!) : Game.randomSeed();

const game = Game.create(width, height, seed);
const view = new LibraryView(document.getElementById("game")!);
const walker = new Walker();
view.showLibrary(Array.from({ length: game.layerCount() }, (_, layer) => game.layerShape(layer)));
document.getElementById("seed")!.textContent = `Library ${width}x${height}, seed ${seed}`;

const message = document.getElementById("message")!;
const star = document.getElementById("star")!;
let messageTimer = 0;
function showMessage(text: string): void {
  message.textContent = text;
  message.hidden = false;
  window.clearTimeout(messageTimer);
  messageTimer = window.setTimeout(() => (message.hidden = true), 5000);
}

const explorer = new Explorer(game, walker, (result: MoveResult) => {
  switch (result) {
    case "AT_ENTRANCE":
      showMessage("That's the entrance you came in through.");
      break;
    case "FOUND_GARDEN":
      star.hidden = false;
      showMessage("You found the hidden garden under the glass dome! You are now a star.");
      break;
    case "REACHED_GOAL":
      message.hidden = true;
      controls.showEnding("You reached the Last Gate!", game.state().isStar ? "And you are a star." : "");
      break;
  }
});

const controls = new Controls(view.canvas, {
  look: (mouseX, mouseY) => walker.look(mouseX, mouseY),
  returnToStart: () => explorer.returnToStart(),
});

// Called by the browser before every screen refresh, with the time in milliseconds.
let lastTime = performance.now();
function frame(time: number): void {
  const seconds = Math.min((time - lastTime) / 1000, 0.25); // after a long pause, don't jump far
  lastTime = time;
  if (controls.isPlaying()) {
    explorer.update(controls.forward(), controls.right(), seconds);
  }
  view.render(walker);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// Only on the local dev server (npm run dev), never on the website: lets the browser console reach the pieces,
// for example heavens.explorer.update(1, 0, 2) walks forward for two seconds.
if (import.meta.env.DEV) {
  Object.assign(window, { heavens: { game, view, walker, explorer, controls } });
}
