import { createMaze, createWrappingMaze, type WallLayout } from "../lichtenberg/Lichtenberg.ts";
import { Direction } from "./Direction.ts";
import { Position } from "./Position.ts";

/**
 * The kinds of opening in the outer wall:
 * - ENTRANCE: the way in, at the bottom centre of a main layer;
 * - LAST_GATE: the end of the maze, at the top centre of the lowest layer;
 * - GARDEN_EXIT: the way out into the hidden garden, at the top centre of the garden layer.
 */
export type Opening = "ENTRANCE" | "LAST_GATE" | "GARDEN_EXIT";

/** What the 3D view and the walker may read of a layer: its size, its walls and its openings. */
export interface LayerShape {
  readonly width: number;
  readonly height: number;
  hasWall(cell: Position, direction: Direction): boolean;
  opening(cell: Position, direction: Direction): Opening | null;
}

/**
 * One layer of Heaven's Library: a 2D grid of cells with walls, and openings in its outer wall.
 * It never changes after it's built.
 *
 * A main layer is stacked from four bands, from the bottom up:
 *
 *   +--[gate]--+
 *   | top half |          grown on its own
 *   | bottom'  |          an exact copy of the bottom half
 *   | bottom   |          grown on a wrapping grid, so its top edge fits its own bottom edge
 *   | entrance |          a copy of the bottom half's top rows, so the repeat looks seamless downwards too
 *   +--[    ]--+
 *
 * Every seam between two bands is the bottom half's own wrap-around seam, so from above the bottom half
 * seems to repeat forever. The small garden layer is one ordinary maze.
 */
export class Layer implements LayerShape {
  readonly width: number;
  readonly height: number;
  private readonly eastWalls: boolean[][]; // height x (width - 1)
  private readonly southWalls: boolean[][]; // (height - 1) x width
  private readonly hasEntrance: boolean;
  private readonly topOpening: Opening | null; // null if the top wall is closed

  private constructor(
    eastWalls: boolean[][],
    southWalls: boolean[][],
    width: number,
    height: number,
    hasEntrance: boolean,
    topOpening: Opening | null,
  ) {
    this.eastWalls = eastWalls;
    this.southWalls = southWalls;
    this.width = width;
    this.height = height;
    this.hasEntrance = hasEntrance;
    this.topOpening = topOpening;
  }

  /**
   * A main layer: the entrance band, the bottom half, its copy and the top half, stacked as drawn above.
   * Only the lowest layer has the Last Gate.
   */
  static mainLayer(
    width: number,
    halfHeight: number,
    entranceRows: number,
    bottomSeed: bigint,
    topSeed: bigint,
    lowest: boolean,
  ): Layer {
    const bottom = createWrappingMaze(width, halfHeight, bottomSeed);
    const top = createMaze(width, halfHeight, topSeed);
    const height = 3 * halfHeight + entranceRows;
    // Which band each row comes from, and which row of that band. Rows count from the top.
    const band: WallLayout[] = [];
    const bandRow: number[] = [];
    for (let row = 0; row < height; row++) {
      band.push(row < halfHeight ? top : bottom);
      bandRow.push(row % halfHeight); // the entrance band is the bottom half's top rows: 0, 1, ...
    }
    const east: boolean[][] = [];
    const south: boolean[][] = [];
    for (let row = 0; row < height; row++) {
      east.push([]);
      for (let col = 0; col < width - 1; col++) {
        east[row].push(band[row].hasEastWall(bandRow[row], col));
      }
      if (row === height - 1) {
        continue;
      }
      const sameBand = Layer.continuesBand(band, bandRow, row);
      south.push([]);
      for (let col = 0; col < width; col++) {
        south[row].push(
          sameBand
            ? band[row].hasSouthWall(bandRow[row], col)
            : bottom.hasSouthWall(halfHeight - 1, col), // the bottom half's wrap-around seam
        );
      }
    }
    const layer = new Layer(east, south, width, height, true, lowest ? "LAST_GATE" : null);
    Layer.openPockets(layer, band, bandRow);
    return layer;
  }

  /** The small, hidden garden layer: one ordinary maze with the way out into the garden at the top. */
  static gardenLayer(size: number, seed: bigint): Layer {
    const maze = createMaze(size, size, seed);
    const east: boolean[][] = [];
    const south: boolean[][] = [];
    for (let row = 0; row < size; row++) {
      east.push([]);
      if (row < size - 1) {
        south.push([]);
      }
      for (let col = 0; col < size; col++) {
        if (col < size - 1) {
          east[row].push(maze.hasEastWall(row, col));
        }
        if (row < size - 1) {
          south[row].push(maze.hasSouthWall(row, col));
        }
      }
    }
    return new Layer(east, south, size, size, false, "GARDEN_EXIT");
  }

  contains(cell: Position): boolean {
    return cell.row >= 0 && cell.row < this.height && cell.col >= 0 && cell.col < this.width;
  }

  /** The cell inside the entrance, at the bottom centre. */
  entrance(): Position {
    return new Position(this.height - 1, Math.floor(this.width / 2));
  }

  /** The cell at the top centre: inside the Last Gate on the lowest layer, or the garden exit. */
  topCentre(): Position {
    return new Position(0, Math.floor(this.width / 2));
  }

  /** Which opening, if any, leads out of the maze from this cell in this direction; null if none. */
  opening(cell: Position, direction: Direction): Opening | null {
    this.requireInside(cell);
    if (direction === Direction.SOUTH && this.hasEntrance && cell.equals(this.entrance())) {
      return "ENTRANCE";
    }
    if (direction === Direction.NORTH && this.topOpening !== null && cell.equals(this.topCentre())) {
      return this.topOpening;
    }
    return null;
  }

  /**
   * True if a wall stands on this side of the cell. The outer edge is a wall, except where there's an opening:
   * walking through an opening is up to the game, which decides what it means.
   */
  hasWall(cell: Position, direction: Direction): boolean {
    this.requireInside(cell);
    if (this.opening(cell, direction) !== null) {
      return false;
    }
    const { row, col } = cell;
    switch (direction) {
      case Direction.EAST:
        return col === this.width - 1 || this.eastWalls[row][col];
      case Direction.WEST:
        return col === 0 || this.eastWalls[row][col - 1];
      case Direction.SOUTH:
        return row === this.height - 1 || this.southWalls[row][col];
      default: // NORTH
        return row === 0 || this.southWalls[row - 1][col];
    }
  }

  /** True if a step from this cell in this direction stays inside the layer (no wall, and not an opening). */
  canStep(cell: Position, direction: Direction): boolean {
    return !this.hasWall(cell, direction) && this.contains(cell.step(direction));
  }

  /** How many open sides a cell has: 1 is a dead end, 2 a corridor or a turn. Openings don't count. */
  openSides(cell: Position): number {
    return Direction.ALL.filter((direction) => this.canStep(cell, direction)).length;
  }

  /**
   * How many steps it takes to walk from this cell to every other cell on this layer, without teleports.
   * Cells that can't be reached on foot get -1. (A breadth-first search.)
   */
  stepsOnFoot(from: Position): number[][] {
    const steps = Array.from({ length: this.height }, () => new Array<number>(this.width).fill(-1));
    const queue: Position[] = [from];
    steps[from.row][from.col] = 0;
    for (let i = 0; i < queue.length; i++) {
      const cell = queue[i];
      for (const direction of Direction.ALL) {
        if (this.canStep(cell, direction)) {
          const next = cell.step(direction);
          if (steps[next.row][next.col] < 0) {
            steps[next.row][next.col] = steps[cell.row][cell.col] + 1;
            queue.push(next);
          }
        }
      }
    }
    return steps;
  }

  /** True if every cell can be reached on foot from every other. */
  isConnected(): boolean {
    return this.stepsOnFoot(new Position(0, 0)).every((row) => row.every((steps) => steps >= 0));
  }

  /**
   * Stacking the bands can wall off small pockets: a wall that wraps around the bottom half's seam can meet the
   * layer's bottom edge or the top half and close a few cells in. Each pocket gets one wall opened into it,
   * and that wall is opened in every copy of the same spot, so the bottom half and its copies stay identical.
   */
  private static openPockets(layer: Layer, band: WallLayout[], bandRow: number[]): void {
    while (Layer.openOneWallIntoAPocket(layer, band, bandRow)) {
      // keep going until nothing is walled off any more
    }
  }

  /** Opens one wall between a cell you can reach from the entrance and one you can't; false if there's none. */
  private static openOneWallIntoAPocket(layer: Layer, band: WallLayout[], bandRow: number[]): boolean {
    const steps = layer.stepsOnFoot(layer.entrance());
    for (let row = 0; row < layer.height; row++) {
      for (let col = 0; col < layer.width; col++) {
        const reached = steps[row][col] >= 0;
        if (col + 1 < layer.width && reached !== (steps[row][col + 1] >= 0)) {
          Layer.openEastWallEverywhere(layer, band, bandRow, row, col);
          return true;
        }
        if (row + 1 < layer.height && reached !== (steps[row + 1][col] >= 0)) {
          Layer.openSouthWallEverywhere(layer, band, bandRow, row, col);
          return true;
        }
      }
    }
    return false;
  }

  private static openEastWallEverywhere(
    layer: Layer,
    band: WallLayout[],
    bandRow: number[],
    row: number,
    col: number,
  ): void {
    for (let other = 0; other < layer.height; other++) {
      if (band[other] === band[row] && bandRow[other] === bandRow[row]) {
        layer.eastWalls[other][col] = false;
      }
    }
  }

  /** A wall inside a band is opened in every copy of that band; a seam wall in every seam. */
  private static openSouthWallEverywhere(
    layer: Layer,
    band: WallLayout[],
    bandRow: number[],
    row: number,
    col: number,
  ): void {
    const seam = !Layer.continuesBand(band, bandRow, row);
    for (let other = 0; other < layer.height - 1; other++) {
      const otherSeam = !Layer.continuesBand(band, bandRow, other);
      const sameSpot = seam
        ? otherSeam
        : !otherSeam && band[other] === band[row] && bandRow[other] === bandRow[row];
      if (sameSpot) {
        layer.southWalls[other][col] = false;
      }
    }
  }

  /** True if the row below this one is the next row of the same band, false at a seam between two bands. */
  private static continuesBand(band: WallLayout[], bandRow: number[], row: number): boolean {
    return band[row] === band[row + 1] && bandRow[row + 1] === bandRow[row] + 1;
  }

  private requireInside(cell: Position): void {
    if (!this.contains(cell)) {
      throw new RangeError(`(${cell.row}, ${cell.col}) is outside the ${this.width}x${this.height} layer`);
    }
  }
}
