/**
 * The textures, painted in code on a 2D canvas, so the game needs no image files (and no image licences).
 * They only need to be recognisable for now; real images can replace them later without changing anything else.
 *
 * Every bookshelf uses the same picture. That's on purpose: two lookalike turns linked by a teleport must look
 * exactly alike up close, or the books would give the teleport away.
 */
import * as THREE from "three";

/** A small fixed random number generator, so the books come out the same every time the page loads. */
function seededRandom(seed: number): () => number {
  let state = seed;
  return () => {
    state = (state * 1664525 + 1013904223) % 4294967296;
    return state / 4294967296;
  };
}

function canvasTexture(width: number, height: number, paint: (g: CanvasRenderingContext2D) => void): THREE.Texture {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  paint(canvas.getContext("2d")!);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace; // the colours were picked on screen, so they're sRGB
  texture.anisotropy = 8; // keeps the texture sharp when seen at a steep angle
  return texture;
}

const BOOK_COLOURS = ["#6e1f1f", "#8a3324", "#2f4a2a", "#1f3a5a", "#5a3a1f", "#7a5a1f", "#3a2a4a", "#24484a", "#9a7a3a", "#4a1f2a"];

/** The front of a bookshelf: a wooden frame with five shelves full of books. */
export function bookshelfTexture(): THREE.Texture {
  // The picture covers one shelf unit: 1.6 m wide and 3.2 m high, so 320 pixels are about one metre.
  return canvasTexture(512, 1024, (g) => {
    const random = seededRandom(7);
    const frame = 12;
    const shelves = 10; // about 32 cm per shelf, like a real bookcase
    const shelfHeight = (1024 - frame) / shelves;
    g.fillStyle = "#4a2f1a"; // dark wood
    g.fillRect(0, 0, 512, 1024);
    for (let shelf = 0; shelf < shelves; shelf++) {
      const top = frame + shelf * shelfHeight;
      const bottom = top + shelfHeight - frame;
      g.fillStyle = "#24170d"; // the shadowy back of the shelf
      g.fillRect(frame, top, 512 - 2 * frame, bottom - top);
      let x = frame + 2;
      while (x < 512 - frame - 6) {
        const width = Math.min(8 + Math.floor(random() * 12), 512 - frame - x); // 2.5 to 6 cm
        const height = (bottom - top) * (0.7 + random() * 0.28);
        g.fillStyle = BOOK_COLOURS[Math.floor(random() * BOOK_COLOURS.length)];
        g.fillRect(x, bottom - height, width - 1, height);
        g.fillStyle = "rgba(230, 200, 120, 0.55)"; // gold bands on the spine
        g.fillRect(x + 1, bottom - height * 0.85, width - 3, 3);
        g.fillRect(x + 1, bottom - height * 0.2, width - 3, 3);
        x += width + (random() < 0.08 ? 6 : 0); // now and then a small gap
      }
    }
  });
}

/** Plain wood, for the posts at the ends of the shelves. */
export function woodTexture(): THREE.Texture {
  return canvasTexture(64, 256, (g) => {
    const random = seededRandom(3);
    g.fillStyle = "#5a3a20";
    g.fillRect(0, 0, 64, 256);
    for (let i = 0; i < 40; i++) {
      g.fillStyle = `rgba(30, 15, 5, ${0.1 + random() * 0.2})`;
      g.fillRect(random() * 64, 0, 1 + random() * 2, 256); // grain running up the post
    }
  });
}

/** White marble with soft grey veins: one square tile, repeated across the floor and ceiling. */
export function marbleTexture(): THREE.Texture {
  const texture = canvasTexture(512, 512, (g) => {
    const random = seededRandom(11);
    g.fillStyle = "#f2efe8";
    g.fillRect(0, 0, 512, 512);
    g.filter = "blur(1.5px)"; // soft edges, so the veins look like they are inside the stone
    for (let vein = 0; vein < 7; vein++) {
      g.strokeStyle = `rgba(160, 155, 150, ${0.12 + random() * 0.2})`;
      g.lineWidth = 1 + random() * 2.5;
      g.beginPath();
      let x = random() * 512;
      let y = random() * 512;
      let angle = random() * Math.PI * 2;
      g.moveTo(x, y);
      for (let step = 0; step < 30; step++) {
        angle += (random() - 0.5) * 0.5; // bends a little at each step, so the vein meanders
        x += Math.cos(angle) * 14;
        y += Math.sin(angle) * 14;
        g.lineTo(x, y);
      }
      g.stroke();
    }
    g.filter = "none";
    g.strokeStyle = "rgba(170, 165, 155, 0.6)"; // the joint between tiles
    g.lineWidth = 3;
    g.strokeRect(0, 0, 512, 512);
  });
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  return texture;
}
