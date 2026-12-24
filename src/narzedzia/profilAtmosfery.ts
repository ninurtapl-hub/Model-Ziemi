import * as THREE from 'three';
import { GLEASON_MAX_RADIUS_KM } from './teksturaDyskuZiemi';

export interface AtmosphereAltitudesKm {
  latDeg: number;
  tropopauseKm: number;
  ozonePeakKm: number;
  ozoneTopKm: number;
  upperGlowKm: number;
  edgeClosure: number;
  polarOzoneColumnFactor: number;
}

/**
 * Zwraca wysokości warstw atmosfery w kilometrach (skala rzeczywista 1:1)
 * na podstawie oficjalnych pomiarów sondażowych (radiosondy i sondy ozonowe).
 */
export function getOfficialAtmosphereAltitudesKm(
  r: number,
  rDisk: number,
  holeR: number
): AtmosphereAltitudesKm {
  const clampedR = THREE.MathUtils.clamp(r, holeR, rDisk);
  const rNorm = clampedR / rDisk;
  const latDeg = 90 - rNorm * 180;
  const absLatRad = (Math.abs(latDeg) * Math.PI) / 180;
  const cosLat = Math.max(0, Math.cos(absLatRad));

  // Oficjalny profil wysokościowy od równika ku biegunom
  const tropopauseBaseKm = 7.8 + 9.7 * Math.pow(cosLat, 2.05);
  const ozonePeakBaseKm = 14.5 + 12.5 * Math.pow(cosLat, 1.65);
  const ozoneTopBaseKm = 31.0 + 19.0 * Math.pow(cosLat, 1.55);
  const upperGlowBaseKm = 50.0 + 32.0 * Math.pow(cosLat, 1.5);

  // Pas gładkiego zakrzywienia i domknięcia powłoki na obu biegunach dysku
  const innerClosureSpan = 0.028 * rDisk;
  const outerClosureSpan = 0.036 * rDisk;
  const uInner = THREE.MathUtils.clamp((clampedR - holeR) / innerClosureSpan, 0, 1);
  const uOuter = THREE.MathUtils.clamp((rDisk - clampedR) / outerClosureSpan, 0, 1);
  const uEdge = Math.min(uInner, uOuter);

  const smoothU = uEdge * uEdge * (3 - 2 * uEdge);
  const polarArch = Math.sqrt(Math.max(0, 1 - Math.pow(1 - smoothU, 2)));
  const archFactor = 0.65 * Math.sqrt(Math.max(0, 1 - Math.pow(1 - uEdge, 2))) + 0.35 * polarArch;

  const sinLat = Math.sin(absLatRad);
  const polarOzoneColumnFactor = 0.78 + 0.42 * Math.pow(sinLat, 1.3);

  return {
    latDeg,
    tropopauseKm: tropopauseBaseKm * archFactor,
    ozonePeakKm: ozonePeakBaseKm * archFactor,
    ozoneTopKm: ozoneTopBaseKm * archFactor,
    upperGlowKm: upperGlowBaseKm * archFactor,
    edgeClosure: 1 - smoothU,
    polarOzoneColumnFactor,
  };
}

export function kmToDiskUnits(km: number, rDisk: number, verticalReliefScale = 1.0): number {
  return (km / GLEASON_MAX_RADIUS_KM) * rDisk * Math.max(1.0, verticalReliefScale);
}

function sampleClusteredRadius(ringIndex: number, radialRings: number, holeR: number, rDisk: number): number {
  const t = ringIndex / radialRings;
  const s = 0.5 - 0.5 * Math.cos(t * Math.PI);
  return holeR + s * (rDisk - holeR);
}

export type SurfaceHeightFn = (r: number) => number;

export interface AtmosphereGlowLayerSpec {
  kind: 'troposphere' | 'ozonosphere' | 'upperHalo';
  mesh: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>;
}

export interface IntegratedAtmosphereGlowRig {
  group: THREE.Group;
  layers: AtmosphereGlowLayerSpec[];
  updateGeometry: (getSurfaceYAtR: SurfaceHeightFn, verticalReliefScale?: number) => void;
  updateSunAngles: (sunLatDeg: number, sunLonDeg: number) => void;
  dispose: () => void;
}

const ATMOSPHERE_VERTEX_SHADER = /* glsl */ `
  attribute float aEdgeClosure;
  attribute float aOzoneColumn;
  attribute float aLatNorm;

  varying vec3 vNormalView;
  varying vec3 vViewPos;
  varying vec3 vLocalPos;
  varying float vEdgeClosure;
  varying float vOzoneColumn;
  varying float vLatNorm;

  void main() {
    vLocalPos = position;
    vEdgeClosure = aEdgeClosure;
    vOzoneColumn = aOzoneColumn;
    vLatNorm = aLatNorm;

    vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
    vViewPos = -mvPosition.xyz;
    vNormalView = normalize(normalMatrix * normal);
    gl_Position = projectionMatrix * mvPosition;
  }
`;

const ATMOSPHERE_FRAGMENT_SHADER = /* glsl */ `
  uniform float uSunSinDec;
  uniform float uSunCosDec;
  uniform float uSunLonRad;
  uniform float uLayerType; // 0.0 = troposfera, 1.0 = ozonosfera, 2.0 = górna poświata
  uniform float uDiskRadius;
  uniform float uHoleRadius;

  varying vec3 vNormalView;
  varying vec3 vViewPos;
  varying vec3 vLocalPos;
  varying float vEdgeClosure;
  varying float vOzoneColumn;
  varying float vLatNorm;

  void main() {
    float r = length(vLocalPos.xz);
    float rNorm = clamp(r / uDiskRadius, uHoleRadius / uDiskRadius, 1.0);
    float latRad = radians(90.0 - rNorm * 180.0);
    float lonRad = atan(vLocalPos.x, vLocalPos.z);

    float sinAlt = sin(latRad) * uSunSinDec + cos(latRad) * uSunCosDec * cos(lonRad - uSunLonRad);

    vec3 viewDir = normalize(vViewPos);
    vec3 normDir = normalize(vNormalView);
    float ndotv = abs(dot(normDir, viewDir));
    float limbFactor = pow(clamp(1.0 - ndotv, 0.0, 1.0), 1.35);

    float polarRimGlow = smoothstep(0.0, 1.0, vEdgeClosure);

    float dayFactor = smoothstep(-0.035, 0.28, sinAlt);
    float zenithFactor = pow(max(0.0, sinAlt), 0.6);
    float twilightBand = exp(-pow((sinAlt + 0.012) / 0.115, 2.0));

    vec3 col;
    float alpha;

    if (uLayerType < 0.5) {
      vec3 tropoDay = mix(vec3(0.28, 0.72, 0.98), vec3(0.56, 0.86, 1.0), zenithFactor);
      vec3 tropoTwilight = vec3(0.22, 0.64, 0.96);
      vec3 tropoNight = vec3(0.05, 0.19, 0.38);

      col = mix(tropoNight, tropoDay, dayFactor);
      col = mix(col, tropoTwilight, twilightBand * 0.45);

      float baseAlpha = mix(0.035, 0.13, dayFactor) + twilightBand * 0.07;
      float edgeAlpha = (limbFactor * 0.34 + polarRimGlow * 0.28) * mix(0.45, 1.0, dayFactor);
      alpha = clamp(baseAlpha + edgeAlpha, 0.02, 0.68);
    } else if (uLayerType < 1.5) {
      vec3 ozoneDay = mix(vec3(0.07, 0.56, 0.95), vec3(0.20, 0.76, 0.99), zenithFactor);
      vec3 ozoneChappuis = vec3(0.10, 0.68, 1.0);
      vec3 ozoneNight = vec3(0.04, 0.22, 0.46);

      col = mix(ozoneNight, ozoneDay, dayFactor);
      col += ozoneChappuis * (twilightBand * 0.42);
      col *= (0.92 + 0.14 * vOzoneColumn);

      float baseAlpha = (mix(0.045, 0.16, dayFactor) + twilightBand * 0.11) * vOzoneColumn;
      float edgeAlpha = (limbFactor * 0.46 + polarRimGlow * 0.42) * mix(0.52, 1.0, dayFactor);
      alpha = clamp(baseAlpha + edgeAlpha, 0.03, 0.82);
    } else {
      vec3 haloDay = vec3(0.16, 0.66, 0.99);
      vec3 haloTwilight = vec3(0.24, 0.78, 1.0);
      vec3 haloNight = vec3(0.03, 0.14, 0.30);

      col = mix(haloNight, haloDay, dayFactor) + haloTwilight * (twilightBand * 0.35);
      float glowStrength =
        mix(0.015, 0.065, dayFactor) +
        twilightBand * 0.06 +
        (limbFactor * 0.32 + polarRimGlow * 0.34) * mix(0.45, 1.0, dayFactor);
      alpha = clamp(glowStrength, 0.0, 0.58);
    }

    gl_FragColor = vec4(col, alpha);
  }
`;

function createAtmosphereShellGeometry(
  angularSegments: number,
  radialRings: number,
  holeR: number,
  rDisk: number
): THREE.BufferGeometry {
  const vertexCount = (radialRings + 1) * angularSegments;
  const positions = new Float32Array(vertexCount * 3);
  const edgeClosures = new Float32Array(vertexCount);
  const ozoneColumns = new Float32Array(vertexCount);
  const latNorms = new Float32Array(vertexCount);

  let vIdx = 0;
  for (let ring = 0; ring <= radialRings; ring++) {
    const r = sampleClusteredRadius(ring, radialRings, holeR, rDisk);
    const prof = getOfficialAtmosphereAltitudesKm(r, rDisk, holeR);
    const latNorm = Math.abs(prof.latDeg) / 90;

    for (let seg = 0; seg < angularSegments; seg++) {
      const theta = (seg / angularSegments) * Math.PI * 2;
      positions[vIdx * 3] = r * Math.sin(theta);
      positions[vIdx * 3 + 1] = 0;
      positions[vIdx * 3 + 2] = r * Math.cos(theta);
      edgeClosures[vIdx] = prof.edgeClosure;
      ozoneColumns[vIdx] = prof.polarOzoneColumnFactor;
      latNorms[vIdx] = latNorm;
      vIdx++;
    }
  }

  const indices: number[] = [];
  for (let ring = 0; ring < radialRings; ring++) {
    const innerBase = ring * angularSegments;
    const outerBase = (ring + 1) * angularSegments;
    for (let seg = 0; seg < angularSegments; seg++) {
      const nextSeg = (seg + 1) % angularSegments;
      const i0 = innerBase + seg;
      const i1 = innerBase + nextSeg;
      const o0 = outerBase + seg;
      const o1 = outerBase + nextSeg;
      indices.push(i0, o1, i1);
      indices.push(i0, o0, o1);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('aEdgeClosure', new THREE.BufferAttribute(edgeClosures, 1));
  geo.setAttribute('aOzoneColumn', new THREE.BufferAttribute(ozoneColumns, 1));
  geo.setAttribute('aLatNorm', new THREE.BufferAttribute(latNorms, 1));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

export function createIntegratedAtmosphereGlowRig(
  rDisk: number,
  holeR: number,
  getSurfaceYAtR: SurfaceHeightFn,
  verticalReliefScale = 1.0,
  angularSegments = 192,
  radialRings = 96
): IntegratedAtmosphereGlowRig {
  const group = new THREE.Group();
  group.renderOrder = 5;

  const layerConfigs: {
    kind: 'troposphere' | 'ozonosphere' | 'upperHalo';
    layerTypeVal: number;
    additive: boolean;
    renderOrder: number;
  }[] = [
    { kind: 'troposphere', layerTypeVal: 0.0, additive: false, renderOrder: 5 },
    { kind: 'ozonosphere', layerTypeVal: 1.0, additive: false, renderOrder: 6 },
    { kind: 'upperHalo', layerTypeVal: 2.0, additive: true, renderOrder: 7 },
  ];

  const layers: AtmosphereGlowLayerSpec[] = layerConfigs.map((cfg) => {
    const geo = createAtmosphereShellGeometry(angularSegments, radialRings, holeR, rDisk);
    const mat = new THREE.ShaderMaterial({
      vertexShader: ATMOSPHERE_VERTEX_SHADER,
      fragmentShader: ATMOSPHERE_FRAGMENT_SHADER,
      uniforms: {
        uSunSinDec: { value: 0.0 },
        uSunCosDec: { value: 1.0 },
        uSunLonRad: { value: 0.0 },
        uLayerType: { value: cfg.layerTypeVal },
        uDiskRadius: { value: rDisk },
        uHoleRadius: { value: holeR },
      },
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: cfg.additive ? THREE.AdditiveBlending : THREE.NormalBlending,
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.renderOrder = cfg.renderOrder;
    group.add(mesh);
    return { kind: cfg.kind, mesh };
  });

  const updateGeometry = (surfaceFn: SurfaceHeightFn, reliefScale = 1.0) => {
    layers.forEach(({ kind, mesh }) => {
      const pos = mesh.geometry.attributes.position as THREE.BufferAttribute;
      let vIdx = 0;
      for (let ring = 0; ring <= radialRings; ring++) {
        const r = sampleClusteredRadius(ring, radialRings, holeR, rDisk);
        const surfY = surfaceFn(r);
        const prof = getOfficialAtmosphereAltitudesKm(r, rDisk, holeR);

        let altKm = prof.ozoneTopKm;
        if (kind === 'troposphere') {
          altKm = prof.tropopauseKm;
        } else if (kind === 'ozonosphere') {
          altKm = prof.ozoneTopKm;
        } else {
          altKm = prof.upperGlowKm;
        }

        const yVal = surfY + kmToDiskUnits(altKm, rDisk, reliefScale);
        for (let seg = 0; seg < angularSegments; seg++) {
          pos.setY(vIdx, yVal);
          vIdx++;
        }
      }
      pos.needsUpdate = true;
      mesh.geometry.computeVertexNormals();
    });
  };

  const updateSunAngles = (sunLatDeg: number, sunLonDeg: number) => {
    const decRad = (sunLatDeg * Math.PI) / 180;
    const sinDec = Math.sin(decRad);
    const cosDec = Math.cos(decRad);
    const lonRad = (sunLonDeg * Math.PI) / 180;

    layers.forEach(({ mesh }) => {
      mesh.material.uniforms.uSunSinDec.value = sinDec;
      mesh.material.uniforms.uSunCosDec.value = cosDec;
      mesh.material.uniforms.uSunLonRad.value = lonRad;
    });
  };

  const dispose = () => {
    layers.forEach(({ mesh }) => {
      mesh.geometry.dispose();
      mesh.material.dispose();
    });
  };

  updateGeometry(getSurfaceYAtR, verticalReliefScale);

  return {
    group,
    layers,
    updateGeometry,
    updateSunAngles,
    dispose,
  };
}

const _tmpCurvePt = new THREE.Vector3();

export function findCurveLayerIntersectionT(
  curve: THREE.Curve<THREE.Vector3>,
  getLayerYAtXZ: (wx: number, wz: number) => number
): number {
  const evalDiff = (t: number): number => {
    curve.getPoint(t, _tmpCurvePt);
    return _tmpCurvePt.y - getLayerYAtXZ(_tmpCurvePt.x, _tmpCurvePt.z);
  };

  const N_SCAN = 48;
  const tMin = 0.02;
  const tMax = 0.9998;
  let prevT = tMin;
  let prevDiff = evalDiff(tMin);

  let bestAbsDiff = Math.abs(prevDiff);
  let bestT = prevT;
  let bracketLo = -1;
  let bracketHi = -1;
  let bracketDiffLo = 0;

  for (let i = 1; i <= N_SCAN; i++) {
    const q = i / N_SCAN;
    const curT = tMin + (tMax - tMin) * (1.0 - Math.pow(1.0 - q, 1.8));
    const curDiff = evalDiff(curT);
    const absDiff = Math.abs(curDiff);
    if (absDiff < bestAbsDiff) {
      bestAbsDiff = absDiff;
      bestT = curT;
    }
    if ((prevDiff >= 0 && curDiff <= 0) || (prevDiff <= 0 && curDiff >= 0)) {
      bracketLo = prevT;
      bracketHi = curT;
      bracketDiffLo = prevDiff;
    }
    prevT = curT;
    prevDiff = curDiff;
  }

  if (bracketLo >= 0 && bracketHi > bracketLo) {
    let lo = bracketLo;
    let hi = bracketHi;
    let dLo = bracketDiffLo;
    for (let iter = 0; iter < 18; iter++) {
      const mid = 0.5 * (lo + hi);
      const dMid = evalDiff(mid);
      if (Math.abs(dMid) < 1e-7) return mid;
      if ((dLo >= 0 && dMid >= 0) || (dLo < 0 && dMid < 0)) {
        lo = mid;
        dLo = dMid;
      } else {
        hi = mid;
      }
    }
    return 0.5 * (lo + hi);
  }

  const stepSpan = (tMax - tMin) / N_SCAN;
  let a = Math.max(tMin, bestT - 1.5 * stepSpan);
  let b = Math.min(tMax, bestT + 1.5 * stepSpan);
  const invPhi = (Math.sqrt(5) - 1) * 0.5;
  let c = b - (b - a) * invPhi;
  let d = a + (b - a) * invPhi;
  let fc = Math.abs(evalDiff(c));
  let fd = Math.abs(evalDiff(d));

  for (let iter = 0; iter < 16; iter++) {
    if (fc < fd) {
      b = d;
      d = c;
      fd = fc;
      c = b - (b - a) * invPhi;
      fc = Math.abs(evalDiff(c));
    } else {
      a = c;
      c = d;
      fc = fd;
      d = a + (b - a) * invPhi;
      fd = Math.abs(evalDiff(d));
    }
  }
  return 0.5 * (a + b);
}
