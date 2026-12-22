import type { JavaRandom } from "../random/JavaRandom.ts";
import type { Settings } from "./Settings.ts";
import { Node, WallGrid } from "./WallGrid.ts";

const FOREVER = -1;

/**
 * A growing tip of a wall, walking from node to node and filling them as it goes. There are two kinds:
 * forever (keeps growing until it's boxed in) and limited (a short offshoot with a step budget; its children
 * share what's left of the budget, so a whole offshoot never reaches further than the limit).
 */
class GrowthNode {
  position: Node;
  private stepsLeft: number; // FOREVER, or how many more moves a limited growthNode may make

  constructor(start: Node, stepsLeft: number) {
    this.position = start;
    this.stepsLeft = stepsLeft;
  }

  isLimited(): boolean {
    return this.stepsLeft !== FOREVER;
  }

  isOutOfSteps(): boolean {
    return this.isLimited() && this.stepsLeft === 0;
  }

  moveTo(next: Node): void {
    this.position = next;
    if (this.isLimited()) {
      this.stepsLeft--;
    }
  }

  /** A new growthNode of the same kind, at the same point, with the same steps left. */
  split(): GrowthNode {
    return new GrowthNode(this.position, this.stepsLeft);
  }
}

/**
 * Grows the maze's walls like a Lichtenberg figure (the branching pattern lightning leaves).
 *
 * Each round, every growthNode: if limited, dies when out of steps or by chance; dies if it has no free
 * neighbouring node; otherwise moves to a random free neighbour (which gets its old position as parent),
 * then may split into 2 or 3. When all growthNodes have died but empty nodes are left, a new one starts from
 * a random filled node next to the empty space. Walls never grow into a filled node, so they never close a
 * loop: no part of the maze gets walled off.
 *
 * A method object: grow() makes one short-lived grower that holds everything a single growth needs.
 */
export class Grower {
  private readonly grid: WallGrid;
  private readonly random: JavaRandom;
  private readonly settings: Settings;
  private growthNodes: GrowthNode[] = [];

  private constructor(width: number, height: number, wraps: boolean, random: JavaRandom, settings: Settings) {
    this.grid = new WallGrid(width, height, wraps);
    this.random = random;
    this.settings = settings;
  }

  /** Grows one finished node grid: every node filled. A wrapping grid has no top or bottom wall. */
  static grow(width: number, height: number, wraps: boolean, random: JavaRandom, settings: Settings): WallGrid {
    return new Grower(width, height, wraps, random, settings).run();
  }

  private run(): WallGrid {
    this.placeOuterStarts();
    this.placeInnerStarts();
    this.placeOffshoots();
    while (true) {
      while (this.growthNodes.length > 0) {
        this.growOneRound();
      }
      const restart = this.findRestartNode();
      if (restart === null) {
        return this.grid; // every node is filled
      }
      this.growthNodes.push(new GrowthNode(restart, FOREVER)); // gaps are always filled by a forever growthNode
    }
  }

  private growOneRound(): void {
    this.random.shuffle(this.growthNodes); // no growthNode always gets to go first
    const survivors: GrowthNode[] = [];
    const newGrowthNodes: GrowthNode[] = [];
    for (const growthNode of this.growthNodes) {
      if (
        growthNode.isLimited() &&
        (growthNode.isOutOfSteps() || this.random.nextDouble() < this.settings.offshootDeathChance)
      ) {
        continue; // a short offshoot that ran out of steps, or died on its own
      }
      const free = this.grid.freeNeighbours(growthNode.position);
      if (free.length === 0) {
        continue; // can't grow without hitting a filled node: it dies
      }
      const next = free[this.random.nextInt(free.length)];
      this.grid.addChild(next, growthNode.position);
      growthNode.moveTo(next);
      survivors.push(growthNode);
      const extra = this.pickExtraGrowthNodes();
      for (let i = 0; i < extra; i++) {
        newGrowthNodes.push(growthNode.split()); // same kind, shares the steps left
      }
    }
    this.growthNodes = [...survivors, ...newGrowthNodes]; // the new ones start moving next round
  }

  /** 0 = no split, 1 = split into 2, 2 = split into 3. */
  private pickExtraGrowthNodes(): number {
    const roll = this.random.nextDouble();
    if (roll < this.settings.splitIntoTwoChance) {
      return 1;
    }
    if (roll < this.settings.splitIntoTwoChance + this.settings.splitIntoThreeChance) {
      return 2;
    }
    return 0;
  }

  /** A random filled node that still has an empty neighbour, or null if every node is filled. */
  private findRestartNode(): Node | null {
    const candidates: Node[] = [];
    for (let row = 0; row < this.grid.nodeRows(); row++) {
      for (let col = 0; col <= this.grid.width; col++) {
        const node = new Node(row, col);
        if (this.grid.isFilled(node) && this.grid.freeNeighbours(node).length > 0) {
          candidates.push(node);
        }
      }
    }
    return candidates.length === 0 ? null : candidates[this.random.nextInt(candidates.length)];
  }

  /** Forever growthNodes on the outer wall, never in a corner. A wrapping grid has only its left and right walls. */
  private placeOuterStarts(): void {
    const candidates: Node[] = [];
    if (!this.grid.wraps) {
      for (let col = 1; col < this.grid.width; col++) {
        candidates.push(new Node(0, col));
        candidates.push(new Node(this.grid.height, col));
      }
    }
    for (let row = this.firstInnerRow(); row < this.grid.height; row++) {
      candidates.push(new Node(row, 0));
      candidates.push(new Node(row, this.grid.width));
    }
    this.random.shuffle(candidates);
    for (const start of candidates.slice(0, this.settings.outerStarts)) {
      this.growthNodes.push(new GrowthNode(start, FOREVER));
    }
  }

  /** Forever growthNodes floating inside the maze, each starting the root of its own wall "island". */
  private placeInnerStarts(): void {
    const candidates: Node[] = [];
    for (let row = this.firstInnerRow(); row < this.grid.height; row++) {
      for (let col = 1; col < this.grid.width; col++) {
        candidates.push(new Node(row, col));
      }
    }
    this.random.shuffle(candidates);
    for (const start of candidates.slice(0, this.settings.innerStarts)) {
      this.grid.addRoot(start);
      this.growthNodes.push(new GrowthNode(start, FOREVER));
    }
  }

  /** The top row of nodes is the top wall, unless the grid wraps: then it's an inner row like the others. */
  private firstInnerRow(): number {
    return this.grid.wraps ? 0 : 1;
  }

  /** Short, limited offshoots, spread evenly along each outer wall (never in the corners). */
  private placeOffshoots(): void {
    const fromTopOrBottom = this.maxSteps(this.grid.height);
    const fromLeftOrRight = this.maxSteps(this.grid.width);
    if (!this.grid.wraps) {
      for (const col of this.spreadAlongWall(this.grid.width)) {
        this.growthNodes.push(new GrowthNode(new Node(0, col), fromTopOrBottom));
      }
      for (const col of this.spreadAlongWall(this.grid.width)) {
        this.growthNodes.push(new GrowthNode(new Node(this.grid.height, col), fromTopOrBottom));
      }
    }
    for (const row of this.spreadAlongWall(this.grid.height)) {
      this.growthNodes.push(new GrowthNode(new Node(row, 0), fromLeftOrRight));
    }
    for (const row of this.spreadAlongWall(this.grid.height)) {
      this.growthNodes.push(new GrowthNode(new Node(row, this.grid.width), fromLeftOrRight));
    }
  }

  /**
   * The spots along one wall (1 to wallLength - 1) where offshoots start, about offshootSpacing apart. The first
   * spot is random, and each gap after it wobbles by one either way, so they don't line up like a comb.
   */
  private spreadAlongWall(wallLength: number): number[] {
    const spots: number[] = [];
    const spacing = this.settings.offshootSpacing;
    if (spacing === 0) {
      return spots; // 0 = no offshoots
    }
    let spot = 1 + this.random.nextInt(spacing);
    while (spot < wallLength) {
      spots.push(spot);
      const wobble = spacing >= 3 ? this.random.nextInt(3) - 1 : 0; // -1, 0 or +1, but never closer than 2
      spot += spacing + wobble;
    }
    return spots;
  }

  /** At least 1 step, so even a tiny maze's offshoot can make a stub. */
  private maxSteps(distanceAcross: number): number {
    return Math.max(1, Math.round(this.settings.offshootLength * distanceAcross));
  }
}
