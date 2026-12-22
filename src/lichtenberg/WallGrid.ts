import { WallLayout } from "./WallLayout.ts";

/** A corner point between cells (the '+' in the drawings), given as row and column, both starting at 0. */
export class Node {
  readonly row: number;
  readonly col: number;

  constructor(row: number, col: number) {
    this.row = row;
    this.col = col;
  }

  /** The four neighbouring nodes, always in the same order: up, right, down, left. */
  neighbours(): Node[] {
    return [
      new Node(this.row - 1, this.col),
      new Node(this.row, this.col + 1),
      new Node(this.row + 1, this.col),
      new Node(this.row, this.col - 1),
    ];
  }

  /** True if the other node is directly up, right, down or left of this one. */
  isNextTo(other: Node): boolean {
    return Math.abs(this.row - other.row) + Math.abs(this.col - other.col) === 1;
  }

  /** Two nodes are the same if they're at the same spot (JavaScript's === would compare the objects). */
  equals(other: Node | null): boolean {
    return other !== null && this.row === other.row && this.col === other.col;
  }
}

/**
 * The first stage of a Lichtenberg maze: a grid of wall nodes on the corner points between cells.
 * A maze of width x height cells has (height + 1) x (width + 1) nodes.
 *
 * Each filled node stores its parent node; the link between a node and its parent is a wall segment.
 * A root (the outer wall, or a start node floating inside) is its own parent. Empty nodes hold null.
 * Only once growth is finished is the grid translated into cells with toLayout().
 *
 * A grid can wrap from top to bottom, like a label around a can: then there is no top or bottom wall, the row
 * of nodes above the top row of cells is the same as the row below the bottom row, and the grid has only
 * height x (width + 1) nodes.
 */
export class WallGrid {
  readonly width: number; // in cells
  readonly height: number; // in cells
  readonly wraps: boolean;
  private readonly parent: (Node | null)[][];

  /** A grid where only the outer wall is filled. */
  constructor(width: number, height: number, wraps: boolean) {
    if (width < 1 || height < 1) {
      throw new RangeError(`A maze needs at least 1x1 cells, got ${width}x${height}`);
    }
    if (wraps && height < 2) {
      throw new RangeError(`A wrapping maze needs at least 2 rows, got ${height}`);
    }
    this.width = width;
    this.height = height;
    this.wraps = wraps;
    this.parent = [];
    for (let row = 0; row < this.nodeRows(); row++) {
      this.parent.push([]);
      for (let col = 0; col <= width; col++) {
        const node = new Node(row, col);
        this.parent[row].push(this.isBorder(node) ? node : null);
      }
    }
  }

  /** How many rows of nodes there are: one more than the cells, unless the grid wraps. */
  nodeRows(): number {
    return this.wraps ? this.height : this.height + 1;
  }

  contains(node: Node): boolean {
    return node.row >= 0 && node.row < this.nodeRows() && node.col >= 0 && node.col <= this.width;
  }

  isBorder(node: Node): boolean {
    const leftOrRight = node.col === 0 || node.col === this.width;
    const topOrBottom = !this.wraps && (node.row === 0 || node.row === this.height);
    return leftOrRight || topOrBottom;
  }

  isFilled(node: Node): boolean {
    return this.parentOf(node) !== null;
  }

  /** The node's parent, the node itself for a root, or null if the node is still empty. */
  parentOf(node: Node): Node | null {
    this.requireInside(node);
    return this.parent[node.row][node.col];
  }

  /** Neighbouring nodes that are still empty, so a wall could grow into them. */
  freeNeighbours(node: Node): Node[] {
    const free: Node[] = [];
    for (const neighbour of node.neighbours()) {
      const next = this.wrap(neighbour);
      if (this.contains(next) && !this.isFilled(next) && !free.some((n) => n.equals(next))) {
        free.push(next);
      }
    }
    return free;
  }

  /** Fills an empty node as a root: a wall that starts here, not attached to anything. */
  addRoot(node: Node): void {
    this.requireEmpty(node);
    this.parent[node.row][node.col] = node;
  }

  /** Fills an empty node and links it to its (filled, neighbouring) parent: this adds one wall segment. */
  addChild(child: Node, parentNode: Node): void {
    this.requireEmpty(child);
    if (!this.isFilled(parentNode)) {
      throw new Error(`Parent (${parentNode.row}, ${parentNode.col}) is empty`);
    }
    if (!this.areNeighbours(child, parentNode)) {
      throw new Error(`(${child.row}, ${child.col}) is not next to (${parentNode.row}, ${parentNode.col})`);
    }
    this.parent[child.row][child.col] = parentNode;
  }

  /** True if a wall segment runs between two neighbouring nodes: part of the outer wall, or a parent link. */
  hasWall(a: Node, b: Node): boolean {
    const onTopOrBottom = !this.wraps && a.row === b.row && (a.row === 0 || a.row === this.height);
    const onLeftOrRight = a.col === b.col && (a.col === 0 || a.col === this.width);
    if (onTopOrBottom || onLeftOrRight) {
      return true;
    }
    return b.equals(this.parentOf(a)) || a.equals(this.parentOf(b));
  }

  /**
   * Translates the finished node grid into cells. Cell (row, col) sits between four corner nodes:
   * its east side is the segment from node (row, col + 1) down to (row + 1, col + 1),
   * and its south side is the segment from node (row + 1, col) across to (row + 1, col + 1).
   * In a wrapping grid the bottom row's south side is the seam to the top row.
   */
  toLayout(): WallLayout {
    const eastWalls: boolean[][] = [];
    for (let row = 0; row < this.height; row++) {
      eastWalls.push([]);
      for (let col = 0; col < this.width - 1; col++) {
        eastWalls[row].push(this.hasWall(new Node(row, col + 1), this.wrap(new Node(row + 1, col + 1))));
      }
    }
    const southRows = this.wraps ? this.height : this.height - 1;
    const southWalls: boolean[][] = [];
    for (let row = 0; row < southRows; row++) {
      southWalls.push([]);
      for (let col = 0; col < this.width; col++) {
        southWalls[row].push(this.hasWall(this.wrap(new Node(row + 1, col)), this.wrap(new Node(row + 1, col + 1))));
      }
    }
    return new WallLayout(this.width, this.height, this.wraps, eastWalls, southWalls);
  }

  /** In a wrapping grid, moves a node that went past the top or bottom round to the other side. */
  private wrap(node: Node): Node {
    if (!this.wraps) {
      return node;
    }
    const row = floorMod(node.row, this.height);
    return row === node.row ? node : new Node(row, node.col);
  }

  private areNeighbours(a: Node, b: Node): boolean {
    const acrossTheSeam = this.wraps && a.col === b.col && Math.abs(a.row - b.row) === this.height - 1;
    return a.isNextTo(b) || acrossTheSeam;
  }

  private requireInside(node: Node): void {
    if (!this.contains(node)) {
      throw new RangeError(`Node (${node.row}, ${node.col}) is outside the grid`);
    }
  }

  private requireEmpty(node: Node): void {
    if (this.isFilled(node)) {
      throw new Error(`Node (${node.row}, ${node.col}) is already filled`);
    }
  }
}

/** Like Java's Math.floorMod: the remainder is never negative (JavaScript's % can be). */
export function floorMod(value: number, divisor: number): number {
  return ((value % divisor) + divisor) % divisor;
}
