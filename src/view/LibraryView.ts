/**
 * The 3D view: draws the library, seen through the player's eyes. Every layer is built once, stacked one above
 * the other, so a teleport is only a jump of the camera: nothing has to be built while you play. It only reads
 * the model (the layers' shapes) and the walker's position; it never changes either.
 */
import * as THREE from "three";
import type { LayerShape, Opening } from "../model/Game.ts";
import {
  type Box,
  CELL_SIZE,
  type Doorway,
  EYE_HEIGHT,
  LAYER_SPACING,
  layerSolids,
  SHELF_DEPTH,
  SHELF_HEIGHT,
} from "../world.ts";
import { bookshelfTexture, marbleTexture, woodTexture } from "./textures.ts";

/** Where the player stands and looks: the view only needs to know this much about the walker. */
export interface Viewpoint {
  readonly layer: number;
  readonly x: number;
  readonly z: number;
  /** Turned left (positive) or right from facing north, in radians. */
  readonly yaw: number;
  /** Looking up (positive) or down, in radians. */
  readonly pitch: number;
}

const FOG_COLOUR = 0xece6da; // a warm white: far corridors fade into it, so the library seems endless

/** The light that comes through each kind of opening. */
const OPENING_LIGHT: Record<Opening, number> = {
  ENTRANCE: 0xffffff, // daylight from outside
  LAST_GATE: 0xffe2a0, // golden
  GARDEN_EXIT: 0xc8efb4, // green, from the garden under the glass dome
};

export class LibraryView {
  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene = new THREE.Scene();
  private readonly camera: THREE.PerspectiveCamera;
  private readonly materials = makeMaterials();

  constructor(container: HTMLElement) {
    this.renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: import.meta.env.DEV });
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
    this.resize();
    window.addEventListener("resize", () => this.resize());
  }

  /** The canvas the game is drawn on, for the controls to capture the mouse. */
  get canvas(): HTMLCanvasElement {
    return this.renderer.domElement;
  }

  /** Builds every layer of the library, each at its own height. */
  showLibrary(layers: readonly LayerShape[]): void {
    layers.forEach((shape, index) => {
      const group = this.buildLayer(shape);
      group.position.y = index * LAYER_SPACING;
      this.scene.add(group);
    });
  }

  /** Draws one frame from the player's eyes. */
  render(viewpoint: Viewpoint): void {
    this.camera.position.set(viewpoint.x, viewpoint.layer * LAYER_SPACING + EYE_HEIGHT, viewpoint.z);
    this.camera.rotation.set(viewpoint.pitch, viewpoint.yaw, 0);
    this.renderer.render(this.scene, this.camera);
  }

  private buildLayer(shape: LayerShape): THREE.Group {
    const group = new THREE.Group();
    const solids = layerSolids(shape);
    const length = CELL_SIZE - SHELF_DEPTH;
    const alongX = new THREE.BoxGeometry(length, SHELF_HEIGHT, SHELF_DEPTH);
    const alongZ = new THREE.BoxGeometry(SHELF_DEPTH, SHELF_HEIGHT, length);
    const post = new THREE.BoxGeometry(SHELF_DEPTH, SHELF_HEIGHT, SHELF_DEPTH);
    const place = (geometry: THREE.BufferGeometry, material: THREE.Material | THREE.Material[], box: Box) => {
      const mesh = new THREE.Mesh(geometry, material);
      mesh.position.set((box.minX + box.maxX) / 2, SHELF_HEIGHT / 2, (box.minZ + box.maxZ) / 2);
      group.add(mesh);
    };
    solids.shelvesAlongX.forEach((box) => place(alongX, this.materials.shelfAlongX, box));
    solids.shelvesAlongZ.forEach((box) => place(alongZ, this.materials.shelfAlongZ, box));
    solids.posts.forEach((box) => place(post, this.materials.wood, box));
    solids.doorways.forEach((doorway) => this.buildDoorway(group, doorway));

    // One marble tile per cell, on the floor and the ceiling.
    group.add(this.marblePlane(0, 0, shape.width * CELL_SIZE, 0, shape.height * CELL_SIZE, this.materials.floor));
    group.add(
      this.marblePlane(SHELF_HEIGHT, 0, shape.width * CELL_SIZE, 0, shape.height * CELL_SIZE, this.materials.ceiling),
    );
    return group;
  }

  /** An opening's alcove: marble sides, and at its far end the light of what lies beyond. */
  private buildDoorway(group: THREE.Group, doorway: Doorway): void {
    for (const wall of doorway.walls) {
      const mesh = new THREE.Mesh(
        new THREE.BoxGeometry(wall.maxX - wall.minX, SHELF_HEIGHT, wall.maxZ - wall.minZ),
        this.materials.whiteMarble,
      );
      mesh.position.set((wall.minX + wall.maxX) / 2, SHELF_HEIGHT / 2, (wall.minZ + wall.maxZ) / 2);
      group.add(mesh);
    }
    const { floor } = doorway;
    group.add(this.marblePlane(0, floor.minX, floor.maxX, floor.minZ, floor.maxZ, this.materials.floor));
    group.add(this.marblePlane(SHELF_HEIGHT, floor.minX, floor.maxX, floor.minZ, floor.maxZ, this.materials.ceiling));
    // A glowing pane just in front of the far wall. fog: false keeps it bright even from far away.
    const glow = new THREE.Mesh(
      new THREE.PlaneGeometry(CELL_SIZE - SHELF_DEPTH, SHELF_HEIGHT),
      new THREE.MeshBasicMaterial({ color: OPENING_LIGHT[doorway.opening], fog: false }),
    );
    const { x, z, facing } = doorway.farEnd;
    glow.position.set(x, SHELF_HEIGHT / 2, z + facing.rowDelta * 0.01); // 1 cm in front, so it doesn't flicker
    glow.rotation.y = facing.rowDelta > 0 ? 0 : Math.PI; // a plane faces +z at first
    group.add(glow);
  }

  /** A flat marble rectangle at a height: facing up for a floor (height 0), down for a ceiling. */
  private marblePlane(
    height: number,
    minX: number,
    maxX: number,
    minZ: number,
    maxZ: number,
    material: THREE.MeshStandardMaterial,
  ): THREE.Mesh {
    const geometry = new THREE.PlaneGeometry(maxX - minX, maxZ - minZ);
    // One marble tile per cell: stretch the texture coordinates to the plane's size in cells.
    const uv = geometry.attributes.uv;
    for (let i = 0; i < uv.count; i++) {
      uv.setXY(i, (uv.getX(i) * (maxX - minX)) / CELL_SIZE, (uv.getY(i) * (maxZ - minZ)) / CELL_SIZE);
    }
    const mesh = new THREE.Mesh(geometry, material);
    mesh.rotation.x = height === 0 ? -Math.PI / 2 : Math.PI / 2; // a plane stands upright at first: lay it down
    mesh.position.set((minX + maxX) / 2, height, (minZ + maxZ) / 2);
    return mesh;
  }

  private resize(): void {
    const width = window.innerWidth;
    const height = window.innerHeight;
    this.renderer.setSize(width, height);
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
  }
}

/** The materials (what each surface is made of), made once and shared by every layer. */
function makeMaterials() {
  const books = new THREE.MeshStandardMaterial({ map: bookshelfTexture(), roughness: 0.9 });
  const wood = new THREE.MeshStandardMaterial({ map: woodTexture(), roughness: 0.8 });
  const marble = marbleTexture();
  return {
    // A box has six faces, in this order: +x, -x, +y, -y, +z, -z. Books go on the two long faces.
    shelfAlongX: [wood, wood, wood, wood, books, books],
    shelfAlongZ: [books, books, wood, wood, wood, wood],
    wood,
    floor: new THREE.MeshStandardMaterial({ map: marble, roughness: 0.25 }),
    // The ceiling glows a little, as if lit from below.
    ceiling: new THREE.MeshStandardMaterial({ map: marble, roughness: 0.6, emissive: 0x55514a, emissiveMap: marble }),
    whiteMarble: new THREE.MeshStandardMaterial({ color: 0xf4f1ea, roughness: 0.3 }),
  };
}
