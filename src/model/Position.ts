import type { Direction } from "./Direction.ts";

/** A cell in a layer, given as row (top to bottom) and column (left to right), both starting at 0. Immutable. */
export class Position {
  readonly row: number;
  readonly col: number;

  constructor(row: number, col: number) {
    this.row = row;
    this.col = col;
  }

  /** The position one step away in the given direction. */
  step(direction: Direction): Position {
    return new Position(this.row + direction.rowDelta, this.col + direction.colDelta);
  }

  /** Same row and column. (=== would only say whether it's the same object.) */
  equals(other: Position): boolean {
    return this.row === other.row && this.col === other.col;
  }
}

/** A cell on one layer of the library: which layer (0 is the lowest) and where on it. Immutable. */
export class Place {
  readonly layer: number;
  readonly cell: Position;

  constructor(layer: number, cell: Position) {
    this.layer = layer;
    this.cell = cell;
  }

  /** The place one step away on the same layer. */
  step(direction: Direction): Place {
    return new Place(this.layer, this.cell.step(direction));
  }

  equals(other: Place): boolean {
    return this.layer === other.layer && this.cell.equals(other.cell);
  }

  /**
   * A text key such as "0:5,2", for Sets and Maps. JavaScript compares objects in a Set or Map by identity,
   * not by their fields like Java's records do, so places are stored by their key instead.
   */
  key(): string {
    return `${this.layer}:${this.cell.row},${this.cell.col}`;
  }
}
