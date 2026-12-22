import { JavaRandom } from "../random/JavaRandom.ts";
import { Direction } from "./Direction.ts";
import { Layer } from "./Layer.ts";
import { type LibrarySettings, MAIN_LAYERS } from "./LibrarySettings.ts";
import { Place } from "./Position.ts";
import { routesAreGood } from "./Routes.ts";
import type { Teleport } from "./Teleport.ts";
import { TeleportPlacer } from "./TeleportPlacer.ts";

const BUILD_ATTEMPTS = 200;
const PLACEMENT_ATTEMPTS = 10;

/** The key for "stepping into this cell while moving in this direction". */
function stepKey(cell: Place, moving: Direction): string {
  return `${cell.key()}>${moving.name}`;
}

/**
 * Heaven's Library: the three main layers, the small hidden garden layer on top, and the teleports between them.
 * It never changes after it's built, and the same size and seed always give the same library.
 *
 * Building it: grow the layers, place the teleports, then check the routes (Routes.ts).
 * If something doesn't work out, it simply tries again, with the next random numbers from the same seed.
 */
export class Library {
  private readonly layers: readonly Layer[];
  readonly teleports: readonly Teleport[];
  private readonly arrivals = new Map<string, Place>();
  private readonly cutOff = new Set<string>();

  private constructor(layers: readonly Layer[], teleports: readonly Teleport[]) {
    this.layers = [...layers];
    this.teleports = [...teleports];
    for (const teleport of teleports) {
      this.arrivals.set(stepKey(teleport.from, teleport.trigger), teleport.to);
      if (teleport.kind === "DEAD_END" || teleport.kind === "GARDEN_UP") {
        // You can never stand on a turn that teleports you away from a dead end, nor in that empty dead end.
        this.cutOff.add(teleport.from.key());
        this.cutOff.add(this.deadEndBehind(teleport).key());
      }
    }
  }

  /** Builds a library; the same size and seed always give the same one. */
  static build(width: number, halfHeight: number, seed: bigint, settings: LibrarySettings): Library {
    const random = new JavaRandom(seed);
    for (let attempt = 0; attempt < BUILD_ATTEMPTS; attempt++) {
      const layers: Layer[] = [];
      for (let layer = 0; layer < MAIN_LAYERS; layer++) {
        // Two separate statements, so the bottom seed is surely drawn before the top seed, as in Java.
        const bottomSeed = random.nextLong();
        const topSeed = random.nextLong();
        layers.push(Layer.mainLayer(width, halfHeight, settings.entranceRows, bottomSeed, topSeed, layer === 0));
      }
      layers.push(Layer.gardenLayer(settings.gardenSize, random.nextLong()));
      for (let placement = 0; placement < PLACEMENT_ATTEMPTS; placement++) {
        const teleports = TeleportPlacer.place(layers, halfHeight, random, settings);
        if (teleports === null) {
          break; // these layers can't be linked: grow new ones
        }
        const library = new Library(layers, teleports);
        if (routesAreGood(library, settings.minRouteFraction)) {
          return library;
        }
      }
    }
    throw new Error(`Couldn't build a library of ${width}x${halfHeight} with seed ${seed}; try a bigger size`);
  }

  layerCount(): number {
    return this.layers.length;
  }

  layer(index: number): Layer {
    return this.layers[index];
  }

  /** Where the player starts: inside the entrance of the lowest layer. */
  start(): Place {
    return new Place(0, this.layers[0].entrance());
  }

  /** The cell just inside the Last Gate, at the top centre of the lowest layer. */
  lastGate(): Place {
    return new Place(0, this.layers[0].topCentre());
  }

  /** Where you end up after stepping into a cell while moving in a direction: a teleport's far end, or the cell. */
  arrivalAfterStep(entered: Place, moving: Direction): Place {
    return this.arrivals.get(stepKey(entered, moving)) ?? entered;
  }

  /** False for the few cells nobody can ever stand on: a dead-end teleport's turn and the dead end behind it. */
  canStandOn(place: Place): boolean {
    return !this.cutOff.has(place.key());
  }

  /** The turn's other open side, the one that isn't the way in: the dead end. */
  private deadEndBehind(teleport: Teleport): Place {
    const layer = this.layers[teleport.from.layer];
    for (const direction of Direction.ALL) {
      if (direction !== teleport.trigger.opposite() && layer.canStep(teleport.from.cell, direction)) {
        return teleport.from.step(direction);
      }
    }
    throw new Error("A dead-end teleport must sit on a turn");
  }
}
