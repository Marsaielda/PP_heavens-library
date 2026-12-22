import type { Direction } from "./Direction.ts";
import type { Place } from "./Position.ts";

/**
 * The kinds of teleport:
 * - PAIR: two lookalike turns that send you to each other, each from its own "A" side;
 * - DEAD_END: one way only, from a turn that leads into a dead end, to another layer's turn with a dead end
 *   behind you, as if you had just walked out of it;
 * - GARDEN_UP and GARDEN_DOWN: the one doorway to the hidden garden. Up works like a dead-end teleport; down is
 *   walking back into the turn you arrived on, from either side, which puts you in the turn you came up from.
 */
export type TeleportKind = "PAIR" | "DEAD_END" | "GARDEN_UP" | "GARDEN_DOWN";

/**
 * One teleport: stepping into the cell `from` while moving in the `trigger` direction puts the player on `to`
 * instead. Entering the same cell from any other side is an ordinary step, and arriving by teleport never
 * teleports again. `number` says which pair or which dead-end teleport this is, for the debug map.
 * `arrival` is the direction you're moving in once you've landed: the turn at the far end may face another
 * way, and the first-person view turns with it, so the jump can't be seen.
 */
export interface Teleport {
  readonly from: Place;
  readonly trigger: Direction;
  readonly to: Place;
  readonly arrival: Direction;
  readonly kind: TeleportKind;
  readonly number: number;
}
