/**
 * The keyboard, the mouse, the fingers and the pause menu: the one door main.ts asks which way to walk.
 *
 * With a mouse, playing "captures" it (the browser's pointer lock): the cursor disappears and moving the mouse
 * turns the view. Browsers always let Esc release a captured mouse, and a page can't stop that, which is good:
 * the player can never get stuck. So the game doesn't listen for Esc itself. It notices the mouse being released
 * and opens the pause menu, and the mouse is free to browse the rest of the website.
 *
 * With fingers there's no mouse to capture: tapping "Enter the library" starts the game by touch, the TouchPad
 * reads the fingers, and a pause button in the corner opens the menu again.
 *
 * The game can also sit in a frame on another page (the portfolio). There the menu offers full screen, and on
 * its own it offers a link to the portfolio instead. On a phone in a frame it also offers the game's own page,
 * which has more room (and iPhones can't show web pages full screen).
 */
import { TouchPad } from "./TouchPad.ts";

/** The keys for walking: WASD and the arrow keys. KeyboardEvent.code names the key's place on the keyboard,
 * so on other keyboard layouts (like AZERTY) the same four keys work. */
const FORWARD = ["KeyW", "ArrowUp"];
const BACK = ["KeyS", "ArrowDown"];
const LEFT = ["KeyA", "ArrowLeft"];
const RIGHT = ["KeyD", "ArrowRight"];
/** Held down while walking, to run. */
const RUN = ["ShiftLeft", "ShiftRight"];
const GAME_KEYS = [...FORWARD, ...BACK, ...LEFT, ...RIGHT, ...RUN];
/** Keys the game doesn't use, but that would scroll the page around the game. */
const SCROLL_KEYS = ["Space", "PageUp", "PageDown", "Home", "End"];

export interface ControlsListener {
  /** The mouse moved this many pixels while playing. */
  look(mouseX: number, mouseY: number): void;
  /** "Return to start" was chosen in the pause menu. */
  returnToStart(): void;
  /** The game started or stopped: the menu opened or closed. */
  playingChanged(playing: boolean): void;
}

export class Controls {
  private readonly canvas: HTMLCanvasElement;
  private readonly menu: HTMLElement;
  private readonly continueButton: HTMLButtonElement;
  private readonly restartButton: HTMLButtonElement;
  private readonly fullscreenButton: HTMLButtonElement;
  private readonly menuNote: HTMLElement;
  private readonly menuTitle: HTMLElement;
  private readonly menuText: HTMLElement;
  private readonly pauseButton: HTMLButtonElement;
  private readonly listener: ControlsListener;
  private readonly touchPad: TouchPad;
  private readonly held = new Set<string>(); // the game's keys being held down now
  private lastPointerType = "mouse"; // what pressed the last button: "mouse", "pen" or "touch"
  private playingByTouch = false;
  private started = false;
  private ended = false; // the Last Gate was reached: only "enter again" is left

  constructor(canvas: HTMLCanvasElement, listener: ControlsListener) {
    this.canvas = canvas;
    this.listener = listener;
    this.menu = element("menu");
    this.continueButton = element("continue") as HTMLButtonElement;
    this.restartButton = element("restart") as HTMLButtonElement;
    this.fullscreenButton = element("fullscreen") as HTMLButtonElement;
    this.menuNote = element("menu-note");
    this.menuTitle = element("menu-title");
    this.menuText = element("menu-text");
    this.pauseButton = element("pause") as HTMLButtonElement;
    this.touchPad = new TouchPad(canvas, (x, y) => this.listener.look(x, y));

    // Remembered before each click, so a tap on "Enter the library" starts the game by touch.
    document.addEventListener("pointerdown", (event) => (this.lastPointerType = event.pointerType), true);
    this.pauseButton.addEventListener("click", () => this.setPlayingByTouch(false));
    // Switching to another app or tab pauses a game played by touch, as Esc does with a mouse.
    document.addEventListener("visibilitychange", () => {
      if (document.hidden) {
        this.setPlayingByTouch(false);
      }
    });
    this.continueButton.addEventListener("click", () => this.play());
    this.restartButton.addEventListener("click", () => {
      this.ended = false;
      this.listener.returnToStart();
      this.play();
    });
    document.addEventListener("pointerlockchange", () => {
      if (this.isPlaying()) {
        this.started = true;
      }
      this.showMenu(!this.isPlaying());
      this.listener.playingChanged(this.isPlaying());
    });

    // In a frame on another page: full screen, if the page allows it. On its own: a link to the portfolio.
    const embedded = window.self !== window.top;
    element("portfolio").hidden = embedded;
    element("own-page").hidden = !(embedded && window.matchMedia("(pointer: coarse)").matches);
    if (embedded && document.fullscreenEnabled) {
      this.fullscreenButton.addEventListener("click", () => {
        if (document.fullscreenElement === null) {
          document.documentElement.requestFullscreen().catch(() => {}); // refused: the button just does nothing
        } else {
          document.exitFullscreen();
        }
      });
      document.addEventListener("fullscreenchange", () => this.showFullscreenButton());
      this.showFullscreenButton();
    }
    // Some browsers report a refusal only here, others here as well as through requestPointerLock.
    document.addEventListener("pointerlockerror", () => {
      if (this.menuNote.textContent === "") {
        this.refused();
      }
    });
    document.addEventListener("mousemove", (event) => {
      if (this.isPlaying()) {
        this.listener.look(event.movementX, event.movementY);
      }
    });
    document.addEventListener("keydown", (event) => {
      if (this.isPlaying() && GAME_KEYS.includes(event.code)) {
        this.held.add(event.code);
        event.preventDefault(); // stops the arrow keys from scrolling the page around the game
      } else if (this.isPlaying() && SCROLL_KEYS.includes(event.code)) {
        event.preventDefault();
      }
    });
    document.addEventListener("keyup", (event) => this.held.delete(event.code));
    window.addEventListener("blur", () => this.held.clear()); // a key let go in another window never says so
    this.showMenu(true);
  }

  /** True while the game is running: the mouse is captured, or it's played by touch. */
  isPlaying(): boolean {
    return document.pointerLockElement === this.canvas || this.playingByTouch;
  }

  /** -1 to 1: back, still or forward. The keys win over the touch stick. */
  forward(): number {
    const keys = this.anyHeld(FORWARD) - this.anyHeld(BACK);
    return keys !== 0 ? keys : this.touchPad.forward();
  }

  /** -1 to 1: left, still or right. */
  right(): number {
    const keys = this.anyHeld(RIGHT) - this.anyHeld(LEFT);
    return keys !== 0 ? keys : this.touchPad.right();
  }

  /** True while Shift is held, or after a double flick forward on the touch stick. */
  running(): boolean {
    return this.anyHeld(RUN) === 1 || this.touchPad.running();
  }

  private anyHeld(keys: string[]): number {
    return keys.some((key) => this.held.has(key)) ? 1 : 0;
  }

  private async play(): Promise<void> {
    this.menuNote.textContent = "";
    if (this.lastPointerType === "touch") {
      this.setPlayingByTouch(true);
      return;
    }
    try {
      await this.canvas.requestPointerLock();
    } catch (error) {
      this.refused(error);
    }
  }

  /**
   * The browser didn't let the game capture the mouse. Usually that's because Esc was pressed less than a second
   * ago (browsers wait a moment before allowing it again: a SecurityError), but some places never allow it.
   */
  private refused(error?: unknown): void {
    const tooSoon = error === undefined || (error instanceof DOMException && error.name === "SecurityError");
    this.menuNote.textContent = tooSoon
      ? "The browser needs a moment. Click again."
      : "This browser won't let the game use the mouse here. Try opening the game in its own tab.";
  }

  /** The game is over: frees the mouse and shows the ending in the menu, with a way to enter again. */
  showEnding(title: string, text: string): void {
    this.ended = true;
    this.menuTitle.textContent = title;
    this.menuText.textContent = text;
    if (this.playingByTouch) {
      this.setPlayingByTouch(false);
    } else if (this.isPlaying()) {
      document.exitPointerLock(); // the menu then opens by itself, as after Esc
    } else {
      this.showMenu(true);
    }
  }

  /**
   * Starts or pauses a game played by touch. While it runs, the page ignores the browser's own finger gestures
   * (scrolling, zooming), so a swipe on the game looks around instead of scrolling the page around the frame.
   */
  private setPlayingByTouch(playing: boolean): void {
    if (playing === this.playingByTouch) {
      return;
    }
    this.playingByTouch = playing;
    if (playing) {
      this.started = true;
    }
    document.documentElement.classList.toggle("touch-playing", playing);
    this.pauseButton.hidden = !playing;
    this.touchPad.setActive(playing);
    this.showMenu(!playing);
    this.listener.playingChanged(playing);
  }

  private showFullscreenButton(): void {
    this.fullscreenButton.hidden = false;
    this.fullscreenButton.textContent = document.fullscreenElement === null ? "Full screen" : "Leave full screen";
  }

  private showMenu(open: boolean): void {
    if (open) {
      this.held.clear(); // nothing keeps walking while the menu is open
    }
    if (!this.ended) {
      this.menuTitle.textContent = "Heaven's Library";
      this.menuText.textContent = "Find the Last Gate.";
    }
    this.menu.hidden = !open;
    this.continueButton.textContent = this.started ? "Continue" : "Enter the library";
    this.continueButton.hidden = this.ended;
    this.restartButton.hidden = !this.started;
    this.restartButton.textContent = this.ended ? "Enter the library again" : "Return to start";
  }
}

function element(id: string): HTMLElement {
  const found = document.getElementById(id);
  if (found === null) {
    throw new Error(`The page has no element with id "${id}"`);
  }
  return found;
}
