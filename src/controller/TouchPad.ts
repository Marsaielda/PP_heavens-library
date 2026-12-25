/**
 * Playing with fingers, on a phone or tablet, the way many phone games do it:
 * - a thumb on the left part of the screen grabs a stick, which appears right under it: push it to walk that way;
 * - any other finger dragged across the screen looks around, as the mouse does;
 * - a quick double-tap anywhere starts running: with the walking thumb (keep it down on the second tap), or with
 *   another finger while the thumb keeps walking. You run until the thumb lets go of the stick, or brings it back
 *   to the centre.
 *
 * It only reads fingers (pointer events of type "touch"), so the mouse and the keyboard work as before. Controls
 * switches it on while the game is played by touch, and asks it which way the stick points.
 */

/** The part of the screen where a thumb grabs the stick: the left 45%, below the top quarter (the star). */
const STICK_AREA_RIGHT = 0.45;
const STICK_AREA_TOP = 0.25;
/** How far the knob can move from the stick's centre, as a part of the screen's shorter side, in CSS pixels. */
const STICK_SIZE = 0.14;
const STICK_MIN_RADIUS = 28;
const STICK_MAX_RADIUS = 60;
/** A push smaller than this (part of the radius) doesn't walk, so a resting thumb stays still. */
const DEAD_ZONE = 0.15;
/** A touch counts as a tap if it's this short, in milliseconds, and moves less than TAP_MOVE pixels. */
const TAP_MS = 250;
const TAP_MOVE = 15;
/** For a double-tap, the second tap must come this soon after the first, and this near it, in pixels. */
const DOUBLE_TAP_MS = 350;
const DOUBLE_TAP_DISTANCE = 80;
/** A finger turns the view this many times as far as the mouse would, per pixel: a screen is much smaller. */
const LOOK_SPEED = 1.8;

/** A finger on the screen: where and when it came down, and where it was last. */
interface Finger {
  downAt: number;
  startX: number;
  startY: number;
  x: number;
  y: number;
}

export class TouchPad {
  private readonly surface: HTMLElement;
  private readonly look: (x: number, y: number) => void;
  private readonly stick: HTMLElement;
  private readonly knob: HTMLElement;
  private active = false;
  private readonly fingers = new Map<number, Finger>(); // every finger on the game, by pointerId
  private stickFinger: number | null = null; // the pointerId of the thumb on the stick
  private centreX = 0; // where the stick's centre is, on the screen
  private centreY = 0;
  private radius = STICK_MAX_RADIUS;
  private forwardValue = 0;
  private rightValue = 0;
  private runningNow = false;
  private pushedWhileRunning = false; // so a stick still at its centre right after a double-tap keeps running
  private lastTap = { endedAt: -Infinity, x: 0, y: 0 }; // when and where the last tap was, for the double-tap

  /** surface is what the fingers touch (the game's picture); look turns the view, as the mouse would. */
  constructor(surface: HTMLElement, look: (x: number, y: number) => void) {
    this.surface = surface;
    this.look = look;
    this.stick = element("stick");
    this.knob = element("stick-knob");
    surface.addEventListener("pointerdown", (event) => this.down(event));
    surface.addEventListener("pointermove", (event) => this.move(event));
    surface.addEventListener("pointerup", (event) => this.up(event));
    surface.addEventListener("pointercancel", (event) => this.up(event));
  }

  /** Starts or stops listening to fingers. Stopping lets go of everything, so nothing keeps walking. */
  setActive(active: boolean): void {
    this.active = active;
    this.fingers.clear();
    this.stickFinger = null;
    this.forwardValue = 0;
    this.rightValue = 0;
    this.runningNow = false;
    this.lastTap.endedAt = -Infinity;
    this.stick.hidden = !active;
    if (active) {
      this.placeStickAtRest();
    }
  }

  /** -1 to 1: how far the stick is pushed back or forward. */
  forward(): number {
    return this.forwardValue;
  }

  /** -1 to 1: how far the stick is pushed left or right. */
  right(): number {
    return this.rightValue;
  }

  /** True while running: after a double-tap, until the stick is let go or back at its centre. */
  running(): boolean {
    return this.runningNow;
  }

  private down(event: PointerEvent): void {
    if (!this.active || event.pointerType !== "touch") {
      return;
    }
    event.preventDefault();
    this.surface.setPointerCapture(event.pointerId); // keeps sending this finger's moves, even off the picture
    const { clientX: x, clientY: y } = event;
    this.fingers.set(event.pointerId, { downAt: event.timeStamp, startX: x, startY: y, x, y });
    const inStickArea = x < window.innerWidth * STICK_AREA_RIGHT && y > window.innerHeight * STICK_AREA_TOP;
    if (inStickArea && this.stickFinger === null) {
      this.stickFinger = event.pointerId;
      this.radius = stickRadius();
      this.centreX = x;
      this.centreY = y;
      this.showStick(0, 0);
      // The walking thumb's own double-tap: it runs as soon as it comes down the second time, and stays down.
      if (this.isSecondTap(event)) {
        this.startRunning();
      }
    }
  }

  /** True if this finger is quick enough after the last tap, and near enough to it, to make a double-tap. */
  private isSecondTap(event: PointerEvent): boolean {
    const near = Math.hypot(event.clientX - this.lastTap.x, event.clientY - this.lastTap.y) < DOUBLE_TAP_DISTANCE;
    return near && event.timeStamp - this.lastTap.endedAt < DOUBLE_TAP_MS;
  }

  private startRunning(): void {
    this.runningNow = true;
    this.pushedWhileRunning = false;
    this.lastTap.endedAt = -Infinity; // a third tap doesn't count again
  }

  private move(event: PointerEvent): void {
    const finger = this.fingers.get(event.pointerId);
    if (!this.active || finger === undefined) {
      return;
    }
    const { clientX: x, clientY: y } = event;
    if (event.pointerId === this.stickFinger) {
      let dx = (x - this.centreX) / this.radius;
      let dy = (y - this.centreY) / this.radius;
      const length = Math.hypot(dx, dy);
      if (length > 1) {
        dx /= length; // the knob stops at the stick's edge
        dy /= length;
      }
      this.showStick(dx, dy);
      if (length < DEAD_ZONE) {
        this.setStick(0, 0);
        if (this.pushedWhileRunning) {
          this.runningNow = false; // back at the centre: stop running
        }
      } else {
        this.setStick(-dy, dx); // up the screen is forward
        this.pushedWhileRunning = this.runningNow;
      }
    } else {
      this.look((x - finger.x) * LOOK_SPEED, (y - finger.y) * LOOK_SPEED);
    }
    finger.x = x;
    finger.y = y;
  }

  private up(event: PointerEvent): void {
    const finger = this.fingers.get(event.pointerId);
    if (finger === undefined) {
      return;
    }
    this.fingers.delete(event.pointerId);
    // A short touch that hardly moved was a tap.
    const isTap =
      event.timeStamp - finger.downAt < TAP_MS &&
      Math.hypot(event.clientX - finger.startX, event.clientY - finger.startY) < TAP_MOVE;
    if (isTap && event.pointerId !== this.stickFinger && this.stickFinger !== null && this.isSecondTap(event)) {
      this.startRunning(); // another finger double-tapped while the thumb walks
    } else if (isTap) {
      this.lastTap = { endedAt: event.timeStamp, x: event.clientX, y: event.clientY };
    }
    if (event.pointerId === this.stickFinger) {
      this.stickFinger = null;
      this.setStick(0, 0);
      this.runningNow = false;
      if (this.active) {
        this.placeStickAtRest();
      }
    }
  }

  private setStick(forward: number, right: number): void {
    this.forwardValue = forward;
    this.rightValue = right;
  }

  /** Where the stick waits, faintly, when no thumb is on it: near the bottom left corner. */
  private placeStickAtRest(): void {
    this.radius = stickRadius();
    this.centreX = this.radius * 1.8;
    this.centreY = window.innerHeight - this.radius * 1.8;
    this.showStick(0, 0);
  }

  /** Draws the stick around its centre, with the knob pushed by dx and dy (parts of the radius). */
  private showStick(dx: number, dy: number): void {
    const size = this.radius * 2;
    this.stick.style.width = `${size}px`;
    this.stick.style.height = `${size}px`;
    this.stick.style.left = `${this.centreX - this.radius}px`;
    this.stick.style.top = `${this.centreY - this.radius}px`;
    this.knob.style.transform = `translate(${dx * this.radius}px, ${dy * this.radius}px)`;
    this.stick.classList.toggle("held", this.stickFinger !== null);
  }
}

function stickRadius(): number {
  const radius = Math.min(window.innerWidth, window.innerHeight) * STICK_SIZE;
  return Math.max(STICK_MIN_RADIUS, Math.min(STICK_MAX_RADIUS, radius));
}

function element(id: string): HTMLElement {
  const found = document.getElementById(id);
  if (found === null) {
    throw new Error(`The page has no element with id "${id}"`);
  }
  return found;
}
