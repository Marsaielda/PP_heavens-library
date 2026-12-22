/**
 * Everything you can tweak about the Lichtenberg wall growth, in one place.
 * Every count and chance may be 0: gaps left when all growthNodes have died are always filled by a restart.
 */
export interface Settings {
  /** How many forever growthNodes start on the outer wall and grow inwards. */
  readonly outerStarts: number;
  /** How many forever growthNodes start floating inside; each makes an "island" you can walk around (a loop). */
  readonly innerStarts: number;
  /** Chance a growthNode splits into 2 after it moves. */
  readonly splitIntoTwoChance: number;
  /** Chance a growthNode splits into 3 after it moves (the rest of the time it doesn't split). */
  readonly splitIntoThreeChance: number;
  /** How many wall nodes apart the short offshoots start along each outer wall (give or take one); 0 = none. */
  readonly offshootSpacing: number;
  /** How far an offshoot may reach, as a fraction of the distance across the maze from its wall. */
  readonly offshootLength: number;
  /** Chance each round that an offshoot dies on its own before it moves. */
  readonly offshootDeathChance: number;
}

/** The starting values. Change these to change how every maze grows. */
export const DEFAULT_SETTINGS: Settings = {
  outerStarts: 4,
  innerStarts: 1,
  splitIntoTwoChance: 0.1,
  splitIntoThreeChance: 0.03,
  offshootSpacing: 4,
  offshootLength: 0.2,
  offshootDeathChance: 0.0,
};
