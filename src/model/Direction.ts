/**
 * The four directions you can move in the maze. Written like a Java enum: there are exactly four
 * Direction objects, so two directions can be compared with ===.
 */
export class Direction {
  static readonly NORTH = new Direction("NORTH", 0, -1, 0);
  static readonly EAST = new Direction("EAST", 1, 0, 1);
  static readonly SOUTH = new Direction("SOUTH", 2, 1, 0);
  static readonly WEST = new Direction("WEST", 3, 0, -1);
  /** All four, clockwise from north, like Java's Direction.values(). */
  static readonly ALL: readonly Direction[] = [Direction.NORTH, Direction.EAST, Direction.SOUTH, Direction.WEST];

  readonly name: string;
  /** 0 to 3, clockwise from north, like a Java enum's ordinal(). */
  readonly ordinal: number;
  readonly rowDelta: number;
  readonly colDelta: number;

  private constructor(name: string, ordinal: number, rowDelta: number, colDelta: number) {
    this.name = name;
    this.ordinal = ordinal;
    this.rowDelta = rowDelta;
    this.colDelta = colDelta;
  }

  /** This direction turned clockwise by a number of quarter turns (1 = right, 2 = around, 3 = left). */
  rotatedBy(quarterTurns: number): Direction {
    return Direction.ALL[(((this.ordinal + quarterTurns) % 4) + 4) % 4];
  }

  opposite(): Direction {
    return this.rotatedBy(2);
  }
}
