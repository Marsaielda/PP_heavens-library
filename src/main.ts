/**
 * Starts the game and connects the pieces (MVC):
 * - the model (Game) knows the library and where the player is in it, cell by cell;
 * - the view (LibraryView) draws it in 3D;
 * - the controller turns keys and mouse into smooth movement (Controls and Walker), and tells the model each
 *   time the player steps into another cell (Explorer).
 *
 * Normally you get this week's library (see weekly.ts). For testing, the address can choose another one:
 * ?week=2026-12-14 for another week's, or ?width=10&height=4&seed=3 for any library. The star is only saved
 * for this week's library.
 */
import { Controls } from "./controller/Controls.ts";
import { Explorer } from "./controller/Explorer.ts";
import { Walker } from "./controller/Walker.ts";
import { Game, type MoveResult } from "./model/Game.ts";
import { LibraryView } from "./view/LibraryView.ts";
import { hasStar, saveStar, weekName, weekOf, weeklySeed } from "./weekly.ts";

const params = new URLSearchParams(window.location.search);
const width = Number(params.get("width") ?? 10);
const height = Number(params.get("height") ?? 4);
const thisWeek = weekOf(new Date());
const week = params.get("week") ?? thisWeek;
const seed = params.has("seed") ? BigInt(params.get("seed")!) : weeklySeed(week);
// Only this week's own library counts for the star.
const isThisWeeksLibrary = !params.has("seed") && !params.has("width") && !params.has("height") && week === thisWeek;

const game = Game.create(width, height, seed);
const view = new LibraryView(document.getElementById("game")!);
const walker = new Walker();
view.showLibrary(Array.from({ length: game.layerCount() }, (_, layer) => game.layerShape(layer)));
document.getElementById("seed")!.textContent = params.has("seed")
  ? `Test library ${width}x${height}, seed ${seed}`
  : `The library of the week of ${weekName(week)}. A new one opens every Monday.`;

const message = document.getElementById("message")!;
const star = document.getElementById("star")!;
// Found earlier this week: you stay a star until Monday, when the new library opens.
let isStar = isThisWeeksLibrary && hasStar(thisWeek);
star.hidden = !isStar;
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
      if (isStar) {
        showMessage("The hidden garden under the glass dome. You are already a star this week.");
        break;
      }
      isStar = true;
      star.hidden = false;
      if (isThisWeeksLibrary) {
        saveStar(thisWeek);
      }
      showMessage("You found the hidden garden under the glass dome! You are now a star until Monday.");
      break;
    case "REACHED_GOAL":
      message.hidden = true;
      controls.showEnding("You reached the Last Gate!", isStar ? "And you are a star." : "");
      break;
  }
});

// While the menu is open nothing moves, so the picture is drawn only once, and the visitor's graphics card can
// rest (the game may sit in a portfolio page while people read the text below it).
let needsDrawing = true;
const drawAgain = () => (needsDrawing = true);
window.addEventListener("resize", drawAgain); // a new size clears the picture

const controls = new Controls(view.canvas, {
  look: (mouseX, mouseY) => walker.look(mouseX, mouseY),
  returnToStart: () => {
    explorer.returnToStart();
    drawAgain();
  },
  playingChanged: drawAgain,
});

// Called by the browser before every screen refresh, with the time in milliseconds.
let lastTime = performance.now();
function frame(time: number): void {
  const seconds = Math.min((time - lastTime) / 1000, 0.25); // after a long pause, don't jump far
  lastTime = time;
  if (controls.isPlaying()) {
    explorer.update(controls.forward(), controls.right(), seconds, controls.running());
    view.render(walker);
  } else if (needsDrawing) {
    view.render(walker);
    needsDrawing = false;
  }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// Only on the local dev server (npm run dev), never on the website: lets the browser console reach the pieces,
// for example heavens.explorer.update(1, 0, 2) walks forward for two seconds.
if (import.meta.env.DEV) {
  Object.assign(window, { heavens: { game, view, walker, explorer, controls } });
}
