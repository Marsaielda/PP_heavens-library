/**
 * The 3D view: draws the layer the player is on, seen through the player's eyes. It only reads the model (through
 * GameState) and the walker's position; it never changes either.
 */
import * as THREE from "three";
import type { GameState } from "../model/Game.ts";
import { type Box, CELL_SIZE, EYE_HEIGHT, layerSolids, SHELF_DEPTH, SHELF_HEIGHT } from "../world.ts";
import { bookshelfTexture, marbleTexture, woodTexture } from "./textures.ts";

/** Where the player stands and looks: the view only needs to know this much about the walker. */
export interface Viewpoint {
  readonly x: number;
  readonly z: number;
  /** Turned left (positive) or right from facing north, in radians. */
  readonly yaw: number;
  /** Looking up (positive) or down, in radians. */
  readonly pitch: number;
}

const FOG_COLOUR = 0xece6da; // a warm white: far corridors fade into it, so the library seems endless

export class LibraryView {
  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene = new THREE.Scene();
  private readonly camera: THREE.PerspectiveCamera;
  private readonly layerGroup = new THREE.Group(); // everything that belongs to the current layer
  private readonly materials = makeMaterials();

  constructor(container: HTMLElement) {
    this.renderer = new THREE.WebGLRenderer({ antialias: true });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    container.appendChild(this.renderer.domElement);
    this.camera = new THREE.PerspectiveCamera(70, 1, 0.05, 60);
    this.camera.rotation.order = "YXZ"; // turn left and right first, then look up and down
    this.scene.background = new THREE.Color(FOG_COLOUR);
    this.scene.fog = new THREE.Fog(FOG_COLOUR, 3, 20);
    this.scene.add(new THREE.HemisphereLight(0xfffaf0, 0x8a7a66, 2.2));
    const light = new THREE.DirectionalLight(0xffffff, 0.8);
    light.position.set(1, 3, 2); // from one side, so the two faces of a corner aren't equally bright
    this.scene.add(light);
    this.scene.add(this.layerGroup);

    this.resize();
    window.addEventListener("resize", () => this.resize());
  }

  /** The canvas the game is drawn on, for the controls to capture the mouse. */
  get canvas(): HTMLCanvasElement {
    return this.renderer.domElement;
  }

  /** Throws away the old layer and builds the one the player is on now. */
  showLayer(state: GameState): void {
    for (const child of [...this.layerGroup.children]) {
      this.layerGroup.remove(child);
      if (child instanceof THREE.Mesh) child.geometry.dispose();
    }
    const solids = layerSolids(state);
    const length = CELL_SIZE - SHELF_DEPTH;
    const alongX = new THREE.BoxGeometry(length, SHELF_HEIGHT, SHELF_DEPTH);
    const alongZ = new THREE.BoxGeometry(SHELF_DEPTH, SHELF_HEIGHT, length);
    const post = new THREE.BoxGeometry(SHELF_DEPTH, SHELF_HEIGHT, SHELF_DEPTH);
    const place = (geometry: THREE.BufferGeometry, material: THREE.Material | THREE.Material[], box: Box) => {
      const mesh = new THREE.Mesh(geometry, material);
      mesh.position.set((box.minX + box.maxX) / 2, SHELF_HEIGHT / 2, (box.minZ + box.maxZ) / 2);
      this.layerGroup.add(mesh);
    };
    solids.shelvesAlongX.forEach((box) => place(alongX, this.materials.shelfAlongX, box));
    solids.shelvesAlongZ.forEach((box) => place(alongZ, this.materials.shelfAlongZ, box));
    solids.posts.forEach((box) => place(post, this.materials.wood, box));

    // One marble tile per cell, on the floor and the ceiling.
    const sizeX = state.width * CELL_SIZE;
    const sizeZ = state.height * CELL_SIZE;
    this.materials.floorMarble.repeat.set(state.width, state.height);
    this.materials.ceilingMarble.repeat.set(state.width, state.height);
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(sizeX, sizeZ), this.materials.floor);
    floor.rotation.x = -Math.PI / 2; // a plane stands upright at first: lay it down, facing up
    floor.position.set(sizeX / 2, 0, sizeZ / 2);
    const ceiling = new THREE.Mesh(new THREE.PlaneGeometry(sizeX, sizeZ), this.materials.ceiling);
    ceiling.rotation.x = Math.PI / 2; // facing down
    ceiling.position.set(sizeX / 2, SHELF_HEIGHT, sizeZ / 2);
    this.layerGroup.add(floor, ceiling);
  }

  /** Draws one frame from the player's eyes. */
  render(viewpoint: Viewpoint): void {
    this.camera.position.set(viewpoint.x, EYE_HEIGHT, viewpoint.z);
    this.camera.rotation.set(viewpoint.pitch, viewpoint.yaw, 0);
    this.renderer.render(this.scene, this.camera);
  }

  private resize(): void {
    const width = window.innerWidth;
    const height = window.innerHeight;
    this.renderer.setSize(width, height);
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
  }
}

/** The materials (what each surface is made of), made once and shared by every shelf. */
function makeMaterials() {
  const books = new THREE.MeshStandardMaterial({ map: bookshelfTexture(), roughness: 0.9 });
  const wood = new THREE.MeshStandardMaterial({ map: woodTexture(), roughness: 0.8 });
  const floorMarble = marbleTexture();
  const ceilingMarble = marbleTexture();
  return {
    // A box has six faces, in this order: +x, -x, +y, -y, +z, -z. Books go on the two long faces.
    shelfAlongX: [wood, wood, wood, wood, books, books],
    shelfAlongZ: [books, books, wood, wood, wood, wood],
    wood,
    floor: new THREE.MeshStandardMaterial({ map: floorMarble, roughness: 0.25 }),
    ceiling: new THREE.MeshStandardMaterial({ map: ceilingMarble, roughness: 0.6, emissive: 0x55514a, emissiveMap: ceilingMarble }), // glows a little, as if lit from below
    floorMarble,
    ceilingMarble,
  };
}
