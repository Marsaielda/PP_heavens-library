/**
 * An exact copy of Java's java.util.Random, so the same seed gives exactly the same maze here as in the
 * Java prototype (MazeMaker). That lets us check this port against the Java version, maze by maze.
 *
 * How it works: the state is a 48-bit number. Each step multiplies it by 0x5DEECE66D, adds 11 and keeps
 * the lowest 48 bits (a "linear congruential generator"). JavaScript numbers are only exact up to 53 bits,
 * so the 48-bit state is kept as two 24-bit halves, and the multiplication is done half by half.
 */
const TWO_24 = 0x1000000;
const MULTIPLIER_HIGH = 0x5de; // 0x5DEECE66D split into its top bits ...
const MULTIPLIER_LOW = 0xece66d; // ... and its lowest 24 bits

export class JavaRandom {
  private high: number; // the top 24 bits of the state
  private low: number; // the lowest 24 bits

  /** Seeds are Java longs (64-bit), so they are bigints here. */
  constructor(seed: bigint) {
    const scrambled = (seed ^ 0x5deece66dn) & 0xffffffffffffn;
    this.high = Number(scrambled >> 24n);
    this.low = Number(scrambled & 0xffffffn);
  }

  /** A random int, -2^31 to 2^31 - 1. */
  nextInt(): number;
  /** A random int from 0 up to, but not including, bound. */
  nextInt(bound: number): number;
  nextInt(bound?: number): number {
    if (bound === undefined) {
      return this.next(32);
    }
    if (!Number.isInteger(bound) || bound <= 0 || bound > 0x7fffffff) {
      throw new RangeError(`bound must be a positive int, got ${bound}`);
    }
    let bits = this.next(31);
    if ((bound & (bound - 1)) === 0) {
      // a power of two: Java takes the top bits, (bound * bits) >> 31
      return Math.floor(bits / (0x80000000 / bound));
    }
    // Otherwise Java throws away the few values that would make some results more likely than others.
    // In Java the check "bits - value + (bound - 1) < 0" relies on an int overflowing past 2^31 - 1.
    let value = bits % bound;
    while (bits - value + (bound - 1) > 0x7fffffff) {
      bits = this.next(31);
      value = bits % bound;
    }
    return value;
  }

  /** A random number from 0 up to, but not including, 1. */
  nextDouble(): number {
    return (this.next(26) * 2 ** 27 + this.next(27)) * 2 ** -53;
  }

  /** A random Java long: a 64-bit number, as a bigint. */
  nextLong(): bigint {
    const high = BigInt(this.next(32));
    const low = BigInt(this.next(32));
    return BigInt.asIntN(64, (high << 32n) + low);
  }

  /** Shuffles a list in place, exactly like Java's Collections.shuffle(list, random). */
  shuffle<T>(list: T[]): void {
    for (let i = list.length; i > 1; i--) {
      const j = this.nextInt(i);
      [list[i - 1], list[j]] = [list[j], list[i - 1]];
    }
  }

  /** One step of the generator, then the top `bits` bits of the new state, as a Java int. */
  private next(bits: number): number {
    const lowProduct = this.low * MULTIPLIER_LOW + 0xb;
    const carry = Math.floor(lowProduct / TWO_24);
    const highProduct = this.high * MULTIPLIER_LOW + this.low * MULTIPLIER_HIGH + carry;
    this.low = lowProduct % TWO_24;
    this.high = highProduct % TWO_24;
    const top = this.high * 2 ** (bits - 24) + Math.floor(this.low / 2 ** (48 - bits));
    return top | 0; // like Java's (int) cast: 32 bits, with a sign
  }
}
