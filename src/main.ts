// A first test scene, only to prove that Three.js, TypeScript and Vite work
// together. It is replaced once the maze has been ported.
import * as THREE from "three";

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(window.devicePixelRatio);
renderer.setSize(window.innerWidth, window.innerHeight);
document.body.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color(0xf4f1ea);

// field of view in degrees, aspect ratio, nearest and farthest visible distance
const camera = new THREE.PerspectiveCamera(70, window.innerWidth / window.innerHeight, 0.1, 100);

scene.add(new THREE.HemisphereLight(0xffffff, 0x8a7f70, 2));
const sun = new THREE.DirectionalLight(0xffffff, 1.5);
sun.position.set(3, 6, 2);
scene.add(sun);

// White marble floor: a flat plane, turned to lie down.
const floor = new THREE.Mesh(
  new THREE.PlaneGeometry(12, 12),
  new THREE.MeshStandardMaterial({ color: 0xf2f0eb, roughness: 0.35 }),
);
floor.rotation.x = -Math.PI / 2;
scene.add(floor);

// A ring of plain brown boxes standing in for bookshelves.
const shelfMaterial = new THREE.MeshStandardMaterial({ color: 0x6b4423, roughness: 0.8 });
for (let i = 0; i < 6; i++) {
  const shelf = new THREE.Mesh(new THREE.BoxGeometry(2, 2.5, 0.4), shelfMaterial);
  const angle = (i / 6) * Math.PI * 2;
  shelf.position.set(Math.cos(angle) * 4, 1.25, Math.sin(angle) * 4);
  shelf.lookAt(0, 1.25, 0);
  scene.add(shelf);
}

window.addEventListener("resize", () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

// Called by the browser before every screen refresh: slowly circle the room.
renderer.setAnimationLoop((timeMs: number) => {
  const t = timeMs / 4000;
  camera.position.set(Math.cos(t) * 2, 1.6, Math.sin(t) * 2);
  camera.lookAt(0, 1.4, 0);
  renderer.render(scene, camera);
});
