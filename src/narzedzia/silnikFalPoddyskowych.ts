import * as THREE from 'three';
import * as Astronomy from 'astronomy-engine';
import { isDe440KernelReady } from '../astronomia/jadroDe440';
import {
  buildSpecTimeAndEarthFrame,
  reduceBodyAstrometricAtFrame,
} from '../astronomia/silnikEfemeryd';
import {
  OBLIQUITY_DEG,
  computeCompanionLoopAnglePhi,
  eclipticToEquatorialRaDeg,
  evalSunCompanionLoopPoint,
  getSunCorridorCoords,
} from './wysokosciLeja';
import { SUB_DISK_CORE_BASE_Y } from './slownikModelu';
import {
  ODW_PHI,
  ODW_PHI2,
  obliczOsieKlepsydryPodDyskiem,
  wzniesienieMisyApoloniuszaOdRantu,
} from './geometriaApoloniusza';

/**
 * Geometria dwumiskowego układu poddyskowego wokół centralnego Pulsara („Serca Ziemi”):
 *
 * 1) Centralny kroplowy rdzeń poddyskowy P3 („Serce Ziemi”, 7-letni cykl Priapusa ⯟):
 *    gładka bryła kroplowa sferoformy Legendre'a P3 (Rc = 0,55, eps3 = -0,066) ze strzałką pionowo w dół (-Y),
 *    osadzona symetrycznie w gardzieli pomiędzy dnem Górnej Misy Ziemi a wypukłym dnem Dolnej Misy
 *    (odstęp gardzieli R / φ⁴ ≈ 1,2401 jedn., czyli 2 920,15 km w każdą stronę) i połączona z oboma Oczami Bieguna
 *    górną i dolną szyjką klepsydry wirowej.
 * 2) Dwie bliskie misy z dennymi czapami bizmutowymi (bez żadnej osobnej pływającej opaski z bizmutu):
 *    diamagnetyczny bizmut spoczywa bezpośrednio w dennych czapach polarnych obu mis wokół Oka Północy i Oka Dolnej Misy
 *    (promień czapy bizmutowej R / φ⁴ ≈ 1,2401 jedn., czyli 2 920,15 km).
 * 3) Bieguny dipola poddyskowego Lilith (⚸) i Selena (⯝, 180° naprzeciw):
 *    dwa zwrócone na zewnątrz łuki biegunowe po bokach centralnego Pulsara oraz linie strumienia Hermite'a
 *    biegnące do pochylonej pętli r = 4,25 w przestrzeni między obiema misami.
 * 4) Poddyskowa rozeta węzłowa (4 pętle węzłów księżycowych o złotym zasięgu R_tip = (1/2 - 1/φ⁴)·R ≈ 3,0099 jedn.):
 *    - Pierwsza ósemka węzłowa (0° Węzeł Północny ☊ i 180° Węzeł Południowy ☋): dwa przelotowe kanały góra–dół przez
 *      4 poziome gniazda wirowe z zamkniętym obiegiem odwracającym kierunek co 173,31 doby.
 *    - Druga ósemka węzłowa (90° i 270°): wyprowadza symetrycznie 4 górne i 4 dolne łuki filarowe podpierające
 *      od środka Górną Misę oraz Dolną Misę w 4 punktach oporowych.
 * 5) Roczna epitrochoida Merkurego (3 pętle retrogradacji co ~120°) i rozeta Wenus wokół wędrującego Słońca
 *    w górnej komorze turkusowego torusa (R = 4,25).
 */

export const SUB_CORE_BASE_RADIUS = 0.55;
export const SUB_CORE_EPS3 = -0.12 * SUB_CORE_BASE_RADIUS; // -0,066 (R_góra = 0,88, R_dół = 0,22)
export const SUB_CORE_BASE_Y = SUB_DISK_CORE_BASE_Y;
export const SUB_CORE_PULSATION_AMP = 0.24;

/**
 * Pionowa oś skoku fazy synodycznej (±2,125 jedn.) rozpięta między Fortuną (⊗) a Punktem Ducha (⦶)
 * przez środek mostka fazowego na płaszczyźnie tarczy (y = 0):
 * Delta Y_faza(psi) = (8,50 / (3 * sqrt(3))) * sin(psi) * (1 - cos(psi))
 * Przyjmuje wartości:
 *   0,000 w Nowiu (0°),
 *  +2,125 w Trygonie rosnącym (120°),
 *   0,000 w Pełni (180°),
 *  -2,125 w Trygonie ubywającym (240°).
 */
export function computeSynodicPhaseJumpUnits(lunarPhaseAngleDeg: number): number {
  const psi = (lunarPhaseAngleDeg * Math.PI) / 180;
  return (8.5 / (3 * Math.sqrt(3))) * Math.sin(psi) * (1 - Math.cos(psi));
}

/**
 * Znormalizowany postęp fazy synodycznej między nowiem a pełnią: q_faza(psi) = (1 - cos(psi)) / 2 w przedziale [0, 1].
 */
export function computeSynodicPhaseProgressQ(lunarPhaseAngleDeg: number): number {
  const psi = (lunarPhaseAngleDeg * Math.PI) / 180;
  return 0.5 * (1 - Math.cos(psi));
}

/**
 * Znormalizowana amplituda pionowej osi skoku fazy synodycznej: u_faza(psi) w przedziale [-1, +1]
 * (szczyty ±1 w trygonach 120° i 240°, zbieżność 0 w nowiu i pełni).
 */
export function computeNormalizedSynodicJumpU(lunarPhaseAngleDeg: number): number {
  const psi = (lunarPhaseAngleDeg * Math.PI) / 180;
  return ((4 * Math.sqrt(3)) / 9) * Math.sin(psi) * (1 - Math.cos(psi));
}

/**
 * Impuls wyrównawczy w oknie zaćmienia (nów lub pełnia w granicach bramki Węzła)
 */
export function computeEclipseEqualizingImpulse(
  lunarPhaseAngleDeg: number,
  sunLonDeg: number,
  northNodeLonDeg: number
): {
  nodalGateChi: number;
  syzygyGate: number;
  impulseStrength: number;
  isActiveWindow: boolean;
} {
  const psi = (lunarPhaseAngleDeg * Math.PI) / 180;
  const sunNodeDelta = ((sunLonDeg - northNodeLonDeg) * Math.PI) / 180;

  const sigmaOmega = 0.28;
  const sinNode = Math.sin(sunNodeDelta);
  const nodalGateChi = Math.exp(-(sinNode * sinNode) / (sigmaOmega * sigmaOmega));

  const sigmaSyzygy = 0.25;
  const sinPsi = Math.sin(psi);
  const syzygyGate = Math.exp(-(sinPsi * sinPsi) / (sigmaSyzygy * sigmaSyzygy));

  const impulseStrength = nodalGateChi * syzygyGate;
  const isActiveWindow = impulseStrength > 0.18;

  return {
    nodalGateChi,
    syzygyGate,
    impulseStrength,
    isActiveWindow,
  };
}

/**
 * 7-letnia asymetryczna pulsacja pionowa rdzenia kroplowego sterowana fazą Priapusa (phi_7)
 */
export function computePriapus7YearVerticalOffset(
  priapusLonDeg: number,
  amplitude: number = SUB_CORE_PULSATION_AMP
): number {
  const phi7 = (priapusLonDeg * Math.PI) / 180;
  return -amplitude * (Math.cos(phi7) - 0.25 * Math.cos(2 * phi7));
}

/**
 * Tworzy gładką siatkę 3D sferoformy Legendre'a P3 (bryła kroplowa stałej szerokości z 3. harmoniką).
 */
export function createLegendreP3CoreGeometry(
  Rc: number = SUB_CORE_BASE_RADIUS,
  eps3: number = SUB_CORE_EPS3,
  alphaSegments: number = 48,
  phiSegments: number = 64
): THREE.BufferGeometry {
  const positions: number[] = [];
  const normals: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let i = 0; i <= alphaSegments; i++) {
    const u = i / alphaSegments;
    const alpha = u * Math.PI;
    const cosA = Math.cos(alpha);
    const sinA = Math.sin(alpha);
    const sinA2 = sinA * sinA;
    const sinA4 = sinA2 * sinA2;

    const rho = (Rc - 5 * eps3 * cosA * cosA * cosA) * sinA;
    const yLoc = Rc * cosA - 5 * eps3 * sinA4 + 2.5 * eps3 * sinA2 + eps3;

    for (let j = 0; j <= phiSegments; j++) {
      const v = j / phiSegments;
      const phi = v * Math.PI * 2;
      const cosP = Math.cos(phi);
      const sinP = Math.sin(phi);

      const x = rho * cosP;
      const z = -rho * sinP;

      positions.push(x, yLoc, z);
      normals.push(sinA * cosP, cosA, -sinA * sinP);
      uvs.push(v, 1 - u);
    }
  }

  const stride = phiSegments + 1;
  for (let i = 0; i < alphaSegments; i++) {
    for (let j = 0; j < phiSegments; j++) {
      const a = i * stride + j;
      const b = (i + 1) * stride + j;
      const c = (i + 1) * stride + (j + 1);
      const d = i * stride + (j + 1);

      indices.push(a, b, d);
      indices.push(b, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setIndex(indices);
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  return geo;
}

/**
 * Buduje siatkę południków i równoleżników na powierzchni rdzenia kroplowego P3.
 */
export function createLegendreP3WireframePoints(
  Rc: number = SUB_CORE_BASE_RADIUS,
  eps3: number = SUB_CORE_EPS3,
  meridianCount: number = 6,
  parallelAlphas: number[] = [0.22 * Math.PI, 0.45 * Math.PI, 0.68 * Math.PI, 0.85 * Math.PI]
): THREE.BufferGeometry {
  const segs: number[] = [];
  const evalPt = (alpha: number, phi: number): [number, number, number] => {
    const cosA = Math.cos(alpha);
    const sinA = Math.sin(alpha);
    const sinA2 = sinA * sinA;
    const rho = (Rc - 5 * eps3 * cosA * cosA * cosA) * sinA * 1.008;
    const yLoc = (Rc * cosA - 5 * eps3 * sinA2 * sinA2 + 2.5 * eps3 * sinA2 + eps3) * 1.008;
    return [rho * Math.cos(phi), yLoc, -rho * Math.sin(phi)];
  };

  const aSteps = 36;
  for (let m = 0; m < meridianCount; m++) {
    const phi = (m / meridianCount) * Math.PI * 2;
    for (let s = 0; s < aSteps; s++) {
      const a0 = (s / aSteps) * Math.PI;
      const a1 = ((s + 1) / aSteps) * Math.PI;
      const p0 = evalPt(a0, phi);
      const p1 = evalPt(a1, phi);
      segs.push(p0[0], p0[1], p0[2], p1[0], p1[1], p1[2]);
    }
  }

  const pSteps = 48;
  for (const alpha of parallelAlphas) {
    for (let s = 0; s < pSteps; s++) {
      const p0 = evalPt(alpha, (s / pSteps) * Math.PI * 2);
      const p1 = evalPt(alpha, ((s + 1) / pSteps) * Math.PI * 2);
      segs.push(p0[0], p0[1], p0[2], p1[0], p1[1], p1[2]);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(segs, 3));
  return geo;
}

/**
 * Gładka linia strumienia Hermite'a bez załamań
 */
export function buildHermiteStreamlinePoints(
  pointA: THREE.Vector3,
  pointB: THREE.Vector3,
  tangentA: THREE.Vector3,
  tangentB: THREE.Vector3,
  synodicPhaseRad: number = 0,
  segments: number = 44,
  kappaEl: number = 0.85,
  vortexAmpFrac: number = 0.055
): THREE.Vector3[] {
  const chord = pointB.clone().sub(pointA);
  const dist = chord.length();
  if (dist < 1e-5) {
    return [pointA.clone(), pointB.clone()];
  }

  const chordDir = chord.clone().divideScalar(dist);
  const tA = tangentA.lengthSq() > 1e-6 ? tangentA.clone().normalize() : chordDir.clone();
  const tB = tangentB.lengthSq() > 1e-6 ? tangentB.clone().normalize() : chordDir.clone();

  const upRef = Math.abs(chordDir.y) < 0.92 ? new THREE.Vector3(0, 1, 0) : new THREE.Vector3(1, 0, 0);
  const e1 = new THREE.Vector3().crossVectors(chordDir, upRef).normalize();
  const e2 = new THREE.Vector3().crossVectors(chordDir, e1).normalize();

  const Lug = kappaEl * dist;
  const Awir = vortexAmpFrac * dist;

  const pts: THREE.Vector3[] = [];
  for (let i = 0; i <= segments; i++) {
    const s = i / segments;
    const halfPiS = 0.5 * Math.PI * s;
    const piS = Math.PI * s;

    const cosHalf = Math.cos(halfPiS);
    const sinHalf = Math.sin(halfPiS);
    const sinPi = Math.sin(piS);

    const h00 = cosHalf * cosHalf;
    const h01 = sinHalf * sinHalf;
    const psi10 = (sinPi * h00) / Math.PI;
    const psi11 = -(sinPi * h01) / Math.PI;

    const p = new THREE.Vector3()
      .addScaledVector(pointA, h00)
      .addScaledVector(pointB, h01)
      .addScaledVector(tA, Lug * psi10)
      .addScaledVector(tB, Lug * psi11);

    if (Awir > 0) {
      const env = sinPi * sinPi;
      const phase = 2 * Math.PI * s + synodicPhaseRad;
      p.addScaledVector(e1, Awir * env * Math.cos(phase));
      p.addScaledVector(e2, Awir * env * Math.sin(phase));
    }

    pts.push(p);
  }

  return pts;
}

/**
 * Pomocnicza funkcja budująca gładką rurkę 3D ze strzałkami kierunkowymi
 */
export function createStreamlineTubeWithArrows(
  points: THREE.Vector3[],
  tubeRadius: number,
  colorHex: number,
  opacity: number,
  arrowFractions: number[] = [0.54]
): THREE.Group {
  const group = new THREE.Group();
  if (points.length < 2) return group;

  const curve = new THREE.CatmullRomCurve3(points);
  const tubeGeo = new THREE.TubeGeometry(curve, Math.max(24, points.length), tubeRadius, 10, false);
  const tubeMesh = new THREE.Mesh(
    tubeGeo,
    new THREE.MeshBasicMaterial({
      color: colorHex,
      transparent: true,
      opacity,
      depthWrite: false,
    })
  );
  group.add(tubeMesh);

  for (const frac of arrowFractions) {
    const clampedF = THREE.MathUtils.clamp(frac, 0.08, 0.92);
    const pos = curve.getPointAt(clampedF);
    const tan = curve.getTangentAt(clampedF).normalize();
    const cone = new THREE.Mesh(
      new THREE.ConeGeometry(tubeRadius * 3.3, tubeRadius * 11.5, 14),
      new THREE.MeshBasicMaterial({
        color: colorHex,
        transparent: true,
        opacity: Math.min(1, opacity + 0.14),
      })
    );
    cone.position.copy(pos);
    cone.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), tan);
    group.add(cone);
  }

  return group;
}

/**
 * Delikatna, gładka szyjka klepsydry wirowej łącząca szczyt kroplowego Serca Ziemi
 * z Otwartym Okiem Bieguna Północnego (zamiast cienkiej przerywanej kreski).
 * Kończy się ściśle pod powierzchnią otworu bieguna (y <= -0,035), nic nie wystaje nad dysk!
 */
export function buildVortexHourglassNeck3D(
  topSocketWorld: THREE.Vector3,
  diskCenterOrigin: THREE.Vector3,
  holeRadius: number = 0.15,
  spinAngleRad: number = 0,
  isSelected: boolean = false
): THREE.Group {
  const group = new THREE.Group();
  const yBottom = topSocketWorld.y - 0.06;
  const yTop = Math.min(diskCenterOrigin.y - 0.038, -0.038);
  if (yTop <= yBottom + 0.08) return group;

  const spanY = yTop - yBottom;
  const rCrown = 0.29;
  const rWaist = Math.max(0.068, holeRadius * 0.56);
  const rEye = Math.max(0.115, holeRadius * 0.92);

  const evalNeckRadius = (u: number): number => {
    // u = 0 na czaszy Serca, u = 1 w Otwartym Oku Północy, gładkie przewężenie klepsydry w u ≈ 0,62
    const waistProfile = Math.pow(u - 0.62, 2);
    const base =
      rWaist +
      (rCrown - rWaist) * Math.pow(1 - u, 2.3) +
      (rEye - rWaist) * Math.pow(u, 3.2) * (waistProfile / 0.1444 + 0.35);
    return THREE.MathUtils.clamp(base, rWaist, rCrown * 1.05);
  };

  const steps = 32;
  const lathePts: THREE.Vector2[] = [];
  for (let i = 0; i <= steps; i++) {
    const u = i / steps;
    lathePts.push(new THREE.Vector2(evalNeckRadius(u), yBottom + u * spanY));
  }

  const neckGeo = new THREE.LatheGeometry(lathePts, 40);
  const neckMesh = new THREE.Mesh(
    neckGeo,
    new THREE.MeshPhysicalMaterial({
      color: 0xcbd5e1,
      emissive: isSelected ? 0x38bdf8 : 0x1e293b,
      emissiveIntensity: isSelected ? 0.52 : 0.28,
      metalness: 0.45,
      roughness: 0.22,
      transparent: true,
      opacity: isSelected ? 0.34 : 0.22,
      side: THREE.DoubleSide,
      depthWrite: false,
    })
  );
  neckMesh.position.set(diskCenterOrigin.x, 0, diskCenterOrigin.z);
  group.add(neckMesh);

  // 4 subtelne spiralne włókna wirowe oplatające szyjkę klepsydry
  const strandCount = 4;
  for (let k = 0; k < strandCount; k++) {
    const basePhi = spinAngleRad + (k * Math.PI * 2) / strandCount;
    const strandPts: THREE.Vector3[] = [];
    for (let i = 0; i <= steps; i++) {
      const u = i / steps;
      const r = evalNeckRadius(u) * 1.015;
      const phi = basePhi + u * Math.PI * 1.65;
      strandPts.push(
        new THREE.Vector3(
          diskCenterOrigin.x + r * Math.cos(phi),
          yBottom + u * spanY,
          diskCenterOrigin.z - r * Math.sin(phi)
        )
      );
    }
    group.add(
      new THREE.Line(
        new THREE.BufferGeometry().setFromPoints(strandPts),
        new THREE.LineBasicMaterial({
          color: k % 2 === 0 ? 0xbae6fd : 0xfda4af,
          transparent: true,
          opacity: isSelected ? 0.72 : 0.46,
          depthWrite: false,
        })
      )
    );
  }

  // Poziomy pierścień kołnierza tuż pod Otwartym Okiem Bieguna Północnego
  const eyeCollar = new THREE.Mesh(
    new THREE.TorusGeometry(rEye, 0.015, 12, 40).rotateX(Math.PI / 2),
    new THREE.MeshBasicMaterial({
      color: 0xe2e8f0,
      transparent: true,
      opacity: 0.68,
      depthWrite: false,
    })
  );
  eyeCollar.position.set(diskCenterOrigin.x, yTop, diskCenterOrigin.z);
  group.add(eyeCollar);

  return group;
}

/**
 * Symetryczna dolna szyjka klepsydry wirowej łącząca dolny koniuszek centralnego Pulsara
 * z Otwartym Okiem Dolnej Misy z bizmutem.
 */
export function zbudujDolnaSzyjkeKlepsydryWirowej3D(
  dolnyKoniuszekSwiat: THREE.Vector3,
  srodekDyskuXZ: THREE.Vector3,
  yOkoDolnejMisy: number,
  promienOtworu: number = 0.15,
  katObrotuRad: number = 0,
  czyZaznaczony: boolean = false
): THREE.Group {
  const grupa = new THREE.Group();
  const yGora = dolnyKoniuszekSwiat.y + 0.06;
  const yDol = yOkoDolnejMisy + 0.038;
  if (yGora <= yDol + 0.08) return grupa;

  const rozpietoscY = yGora - yDol;
  const rKorona = 0.25;
  const rTalia = Math.max(0.068, promienOtworu * 0.56);
  const rOko = Math.max(0.115, promienOtworu * 0.92);

  const obliczPromienSzyjki = (u: number): number => {
    // u = 0 w Oku Dolnej Misy, u = 1 przy dolnym koniuszku Serca Ziemi
    const odlegloscTalii = Math.pow(u - 0.38, 2);
    const baza =
      rTalia +
      (rKorona - rTalia) * Math.pow(u, 2.3) +
      (rOko - rTalia) * Math.pow(1 - u, 3.2) * (odlegloscTalii / 0.1444 + 0.35);
    return THREE.MathUtils.clamp(baza, rTalia, rKorona * 1.05);
  };

  const kroki = 32;
  const punktyObrotu: THREE.Vector2[] = [];
  for (let i = 0; i <= kroki; i++) {
    const u = i / kroki;
    punktyObrotu.push(new THREE.Vector2(obliczPromienSzyjki(u), yDol + u * rozpietoscY));
  }

  const siatkaSzyjki = new THREE.Mesh(
    new THREE.LatheGeometry(punktyObrotu, 40),
    new THREE.MeshPhysicalMaterial({
      color: 0xcbd5e1,
      emissive: czyZaznaczony ? 0x38bdf8 : 0x1e293b,
      emissiveIntensity: czyZaznaczony ? 0.52 : 0.28,
      metalness: 0.45,
      roughness: 0.22,
      transparent: true,
      opacity: czyZaznaczony ? 0.34 : 0.22,
      side: THREE.DoubleSide,
      depthWrite: false,
    })
  );
  siatkaSzyjki.position.set(srodekDyskuXZ.x, 0, srodekDyskuXZ.z);
  grupa.add(siatkaSzyjki);

  const liczbaWlokien = 4;
  for (let k = 0; k < liczbaWlokien; k++) {
    const fazaBazowa = katObrotuRad + (k * Math.PI * 2) / liczbaWlokien;
    const punktyWlokna: THREE.Vector3[] = [];
    for (let i = 0; i <= kroki; i++) {
      const u = i / kroki;
      const r = obliczPromienSzyjki(u) * 1.015;
      const phi = fazaBazowa - u * Math.PI * 1.65;
      punktyWlokna.push(
        new THREE.Vector3(
          srodekDyskuXZ.x + r * Math.cos(phi),
          yDol + u * rozpietoscY,
          srodekDyskuXZ.z - r * Math.sin(phi)
        )
      );
    }
    grupa.add(
      new THREE.Line(
        new THREE.BufferGeometry().setFromPoints(punktyWlokna),
        new THREE.LineBasicMaterial({
          color: k % 2 === 0 ? 0xbae6fd : 0xfda4af,
          transparent: true,
          opacity: czyZaznaczony ? 0.72 : 0.46,
          depthWrite: false,
        })
      )
    );
  }

  const kolnierzOkaDolnego = new THREE.Mesh(
    new THREE.TorusGeometry(rOko, 0.015, 12, 40).rotateX(Math.PI / 2),
    new THREE.MeshBasicMaterial({
      color: 0xe2e8f0,
      transparent: true,
      opacity: 0.68,
      depthWrite: false,
    })
  );
  kolnierzOkaDolnego.position.set(srodekDyskuXZ.x, yDol, srodekDyskuXZ.z);
  grupa.add(kolnierzOkaDolnego);

  return grupa;
}

/**
 * Buduje dwie denne czapy z diamagnetycznego bizmutu (na spodzie Górnej Misy oraz na szczycie Dolnej Misy,
 * w złotym promieniu gardzieli R / φ⁴ ≈ 1,2401 jedn. = 2 920,15 km) oraz bliską, odwróconą Dolną Misę
 * ustawioną symetrycznie po drugiej stronie centralnego Pulsara (Serca Ziemi).
 */
export function zbudujDolnaMiseICzapyBizmutowe3D(opcje: {
  srodekDyskuXZ: THREE.Vector3;
  promienOtworu: number;
  promienDysku?: number;
  yPulsarBazowy: number;
  obliczYGornejMisy: (r: number) => number;
  czyZaznaczony?: boolean;
}): THREE.Group {
  const {
    srodekDyskuXZ,
    promienOtworu,
    promienDysku = 8.5,
    yPulsarBazowy,
    obliczYGornejMisy,
    czyZaznaczony = false,
  } = opcje;

  const grupaMis = new THREE.Group();
  const klepsydra = obliczOsieKlepsydryPodDyskiem(obliczYGornejMisy(promienOtworu), promienDysku);
  const promienCzapy = klepsydra.promienCzapyBizmutu;
  const obliczYDolnejMisy = (r: number): number => 2 * yPulsarBazowy - obliczYGornejMisy(r);

  const materialCzapyBizmutu = new THREE.MeshPhysicalMaterial({
    color: 0xdbeafe,
    emissive: 0x0369a1,
    emissiveIntensity: czyZaznaczony ? 0.46 : 0.26,
    metalness: 0.9,
    roughness: 0.18,
    iridescence: 0.85,
    iridescenceIOR: 1.4,
    transparent: true,
    opacity: czyZaznaczony ? 0.88 : 0.74,
    side: THREE.DoubleSide,
  });

  // 1. Górna denna czapa bizmutowa (bezpośrednio w dnie Górnej Misy wokół Oka Północy)
  const krokiCzapy = 20;
  const profilGornejCzapy: THREE.Vector2[] = [];
  const profilDolnejCzapy: THREE.Vector2[] = [];
  for (let i = 0; i <= krokiCzapy; i++) {
    const u = i / krokiCzapy;
    const r = promienOtworu + u * (promienCzapy - promienOtworu);
    profilGornejCzapy.push(new THREE.Vector2(r, obliczYGornejMisy(r) - 0.022));
    profilDolnejCzapy.push(new THREE.Vector2(r, obliczYDolnejMisy(r)));
  }

  const gornaCzapaMesh = new THREE.Mesh(
    new THREE.LatheGeometry(profilGornejCzapy, 64),
    materialCzapyBizmutu
  );
  gornaCzapaMesh.position.set(srodekDyskuXZ.x, 0, srodekDyskuXZ.z);

  const dolnaCzapaMesh = new THREE.Mesh(
    new THREE.LatheGeometry(profilDolnejCzapy, 64),
    materialCzapyBizmutu
  );
  dolnaCzapaMesh.position.set(srodekDyskuXZ.x, 0, srodekDyskuXZ.z);
  grupaMis.add(gornaCzapaMesh, dolnaCzapaMesh);

  // Tęczowe wargi graniczne obu czap bizmutowych na złotym promieniu gardzieli R / φ⁴
  const materialWargiBizmutu = new THREE.MeshBasicMaterial({
    color: 0x7dd3fc,
    transparent: true,
    opacity: czyZaznaczony ? 0.86 : 0.66,
  });
  const wargaGornejCzapy = new THREE.Mesh(
    new THREE.TorusGeometry(promienCzapy, 0.016, 12, 72).rotateX(Math.PI / 2),
    materialWargiBizmutu
  );
  wargaGornejCzapy.position.set(
    srodekDyskuXZ.x,
    obliczYGornejMisy(promienCzapy) - 0.022,
    srodekDyskuXZ.z
  );

  const wargaDolnejCzapy = new THREE.Mesh(
    new THREE.TorusGeometry(promienCzapy, 0.016, 12, 72).rotateX(Math.PI / 2),
    materialWargiBizmutu
  );
  wargaDolnejCzapy.position.set(
    srodekDyskuXZ.x,
    obliczYDolnejMisy(promienCzapy),
    srodekDyskuXZ.z
  );
  grupaMis.add(wargaGornejCzapy, wargaDolnejCzapy);

  // 2. Zewnętrzny płaszcz bliskiej Dolnej Misy (symetryczne odbicie Górnej Misy względem Pulsara)
  const krokiPlaszczu = 32;
  const profilDolnejMisy: THREE.Vector2[] = [];
  for (let i = 0; i <= krokiPlaszczu; i++) {
    const u = i / krokiPlaszczu;
    const r = promienCzapy + u * (promienDysku - promienCzapy);
    profilDolnejMisy.push(new THREE.Vector2(r, obliczYDolnejMisy(r)));
  }

  const plaszczDolnejMisy = new THREE.Mesh(
    new THREE.LatheGeometry(profilDolnejMisy, 72),
    new THREE.MeshStandardMaterial({
      color: 0x1e3a8a,
      emissive: 0x0c4a6e,
      emissiveIntensity: czyZaznaczony ? 0.34 : 0.2,
      roughness: 0.34,
      metalness: 0.26,
      transparent: true,
      opacity: czyZaznaczony ? 0.24 : 0.15,
      depthWrite: false,
      side: THREE.DoubleSide,
    })
  );
  plaszczDolnejMisy.position.set(srodekDyskuXZ.x, 0, srodekDyskuXZ.z);
  grupaMis.add(plaszczDolnejMisy);

  // 16 południków konstrukcyjnych Dolnej Misy
  const liczbaPoludnikow = 16;
  const odcinkiPoludnikow: number[] = [];
  for (let m = 0; m < liczbaPoludnikow; m++) {
    const kat = (m / liczbaPoludnikow) * Math.PI * 2;
    const cosK = Math.cos(kat);
    const sinK = Math.sin(kat);
    const podzialy = 18;
    for (let s = 0; s < podzialy; s++) {
      const r0 = promienOtworu + (s / podzialy) * (promienDysku - promienOtworu);
      const r1 = promienOtworu + ((s + 1) / podzialy) * (promienDysku - promienOtworu);
      odcinkiPoludnikow.push(
        srodekDyskuXZ.x + r0 * cosK,
        obliczYDolnejMisy(r0),
        srodekDyskuXZ.z - r0 * sinK,
        srodekDyskuXZ.x + r1 * cosK,
        obliczYDolnejMisy(r1),
        srodekDyskuXZ.z - r1 * sinK
      );
    }
  }
  const geoPoludnikow = new THREE.BufferGeometry();
  geoPoludnikow.setAttribute('position', new THREE.Float32BufferAttribute(odcinkiPoludnikow, 3));
  grupaMis.add(
    new THREE.LineSegments(
      geoPoludnikow,
      new THREE.LineBasicMaterial({
        color: 0x38bdf8,
        transparent: true,
        opacity: czyZaznaczony ? 0.42 : 0.24,
        depthWrite: false,
      })
    )
  );

  // Złote kręgi równoleżnikowe Dolnej Misy (Zwrotnik 1/φ², Równik 1/2, Zwrotnik 1/φ oraz Rant Dolnej Misy)
  const promienieKregow = [
    { r: promienDysku * ODW_PHI2, kolor: 0x7dd3fc, przezroczystosc: 0.34 },
    { r: promienDysku * 0.5, kolor: 0x38bdf8, przezroczystosc: 0.46 },
    { r: promienDysku * ODW_PHI, kolor: 0x7dd3fc, przezroczystosc: 0.34 },
    { r: promienDysku, kolor: 0xbae6fd, przezroczystosc: 0.56 },
  ];
  for (const krag of promienieKregow) {
    const punktyKregu: THREE.Vector3[] = [];
    const segKregu = 84;
    const yKregu = obliczYDolnejMisy(krag.r);
    for (let i = 0; i < segKregu; i++) {
      const a = (i / segKregu) * Math.PI * 2;
      punktyKregu.push(
        new THREE.Vector3(
          srodekDyskuXZ.x + krag.r * Math.cos(a),
          yKregu,
          srodekDyskuXZ.z - krag.r * Math.sin(a)
        )
      );
    }
    grupaMis.add(
      new THREE.LineLoop(
        new THREE.BufferGeometry().setFromPoints(punktyKregu),
        new THREE.LineBasicMaterial({
          color: krag.kolor,
          transparent: true,
          opacity: czyZaznaczony ? Math.min(0.85, krag.przezroczystosc + 0.16) : krag.przezroczystosc,
          depthWrite: false,
        })
      )
    );
  }

  return grupaMis;
}

/**
 * Trójwymiarowy łuk półksiężycowy zwrócony rogami na zewnątrz od centralnego rdzenia P3
 */
function createOutwardCrescentMesh(
  colorHex: number,
  emissiveHex: number,
  scale: number = 1.0
): THREE.Mesh {
  const rOuter = 0.68 * scale;
  const rInner = 0.56 * scale;
  const centerShift = 0.26 * scale; // przesunięcie wewnętrznego łuku na zewnątrz -> rogi otwierają się na zewnątrz (+X)
  const hornMaxAngle = 1.18;

  const shape = new THREE.Shape();
  const arcSteps = 36;

  // Łuk wklęsły (od strony rogów skierowanych na zewnątrz +X)
  for (let i = 0; i <= arcSteps; i++) {
    const t = -hornMaxAngle + (2 * hornMaxAngle * i) / arcSteps;
    const x = centerShift - rInner * Math.cos(t);
    const y = rInner * Math.sin(t);
    if (i === 0) shape.moveTo(x, y);
    else shape.lineTo(x, y);
  }

  // Łuk wypukły (grzbiet półksiężyca przylegający do kołnierza równikowego rdzenia P3)
  const startPt = new THREE.Vector2(
    centerShift - rInner * Math.cos(hornMaxAngle),
    -rInner * Math.sin(hornMaxAngle)
  );
  const endPt = new THREE.Vector2(
    centerShift - rInner * Math.cos(hornMaxAngle),
    rInner * Math.sin(hornMaxAngle)
  );
  const backShift = 0.06 * scale;
  const angTop = Math.atan2(endPt.y, endPt.x - backShift);
  const angBot = Math.atan2(startPt.y, startPt.x - backShift);

  for (let i = 1; i <= arcSteps; i++) {
    const u = i / arcSteps;
    // Przejście po łuku od górnego rogu przez grzbiet (-X) do dolnego rogu
    let delta = angBot - angTop;
    if (delta < 0) delta += Math.PI * 2;
    const a = angTop + delta * u;
    const x = backShift + Math.min(rOuter, Math.hypot(endPt.x - backShift, endPt.y)) * Math.cos(a);
    const y = Math.min(rOuter, Math.hypot(endPt.x - backShift, endPt.y)) * Math.sin(a);
    shape.lineTo(x, y);
  }
  shape.closePath();

  const extrudeGeo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.055 * scale,
    bevelEnabled: true,
    bevelThickness: 0.024 * scale,
    bevelSize: 0.022 * scale,
    bevelSegments: 4,
    curveSegments: 24,
  });
  extrudeGeo.center();
  extrudeGeo.rotateX(-Math.PI / 2);

  return new THREE.Mesh(
    extrudeGeo,
    new THREE.MeshStandardMaterial({
      color: colorHex,
      emissive: emissiveHex,
      emissiveIntensity: 0.42,
      metalness: 0.88,
      roughness: 0.2,
    })
  );
}

/**
 * Buduje jedną spiczastą pętlę poddyskowej rozety węzłowej przeplatającą się górą lub dołem przez pierścień diamagnetyczny (R = 1,68)
 * i zbiegającą się w ostry wierzchołek na promieniu R_tip = 2,95.
 */
function buildPointedEyeletPetalGroup(options: {
  centerXZ: THREE.Vector3;
  yBand: number;
  petalAngleCCW: number;
  rInnerCollar: number;
  rBand: number;
  rTip: number;
  overFirst: boolean;
  centerWeaveOffsetY: number;
  tubeRadius: number;
  material: THREE.Material;
}): { group: THREE.Group; tipWorld: THREE.Vector3 } {
  const {
    centerXZ,
    yBand,
    petalAngleCCW,
    rInnerCollar,
    rBand,
    rTip,
    overFirst,
    centerWeaveOffsetY,
    tubeRadius,
    material,
  } = options;

  const petalGroup = new THREE.Group();
  const weaveAmp = 0.115;
  const maxHalfAng = 0.36; // szerokość kątowa migdałowej pętli rozety

  const evalBranchPoints = (sideSign: 1 | -1, weaveSign: 1 | -1): THREE.Vector3[] => {
    const pts: THREE.Vector3[] = [];
    const segs = 36;
    for (let i = 0; i <= segs; i++) {
      const s = i / segs; // 0 przy kołnierzu rdzenia P3 -> 1 na ostrym wierzchołku pętli
      // Promień rośnie gładko od kołnierza rdzenia do wierzchołka R_tip
      const r = rInnerCollar + (rTip - rInnerCollar) * Math.sin(0.5 * Math.PI * s);
      // Kąt tworzy gładkie migdałowe wybrzuszenie i schodzi pod ostrym kątem do zera w szpicu (s = 1)
      const localDeltaAng =
        sideSign * maxHalfAng * Math.sin(Math.PI * Math.pow(s, 0.78)) * (1 - 0.18 * s);
      const ang = petalAngleCCW + localDeltaAng;

      // Przeplot nad (+weaveAmp) lub pod (-weaveAmp) Opaską z Bizmutu na promieniu r = rBand
      const distBand = (r - rBand) / 0.44;
      const bandWeaveY = weaveSign * weaveAmp * Math.exp(-(distBand * distBand));
      const innerWeaveY = centerWeaveOffsetY * Math.pow(1 - s, 2);

      const x = centerXZ.x + r * Math.cos(ang);
      const z = centerXZ.z - r * Math.sin(ang);
      const y = yBand + bandWeaveY + innerWeaveY;
      pts.push(new THREE.Vector3(x, y, z));
    }
    return pts;
  };

  const leftPts = evalBranchPoints(-1, overFirst ? 1 : -1);
  const rightPts = evalBranchPoints(1, overFirst ? -1 : 1);

  const leftCurve = new THREE.CatmullRomCurve3(leftPts);
  const rightCurve = new THREE.CatmullRomCurve3(rightPts);

  petalGroup.add(
    new THREE.Mesh(new THREE.TubeGeometry(leftCurve, 36, tubeRadius, 12, false), material),
    new THREE.Mesh(new THREE.TubeGeometry(rightCurve, 36, tubeRadius, 12, false), material)
  );

  // Stożkowy zwornik łączący oba ramiona w ostrym wierzchołku pętli rozety węzłowej
  const tipWorld = new THREE.Vector3(
    centerXZ.x + rTip * Math.cos(petalAngleCCW),
    yBand,
    centerXZ.z - rTip * Math.sin(petalAngleCCW)
  );
  const outDir = new THREE.Vector3(Math.cos(petalAngleCCW), 0, -Math.sin(petalAngleCCW));
  const finCone = new THREE.Mesh(
    new THREE.ConeGeometry(tubeRadius * 1.48, tubeRadius * 4.4, 14),
    material
  );
  finCone.position.copy(tipWorld).addScaledVector(outDir, tubeRadius * 0.9);
  finCone.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), outDir);
  petalGroup.add(finCone);

  return { group: petalGroup, tipWorld };
}

/**
 * Małe, poziome gniazdo wirowe równoległe do płaszczyzny dysku Ziemi (zero pionowych tarcz przebijających ocean!)
 */
function createHorizontalVortexSocket(
  position: THREE.Vector3,
  radius: number,
  colorHex: number,
  glowHex: number,
  isSurgeActive: boolean = false
): THREE.Group {
  const socket = new THREE.Group();
  socket.position.copy(position);

  const outerTorus = new THREE.Mesh(
    new THREE.TorusGeometry(radius, 0.024, 14, 44).rotateX(Math.PI / 2),
    new THREE.MeshStandardMaterial({
      color: colorHex,
      emissive: glowHex,
      emissiveIntensity: isSurgeActive ? 0.95 : 0.45,
      metalness: 0.85,
      roughness: 0.22,
    })
  );
  const innerSpiralRing = new THREE.Mesh(
    new THREE.RingGeometry(radius * 0.44, radius * 0.76, 36).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({
      color: glowHex,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: isSurgeActive ? 0.82 : 0.44,
      depthWrite: false,
    })
  );
  socket.add(outerTorus, innerSpiralRing);

  // Podczas okna zaćmienia dodajemy wyłącznie poziomy pierścień rozbłysku równoległy do dysku
  if (isSurgeActive) {
    const surgeHalo = new THREE.Mesh(
      new THREE.TorusGeometry(radius * 1.45, 0.018, 12, 48).rotateX(Math.PI / 2),
      new THREE.MeshBasicMaterial({
        color: glowHex,
        transparent: true,
        opacity: 0.78,
        depthWrite: false,
      })
    );
    socket.add(surgeHalo);
  }

  return socket;
}

/**
 * Buduje kompletny dwumiskowy układ poddyskowy wokół centralnego Pulsara (kroplowego rdzenia P3):
 * - Centralny kroplowy rdzeń P3 („Serce Ziemi”, 7-letni Priapus) + górna i dolna szyjka klepsydry wirowej do obu Oczu Bieguna,
 * - Dwie denne czapy bizmutowe (R / φ⁴) oraz bliska, odwrócona Dolna Misa symetrycznie pod Pulsarem (zamiast wycofanej opaski z bizmutu),
 * - Bieguny Lilith i Seleny w opozycji (180°) z łukami półksiężycowymi po bokach Pulsara i liniami strumienia Hermite'a,
 * - Poddyskowa rozeta węzłowa (4 pętle węzłów księżycowych) z zamkniętą cyrkulacją góra–dół oraz 4 górnymi i 4 dolnymi filarami
 *   podpierającymi Górną Misę i Dolną Misę.
 */
export function buildSubDiskNodalRosetteAndCore3D(options: {
  diskCenterXZ: THREE.Vector3;
  diskCenterOrigin: THREE.Vector3;
  holeRadius: number;
  diskUndersideY: number;
  subCoreCenter: THREE.Vector3;
  yPulsarBazowy?: number;
  obliczYGornejMisy?: (r: number) => number;
  lilithWorldPos: THREE.Vector3;
  selenaWorldPos: THREE.Vector3;
  northNodeWorldPos?: THREE.Vector3;
  southNodeWorldPos?: THREE.Vector3;
  upperSouthGatePos?: THREE.Vector3;
  priapusLonDeg: number;
  nodeAngleCCW: number;
  lunarPhaseAngleDeg: number;
  sunLonDeg: number;
  northNodeLonDeg: number;
  lilithLonDeg: number;
  moonLonDeg: number;
  showSubDiskEngine: boolean;
  isSelected: boolean;
}): {
  heartGroup: THREE.Group;
  structureGroup: THREE.Group;
  coreDropletMesh: THREE.Mesh;
  topSocketWorld: THREE.Vector3;
  bottomNoseWorld: THREE.Vector3;
} {
  const {
    diskCenterXZ,
    diskCenterOrigin,
    holeRadius,
    diskUndersideY,
    subCoreCenter,
    yPulsarBazowy,
    obliczYGornejMisy,
    lilithWorldPos,
    selenaWorldPos,
    northNodeWorldPos,
    southNodeWorldPos,
    upperSouthGatePos,
    priapusLonDeg,
    nodeAngleCCW,
    lunarPhaseAngleDeg,
    sunLonDeg,
    northNodeLonDeg,
    showSubDiskEngine,
    isSelected,
  } = options;

  const funkcjaYGornejMisy =
    obliczYGornejMisy ?? ((r: number): number => wzniesienieMisyApoloniuszaOdRantu(r, 8.5));
  const klepsydra = obliczOsieKlepsydryPodDyskiem(funkcjaYGornejMisy(holeRadius), 8.5);
  const poziomPulsaraBazowy = yPulsarBazowy ?? klepsydra.yPulsarCentralny;
  const yOkoDolnejMisy = 2 * poziomPulsaraBazowy - diskCenterOrigin.y;

  const heartGroup = new THREE.Group();
  heartGroup.position.copy(subCoreCenter);

  const structureGroup = new THREE.Group();

  const Rc = SUB_CORE_BASE_RADIUS;
  const eps3 = SUB_CORE_EPS3;
  const phi7Rad = (priapusLonDeg * Math.PI) / 180;
  const psiRad = (lunarPhaseAngleDeg * Math.PI) / 180;

  // Wektor dipola liczony wyłącznie z niezależnej pochylonej pętli Lilith–Selena
  const dipoleVec = selenaWorldPos.clone().sub(lilithWorldPos);
  const dipoleUnit =
    dipoleVec.lengthSq() > 1e-6 ? dipoleVec.clone().normalize() : new THREE.Vector3(1, 0, 0);
  const dipoleXZ = new THREE.Vector3(dipoleUnit.x, 0, dipoleUnit.z);
  if (dipoleXZ.lengthSq() < 1e-6) dipoleXZ.set(1, 0, 0);
  else dipoleXZ.normalize();

  // 1. ŻELAZNO-MAGNETYTOWE SERCE ZIEMI W CENTRUM (7-LETNI PRIAPUS)
  const dropletGeo = createLegendreP3CoreGeometry(Rc, eps3, 46, 60);
  const coreDropletMesh = new THREE.Mesh(
    dropletGeo,
    new THREE.MeshPhysicalMaterial({
      color: 0xcbd5e1,
      emissive: isSelected ? 0x38bdf8 : 0x1e293b,
      emissiveIntensity: isSelected ? 0.65 : 0.34,
      metalness: 0.84,
      roughness: 0.2,
      clearcoat: 0.85,
      clearcoatRoughness: 0.14,
      transparent: true,
      opacity: 0.96,
    })
  );
  coreDropletMesh.rotation.y = phi7Rad;
  heartGroup.add(coreDropletMesh);

  // Subtelna siatka południków magnetytowych obracająca się z 7-letnią fazą Priapusa
  const wireLines = new THREE.LineSegments(
    createLegendreP3WireframePoints(Rc, eps3, 6),
    new THREE.LineBasicMaterial({
      color: isSelected ? 0xffffff : 0x93c5fd,
      transparent: true,
      opacity: isSelected ? 0.78 : 0.38,
      depthWrite: false,
    })
  );
  wireLines.rotation.y = phi7Rad;
  heartGroup.add(wireLines);

  // Pierścień kołnierza równikowego wokół kroplowego rdzenia P3
  const equatorialCoreCollar = new THREE.Mesh(
    new THREE.TorusGeometry(0.585, 0.036, 18, 64).rotateX(Math.PI / 2),
    new THREE.MeshStandardMaterial({
      color: 0xf1f5f9,
      emissive: 0x334155,
      emissiveIntensity: 0.25,
      metalness: 0.94,
      roughness: 0.14,
    })
  );
  equatorialCoreCollar.position.y = -0.02;
  heartGroup.add(equatorialCoreCollar);

  // Prześwitujący pierścień kontrolny widoczny z góry przez dysk
  const subCoreXrayRing = new THREE.Mesh(
    new THREE.RingGeometry(0.55, 0.61, 48).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({
      color: 0xe2e8f0,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: isSelected ? 0.5 : 0.24,
      depthTest: false,
      depthWrite: false,
    })
  );
  subCoreXrayRing.renderOrder = 12;
  heartGroup.add(subCoreXrayRing);

  // Pionowa strzałka Priapusa skierowana w dół (-Y) pod koniuszkiem Serca
  const noseLocalY = -(Rc - eps3); // -0,616
  const arrowShaftLen = 0.34;
  const arrowShaft = new THREE.Mesh(
    new THREE.CylinderGeometry(0.026, 0.026, arrowShaftLen, 14),
    new THREE.MeshStandardMaterial({
      color: 0xf8fafc,
      emissive: 0x94a3b8,
      emissiveIntensity: 0.45,
      metalness: 0.85,
      roughness: 0.2,
    })
  );
  arrowShaft.position.set(0, noseLocalY - arrowShaftLen * 0.5, 0);

  const arrowConeLen = 0.22;
  const arrowCone = new THREE.Mesh(
    new THREE.ConeGeometry(0.096, arrowConeLen, 18),
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      emissive: 0xbae6fd,
      emissiveIntensity: 0.55,
      metalness: 0.85,
      roughness: 0.18,
    })
  );
  arrowCone.rotation.x = Math.PI;
  arrowCone.position.set(0, noseLocalY - arrowShaftLen - arrowConeLen * 0.45, 0);
  heartGroup.add(arrowShaft, arrowCone);

  const topSocketWorld = subCoreCenter.clone().add(new THREE.Vector3(0, Rc + eps3, 0));
  const bottomNoseWorld = subCoreCenter.clone().add(new THREE.Vector3(0, noseLocalY, 0));

  // 2. GÓRNA I DOLNA SZYJKA KLEPSYDRY WIROWEJ ŁĄCZĄCA CENTRALNY PULSAR Z OCZAMI OBU MIS
  structureGroup.add(
    buildVortexHourglassNeck3D(topSocketWorld, diskCenterOrigin, holeRadius, phi7Rad, isSelected),
    zbudujDolnaSzyjkeKlepsydryWirowej3D(
      bottomNoseWorld,
      diskCenterXZ,
      yOkoDolnejMisy,
      holeRadius,
      -phi7Rad,
      isSelected
    )
  );

  // 3. DWIE BLISKIE MISY Z DENNYMI CZAPAMI BIZMUTOWYMI (R / φ⁴) SYMETRYCZNIE WOKÓŁ CENTRALNEGO PULSARA
  const przesunieciePasaRozetyY = -0.14;
  const przesunieciePolksiezycowY = -0.08;
  const yBandWorld = subCoreCenter.y + przesunieciePasaRozetyY;
  if (showSubDiskEngine) {
    structureGroup.add(
      zbudujDolnaMiseICzapyBizmutowe3D({
        srodekDyskuXZ: diskCenterXZ,
        promienOtworu: holeRadius,
        promienDysku: 8.5,
        yPulsarBazowy: poziomPulsaraBazowy,
        obliczYGornejMisy: funkcjaYGornejMisy,
        czyZaznaczony: isSelected,
      })
    );
  }

  // 4. LILITH I SELENA W OPOZYCJI PO BOKACH SERCA (DWA ZWRÓCONE NA ZEWNĄTRZ PÓŁKSIĘŻYCE + FALUJĄCE WSTĘGI STRUMIENIA)
  const dipoleAngleY = Math.atan2(-dipoleXZ.z, dipoleXZ.x);

  // Półksiężyc Seleny (+dipoleXZ, strona wypychająca, błękitno-srebrzysty)
  const selCrescent = createOutwardCrescentMesh(0xe0f2fe, 0x0284c7, 1.0);
  selCrescent.position
    .copy(dipoleXZ)
    .multiplyScalar(0.98)
    .setY(przesunieciePolksiezycowY);
  selCrescent.rotation.y = dipoleAngleY;

  // Półksiężyc Lilith (-dipoleXZ, strona zasysająca, różowo-srebrzysty)
  const lilCrescent = createOutwardCrescentMesh(0xffe4e6, 0xbe123c, 1.0);
  lilCrescent.position
    .copy(dipoleXZ)
    .multiplyScalar(-0.98)
    .setY(przesunieciePolksiezycowY);
  lilCrescent.rotation.y = dipoleAngleY + Math.PI;

  heartGroup.add(selCrescent, lilCrescent);

  // Falujące wstęgi strumienia Hermite'a łączące Lilith i Selenę z półksiężycami przy Sercu
  const lilithHornAnchor = subCoreCenter
    .clone()
    .addScaledVector(dipoleXZ, -1.12)
    .add(new THREE.Vector3(0, przesunieciePolksiezycowY, 0));
  const selenaHornAnchor = subCoreCenter
    .clone()
    .addScaledVector(dipoleXZ, 1.12)
    .add(new THREE.Vector3(0, przesunieciePolksiezycowY, 0));

  const lilithTangent = new THREE.Vector3(-dipoleUnit.z, -0.32, dipoleUnit.x)
    .addScaledVector(dipoleUnit, 0.78)
    .normalize();
  const coreEntryTangent = dipoleUnit.clone().add(new THREE.Vector3(0, -0.22, 0)).normalize();

  const suckHermitePts = buildHermiteStreamlinePoints(
    lilithWorldPos,
    lilithHornAnchor,
    lilithTangent,
    coreEntryTangent,
    psiRad,
    42,
    0.84,
    0.06
  );
  structureGroup.add(
    createStreamlineTubeWithArrows(
      suckHermitePts,
      0.021,
      0xf43f5e,
      isSelected ? 0.96 : 0.86,
      [0.36, 0.74]
    )
  );

  const coreExitTangent = dipoleUnit.clone().add(new THREE.Vector3(0, 0.22, 0)).normalize();
  const selenaTangent = new THREE.Vector3(dipoleUnit.z, 0.32, -dipoleUnit.x)
    .addScaledVector(dipoleUnit, 0.78)
    .normalize();

  const pushHermitePts = buildHermiteStreamlinePoints(
    selenaHornAnchor,
    selenaWorldPos,
    coreExitTangent,
    selenaTangent,
    psiRad + Math.PI,
    42,
    0.84,
    0.06
  );
  structureGroup.add(
    createStreamlineTubeWithArrows(
      pushHermitePts,
      0.021,
      0x38bdf8,
      isSelected ? 0.96 : 0.86,
      [0.36, 0.74]
    )
  );

  // Delikatny prześwit linii strumienia dipola przy patrzeniu z góry
  const suckXray = new THREE.Line(
    new THREE.BufferGeometry().setFromPoints(suckHermitePts),
    new THREE.LineBasicMaterial({
      color: 0xf43f5e,
      transparent: true,
      opacity: isSelected ? 0.45 : 0.22,
      depthTest: false,
      depthWrite: false,
    })
  );
  suckXray.renderOrder = 12;
  const pushXray = new THREE.Line(
    new THREE.BufferGeometry().setFromPoints(pushHermitePts),
    new THREE.LineBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: isSelected ? 0.45 : 0.22,
      depthTest: false,
      depthWrite: false,
    })
  );
  pushXray.renderOrder = 12;
  structureGroup.add(suckXray, pushXray);

  // Niewielkie poziome obwódki na samych biegunach Lilith i Seleny (r = 0,24, bezpiecznie daleko od powierzchni dysku)
  const lilCollar = new THREE.Mesh(
    new THREE.TorusGeometry(0.24, 0.018, 12, 36).rotateX(Math.PI / 2),
    new THREE.MeshBasicMaterial({
      color: 0xf43f5e,
      transparent: true,
      opacity: 0.76,
    })
  );
  lilCollar.position.copy(lilithWorldPos);

  const selCollar = new THREE.Mesh(
    new THREE.TorusGeometry(0.24, 0.018, 12, 36).rotateX(Math.PI / 2),
    new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.76,
    })
  );
  selCollar.position.copy(selenaWorldPos);
  structureGroup.add(lilCollar, selCollar);

  // 5. PODDYSKOWA ROZETA WĘZŁOWA (4 PĘTLE WĘZŁÓW KSIĘŻYCOWYCH) Z 4 FILARAMI PODPIERAJĄCYMI SPÓD DYSKU I OBIEGIEM GÓRA–DÓŁ
  if (showSubDiskEngine) {
    const eclipseImp = computeEclipseEqualizingImpulse(
      lunarPhaseAngleDeg,
      sunLonDeg,
      northNodeLonDeg
    );
    const isEclipseSurge = eclipseImp.isActiveWindow;

    // Kierunek zamkniętej cyrkulacji góra–dół odwraca się co pół roku drakońskiego (173,31 doby),
    // gdy Słońce przechodzi przez oś Węzłów Księżycowych!
    const draconicDeltaRad = (((sunLonDeg - northNodeLonDeg) % 360) * Math.PI) / 180;
    const circulationSign: 1 | -1 = Math.sin(draconicDeltaRad) >= 0 ? 1 : -1;

    const knot1Mat = new THREE.MeshStandardMaterial({
      color: 0xfef08a,
      emissive: 0xb45309,
      emissiveIntensity: isEclipseSurge ? 0.68 : 0.34,
      metalness: 0.9,
      roughness: 0.18,
    });

    const knot2Mat = new THREE.MeshStandardMaterial({
      color: 0xe2e8f0,
      emissive: 0x0369a1,
      emissiveIntensity: 0.28,
      metalness: 0.92,
      roughness: 0.17,
    });

    const promienPrzeplotu = klepsydra.promienPrzeplotuRozety;
    const zasiegRozety = klepsydra.zasiegRozetyWezlowej;

    // ÓSEMKA WĘZŁOWA PIERWSZA (0° pod Węzłem Północnym ☊ oraz 180° pod Węzłem Południowym ☋)
    const petal0 = buildPointedEyeletPetalGroup({
      centerXZ: diskCenterXZ,
      yBand: yBandWorld,
      petalAngleCCW: nodeAngleCCW,
      rInnerCollar: 0.59,
      rBand: promienPrzeplotu,
      rTip: zasiegRozety,
      overFirst: true,
      centerWeaveOffsetY: 0.042,
      tubeRadius: 0.036,
      material: knot1Mat,
    });
    const petal180 = buildPointedEyeletPetalGroup({
      centerXZ: diskCenterXZ,
      yBand: yBandWorld,
      petalAngleCCW: nodeAngleCCW + Math.PI,
      rInnerCollar: 0.59,
      rBand: promienPrzeplotu,
      rTip: zasiegRozety,
      overFirst: true,
      centerWeaveOffsetY: 0.042,
      tubeRadius: 0.036,
      material: knot1Mat,
    });
    structureGroup.add(petal0.group, petal180.group);

    // ÓSEMKA WĘZŁOWA DRUGA PROSTOPADŁA (90° i 270° względem osi Węzłów)
    const petal90 = buildPointedEyeletPetalGroup({
      centerXZ: diskCenterXZ,
      yBand: yBandWorld,
      petalAngleCCW: nodeAngleCCW + Math.PI * 0.5,
      rInnerCollar: 0.59,
      rBand: promienPrzeplotu,
      rTip: zasiegRozety,
      overFirst: false,
      centerWeaveOffsetY: -0.042,
      tubeRadius: 0.036,
      material: knot2Mat,
    });
    const petal270 = buildPointedEyeletPetalGroup({
      centerXZ: diskCenterXZ,
      yBand: yBandWorld,
      petalAngleCCW: nodeAngleCCW + Math.PI * 1.5,
      rInnerCollar: 0.59,
      rBand: promienPrzeplotu,
      rTip: zasiegRozety,
      overFirst: false,
      centerWeaveOffsetY: -0.042,
      tubeRadius: 0.036,
      material: knot2Mat,
    });
    structureGroup.add(petal90.group, petal270.group);

    // SYMETRYCZNE FILARY ROZPOROWE ŁĄCZĄCE ROZETĘ Z GÓRNĄ MISĄ ORAZ Z DOLNĄ MISĄ (4 punkty u góry i 4 punkty na dole)
    const pillarPadRadius = 3.15;
    const yGornaPodpora = Math.min(
      -0.14,
      obliczYGornejMisy ? obliczYGornejMisy(pillarPadRadius) - 0.045 : diskUndersideY - 0.045
    );
    const yDolnaPodpora = 2 * poziomPulsaraBazowy - funkcjaYGornejMisy(pillarPadRadius) + 0.045;
    const pillarOffsets = [Math.PI * 0.25, Math.PI * 0.75, Math.PI * 1.25, Math.PI * 1.75];

    for (let pIdx = 0; pIdx < 4; pIdx++) {
      const targetAng = nodeAngleCCW + pillarOffsets[pIdx];
      const rootOrigin = pIdx < 2 ? petal90.tipWorld : petal270.tipWorld;
      const padCenter = new THREE.Vector3(
        diskCenterXZ.x + pillarPadRadius * Math.cos(targetAng),
        yGornaPodpora,
        diskCenterXZ.z - pillarPadRadius * Math.sin(targetAng)
      );

      const archPts = buildHermiteStreamlinePoints(
        rootOrigin,
        padCenter,
        new THREE.Vector3(0, 0.9, 0),
        new THREE.Vector3(Math.cos(targetAng) * 0.25, 1, -Math.sin(targetAng) * 0.25).normalize(),
        0,
        28,
        0.68,
        0
      );
      const archCurve = new THREE.CatmullRomCurve3(archPts);
      const archMesh = new THREE.Mesh(
        new THREE.TubeGeometry(archCurve, 28, 0.026, 10, false),
        knot2Mat
      );
      structureGroup.add(archMesh);

      const bearingRing = new THREE.Mesh(
        new THREE.TorusGeometry(0.21, 0.022, 12, 36).rotateX(Math.PI / 2),
        knot2Mat
      );
      bearingRing.position.copy(padCenter);

      const bearingDisc = new THREE.Mesh(
        new THREE.CircleGeometry(0.19, 32).rotateX(-Math.PI / 2),
        new THREE.MeshBasicMaterial({
          color: 0x7dd3fc,
          side: THREE.DoubleSide,
          transparent: true,
          opacity: 0.34,
          depthWrite: false,
        })
      );
      bearingDisc.position.copy(padCenter).add(new THREE.Vector3(0, -0.004, 0));
      structureGroup.add(bearingRing, bearingDisc);

      // Dolny łuk filarowy opierający się symetrycznie o wewnętrzną ścianę Dolnej Misy
      const dolnaPodporaSrodek = new THREE.Vector3(
        diskCenterXZ.x + pillarPadRadius * Math.cos(targetAng),
        yDolnaPodpora,
        diskCenterXZ.z - pillarPadRadius * Math.sin(targetAng)
      );
      const punktyDolnegoLuku = buildHermiteStreamlinePoints(
        rootOrigin,
        dolnaPodporaSrodek,
        new THREE.Vector3(0, -0.9, 0),
        new THREE.Vector3(Math.cos(targetAng) * 0.25, -1, -Math.sin(targetAng) * 0.25).normalize(),
        0,
        28,
        0.68,
        0
      );
      const krzywaDolnegoLuku = new THREE.CatmullRomCurve3(punktyDolnegoLuku);
      const siatkaDolnegoLuku = new THREE.Mesh(
        new THREE.TubeGeometry(krzywaDolnegoLuku, 28, 0.024, 10, false),
        knot2Mat
      );
      const dolnyPierscienOporowy = new THREE.Mesh(
        new THREE.TorusGeometry(0.21, 0.02, 12, 36).rotateX(Math.PI / 2),
        knot2Mat
      );
      dolnyPierscienOporowy.position.copy(dolnaPodporaSrodek);
      structureGroup.add(siatkaDolnegoLuku, dolnyPierscienOporowy);
    }

    // ZAMKNIĘTA CYRKULACJA GÓRA–DÓŁ PRZEZ 4 POZIOME GNIAZDA WIROWE WĘZŁÓW (0° ☊ <-> 180° ☋)
    if (northNodeWorldPos && southNodeWorldPos) {
      const upperGate180 =
        upperSouthGatePos ??
        new THREE.Vector3(
          2 * diskCenterXZ.x - northNodeWorldPos.x,
          northNodeWorldPos.y,
          2 * diskCenterXZ.z - northNodeWorldPos.z
        );

      const surgeGlow = isEclipseSurge ? 0x38bdf8 : 0xfacc15;

      // 4 małe poziome gniazda wirowe równoległe do dysku: 2 na dole przy spiczastych oczkach 0° i 180°, 2 u góry w warstwie Księżyca
      structureGroup.add(
        createHorizontalVortexSocket(petal0.tipWorld, 0.21, 0xfef08a, surgeGlow, isEclipseSurge),
        createHorizontalVortexSocket(petal180.tipWorld, 0.21, 0xcbd5e1, surgeGlow, isEclipseSurge),
        createHorizontalVortexSocket(northNodeWorldPos, 0.23, 0xfef08a, 0x38bdf8, isEclipseSurge),
        createHorizontalVortexSocket(upperGate180, 0.21, 0xcbd5e1, 0xfbbf24, isEclipseSurge)
      );

      const nodalDirXZ = new THREE.Vector3(
        Math.cos(nodeAngleCCW),
        0,
        -Math.sin(nodeAngleCCW)
      ).normalize();
      const perpDirXZ = new THREE.Vector3(-nodalDirXZ.z, 0, nodalDirXZ.x).normalize();

      // Kanał przelotowy 0° (dolne spiczaste oczko 0° <-> górne gniazdo Węzła Północnego ☊)
      const ch0BottomToTop = buildHermiteStreamlinePoints(
        petal0.tipWorld,
        northNodeWorldPos,
        nodalDirXZ.clone().multiplyScalar(0.35).add(new THREE.Vector3(0, 1, 0)).normalize(),
        new THREE.Vector3(0, 1, 0),
        psiRad,
        34,
        0.65,
        0.022
      );
      const ch0Ordered =
        circulationSign === 1 ? ch0BottomToTop : [...ch0BottomToTop].reverse();

      // Kanał przelotowy 180° (górne gniazdo 180° -> dolny Węzeł Południowy ☋ -> dolne spiczaste oczko 180°)
      const ch180TopToMid = buildHermiteStreamlinePoints(
        upperGate180,
        southNodeWorldPos,
        new THREE.Vector3(0, -1, 0),
        new THREE.Vector3(0, -1, 0),
        psiRad + Math.PI,
        24,
        0.6,
        0.018
      );
      const ch180MidToBot = buildHermiteStreamlinePoints(
        southNodeWorldPos,
        petal180.tipWorld,
        new THREE.Vector3(0, -1, 0),
        nodalDirXZ.clone().multiplyScalar(0.55).add(new THREE.Vector3(0, -0.5, 0)).normalize(),
        psiRad + Math.PI,
        22,
        0.65,
        0.018
      );
      const ch180TopToBottom = [...ch180TopToMid, ...ch180MidToBot.slice(1)];
      const ch180Ordered =
        circulationSign === 1 ? ch180TopToBottom : [...ch180TopToBottom].reverse();

      // Górny łuk buforowy w warstwie Księżyca domykający obieg między gniazdem 0° (☊) a gniazdem 180° (☋)
      const upperArcRadius = 0.5 * (
        Math.hypot(northNodeWorldPos.x - diskCenterXZ.x, northNodeWorldPos.z - diskCenterXZ.z) +
        Math.hypot(upperGate180.x - diskCenterXZ.x, upperGate180.z - diskCenterXZ.z)
      );
      const buildUpperMoonHalfArc = (sideSign: 1 | -1): THREE.Vector3[] => {
        const arcPts: THREE.Vector3[] = [];
        const arcSteps = 40;
        for (let i = 0; i <= arcSteps; i++) {
          const u = i / arcSteps; // 0 (gniazdo 0°) -> 1 (gniazdo 180°)
          const a = u * Math.PI;
          const c = Math.cos(a);
          const s = Math.sin(a);
          const yInterp =
            northNodeWorldPos.y * (1 - u) +
            upperGate180.y * u +
            0.14 * Math.sin(Math.PI * u);
          const p = new THREE.Vector3(diskCenterXZ.x, yInterp, diskCenterXZ.z)
            .addScaledVector(nodalDirXZ, upperArcRadius * c)
            .addScaledVector(perpDirXZ, sideSign * upperArcRadius * s);
          arcPts.push(p);
        }
        return circulationSign === 1 ? arcPts : arcPts.reverse();
      };

      const upperArcA = buildUpperMoonHalfArc(1);
      const upperArcB = buildUpperMoonHalfArc(-1);

      // Dolne domknięcie powrotne ze spiczastych oczek 0° i 180° do Serca Ziemi
      const lowerLink180ToHeart = buildHermiteStreamlinePoints(
        petal180.tipWorld,
        bottomNoseWorld,
        nodalDirXZ.clone().add(new THREE.Vector3(0, 0.25, 0)).normalize(),
        new THREE.Vector3(0, 1, 0),
        psiRad,
        24,
        0.65,
        0.02
      );
      const lowerLinkHeartTo0 = buildHermiteStreamlinePoints(
        bottomNoseWorld,
        petal0.tipWorld,
        new THREE.Vector3(0, -0.35, 0).add(nodalDirXZ).normalize(),
        nodalDirXZ.clone().add(new THREE.Vector3(0, 0.2, 0)).normalize(),
        psiRad,
        24,
        0.65,
        0.02
      );

      const lower180Ordered =
        circulationSign === 1 ? lowerLink180ToHeart : [...lowerLink180ToHeart].reverse();
      const lower0Ordered =
        circulationSign === 1 ? lowerLinkHeartTo0 : [...lowerLinkHeartTo0].reverse();

      const upColor = circulationSign === 1 ? 0x38bdf8 : 0xfbbf24;
      const downColor = circulationSign === 1 ? 0xfbbf24 : 0x38bdf8;

      structureGroup.add(
        createStreamlineTubeWithArrows(ch0Ordered, 0.019, upColor, 0.86, [0.34, 0.72]),
        createStreamlineTubeWithArrows(ch180Ordered, 0.019, downColor, 0.86, [0.34, 0.72]),
        createStreamlineTubeWithArrows(upperArcA, 0.015, 0x7dd3fc, 0.68, [0.5]),
        createStreamlineTubeWithArrows(upperArcB, 0.015, 0xfde68a, 0.56, [0.5]),
        createStreamlineTubeWithArrows(lower180Ordered, 0.016, downColor, 0.72, [0.52]),
        createStreamlineTubeWithArrows(lower0Ordered, 0.016, upColor, 0.72, [0.52])
      );
    }
  } else if (northNodeWorldPos && southNodeWorldPos) {
    // Gdy warstwa splotu jest wyłączona, zostawiamy delikatną oś orientacyjną Węzłów
    const simpleNodalLine = new THREE.Line(
      new THREE.BufferGeometry().setFromPoints([
        southNodeWorldPos,
        diskCenterOrigin,
        northNodeWorldPos,
      ]),
      new THREE.LineDashedMaterial({
        color: 0xfde047,
        dashSize: 0.24,
        gapSize: 0.18,
        transparent: true,
        opacity: 0.52,
      })
    );
    simpleNodalLine.computeLineDistances();
    structureGroup.add(simpleNodalLine);
  }

  return {
    heartGroup,
    structureGroup,
    coreDropletMesh,
    topSocketWorld,
    bottomNoseWorld,
  };
}

interface CachedUpperCompanionEpitrochoid {
  cacheKey: string;
  mercuryLocalPts: THREE.Vector3[];
  venusLocalPts: THREE.Vector3[];
  mercuryLoopCusps: THREE.Vector3[];
}

let cachedUpperCompanionEpitrochoid: CachedUpperCompanionEpitrochoid | null = null;

/**
 * Roczna epitrochoida Merkurego (3 pętle retrogradacji co ~120°) i rozeta Wenus wokół Słońca
 * w górnym turkusowym torusie (R = 4,25).
 * Oblicza i rysuje przestrzenną wstęgę rocznego śladu (±182,625 doby wokół bieżącej daty):
 * - Merkury: wykonuje w ciągu roku 3 naturalne pętle retrogradacji rozstawione co ~120° wokół wędrującego Słońca,
 * - Wenus: kreśli gładką szmaragdową wstęgę rozety w proporcji złotego podziału.
 */
export function buildUpperMercuryEpitrochoidAndVenusRosette3D(options: {
  currentDate: Date;
  diskCenterXZ: THREE.Vector3;
  sunManualDeltaY?: number;
  mercuryManualDeltaY?: number;
  venusManualDeltaY?: number;
}): THREE.Group {
  const {
    currentDate,
    diskCenterXZ,
    sunManualDeltaY = 0,
    mercuryManualDeltaY = 0,
    venusManualDeltaY = 0,
  } = options;

  // Buforowanie co 6 godzin czasu efemerydalnego (przy odtwarzaniu zegara 60 kl./s brak narzutu obliczeń!)
  const sixHourBucket = Math.round(currentDate.getTime() / (6 * 3600 * 1000));
  const cacheKey = `${sixHourBucket}|${sunManualDeltaY.toFixed(2)}|${mercuryManualDeltaY.toFixed(2)}|${venusManualDeltaY.toFixed(2)}`;

  if (!cachedUpperCompanionEpitrochoid || cachedUpperCompanionEpitrochoid.cacheKey !== cacheKey) {
    const samples = 320;
    const halfSpanMs = 182.625 * 86400 * 1000;
    const centerMs = sixHourBucket * 6 * 3600 * 1000;
    const oblRad = (OBLIQUITY_DEG * Math.PI) / 180;
    const sinObl = Math.sin(oblRad);

    const mercuryLocalPts: THREE.Vector3[] = [];
    const venusLocalPts: THREE.Vector3[] = [];
    const mercElongHistory: number[] = [];

    const evalGeocentricEclipticLonDist = (
      body: Astronomy.Body,
      naifId: number,
      sampleDate: Date,
      time: Astronomy.AstroTime,
      dDaysFromJ2000: number
    ): { lonDeg: number; distAU: number } => {
      if (isDe440KernelReady()) {
        const frame = buildSpecTimeAndEarthFrame(sampleDate, 0, 0, 0);
        const st = reduceBodyAstrometricAtFrame(naifId, frame, 0, false);
        if (st) {
          return { lonDeg: st.lonDeg, distAU: st.distGeomAu };
        }
      }
      const gv = Astronomy.GeoVector(body, time, true);
      const distAU = Math.hypot(gv.x, gv.y, gv.z);
      const eps = ((23.43929111 - 0.0000003563 * dDaysFromJ2000) * Math.PI) / 180;
      const cosE = Math.cos(eps);
      const sinE = Math.sin(eps);
      const xEcl = gv.x;
      const yEcl = gv.y * cosE + gv.z * sinE;
      const lonDeg = (((Math.atan2(yEcl, xEcl) * 180) / Math.PI) + 360) % 360;
      return { lonDeg, distAU };
    };

    for (let i = 0; i <= samples; i++) {
      const frac = i / samples;
      const sampleMs = centerMs - halfSpanMs + frac * (2 * halfSpanMs);
      const sampleDate = new Date(sampleMs);
      const time = new Astronomy.AstroTime(sampleDate);
      const dDays = (sampleMs - 946728000000) / 86400000;

      const sunSample = evalGeocentricEclipticLonDist(
        Astronomy.Body.Sun,
        10,
        sampleDate,
        time,
        dDays
      );
      const sunLonDeg = ((sunSample.lonDeg % 360) + 360) % 360;
      const sunLonRad = (sunLonDeg * Math.PI) / 180;
      const sunDecDeg =
        (Math.asin(THREE.MathUtils.clamp(sinObl * Math.sin(sunLonRad), -1, 1)) * 180) / Math.PI;
      const sunDistAU = sunSample.distAU;

      const sunCorr = getSunCorridorCoords(sunDecDeg, sunManualDeltaY);
      const sunRaRad = (eclipticToEquatorialRaDeg(sunLonDeg, 0) * Math.PI) / 180;
      const sunX = sunCorr.r * Math.cos(sunRaRad);
      const sunZ = -sunCorr.r * Math.sin(sunRaRad);
      const sunY = sunCorr.y;

      // Merkury na swojej nachylonej pętli wokół wędrującego Słońca -> roczna epitrochoida z 3 pętlami co ~120°
      const merc = evalGeocentricEclipticLonDist(
        Astronomy.Body.Mercury,
        199,
        sampleDate,
        time,
        dDays
      );
      const mercPhi = computeCompanionLoopAnglePhi(
        'Mercury',
        merc.lonDeg,
        sunLonDeg,
        merc.distAU,
        sunDistAU,
        false
      );
      mercuryLocalPts.push(
        evalSunCompanionLoopPoint(
          'Mercury',
          mercPhi,
          sunLonDeg,
          sunX,
          sunY,
          sunZ,
          0,
          0,
          mercuryManualDeltaY
        )
      );
      mercElongHistory.push(merc.distAU);

      // Wenus na swojej nachylonej pętli wokół wędrującego Słońca -> gładka rozeta złotego podziału
      const ven = evalGeocentricEclipticLonDist(
        Astronomy.Body.Venus,
        299,
        sampleDate,
        time,
        dDays
      );
      const venPhi = computeCompanionLoopAnglePhi(
        'Venus',
        ven.lonDeg,
        sunLonDeg,
        ven.distAU,
        sunDistAU,
        false
      );
      venusLocalPts.push(
        evalSunCompanionLoopPoint(
          'Venus',
          venPhi,
          sunLonDeg,
          sunX,
          sunY,
          sunZ,
          0,
          0,
          venusManualDeltaY
        )
      );
    }

    // Wykrycie lokalnych minimów odległości Merkurego od Ziemi (złączenia dolne = 3 wierzchołki pętli retrogradacji co ~120°)
    const mercuryLoopCusps: THREE.Vector3[] = [];
    for (let i = 3; i < samples - 3; i++) {
      const d0 = mercElongHistory[i];
      if (
        d0 < 0.72 &&
        d0 <= mercElongHistory[i - 1] &&
        d0 <= mercElongHistory[i + 1] &&
        d0 < mercElongHistory[i - 3] &&
        d0 < mercElongHistory[i + 3]
      ) {
        mercuryLoopCusps.push(mercuryLocalPts[i].clone());
      }
    }

    cachedUpperCompanionEpitrochoid = {
      cacheKey,
      mercuryLocalPts,
      venusLocalPts,
      mercuryLoopCusps,
    };
  }

  const group = new THREE.Group();
  group.position.set(diskCenterXZ.x, 0, diskCenterXZ.z);

  const { mercuryLocalPts, venusLocalPts, mercuryLoopCusps } = cachedUpperCompanionEpitrochoid;

  if (mercuryLocalPts.length > 4) {
    const mercCurve = new THREE.CatmullRomCurve3(mercuryLocalPts);
    const mercTube = new THREE.Mesh(
      new THREE.TubeGeometry(mercCurve, 320, 0.022, 8, false),
      new THREE.MeshBasicMaterial({
        color: 0xfde68a,
        transparent: true,
        opacity: 0.82,
        depthWrite: false,
      })
    );
    const mercCoreLine = new THREE.Line(
      new THREE.BufferGeometry().setFromPoints(mercuryLocalPts),
      new THREE.LineBasicMaterial({
        color: 0xffffff,
        transparent: true,
        opacity: 0.9,
      })
    );
    group.add(mercTube, mercCoreLine);

    // Subtelne złote pierścienie w szczytach 3 rocznych pętli retrogradacji Merkurego (rozstawionych co ~120°)
    for (const cuspPt of mercuryLoopCusps) {
      const cuspDot = new THREE.Mesh(
        new THREE.SphereGeometry(0.062, 14, 14),
        new THREE.MeshBasicMaterial({
          color: 0xfef08a,
          transparent: true,
          opacity: 0.94,
        })
      );
      cuspDot.position.copy(cuspPt);

      const cuspRing = new THREE.Mesh(
        new THREE.RingGeometry(0.095, 0.145, 28).rotateX(-Math.PI / 2),
        new THREE.MeshBasicMaterial({
          color: 0xfacc15,
          side: THREE.DoubleSide,
          transparent: true,
          opacity: 0.78,
          depthWrite: false,
        })
      );
      cuspRing.position.copy(cuspPt);
      group.add(cuspDot, cuspRing);
    }
  }

  if (venusLocalPts.length > 4) {
    const venCurve = new THREE.CatmullRomCurve3(venusLocalPts);
    const venTube = new THREE.Mesh(
      new THREE.TubeGeometry(venCurve, 260, 0.018, 8, false),
      new THREE.MeshBasicMaterial({
        color: 0x34d399,
        transparent: true,
        opacity: 0.58,
        depthWrite: false,
      })
    );
    const venCoreLine = new THREE.Line(
      new THREE.BufferGeometry().setFromPoints(venusLocalPts),
      new THREE.LineBasicMaterial({
        color: 0x6ee7b7,
        transparent: true,
        opacity: 0.78,
      })
    );
    group.add(venTube, venCoreLine);
  }

  return group;
}
