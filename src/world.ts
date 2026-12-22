/**
 * How the maze's grid of cells turns into a building measured in metres. Both the 3D view (what you see) and
 * the walker (what you bump into) use these, so the two always agree.
 *
 * Seen from above, x runs east (right) and z runs south (down), so cell (row, col) has its centre at
 * x = (col + 0.5) * CELL_SIZE and z = (row + 0.5) * CELL_SIZE. North is -z, the way the camera looks at first.
 * The layers are stacked: layer i has its floor at y = i * LAYER_SPACING. Nobody can see from one to another
 * (the shelves reach the ceiling), so they only need to be far enough apart not to touch.
 */
import { Direction, type LayerShape, type Opening, Position } from "./model/Game.ts";

/** How wide a cell is, from the middle of one bookshelf to the middle of the next. */
export const CELL_SIZE = 2;
/** How deep a bookshelf is, so a corridor is CELL_SIZE - SHELF_DEPTH wide. */
export const SHELF_DEPTH = 0.4;
/** The shelves reach the ceiling, so nobody can see over them into the next corridor. */
export const SHELF_HEIGHT = 3.2;
/** How high the player's eyes are. */
export const EYE_HEIGHT = 1.6;
/** How far apart the stacked layers are. */
export const LAYER_SPACING = 10;
/** How deep the alcove of a doorway is, beyond the outer wall: you can step into it, up to its far end. */
export const DOORWAY_DEPTH = 1;

/** A box seen from above: what a wall takes up on the floor. */
export interface Box {
  readonly minX: number;
  readonly maxX: number;
  readonly minZ: number;
  readonly maxZ: number;
}

/**
 * An opening in the outer wall (the entrance, the Last Gate or the garden exit): a short alcove you can step
 * into. Stepping past the wall line is when the game decides what the opening means.
 */
export interface Doorway {
  readonly opening: Opening;
  /** The alcove's floor, beyond the wall line. */
  readonly floor: Box;
  /** The two short side walls and the far end, which stop you. */
  readonly walls: Box[];
  /** Where the far end is, and which way it faces (into the layer), for drawing the light coming in. */
  readonly farEnd: { readonly x: number; readonly z: number; readonly facing: Direction };
}

/**
 * Everything solid on one layer, seen from above:
 * - shelves: one per wall between two cells, along x (an east-west wall) or along z (a north-south wall);
 * - posts: the wooden uprights at the corners where shelves meet, so neighbouring shelves never overlap;
 * - doorways: the openings in the outer wall.
 */
export interface LayerSolids {
  readonly shelvesAlongX: Box[];
  readonly shelvesAlongZ: Box[];
  readonly posts: Box[];
  readonly doorways: Doorway[];
}

/** Every box you can bump into on a layer. */
export function allBoxes(solids: LayerSolids): Box[] {
  return [...solids.shelvesAlongX, ...solids.shelvesAlongZ, ...solids.posts, ...solids.doorways.flatMap((d) => d.walls)];
}

/** Finds every wall and opening of a layer. */
export function layerSolids(shape: LayerShape): LayerSolids {
  const { width, height } = shape;
  const half = SHELF_DEPTH / 2;
  const shelvesAlongX: Box[] = [];
  const shelvesAlongZ: Box[] = [];
  const doorways: Doorway[] = [];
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
  // An opening in the top or bottom wall, at the line z = line.
  const addDoorway = (opening: Opening, line: number, col: number, outwards: Direction) => {
    doorways.push(doorway(opening, line * CELL_SIZE, col, outwards));
    post[line][col] = true;
    post[line][col + 1] = true;
  };

  for (let row = 0; row < height; row++) {
    for (let col = 0; col < width; col++) {
      const cell = new Position(row, col);
      // Each wall is added once: the north and west sides only on the outer edge, the others always.
      if (row === 0) {
        const opening = shape.opening(cell, Direction.NORTH);
        if (opening !== null) addDoorway(opening, 0, col, Direction.NORTH);
        else addAlongX(0, col);
      }
      if (col === 0) addAlongZ(0, row);
      const below = row === height - 1 ? shape.opening(cell, Direction.SOUTH) : null;
      if (below !== null) addDoorway(below, height, col, Direction.SOUTH);
      else if (shape.hasWall(cell, Direction.SOUTH)) addAlongX(row + 1, col);
      if (shape.hasWall(cell, Direction.EAST)) addAlongZ(col + 1, row);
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
  return { shelvesAlongX, shelvesAlongZ, posts, doorways };
}

/** The alcove behind an opening in the top or bottom wall, at the line z = wallZ, going outwards. */
function doorway(opening: Opening, wallZ: number, col: number, outwards: Direction): Doorway {
  const half = SHELF_DEPTH / 2;
  const sign = outwards === Direction.NORTH ? -1 : 1;
  const farZ = wallZ + sign * DOORWAY_DEPTH;
  const left = col * CELL_SIZE;
  const right = (col + 1) * CELL_SIZE;
  const zRange = (from: number, to: number) => ({ minZ: Math.min(from, to), maxZ: Math.max(from, to) });
  return {
    opening,
    floor: { minX: left + half, maxX: right - half, ...zRange(wallZ, farZ) },
    walls: [
      // The side walls start where the corner posts end, so the two never overlap (overlapping faces flicker).
      { minX: left - half, maxX: left + half, ...zRange(wallZ + sign * half, farZ) },
      { minX: right - half, maxX: right + half, ...zRange(wallZ + sign * half, farZ) },
      { minX: left - half, maxX: right + half, ...zRange(farZ, farZ + sign * SHELF_DEPTH) },
    ],
    farEnd: { x: (left + right) / 2, z: farZ, facing: outwards.opposite() },
  };
}

/** The middle of a cell, in metres. */
export function cellCentre(cell: Position): { x: number; z: number } {
  return { x: (cell.col + 0.5) * CELL_SIZE, z: (cell.row + 0.5) * CELL_SIZE };
}

/** The cell that a point (in metres) is in. It may be outside the layer, in a doorway's alcove. */
export function cellAt(x: number, z: number): Position {
  return new Position(Math.floor(z / CELL_SIZE), Math.floor(x / CELL_SIZE));
}
