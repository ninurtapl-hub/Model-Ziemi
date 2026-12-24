import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import {
  Compass,
  Disc,
  Layers,
  Orbit,
  Pause,
  Play,
  RotateCcw,
  Scissors,
  SlidersHorizontal,
  Sparkles,
  Target,
  Wind,
  X,
} from 'lucide-react';
import { MobileBottomLeftDock } from '../../komponenty/MobilnyDolnyLewyDok';
import { OBLIQUITY_DEG, OBLIQUITY_RAD, PHI, PHI2 } from '../../narzedzia/slownikModelu';
import { evalRm3Polar } from '../../narzedzia/odwzorowanieTrojdzielneKerra';
import { applyTrilobeCavityDiffeomorphismInPlace } from '../../narzedzia/sledzeniePromieniToroidalnych';
import {
  HOPF_CORE_MAX,
  HOPF_CORE_MIN,
  HOPF_R_FIB,
  SQRT3,
} from '../../narzedzia/geometriaWrzecionaTrojdzielnego';

type ConstructionMode = 'A' | 'B' | 'C';
type CameraPreset = 'full' | 'top' | 'side' | 'core';
type EtaPresetKey = 'octant' | 'reuleaux' | 'vortex';

const DISK_R = 4.25;
const F_POLAR = OBLIQUITY_DEG / 180;
const R_SOUTH_POLAR = DISK_R * (1 - F_POLAR); // 3,6966
const R_EQUATOR = DISK_R * 0.5; // 2,1250
const Z_POLES_PHI = DISK_R * PHI; // 6,8766 (8,50·φ / 2)
const TEAL_R_EQ = DISK_R * PHI2; // 11,1266 (8,50·φ² / 2)
const HOROSCOPE_RIM_R = 12.1125; // 24,225 / 2
const TEAL_RC = (TEAL_R_EQ - DISK_R) / 2; // 3,4383
const TEAL_RTUBE = (TEAL_R_EQ + DISK_R) / 2; // 7,6883
const TEAL_ALPHA_MAX = Math.acos(-TEAL_RC / TEAL_RTUBE);
const GREEN_HORN_R = R_SOUTH_POLAR * 0.5; // 1,8483
const HEART_NODE_Y = -0.795; // Serce Ziemi w skali 4,25
const KAPPA_TANGENCY = HOROSCOPE_RIM_R / TEAL_R_EQ - 1; // ≈ 0,088603 (< 0,125)

const HOPF_DISPLAY_SCALE = 1.65;

const ETA_PRESETS: Record<EtaPresetKey, { label: string; eta: number; sumDeg: number }> = {
  octant: { label: 'Oktant 270° (0,707)', eta: Math.SQRT1_2, sumDeg: 270 },
  reuleaux: { label: 'Reuleaux 360° (1,000)', eta: 1.0, sumDeg: 360 },
  vortex: { label: 'Rdzeń wiru (1,280)', eta: 1.28, sumDeg: 392 },
};

function formatPl(val: number, digits = 2): string {
  if (!Number.isFinite(val)) return '0';
  return val.toFixed(digits).replace('.', ',');
}

function disposeObject3D(root: THREE.Object3D | null): void {
  if (!root) return;
  root.traverse((obj: any) => {
    if (obj.geometry) obj.geometry.dispose();
    if (obj.material) {
      if (Array.isArray(obj.material)) {
        obj.material.forEach((m: THREE.Material) => m.dispose());
      } else {
        obj.material.dispose();
      }
    }
  });
}

function buildStarfield(): THREE.Points {
  const starCount = 460;
  const positions = new Float32Array(starCount * 3);
  let seed = 31337;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
  for (let i = 0; i < starCount; i++) {
    const r = 45 + rand() * 55;
    const th = rand() * Math.PI * 2;
    const ph = Math.acos(2 * rand() - 1);
    positions[i * 3] = r * Math.sin(ph) * Math.cos(th);
    positions[i * 3 + 1] = r * Math.cos(ph);
    positions[i * 3 + 2] = r * Math.sin(ph) * Math.sin(th);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  return new THREE.Points(
    geo,
    new THREE.PointsMaterial({ color: 0xcbd5e1, size: 0.14, transparent: true, opacity: 0.42 })
  );
}

/**
 * Pomocnicze rozwiązanie promienia poziomicy Log-Sum-Exp trzech mimośrodowych wrzecion co 120°:
 * F_β(x, z, y) = (1/β) * ln((1/3) * sum_{k=0..2} exp(β * (|P - C_k| - r_target))) = 0
 */
function solveLseRadiusAtPsi(
  psi: number,
  rTarget: number,
  eEcc: number,
  beta: number,
  rotRad: number,
  searchInnerBranch: boolean
): number {
  const cosP = Math.cos(psi);
  const sinP = Math.sin(psi);
  const cx: number[] = [];
  const cz: number[] = [];
  for (let k = 0; k < 3; k++) {
    const a = rotRad + (k * 2 * Math.PI) / 3;
    cx.push(eEcc * Math.cos(a));
    cz.push(-eEcc * Math.sin(a));
  }

  const evalF = (r: number): number => {
    const px = r * cosP;
    const pz = -r * sinP;
    const d0 = Math.hypot(px - cx[0], pz - cz[0]);
    const d1 = Math.hypot(px - cx[1], pz - cz[1]);
    const d2 = Math.hypot(px - cx[2], pz - cz[2]);
    if (searchInnerBranch) {
      // Część wspólna trzech mimośrodowych wrzecion (max ρ_k <= r_target)
      const v0 = d0 - rTarget;
      const v1 = d1 - rTarget;
      const v2 = d2 - rTarget;
      const m = Math.max(v0, v1, v2);
      const sumExp =
        Math.exp(beta * (v0 - m)) + Math.exp(beta * (v1 - m)) + Math.exp(beta * (v2 - m));
      return m + Math.log(sumExp / 3) / beta;
    } else {
      // Gładka suma zewnętrznych płatów toroidalnych (min ρ_k <= r_outer)
      const v0 = -(d0 - rTarget);
      const v1 = -(d1 - rTarget);
      const v2 = -(d2 - rTarget);
      const m = Math.max(v0, v1, v2);
      const sumExp =
        Math.exp(beta * (v0 - m)) + Math.exp(beta * (v1 - m)) + Math.exp(beta * (v2 - m));
      return -(m + Math.log(sumExp / 3) / beta);
    }
  };

  if (searchInnerBranch && evalF(0) >= 0) return 0;
  let lo = 0;
  let hi = rTarget + eEcc + 0.6;
  for (let iter = 0; iter < 22; iter++) {
    const mid = 0.5 * (lo + hi);
    if (evalF(mid) > 0) {
      hi = mid;
    } else {
      lo = mid;
    }
  }
  return 0.5 * (lo + hi);
}

/**
 * Rzut stereograficzny S³ -> R³ podniesienia Hopfa punktu na S².
 * Zwraca współrzędne Three.js (x = X1, y = X3_pion, z = -X2) wraz z mianownikiem stereograficznym.
 */
function evalHopfFiberPointThree(
  px: number,
  py: number,
  pz: number,
  fiberPhase: number,
  scale: number
): { pos: THREE.Vector3; denom: number } {
  const halfCos = Math.sqrt(Math.max(0, 0.5 * (1 + pz)));
  const halfSin = Math.sqrt(Math.max(0, 0.5 * (1 - pz)));
  const phi = Math.atan2(py, px);
  const x1 = halfCos * Math.cos(fiberPhase + 0.5 * phi);
  const x2 = halfCos * Math.sin(fiberPhase + 0.5 * phi);
  const x3 = halfSin * Math.cos(fiberPhase - 0.5 * phi);
  const x4 = halfSin * Math.sin(fiberPhase - 0.5 * phi);
  const denom = 1 + x4;
  if (Math.abs(denom) < 0.035) {
    return { pos: new THREE.Vector3(NaN, NaN, NaN), denom };
  }
  return {
    pos: new THREE.Vector3((x1 / denom) * scale, (x3 / denom) * scale, -(x2 / denom) * scale),
    denom,
  };
}

export const TrilobeSpindle3DView: React.FC = () => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const cutPlaneRef = useRef(new THREE.Plane(new THREE.Vector3(0, 0, -1), 0));

  const [mode, setMode] = useState<ConstructionMode>('A');
  const [kappa, setKappa] = useState<number>(Number(KAPPA_TANGENCY.toFixed(3))); // 0,089 — styk z Obręczą Horoskopu
  const [helicalTwist, setHelicalTwist] = useState<number>(0.45);
  const [betaLse, setBetaLse] = useState<number>(12.0);
  const [etaPreset, setEtaPreset] = useState<EtaPresetKey>('reuleaux');

  const [showDiskAndHeart, setShowDiskAndHeart] = useState<boolean>(true);
  const [showSatellites, setShowSatellites] = useState<boolean>(true);
  const [showHoroscopeAndRays, setShowHoroscopeAndRays] = useState<boolean>(true);
  const [showFourthCyclide, setShowFourthCyclide] = useState<boolean>(true);

  const [cutaway180, setCutaway180] = useState<boolean>(false);
  const [isPaused, setIsPaused] = useState<boolean>(false);
  const [autoRotateCamera, setAutoRotateCamera] = useState<boolean>(false);
  const [activeCamPreset, setActiveCamPreset] = useState<CameraPreset>('full');
  const [showSettings, setShowSettings] = useState<boolean>(false);

  const isPausedRef = useRef(isPaused);
  isPausedRef.current = isPaused;
  const autoRotateCamRef = useRef(autoRotateCamera);
  autoRotateCamRef.current = autoRotateCamera;
  const rotorAngleRef = useRef<number>(0);

  const sceneApiRef = useRef<{
    setPreset: (preset: CameraPreset, currentMode: ConstructionMode) => void;
    syncClipping: (cut: boolean) => void;
  } | null>(null);

  const sceneRigRef = useRef<{
    scene: THREE.Scene;
    camera: THREE.PerspectiveCamera;
    renderer: THREE.WebGLRenderer;
    controls: OrbitControls;
    staticGroup: THREE.Group;
    rotorGroup: THREE.Group;
  } | null>(null);

  // Obliczone na żywo niezmienniki wybranej bryły do panelu metryk
  const liveMetrics = useMemo(() => {
    const modMax = evalRm3Polar(0, kappa, 0);
    const modMin = evalRm3Polar(Math.PI, kappa, 0);
    const outerPeakR = TEAL_R_EQ * modMax;
    const innerCornerR = DISK_R * modMax;
    const innerFlatR = DISK_R * modMin;
    const constantWidth = innerCornerR + innerFlatR;
    return {
      outerPeakR,
      innerCornerR,
      innerFlatR,
      constantWidth,
      horoscopeGap: Math.abs(HOROSCOPE_RIM_R - outerPeakR),
    };
  }, [kappa]);

  // Inicjalizacja płótna WebGL i OrbitControls
  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x030508);

    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || window.innerHeight;

    const camera = new THREE.PerspectiveCamera(42, width / height, 0.1, 320);
    camera.position.set(0, 10.5, 29.5);

    const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    renderer.setSize(width, height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.localClippingEnabled = true;
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.06;
    controls.minDistance = 2.5;
    controls.maxDistance = 75;
    controls.target.set(0, 0, 0);
    controls.update();

    scene.add(new THREE.AmbientLight(0xffffff, 0.65));
    const starfield = buildStarfield();
    scene.add(starfield);

    const staticGroup = new THREE.Group();
    const rotorGroup = new THREE.Group();
    scene.add(staticGroup);
    scene.add(rotorGroup);

    sceneRigRef.current = { scene, camera, renderer, controls, staticGroup, rotorGroup };

    const applyCam = (preset: CameraPreset, currentMode: ConstructionMode) => {
      const distScale = currentMode === 'C' ? 0.72 : 1.0;
      if (preset === 'top') {
        camera.position.set(0, 31 * distScale, 0.02);
        controls.target.set(0, 0, 0);
      } else if (preset === 'side') {
        camera.position.set(0, 0.4, 29 * distScale);
        controls.target.set(0, 0, 0);
      } else if (preset === 'core') {
        camera.position.set(0, 3.2 * distScale, 12.2 * distScale);
        controls.target.set(0, -0.3, 0);
      } else {
        camera.position.set(0, 10.5 * distScale, 29.5 * distScale);
        controls.target.set(0, 0, 0);
      }
      controls.update();
    };

    const syncClip = (cut: boolean) => {
      const planes = cut ? [cutPlaneRef.current] : null;
      [staticGroup, rotorGroup].forEach((grp) => {
        grp.traverse((obj: any) => {
          if (!obj?.material) return;
          const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
          mats.forEach((m: THREE.Material) => {
            m.clippingPlanes = planes;
            m.needsUpdate = true;
          });
        });
      });
    };

    sceneApiRef.current = { setPreset: applyCam, syncClipping: syncClip };

    const ro = new ResizeObserver(() => {
      const w = container.clientWidth || window.innerWidth;
      const h = container.clientHeight || window.innerHeight;
      if (w <= 0 || h <= 0) return;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    });
    ro.observe(container);

    let rafId = 0;
    let lastTs = performance.now();
    const animate = (now: number) => {
      rafId = requestAnimationFrame(animate);
      const dt = Math.min(0.05, (now - lastTs) / 1000);
      lastTs = now;

      if (!isPausedRef.current) {
        rotorAngleRef.current = (rotorAngleRef.current + dt * 0.34) % (Math.PI * 2);
        rotorGroup.rotation.y = rotorAngleRef.current;
      }

      controls.autoRotate = autoRotateCamRef.current && !isPausedRef.current;
      controls.autoRotateSpeed = 0.9;
      controls.update();
      renderer.render(scene, camera);
    };
    rafId = requestAnimationFrame(animate);

    return () => {
      cancelAnimationFrame(rafId);
      ro.disconnect();
      controls.dispose();
      disposeObject3D(staticGroup);
      disposeObject3D(rotorGroup);
      disposeObject3D(starfield);
      renderer.dispose();
      sceneApiRef.current = null;
      sceneRigRef.current = null;
    };
  }, []);

  // Odbudowa geometrii 3D przy zmianie trybu (A / B / C) lub suwaków
  useEffect(() => {
    const rig = sceneRigRef.current;
    if (!rig) return;
    const { staticGroup, rotorGroup } = rig;

    disposeObject3D(staticGroup);
    disposeObject3D(rotorGroup);
    staticGroup.clear();
    rotorGroup.clear();
    rotorGroup.rotation.y = rotorAngleRef.current;

    const addLineSegments = (
      target: THREE.Group,
      coords: number[],
      color: number,
      opacity: number
    ) => {
      if (coords.length < 6) return;
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(coords, 3));
      target.add(
        new THREE.LineSegments(
          geo,
          new THREE.LineBasicMaterial({
            color,
            transparent: true,
            opacity,
            depthWrite: false,
          })
        )
      );
    };

    const addLoopPts = (
      target: THREE.Group,
      pts: THREE.Vector3[],
      color: number,
      opacity: number
    ) => {
      if (pts.length < 3) return;
      target.add(
        new THREE.LineLoop(
          new THREE.BufferGeometry().setFromPoints(pts),
          new THREE.LineBasicMaterial({
            color,
            transparent: true,
            opacity,
            depthWrite: false,
          })
        )
      );
    };

    // Oś główna (Biegun Północny -> Południowy)
    addLineSegments(staticGroup, [0, -10.2, 0, 0, 10.2, 0], 0x64748b, 0.55);

    // Wspólny dysk Ziemi (4,25), centralny zielony torus rogowy i węzeł Serca Ziemi
    if (showDiskAndHeart && mode !== 'C') {
      const diskPts: THREE.Vector3[] = [];
      const eqPts: THREE.Vector3[] = [];
      for (let i = 0; i < 96; i++) {
        const a = (i / 96) * Math.PI * 2;
        diskPts.push(new THREE.Vector3(DISK_R * Math.cos(a), 0, -DISK_R * Math.sin(a)));
        eqPts.push(new THREE.Vector3(R_EQUATOR * Math.cos(a), 0, -R_EQUATOR * Math.sin(a)));
      }
      addLoopPts(rotorGroup, diskPts, 0xf59e0b, 0.72);
      addLoopPts(rotorGroup, eqPts, 0xfde047, 0.28);

      // Centralny zielony torus rogowy (0 <-> 66,56° Pd.)
      const hornCoords: number[] = [];
      const meridians = 16;
      const vSteps = 32;
      for (let m = 0; m < meridians; m++) {
        const psi = (m / meridians) * Math.PI * 2;
        const cP = Math.cos(psi);
        const sP = Math.sin(psi);
        let prev: THREE.Vector3 | null = null;
        for (let s = 0; s <= vSteps; s++) {
          const v = (s / vSteps) * Math.PI * 2;
          const rho = GREEN_HORN_R * (1 + Math.cos(v));
          const y = GREEN_HORN_R * Math.sin(v);
          const p = new THREE.Vector3(rho * cP, y, -rho * sP);
          if (prev) hornCoords.push(prev.x, prev.y, prev.z, p.x, p.y, p.z);
          prev = p;
        }
      }
      addLineSegments(rotorGroup, hornCoords, 0x10b981, 0.22);

      // Węzeł Serca Ziemi (-0,795)
      const heartRing: THREE.Vector3[] = [];
      for (let i = 0; i < 48; i++) {
        const a = (i / 48) * Math.PI * 2;
        heartRing.push(new THREE.Vector3(0.18 * Math.cos(a), HEART_NODE_Y, -0.18 * Math.sin(a)));
      }
      addLoopPts(rotorGroup, heartRing, 0xfb7185, 0.92);
    }

    // =========================================================================
    // TRYB A: KONSTRUKCJA A — Gładki Rotor Reuleaux C∞ (φ²) + Helisa S + 3 Satelity
    // =========================================================================
    if (mode === 'A') {
      const innerCoords: number[] = [];
      const outerCoords: number[] = [];
      const spineCoords: number[] = [];

      const meridians = 24;
      const uSegs = 40;
      const innerPhaseOffset = Math.PI / 3; // 3 spłaszczone boki patrzą na 3 zewnętrzne płaty co 120°

      for (let m = 0; m < meridians; m++) {
        const psi = (m / meridians) * Math.PI * 2;
        let prevIn: THREE.Vector3 | null = null;
        for (let s = 0; s <= uSegs; s++) {
          const u = -1 + (2 * s) / uSegs;
          const y = Z_POLES_PHI * u;
          const baseRho = Math.max(0, Math.sqrt(Math.max(0, TEAL_RTUBE * TEAL_RTUBE - y * y)) - TEAL_RC);
          const rho = baseRho * evalRm3Polar(psi, kappa, innerPhaseOffset + helicalTwist * u);
          const p = new THREE.Vector3(rho * Math.cos(psi), y, -rho * Math.sin(psi));
          if (prevIn) innerCoords.push(prevIn.x, prevIn.y, prevIn.z, p.x, p.y, p.z);
          prevIn = p;
        }

        let prevOut: THREE.Vector3 | null = null;
        for (let s = 0; s <= uSegs; s++) {
          const alpha = -TEAL_ALPHA_MAX + (2 * TEAL_ALPHA_MAX * s) / uSegs;
          const y = TEAL_RTUBE * Math.sin(alpha);
          const uNorm = y / Z_POLES_PHI;
          const baseRho = TEAL_RC + TEAL_RTUBE * Math.cos(alpha);
          const rho = baseRho * evalRm3Polar(psi, kappa, helicalTwist * uNorm);
          const p = new THREE.Vector3(rho * Math.cos(psi), y, -rho * Math.sin(psi));
          if (prevOut) outerCoords.push(prevOut.x, prevOut.y, prevOut.z, p.x, p.y, p.z);
          prevOut = p;
        }
      }

      // Poziome przekroje stałej szerokości C∞
      const parallelUs = [-0.75, -0.5, -0.25, 0, 0.25, 0.5, 0.75];
      const psiSteps = 108;
      for (const u of parallelUs) {
        const y = Z_POLES_PHI * u;
        const baseRho = Math.max(0, Math.sqrt(Math.max(0, TEAL_RTUBE * TEAL_RTUBE - y * y)) - TEAL_RC);
        let prev: THREE.Vector3 | null = null;
        for (let s = 0; s <= psiSteps; s++) {
          const psi = (s / psiSteps) * Math.PI * 2;
          const rho = baseRho * evalRm3Polar(psi, kappa, innerPhaseOffset + helicalTwist * u);
          const p = new THREE.Vector3(rho * Math.cos(psi), y, -rho * Math.sin(psi));
          if (prev) innerCoords.push(prev.x, prev.y, prev.z, p.x, p.y, p.z);
          prev = p;
        }
      }

      const outerAlphas = [-1.45, -0.9, -0.45, 0, 0.45, 0.9, 1.45];
      for (const alpha of outerAlphas) {
        const y = TEAL_RTUBE * Math.sin(alpha);
        const uNorm = y / Z_POLES_PHI;
        const baseRho = TEAL_RC + TEAL_RTUBE * Math.cos(alpha);
        let prev: THREE.Vector3 | null = null;
        for (let s = 0; s <= psiSteps; s++) {
          const psi = (s / psiSteps) * Math.PI * 2;
          const rho = baseRho * evalRm3Polar(psi, kappa, helicalTwist * uNorm);
          const p = new THREE.Vector3(rho * Math.cos(psi), y, -rho * Math.sin(psi));
          if (prev) outerCoords.push(prev.x, prev.y, prev.z, p.x, p.y, p.z);
          prev = p;
        }
      }

      addLineSegments(rotorGroup, innerCoords, 0x38bdf8, 0.52);
      addLineSegments(rotorGroup, outerCoords, 0x818cf8, 0.28);

      // Oś S-kształtna (chiralne łamanie symetrii góra–dół przy skręcie τ != 0)
      let prevSpine: THREE.Vector3 | null = null;
      for (let s = 0; s <= uSegs; s++) {
        const u = -1 + (2 * s) / uSegs;
        const y = Z_POLES_PHI * u;
        const baseRho = Math.max(0, Math.sqrt(Math.max(0, TEAL_RTUBE * TEAL_RTUBE - y * y)) - TEAL_RC);
        const phase = innerPhaseOffset + helicalTwist * u;
        const xOff =
          0.5 *
          baseRho *
          (evalRm3Polar(0, kappa, phase) - evalRm3Polar(Math.PI, kappa, phase));
        const p = new THREE.Vector3(xOff, y, 0);
        if (prevSpine) spineCoords.push(prevSpine.x, prevSpine.y, prevSpine.z, p.x, p.y, p.z);
        prevSpine = p;
      }
      addLineSegments(rotorGroup, spineCoords, 0xf43f5e, 0.95);

      // 3 Półksiężycowate Wiry Satelitarne co 120° (Crowdy / Carnevale–Kloosterziel)
      if (showSatellites) {
        const rFlat = DISK_R * (1 - kappa);
        const rLobe = HOROSCOPE_RIM_R;
        const satMidR = rFlat + (rLobe - rFlat) * 0.43;
        const satHalfSpanR = (rLobe - rFlat) * 0.36;
        const satCoords: number[] = [];

        for (let k = 0; k < 3; k++) {
          const psiCenter = (k * 2 * Math.PI) / 3;
          for (let ringIdx = 0; ringIdx < 3; ringIdx++) {
            const sc = 0.45 + ringIdx * 0.26;
            const segs = 36;
            let prevEq: THREE.Vector3 | null = null;
            let prevMer: THREE.Vector3 | null = null;
            for (let s = 0; s <= segs; s++) {
              const th = (s / segs) * Math.PI * 2;
              const cTh = Math.cos(th);
              const sTh = Math.sin(th);

              const rhoEq = satMidR + satHalfSpanR * sc * (cTh - 0.22 * sTh * sTh);
              const psiEq = psiCenter + 0.44 * sc * sTh;
              const pEq = new THREE.Vector3(
                rhoEq * Math.cos(psiEq),
                0.14 * Math.sin(2 * th) * sc,
                -rhoEq * Math.sin(psiEq)
              );
              if (prevEq) satCoords.push(prevEq.x, prevEq.y, prevEq.z, pEq.x, pEq.y, pEq.z);
              prevEq = pEq;

              const rhoMer = satMidR + satHalfSpanR * sc * 0.88 * cTh;
              const yMer = 2.0 * sc * sTh;
              const psiMer = psiCenter + 0.14 * sc * sTh + helicalTwist * (yMer / Z_POLES_PHI);
              const pMer = new THREE.Vector3(rhoMer * Math.cos(psiMer), yMer, -rhoMer * Math.sin(psiMer));
              if (prevMer) satCoords.push(prevMer.x, prevMer.y, prevMer.z, pMer.x, pMer.y, pMer.z);
              prevMer = pMer;
            }
          }
        }
        addLineSegments(rotorGroup, satCoords, 0xf59e0b, 0.56);
      }

      // Obręcz Horoskopu (23,44°) i geodezyjne promienie optyki transformacyjnej wewnątrz wnęki
      if (showHoroscopeAndRays) {
        const tiltHor = new THREE.Quaternion().setFromAxisAngle(
          new THREE.Vector3(1, 0, 0),
          OBLIQUITY_RAD
        );
        const rimPts: THREE.Vector3[] = [];
        for (let i = 0; i < 128; i++) {
          const a = (i / 128) * Math.PI * 2;
          rimPts.push(
            new THREE.Vector3(HOROSCOPE_RIM_R * Math.cos(a), 0, -HOROSCOPE_RIM_R * Math.sin(a)).applyQuaternion(
              tiltHor
            )
          );
        }
        addLoopPts(staticGroup, rimPts, 0xfbbf24, 0.9);

        // Obserwator poza środkiem tarczy (np. Warszawa 52,23° Pn. w skali 4,25) + 6 promieni optyki transformacyjnej
        const obsR = DISK_R * ((90 - 52.23) / 180);
        const obsPt = new THREE.Vector3(obsR * 0.36, 0.02, obsR * 0.93);
        const pinDot = new THREE.Mesh(
          new THREE.SphereGeometry(0.11, 14, 14),
          new THREE.MeshBasicMaterial({ color: 0xf43f5e })
        );
        pinDot.position.copy(obsPt);
        staticGroup.add(pinDot);

        const rayCoords: number[] = [];
        for (let rIdx = 0; rIdx < 6; rIdx++) {
          const lam = (rIdx / 6) * Math.PI * 2;
          const rimPt = new THREE.Vector3(
            HOROSCOPE_RIM_R * Math.cos(lam),
            0,
            -HOROSCOPE_RIM_R * Math.sin(lam)
          ).applyQuaternion(tiltHor);
          // Faza źródła nad wrzecionem i łuk optyki transformacyjnej do obserwatora
          const midArch = obsPt
            .clone()
            .lerp(rimPt, 0.45)
            .add(new THREE.Vector3(0, 3.2, 0));
          const curve = new THREE.QuadraticBezierCurve3(rimPt, midArch, obsPt);
          const pts = applyTrilobeCavityDiffeomorphismInPlace(
            curve.getPoints(36),
            rotorAngleRef.current,
            kappa,
            helicalTwist,
            { x: 0, y: 0, z: 0 },
            Z_POLES_PHI,
            9.0
          );
          for (let i = 0; i < pts.length - 1; i++) {
            rayCoords.push(
              pts[i].x,
              pts[i].y,
              pts[i].z,
              pts[i + 1].x,
              pts[i + 1].y,
              pts[i + 1].z
            );
          }
        }
        addLineSegments(staticGroup, rayCoords, 0xfde047, 0.55);
      }
    }

    // =========================================================================
    // TRYB B: KONSTRUKCJA B — Gładkie Scalenie Log-Sum-Exp 3 Wrzecion co 120°
    // =========================================================================
    if (mode === 'B') {
      const { eta } = ETA_PRESETS[etaPreset];
      const rSpCenter = 2.4;
      const rTubeB = 5.4;
      const dSep = rTubeB - rSpCenter; // 3,00
      const eEcc = (dSep / SQRT3) * (eta >= 1.0 ? 0.95 : 1.0);
      const zPoleB = Math.sqrt(
        Math.max(0.5, rTubeB * rTubeB - (rSpCenter + eEcc) * (rSpCenter + eEcc))
      );

      // 3 mimośrodowe okręgi referencyjne co 120° z rodziny η = R_c / d
      const refCircleR = eta * dSep;
      const refColors = [0x38bdf8, 0xf43f5e, 0xf59e0b];
      for (let k = 0; k < 3; k++) {
        const ang = (k * 2 * Math.PI) / 3;
        const cxk = eEcc * Math.cos(ang);
        const czk = -eEcc * Math.sin(ang);
        const pts: THREE.Vector3[] = [];
        for (let i = 0; i < 64; i++) {
          const th = (i / 64) * Math.PI * 2;
          pts.push(new THREE.Vector3(cxk + refCircleR * Math.cos(th), 0.02, czk - refCircleR * Math.sin(th)));
        }
        addLoopPts(rotorGroup, pts, refColors[k], 0.72);
      }

      // 3D poziomica Log-Sum-Exp wewnętrznej wnęki i zewnętrznej obwiedni 3 torusów
      const innerGridCoords: number[] = [];
      const outerGridCoords: number[] = [];
      const yRings = 13;
      const psiSegs = 60;
      const prevInnerRing: THREE.Vector3[] = [];
      const prevOuterRing: THREE.Vector3[] = [];

      for (let iy = 0; iy < yRings; iy++) {
        const u = -1 + (2 * iy) / (yRings - 1);
        const yIn = zPoleB * u * 0.96;
        const rInnerTarget = Math.max(0.05, Math.sqrt(Math.max(0, rTubeB * rTubeB - yIn * yIn)) - rSpCenter);

        const alphaOut = -1.15 + (2.3 * iy) / (yRings - 1);
        const yOut = rTubeB * Math.sin(alphaOut);
        const rOuterTarget = rSpCenter + rTubeB * Math.cos(alphaOut);

        const twistShift = helicalTwist * u * 0.55;
        const currInnerRing: THREE.Vector3[] = [];
        const currOuterRing: THREE.Vector3[] = [];

        for (let ip = 0; ip < psiSegs; ip++) {
          const psi = (ip / psiSegs) * Math.PI * 2;
          const rhoIn = solveLseRadiusAtPsi(psi, rInnerTarget, eEcc, betaLse, twistShift, true);
          const rhoOut = solveLseRadiusAtPsi(psi, rOuterTarget, eEcc, betaLse, twistShift, false);
          currInnerRing.push(new THREE.Vector3(rhoIn * Math.cos(psi), yIn, -rhoIn * Math.sin(psi)));
          currOuterRing.push(new THREE.Vector3(rhoOut * Math.cos(psi), yOut, -rhoOut * Math.sin(psi)));
        }

        for (let ip = 0; ip < psiSegs; ip++) {
          const nextIdx = (ip + 1) % psiSegs;
          // Poziome pierścienie
          innerGridCoords.push(
            currInnerRing[ip].x,
            currInnerRing[ip].y,
            currInnerRing[ip].z,
            currInnerRing[nextIdx].x,
            currInnerRing[nextIdx].y,
            currInnerRing[nextIdx].z
          );
          if (iy % 2 === 0) {
            outerGridCoords.push(
              currOuterRing[ip].x,
              currOuterRing[ip].y,
              currOuterRing[ip].z,
              currOuterRing[nextIdx].x,
              currOuterRing[nextIdx].y,
              currOuterRing[nextIdx].z
            );
          }
          // Południkowe żebra
          if (iy > 0 && ip % 3 === 0) {
            innerGridCoords.push(
              prevInnerRing[ip].x,
              prevInnerRing[ip].y,
              prevInnerRing[ip].z,
              currInnerRing[ip].x,
              currInnerRing[ip].y,
              currInnerRing[ip].z
            );
            outerGridCoords.push(
              prevOuterRing[ip].x,
              prevOuterRing[ip].y,
              prevOuterRing[ip].z,
              currOuterRing[ip].x,
              currOuterRing[ip].y,
              currOuterRing[ip].z
            );
          }
        }
        prevInnerRing.splice(0, prevInnerRing.length, ...currInnerRing);
        prevOuterRing.splice(0, prevOuterRing.length, ...currOuterRing);
      }

      addLineSegments(rotorGroup, innerGridCoords, 0x34d399, 0.72);
      addLineSegments(rotorGroup, outerGridCoords, 0x818cf8, 0.28);
    }

    // =========================================================================
    // TRYB C: KONSTRUKCJA C — 3 Cyklidy Dupina (S³ -> R³) + Koła Hopfa–Villarceau
    // =========================================================================
    if (mode === 'C') {
      const cyclidColors = [0x38bdf8, 0xf43f5e, 0xf59e0b];
      const uRings = 16;
      const vSteps = 44;
      const maxClampR = 13.5;

      // 3 ortogonalne wielkie koła obserwatora podniesione przez rozwłóknienie Hopfa S³ -> R³ (co 120° wokół osi Z_oktantu)
      for (let k = 0; k < 3; k++) {
        const rotY = (k * 2 * Math.PI) / 3;
        const cycCoords: number[] = [];

        const evalC0Point = (u: number, v: number): THREE.Vector3 | null => {
          const px = Math.cos(u);
          const py = Math.sin(u) / SQRT3;
          const pz = Math.sqrt(2 / 3) * Math.sin(u);
          const { pos } = evalHopfFiberPointThree(px, py, pz, v, HOPF_DISPLAY_SCALE);
          if (!Number.isFinite(pos.x) || pos.length() > maxClampR) return null;
          const cR = Math.cos(rotY);
          const sR = Math.sin(rotY);
          return new THREE.Vector3(pos.x * cR + pos.z * sR, pos.y, -pos.x * sR + pos.z * cR);
        };

        // Włókna Villarceau (stałe u, zmienne v w [0, 2π)) — pokazujemy, że S³->R³ niesie czyste okręgi Villarceau
        for (let iu = 0; iu < uRings; iu++) {
          const u = (iu / uRings) * Math.PI * 2;
          let prev: THREE.Vector3 | null = null;
          for (let iv = 0; iv <= vSteps; iv++) {
            const v = (iv / vSteps) * Math.PI * 2;
            const pt = evalC0Point(u, v);
            if (pt && prev && prev.distanceTo(pt) < 4.5) {
              cycCoords.push(prev.x, prev.y, prev.z, pt.x, pt.y, pt.z);
            }
            prev = pt;
          }
        }
        // Sploty poziome na wybranych fazach włókna v
        const fiberLevels = [0, Math.PI * 0.5, Math.PI, Math.PI * 1.5];
        for (const vFix of fiberLevels) {
          let prev: THREE.Vector3 | null = null;
          for (let iu = 0; iu <= 48; iu++) {
            const u = (iu / 48) * Math.PI * 2;
            const pt = evalC0Point(u, vFix);
            if (pt && prev && prev.distanceTo(pt) < 4.5) {
              cycCoords.push(prev.x, prev.y, prev.z, pt.x, pt.y, pt.z);
            }
            prev = pt;
          }
        }
        addLineSegments(rotorGroup, cycCoords, cyclidColors[k], 0.34);

        // Podświetlone czyste okręgi Hopfa–Villarceau (stałe u na S², pełny obieg fazy włókna v ∈ [0, 2π]):
        // u ≈ 3,8648 rad daje p_z ≈ -0,5403 -> dokładny promień jednostkowy R_fib ≈ 2,1753 (cały okrąg wewnątrz maxClampR),
        // a u = π/2 daje wewnętrzny okrąg gardzielowy R_fib = 3 - √6 ≈ 0,5505.
        const highlightedFiberUs = [3.8648, Math.PI * 0.5];
        const fibCoords: number[] = [];
        for (const uCircle of highlightedFiberUs) {
          let prevF: THREE.Vector3 | null = null;
          for (let s = 0; s <= 72; s++) {
            const v = (s / 72) * Math.PI * 2;
            const pt = evalC0Point(uCircle, v);
            if (pt && prevF && prevF.distanceTo(pt) < 4.5) {
              fibCoords.push(prevF.x, prevF.y, prevF.z, pt.x, pt.y, pt.z);
            }
            prevF = pt;
          }
        }
        addLineSegments(rotorGroup, fibCoords, 0xc084fc, 0.92);
      }

      // Trójdzielny chiralny kanał centralny w przekroju równikowym y = 0 (R ∈ [0,1551 ; 0,2435] w skali Hopfa)
      const corePts: THREE.Vector3[] = [];
      for (let i = 0; i < 120; i++) {
        const ang = (i / 120) * Math.PI * 2;
        const r =
          (0.5 * (HOPF_CORE_MIN + HOPF_CORE_MAX) +
            0.5 * (HOPF_CORE_MAX - HOPF_CORE_MIN) * Math.cos(3 * ang)) *
          HOPF_DISPLAY_SCALE;
        corePts.push(new THREE.Vector3(r * Math.cos(ang), 0, -r * Math.sin(ang)));
      }
      addLoopPts(rotorGroup, corePts, 0xf8fafc, 0.95);

      // Opcjonalna czwarta cyklida nachylona o 23,44° (koło ekliptyki / Zodiaku na S²)
      if (showFourthCyclide) {
        const c4Coords: number[] = [];
        const cE = Math.cos(OBLIQUITY_RAD);
        const sE = Math.sin(OBLIQUITY_RAD);
        for (let iu = 0; iu < 14; iu++) {
          const u = (iu / 14) * Math.PI * 2;
          let prev4: THREE.Vector3 | null = null;
          for (let iv = 0; iv <= 48; iv++) {
            const v = (iv / 48) * Math.PI * 2;
            const px = Math.cos(u);
            const py = Math.sin(u) * cE;
            const pz = Math.sin(u) * sE;
            const { pos } = evalHopfFiberPointThree(px, py, pz, v, HOPF_DISPLAY_SCALE);
            if (Number.isFinite(pos.x) && pos.length() <= maxClampR) {
              if (prev4 && prev4.distanceTo(pos) < 3.5) {
                c4Coords.push(prev4.x, prev4.y, prev4.z, pos.x, pos.y, pos.z);
              }
              prev4 = pos;
            } else {
              prev4 = null;
            }
          }
        }
        addLineSegments(rotorGroup, c4Coords, 0xfde047, 0.36);
      }
    }

    sceneApiRef.current?.syncClipping(cutaway180);
  }, [
    mode,
    kappa,
    helicalTwist,
    betaLse,
    etaPreset,
    showDiskAndHeart,
    showSatellites,
    showHoroscopeAndRays,
    showFourthCyclide,
    cutaway180,
  ]);

  useEffect(() => {
    sceneApiRef.current?.syncClipping(cutaway180);
  }, [cutaway180]);

  const applyPreset = (preset: CameraPreset) => {
    setActiveCamPreset(preset);
    sceneApiRef.current?.setPreset(preset, mode);
  };

  useEffect(() => {
    sceneApiRef.current?.setPreset(activeCamPreset, mode);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode]);

  return (
    <div
      data-testid="trilobe-spindle-3d-view"
      className="flex-1 relative min-h-0 overflow-hidden bg-[#030508] select-none"
    >
      {/* Pełnoekranowe płótno WebGL 3D */}
      <div
        ref={mountRef}
        data-testid="trilobe-spindle-3d-canvas"
        className="w-full h-full touch-none cursor-grab active:cursor-grabbing"
      />

      {/* Górny pasek wyboru trzech konstrukcji z raportów, kamery oraz Przekrój 180° */}
      <div className="absolute top-2 left-2 z-20 flex flex-wrap items-center gap-1.5 max-w-[calc(100%-3.5rem)] pointer-events-auto">
        <div className="flex items-center gap-0.5 bg-slate-950/90 border border-slate-800 p-0.5 rounded-xl shadow-xl">
          {(
            [
              { id: 'A', label: 'A: Rotor Reuleaux + Satelity' },
              { id: 'B', label: 'B: Scalenie 3 Wrzecion 120°' },
              { id: 'C', label: 'C: Cyklidy Dupina + Hopfa' },
            ] as Array<{ id: ConstructionMode; label: string }>
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              data-testid={`trilobe3d-mode-${item.id}`}
              onClick={() => setMode(item.id)}
              className={`h-6 px-2.5 rounded-lg text-[10.5px] font-bold transition-colors cursor-pointer whitespace-nowrap ${
                mode === item.id
                  ? 'bg-purple-500/25 text-purple-200 border border-purple-400/80'
                  : 'text-slate-400 hover:text-white border border-transparent'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-0.5 bg-slate-950/90 border border-slate-800 p-0.5 rounded-xl shadow-xl">
          {(
            [
              { id: 'full', label: 'Całość' },
              { id: 'top', label: 'Z góry' },
              { id: 'side', label: 'Z boku' },
              { id: 'core', label: 'Rdzeń' },
            ] as Array<{ id: CameraPreset; label: string }>
          ).map((p) => (
            <button
              key={p.id}
              type="button"
              data-testid={`trilobe3d-cam-${p.id}`}
              onClick={() => applyPreset(p.id)}
              className={`h-6 px-2 rounded-lg text-[10.5px] font-bold transition-colors cursor-pointer ${
                activeCamPreset === p.id
                  ? 'bg-sky-500/25 text-sky-200 border border-sky-400/80'
                  : 'text-slate-400 hover:text-white border border-transparent'
              }`}
            >
              {p.label}
            </button>
          ))}
        </div>

        <button
          type="button"
          data-testid="trilobe3d-cutaway"
          onClick={() => setCutaway180((v) => !v)}
          className={`h-7 px-2.5 rounded-xl text-[10.5px] font-bold border flex items-center gap-1.5 transition-colors cursor-pointer shadow-xl ${
            cutaway180
              ? 'bg-rose-500/25 border-rose-400/80 text-rose-200'
              : 'bg-slate-950/90 border-slate-800 text-slate-300 hover:text-white hover:border-slate-600'
          }`}
        >
          <Scissors className="w-3.5 h-3.5 shrink-0" />
          <span>Przekrój 180°</span>
        </button>
      </div>

      {/* Dolny pasek odczytu na żywo w języku polskim */}
      <div className="absolute bottom-2 left-1/2 -translate-x-1/2 z-20 hidden sm:flex items-center gap-2.5 px-3 py-1.5 rounded-xl bg-slate-950/88 border border-slate-800 text-[10.5px] text-slate-300 shadow-xl backdrop-blur-md whitespace-nowrap">
        {mode === 'A' && (
          <>
            <span className="font-bold text-purple-200 flex items-center gap-1.5">
              <Sparkles className="w-3 h-3 text-purple-300" />
              Stała szerokość: {formatPl(liveMetrics.constantWidth, 2)} jedn.
            </span>
            <span className="text-slate-700">|</span>
            <span>
              Naroże / Bok wrzeciona:{' '}
              <strong className="text-sky-200">
                {formatPl(liveMetrics.innerCornerR, 2)} / {formatPl(liveMetrics.innerFlatR, 2)}
              </strong>
            </span>
            <span className="text-slate-700">|</span>
            <span>
              Szczyt bańki φ²:{' '}
              <strong className="text-amber-200">
                {formatPl(liveMetrics.outerPeakR, 2)} (Horoskop {formatPl(HOROSCOPE_RIM_R, 2)})
              </strong>
            </span>
          </>
        )}
        {mode === 'B' && (
          <>
            <span className="font-bold text-emerald-200">
              Scalenie 3 Wrzecion co 120° ({ETA_PRESETS[etaPreset].label})
            </span>
            <span className="text-slate-700">|</span>
            <span>
              Gładkość krawędzi β: <strong className="text-sky-200">{formatPl(betaLse, 0)}</strong>
            </span>
          </>
        )}
        {mode === 'C' && (
          <>
            <span className="font-bold text-purple-200">
              Splot 3 Cyklid Dupina (S³ → R³)
            </span>
            <span className="text-slate-700">|</span>
            <span>
              Rdzeń trójdzielny:{' '}
              <strong className="text-sky-200">
                {formatPl(HOPF_CORE_MIN, 3)} – {formatPl(HOPF_CORE_MAX, 3)}
              </strong>
            </span>
            <span className="text-slate-700">|</span>
            <span>
              Koła Hopfa–Villarceau: <strong className="text-purple-200">{formatPl(HOPF_R_FIB, 3)}</strong>
            </span>
          </>
        )}
      </div>

      {/* Prawy pasek sterowania (na telefonie wysuwany z dołu po lewej) */}
      <MobileBottomLeftDock
        desktopContainerClassName="absolute right-2.5 top-1/2 -translate-y-1/2 z-20 max-h-[calc(100%-0.75rem)] overflow-y-auto no-scrollbar"
        panelClassName="flex flex-col items-center gap-1 bg-slate-950/90 border border-slate-800/80 p-1 rounded-xl shadow-2xl backdrop-blur-md"
        triggerTestId="trilobe3d-mobile-menu-trigger"
        mobilePanelTestId="trilobe3d-mobile-bottom-left-menu"
        ariaLabel="Sterowanie Wrzeciona 3D (m=3)"
      >
        <button
          type="button"
          onClick={() => setShowDiskAndHeart((v) => !v)}
          title="Pokaż / ukryj Dysk Ziemi (4,25), centralny torus rogowy i Serce Ziemi"
          className={`w-7 h-7 rounded-lg flex items-center justify-center border cursor-pointer ${
            showDiskAndHeart
              ? 'bg-amber-500/25 border-amber-400/80 text-amber-200'
              : 'bg-slate-900/85 border-slate-800 text-slate-400 hover:text-white'
          }`}
        >
          <Disc className="w-3.5 h-3.5" />
        </button>
        {mode === 'A' && (
          <>
            <button
              type="button"
              onClick={() => setShowSatellites((v) => !v)}
              title="3 Półksiężycowate Wiry Satelitarne co 120° wokół płaskich boków rdzenia"
              className={`w-7 h-7 rounded-lg flex items-center justify-center border cursor-pointer ${
                showSatellites
                  ? 'bg-amber-500/25 border-amber-400/80 text-amber-200'
                  : 'bg-slate-900/85 border-slate-800 text-slate-400 hover:text-white'
              }`}
            >
              <Wind className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setShowHoroscopeAndRays((v) => !v)}
              title="Obręcz Horoskopu (23,44°) i promienie optyki transformacyjnej wnęki"
              className={`w-7 h-7 rounded-lg flex items-center justify-center border cursor-pointer ${
                showHoroscopeAndRays
                  ? 'bg-sky-500/25 border-sky-400/80 text-sky-200'
                  : 'bg-slate-900/85 border-slate-800 text-slate-400 hover:text-white'
              }`}
            >
              <Compass className="w-3.5 h-3.5" />
            </button>
          </>
        )}
        {mode === 'C' && (
          <button
            type="button"
            onClick={() => setShowFourthCyclide((v) => !v)}
            title="Pokaż 4. cyklidę nachyloną o 23,44°"
            className={`w-7 h-7 rounded-lg flex items-center justify-center border cursor-pointer ${
              showFourthCyclide
                ? 'bg-amber-500/25 border-amber-400/80 text-amber-200'
                : 'bg-slate-900/85 border-slate-800 text-slate-400 hover:text-white'
            }`}
          >
            <Orbit className="w-3.5 h-3.5" />
          </button>
        )}

        <div className="w-5 h-px bg-slate-800 my-0.5 shrink-0" />

        <button
          type="button"
          data-testid="trilobe3d-play-pause"
          onClick={() => setIsPaused((v) => !v)}
          title={isPaused ? 'Uruchom obrót wiru' : 'Zatrzymaj obrót'}
          className={`w-7 h-7 rounded-lg flex items-center justify-center border cursor-pointer ${
            !isPaused
              ? 'bg-emerald-500/25 border-emerald-400/80 text-emerald-200'
              : 'bg-slate-900/85 border-slate-800 text-slate-400 hover:text-white'
          }`}
        >
          {isPaused ? <Play className="w-3.5 h-3.5" /> : <Pause className="w-3.5 h-3.5" />}
        </button>
        <button
          type="button"
          onClick={() => setAutoRotateCamera((v) => !v)}
          title="Auto-obrót kamery wokół bryły"
          className={`w-7 h-7 rounded-lg flex items-center justify-center border cursor-pointer ${
            autoRotateCamera
              ? 'bg-sky-500/25 border-sky-400/80 text-sky-200'
              : 'bg-slate-900/85 border-slate-800 text-slate-400 hover:text-white'
          }`}
        >
          <RotateCcw className="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          data-testid="trilobe3d-settings-toggle"
          onClick={() => setShowSettings((v) => !v)}
          title="Parametry bryły trójdzielnej, skrętu S i gładkości"
          className={`w-7 h-7 rounded-lg flex items-center justify-center border cursor-pointer ${
            showSettings
              ? 'bg-purple-500/25 border-purple-400/80 text-purple-200'
              : 'bg-slate-900/85 border-slate-800 text-slate-400 hover:text-white'
          }`}
        >
          <SlidersHorizontal className="w-3.5 h-3.5" />
        </button>
      </MobileBottomLeftDock>

      {/* Wysuwany panel parametrów (suwaki i układy) */}
      {showSettings && (
        <div
          data-testid="trilobe3d-settings-drawer"
          className="fixed bottom-14 left-2 right-2 md:left-auto md:right-14 md:bottom-auto md:top-14 md:w-72 max-h-[75dvh] z-40 bg-slate-950/95 border border-slate-800 rounded-2xl shadow-2xl backdrop-blur-md flex flex-col overflow-hidden"
        >
          <div className="px-3.5 py-2.5 border-b border-slate-800 flex items-center justify-between bg-slate-900/60">
            <div className="flex items-center gap-2 text-xs font-bold text-white">
              <Layers className="w-3.5 h-3.5 text-purple-300" />
              <span>Parametry Wrzeciona (m=3)</span>
            </div>
            <button
              type="button"
              onClick={() => setShowSettings(false)}
              className="p-1 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="overflow-y-auto p-3.5 space-y-3 text-[11px] text-slate-300">
            {mode === 'A' && (
              <>
                <div>
                  <div className="flex justify-between mb-1">
                    <span>Trójdzielność Reuleaux</span>
                    <span className="font-mono text-purple-200">{formatPl(kappa, 3)}</span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={0.12}
                    step={0.002}
                    value={kappa}
                    onChange={(e) => setKappa(parseFloat(e.target.value))}
                    className="w-full accent-purple-400 cursor-pointer"
                  />
                  <div className="flex gap-1 mt-1.5">
                    <button
                      type="button"
                      onClick={() => setKappa(0)}
                      className="flex-1 py-1 rounded-lg bg-slate-900 border border-slate-800 hover:border-slate-600 text-[10px] cursor-pointer"
                    >
                      Okrąg φ (0)
                    </button>
                    <button
                      type="button"
                      onClick={() => setKappa(Number(KAPPA_TANGENCY.toFixed(3)))}
                      className="flex-1 py-1 rounded-lg bg-purple-950/40 border border-purple-500/50 text-purple-200 text-[10px] cursor-pointer"
                    >
                      Styk Horoskopu (0,089)
                    </button>
                  </div>
                </div>

                <div>
                  <div className="flex justify-between mb-1">
                    <span>Skręt śrubowy (litera S)</span>
                    <span className="font-mono text-rose-200">{formatPl(helicalTwist, 2)} rad</span>
                  </div>
                  <input
                    type="range"
                    min={-1.2}
                    max={1.2}
                    step={0.05}
                    value={helicalTwist}
                    onChange={(e) => setHelicalTwist(parseFloat(e.target.value))}
                    className="w-full accent-rose-400 cursor-pointer"
                  />
                  <div className="flex gap-1 mt-1.5">
                    <button
                      type="button"
                      onClick={() => setHelicalTwist(0)}
                      className="flex-1 py-1 rounded-lg bg-slate-900 border border-slate-800 text-[10px] cursor-pointer"
                    >
                      Bez skrętu (0)
                    </button>
                    <button
                      type="button"
                      onClick={() => setHelicalTwist(0.65)}
                      className="flex-1 py-1 rounded-lg bg-rose-950/40 border border-rose-500/50 text-rose-200 text-[10px] cursor-pointer"
                    >
                      Helisa S (0,65)
                    </button>
                  </div>
                </div>
              </>
            )}

            {mode === 'B' && (
              <>
                <div>
                  <div className="flex justify-between mb-1">
                    <span>Wygładzanie krawędzi (β)</span>
                    <span className="font-mono text-emerald-200">{formatPl(betaLse, 0)}</span>
                  </div>
                  <input
                    type="range"
                    min={4}
                    max={24}
                    step={1}
                    value={betaLse}
                    onChange={(e) => setBetaLse(parseFloat(e.target.value))}
                    className="w-full accent-emerald-400 cursor-pointer"
                  />
                </div>
                <div className="space-y-1">
                  <div className="text-[10.5px] font-semibold text-slate-200">
                    Rodzina 3 okręgów co 120°:
                  </div>
                  {(Object.keys(ETA_PRESETS) as EtaPresetKey[]).map((key) => (
                    <button
                      key={key}
                      type="button"
                      onClick={() => setEtaPreset(key)}
                      className={`w-full text-left px-2 py-1 rounded-lg border text-[10.5px] cursor-pointer ${
                        etaPreset === key
                          ? 'bg-emerald-500/20 border-emerald-400/70 text-emerald-200'
                          : 'bg-slate-900/70 border-slate-800 text-slate-400 hover:text-white'
                      }`}
                    >
                      {ETA_PRESETS[key].label}
                    </button>
                  ))}
                </div>
              </>
            )}

            {mode === 'C' && (
              <div className="space-y-2 text-[10.5px] leading-relaxed text-slate-300">
                <p>
                  Trzy wzajemnie prostopadłe koła wielkie obserwatora po podniesieniu ze sfery dają
                  trzy splecione wrzecionowe cyklidy Dupina o prawdziwych kołach Hopfa–Villarceau
                  (fioletowe pętle), których nie da się osadzić na zwykłym okrągłym wrzecionie.
                </p>
                <div className="p-2 rounded-lg bg-purple-950/30 border border-purple-500/30 flex items-center gap-2 text-purple-200">
                  <Target className="w-3.5 h-3.5 shrink-0" />
                  <span>Środek kanału zachowuje naturalny wir trójdzielny bez ostrych krawędzi.</span>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
