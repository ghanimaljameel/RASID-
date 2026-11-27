import { useEffect, useMemo } from "react";
import { useThree } from "@react-three/fiber";
import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { random, useCurrentFrame } from "remotion";
import { getParts, samplePoints, PartDef, WHEEL_RADIUS } from "./parts";
import { DRIVE, keys, PAINT, PRESS, ramp, SCAN_SWEEP, T, WELD } from "./timeline";

const CAD = new THREE.Color("#7FB2E5");
const CYAN = "#5CE1FF";
const tmpA = new THREE.Color();
const tmpB = new THREE.Color();

/* ---------- world setup ---------- */
const World: React.FC = () => {
  const { gl, scene } = useThree();
  useEffect(() => {
    gl.localClippingEnabled = true;
    gl.toneMapping = THREE.ACESFilmicToneMapping;
    gl.toneMappingExposure = 1.05;
    const pmrem = new THREE.PMREMGenerator(gl);
    scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.background = new THREE.Color("#05080E");
    scene.fog = new THREE.Fog("#05080E", 9, 22);
  }, [gl, scene]);
  return null;
};

/* ---------- camera ---------- */
const CameraRig: React.FC = () => {
  const f = useCurrentFrame();
  const { camera } = useThree();
  //           hook      scan      cad       explode       stamp      weld  paint reveal         drive
  const fr = [0, 95, 160, 235, 300, 355, 420, 470, 530, 580, 650, 725, 800, 820, 900];
  const az = keys(f, fr, [28, 50, 75, 100, 125, 150, 175, 205, 230, 250, 290, 330, 370, 385, 392]);
  const r = keys(f, fr, [9, 8.8, 8.6, 9.5, 10.5, 14.5, 15.5, 12.5, 10.5, 8.6, 8.4, 8.2, 8.4, 8.4, 8]);
  const h = keys(f, fr, [2.4, 2.6, 2.8, 3.2, 3.6, 4.2, 4.6, 3.6, 3.2, 3, 2.8, 2.4, 2.2, 2, 1.6]);
  const ty = keys(f, fr, [0.7, 0.7, 0.75, 0.8, 1.2, 2.2, 2.4, 1.7, 1.1, 0.9, 0.8, 0.75, 0.7, 0.7, 0.7]);
  const hit = f >= PRESS[1] && f < PRESS[1] + 10 ? (random(`shake${f}`) - 0.5) * 0.12 * (1 - (f - PRESS[1]) / 10) : 0;
  const a = (az * Math.PI) / 180;
  camera.position.set(Math.cos(a) * r, h + hit, Math.sin(a) * r);
  camera.lookAt(0, ty, 0);
  return null;
};

/* ---------- one car part: solid + CAD edges + point cloud ---------- */
const Part: React.FC<{ def: PartDef; solidPlane: THREE.Plane; pointPlane: THREE.Plane; spin: number }> = ({ def, solidPlane, pointPlane, spin }) => {
  const f = useCurrentFrame();
  const { mat, edges, edgeMat, pts, ptsMat } = useMemo(() => {
    const mat = new THREE.MeshPhysicalMaterial({ clippingPlanes: [solidPlane], side: THREE.DoubleSide });
    const edges = new THREE.EdgesGeometry(def.geometry, 28);
    const edgeMat = new THREE.LineBasicMaterial({ color: CYAN, transparent: true, depthWrite: false });
    const pts = samplePoints(def.geometry, def.points);
    const ptsMat = new THREE.PointsMaterial({
      color: CYAN,
      size: 0.024,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      clippingPlanes: [pointPlane],
    });
    return { mat, edges, edgeMat, pts, ptsMat };
  }, [def, solidPlane, pointPlane]);

  // --- material state machine ---
  const fin = def.final;
  if (f < T.cad[0]) {
    mat.color.set(fin.color);
    mat.metalness = fin.metalness;
    mat.roughness = fin.roughness;
    mat.clearcoat = fin.clearcoat ?? 0;
    mat.emissive.set(fin.emissive ?? "#000");
    mat.emissiveIntensity = fin.emissive ? 1.2 : 0;
    mat.opacity = 1;
  } else {
    const toRaw = ramp(f, def.assemble[0] - 12, def.assemble[1]);
    const toFinal = def.paintStage ? ramp(f, PAINT[0], PAINT[1]) : toRaw;
    tmpA.copy(CAD).lerp(tmpB.set(def.raw), toRaw);
    mat.color.copy(tmpA).lerp(tmpB.set(fin.color), toFinal);
    mat.metalness = THREE.MathUtils.lerp(THREE.MathUtils.lerp(0.05, 0.75, toRaw), fin.metalness, toFinal);
    mat.roughness = THREE.MathUtils.lerp(THREE.MathUtils.lerp(0.55, 0.32, toRaw), fin.roughness, toFinal);
    mat.clearcoat = (fin.clearcoat ?? 0) * toFinal;
    mat.emissive.set(fin.emissive ?? "#000");
    mat.emissiveIntensity = fin.emissive ? 1.2 * toFinal : 0;
    mat.opacity = f < T.explode[0] ? ramp(f, 265, 330, 0, 0.28) : 0.28 + 0.72 * ramp(f, 360, 400);
  }
  mat.transparent = mat.opacity < 0.99;
  mat.depthWrite = !mat.transparent;
  edgeMat.opacity = ramp(f, 255, 300) * (1 - ramp(f, def.assemble[0], def.assemble[1] + 12));
  ptsMat.opacity = f < SCAN_SWEEP[0] ? 0 : f < 250 ? 0.9 : 0.9 * (1 - ramp(f, 250, 300));

  // --- explode / assemble ---
  const out = ramp(f, 362, 420, 0, 1, (t) => 1 - Math.pow(1 - t, 3));
  const back = ramp(f, def.assemble[0], def.assemble[1], 0, 1, (t) => t * t);
  const e = out * (1 - back);
  const [px, py, pz] = def.position;
  const [ex, ey, ez] = def.explode;

  return (
    <group position={[px + ex * e, py + ey * e, pz + ez * e]}>
      <group rotation={[0, 0, def.wheel ? spin : 0]}>
        <mesh geometry={def.geometry} material={mat} castShadow />
        <lineSegments geometry={edges} material={edgeMat} visible={edgeMat.opacity > 0.01} />
        <points geometry={pts} material={ptsMat} visible={ptsMat.opacity > 0.01} />
      </group>
    </group>
  );
};

/* ---------- laser scanner ---------- */
const Scanner: React.FC<{ x: number; on: number }> = ({ x, on }) => (
  <group position={[x, 0, 0]} visible={on > 0.01}>
    <mesh position={[0, 1.0, 0]}>
      <planeGeometry args={[2.6, 2.0]} />
      <meshBasicMaterial color="#39FF9A" transparent opacity={0.16 * on} side={THREE.DoubleSide} blending={THREE.AdditiveBlending} depthWrite={false} />
    </mesh>
    <mesh position={[0, 1.0, 0]} rotation={[0, Math.PI / 2, 0]}>
      <boxGeometry args={[2.6, 2.0, 0.012]} />
      <meshBasicMaterial color="#9DFFCB" transparent opacity={0.5 * on} blending={THREE.AdditiveBlending} depthWrite={false} wireframe />
    </mesh>
    <mesh position={[0, 2.15, 0]}>
      <boxGeometry args={[0.25, 0.18, 2.9]} />
      <meshStandardMaterial color="#20252E" metalness={0.8} roughness={0.3} emissive="#39FF9A" emissiveIntensity={0.25 * on} />
    </mesh>
    <pointLight position={[0.3, 1.2, 0]} color="#39FF9A" intensity={6 * on} distance={4} />
  </group>
);

/* ---------- stamping press ---------- */
const Press: React.FC = () => {
  const f = useCurrentFrame();
  const show = ramp(f, 505, 520) * (1 - ramp(f, 560, 578));
  const y = f < PRESS[0] ? 6 : f < PRESS[1] ? THREE.MathUtils.lerp(6, 1.38, ((f - PRESS[0]) / (PRESS[1] - PRESS[0])) ** 2) : f < PRESS[2] ? 1.38 : THREE.MathUtils.lerp(1.38, 6, ramp(f, PRESS[2], PRESS[3]));
  const flash = f >= PRESS[1] ? Math.max(0, 1 - (f - PRESS[1]) / 8) : 0;
  return (
    <group visible={show > 0.01}>
      <mesh position={[0, y, 0]}>
        <boxGeometry args={[3.4, 0.6, 2.1]} />
        <meshStandardMaterial color="#59606B" metalness={0.9} roughness={0.35} transparent opacity={show} />
      </mesh>
      <mesh position={[0, y + 1.6, 0]}>
        <cylinderGeometry args={[0.28, 0.28, 2.6, 20]} />
        <meshStandardMaterial color="#C8961E" metalness={0.8} roughness={0.3} transparent opacity={show} />
      </mesh>
      {[-1.45, 1.45].map((z) => (
        <mesh key={z} position={[0, 3.3, z]}>
          <boxGeometry args={[0.35, 6.6, 0.35]} />
          <meshStandardMaterial color="#2B3039" metalness={0.7} roughness={0.4} transparent opacity={show} />
        </mesh>
      ))}
      <pointLight position={[0, 1.2, 1.4]} color="#FFE2A8" intensity={60 * flash} distance={8} />
    </group>
  );
};

/* ---------- welding robots ---------- */
const Segment: React.FC<{ a: THREE.Vector3; b: THREE.Vector3; r: number; color: string }> = ({ a, b, r, color }) => {
  const len = a.distanceTo(b);
  const mid = a.clone().add(b).multiplyScalar(0.5);
  const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize());
  return (
    <group>
      <mesh position={mid} quaternion={q}>
        <cylinderGeometry args={[r, r * 1.1, len, 16]} />
        <meshStandardMaterial color={color} metalness={0.4} roughness={0.45} />
      </mesh>
      <mesh position={a}>
        <sphereGeometry args={[r * 1.35, 16, 12]} />
        <meshStandardMaterial color="#2B3039" metalness={0.8} roughness={0.3} />
      </mesh>
    </group>
  );
};

const Robot: React.FC<{ side: 1 | -1; scale: number; active: boolean; phase: number }> = ({ side, scale, active, phase }) => {
  const f = useCurrentFrame();
  const t = (f - WELD[0]) / 7 + phase;
  const tip = new THREE.Vector3(1.5 * Math.sin(t * 0.55), 0.82 + 0.1 * Math.sin(t * 1.3), side * 0.92);
  const base = new THREE.Vector3(0.2, 0, side * 2.35);
  const shoulder = base.clone().add(new THREE.Vector3(0, 0.75, 0));
  const elbow = shoulder.clone().lerp(tip, 0.45).add(new THREE.Vector3(0, 0.9, 0));
  const wrist = tip.clone().add(new THREE.Vector3(0, 0.22, side * 0.12));
  const sparks = useMemo(() => {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(70 * 3), 3));
    return g;
  }, []);
  const arr = sparks.attributes.position.array as Float32Array;
  for (let i = 0; i < 70; i++) {
    const age = random(`a${side}${f}${i}`);
    const dir = new THREE.Vector3(random(`x${side}${f}${i}`) - 0.5, random(`y${side}${f}${i}`) * 0.8, random(`z${side}${f}${i}`) - 0.5).normalize();
    const p = tip.clone().add(dir.multiplyScalar(age * 0.55)).add(new THREE.Vector3(0, -age * age * 0.5, 0));
    arr.set([p.x, p.y, p.z], i * 3);
  }
  sparks.attributes.position.needsUpdate = true;
  const flicker = 0.6 + 0.4 * random(`fl${side}${f}`);
  return (
    <group scale={scale} position={[0, 0, 0]}>
      <mesh position={[base.x, 0.15, base.z]}>
        <cylinderGeometry args={[0.32, 0.4, 0.3, 24]} />
        <meshStandardMaterial color="#2B3039" metalness={0.7} roughness={0.4} />
      </mesh>
      <Segment a={base} b={shoulder} r={0.17} color="#E8731A" />
      <Segment a={shoulder} b={elbow} r={0.12} color="#E8731A" />
      <Segment a={elbow} b={wrist} r={0.09} color="#E8731A" />
      <Segment a={wrist} b={tip} r={0.04} color="#9AA3AF" />
      {active && (
        <>
          <points geometry={sparks}>
            <pointsMaterial color="#FFD27A" size={0.045} transparent opacity={0.95} blending={THREE.AdditiveBlending} depthWrite={false} />
          </points>
          <mesh position={tip}>
            <sphereGeometry args={[0.05, 10, 8]} />
            <meshBasicMaterial color="#FFF3D1" />
          </mesh>
          <pointLight position={tip} color="#FFB85C" intensity={9 * flicker} distance={3.5} />
        </>
      )}
    </group>
  );
};

/* ---------- paint mist ---------- */
const PaintMist: React.FC = () => {
  const f = useCurrentFrame();
  const on = ramp(f, PAINT[0] - 5, PAINT[0] + 5) * (1 - ramp(f, PAINT[1] - 6, PAINT[1] + 6));
  const x = THREE.MathUtils.lerp(2.6, -2.6, ramp(f, PAINT[0], PAINT[1], 0, 1, (t) => t));
  const mist = useMemo(() => {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(500 * 3), 3));
    return g;
  }, []);
  const arr = mist.attributes.position.array as Float32Array;
  for (let i = 0; i < 500; i++) {
    arr.set([x + (random(`mx${i}`) - 0.5) * 0.6 + (random(`mj${f}${i}`) - 0.5) * 0.1, 0.2 + random(`my${i}`) * 1.6, (random(`mz${i}`) - 0.5) * 2.4], i * 3);
  }
  mist.attributes.position.needsUpdate = true;
  return (
    <group visible={on > 0.01}>
      <points geometry={mist}>
        <pointsMaterial color="#FF4B57" size={0.05} transparent opacity={0.45 * on} blending={THREE.AdditiveBlending} depthWrite={false} />
      </points>
      {[-1.5, 1.5].map((z) => (
        <mesh key={z} position={[x, 2.1, z]}>
          <coneGeometry args={[0.08, 0.3, 12]} />
          <meshStandardMaterial color="#C8CED6" metalness={0.8} roughness={0.25} />
        </mesh>
      ))}
    </group>
  );
};

/* ---------- floor ---------- */
const Floor: React.FC = () => {
  const f = useCurrentFrame();
  const grid = ramp(f, 240, 300) * (1 - ramp(f, 470, 540));
  const gridObj = useMemo(() => {
    const g = new THREE.GridHelper(40, 80, "#2F6EA8", "#16324F");
    (g.material as THREE.Material).transparent = true;
    return g;
  }, []);
  (gridObj.material as THREE.Material).opacity = grid;
  return (
    <group>
      <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <circleGeometry args={[30, 64]} />
        <meshStandardMaterial color="#06090F" metalness={0} roughness={0.9} envMapIntensity={0.1} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.005, 0]}>
        <ringGeometry args={[3.05, 3.12, 96]} />
        <meshBasicMaterial color="#C8961E" transparent opacity={0.65 * (1 - grid)} />
      </mesh>
      <primitive object={gridObj} position={[0, 0.01, 0]} visible={grid > 0.01} />
    </group>
  );
};

/* ---------- the whole scene ---------- */
export const Scene3D: React.FC = () => {
  const f = useCurrentFrame();
  const parts = getParts();
  const planes = useMemo(() => ({ solid: new THREE.Plane(new THREE.Vector3(-1, 0, 0), 100), pts: new THREE.Plane(new THREE.Vector3(1, 0, 0), -100) }), []);

  const sweep = ramp(f, SCAN_SWEEP[0], SCAN_SWEEP[1], 0, 1, (t) => t);
  let sx: number;
  if (f < SCAN_SWEEP[0]) sx = 100;
  else if (f <= SCAN_SWEEP[1]) sx = 2.6 - 5.2 * sweep;
  else sx = -100;
  planes.solid.constant = f >= T.cad[0] ? 100 : sx;
  planes.pts.constant = -sx;
  const laserOn = ramp(f, SCAN_SWEEP[0] - 10, SCAN_SWEEP[0]) * (1 - ramp(f, SCAN_SWEEP[1], SCAN_SWEEP[1] + 10));

  // turntable in the hook, spin in the reveal, then drive off
  const rotY = f < T.hook[1] ? THREE.MathUtils.lerp(-0.9, 0, ramp(f, 0, T.hook[1])) : f < T.reveal[0] ? 0 : ramp(f, T.reveal[0], DRIVE[0], 0, Math.PI * 2);
  const drive = ramp(f, DRIVE[0], DRIVE[1], 0, 1, (t) => t * t);
  const carX = drive * 14;
  const spin = -carX / WHEEL_RADIUS;

  const robotIn = ramp(f, WELD[0] - 15, WELD[0]) * (1 - ramp(f, WELD[1], WELD[1] + 12));
  const welding = f >= WELD[0] && f <= WELD[1];
  const key = 1.2 + ramp(f, T.reveal[0], T.reveal[0] + 30, 0, 1.4);

  return (
    <>
      <World />
      <CameraRig />
      <ambientLight intensity={0.25} />
      <directionalLight position={[5, 8, 4]} intensity={key} />
      <directionalLight position={[-6, 3, -5]} intensity={1.4} color="#6FA8FF" />
      <spotLight position={[0, 9, 0]} angle={0.5} penumbra={0.8} intensity={40} distance={20} color="#FFF3DE" />
      <Floor />
      <group position={[carX, 0, 0]} rotation={[0, rotY, 0]}>
        {parts.map((p) => (
          <Part key={p.id} def={p} solidPlane={planes.solid} pointPlane={planes.pts} spin={spin} />
        ))}
      </group>
      <Scanner x={THREE.MathUtils.clamp(sx, -2.6, 2.6)} on={laserOn} />
      <Press />
      {robotIn > 0.01 && (
        <>
          <Robot side={1} scale={robotIn} active={welding} phase={0} />
          <Robot side={-1} scale={robotIn} active={welding} phase={2.2} />
        </>
      )}
      <PaintMist />
    </>
  );
};
