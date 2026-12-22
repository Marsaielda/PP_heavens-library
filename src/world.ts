/**
 * How the maze's grid of cells turns into a building measured in metres. Both the 3D view (what you see) and
 * the walker (what you bump into) use these, so the two always agree.
 *
 * Seen from above, x runs east (right) and z runs south (down), so cell (row, col) has its centre at
 * x = (col + 0.5) * CELL_SIZE and z = (row + 0.5) * CELL_SIZE. North is -z, the way the camera looks at first.
 */
import { Direction, type GameState, Position } from "./model/Game.ts";

/** How wide a cell is, from the middle of one bookshelf to the middle of the next. */
export const CELL_SIZE = 2;
/** How deep a bookshelf is, so a corridor is CELL_SIZE - SHELF_DEPTH wide. */
export const SHELF_DEPTH = 0.4;
/** The shelves reach the ceiling, so nobody can see over them into the next corridor. */
export const SHELF_HEIGHT = 3.2;
/** How high the player's eyes are. */
export const EYE_HEIGHT = 1.6;

/** A box seen from above: what a wall takes up on the floor. */
export interface Box {
  readonly minX: number;
  readonly maxX: number;
  readonly minZ: number;
  readonly maxZ: number;
}

/**
 * Everything solid on one layer, seen from above:
 * - shelves: one per wall between two cells, along x (an east-west wall) or along z (a north-south wall);
 * - posts: the wooden uprights at the corners where shelves meet, so neighbouring shelves never overlap.
 */
export interface LayerSolids {
  readonly shelvesAlongX: Box[];
  readonly shelvesAlongZ: Box[];
  readonly posts: Box[];
}

/**
 * Finds every wall of the layer the player is on. For now the openings (the entrance and the Last Gate) are
 * closed with shelves too: walking through them comes with the rest of the game.
 */
export function layerSolids(state: GameState): LayerSolids {
  const { width, height } = state;
  const half = SHELF_DEPTH / 2;
  const wallAt = (row: number, col: number, side: Direction) => {
    const onOuterEdge =
      (side === Direction.NORTH && row === 0) ||
      (side === Direction.SOUTH && row === height - 1) ||
      (side === Direction.WEST && col === 0) ||
      (side === Direction.EAST && col === width - 1);
    return onOuterEdge || state.hasWall(new Position(row, col), side);
  };
  const shelvesAlongX: Box[] = [];
  const shelvesAlongZ: Box[] = [];
  // Which corner points (between cells) touch a wall, so they need a post.
  const post = Array.from({ length: height + 1 }, () => new Array<boolean>(width + 1).fill(false));

  // A wall along the line z = line, from corner column col to col + 1.
  const addAlongX = (line: number, col: number) => {
    shelvesAlongX.push({
      minX: col * CELL_SIZE + half,
      maxX: (col + 1) * CELL_SIZE - half,
      minZ: line * CELL_SIZE - half,
      maxZ: line * CELL_SIZE + half,
    });
    post[line][col] = true;
    post[line][col + 1] = true;
  };
  // A wall along the line x = line, from corner row row to row + 1.
  const addAlongZ = (line: number, row: number) => {
    shelvesAlongZ.push({
      minX: line * CELL_SIZE - half,
      maxX: line * CELL_SIZE + half,
      minZ: row * CELL_SIZE + half,
      maxZ: (row + 1) * CELL_SIZE - half,
    });
    post[row][line] = true;
    post[row + 1][line] = true;
  };

  for (let row = 0; row < height; row++) {
    for (let col = 0; col < width; col++) {
      // Each wall is added once: the north and west sides only on the outer edge, the others always.
      if (row === 0 && wallAt(row, col, Direction.NORTH)) addAlongX(0, col);
      if (col === 0 && wallAt(row, col, Direction.WEST)) addAlongZ(0, row);
      if (wallAt(row, col, Direction.SOUTH)) addAlongX(row + 1, col);
      if (wallAt(row, col, Direction.EAST)) addAlongZ(col + 1, row);
    }
  }
  const posts: Box[] = [];
  for (let row = 0; row <= height; row++) {
    for (let col = 0; col <= width; col++) {
      if (post[row][col]) {
        posts.push({
          minX: col * CELL_SIZE - half,
          maxX: col * CELL_SIZE + half,
          minZ: row * CELL_SIZE - half,
          maxZ: row * CELL_SIZE + half,
        });
      }
    }
  }
  return { shelvesAlongX, shelvesAlongZ, posts };
}

/** The middle of a cell, in metres. */
export function cellCentre(cell: Position): { x: number; z: number } {
  return { x: (cell.col + 0.5) * CELL_SIZE, z: (cell.row + 0.5) * CELL_SIZE };
}
