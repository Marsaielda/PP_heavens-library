/**
 * The player's body: where they stand, which way they look, and how they move. Movement is smooth, in metres,
 * and the body is a circle seen from above that slides along the shelves instead of going through them.
 */
import type { Position } from "../model/Game.ts";
import type { Viewpoint } from "../view/LibraryView.ts";
import { type Box, cellCentre } from "../world.ts";

/** How fast the player walks, and runs (holding Shift), in metres per second. */
const WALK_SPEED = 3;
const RUN_SPEED = 5.5;
/** How far the player's body reaches from its centre: they can't get closer than this to a shelf. */
const BODY_RADIUS = 0.3;
/** Radians turned per pixel the mouse moves. */
const MOUSE_SENSITIVITY = 0.0022;
/** The furthest you can look up or down: a little less than straight up, so the view never flips over. */
const MAX_PITCH = (85 * Math.PI) / 180;
/** Long frames are split into steps no longer than this, so a slow frame can't carry you through a shelf. */
const MAX_STEP_SECONDS = 1 / 60;

export class Walker implements Viewpoint {
  layer = 0;
  x = 0;
  z = 0;
  yaw = 0;
  pitch = 0;
  private solids: readonly Box[] = [];

  /** The walls to bump into, from the layer the player is on. */
  setSolids(solids: readonly Box[]): void {
    this.solids = solids;
  }

  /** Puts the player in the middle of a cell, facing north and looking straight ahead. */
  placeAt(layer: number, cell: Position): void {
    const centre = cellCentre(cell);
    this.layer = layer;
    this.x = centre.x;
    this.z = centre.z;
    this.yaw = 0;
    this.pitch = 0;
  }

  /** Turns the view by how far the mouse moved, in pixels. Moving the mouse right turns right. */
  look(mouseX: number, mouseY: number): void {
    this.yaw -= mouseX * MOUSE_SENSITIVITY;
    this.pitch = Math.max(-MAX_PITCH, Math.min(MAX_PITCH, this.pitch - mouseY * MOUSE_SENSITIVITY));
  }

  /**
   * Walks, or runs, for a number of seconds. forward and right go from -1 to 1 (1 = forward or right): the keys
   * give -1, 0 or 1, and the touch stick anything in between, so a small push walks slowly. Walking diagonally
   * isn't faster than walking straight.
   */
  walk(forward: number, right: number, seconds: number, running = false): void {
    const length = Math.hypot(forward, right);
    if (length === 0) {
      return;
    }
    // Never faster than full speed: two keys at once (length 1.4) walk as fast as one, a part push slower.
    const scale = Math.max(1, length);
    // Facing north is -z. Turning by yaw turns "forward" and "right" with it.
    const sin = Math.sin(this.yaw);
    const cos = Math.cos(this.yaw);
    const dirX = (-sin * forward + cos * right) / scale;
    const dirZ = (-cos * forward - sin * right) / scale;
    const speed = running ? RUN_SPEED : WALK_SPEED;
    let remaining = seconds;
    while (remaining > 0) {
      const step = Math.min(remaining, MAX_STEP_SECONDS);
      this.x += dirX * speed * step;
      this.z += dirZ * speed * step;
      this.pushOutOfSolids();
      remaining -= step;
    }
  }

  /**
   * If the body overlaps a shelf, pushes it straight back out, the shortest way. Pushing only the overlapping
   * part away (not stopping dead) is what makes the player slide along a wall when walking into it at an angle.
   * Twice, because being pushed out of one shelf can push you into the next one at a corner.
   */
  private pushOutOfSolids(): void {
    for (let pass = 0; pass < 2; pass++) {
      for (const box of this.solids) {
        // The point of the box nearest to the body's centre.
        const nearestX = Math.max(box.minX, Math.min(this.x, box.maxX));
        const nearestZ = Math.max(box.minZ, Math.min(this.z, box.maxZ));
        const awayX = this.x - nearestX;
        const awayZ = this.z - nearestZ;
        const distance = Math.hypot(awayX, awayZ);
        if (distance >= BODY_RADIUS) {
          continue; // not touching
        }
        if (distance > 1e-9) {
          const push = (BODY_RADIUS - distance) / distance;
          this.x += awayX * push;
          this.z += awayZ * push;
        } else {
          this.pushOutFromInside(box); // the centre itself is inside the box: leave by the nearest side
        }
      }
    }
  }

  private pushOutFromInside(box: Box): void {
    const exits = [
      { distance: this.x - box.minX, x: box.minX - BODY_RADIUS, z: this.z },
      { distance: box.maxX - this.x, x: box.maxX + BODY_RADIUS, z: this.z },
      { distance: this.z - box.minZ, x: this.x, z: box.minZ - BODY_RADIUS },
      { distance: box.maxZ - this.z, x: this.x, z: box.maxZ + BODY_RADIUS },
    ];
    const nearest = exits.reduce((best, exit) => (exit.distance < best.distance ? exit : best));
    this.x = nearest.x;
    this.z = nearest.z;
  }
}

/**
 * Moves the walker from one cell to another as if nothing happened: the same spot inside the cell, and turned by
 * the same quarter turns as the cell is. If the two cells and their surroundings look alike, so does the view.
 */
export function jump(walker: Walker, from: Position, toLayer: number, to: Position, quarterTurns: number): void {
  const start = cellCentre(from);
  const end = cellCentre(to);
  let offsetX = walker.x - start.x;
  let offsetZ = walker.z - start.z;
  for (let i = 0; i < quarterTurns; i++) {
    // A quarter turn clockwise, seen from above (x to the right, z down): north (0, -1) becomes east (1, 0).
    [offsetX, offsetZ] = [-offsetZ, offsetX];
  }
  walker.layer = toLayer;
  walker.x = end.x + offsetX;
  walker.z = end.z + offsetZ;
  walker.yaw -= (quarterTurns * Math.PI) / 2; // yaw grows turning left, so turning right takes it away
}
