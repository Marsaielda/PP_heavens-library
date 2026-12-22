import type { JavaRandom } from "../random/JavaRandom.ts";
import { Direction } from "./Direction.ts";
import type { Layer } from "./Layer.ts";
import type { LibrarySettings } from "./LibrarySettings.ts";
import { Place, Position } from "./Position.ts";
import type { Teleport } from "./Teleport.ts";

const PAIR_ATTEMPTS = 30;

/** A turn seen from one side: walk in moving `in`, leave moving `out`. */
class Turn {
  readonly cell: Place;
  readonly in: Direction;
  readonly out: Direction;

  constructor(cell: Place, wayIn: Direction, wayOut: Direction) {
    this.cell = cell;
    this.in = wayIn;
    this.out = wayOut;
  }

  before(): Place {
    return this.cell.step(this.in.opposite());
  }

  after(): Place {
    return this.cell.step(this.out);
  }

  cells(): Place[] {
    return [this.before(), this.cell, this.after()];
  }
}

/**
 * Finds lookalike turns and places the teleports between them.
 *
 * A turn is a cell with exactly two open sides at a right angle. Seen from one side, the "A" side, you walk in,
 * turn, and leave through the "B" side. Two turns look alike when one can be rotated (never mirrored, so a left
 * turn stays a left turn) to fit the other, and the turn and the cells before and after it have the same walls.
 * They must also differ somewhere close by, so a player who looks around can tell something changed.
 *
 * The teleports that link the layers are placed first: a circle of dead-end teleports through the three main
 * layers, and the one two-way doorway to the garden layer. The pairs come after, as many as fit.
 *
 * A method object: place() makes one short-lived placer that keeps track of which cells are taken.
 */
export class TeleportPlacer {
  private readonly layers: readonly Layer[];
  private readonly halfHeight: number;
  private readonly random: JavaRandom;
  private readonly settings: LibrarySettings;
  private readonly taken = new Set<string>(); // place keys: in a grace area, or already part of a teleport
  private readonly teleports: Teleport[] = [];
  private pairs = 0;
  private deadEnds = 0;

  private constructor(layers: readonly Layer[], halfHeight: number, random: JavaRandom, settings: LibrarySettings) {
    this.layers = layers;
    this.halfHeight = halfHeight;
    this.random = random;
    this.settings = settings;
  }

  /**
   * Places all teleports, or returns null if one that's needed to link the layers can't be placed
   * (then the layers need to be grown again). The last layer in the list is the garden layer.
   */
  static place(
    layers: readonly Layer[],
    halfHeight: number,
    random: JavaRandom,
    settings: LibrarySettings,
  ): Teleport[] | null {
    return new TeleportPlacer(layers, halfHeight, random, settings).run();
  }

  private run(): Teleport[] | null {
    this.markGraceAreas();
    const garden = this.layers.length - 1;
    const circle: number[] = [];
    for (let layer = 0; layer < garden; layer++) {
      circle.push(layer);
    }
    this.random.shuffle(circle);
    for (let i = 0; i < circle.length; i++) {
      if (!this.placeDeadEnd(circle[i], circle[(i + 1) % circle.length])) {
        return null;
      }
    }
    if (!this.placeGardenDoor(this.random.nextInt(garden), garden)) {
      return null;
    }
    for (let i = 0; i < this.settings.teleportPairs; i++) {
      this.placePair();
    }
    return this.teleports;
  }

  /** No teleport may start or land close to an entrance, the Last Gate, or the garden exit. */
  private markGraceAreas(): void {
    const garden = this.layers.length - 1;
    for (let index = 0; index < garden; index++) {
      const layer = this.layers[index];
      this.markNear(index, layer.stepsOnFoot(layer.entrance()));
      if (index === 0) {
        this.markNear(index, layer.stepsOnFoot(layer.topCentre()));
      }
    }
    this.taken.add(new Place(garden, this.layers[garden].topCentre()).key());
  }

  private markNear(layer: number, steps: number[][]): void {
    for (let row = 0; row < steps.length; row++) {
      for (let col = 0; col < steps[row].length; col++) {
        if (steps[row][col] >= 0 && steps[row][col] <= this.settings.graceSteps) {
          this.taken.add(new Place(layer, new Position(row, col)).key());
        }
      }
    }
  }

  /** One way, from a turn into a dead end on one layer, to a turn with a dead end behind it on another. */
  private placeDeadEnd(fromLayer: number, toLayer: number): boolean {
    const options: [Turn, Turn][] = [];
    for (const source of this.freeTurns(fromLayer)) {
      if (!this.isDeadEnd(source.after())) {
        continue;
      }
      for (const landing of this.freeTurns(toLayer)) {
        if (this.isDeadEnd(landing.before()) && this.fits(source, landing) && this.apart(source, landing)) {
          options.push([source, landing]);
        }
      }
    }
    if (options.length === 0) {
      return false;
    }
    const [source, landing] = options[this.random.nextInt(options.length)];
    this.deadEnds++;
    this.teleports.push({ from: source.cell, trigger: source.in, to: landing.cell, arrival: landing.in, kind: "DEAD_END",
      number: this.deadEnds });
    this.take(source);
    this.take(landing);
    return true;
  }

  /**
   * The one doorway to the hidden garden, working both ways. Walking into a turn that leads into a dead end,
   * in the top half of a main layer, takes you up to a turn in the garden layer. Walking back into that turn,
   * from either side, takes you back down, into the turn you came up from. Both ways you're walking into a turn,
   * facing its wall, which looks the same on both layers: that's what keeps the jump from being seen.
   */
  private placeGardenDoor(fromLayer: number, garden: number): boolean {
    const options: [Turn, Turn][] = [];
    for (const source of this.freeTurns(fromLayer)) {
      if (!this.isDeadEnd(source.after()) || source.cell.cell.row >= this.halfHeight) {
        continue;
      }
      for (const landing of this.freeTurns(garden)) {
        // the cell behind the landing mustn't be a dead end: you'd never be able to stand in it
        if (!this.isDeadEnd(landing.before()) && this.fits(source, landing) && this.apart(source, landing)) {
          options.push([source, landing]);
        }
      }
    }
    if (options.length === 0) {
      return false;
    }
    const [source, landing] = options[this.random.nextInt(options.length)];
    this.teleports.push({
      from: source.cell,
      trigger: source.in,
      to: landing.cell,
      arrival: landing.in,
      kind: "GARDEN_UP",
      number: 1,
    });
    // Down, from the side you arrived from: as if walking into the turn down below from its way in.
    this.teleports.push({
      from: landing.cell,
      trigger: landing.in,
      to: source.cell,
      arrival: source.in,
      kind: "GARDEN_DOWN",
      number: 1,
    });
    // Down, from the other side: as if coming out of the dead end down below.
    this.teleports.push({
      from: landing.cell,
      trigger: landing.out.opposite(),
      to: source.cell,
      arrival: source.out.opposite(),
      kind: "GARDEN_DOWN",
      number: 1,
    });
    this.take(source);
    this.take(landing);
    return true;
  }

  /** Two lookalike turns on the main layers that send you to each other. Gives up quietly if none are found. */
  private placePair(): void {
    const candidates: Turn[] = [];
    for (let layer = 0; layer < this.layers.length - 1; layer++) {
      candidates.push(...this.freeTurns(layer));
    }
    for (let attempt = 0; attempt < PAIR_ATTEMPTS && candidates.length > 0; attempt++) {
      const first = candidates[this.random.nextInt(candidates.length)];
      const matches = candidates.filter(
        (second) => this.fits(first, second) && this.sameWallsAround(first, second) && this.apart(first, second),
      );
      if (matches.length > 0) {
        const second = matches[this.random.nextInt(matches.length)];
        this.pairs++;
        this.teleports.push({ from: first.cell, trigger: first.in, to: second.cell, arrival: second.in, kind: "PAIR", number: this.pairs });
        this.teleports.push({ from: second.cell, trigger: second.in, to: first.cell, arrival: first.in, kind: "PAIR", number: this.pairs });
        this.take(first);
        this.take(second);
        return;
      }
    }
  }

  /** Every turn on a layer, seen from both sides, whose three cells are all still free. */
  private freeTurns(layerIndex: number): Turn[] {
    const layer = this.layers[layerIndex];
    const turns: Turn[] = [];
    for (let row = 0; row < layer.height; row++) {
      for (let col = 0; col < layer.width; col++) {
        const cell = new Position(row, col);
        const open = Direction.ALL.filter((direction) => layer.canStep(cell, direction));
        if (open.length !== 2 || open[0] === open[1].opposite()) {
          continue; // not a turn: a dead end, a straight corridor or a crossing
        }
        const place = new Place(layerIndex, cell);
        for (const turn of [new Turn(place, open[0].opposite(), open[1]), new Turn(place, open[1].opposite(), open[0])]) {
          if (turn.cells().every((c) => !this.taken.has(c.key()))) {
            turns.push(turn);
          }
        }
      }
    }
    return turns;
  }

  /**
   * True if the second turn is the first one rotated (a left turn stays a left turn), and they differ somewhere
   * within differDistance cells, so the teleport can be noticed by looking around.
   */
  private fits(first: Turn, second: Turn): boolean {
    const rotation = TeleportPlacer.rotation(first, second);
    return first.out.rotatedBy(rotation) === second.out && this.differNearby(first, second, rotation);
  }

  /** True if the cells before and after the turns have the same walls (the turns themselves always do). */
  private sameWallsAround(first: Turn, second: Turn): boolean {
    const rotation = TeleportPlacer.rotation(first, second);
    return (
      this.sameWalls(first.before(), second.before(), rotation) &&
      this.sameWalls(first.after(), second.after(), rotation)
    );
  }

  /** How many quarter turns clockwise turn the first turn's way in into the second's. */
  private static rotation(first: Turn, second: Turn): number {
    return (((second.in.ordinal - first.in.ordinal) % 4) + 4) % 4;
  }

  private differNearby(first: Turn, second: Turn, rotation: number): boolean {
    const reach = this.settings.differDistance;
    for (let dRow = -reach; dRow <= reach; dRow++) {
      for (let dCol = -reach; dCol <= reach; dCol++) {
        const [turnedRow, turnedCol] = TeleportPlacer.rotate(dRow, dCol, rotation);
        const a = TeleportPlacer.offset(first.cell, dRow, dCol);
        const b = TeleportPlacer.offset(second.cell, turnedRow, turnedCol);
        const aInside = this.layers[a.layer].contains(a.cell);
        const bInside = this.layers[b.layer].contains(b.cell);
        if (aInside !== bInside || (aInside && !this.sameWalls(a, b, rotation))) {
          return true;
        }
      }
    }
    return false;
  }

  private sameWalls(a: Place, b: Place, rotation: number): boolean {
    for (const direction of Direction.ALL) {
      const wallA = this.layers[a.layer].hasWall(a.cell, direction);
      const wallB = this.layers[b.layer].hasWall(b.cell, direction.rotatedBy(rotation));
      if (wallA !== wallB) {
        return false;
      }
    }
    return true;
  }

  /** An offset (rows down, columns right) turned clockwise by quarter turns, the same way as a direction. */
  private static rotate(dRow: number, dCol: number, quarterTurns: number): [number, number] {
    for (let i = 0; i < quarterTurns; i++) {
      [dRow, dCol] = [dCol, -dRow];
    }
    return [dRow, dCol];
  }

  private static offset(place: Place, dRow: number, dCol: number): Place {
    return new Place(place.layer, new Position(place.cell.row + dRow, place.cell.col + dCol));
  }

  private isDeadEnd(place: Place): boolean {
    return this.layers[place.layer].openSides(place.cell) === 1;
  }

  /**
   * True if the two turns share no cells, and aren't copies of the same spot: the bottom half, its copy and the
   * entrance band repeat each other, and a teleport between two copies of one spot would be a perfect match.
   */
  private apart(first: Turn, second: Turn): boolean {
    const secondCells = second.cells();
    const shareACell = first.cells().some((a) => secondCells.some((b) => a.equals(b)));
    return !shareACell && !this.sameSpotInCopies(first.cell, second.cell);
  }

  private sameSpotInCopies(a: Place, b: Place): boolean {
    const garden = this.layers.length - 1;
    const half = this.halfHeight;
    const bothInBottomCopies =
      a.layer === b.layer && a.layer < garden && a.cell.row >= half && b.cell.row >= half;
    return (
      bothInBottomCopies && a.cell.col === b.cell.col && (a.cell.row - half) % half === (b.cell.row - half) % half
    );
  }

  private take(turn: Turn): void {
    for (const cell of turn.cells()) {
      this.taken.add(cell.key());
    }
  }
}
