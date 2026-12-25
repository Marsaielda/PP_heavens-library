/**
 * Playing with fingers, on a phone or tablet, the way many phone games do it:
 * - a thumb on the left part of the screen grabs a stick, which appears right under it: push it to walk that way;
 * - flick the stick forward, let go and push forward again quickly, and you run until you let go;
 * - any other finger dragged across the screen looks around, as the mouse does.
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
/** Pushing at least this far forward counts as "forward" for the double-tap that starts running. */
const FORWARD_PUSH = 0.5;
/** The second forward push must come this soon after the first one ended, in milliseconds. */
const DOUBLE_TAP_MS = 350;
/** A finger turns the view this many times as far as the mouse would, per pixel: a screen is much smaller. */
const LOOK_SPEED = 1.8;

export class TouchPad {
  private readonly surface: HTMLElement;
  private readonly look: (x: number, y: number) => void;
  private readonly stick: HTMLElement;
  private readonly knob: HTMLElement;
  private active = false;
  private stickFinger: number | null = null; // the pointerId of the thumb on the stick
  private centreX = 0; // where the stick's centre is, on the screen
  private centreY = 0;
  private radius = STICK_MAX_RADIUS;
  private forwardValue = 0;
  private rightValue = 0;
  private runningNow = false;
  private forwardEndedAt = -Infinity; // when the last forward push ended, for the double-tap
  private readonly lookFingers = new Map<number, { x: number; y: number }>(); // the other fingers, and where they were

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
    this.stickFinger = null;
    this.lookFingers.clear();
    this.setStick(0, 0, performance.now());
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

  /** True while running: after the double flick forward, until the stick stops pointing forward. */
  running(): boolean {
    return this.runningNow;
  }

  private down(event: PointerEvent): void {
    if (!this.active || event.pointerType !== "touch") {
      return;
    }
    event.preventDefault();
    this.surface.setPointerCapture(event.pointerId); // keeps sending this finger's moves, even off the picture
    const inStickArea =
      event.clientX < window.innerWidth * STICK_AREA_RIGHT && event.clientY > window.innerHeight * STICK_AREA_TOP;
    if (inStickArea && this.stickFinger === null) {
      this.stickFinger = event.pointerId;
      this.radius = stickRadius();
      this.centreX = event.clientX;
      this.centreY = event.clientY;
      this.showStick(0, 0);
    } else {
      this.lookFingers.set(event.pointerId, { x: event.clientX, y: event.clientY });
    }
  }

  private move(event: PointerEvent): void {
    if (!this.active) {
      return;
    }
    if (event.pointerId === this.stickFinger) {
      let dx = (event.clientX - this.centreX) / this.radius;
      let dy = (event.clientY - this.centreY) / this.radius;
      const length = Math.hypot(dx, dy);
      if (length > 1) {
        dx /= length; // the knob stops at the stick's edge
        dy /= length;
      }
      this.showStick(dx, dy);
      if (length < DEAD_ZONE) {
        this.setStick(0, 0, event.timeStamp);
      } else {
        this.setStick(-dy, dx, event.timeStamp); // up the screen is forward
      }
      return;
    }
    const last = this.lookFingers.get(event.pointerId);
    if (last !== undefined) {
      this.look((event.clientX - last.x) * LOOK_SPEED, (event.clientY - last.y) * LOOK_SPEED);
      last.x = event.clientX;
      last.y = event.clientY;
    }
  }

  private up(event: PointerEvent): void {
    if (event.pointerId === this.stickFinger) {
      this.stickFinger = null;
      this.setStick(0, 0, event.timeStamp);
      if (this.active) {
        this.placeStickAtRest();
      }
    }
    this.lookFingers.delete(event.pointerId);
  }

  /**
   * Sets which way the stick points, and works out running: a forward push that starts soon after the last one
   * ended is the second tap of a double-tap. Running lasts while the stick keeps pointing forward.
   */
  private setStick(forward: number, right: number, time: number): void {
    const wasForward = this.forwardValue >= FORWARD_PUSH;
    const isForward = forward >= FORWARD_PUSH;
    if (isForward && !wasForward && time - this.forwardEndedAt < DOUBLE_TAP_MS) {
      this.runningNow = true;
    }
    if (wasForward && !isForward) {
      this.forwardEndedAt = time;
    }
    if (!isForward) {
      this.runningNow = false;
    }
    this.forwardValue = forward;
    this.rightValue = right;
  }

  /** Where the stick waits, faintly, when no thumb is on it: near the bottom left corner. */
  private placeStickAtRest(): void {
    this.radius = stickRadius();
    this.centreX = this.radius * 1.8;
    this.centreY = window.innerHeight - this.radius * 1.8;
    this.showStick(0, 0);
    this.stick.classList.remove("held");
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
