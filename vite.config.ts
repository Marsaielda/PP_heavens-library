import { defineConfig } from "vite";

export default defineConfig({
  // "./" makes every link in the built page relative, so the same build
  // works locally and at https://marsaielda.github.io/PP_heavens-library/.
  base: "./",
  build: {
    // Three.js alone is about 540 kB (130 kB once compressed for download),
    // which is fine for a game, so only warn above that.
    chunkSizeWarningLimit: 800,
  },
});
