# Heaven's Library

A first-person maze game that runs in the browser: an endless library of bookshelves and white marble, stacked in layers and linked by hidden teleports. Find the Last Gate.

It is a TypeScript and Three.js rewrite of the terminal prototype [MazeMaker](https://github.com/Marsaielda/MazeMaker), which is kept as the reference for the maze rules.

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

## In VS Code

Open this folder. VS Code offers the recommended extension (Prettier, which formats the code on save). Press **F5** ("Play in Edge") to start the dev server and open the game with the debugger attached, so breakpoints in the `.ts` files work.
