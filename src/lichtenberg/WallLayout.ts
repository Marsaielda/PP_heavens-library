/**
 * Where the walls of a finished maze are, cell by cell. Read-only: nobody can change it after it's made.
 *
 * Each inner wall is stored once. The outer edge isn't stored: it's always a wall. A wrapping layout is the
 * exception: its top edge continues into its bottom edge, and the south side of its bottom row is the seam
 * between the two, which may or may not be a wall. Cells are given as row (top to bottom) and column
 * (left to right), both starting at 0.
 */
export class WallLayout {
  readonly width: number;
  readonly height: number;
  /** True if the top edge continues into the bottom edge. */
  readonly wraps: boolean;
  private readonly eastWalls: readonly (readonly boolean[])[]; // height x (width - 1)
  private readonly southWalls: readonly (readonly boolean[])[]; // (height - 1) x width, or height x width when it wraps

  constructor(width: number, height: number, wraps: boolean, eastWalls: boolean[][], southWalls: boolean[][]) {
    this.width = width;
    this.height = height;
    this.wraps = wraps;
    this.eastWalls = eastWalls.map((row) => [...row]);
    this.southWalls = southWalls.map((row) => [...row]);
  }

  /** True if a wall stands between cell (row, col) and the cell to its east. The outer edge counts as a wall. */
  hasEastWall(row: number, col: number): boolean {
    this.requireCell(row, col);
    return col === this.width - 1 || this.eastWalls[row][col];
  }

  /**
   * True if a wall stands between cell (row, col) and the cell to its south. The outer edge counts as a wall,
   * except in a wrapping layout: there the bottom row's south side is the seam to the top row.
   */
  hasSouthWall(row: number, col: number): boolean {
    this.requireCell(row, col);
    if (row === this.height - 1 && !this.wraps) {
      return true;
    }
    return this.southWalls[row][col];
  }

  private requireCell(row: number, col: number): void {
    if (row < 0 || row >= this.height || col < 0 || col >= this.width) {
      throw new RangeError(`Cell (${row}, ${col}) is outside the ${this.width}x${this.height} maze`);
    }
  }
}
