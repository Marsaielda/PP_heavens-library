/**
 * The keyboard, the mouse and the pause menu.
 *
 * Playing "captures" the mouse (the browser's pointer lock): the cursor disappears and moving the mouse turns
 * the view. Browsers always let Esc release a captured mouse, and a page can't stop that, which is good: the
 * player can never get stuck. So the game doesn't listen for Esc itself. It notices the mouse being released and
 * opens the pause menu, and the mouse is free to browse the rest of the website.
 */

/** The keys for walking: WASD and the arrow keys. KeyboardEvent.code names the key's place on the keyboard,
 * so on other keyboard layouts (like AZERTY) the same four keys work. */
const FORWARD = ["KeyW", "ArrowUp"];
const BACK = ["KeyS", "ArrowDown"];
const LEFT = ["KeyA", "ArrowLeft"];
const RIGHT = ["KeyD", "ArrowRight"];
const WALK_KEYS = [...FORWARD, ...BACK, ...LEFT, ...RIGHT];

export interface ControlsListener {
  /** The mouse moved this many pixels while playing. */
  look(mouseX: number, mouseY: number): void;
  /** "Return to start" was chosen in the pause menu. */
  returnToStart(): void;
}

export class Controls {
  private readonly canvas: HTMLCanvasElement;
  private readonly menu: HTMLElement;
  private readonly continueButton: HTMLButtonElement;
  private readonly restartButton: HTMLButtonElement;
  private readonly menuNote: HTMLElement;
  private readonly listener: ControlsListener;
  private readonly held = new Set<string>(); // the walking keys being held down now
  private started = false;

  constructor(canvas: HTMLCanvasElement, listener: ControlsListener) {
    this.canvas = canvas;
    this.listener = listener;
    this.menu = element("menu");
    this.continueButton = element("continue") as HTMLButtonElement;
    this.restartButton = element("restart") as HTMLButtonElement;
    this.menuNote = element("menu-note");

    this.continueButton.addEventListener("click", () => this.play());
    this.restartButton.addEventListener("click", () => {
      this.listener.returnToStart();
      this.play();
    });
    document.addEventListener("pointerlockchange", () => {
      if (this.isPlaying()) {
        this.started = true;
      }
      this.showMenu(!this.isPlaying());
    });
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
      if (this.isPlaying() && WALK_KEYS.includes(event.code)) {
        this.held.add(event.code);
        event.preventDefault(); // stops the arrow keys from scrolling the page around the game
      }
    });
    document.addEventListener("keyup", (event) => this.held.delete(event.code));
    window.addEventListener("blur", () => this.held.clear()); // a key let go in another window never says so
    this.showMenu(true);
  }

  /** True while the mouse is captured and the game is running. */
  isPlaying(): boolean {
    return document.pointerLockElement === this.canvas;
  }

  /** -1, 0 or 1: back, still or forward. */
  forward(): number {
    return this.anyHeld(FORWARD) - this.anyHeld(BACK);
  }

  /** -1, 0 or 1: left, still or right. */
  right(): number {
    return this.anyHeld(RIGHT) - this.anyHeld(LEFT);
  }

  private anyHeld(keys: string[]): number {
    return keys.some((key) => this.held.has(key)) ? 1 : 0;
  }

  private async play(): Promise<void> {
    this.menuNote.textContent = "";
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

  private showMenu(open: boolean): void {
    if (open) {
      this.held.clear(); // nothing keeps walking while the menu is open
    }
    this.menu.hidden = !open;
    this.continueButton.textContent = this.started ? "Continue" : "Enter the library";
    this.restartButton.hidden = !this.started;
  }
}

function element(id: string): HTMLElement {
  const found = document.getElementById(id);
  if (found === null) {
    throw new Error(`The page has no element with id "${id}"`);
  }
  return found;
}
