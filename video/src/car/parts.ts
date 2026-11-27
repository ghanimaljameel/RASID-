import * as THREE from "three";
import { random } from "remotion";
import { MeshSurfaceSampler } from "three/examples/jsm/math/MeshSurfaceSampler.js";

/** A generic, original sedan built from primitives. Units ≈ metres, front of the car = +x. */
export type PartId = "chassis" | "engine" | "body" | "cabin" | "lights" | "wheelFL" | "wheelFR" | "wheelRL" | "wheelRR";

export type PartDef = {
  id: PartId;
  geometry: THREE.BufferGeometry;
  position: [number, number, number];
  /** where the part sits in the exploded view (offset from its built position) */
  explode: [number, number, number];
  /** frame window in which the part flies back during assembly */
  assemble: [number, number];
  raw: string; // colour after stamping / before paint
  final: { color: string; metalness: number; roughness: number; clearcoat?: number; emissive?: string };
  paintStage: boolean; // gets its final colour in the paint booth
  points: number;
  wheel?: boolean;
};

const WHEEL_X = 1.38;
const WHEEL_Z = 0.82;
const WHEEL_R = 0.34;

function bodyGeometry() {
  const s = new THREE.Shape();
  // side profile, drawn clockwise from rear-bottom
  s.moveTo(-2.12, 0.32);
  s.lineTo(-2.22, 0.52);
  s.quadraticCurveTo(-2.26, 0.86, -2.0, 0.93);
  s.lineTo(-1.15, 0.98);
  s.lineTo(1.0, 0.98);
  s.quadraticCurveTo(1.85, 0.9, 2.18, 0.72);
  s.quadraticCurveTo(2.3, 0.55, 2.2, 0.36);
  s.lineTo(2.05, 0.3);
  s.lineTo(WHEEL_X + 0.44, 0.3);
  s.absarc(WHEEL_X, 0.3, 0.44, 0, Math.PI, false);
  s.lineTo(-WHEEL_X + 0.44, 0.3);
  s.absarc(-WHEEL_X, 0.3, 0.44, 0, Math.PI, false);
  s.lineTo(-2.12, 0.32);
  const g = new THREE.ExtrudeGeometry(s, {
    depth: 1.62,
    bevelEnabled: true,
    bevelThickness: 0.09,
    bevelSize: 0.07,
    bevelSegments: 4,
    curveSegments: 24,
  });
  g.translate(0, 0, -0.81);
  return g;
}

function cabinGeometry() {
  const s = new THREE.Shape();
  s.moveTo(-1.25, 0.98);
  s.lineTo(0.95, 0.98);
  s.quadraticCurveTo(0.55, 1.42, 0.25, 1.48);
  s.lineTo(-0.7, 1.48);
  s.quadraticCurveTo(-1.05, 1.42, -1.25, 0.98);
  const g = new THREE.ExtrudeGeometry(s, {
    depth: 1.36,
    bevelEnabled: true,
    bevelThickness: 0.06,
    bevelSize: 0.05,
    bevelSegments: 3,
    curveSegments: 16,
  });
  g.translate(0, 0, -0.68);
  return g;
}

function wheelGeometry() {
  const tire = new THREE.TorusGeometry(WHEEL_R - 0.09, 0.1, 16, 48);
  const rim = new THREE.CylinderGeometry(WHEEL_R - 0.1, WHEEL_R - 0.1, 0.18, 24);
  rim.rotateX(Math.PI / 2);
  const hub = new THREE.CylinderGeometry(0.07, 0.07, 0.24, 12);
  hub.rotateX(Math.PI / 2);
  const spokes: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 5; i++) {
    const b = new THREE.BoxGeometry(0.05, WHEEL_R * 1.2, 0.04);
    b.translate(0, WHEEL_R * 0.32, 0.1);
    b.rotateZ((i / 5) * Math.PI * 2);
    spokes.push(b);
  }
  return mergeGeoms([tire, rim, hub, ...spokes]);
}

function lightsGeometry() {
  const parts: THREE.BufferGeometry[] = [];
  for (const z of [-0.58, 0.58]) {
    const head = new THREE.BoxGeometry(0.08, 0.1, 0.42);
    head.translate(2.2, 0.68, z);
    parts.push(head);
    const tail = new THREE.BoxGeometry(0.06, 0.09, 0.38);
    tail.translate(-2.27, 0.78, z);
    parts.push(tail);
  }
  return mergeGeoms(parts);
}

function engineGeometry() {
  const block = new THREE.BoxGeometry(0.75, 0.38, 0.8);
  const head = new THREE.BoxGeometry(0.6, 0.12, 0.7);
  head.translate(0, 0.25, 0);
  const parts: THREE.BufferGeometry[] = [block, head];
  for (let i = 0; i < 4; i++) {
    const c = new THREE.CylinderGeometry(0.06, 0.06, 0.12, 12);
    c.translate(-0.22 + i * 0.15, 0.37, 0);
    parts.push(c);
  }
  return mergeGeoms(parts);
}

function chassisGeometry() {
  const floor = new THREE.BoxGeometry(3.9, 0.08, 1.45);
  const parts: THREE.BufferGeometry[] = [floor];
  for (const z of [-0.55, 0.55]) {
    const rail = new THREE.BoxGeometry(4.1, 0.14, 0.12);
    rail.translate(0, -0.06, z);
    parts.push(rail);
  }
  for (const x of [-WHEEL_X, WHEEL_X]) {
    const axle = new THREE.CylinderGeometry(0.05, 0.05, 1.6, 10);
    axle.rotateX(Math.PI / 2);
    axle.translate(x, 0.04, 0);
    parts.push(axle);
  }
  return mergeGeoms(parts);
}

function mergeGeoms(list: THREE.BufferGeometry[]) {
  // tiny merge (positions + normals) to avoid pulling extra deps
  const nonIndexed = list.map((g) => (g.index ? g.toNonIndexed() : g));
  let count = 0;
  nonIndexed.forEach((g) => (count += g.attributes.position.count));
  const pos = new Float32Array(count * 3);
  const nor = new Float32Array(count * 3);
  let o = 0;
  nonIndexed.forEach((g) => {
    if (!g.attributes.normal) g.computeVertexNormals();
    pos.set(g.attributes.position.array as Float32Array, o * 3);
    nor.set(g.attributes.normal.array as Float32Array, o * 3);
    o += g.attributes.position.count;
  });
  const out = new THREE.BufferGeometry();
  out.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  out.setAttribute("normal", new THREE.BufferAttribute(nor, 3));
  return out;
}

const PAINT = { color: "#B3121E", metalness: 0.55, roughness: 0.22, clearcoat: 1 };
const TYRE = { color: "#1B1D22", metalness: 0.3, roughness: 0.55 };

let cache: PartDef[] | null = null;
export function getParts(): PartDef[] {
  if (cache) return cache;
  const wheel = wheelGeometry();
  const w = (id: PartId, x: number, z: number, a: [number, number]): PartDef => ({
    id,
    geometry: wheel,
    position: [x, WHEEL_R, z],
    explode: [x * 0.35, 0.15, Math.sign(z) * 1.1],
    assemble: a,
    raw: TYRE.color,
    final: TYRE,
    paintStage: false,
    points: 900,
    wheel: true,
  });
  cache = [
    { id: "chassis", geometry: chassisGeometry(), position: [0, 0.28, 0], explode: [0, 0, 0], assemble: [470, 480], raw: "#3A3F48", final: { color: "#2A2E35", metalness: 0.6, roughness: 0.5 }, paintStage: false, points: 1800 },
    w("wheelFL", WHEEL_X, WHEEL_Z, [476, 496]),
    w("wheelFR", WHEEL_X, -WHEEL_Z, [480, 500]),
    w("wheelRL", -WHEEL_X, WHEEL_Z, [484, 504]),
    w("wheelRR", -WHEEL_X, -WHEEL_Z, [488, 508]),
    { id: "engine", geometry: engineGeometry(), position: [1.45, 0.55, 0], explode: [0.2, 1.1, 0], assemble: [490, 512], raw: "#7C838D", final: { color: "#7C838D", metalness: 0.85, roughness: 0.35 }, paintStage: false, points: 1400 },
    { id: "body", geometry: bodyGeometry(), position: [0, 0, 0], explode: [0, 2.2, 0], assemble: [500, 526], raw: "#B9BEC6", final: PAINT, paintStage: true, points: 11000 },
    { id: "lights", geometry: lightsGeometry(), position: [0, 0, 0], explode: [0.5, 2.2, 0], assemble: [500, 526], raw: "#DDE3EA", final: { color: "#FFF7E0", metalness: 0, roughness: 0.2, emissive: "#FFE7B0" }, paintStage: true, points: 400 },
    { id: "cabin", geometry: cabinGeometry(), position: [0, 0, 0], explode: [0, 3.3, 0], assemble: [552, 574], raw: "#AEB4BC", final: { color: "#0C1118", metalness: 0.4, roughness: 0.06, clearcoat: 1 }, paintStage: true, points: 4500 },
  ];
  return cache;
}

export function samplePoints(geometry: THREE.BufferGeometry, n: number) {
  const mesh = new THREE.Mesh(geometry);
  // deterministic sampling so every render worker sees the same cloud
  let k = 0;
  const sampler = new MeshSurfaceSampler(mesh);
  (sampler as unknown as { setRandomGenerator(fn: () => number): void }).setRandomGenerator(() => random(`pts-${n}-${k++}`));
  sampler.build();
  const arr = new Float32Array(n * 3);
  const v = new THREE.Vector3();
  for (let i = 0; i < n; i++) {
    sampler.sample(v);
    arr.set([v.x, v.y, v.z], i * 3);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.BufferAttribute(arr, 3));
  return g;
}

export const WHEEL_RADIUS = WHEEL_R;
