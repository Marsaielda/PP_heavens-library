import { Direction } from "./Direction.ts";
import type { Library } from "./Library.ts";
import { Place, Position } from "./Position.ts";

/**
 * Checks that a library can really be played, by trying every possible step on every layer, teleports included:
 * 1. every cell can be reached from the entrance (except the dead ends cut off by dead-end teleports,
 *    which are empty anyway);
 * 2. the Last Gate can be reached from every cell, so a player can never get trapped;
 * 3. the shortest route to the Last Gate isn't a lucky shortcut: at least a fraction of the walk without teleports.
 */
export function routesAreGood(library: Library, minRouteFraction: number): boolean {
  const forward = new Map<string, Place[]>();
  const backward = new Map<string, Place[]>();
  const standable: Place[] = [];
  const addEdge = (edges: Map<string, Place[]>, from: Place, to: Place) => {
    const list = edges.get(from.key());
    if (list) {
      list.push(to);
    } else {
      edges.set(from.key(), [to]);
    }
  };
  for (let index = 0; index < library.layerCount(); index++) {
    const layer = library.layer(index);
    for (let row = 0; row < layer.height; row++) {
      for (let col = 0; col < layer.width; col++) {
        const place = new Place(index, new Position(row, col));
        if (!library.canStandOn(place)) {
          continue;
        }
        standable.push(place);
        for (const direction of Direction.ALL) {
          if (layer.canStep(place.cell, direction)) {
            const arrival = library.arrivalAfterStep(place.step(direction), direction);
            addEdge(forward, place, arrival);
            addEdge(backward, arrival, place);
          }
        }
      }
    }
  }
  const fromEntrance = stepsFrom(library.start(), forward);
  const toGate = stepsFrom(library.lastGate(), backward);
  if (!standable.every((place) => fromEntrance.has(place.key()) && toGate.has(place.key()))) {
    return false;
  }
  const gate = library.lastGate().cell;
  const onFoot = library.layer(0).stepsOnFoot(library.start().cell)[gate.row][gate.col];
  return (fromEntrance.get(library.lastGate().key()) ?? 0) >= minRouteFraction * onFoot;
}

/** A breadth-first search: the fewest steps from one place to every place it can reach, by place key. */
function stepsFrom(start: Place, edges: Map<string, Place[]>): Map<string, number> {
  const steps = new Map<string, number>([[start.key(), 0]]);
  const queue: Place[] = [start];
  for (let i = 0; i < queue.length; i++) {
    const place = queue[i];
    const here = steps.get(place.key()) ?? 0;
    for (const next of edges.get(place.key()) ?? []) {
      if (!steps.has(next.key())) {
        steps.set(next.key(), here + 1);
        queue.push(next);
      }
    }
  }
  return steps;
}
