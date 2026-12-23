/**
 * Connects the smooth walker to the game's step-by-step model. The model thinks in cells: each time the walker's
 * centre crosses into a neighbouring cell, that's one step, and the model says what it means: an ordinary step,
 * a teleport (the walker jumps to the far end, turned to match), or walking through an opening.
 */
import { Direction, type Game, type MoveResult } from "../model/Game.ts";
import { allBoxes, type Box, cellAt, layerSolids } from "../world.ts";
import { jump, type Walker } from "./Walker.ts";

/** Each step is short enough that even running (5.5 m/s) it covers far less than a cell (2 m). */
const MAX_STEP_SECONDS = 1 / 30;

export class Explorer {
  private readonly game: Game;
  private readonly walker: Walker;
  private readonly onEvent: (result: MoveResult) => void;
  private readonly solids: Box[][]; // what to bump into, for each layer
  private reportedOpening: Direction | null = null; // the opening the walker is standing in, already reported

  /** onEvent hears about every step that isn't an ordinary one: an opening, or the end of the game. */
  constructor(game: Game, walker: Walker, onEvent: (result: MoveResult) => void) {
    this.game = game;
    this.walker = walker;
    this.onEvent = onEvent;
    this.solids = [];
    for (let layer = 0; layer < game.layerCount(); layer++) {
      this.solids.push(allBoxes(layerSolids(game.layerShape(layer))));
    }
    this.returnToStart();
  }

  /** Back to the entrance, facing into the library. */
  returnToStart(): void {
    this.game.returnToStart();
    const state = this.game.state();
    this.walker.placeAt(state.layerIndex, state.playerPosition);
    this.walker.setSolids(this.solids[state.layerIndex]);
    this.reportedOpening = null;
  }

  /**
   * Walks or runs for a number of seconds (see Walker.walk), telling the model about each cell that's entered.
   * A slow frame is split into short steps, so that even running, the walker is checked at every cell it
   * crosses, and a teleport happens right at the edge of its turn.
   */
  update(forward: number, right: number, seconds: number, running = false): void {
    let remaining = seconds;
    while (remaining > 0 && !this.game.isWon()) {
      const step = Math.min(remaining, MAX_STEP_SECONDS);
      this.walker.walk(forward, right, step, running);
      this.checkCell();
      remaining -= step;
    }
  }

  /** If the walker has crossed into a neighbouring cell, that's a step for the model. */
  private checkCell(): void {
    const state = this.game.state();
    const here = state.playerPosition;
    const now = cellAt(this.walker.x, this.walker.z);
    if (now.equals(here)) {
      this.reportedOpening = null; // back inside the cell: walking out again counts again
      return;
    }
    const direction = Direction.ALL.find((d) => here.step(d).equals(now));
    if (direction === undefined || direction === this.reportedOpening) {
      return; // past a corner in one go (the posts make that very rare), or an opening already reported
    }
    const step = this.game.move(direction);
    if (step.result === "MOVED") {
      const after = this.game.state();
      const expected = here.step(direction);
      if (after.layerIndex !== state.layerIndex || !after.playerPosition.equals(expected) || step.quarterTurns !== 0) {
        jump(this.walker, expected, after.layerIndex, after.playerPosition, step.quarterTurns); // a teleport
        this.walker.setSolids(this.solids[after.layerIndex]);
      }
    } else if (step.result !== "BLOCKED") {
      this.reportedOpening = direction; // stepped into an opening: the walker stays in its alcove
      this.onEvent(step.result);
    }
  }
}
