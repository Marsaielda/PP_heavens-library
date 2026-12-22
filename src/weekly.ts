/**
 * The weekly library. Every Monday at 00:00 UTC there is a new one, the same for everyone: its seed is worked
 * out from the date that week starts, so no server is needed and nothing has to be updated by hand.
 *
 * The browser also remembers whether you found the star this week (in localStorage, which works much like a
 * cookie). It's the only thing the game saves.
 */

/** The week a moment falls in, named by the date its Monday starts, for example "2026-12-21". */
export function weekOf(moment: Date): string {
  const monday = new Date(Date.UTC(moment.getUTCFullYear(), moment.getUTCMonth(), moment.getUTCDate()));
  const daysSinceMonday = (monday.getUTCDay() + 6) % 7; // getUTCDay() is 0 on Sundays
  monday.setUTCDate(monday.getUTCDate() - daysSinceMonday);
  return monday.toISOString().slice(0, 10);
}

/**
 * The seed of a week's library. The week's name is turned into a 64-bit number with the FNV-1a hash, which
 * gives the same answer in every browser, so that everyone gets the same library.
 */
export function weeklySeed(week: string): bigint {
  let hash = 0xcbf29ce484222325n;
  for (const char of `Heaven's Library ${week}`) {
    hash ^= BigInt(char.codePointAt(0)!);
    hash = BigInt.asUintN(64, hash * 0x100000001b3n);
  }
  return BigInt.asIntN(64, hash); // as a signed number, like the seeds the Java version used
}

/** How a week is shown in the menu, for example "21 December". */
export function weekName(week: string): string {
  return new Date(`${week}T00:00:00Z`).toLocaleDateString(undefined, {
    day: "numeric",
    month: "long",
    timeZone: "UTC",
  });
}

const STAR_KEY = "heavens-library-star";

/** Whether the star of this week was found in this browser. */
export function hasStar(week: string): boolean {
  try {
    return localStorage.getItem(STAR_KEY) === week;
  } catch {
    return false; // some browsers block storage, for example in private windows: then nothing is saved
  }
}

/** Remembers that the star of this week was found. Last week's is simply replaced. */
export function saveStar(week: string): void {
  try {
    localStorage.setItem(STAR_KEY, week);
  } catch {
    // storage blocked: the star lasts until the page is closed
  }
}
