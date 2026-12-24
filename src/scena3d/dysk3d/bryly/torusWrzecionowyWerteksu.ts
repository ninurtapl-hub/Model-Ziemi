import * as THREE from 'three';
import { buildHornTorusAssembly } from '../pomocnikiTrzyD';
import {
  ORTHO_HORN_MAJOR_R,
  ORTHO_SPINDLE_VX_MAJOR_R,
  ORTHO_SPINDLE_VX_PINCH_Y,
  ORTHO_SPINDLE_VX_TUBE_R,
} from './staleBryl';

/**
 * Buduje Bryłę II (VX–AVX — Vertex = Vortex): Torus Wrzecionowy ze Złotego Podziału (4,7516 × 9,0016, R_out = 13,7533)
 * z pracującym dynamicznie wewnętrznym wrzecionem („cytryną” przechodzącą przez cały Równik 4,25),
 * dwustożkowym rdzeniem Policha–Page'a i przeciwbieżnymi włóknami dielektrycznymi pochylanymi zgodnie z tiltQuat!
 */
export function buildEquatorialLemonSpindleTorusAssembly(
  centerXZ: THREE.Vector3,
  rotY: number,
  opacityScale = 1.0,
  tiltQuat?: THREE.Quaternion
): THREE.Group {
  const group = new THREE.Group();
  group.position.set(centerXZ.x, 0, centerXZ.z);
  if (tiltQuat) {
    group.quaternion.copy(tiltQuat);
  }

  const localOrigin = new THREE.Vector3(0, 0, 0);
  group.add(
    buildHornTorusAssembly({
      centerXZ: localOrigin,
      rotY,
      majorR: ORTHO_SPINDLE_VX_MAJOR_R,
      tubeRX: ORTHO_SPINDLE_VX_TUBE_R,
      tubeRY: ORTHO_SPINDLE_VX_TUBE_R,
      uSegs: 84,
      vSegs: 56,
      meridianCount: 20,
      parallelCount: 12,
      shellColor: 0xf43f5e,
      gridColor: 0xfb7185,
      coreColor: 0xfda4af,
      shellOpacity: THREE.MathUtils.clamp(0.048 * opacityScale, 0.015, 0.35),
      gridOpacity: THREE.MathUtils.clamp(0.30 * opacityScale, 0.06, 0.75),
      showShell: false,
      shellMaterialMode: 'basic',
      coreStyle: 'none',
      vLineSteps: 64,
      uLineStepsFull: 108,
    })
  );

  // Wewnętrzne południki pracującego wrzeciona Werteksu („cytryny” ρ(y) ∈ [0, 4,25])
  const lemonCoords: number[] = [];
  const meridians = 18;
  const ySteps = 40;
  for (let m = 0; m < meridians; m++) {
    const az = (m / meridians) * Math.PI * 2 + rotY;
    const c = Math.cos(az);
    const s = Math.sin(az);
    for (let k = 0; k < ySteps; k++) {
      const y1 = -ORTHO_SPINDLE_VX_PINCH_Y + (2 * ORTHO_SPINDLE_VX_PINCH_Y * k) / ySteps;
      const y2 = -ORTHO_SPINDLE_VX_PINCH_Y + (2 * ORTHO_SPINDLE_VX_PINCH_Y * (k + 1)) / ySteps;
      const rho1 = Math.max(
        0,
        Math.sqrt(Math.max(0, ORTHO_SPINDLE_VX_TUBE_R ** 2 - y1 * y1)) - ORTHO_SPINDLE_VX_MAJOR_R
      );
      const rho2 = Math.max(
        0,
        Math.sqrt(Math.max(0, ORTHO_SPINDLE_VX_TUBE_R ** 2 - y2 * y2)) - ORTHO_SPINDLE_VX_MAJOR_R
      );
      lemonCoords.push(rho1 * c, y1, -rho1 * s, rho2 * c, y2, -rho2 * s);
    }
  }
  const lemonGeo = new THREE.BufferGeometry();
  lemonGeo.setAttribute('position', new THREE.Float32BufferAttribute(lemonCoords, 3));
  group.add(
    new THREE.LineSegments(
      lemonGeo,
      new THREE.LineBasicMaterial({
        color: 0xfda4af,
        transparent: true,
        opacity: THREE.MathUtils.clamp(0.46 * opacityScale, 0.1, 0.88),
        depthWrite: false,
      })
    )
  );

  // Równikowy pierścień talii cytryny Werteksu (ρ = 4,25)
  const eqPts: THREE.Vector3[] = [];
  for (let i = 0; i < 96; i++) {
    const a = (i / 96) * Math.PI * 2;
    eqPts.push(
      new THREE.Vector3(
        ORTHO_HORN_MAJOR_R * Math.cos(a),
        0.012,
        -ORTHO_HORN_MAJOR_R * Math.sin(a)
      )
    );
  }
  group.add(
    new THREE.LineLoop(
      new THREE.BufferGeometry().setFromPoints(eqPts),
      new THREE.LineBasicMaterial({
        color: 0xf43f5e,
        transparent: true,
        opacity: THREE.MathUtils.clamp(0.62 * opacityScale, 0.14, 0.9),
        depthWrite: false,
      })
    )
  );

  // Osiowy rdzeń podwójnego stożka topocentrycznego (Polich–Page: 1/3, 2/3, 1) wewnątrz cytryny Werteksu
  const yFocus = ORTHO_SPINDLE_VX_PINCH_Y;
  const coneGenerators: number[] = [];
  const coneSpokes = 12;
  for (let m = 0; m < coneSpokes; m++) {
    const az = (m / coneSpokes) * Math.PI * 2 + rotY;
    const c = Math.cos(az);
    const s = Math.sin(az);
    const rEq = ORTHO_HORN_MAJOR_R;
    coneGenerators.push(
      0, yFocus, 0,
      rEq * c, 0, -rEq * s,
      rEq * c, 0, -rEq * s,
      0, -yFocus, 0
    );
  }

  for (const frac of [1 / 3, 2 / 3]) {
    const rSlice = ORTHO_HORN_MAJOR_R * (1 - frac);
    const ySlice = yFocus * frac;
    for (const signY of [1, -1]) {
      const ringSegs = 48;
      for (let i = 0; i < ringSegs; i++) {
        const a0 = (i / ringSegs) * Math.PI * 2;
        const a1 = ((i + 1) / ringSegs) * Math.PI * 2;
        coneGenerators.push(
          rSlice * Math.cos(a0), signY * ySlice, -rSlice * Math.sin(a0),
          rSlice * Math.cos(a1), signY * ySlice, -rSlice * Math.sin(a1)
        );
      }
    }
  }

  const coneGeo = new THREE.BufferGeometry();
  coneGeo.setAttribute('position', new THREE.Float32BufferAttribute(coneGenerators, 3));
  group.add(
    new THREE.LineSegments(
      coneGeo,
      new THREE.LineBasicMaterial({
        color: 0xfda4af,
        transparent: true,
        opacity: THREE.MathUtils.clamp(0.26 * opacityScale, 0.06, 0.72),
        depthWrite: false,
      })
    )
  );

  // Podwójna przeciwbieżna nitka plazmowo-dielektryczna w kanale wrzeciona Werteksu (±yFocus)
  const filamentSteps = 72;
  for (const chirality of [1, -1]) {
    const filPts: THREE.Vector3[] = [];
    for (let k = 0; k <= filamentSteps; k++) {
      const u = k / filamentSteps;
      const y = -yFocus + 2 * yFocus * u;
      const env = Math.sin(u * Math.PI);
      const rFil = 0.24 * env;
      const phi = chirality * (u * Math.PI * 6) + rotY;
      filPts.push(new THREE.Vector3(rFil * Math.cos(phi), y, -rFil * Math.sin(phi)));
    }
    group.add(
      new THREE.Line(
        new THREE.BufferGeometry().setFromPoints(filPts),
        new THREE.LineBasicMaterial({
          color: chirality > 0 ? 0x38bdf8 : 0xf472b6,
          transparent: true,
          opacity: THREE.MathUtils.clamp(0.64 * opacityScale, 0.16, 0.92),
          depthWrite: false,
        })
      )
    );
  }

  for (const signY of [1, -1]) {
    const focusNode = new THREE.Mesh(
      new THREE.SphereGeometry(0.11, 14, 14),
      new THREE.MeshBasicMaterial({
        color: 0xfecdd3,
        transparent: true,
        opacity: THREE.MathUtils.clamp(0.92 * opacityScale, 0.3, 1.0),
      })
    );
    focusNode.position.set(0, signY * yFocus, 0);
    group.add(focusNode);
  }

  return group;
}
