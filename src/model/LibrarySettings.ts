/**
 * Everything you can tweak about how Heaven's Library is put together, in one place.
 * (How each maze's walls grow is tweaked in the lichtenberg folder's own settings.)
 */
export interface LibrarySettings {
  /** How many rows the entrance band has: a copy of the bottom half's top rows. */
  readonly entranceRows: number;
  /** How many teleport pairs to try to place (fewer if not enough lookalike turns are found). */
  readonly teleportPairs: number;
  /** No teleport starts or lands within this many steps on foot of an entrance or the Last Gate. */
  readonly graceSteps: number;
  /** A teleport's two ends must look different somewhere within this many cells of the turn. */
  readonly differDistance: number;
  /** The shortest route to the Last Gate must be at least this fraction of the walk without teleports. */
  readonly minRouteFraction: number;
  /** The width and height of the small, hidden garden layer. */
  readonly gardenSize: number;
}

/** The starting values. Change these to change how every library is put together. */
export const DEFAULT_LIBRARY_SETTINGS: LibrarySettings = {
  entranceRows: 2,
  teleportPairs: 4,
  graceSteps: 4,
  differDistance: 2,
  minRouteFraction: 0.5,
  gardenSize: 4,
};

/** How many main layers there are; the garden layer sits on top of them. */
export const MAIN_LAYERS = 3;
