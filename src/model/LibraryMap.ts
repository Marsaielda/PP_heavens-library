import type { Direction } from "./Direction.ts";
import type { Library } from "./Library.ts";
import { Place, type Position } from "./Position.ts";

/**
 * - PAIR: one end of a teleport pair;
 * - ONE_WAY_FROM / ONE_WAY_TO: where a one-way dead-end teleport starts / lands;
 * - GARDEN_DOOR: one end of the two-way doorway to the hidden garden.
 */
export type MarkType = "PAIR" | "ONE_WAY_FROM" | "ONE_WAY_TO" | "GARDEN_DOOR";

/** A teleport mark on a cell. `trigger` is the direction you must be moving in when you step in; null for a landing. */
export interface Mark {
  readonly type: MarkType;
  readonly number: number;
  readonly trigger: Direction | null;
}

/**
 * A read-only map of the whole library, every layer and every teleport, for debugging: it gives away all the
 * secrets the game hides. Layers are numbered from 0, the lowest; the last one is the hidden garden layer.
 */
export class LibraryMap {
  private readonly library: Library;
  private readonly marks = new Map<string, Mark>();

  constructor(library: Library) {
    this.library = library;
    for (const teleport of library.teleports) {
      if (teleport.kind === "PAIR") {
        this.marks.set(teleport.from.key(), { type: "PAIR", number: teleport.number, trigger: teleport.trigger });
      } else if (teleport.kind === "GARDEN_UP") {
        this.marks.set(teleport.from.key(), { type: "GARDEN_DOOR", number: teleport.number, trigger: teleport.trigger });
      } else if (teleport.kind === "GARDEN_DOWN") {
        // It works from both sides, so it gets no arrow.
        this.marks.set(teleport.from.key(), { type: "GARDEN_DOOR", number: teleport.number, trigger: null });
      } else {
        this.marks.set(teleport.from.key(), { type: "ONE_WAY_FROM", number: teleport.number, trigger: teleport.trigger });
        this.marks.set(teleport.to.key(), { type: "ONE_WAY_TO", number: teleport.number, trigger: null });
      }
    }
  }

  layerCount(): number {
    return this.library.layerCount();
  }

  isGardenLayer(layer: number): boolean {
    return layer === this.library.layerCount() - 1;
  }

  width(layer: number): number {
    return this.library.layer(layer).width;
  }

  height(layer: number): number {
    return this.library.layer(layer).height;
  }

  /** True if a wall stands on this side of the cell. An opening (entrance, gate, garden exit) isn't a wall. */
  hasWall(layer: number, cell: Position, direction: Direction): boolean {
    return this.library.layer(layer).hasWall(cell, direction);
  }

  markAt(layer: number, cell: Position): Mark | null {
    return this.marks.get(new Place(layer, cell).key()) ?? null;
  }
}
