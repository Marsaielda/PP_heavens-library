/**
 * The one door into the Lichtenberg maze generator (a facade): walls grow from start points like a Lichtenberg
 * figure on a grid of corner nodes, and only when growth is finished is that grid turned into a WallLayout.
 * To change how mazes grow, change DEFAULT_SETTINGS.
 */
import { JavaRandom } from "../random/JavaRandom.ts";
import { Grower } from "./Grower.ts";
import { DEFAULT_SETTINGS, type Settings } from "./Settings.ts";
import type { WallLayout } from "./WallLayout.ts";

export type { WallLayout } from "./WallLayout.ts";

/** Grows one maze; the same size and seed always give the same maze. */
export function createMaze(width: number, height: number, seed: bigint, settings: Settings = DEFAULT_SETTINGS): WallLayout {
  return Grower.grow(width, height, false, new JavaRandom(seed), settings).toLayout();
}

/**
 * Grows one maze that wraps from top to bottom, like a label around a can: its top edge continues into its
 * bottom edge, so copies stacked on top of each other fit together without a seam.
 */
export function createWrappingMaze(
  width: number,
  height: number,
  seed: bigint,
  settings: Settings = DEFAULT_SETTINGS,
): WallLayout {
  return Grower.grow(width, height, true, new JavaRandom(seed), settings).toLayout();
}
