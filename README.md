# Heaven's Library

A first-person maze game that runs in the browser: an endless library of bookshelves and white marble, stacked in layers and linked by hidden teleports. Find the Last Gate.

It is a TypeScript and Three.js rewrite of the terminal prototype [MazeMaker](https://github.com/Marsaielda/MazeMaker), which is kept as the reference for the maze rules.

Play it at https://marsaielda.github.io/PP_heavens-library/

![A long corridor of bookshelves fading into light](public/cover.jpg)

## For visitors

Explore an endless library of bookshelves and white marble, in first person. Its floors are linked by hidden passages that look exactly like the corridors around them, so you may never notice you've moved. Find the Last Gate, and if you're curious, look for the garden hidden under the glass dome. A new library opens every Monday.

Controls:

- W A S D or the arrow keys: walk
- Shift: run
- Mouse: look around (click the game first)
- Esc: pause, and free the mouse

On a phone or tablet:

- Left thumb: walk with the stick that appears under it
- Double-tap anywhere while you walk (or with the walking thumb, keeping it down): run
- Another finger: drag to look around
- The pause button in the top corner: pause

## In a frame on another page

The game can sit in an iframe, as it does on the portfolio: `<iframe src="/PP_heavens-library/" allow="fullscreen"></iframe>`. There its menu offers a Full screen button. On its own page it offers a link to the portfolio instead. On a touch screen in a frame, the menu also offers to open the game on its own, which has more room (iPhones can't show a web page full screen). It only draws while you play, so a paused game in a page costs the visitor's computer nothing. Below about 430 px high, the menu becomes compact, so it still fits a phone-sized frame. `public/cover.jpg` (1280x720) is the picture for the game's card on the portfolio.

## The weekly library

Every Monday at 00:00 UTC a new library opens, the same for everyone. Its seed is worked out from the date that week starts (`src/weekly.ts`), so no server is needed and nothing is updated by hand. The browser remembers whether you found this week's star, in `localStorage` (much like a cookie); that is the only thing the game saves.

## Publishing

`.github/workflows/pages.yml` builds the game on every push to `main` (after `npm run check`) and publishes it on GitHub Pages. In the repository's Settings, under Pages, "Source" must be set to "GitHub Actions". Each run shows in the Actions tab.

## Run it

You need [Node.js](https://nodejs.org) (the LTS version).

```powershell
npm install
npm run dev
```

Then open the address it prints (http://localhost:5173).

- `npm run typecheck` checks the TypeScript without building.
- `npm run build` checks and builds the website files into `dist/`.
- `npm run preview` serves the built files, as the website will.
- `npm run map -- 8 4 3` prints every layer of a library (width 8, half-height 4, seed 3) with all its teleports, like `debugMaze` in the Java version. Leave out the seed for a random one.
- `npm run check` checks that the libraries haven't changed by accident, against 24 saved in `scripts/reference.txt`. When a rule is changed on purpose, `npm run check -- --update` saves the new ones.

## In VS Code

Open this folder. VS Code offers the recommended extension (Prettier, which formats the code on save). Press **F5** ("Play in Edge") to start the dev server and open the game with the debugger attached, so breakpoints in the `.ts` files work.

## How the code is organised

The model knows nothing about drawing, so the 3D view and the controls can be added, or swapped, without touching it.

- `src/random/JavaRandom.ts`: an exact copy of Java's random numbers, so the same seed gives exactly the same library as the Java version.
- `src/lichtenberg/`: grows each maze's walls like a Lichtenberg figure (the branching pattern lightning leaves). `Lichtenberg.ts` is its one door in.
- `src/model/`: Heaven's Library itself, with the layers, the teleports, the checks that every library is playable, and `Game.ts`, the one door the game talks to.
- `src/debug/textMap.ts`: draws a whole library as text, for `npm run map` and `npm run check`.
- `scripts/`: the command-line tools. `reference.txt` holds 24 libraries for `npm run check`. They were first built by the Java version, to prove the port exact; since then the garden doorway has changed on purpose (you go down by walking back into its turn), so those libraries differ from Java's now.
- `src/world.ts`: how the grid of cells becomes a building in metres (2 m cells, 3.2 m high shelves), shared by what you see and what you bump into.
- `src/view/`: the 3D view (`LibraryView.ts`) and the textures, painted in code so there are no image files yet.
- `src/controller/`: `Walker.ts` is the player's body (smooth walking at 3 m/s, or running at 5.5 m/s with Shift, sliding along the shelves), `Explorer.ts` tells the model each time the body crosses into another cell and makes the teleport jumps, `TouchPad.ts` reads fingers on a touch screen (the stick, looking around, the double-tap to run), and `Controls.ts` handles the keyboard, the mouse and the pause menu, and is the one place the game asks which way to walk, whether from the keys or the stick.
- `src/weekly.ts`: this week's seed, and remembering this week's star.
- `src/main.ts`: connects the model, the view and the controller, and runs the game loop.

The whole library is built in 3D, each layer stacked above the last, so a teleport is only a jump of the camera: you land in the same spot of the far turn, turned to match. Walking out through the Last Gate ends the game; the garden exit turns you into a star (the gold star in the corner). For testing, the address can choose another library: `?week=2026-12-14` for another week's, or `?width=8&height=4&seed=3` for any library. The star is only saved for this week's own library. On the dev server only, the browser console can reach the pieces as `heavens` (for example `heavens.walker.walk(1, 0, 2)` walks forward for two seconds).

Playing captures the mouse. Press Esc to free it: the pause menu opens, with Continue and Return to start. Tapping "Enter the library" on a touch screen starts the game by touch instead, with no mouse to capture; the pause button, or switching to another app, opens the menu. Some browsers built into other apps can't capture the mouse at all, so play in Edge or Chrome.

Sizes that a game is likely to use build quickly: a 10x4 library takes about 5 ms, and 20x8 about 30 ms. The biggest sizes are slower: 30x12 takes about 0.1 s, and up to a second at worst.
