import { Direction } from "./Direction.ts";
import type { Layer, LayerShape, Opening } from "./Layer.ts";
import { DEFAULT_LIBRARY_SETTINGS } from "./LibrarySettings.ts";
import { Library } from "./Library.ts";
import { LibraryMap } from "./LibraryMap.ts";
import type { Place, Position } from "./Position.ts";

export { Direction } from "./Direction.ts";
export { Position } from "./Position.ts";
export type { LibraryMap } from "./LibraryMap.ts";
export type { LayerShape, Opening } from "./Layer.ts";

/**
 * What happened when the player tried to move one step. A teleport is just MOVED: nothing may give it away.
 * - MOVED: the player moved one step (or was teleported, which looks the same);
 * - BLOCKED: a wall is in the way;
 * - AT_ENTRANCE: that's the entrance the player came in through;
 * - FOUND_GARDEN: the player stepped out into the hidden garden and is now a star;
 * - REACHED_GOAL: the player walked through the Last Gate: the game is over;
 * - ALREADY_WON: the game was already over, so the player didn't move.
 */
export type MoveResult = "MOVED" | "BLOCKED" | "AT_ENTRANCE" | "FOUND_GARDEN" | "REACHED_GOAL" | "ALREADY_WON";

/**
 * One step's result, and how many quarter turns clockwise the player was turned by it: 0 for an ordinary step,
 * and after a teleport the turn at the far end may face another way. The first-person view turns the player
 * the same amount, so the teleport looks like an ordinary step.
 */
export interface Step {
  readonly result: MoveResult;
  readonly quarterTurns: number;
}

/**
 * A read-only snapshot of the game, for drawing it: only the layer the player is on, without saying which one
 * it is, and without any teleports.
 */
export class GameState {
  private readonly layer: Layer;
  /** Which layer the player is on: 0 is the lowest. */
  readonly layerIndex: number;
  readonly playerPosition: Position;
  /** True once the player has found the hidden garden. */
  readonly isStar: boolean;

  constructor(layer: Layer, layerIndex: number, player: Position, star: boolean) {
    this.layer = layer;
    this.layerIndex = layerIndex;
    this.playerPosition = player;
    this.isStar = star;
  }

  get width(): number {
    return this.layer.width;
  }

  get height(): number {
    return this.layer.height;
  }

  /** True if a wall stands on this side of the cell. An opening (entrance, gate, garden exit) isn't a wall. */
  hasWall(position: Position, direction: Direction): boolean {
    return this.layer.hasWall(position, direction);
  }
}

/**
 * The facade for playing: the one entrance to the model for the game. The view and controller talk only to
 * this; the library, its layers and its teleports stay hidden.
 */
export class Game {
  /** The smallest and biggest sizes. Smaller libraries don't always have room for every teleport. */
  static readonly MIN_WIDTH = 5;
  /** The height of each half of a layer. */
  static readonly MIN_HEIGHT = 4;
  static readonly MAX_SIZE = 30;

  private readonly width: number;
  private readonly halfHeight: number;
  private library!: Library; // the "!" tells TypeScript that buildLibrary() always sets these
  private player!: Place;
  private currentSeed!: bigint;
  private won = false;
  private star = false;

  private constructor(width: number, halfHeight: number, seed: bigint) {
    Game.checkSize("Width", width, Game.MIN_WIDTH);
    Game.checkSize("Height", halfHeight, Game.MIN_HEIGHT);
    this.width = width;
    this.halfHeight = halfHeight;
    this.buildLibrary(seed);
  }

  /**
   * A new game whose library is built from the given seed, so it can be recreated exactly.
   * halfHeight is the height of each half of a layer; a whole layer is about three and a half times that.
   */
  static create(width: number, halfHeight: number, seed: bigint): Game {
    return new Game(width, halfHeight, seed);
  }

  /** Tries to move the player one step, and says what happened. */
  move(direction: Direction): Step {
    if (this.won) {
      return { result: "ALREADY_WON", quarterTurns: 0 };
    }
    const layer = this.library.layer(this.player.layer);
    const opening = layer.opening(this.player.cell, direction);
    if (opening !== null) {
      return { result: this.walkThrough(opening), quarterTurns: 0 };
    }
    if (layer.hasWall(this.player.cell, direction)) {
      return { result: "BLOCKED", quarterTurns: 0 };
    }
    const arrival = this.library.arrive(this.player.step(direction), direction);
    this.player = arrival.place;
    return { result: "MOVED", quarterTurns: (((arrival.moving.ordinal - direction.ordinal) % 4) + 4) % 4 };
  }

  /** Back to the entrance of the lowest layer, to walk the same library again. The star is kept. */
  returnToStart(): void {
    this.player = this.library.start();
    this.won = false;
  }

  /** How many layers there are, the hidden garden layer included (it's the last one). */
  layerCount(): number {
    return this.library.layerCount();
  }

  /** The walls and openings of one layer, for building the 3D view. */
  layerShape(index: number): LayerShape {
    return this.library.layer(index);
  }

  isWon(): boolean {
    return this.won;
  }

  /** Throws the current library away and builds a new random one of the same size. The star is lost. */
  newMaze(): void {
    this.buildLibrary(Game.randomSeed());
  }

  seed(): bigint {
    return this.currentSeed;
  }

  /** A read-only snapshot of the layer the player is on, for the view to draw. */
  state(): GameState {
    return new GameState(this.library.layer(this.player.layer), this.player.layer, this.player.cell, this.star);
  }

  /** The whole library, every layer and every teleport, for debugging only: it gives all the secrets away. */
  map(): LibraryMap {
    return new LibraryMap(this.library);
  }

  private walkThrough(opening: Opening): MoveResult {
    switch (opening) {
      case "ENTRANCE":
        return "AT_ENTRANCE";
      case "GARDEN_EXIT":
        this.star = true;
        return "FOUND_GARDEN";
      case "LAST_GATE":
        this.won = true;
        return "REACHED_GOAL";
    }
  }

  private buildLibrary(seed: bigint): void {
    const library = Library.build(this.width, this.halfHeight, seed, DEFAULT_LIBRARY_SETTINGS);
    this.currentSeed = seed;
    this.library = library;
    this.player = library.start();
    this.won = false;
    this.star = false;
  }

  private static checkSize(name: string, value: number, min: number): void {
    if (!Number.isInteger(value) || value < min || value > Game.MAX_SIZE) {
      throw new RangeError(`${name} must be between ${min} and ${Game.MAX_SIZE}, got ${value}`);
    }
  }

  /** A random 64-bit seed, from the browser's (or Node's) secure random numbers. */
  static randomSeed(): bigint {
    return crypto.getRandomValues(new BigInt64Array(1))[0];
  }
}
