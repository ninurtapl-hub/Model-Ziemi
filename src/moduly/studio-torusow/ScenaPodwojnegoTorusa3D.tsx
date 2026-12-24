import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import {
  ANTARCTIC_R_NORM,
  ARCTIC_R_NORM,
  DISK_RADIUS_NORM,
  DoubleTorusStudioState,
  EQUATOR_R_NORM,
  GoldenTorusCircle,
  HyperboloidConfig,
  KERR_GOLDEN_AXIS_MARKERS,
  PHI_AXIS_MARKERS,
  SCENE_DISK_RADIUS,
  TROPIC_CANCER_R_NORM,
  TROPIC_CAPRICORN_R_NORM,
  WHEELER_INNER_FUNNEL_HALF_DEG,
  classifyTorusCircle,
  computeKerrHorizonForCircle,
  computeSpindleDiskParallels,
  evalHyperboloidRhoAtY,
  resolvePurpleSpindleGeometry,
  sampleRotatedSpindleArcHalf,
} from './modelPodwojnegoTorusa';

export type Viewport3DMode = '3d' | 'ortho' | 'slice-z0';
export type CameraPreset3D = 'full' | 'side' | 'top' | 'core';

export interface DoubleTorus3DViewportProps {
  state: DoubleTorusStudioState;
  viewportMode: Viewport3DMode;
  selectedCircleId: string | null;
  autoRotate: boolean;
  cameraCommand: { preset: CameraPreset3D; seq: number } | null;
}

function disposeObject3D(root: THREE.Object3D): void {
  root.traverse((obj) => {
    const meshLike = obj as THREE.Mesh;
    if (meshLike.geometry && typeof meshLike.geometry.dispose === 'function') {
      meshLike.geometry.dispose();
    }
    const mat = meshLike.material;
    if (Array.isArray(mat)) {
      mat.forEach((m) => m && m.dispose());
    } else if (mat && typeof mat.dispose === 'function') {
      mat.dispose();
    }
  });
}

function clearGroup(group: THREE.Group): void {
  for (let i = group.children.length - 1; i >= 0; i--) {
    const child = group.children[i];
    disposeObject3D(child);
    group.remove(child);
  }
}

function buildRevolutionCircle3D(
  circle: GoldenTorusCircle,
  surfaceOpacity: number,
  wireOpacity: number,
  cutaway180: boolean,
  isSelected: boolean,
): THREE.Group {
  const group = new THREE.Group();
  const R = circle.xc * SCENE_DISK_RADIUS;
  const r = circle.r * SCENE_DISK_RADIUS;
  const yOff = circle.yc * SCENE_DISK_RADIUS;
  const kind = classifyTorusCircle(circle.xc, circle.r);

  const uSpan = cutaway180 ? Math.PI : Math.PI * 2;
  const uStart = cutaway180 ? -Math.PI : 0;

  const surfColor = new THREE.Color(circle.color);
  const wireCol = new THREE.Color(isSelected ? '#ffffff' : circle.wireColor);

  if (kind === 'sphere') {
    const uSegs = cutaway180 ? 32 : 56;
    const vSegs = 32;
    const positions: number[] = [];
    const normals: number[] = [];
    const indices: number[] = [];

    for (let i = 0; i <= uSegs; i++) {
      const u = uStart + (i / uSegs) * uSpan;
      const cosU = Math.cos(u);
      const sinU = Math.sin(u);
      for (let j = 0; j <= vSegs; j++) {
        const v = -Math.PI / 2 + (j / vSegs) * Math.PI;
        const cosV = Math.cos(v);
        const sinV = Math.sin(v);
        positions.push(r * cosV * cosU, yOff + r * sinV, r * cosV * sinU);
        normals.push(cosV * cosU, sinV, cosV * sinU);
      }
    }
    for (let i = 0; i < uSegs; i++) {
      for (let j = 0; j < vSegs; j++) {
        const a = i * (vSegs + 1) + j;
        const b = (i + 1) * (vSegs + 1) + j;
        const c = (i + 1) * (vSegs + 1) + (j + 1);
        const d = i * (vSegs + 1) + (j + 1);
        indices.push(a, b, d, b, c, d);
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
    geo.setIndex(indices);
    const mat = new THREE.MeshPhongMaterial({
      color: surfColor,
      emissive: surfColor,
      emissiveIntensity: isSelected ? 0.34 : 0.16,
      shininess: 40,
      transparent: true,
      opacity: Math.min(0.65, surfaceOpacity * (isSelected ? 1.0 : 0.45)),
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    group.add(new THREE.Mesh(geo, mat));

    const wirePts: number[] = [];
    const meridians = cutaway180 ? 12 : 24;
    const mSteps = 48;
    for (let m = 0; m <= (cutaway180 ? meridians : meridians - 1); m++) {
      const u = uStart + (m / meridians) * uSpan;
      const cosU = Math.cos(u);
      const sinU = Math.sin(u);
      for (let s = 0; s < mSteps; s++) {
        const v1 = -Math.PI / 2 + (s / mSteps) * Math.PI;
        const v2 = -Math.PI / 2 + ((s + 1) / mSteps) * Math.PI;
        wirePts.push(
          r * Math.cos(v1) * cosU,
          yOff + r * Math.sin(v1),
          r * Math.cos(v1) * sinU,
          r * Math.cos(v2) * cosU,
          yOff + r * Math.sin(v2),
          r * Math.cos(v2) * sinU,
        );
      }
    }
    const parallels = 12;
    const pSteps = cutaway180 ? 36 : 64;
    for (let p = 1; p < parallels; p++) {
      const v = -Math.PI / 2 + (p / parallels) * Math.PI;
      const rho = r * Math.cos(v);
      const y = yOff + r * Math.sin(v);
      for (let s = 0; s < pSteps; s++) {
        const u1 = uStart + (s / pSteps) * uSpan;
        const u2 = uStart + ((s + 1) / pSteps) * uSpan;
        wirePts.push(rho * Math.cos(u1), y, rho * Math.sin(u1), rho * Math.cos(u2), y, rho * Math.sin(u2));
      }
    }
    const wireGeo = new THREE.BufferGeometry();
    wireGeo.setAttribute('position', new THREE.Float32BufferAttribute(wirePts, 3));
    const wireMat = new THREE.LineBasicMaterial({
      color: wireCol,
      transparent: true,
      opacity: Math.min(1, wireOpacity * (isSelected ? 1.85 : 1.15)),
      depthWrite: false,
    });
    group.add(new THREE.LineSegments(wireGeo, wireMat));
    return group;
  }

  // Torus ogólny: wrzecionowaty (r > R), rogowy (r ≈ R) albo pierścieniowy (r < R)
  const isSpindle = kind === 'spindle';
  const uSegs = cutaway180 ? 40 : 64;
  const vSegs = isSpindle ? 48 : 40;
  const positions: number[] = [];
  const normals: number[] = [];
  const indices: number[] = [];

  for (let i = 0; i <= uSegs; i++) {
    const u = uStart + (i / uSegs) * uSpan;
    const cosU = Math.cos(u);
    const sinU = Math.sin(u);
    for (let j = 0; j <= vSegs; j++) {
      const v = (j / vSegs) * Math.PI * 2;
      const cosV = Math.cos(v);
      const sinV = Math.sin(v);
      const rho = R + r * cosV;
      positions.push(rho * cosU, yOff + r * sinV, rho * sinU);
      normals.push(cosV * cosU, sinV, cosV * sinU);
    }
  }
  for (let i = 0; i < uSegs; i++) {
    for (let j = 0; j < vSegs; j++) {
      const a = i * (vSegs + 1) + j;
      const b = (i + 1) * (vSegs + 1) + j;
      const c = (i + 1) * (vSegs + 1) + (j + 1);
      const d = i * (vSegs + 1) + (j + 1);
      indices.push(a, b, d, b, c, d);
    }
  }

  const surfGeo = new THREE.BufferGeometry();
  surfGeo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  surfGeo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  surfGeo.setIndex(indices);

  if (isSpindle) {
    const surfMat = new THREE.MeshBasicMaterial({
      color: surfColor,
      transparent: true,
      opacity: Math.min(0.42, wireOpacity * (isSelected ? 0.32 : 0.14)),
      side: THREE.DoubleSide,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    group.add(new THREE.Mesh(surfGeo, surfMat));
  } else {
    const roleFactor = circle.role === 'tropic-yellow' ? 0.65 : circle.role === 'center-green' ? 0.72 : 1.0;
    const surfMat = new THREE.MeshPhongMaterial({
      color: surfColor,
      emissive: surfColor,
      emissiveIntensity: isSelected ? 0.36 : 0.22,
      shininess: 48,
      transparent: true,
      opacity: Math.min(0.85, surfaceOpacity * roleFactor * (isSelected ? 1.35 : 1.0)),
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    group.add(new THREE.Mesh(surfGeo, surfMat));
  }

  // Siatka południków i równoleżników
  const wirePoints: number[] = [];
  const meridians = isSpindle ? (cutaway180 ? 18 : 34) : cutaway180 ? 14 : 24;
  const meridianSteps = isSpindle ? 84 : 48;
  const meridianMax = cutaway180 ? meridians : meridians - 1;

  for (let m = 0; m <= meridianMax; m++) {
    const u = uStart + (m / meridians) * uSpan;
    const cosU = Math.cos(u);
    const sinU = Math.sin(u);
    for (let s = 0; s < meridianSteps; s++) {
      const v1 = (s / meridianSteps) * Math.PI * 2;
      const v2 = ((s + 1) / meridianSteps) * Math.PI * 2;
      const rho1 = R + r * Math.cos(v1);
      const rho2 = R + r * Math.cos(v2);
      wirePoints.push(
        rho1 * cosU,
        yOff + r * Math.sin(v1),
        rho1 * sinU,
        rho2 * cosU,
        yOff + r * Math.sin(v2),
        rho2 * sinU,
      );
    }
  }

  const parallels = isSpindle ? 18 : kind === 'horn' ? 14 : 10;
  const parallelSteps = cutaway180 ? 40 : 64;
  for (let p = 0; p < parallels; p++) {
    const v = (p / parallels) * Math.PI * 2;
    const rho = R + r * Math.cos(v);
    const y = yOff + r * Math.sin(v);
    if (Math.abs(rho) < 0.03) continue;
    for (let s = 0; s < parallelSteps; s++) {
      const u1 = uStart + (s / parallelSteps) * uSpan;
      const u2 = uStart + ((s + 1) / parallelSteps) * uSpan;
      wirePoints.push(
        rho * Math.cos(u1),
        y,
        rho * Math.sin(u1),
        rho * Math.cos(u2),
        y,
        rho * Math.sin(u2),
      );
    }
  }

  const wireGeo = new THREE.BufferGeometry();
  wireGeo.setAttribute('position', new THREE.Float32BufferAttribute(wirePoints, 3));
  const baseWireOp = isSpindle ? wireOpacity : Math.min(0.6, wireOpacity * 1.1 + 0.12);
  const wireMat = new THREE.LineBasicMaterial({
    color: wireCol,
    transparent: true,
    opacity: Math.min(1, baseWireOp * (isSelected ? 1.85 : 1.0)),
    depthWrite: false,
  });
  group.add(new THREE.LineSegments(wireGeo, wireMat));

  // Wyraźny kontur przekroju Z = 0 w trybie przekroju 180°
  if (cutaway180) {
    const capMat = new THREE.LineBasicMaterial({
      color: isSelected ? 0xffffff : wireCol,
      transparent: true,
      opacity: 0.92,
      depthWrite: false,
    });
    [-1, 1].forEach((side) => {
      const pts: THREE.Vector3[] = [];
      const steps = 96;
      for (let i = 0; i <= steps; i++) {
        const a = (i / steps) * Math.PI * 2;
        pts.push(new THREE.Vector3(side * R + Math.cos(a) * r, yOff + Math.sin(a) * r, 0));
      }
      group.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), capMat));
    });
  }

  return group;
}

function buildOblateSpheroid3D(
  equatorA: number,
  poleB: number,
  wireHex: number,
  surfaceHex: number,
  wireOpacity: number,
  cutaway180: boolean,
): THREE.Group {
  const group = new THREE.Group();
  const A = equatorA * SCENE_DISK_RADIUS;
  const b = poleB * SCENE_DISK_RADIUS;
  const uSpan = cutaway180 ? Math.PI : Math.PI * 2;
  const uStart = cutaway180 ? -Math.PI : 0;

  const uSegs = cutaway180 ? 32 : 56;
  const vSegs = 32;
  const positions: number[] = [];
  const normals: number[] = [];
  const indices: number[] = [];

  for (let i = 0; i <= uSegs; i++) {
    const u = uStart + (i / uSegs) * uSpan;
    const cosU = Math.cos(u);
    const sinU = Math.sin(u);
    for (let j = 0; j <= vSegs; j++) {
      const v = -Math.PI / 2 + (j / vSegs) * Math.PI;
      const cosV = Math.cos(v);
      const sinV = Math.sin(v);
      const rho = A * cosV;
      const y = b * sinV;
      positions.push(rho * cosU, y, rho * sinU);

      const nx = (cosV * cosU) / A;
      const ny = sinV / b;
      const nz = (cosV * sinU) / A;
      const len = Math.hypot(nx, ny, nz) || 1;
      normals.push(nx / len, ny / len, nz / len);
    }
  }
  for (let i = 0; i < uSegs; i++) {
    for (let j = 0; j < vSegs; j++) {
      const a = i * (vSegs + 1) + j;
      const bi = (i + 1) * (vSegs + 1) + j;
      const c = (i + 1) * (vSegs + 1) + (j + 1);
      const d = i * (vSegs + 1) + (j + 1);
      indices.push(a, bi, d, bi, c, d);
    }
  }

  const surfGeo = new THREE.BufferGeometry();
  surfGeo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  surfGeo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  surfGeo.setIndex(indices);

  const surfMat = new THREE.MeshPhongMaterial({
    color: surfaceHex,
    emissive: surfaceHex,
    emissiveIntensity: 0.18,
    shininess: 35,
    transparent: true,
    opacity: wireOpacity * 0.24,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  group.add(new THREE.Mesh(surfGeo, surfMat));

  const wirePts: number[] = [];
  const meridians = cutaway180 ? 16 : 28;
  const mSteps = 56;
  for (let m = 0; m <= (cutaway180 ? meridians : meridians - 1); m++) {
    const u = uStart + (m / meridians) * uSpan;
    const cosU = Math.cos(u);
    const sinU = Math.sin(u);
    for (let s = 0; s < mSteps; s++) {
      const v1 = -Math.PI / 2 + (s / mSteps) * Math.PI;
      const v2 = -Math.PI / 2 + ((s + 1) / mSteps) * Math.PI;
      wirePts.push(
        A * Math.cos(v1) * cosU,
        b * Math.sin(v1),
        A * Math.cos(v1) * sinU,
        A * Math.cos(v2) * cosU,
        b * Math.sin(v2),
        A * Math.cos(v2) * sinU,
      );
    }
  }
  const parallels = 14;
  const pSteps = cutaway180 ? 36 : 64;
  for (let p = 1; p < parallels; p++) {
    const v = -Math.PI / 2 + (p / parallels) * Math.PI;
    const rho = A * Math.cos(v);
    const y = b * Math.sin(v);
    for (let s = 0; s < pSteps; s++) {
      const u1 = uStart + (s / pSteps) * uSpan;
      const u2 = uStart + ((s + 1) / pSteps) * uSpan;
      wirePts.push(rho * Math.cos(u1), y, rho * Math.sin(u1), rho * Math.cos(u2), y, rho * Math.sin(u2));
    }
  }

  const wireGeo = new THREE.BufferGeometry();
  wireGeo.setAttribute('position', new THREE.Float32BufferAttribute(wirePts, 3));
  const wireMat = new THREE.LineBasicMaterial({
    color: wireHex,
    transparent: true,
    opacity: Math.min(0.95, wireOpacity * 1.15),
    depthWrite: false,
  });
  group.add(new THREE.LineSegments(wireGeo, wireMat));

  return group;
}

function buildHyperboloid3D(
  config: HyperboloidConfig,
  wireOpacity: number,
  cutaway180: boolean,
): THREE.Group {
  const group = new THREE.Group();
  const waistS = Math.max(0.01, config.waistR) * SCENE_DISK_RADIUS;
  const maxY = Math.max(0.5, config.heightNorm) * SCENE_DISK_RADIUS;
  const halfRad = (Math.max(5, Math.min(80, config.halfConeDeg)) * Math.PI) / 180;
  const tanT = Math.tan(halfRad);
  const uSpan = cutaway180 ? Math.PI : Math.PI * 2;
  const uStart = cutaway180 ? -Math.PI : 0;

  // 1. Półprzezroczysta powłoka hiperboloidy jednopowłokowej
  const uSegs = cutaway180 ? 36 : 64;
  const vSegs = 40;
  const positions: number[] = [];
  const indices: number[] = [];
  for (let i = 0; i <= uSegs; i++) {
    const u = uStart + (i / uSegs) * uSpan;
    const cosU = Math.cos(u);
    const sinU = Math.sin(u);
    for (let j = 0; j <= vSegs; j++) {
      const y = -maxY + (j / vSegs) * 2 * maxY;
      const rho = Math.hypot(waistS, y * tanT);
      positions.push(rho * cosU, y, rho * sinU);
    }
  }
  for (let i = 0; i < uSegs; i++) {
    for (let j = 0; j < vSegs; j++) {
      const a = i * (vSegs + 1) + j;
      const b = (i + 1) * (vSegs + 1) + j;
      const c = (i + 1) * (vSegs + 1) + (j + 1);
      const d = i * (vSegs + 1) + (j + 1);
      indices.push(a, b, d, b, c, d);
    }
  }
  const surfGeo = new THREE.BufferGeometry();
  surfGeo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  surfGeo.setIndex(indices);
  surfGeo.computeVertexNormals();
  const surfMat = new THREE.MeshBasicMaterial({
    color: 0x06b6d4,
    transparent: true,
    opacity: Math.min(0.22, wireOpacity * 0.32),
    side: THREE.DoubleSide,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  group.add(new THREE.Mesh(surfGeo, surfMat));

  // 2. Dwie przeciwbieżne rodziny prostoliniowych tworzących (hiperboloida Wheelera)
  const rulingPts: number[] = [];
  const numRulings = cutaway180 ? 18 : 32;
  const sMax = maxY * tanT;
  const rSteps = 32;
  for (let k = 0; k < numRulings; k++) {
    const u = (k / numRulings) * Math.PI * 2;
    const cosU = Math.cos(u);
    const sinU = Math.sin(u);
    for (const dir of [-1, 1] as const) {
      for (let step = 0; step < rSteps; step++) {
        const s1 = -sMax + (step / rSteps) * 2 * sMax;
        const s2 = -sMax + ((step + 1) / rSteps) * 2 * sMax;
        const x1 = waistS * cosU - dir * s1 * sinU;
        const z1 = waistS * sinU + dir * s1 * cosU;
        const y1 = s1 / tanT;
        const x2 = waistS * cosU - dir * s2 * sinU;
        const z2 = waistS * sinU + dir * s2 * cosU;
        const y2 = s2 / tanT;
        if (cutaway180 && z1 > 0.02 && z2 > 0.02) continue;
        rulingPts.push(x1, y1, z1, x2, y2, z2);
      }
    }
  }
  const rulingGeo = new THREE.BufferGeometry();
  rulingGeo.setAttribute('position', new THREE.Float32BufferAttribute(rulingPts, 3));
  group.add(
    new THREE.LineSegments(
      rulingGeo,
      new THREE.LineBasicMaterial({
        color: 0x22d3ee,
        transparent: true,
        opacity: Math.min(0.75, wireOpacity * 1.15 + 0.12),
        depthWrite: false,
      }),
    ),
  );

  // 3. Pierścień gardzieli (talii) i dwa złote pierścienie kielichów na ±maxY
  const makeHorizontalRing = (yVal: number, colorHex: number, op: number) => {
    const rho = Math.hypot(waistS, yVal * tanT);
    const pts: THREE.Vector3[] = [];
    const segs = cutaway180 ? 48 : 96;
    for (let i = 0; i <= segs; i++) {
      const u = uStart + (i / segs) * uSpan;
      pts.push(new THREE.Vector3(Math.cos(u) * rho, yVal, Math.sin(u) * rho));
    }
    return new THREE.Line(
      new THREE.BufferGeometry().setFromPoints(pts),
      new THREE.LineBasicMaterial({ color: colorHex, transparent: true, opacity: op, depthWrite: false }),
    );
  };
  group.add(makeHorizontalRing(0, 0x22d3ee, 0.92));
  group.add(makeHorizontalRing(maxY, 0xfbbf24, 0.65));
  group.add(makeHorizontalRing(-maxY, 0xfbbf24, 0.65));

  // 4. Wyraźny kontur hiperboli przekroju Z = 0
  const branchMat = new THREE.LineBasicMaterial({
    color: 0x67e8f9,
    transparent: true,
    opacity: 0.94,
    depthWrite: false,
  });
  for (const side of [-1, 1] as const) {
    const pts: THREE.Vector3[] = [];
    for (let j = 0; j <= 80; j++) {
      const y = -maxY + (j / 80) * 2 * maxY;
      const rho = Math.hypot(waistS, y * tanT);
      pts.push(new THREE.Vector3(side * rho, y, 0));
    }
    group.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), branchMat));
  }

  // 5. Opcjonalny stożek asymptotyczny (linie X przez środek)
  if (config.showAsymptotes) {
    const asymPts: number[] = [];
    const coneR = maxY * tanT;
    const rays = cutaway180 ? 4 : 8;
    for (let i = 0; i < rays; i++) {
      const u = uStart + (i / rays) * uSpan;
      const dx = Math.cos(u) * coneR;
      const dz = Math.sin(u) * coneR;
      asymPts.push(-dx, -maxY, -dz, dx, maxY, dz);
    }
    // Zawsze wyraźny przekrój X w płaszczyźnie Z = 0
    asymPts.push(-coneR, -maxY, 0, coneR, maxY, 0);
    asymPts.push(coneR, -maxY, 0, -coneR, maxY, 0);
    const asymGeo = new THREE.BufferGeometry();
    asymGeo.setAttribute('position', new THREE.Float32BufferAttribute(asymPts, 3));
    group.add(
      new THREE.LineSegments(
        asymGeo,
        new THREE.LineBasicMaterial({
          color: 0xfbbf24,
          transparent: true,
          opacity: 0.48,
          depthWrite: false,
        }),
      ),
    );
  }

  // 6. Opcjonalny wewnętrzny lej dośrodkowy (±18°, stożek 36° Wheelera)
  if (config.showInnerFunnel) {
    const innerTan = Math.tan((WHEELER_INNER_FUNNEL_HALF_DEG * Math.PI) / 180);
    const innerR = maxY * innerTan;
    const innerPts: number[] = [
      -innerR, -maxY, 0, innerR, maxY, 0,
      innerR, -maxY, 0, -innerR, maxY, 0,
    ];
    const innerGeo = new THREE.BufferGeometry();
    innerGeo.setAttribute('position', new THREE.Float32BufferAttribute(innerPts, 3));
    group.add(
      new THREE.LineSegments(
        innerGeo,
        new THREE.LineBasicMaterial({
          color: 0x38bdf8,
          transparent: true,
          opacity: 0.52,
          depthWrite: false,
        }),
      ),
    );
  }

  return group;
}

function buildDiskGroup3D(state: DoubleTorusStudioState): THREE.Group {
  const {
    showDiskParallels,
    showPhiScale,
    showKerrGoldenPartitions,
    diskShapeMode,
    diskParallelMapping,
    cutaway180,
    circles,
  } = state;
  const group = new THREE.Group();
  const uSpan = cutaway180 ? Math.PI : Math.PI * 2;
  const uStart = cutaway180 ? -Math.PI : 0;

  const makeRingAtY = (
    radiusNorm: number,
    yNorm: number,
    color: number | string,
    opacity: number,
    dashed = false,
    segs = 128,
  ) => {
    const rScene = radiusNorm * SCENE_DISK_RADIUS;
    const yScene = yNorm * SCENE_DISK_RADIUS;
    const pts: THREE.Vector3[] = [];
    const actualSegs = cutaway180 ? Math.max(48, Math.round(segs / 2)) : segs;
    for (let i = 0; i <= actualSegs; i++) {
      const a = uStart + (i / actualSegs) * uSpan;
      pts.push(new THREE.Vector3(Math.cos(a) * rScene, yScene, Math.sin(a) * rScene));
    }
    const geo = new THREE.BufferGeometry().setFromPoints(pts);
    if (dashed) {
      const mat = new THREE.LineDashedMaterial({
        color,
        transparent: true,
        opacity,
        dashSize: 0.24,
        gapSize: 0.16,
        depthWrite: false,
      });
      const line = new THREE.Line(geo, mat);
      line.computeLineDistances();
      return line;
    }
    const mat = new THREE.LineBasicMaterial({ color, transparent: true, opacity, depthWrite: false });
    return new THREE.Line(geo, mat);
  };

  if (showPhiScale) {
    for (const m of PHI_AXIS_MARKERS) {
      if (m.x > 1.05 && m.x <= 4.3) {
        group.add(makeRingAtY(m.x, 0, m.color, 0.22, false, 128));
      }
    }
  }

  if (diskShapeMode === 'flat') {
    const diskGeo = new THREE.CircleGeometry(SCENE_DISK_RADIUS, 112);
    diskGeo.rotateX(-Math.PI / 2);
    const diskMat = new THREE.MeshBasicMaterial({
      color: 0xf59e0b,
      transparent: true,
      opacity: 0.08,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    group.add(new THREE.Mesh(diskGeo, diskMat));

    group.add(makeRingAtY(DISK_RADIUS_NORM, 0, 0xfbbf24, 0.92, false, 144));

    if (showDiskParallels) {
      group.add(makeRingAtY(EQUATOR_R_NORM, 0, 0xfb923c, 0.42, false, 128));
      group.add(makeRingAtY(TROPIC_CANCER_R_NORM, 0, 0xfacc15, 0.78, false, 112));
      group.add(makeRingAtY(TROPIC_CAPRICORN_R_NORM, 0, 0xfacc15, 0.78, false, 128));
      group.add(makeRingAtY(ARCTIC_R_NORM, 0, 0x38bdf8, 0.85, false, 96));
      group.add(makeRingAtY(ANTARCTIC_R_NORM, 0, 0x818cf8, 0.82, false, 128));
    }

    if (showKerrGoldenPartitions) {
      for (const m of KERR_GOLDEN_AXIS_MARKERS) {
        group.add(makeRingAtY(m.x, 0, m.color, 0.55, true, 112));
      }
    }

    const spokePts: number[] = [];
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      spokePts.push(0, 0, 0, Math.cos(a) * SCENE_DISK_RADIUS, 0, Math.sin(a) * SCENE_DISK_RADIUS);
    }
    const spokeGeo = new THREE.BufferGeometry();
    spokeGeo.setAttribute('position', new THREE.Float32BufferAttribute(spokePts, 3));
    group.add(
      new THREE.LineSegments(
        spokeGeo,
        new THREE.LineBasicMaterial({ color: 0xfbbf24, transparent: true, opacity: 0.14, depthWrite: false }),
      ),
    );

    return group;
  }

  // Wklęsła czasza Dysku Ziemi powstała z obrotu o 90° jednego łuku fioletowego wrzeciona
  const geom = resolvePurpleSpindleGeometry(circles, diskShapeMode);
  const uSegs = cutaway180 ? 40 : 72;
  const vSegs = 40;
  const profile = sampleRotatedSpindleArcHalf(geom, 1, vSegs);

  const positions: number[] = [];
  const normals: number[] = [];
  const indices: number[] = [];

  for (let i = 0; i <= uSegs; i++) {
    const u = uStart + (i / uSegs) * uSpan;
    const cosU = Math.cos(u);
    const sinU = Math.sin(u);
    for (let j = 0; j <= vSegs; j++) {
      const pt = profile[j];
      const rhoS = pt.x * SCENE_DISK_RADIUS;
      const yS = pt.y * SCENE_DISK_RADIUS;
      positions.push(rhoS * cosU, yS, rhoS * sinU);

      const alpha = (j / vSegs) * geom.thetaMaxRad;
      const nx = Math.sin(alpha) * cosU;
      const ny = -Math.cos(alpha);
      const nz = Math.sin(alpha) * sinU;
      normals.push(nx, ny, nz);
    }
  }

  for (let i = 0; i < uSegs; i++) {
    for (let j = 0; j < vSegs; j++) {
      const a = i * (vSegs + 1) + j;
      const b = (i + 1) * (vSegs + 1) + j;
      const c = (i + 1) * (vSegs + 1) + (j + 1);
      const d = i * (vSegs + 1) + (j + 1);
      indices.push(a, b, d, b, c, d);
    }
  }

  const bowlGeo = new THREE.BufferGeometry();
  bowlGeo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  bowlGeo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  bowlGeo.setIndex(indices);

  const bowlMat = new THREE.MeshPhongMaterial({
    color: 0xf59e0b,
    emissive: 0x7c3aed,
    emissiveIntensity: 0.22,
    shininess: 48,
    transparent: true,
    opacity: 0.22,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  group.add(new THREE.Mesh(bowlGeo, bowlMat));

  // 12 południków po wklęsłej czaszy dysku co 30°
  const meridianCount = cutaway180 ? 6 : 12;
  const meridianMax = cutaway180 ? meridianCount : meridianCount - 1;
  const ribPts: number[] = [];
  for (let m = 0; m <= meridianMax; m++) {
    const u = uStart + (m / meridianCount) * uSpan;
    const cosU = Math.cos(u);
    const sinU = Math.sin(u);
    for (let j = 0; j < vSegs; j++) {
      const p1 = profile[j];
      const p2 = profile[j + 1];
      ribPts.push(
        p1.x * SCENE_DISK_RADIUS * cosU,
        p1.y * SCENE_DISK_RADIUS,
        p1.x * SCENE_DISK_RADIUS * sinU,
        p2.x * SCENE_DISK_RADIUS * cosU,
        p2.y * SCENE_DISK_RADIUS,
        p2.x * SCENE_DISK_RADIUS * sinU,
      );
    }
  }
  const ribGeo = new THREE.BufferGeometry();
  ribGeo.setAttribute('position', new THREE.Float32BufferAttribute(ribPts, 3));
  group.add(
    new THREE.LineSegments(
      ribGeo,
      new THREE.LineBasicMaterial({ color: 0xfbbf24, transparent: true, opacity: 0.28, depthWrite: false }),
    ),
  );

  // Złoty przekrój wklęsłego łuku w płaszczyźnie Z = 0
  for (const side of [-1, 1] as const) {
    const sidePts = profile.map(
      (p) => new THREE.Vector3(side * p.x * SCENE_DISK_RADIUS, p.y * SCENE_DISK_RADIUS, 0),
    );
    group.add(
      new THREE.Line(
        new THREE.BufferGeometry().setFromPoints(sidePts),
        new THREE.LineBasicMaterial({ color: 0xfbbf24, transparent: true, opacity: 0.95, depthWrite: false }),
      ),
    );
  }

  // Złoty pierścień rantu na Y = 0
  group.add(makeRingAtY(geom.xRim, 0, 0xfbbf24, 0.95, false, 144));

  // Równoleżniki (zwrotniki, koła podbiegunowe, równik i złote podziały Wheelera) na powierzchni 3D wrzeciona
  const parallels = computeSpindleDiskParallels(
    geom,
    diskShapeMode,
    diskParallelMapping,
    showDiskParallels,
    showKerrGoldenPartitions,
  );

  for (const m of parallels.surfaceMarkers) {
    if (m.xAbs <= 1e-4 || m.uFrac >= 1 - 1e-4) continue;
    const isEq = Math.abs(m.uFrac - 0.5) < 1e-3;
    group.add(makeRingAtY(m.xAbs, m.y, m.color, isEq ? 0.95 : 0.86, false, 128));
  }

  for (const m of parallels.mapMarkers) {
    if (m.xAbs <= 1e-4 || m.uFrac >= 1 - 1e-4) continue;
    group.add(
      makeRingAtY(
        m.xAbs,
        m.y,
        m.color,
        diskParallelMapping === 'both' ? 0.55 : 0.85,
        true,
        128,
      ),
    );
  }

  return group;
}

function buildSliceZ0Group(state: DoubleTorusStudioState, selectedCircleId: string | null): THREE.Group {
  const group = new THREE.Group();

  const addDot = (xNorm: number, yNorm: number, radiusScene: number, color: string | number) => {
    const geo = new THREE.CircleGeometry(radiusScene, 20);
    const mat = new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide, depthTest: false });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(xNorm * SCENE_DISK_RADIUS, yNorm * SCENE_DISK_RADIUS, 0.05);
    group.add(mesh);
  };

  // Pionowa oś symetrii
  const vAxisGeo = new THREE.BufferGeometry().setFromPoints([
    new THREE.Vector3(0, -18, -0.02),
    new THREE.Vector3(0, 18, -0.02),
  ]);
  group.add(
    new THREE.Line(
      vAxisGeo,
      new THREE.LineBasicMaterial({ color: 0x475569, transparent: true, opacity: 0.35, depthWrite: false }),
    ),
  );

  // Pozioma oś odniesienia
  const hAxisGeo = new THREE.BufferGeometry().setFromPoints([
    new THREE.Vector3(-24, 0, -0.02),
    new THREE.Vector3(24, 0, -0.02),
  ]);
  group.add(
    new THREE.Line(
      hAxisGeo,
      new THREE.LineBasicMaterial({ color: 0x334155, transparent: true, opacity: 0.35, depthWrite: false }),
    ),
  );

  // Dysk w przekroju Z = 0: połówka (lub całość) wrzeciona fioletowego torusa albo płaski odcinek y = 0
  if (state.showDisk) {
    if (state.diskShapeMode === 'flat') {
      const diskLineGeo = new THREE.BufferGeometry().setFromPoints([
        new THREE.Vector3(-SCENE_DISK_RADIUS, 0, 0.02),
        new THREE.Vector3(SCENE_DISK_RADIUS, 0, 0.02),
      ]);
      group.add(
        new THREE.Line(
          diskLineGeo,
          new THREE.LineBasicMaterial({ color: 0xfbbf24, transparent: true, opacity: 0.96, depthWrite: false }),
        ),
      );
      if (state.showDiskParallels) {
        [-1, 1].forEach((side) => {
          addDot(side * DISK_RADIUS_NORM, 0, 0.08, 0xfbbf24);
          addDot(side * ANTARCTIC_R_NORM, 0, 0.07, 0x818cf8);
          addDot(side * TROPIC_CAPRICORN_R_NORM, 0, 0.07, 0xfacc15);
          addDot(side * EQUATOR_R_NORM, 0, 0.06, 0xfb923c);
          addDot(side * TROPIC_CANCER_R_NORM, 0, 0.07, 0xfacc15);
          addDot(side * ARCTIC_R_NORM, 0, 0.07, 0x38bdf8);
        });
      }
    } else {
      const geom = resolvePurpleSpindleGeometry(state.circles, state.diskShapeMode);
      for (const side of [-1, 1] as const) {
        const pts = sampleRotatedSpindleArcHalf(geom, side, 64).map(
          (p) => new THREE.Vector3(p.x * SCENE_DISK_RADIUS, p.y * SCENE_DISK_RADIUS, 0.04),
        );
        group.add(
          new THREE.Line(
            new THREE.BufferGeometry().setFromPoints(pts),
            new THREE.LineBasicMaterial({ color: 0xfbbf24, transparent: true, opacity: 0.98, depthWrite: false }),
          ),
        );
      }

      const parallels = computeSpindleDiskParallels(
        geom,
        state.diskShapeMode,
        state.diskParallelMapping,
        state.showDiskParallels,
        state.showKerrGoldenPartitions,
      );

      for (const m of parallels.surfaceMarkers) {
        for (const side of m.xAbs > 1e-4 ? ([-1, 1] as const) : ([1] as const)) {
          addDot(side * m.xAbs, m.y, 0.075, m.color);
        }
      }

      for (const m of parallels.mapMarkers) {
        for (const side of m.xAbs > 1e-4 ? ([-1, 1] as const) : ([1] as const)) {
          addDot(side * m.xAbs, m.y, 0.052, m.color);
        }
      }
    }
  }

  // Potęgi φ na osi
  if (state.showPhiScale) {
    for (const m of PHI_AXIS_MARKERS) {
      if (m.x <= 1e-6) continue;
      [-1, 1].forEach((side) => {
        const xS = side * m.x * SCENE_DISK_RADIUS;
        const tickGeo = new THREE.BufferGeometry().setFromPoints([
          new THREE.Vector3(xS, -0.18, 0.01),
          new THREE.Vector3(xS, 0.18, 0.01),
        ]);
        group.add(
          new THREE.Line(
            tickGeo,
            new THREE.LineBasicMaterial({ color: m.color, transparent: true, opacity: 0.85, depthWrite: false }),
          ),
        );
      });
    }
  }

  // Okręgi przekroju wszystkich widocznych torusów
  for (const c of state.circles) {
    if (!c.visible) continue;
    const isSel = c.id === selectedCircleId;
    const mat = new THREE.LineBasicMaterial({
      color: isSel ? 0xffffff : c.wireColor,
      transparent: true,
      opacity: isSel ? 1.0 : 0.92,
      depthWrite: false,
    });
    const sides = c.xc > 1e-4 ? [-1, 1] : [1];
    const segs = 160;
    for (const side of sides) {
      const cx = side * c.xc * SCENE_DISK_RADIUS;
      const cy = c.yc * SCENE_DISK_RADIUS;
      const rad = c.r * SCENE_DISK_RADIUS;
      const pts: THREE.Vector3[] = [];
      for (let i = 0; i <= segs; i++) {
        const a = (i / segs) * Math.PI * 2;
        pts.push(new THREE.Vector3(cx + Math.cos(a) * rad, cy + Math.sin(a) * rad, 0.03));
      }
      group.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), mat));
      addDot(side * c.xc, c.yc, 0.055, isSel ? 0xffffff : c.wireColor);
    }
  }

  // Hiperbola i stożek asymptotyczny w płaszczyźnie Z = 0
  if (state.hyperboloid.visible) {
    const hCfg = state.hyperboloid;
    const maxY = Math.max(0.5, hCfg.heightNorm);
    const tanT = Math.tan((Math.max(5, Math.min(80, hCfg.halfConeDeg)) * Math.PI) / 180);
    const branchMat = new THREE.LineBasicMaterial({
      color: 0x22d3ee,
      transparent: true,
      opacity: 0.94,
      depthWrite: false,
    });
    for (const side of [-1, 1] as const) {
      const pts: THREE.Vector3[] = [];
      for (let j = 0; j <= 96; j++) {
        const y = -maxY + (j / 96) * 2 * maxY;
        const rho = evalHyperboloidRhoAtY(hCfg.waistR, hCfg.halfConeDeg, y);
        pts.push(new THREE.Vector3(side * rho * SCENE_DISK_RADIUS, y * SCENE_DISK_RADIUS, 0.035));
      }
      group.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), branchMat));
      addDot(side * hCfg.waistR, 0, 0.075, 0x22d3ee);
    }
    if (hCfg.showAsymptotes) {
      const asymR = maxY * tanT * SCENE_DISK_RADIUS;
      const asymY = maxY * SCENE_DISK_RADIUS;
      const asymGeo = new THREE.BufferGeometry().setFromPoints([
        new THREE.Vector3(-asymR, -asymY, 0.025),
        new THREE.Vector3(asymR, asymY, 0.025),
      ]);
      const asymGeo2 = new THREE.BufferGeometry().setFromPoints([
        new THREE.Vector3(asymR, -asymY, 0.025),
        new THREE.Vector3(-asymR, asymY, 0.025),
      ]);
      const asymMat = new THREE.LineBasicMaterial({
        color: 0xfbbf24,
        transparent: true,
        opacity: 0.62,
        depthWrite: false,
      });
      group.add(new THREE.Line(asymGeo, asymMat));
      group.add(new THREE.Line(asymGeo2, asymMat));
    }
    if (hCfg.showInnerFunnel) {
      const innerTan = Math.tan((WHEELER_INNER_FUNNEL_HALF_DEG * Math.PI) / 180);
      const ir = maxY * innerTan * SCENE_DISK_RADIUS;
      const iy = maxY * SCENE_DISK_RADIUS;
      const innerMat = new THREE.LineBasicMaterial({
        color: 0x38bdf8,
        transparent: true,
        opacity: 0.55,
        depthWrite: false,
      });
      group.add(
        new THREE.Line(
          new THREE.BufferGeometry().setFromPoints([
            new THREE.Vector3(-ir, -iy, 0.02),
            new THREE.Vector3(ir, iy, 0.02),
          ]),
          innerMat,
        ),
      );
      group.add(
        new THREE.Line(
          new THREE.BufferGeometry().setFromPoints([
            new THREE.Vector3(ir, -iy, 0.02),
            new THREE.Vector3(-ir, iy, 0.02),
          ]),
          innerMat,
        ),
      );
    }
  }

  // Elipsy horyzontów Kerra
  const addEllipse = (A: number, b: number, color: number, opacity: number) => {
    const pts: THREE.Vector3[] = [];
    const segs = 180;
    for (let i = 0; i <= segs; i++) {
      const a = (i / segs) * Math.PI * 2;
      pts.push(new THREE.Vector3(Math.cos(a) * A * SCENE_DISK_RADIUS, Math.sin(a) * b * SCENE_DISK_RADIUS, 0.02));
    }
    group.add(
      new THREE.Line(
        new THREE.BufferGeometry().setFromPoints(pts),
        new THREE.LineBasicMaterial({ color, transparent: true, opacity, depthWrite: false }),
      ),
    );
    addDot(0, b, 0.075, color);
    addDot(0, -b, 0.075, color);
    addDot(A, 0, 0.075, color);
    addDot(-A, 0, 0.075, color);
  };

  if (state.showInnerHorizon) {
    const teal = state.circles.find((c) => c.role === 'middle-teal' && c.visible);
    const h = computeKerrHorizonForCircle(teal, state.innerHorizonKerrLock, state.innerHorizonCustomA);
    if (h) addEllipse(h.A, h.b, 0xe2e8f0, 0.92);
  }
  if (state.showOuterHorizon) {
    const purple = state.circles.find((c) => c.role === 'outer-purple' && c.visible);
    const h = computeKerrHorizonForCircle(purple, true);
    if (h) addEllipse(h.A, h.b, 0x38bdf8, 0.85);
  }

  return group;
}

function buildStarfield(): THREE.Points {
  const count = 720;
  const positions = new Float32Array(count * 3);
  let seed = 42191;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
  for (let i = 0; i < count; i++) {
    const rad = 70 + rand() * 85;
    const theta = rand() * Math.PI * 2;
    const phi = Math.acos(2 * rand() - 1);
    positions[i * 3] = rad * Math.sin(phi) * Math.cos(theta);
    positions[i * 3 + 1] = rad * Math.cos(phi);
    positions[i * 3 + 2] = rad * Math.sin(phi) * Math.sin(theta);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  const mat = new THREE.PointsMaterial({
    color: 0xcbd5e1,
    size: 0.34,
    transparent: true,
    opacity: 0.5,
    depthWrite: false,
  });
  return new THREE.Points(geo, mat);
}

export const DoubleTorus3DViewport: React.FC<DoubleTorus3DViewportProps> = ({
  state,
  viewportMode,
  selectedCircleId,
  autoRotate,
  cameraCommand,
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const autoRotateRef = useRef(autoRotate);
  autoRotateRef.current = autoRotate;
  const viewportModeRef = useRef<Viewport3DMode>(viewportMode);
  viewportModeRef.current = viewportMode;

  const sceneRefs = useRef<{
    scene: THREE.Scene;
    renderer: THREE.WebGLRenderer;
    perspCamera: THREE.PerspectiveCamera;
    orthoCamera: THREE.OrthographicCamera;
    controls: OrbitControls;
    main3DGroup: THREE.Group;
    sliceZ0Group: THREE.Group;
    stars: THREE.Points;
    orthoHalfHeight: number;
    updateOrthoFrustum: () => void;
  } | null>(null);

  // Inicjalizacja jednorazowa WebGL + kamer + kontrolek
  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const width = container.clientWidth || 800;
    const height = container.clientHeight || 600;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x04070d);

    const perspCamera = new THREE.PerspectiveCamera(44, width / height, 0.1, 420);
    perspCamera.position.set(0, 6.2, 34);

    const orthoCamera = new THREE.OrthographicCamera(-18, 18, 18, -18, 0.1, 420);
    orthoCamera.position.set(0, 0, 34);

    const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    renderer.setSize(width, height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    scene.add(new THREE.AmbientLight(0xffffff, 0.68));
    const dir1 = new THREE.DirectionalLight(0xffe4e6, 0.88);
    dir1.position.set(16, 24, 18);
    scene.add(dir1);
    const dir2 = new THREE.DirectionalLight(0xbfdbfe, 0.72);
    dir2.position.set(-16, -20, -14);
    scene.add(dir2);

    const main3DGroup = new THREE.Group();
    const sliceZ0Group = new THREE.Group();
    sliceZ0Group.visible = false;
    const stars = buildStarfield();
    scene.add(main3DGroup);
    scene.add(sliceZ0Group);
    scene.add(stars);

    const controls = new OrbitControls(perspCamera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.08;
    controls.minDistance = 4.5;
    controls.maxDistance = 95;
    controls.target.set(0, 0, 0);
    controls.update();

    let orthoHalfHeight = 14.5;

    const updateOrthoFrustum = () => {
      const w = container.clientWidth || 800;
      const h = container.clientHeight || 600;
      const aspect = w / Math.max(1, h);
      orthoCamera.left = -orthoHalfHeight * aspect;
      orthoCamera.right = orthoHalfHeight * aspect;
      orthoCamera.top = orthoHalfHeight;
      orthoCamera.bottom = -orthoHalfHeight;
      orthoCamera.updateProjectionMatrix();
    };
    updateOrthoFrustum();

    const onWheel = (e: WheelEvent) => {
      if (viewportModeRef.current === '3d') return;
      e.preventDefault();
      const factor = e.deltaY > 0 ? 1.09 : 0.92;
      orthoHalfHeight = Math.max(3.5, Math.min(34, orthoHalfHeight * factor));
      updateOrthoFrustum();
    };
    renderer.domElement.addEventListener('wheel', onWheel, { passive: false });

    sceneRefs.current = {
      scene,
      renderer,
      perspCamera,
      orthoCamera,
      controls,
      main3DGroup,
      sliceZ0Group,
      stars,
      orthoHalfHeight,
      updateOrthoFrustum,
    };

    const resizeObserver = new ResizeObserver(() => {
      const w = container.clientWidth || 1;
      const h = container.clientHeight || 1;
      perspCamera.aspect = w / h;
      perspCamera.updateProjectionMatrix();
      updateOrthoFrustum();
      renderer.setSize(w, h);
    });
    resizeObserver.observe(container);

    let rafId = 0;
    let lastTs = 0;
    const animate = (ts: number) => {
      rafId = requestAnimationFrame(animate);
      const dt = lastTs ? Math.min(0.05, (ts - lastTs) / 1000) : 0.016;
      lastTs = ts;

      const mode = viewportModeRef.current;
      controls.autoRotate = mode === '3d' && autoRotateRef.current;
      controls.autoRotateSpeed = 0.85;
      if (mode === '3d') {
        controls.update();
        renderer.render(scene, perspCamera);
      } else {
        orthoCamera.position.set(0, 0, 38);
        orthoCamera.lookAt(0, 0, 0);
        void dt;
        renderer.render(scene, orthoCamera);
      }
    };
    rafId = requestAnimationFrame(animate);

    return () => {
      cancelAnimationFrame(rafId);
      resizeObserver.disconnect();
      renderer.domElement.removeEventListener('wheel', onWheel);
      controls.dispose();
      clearGroup(main3DGroup);
      clearGroup(sliceZ0Group);
      disposeObject3D(stars);
      renderer.dispose();
      sceneRefs.current = null;
    };
  }, []);

  // Przebudowa geometrii 3D i przekroju Z=0 przy zmianie stanu modelu
  useEffect(() => {
    const refs = sceneRefs.current;
    if (!refs) return;

    clearGroup(refs.main3DGroup);
    clearGroup(refs.sliceZ0Group);

    // Wszystkie widoczne okręgi jako bryły obrotowe 3D
    for (const circle of state.circles) {
      if (!circle.visible) continue;
      refs.main3DGroup.add(
        buildRevolutionCircle3D(
          circle,
          state.surfaceOpacity,
          state.wireOpacity,
          state.cutaway180,
          circle.id === selectedCircleId,
        ),
      );
    }

    // Hiperboloida obrotowa (Wheeler / Kerr–Kepler / Ekliptyka)
    if (state.hyperboloid.visible) {
      refs.main3DGroup.add(buildHyperboloid3D(state.hyperboloid, state.wireOpacity, state.cutaway180));
    }

    // Dysk Ziemi (wklęsła połówka wrzeciona fioletowego torusa lub płaski dysk porównawczy)
    if (state.showDisk) {
      refs.main3DGroup.add(buildDiskGroup3D(state));
    }

    // Wewnętrzny horyzont Kerra
    if (state.showInnerHorizon) {
      const teal = state.circles.find((c) => c.role === 'middle-teal' && c.visible);
      const h = computeKerrHorizonForCircle(teal, state.innerHorizonKerrLock, state.innerHorizonCustomA);
      if (h) {
        refs.main3DGroup.add(
          buildOblateSpheroid3D(h.A, h.b, 0xe2e8f0, 0x94a3b8, state.wireOpacity, state.cutaway180),
        );
      }
    }

    // Zewnętrzny horyzont Kerra
    if (state.showOuterHorizon) {
      const purple = state.circles.find((c) => c.role === 'outer-purple' && c.visible);
      const h = computeKerrHorizonForCircle(purple, true);
      if (h) {
        refs.main3DGroup.add(
          buildOblateSpheroid3D(h.A, h.b, 0x7dd3fc, 0x38bdf8, state.wireOpacity, state.cutaway180),
        );
      }
    }

    // Czysty przekrój Z = 0
    const slice = buildSliceZ0Group(state, selectedCircleId);
    refs.sliceZ0Group.add(slice);

    refs.stars.visible = state.showStars && viewportMode !== 'slice-z0';
    refs.main3DGroup.visible = viewportMode !== 'slice-z0';
    refs.sliceZ0Group.visible = viewportMode === 'slice-z0';
  }, [state, viewportMode, selectedCircleId]);

  // Obsługa szybkich komend kamery
  useEffect(() => {
    const refs = sceneRefs.current;
    if (!refs || !cameraCommand) return;
    const { perspCamera, controls } = refs;
    controls.target.set(0, 0, 0);
    if (cameraCommand.preset === 'full') {
      perspCamera.position.set(0, 6.2, 34);
    } else if (cameraCommand.preset === 'side') {
      perspCamera.position.set(0, 0.01, 34);
    } else if (cameraCommand.preset === 'top') {
      perspCamera.position.set(0, 36, 0.01);
    } else if (cameraCommand.preset === 'core') {
      perspCamera.position.set(0, 2.2, 13.5);
    }
    controls.update();
  }, [cameraCommand]);

  return (
    <div
      ref={mountRef}
      data-testid="double-torus-3d-canvas"
      className="w-full h-full relative bg-[#04070d] touch-none"
    />
  );
};
