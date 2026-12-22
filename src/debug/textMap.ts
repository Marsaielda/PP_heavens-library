/**
 * Draws the library as text, exactly like the Java prototype's debug map, so the two can be compared line by
 * line. A gap in the outer wall is an opening: the entrance, the Last Gate or the garden exit.
 *
 *   +---+   +---+
 *   |         P |
 *   +   +---+   +
 *   |           |
 *   +---+   +---+
 */
import { Direction, Position, type LibraryMap } from "../model/Game.ts";
import type { Mark } from "../model/LibraryMap.ts";

/** Answers "is there a wall on this side of this cell?". */
type WallTest = (row: number, col: number, side: Direction) => boolean;
/** Says what goes in the middle of a cell: always three characters. */
type CellText = (row: number, col: number) => string;

/**
 * Every layer of the library, the highest first, with its teleports marked. A pair's two ends share a number;
 * a one-way teleport's start is a capital letter and its landing the same small letter, and G marks both ends
 * of the doorway to the garden. The arrow says which way you must be walking when you step in.
 */
export function drawLibraryMap(map: LibraryMap): string {
  const lines = [
    "Teleports: >1 = pair 1, works when you walk in moving right (east).",
    "           vA = one way: walk in moving down to land on a.",
    "           vG = the doorway to the hidden garden: walk in moving down to go up. On the garden layer,",
    "                 G is where you arrive: walk back into it, from either side, to come back down.",
  ];
  for (let layer = map.layerCount() - 1; layer >= 0; layer--) {
    lines.push("", title(map, layer));
    lines.push(
      draw(
        map.width(layer),
        map.height(layer),
        (row, col, side) => map.hasWall(layer, new Position(row, col), side),
        (row, col) => markText(map.markAt(layer, new Position(row, col))),
      ),
    );
  }
  return lines.join("\n") + "\n";
}

/**
 * The one drawing method. Each inner wall is asked about once: the east side and the south side of each cell,
 * plus the north side of the top row, so a gap in the outer wall shows up as an opening.
 */
function draw(width: number, height: number, wall: WallTest, cellText: CellText): string {
  const horizontalLine = (wallUnder: (col: number) => boolean) => {
    let line = "";
    for (let col = 0; col < width; col++) {
      line += "+" + (wallUnder(col) ? "---" : "   ");
    }
    return line + "+";
  };
  const lines = [horizontalLine((col) => wall(0, col, Direction.NORTH))]; // the top edge
  for (let row = 0; row < height; row++) {
    let line = "|"; // the left edge
    for (let col = 0; col < width; col++) {
      line += cellText(row, col) + (wall(row, col, Direction.EAST) ? "|" : " ");
    }
    lines.push(line, horizontalLine((col) => wall(row, col, Direction.SOUTH)));
  }
  return lines.join("\n");
}

function title(map: LibraryMap, layer: number): string {
  if (map.isGardenLayer(layer)) {
    return "Hidden garden layer (the gap at the top leads out into the garden)";
  }
  const name = `Layer ${layer + 1}`;
  return layer === 0 ? `${name} (lowest: the entrance at the bottom, the Last Gate at the top)` : name;
}

const ARROWS: Record<string, string> = { NORTH: "^", EAST: ">", SOUTH: "v", WEST: "<" };

function markText(mark: Mark | null): string {
  if (mark === null) {
    return "   ";
  }
  const letter = (first: string) => String.fromCharCode(first.charCodeAt(0) + mark.number - 1);
  const label = {
    PAIR: String(mark.number),
    ONE_WAY_FROM: letter("A"),
    ONE_WAY_TO: letter("a"),
    GARDEN_DOOR: "G",
  }[mark.type];
  const arrow = mark.trigger === null ? " " : ARROWS[mark.trigger.name];
  return (arrow + label + "   ").substring(0, 3);
}
