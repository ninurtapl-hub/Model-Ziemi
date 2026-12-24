import * as THREE from 'three';
import { EARTH_POLAR_SCALE, EARTH_RADIUS_KM } from '../../astronomia/efemerydy';
import {
  HERALD_SREDNIA_SCIANA_KM,
  MEZOSFERA_LOD_SRODEK_KM,
} from '../../narzedzia/optykaTuleiZacmienia';

/** Nachylenie osi dipola geomagnetycznego Ziemi względem osi obrotu (IGRF: ~11,4° w stronę ~72,7° W) */
export const NACHYLENIE_DIPOLA_GEOMAG_STOPNIE = 11.4;
export const DLUGOSC_BIEGUNA_GEOMAG_ZACH_STOPNIE = 72.7;
/** Średnia prędkość radialnego wiatru słonecznego w modelu heliofizycznym [km/s] */
export const SREDNIA_PREDKOSC_WIATRU_SLONECZNEGO_KM_S = 430.0;
const DOMYSLNA_PREDKOSC_ORBITALNA_ZIEMI_KM_S = 29.78;

export interface TelemetriaMagnetosferyIKrysztalow {
  /** Czy Księżyc przebywa obecnie wewnątrz odchylonego nocnego ogona magnetosfery Ziemi */
  ksiezycWOgonieMagnetosfery: boolean;
  /** Odległość środka Księżyca od falującej warstwy plazmowej ogona [R⊕] (ze znakiem Pn/Pd) */
  odlegloscOdWarstwyPlazmowejEr: number;
  /** Chwilowe pochylenie osi dipola magnetycznego ku Słońcu (+) lub od Słońca (-) [°] */
  pochylenieDipolaWzdluzSloncaStopnie: number;
  /** Chwilowe wychylenie boczne dipola magnetycznego w płaszczyźnie pierścienia terminatora [°] */
  pochylenieDipolaNaTerminatorzeStopnie: number;
  /** Kąt ugięcia osi ogona magnetosfery (kołnierza komety) wskutek ruchu orbitalnego Ziemi [°] */
  katUgieciaKolnierzaStopnie: number;
  /** Boczne przesunięcie środka ogona magnetosfery względem osi cienia optycznego na dystansie Księżyca [km] */
  przesuniecieKolnierzaNaKsiezycuKm: number;
}

export interface UkładMagnetosferyILodu3D {
  group: THREE.Group;
  update: (params: {
    visible: boolean;
    gmstRad: number;
    sunDirWorld: THREE.Vector3;
    earthShadowDir: THREE.Vector3;
    shadowEastUnit: THREE.Vector3;
    shadowNorthUnit: THREE.Vector3;
    moonPosRelEarthEr: THREE.Vector3;
    cameraDistFromEarthEr: number;
    vEarthHelioKmPerSec?: THREE.Vector3;
  }) => TelemetriaMagnetosferyIKrysztalow;
  dispose: () => void;
}

/**
 * Wyznacza w układzie równikowym sceny Three.js jednostkowy kierunek północnego bieguna
 * dipola geomagnetycznego Ziemi obracający się wraz z kątem gwiazdowym GMST.
 * Zgodnie z latLonToEquatorialUnitVec oraz geodeticLatLonToEllipsoidEr:
 * rektascensja południka geograficznego λ wynosi raRad = lonRad + gmstRad,
 * skąd x = sinTilt * cos(lonRad + gmstRad), y = cosTilt, z = -sinTilt * sin(lonRad + gmstRad).
 */
export function obliczOsDipolaGeomagnetycznegoSceny(gmstRad: number, out = new THREE.Vector3()): THREE.Vector3 {
  const tiltRad = (NACHYLENIE_DIPOLA_GEOMAG_STOPNIE * Math.PI) / 180.0;
  const lonRad = (-DLUGOSC_BIEGUNA_GEOMAG_ZACH_STOPNIE * Math.PI) / 180.0;
  const rotY = gmstRad;
  const sinTilt = Math.sin(tiltRad);
  const cosTilt = Math.cos(tiltRad);
  const lx = sinTilt * Math.cos(lonRad);
  const lz = -sinTilt * Math.sin(lonRad);
  const cosR = Math.cos(rotY);
  const sinR = Math.sin(rotY);
  const wx = lx * cosR + lz * sinR;
  const wz = -lx * sinR + lz * cosR;
  return out.set(wx, cosTilt, wz).normalize();
}

/**
 * Wyznacza rzeczywistą oś odchylonego ogona magnetosfery („kołnierza komety”)
 * powstającego ze złożenia radialnego strumienia wiatru słonecznego oraz ruchu orbitalnego Ziemi do przodu.
 */
export function wyznaczOsOdchylonegoOgonaMagnetosfery(
  earthShadowDir: THREE.Vector3,
  shadowEastUnit: THREE.Vector3,
  vEarthHelioKmPerSec?: THREE.Vector3,
  out = new THREE.Vector3()
): THREE.Vector3 {
  out.copy(earthShadowDir).multiplyScalar(SREDNIA_PREDKOSC_WIATRU_SLONECZNEGO_KM_S);
  if (vEarthHelioKmPerSec && vEarthHelioKmPerSec.lengthSq() > 1.0) {
    out.sub(vEarthHelioKmPerSec);
  } else {
    out.addScaledVector(shadowEastUnit, DOMYSLNA_PREDKOSC_ORBITALNA_ZIEMI_KM_S);
  }
  return out.normalize();
}

export function obliczTelemetrieMagnetosfery(
  gmstRad: number,
  sunDirWorld: THREE.Vector3,
  earthShadowDir: THREE.Vector3,
  shadowEastUnit: THREE.Vector3,
  shadowNorthUnit: THREE.Vector3,
  moonPosRelEarthEr: THREE.Vector3,
  vEarthHelioKmPerSec?: THREE.Vector3
): TelemetriaMagnetosferyIKrysztalow {
  const dipoleAxis = obliczOsDipolaGeomagnetycznegoSceny(gmstRad);
  const dotSun = THREE.MathUtils.clamp(dipoleAxis.dot(sunDirWorld), -1, 1);
  const dotEast = THREE.MathUtils.clamp(dipoleAxis.dot(shadowEastUnit), -1, 1);

  const pochylenieWzdluzSlonca = (Math.asin(dotSun) * 180.0) / Math.PI;
  const pochylenieNaTerminatorze = (Math.asin(dotEast) * 180.0) / Math.PI;

  const aberratedTailDir = wyznaczOsOdchylonegoOgonaMagnetosfery(
    earthShadowDir,
    shadowEastUnit,
    vEarthHelioKmPerSec
  );
  const tailEastUnit = shadowEastUnit
    .clone()
    .addScaledVector(aberratedTailDir, -shadowEastUnit.dot(aberratedTailDir));
  if (tailEastUnit.lengthSq() < 1e-10) {
    tailEastUnit.copy(shadowEastUnit);
  } else {
    tailEastUnit.normalize();
  }
  const tailNorthUnit = new THREE.Vector3().crossVectors(aberratedTailDir, tailEastUnit).normalize();
  if (tailNorthUnit.dot(shadowNorthUnit) < 0) {
    tailNorthUnit.negate();
  }

  const katRad = Math.acos(THREE.MathUtils.clamp(earthShadowDir.dot(aberratedTailDir), -1, 1));
  const katUgieciaKolnierzaStopnie = (katRad * 180.0) / Math.PI;
  const moonDistKm = Math.max(EARTH_RADIUS_KM * 50.0, moonPosRelEarthEr.length() * EARTH_RADIUS_KM);
  const przesuniecieKolnierzaNaKsiezycuKm = moonDistKm * Math.tan(katRad);

  const alongTailEr = moonPosRelEarthEr.dot(aberratedTailDir);
  const perpX = moonPosRelEarthEr.dot(tailEastUnit);
  const perpY = moonPosRelEarthEr.dot(tailNorthUnit);
  const perpRadiusEr = Math.hypot(perpX, perpY);

  // Średni promień nocnego ogona magnetosfery na dystansie 55–65 R⊕ wynosi ~23 R⊕
  const wOgonie = alongTailEr > 12.0 && perpRadiusEr < 23.0;

  // Warstwa plazmowa (prądowa) odchyla się od osi ogona wskutek dobowego wahania pochylonego dipola
  // oraz skręca lekko poprzecznie wraz z pochyleniem bocznym dipola na terminatorze
  const sheetHingeEr = 10.5;
  const sheetShiftNorthEr =
    Math.sin((pochylenieWzdluzSlonca * Math.PI) / 180.0) * sheetHingeEr +
    perpX * Math.tan((pochylenieNaTerminatorze * 0.45 * Math.PI) / 180.0);
  const odlegloscOdWarstwyEr = perpY - sheetShiftNorthEr;

  return {
    ksiezycWOgonieMagnetosfery: wOgonie,
    odlegloscOdWarstwyPlazmowejEr: Number(odlegloscOdWarstwyEr.toFixed(2)),
    pochylenieDipolaWzdluzSloncaStopnie: Number(pochylenieWzdluzSlonca.toFixed(2)),
    pochylenieDipolaNaTerminatorzeStopnie: Number(pochylenieNaTerminatorze.toFixed(2)),
    katUgieciaKolnierzaStopnie: Number(katUgieciaKolnierzaStopnie.toFixed(2)),
    przesuniecieKolnierzaNaKsiezycuKm: Math.round(przesuniecieKolnierzaNaKsiezycuKm),
  };
}

/**
 * Buduje trójwymiarowy układ powłoki kryształków lodu w mezosferze (80–87 km, z asymetrią
 * kondensacji zmierzch 80,0 km / świt 90,4 km), nachylonego dipola magnetycznego Ziemi (11,4°),
 * owali zorzowych, pasów radiacyjnych oraz długiego nocnego ogona magnetosfery sięgającego za Księżyc.
 */
export function utworzMagnetosfereILodMezosfery3D(): UkładMagnetosferyILodu3D {
  const group = new THREE.Group();
  const disposables: Array<{ dispose: () => void }> = [];

  // ============================================================================
  // 1. POWŁOKA KRYSZTAŁKÓW LODU MEZOSFERYCZNEGO (80–87 KM, SKALA 1:1 NA GLOBIE)
  // ============================================================================
  const rMesoIceEr = 1.0 + MEZOSFERA_LOD_SRODEK_KM / EARTH_RADIUS_KM;
  const mesoIceGeo = new THREE.SphereGeometry(rMesoIceEr, 72, 54);
  mesoIceGeo.scale(1.0, EARTH_POLAR_SCALE, 1.0);
  disposables.push(mesoIceGeo);

  const mesoIceMat = new THREE.ShaderMaterial({
    uniforms: {
      uSunDir: { value: new THREE.Vector3(1, 0, 0) },
      uDipoleAxis: { value: new THREE.Vector3(0, 1, 0) },
      uOpacityScale: { value: 1.0 },
    },
    vertexShader: /* glsl */ `
      #include <common>
      #include <logdepthbuf_pars_vertex>
      varying vec3 vNormalWorld;
      varying vec3 vPosLocal;
      varying vec3 vViewDirWorld;
      void main() {
        vPosLocal = normalize(position);
        vec4 worldPos = modelMatrix * vec4(position, 1.0);
        vNormalWorld = normalize(mat3(modelMatrix) * normal);
        vViewDirWorld = normalize(cameraPosition - worldPos.xyz);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        #include <logdepthbuf_vertex>
      }
    `,
    fragmentShader: /* glsl */ `
      #include <common>
      #include <logdepthbuf_pars_fragment>
      uniform vec3 uSunDir;
      uniform vec3 uDipoleAxis;
      uniform float uOpacityScale;
      varying vec3 vNormalWorld;
      varying vec3 vPosLocal;
      varying vec3 vViewDirWorld;

      void main() {
        #include <logdepthbuf_fragment>
        vec3 N = normalize(vNormalWorld);
        vec3 V = normalize(vViewDirWorld);
        vec3 L = normalize(uSunDir);

        float ndv = abs(dot(N, V));
        float rim = pow(clamp(1.0 - ndv, 0.0, 1.0), 3.4);

        // Pas zmierzchu i świtu (promienie ślizgowe na wysokości 80–87 km, cięciwa styczna ~601,5 km)
        float ndl = dot(N, L);
        float terminatorBand = exp(-pow(ndl / 0.20, 2.0));

        // Asymetria dobowa Heralda i Sinnotta: brzeg poranny/świtowy (90,4 km, po nocy wychłodzenia)
        // jest gęstszy od brzegu wieczornego/zmierzchowego (80,0 km, po dniu fotolizy UV)!
        // Wektor świtu na obracającej się Ziemi (+Y północ): cross(vec3(0,1,0), L) wskazuje brzeg wieczorny, a -cross brzeg poranny
        vec3 eveningDir = normalize(cross(vec3(0.0, 1.0, 0.0), L) + vec3(1e-5));
        float dawnWeight = clamp(-dot(N, eveningDir), -1.0, 1.0);
        float diurnalCondensation = 1.0 + 0.32 * dawnWeight;

        // Pasy polarnych obłoków srebrzystych (NLC / naładowane domeny lodowe PMSE powyżej ~48° szerokości)
        float absLat = abs(vPosLocal.y);
        float polarIceBelt = smoothstep(0.68, 0.92, absLat);

        // Lekka tekstura fal grawitacyjnych w mezopauzie (prążki obłoków srebrzystych)
        float waveRipple = 0.84 + 0.16 * sin(vPosLocal.x * 38.0 + vPosLocal.z * 34.0 + vPosLocal.y * 22.0);

        // Kolorystyka srebrzysto-lodowa (rozpraszanie Mie + domieszka błękitno-srebrna na świtowym terminatorze)
        vec3 silverIce = vec3(0.76, 0.89, 1.0);
        vec3 dawnCyan = vec3(0.42, 0.82, 0.98);
        vec3 col = mix(silverIce, dawnCyan, clamp(0.5 + 0.5 * dawnWeight, 0.0, 1.0));

        float alpha = (rim * 0.36 + terminatorBand * 0.24) * (0.42 + 0.75 * polarIceBelt) * diurnalCondensation * waveRipple * uOpacityScale;
        if (alpha < 0.005) discard;
        gl_FragColor = vec4(col, clamp(alpha, 0.0, 0.68));
      }
    `,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
  });
  disposables.push(mesoIceMat);

  const mesoIceMesh = new THREE.Mesh(mesoIceGeo, mesoIceMat);
  mesoIceMesh.renderOrder = 6;
  group.add(mesoIceMesh);

  // ============================================================================
  // 2. GRUPA DIPOLA GEOMAGNETYCZNEGO (OBRACAJĄCA SIĘ Z ZIEMIĄ: NACHYLENIE 11,4°)
  // ============================================================================
  const dipoleGroup = new THREE.Group();
  group.add(dipoleGroup);

  // Oś dipola magnetycznego Ziemi
  const dipoleAxisPts = [new THREE.Vector3(0, -2.6, 0), new THREE.Vector3(0, 2.6, 0)];
  const dipoleAxisGeo = new THREE.BufferGeometry().setFromPoints(dipoleAxisPts);
  const dipoleAxisMat = new THREE.LineDashedMaterial({
    color: 0x38bdf8,
    dashSize: 0.16,
    gapSize: 0.10,
    transparent: true,
    opacity: 0.65,
  });
  const dipoleAxisLine = new THREE.Line(dipoleAxisGeo, dipoleAxisMat);
  dipoleAxisLine.computeLineDistances();
  disposables.push(dipoleAxisGeo, dipoleAxisMat);
  dipoleGroup.add(dipoleAxisLine);

  // Owale zorzowe wokół obu biegunów magnetycznych (~67° szer. magnetycznej, na wys. ~115 km)
  const buildAuroralOval = (signY: 1 | -1) => {
    const rAurora = 1.0 + 115.0 / EARTH_RADIUS_KM;
    const colatRad = (22.5 * Math.PI) / 180.0;
    const ringR = rAurora * Math.sin(colatRad);
    const ringY = signY * rAurora * Math.cos(colatRad) * EARTH_POLAR_SCALE;
    const pts: THREE.Vector3[] = [];
    for (let i = 0; i <= 72; i++) {
      const a = (i / 72) * Math.PI * 2;
      pts.push(new THREE.Vector3(Math.cos(a) * ringR, ringY, Math.sin(a) * ringR));
    }
    const geo = new THREE.BufferGeometry().setFromPoints(pts);
    const mat = new THREE.LineBasicMaterial({
      color: 0x34d399,
      transparent: true,
      opacity: 0.72,
    });
    disposables.push(geo, mat);
    return new THREE.Line(geo, mat);
  };
  const northAuroraOval = buildAuroralOval(1);
  const southAuroraOval = buildAuroralOval(-1);
  dipoleGroup.add(northAuroraOval, southAuroraOval);

  // Zamknięte linie sił wewnętrznej magnetosfery (Pasy Van Allena: wewnętrzny L = 2,0 R⊕ i zewnętrzny L = 4,4 R⊕)
  const buildDipoleShellLines = (L: number, meridians: number, hexColor: number, baseOpacity: number) => {
    const positions: number[] = [];
    const latSteps = 44;
    const maxLat = Math.acos(Math.min(0.98, Math.sqrt(1.02 / L)));
    for (let m = 0; m < meridians; m++) {
      const phi = (m / meridians) * Math.PI * 2;
      const cosP = Math.cos(phi);
      const sinP = Math.sin(phi);
      for (let s = 0; s < latSteps; s++) {
        const l0 = -maxLat + (s / latSteps) * (2.0 * maxLat);
        const l1 = -maxLat + ((s + 1) / latSteps) * (2.0 * maxLat);
        const r0 = L * Math.cos(l0) * Math.cos(l0);
        const r1 = L * Math.cos(l1) * Math.cos(l1);
        positions.push(
          r0 * Math.cos(l0) * cosP,
          r0 * Math.sin(l0),
          r0 * Math.cos(l0) * sinP,
          r1 * Math.cos(l1) * cosP,
          r1 * Math.sin(l1),
          r1 * Math.cos(l1) * sinP
        );
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    const mat = new THREE.LineBasicMaterial({
      color: hexColor,
      transparent: true,
      opacity: baseOpacity,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    disposables.push(geo, mat);
    const segs = new THREE.LineSegments(geo, mat);
    segs.frustumCulled = false;
    return { segs, mat, baseOpacity };
  };

  const innerBeltLines = buildDipoleShellLines(2.05, 10, 0x38bdf8, 0.34);
  const outerBeltLines = buildDipoleShellLines(4.35, 12, 0x818cf8, 0.28);
  dipoleGroup.add(innerBeltLines.segs, outerBeltLines.segs);

  // ============================================================================
  // 3. NOCNY OGON MAGNETOSFERY (0 .. 76 R⊕ ZA ORBITĘ KSIĘŻYCA) I WARSTWA PLAZMOWA
  // ============================================================================
  // Układ lokalny tailGroup:
  //   oś +X: tailEastUnit, oś +Y: tailNorthUnit, oś +Z: aberratedTailDir (odchylony kołnierz komety!)
  const tailGroup = new THREE.Group();
  group.add(tailGroup);

  // Osobna grupa optyczna zorientowana ściśle wzdłuż osi cienia optycznego Ziemi (dla ściany lodu +86,9 km)
  const opticalMesoGroup = new THREE.Group();
  group.add(opticalMesoGroup);

  // 3A. Gładka paraboloidalno-cylindryczna powłoka magnetopauzy (od czoła dziennego z = -9,5 R⊕ do ogona z = +76 R⊕)
  const buildMagnetopauseShellGeo = () => {
    const zMin = -9.5;
    const zMax = 76.0;
    const zSegs = 40;
    const rSegs = 48;
    const positions: number[] = [];
    const normals: number[] = [];
    const indices: number[] = [];

    const radiusAtZ = (z: number): number => {
      // Gładki model Shue/ paraboloidalny: w nosie z = -9,5 -> R = 0; przy z = 0 (terminator) -> R = 14,2 R⊕; na Księżycu (z = 60) -> R = 22,8 R⊕
      const u = Math.max(0.0, (z - zMin) / (zMax - zMin));
      return 23.4 * Math.pow(u, 0.36) * (1.0 - 0.04 * u);
    };

    for (let iz = 0; iz <= zSegs; iz++) {
      const fz = iz / zSegs;
      // Gęstsze próbkowanie blisko nosa magnetopauzy
      const shaped = fz * fz * (3.0 - 2.0 * fz);
      const z = zMin + shaped * (zMax - zMin);
      const r = radiusAtZ(z);
      const drDz =
        (radiusAtZ(Math.min(zMax, z + 0.25)) - radiusAtZ(Math.max(zMin, z - 0.25))) / 0.5;

      for (let ir = 0; ir <= rSegs; ir++) {
        const ang = (ir / rSegs) * Math.PI * 2;
        const cx = Math.cos(ang);
        const cy = Math.sin(ang);
        // Delikatne spłaszczenie północ-południe w ogonie magnetosfery (0,90)
        const rx = r;
        const ry = r * 0.90;
        positions.push(cx * rx, cy * ry, z);

        const nx = cx;
        const ny = cy / 0.90;
        const nz = -drDz;
        const nLen = Math.hypot(nx, ny, nz) || 1.0;
        normals.push(nx / nLen, ny / nLen, nz / nLen);
      }
    }

    const stride = rSegs + 1;
    for (let iz = 0; iz < zSegs; iz++) {
      for (let ir = 0; ir < rSegs; ir++) {
        const a = iz * stride + ir;
        const b = a + 1;
        const c = (iz + 1) * stride + ir;
        const d = c + 1;
        indices.push(a, c, b, b, c, d);
      }
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
    geo.setIndex(indices);
    return geo;
  };

  const magnetopauseGeo = buildMagnetopauseShellGeo();
  const magnetopauseMat = new THREE.ShaderMaterial({
    uniforms: {
      uColor: { value: new THREE.Color(0x6366f1) },
      uOpacityScale: { value: 1.0 },
    },
    vertexShader: /* glsl */ `
      #include <common>
      #include <logdepthbuf_pars_vertex>
      varying vec3 vNormalWorld;
      varying vec3 vViewDirWorld;
      varying float vTailZ;
      void main() {
        vTailZ = position.z;
        vec4 worldPos = modelMatrix * vec4(position, 1.0);
        vNormalWorld = normalize(mat3(modelMatrix) * normal);
        vViewDirWorld = normalize(cameraPosition - worldPos.xyz);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        #include <logdepthbuf_vertex>
      }
    `,
    fragmentShader: /* glsl */ `
      #include <common>
      #include <logdepthbuf_pars_fragment>
      uniform vec3 uColor;
      uniform float uOpacityScale;
      varying vec3 vNormalWorld;
      varying vec3 vViewDirWorld;
      varying float vTailZ;
      void main() {
        #include <logdepthbuf_fragment>
        float ndv = abs(dot(normalize(vNormalWorld), normalize(vViewDirWorld)));
        float rim = pow(clamp(1.0 - ndv, 0.0, 1.0), 3.1);
        float tailFade = 1.0 - smoothstep(58.0, 76.0, vTailZ);
        float alpha = rim * 0.22 * tailFade * uOpacityScale;
        if (alpha < 0.003) discard;
        gl_FragColor = vec4(uColor, alpha);
      }
    `,
    transparent: true,
    side: THREE.DoubleSide,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  disposables.push(magnetopauseGeo, magnetopauseMat);

  const magnetopauseMesh = new THREE.Mesh(magnetopauseGeo, magnetopauseMat);
  magnetopauseMesh.frustumCulled = false;
  magnetopauseMesh.renderOrder = 1;
  tailGroup.add(magnetopauseMesh);

  // 3B. Linie sił północnego i południowego płata ogona magnetycznego (14 strug rozciągniętych wzdłuż z = 1..74 R⊕)
  const LOBE_STRANDS = 14;
  const LOBE_SEGS = 28;
  const lobePositions = new Float32Array(LOBE_STRANDS * LOBE_SEGS * 2 * 3);
  const lobeGeo = new THREE.BufferGeometry();
  lobeGeo.setAttribute('position', new THREE.BufferAttribute(lobePositions, 3));
  const lobeMat = new THREE.LineBasicMaterial({
    color: 0x60a5fa,
    transparent: true,
    opacity: 0.26,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  disposables.push(lobeGeo, lobeMat);
  const lobeLines = new THREE.LineSegments(lobeGeo, lobeMat);
  lobeLines.frustumCulled = false;
  tailGroup.add(lobeLines);

  // 3C. Centralna warstwa plazmowa / prądowa ogona magnetycznego (neutral plasma sheet) falująca z obrotem dipola Ziemi
  const SHEET_X_SEGS = 16;
  const SHEET_Z_SEGS = 26;
  const sheetPlaneGeo = new THREE.PlaneGeometry(1, 1, SHEET_X_SEGS, SHEET_Z_SEGS);
  const sheetMat = new THREE.MeshBasicMaterial({
    color: 0xa855f7,
    transparent: true,
    opacity: 0.11,
    side: THREE.DoubleSide,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  disposables.push(sheetPlaneGeo, sheetMat);
  const plasmaSheetMesh = new THREE.Mesh(sheetPlaneGeo, sheetMat);
  plasmaSheetMesh.frustumCulled = false;
  tailGroup.add(plasmaSheetMesh);

  // Przekrój ogona magnetosfery i warstwy plazmowej dokładnie w odległości orbity Księżyca
  const tailRingPts: THREE.Vector3[] = [];
  for (let i = 0; i <= 72; i++) {
    const a = (i / 72) * Math.PI * 2;
    tailRingPts.push(new THREE.Vector3(Math.cos(a), Math.sin(a) * 0.90, 0));
  }
  const tailMoonRingGeo = new THREE.BufferGeometry().setFromPoints(tailRingPts);
  const tailMoonRingMat = new THREE.LineDashedMaterial({
    color: 0x818cf8,
    dashSize: 0.9,
    gapSize: 0.6,
    transparent: true,
    opacity: 0.42,
  });
  const tailMoonRingLine = new THREE.Line(tailMoonRingGeo, tailMoonRingMat);
  tailMoonRingLine.computeLineDistances();
  tailMoonRingLine.frustumCulled = false;
  disposables.push(tailMoonRingGeo, tailMoonRingMat);
  tailGroup.add(tailMoonRingLine);

  const sheetLineAtMoonGeo = new THREE.BufferGeometry().setFromPoints([
    new THREE.Vector3(-21, 0, 60),
    new THREE.Vector3(21, 0, 60),
  ]);
  const sheetLineAtMoonMat = new THREE.LineBasicMaterial({
    color: 0xd946ef,
    transparent: true,
    opacity: 0.55,
  });
  const sheetLineAtMoon = new THREE.Line(sheetLineAtMoonGeo, sheetLineAtMoonMat);
  sheetLineAtMoon.frustumCulled = false;
  disposables.push(sheetLineAtMoonGeo, sheetLineAtMoonMat);
  tailGroup.add(sheetLineAtMoon);

  // Przerywana oś odchylonego kołnierza magnetosfery (widoczne rozwidlenie ~4° względem osi cienia optycznego)
  const aberratedTailAxisGeo = new THREE.BufferGeometry().setFromPoints([
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(0, 0, 74.0),
  ]);
  const aberratedTailAxisMat = new THREE.LineDashedMaterial({
    color: 0xa78bfa,
    dashSize: 1.4,
    gapSize: 0.9,
    transparent: true,
    opacity: 0.62,
  });
  const aberratedTailAxisLine = new THREE.Line(aberratedTailAxisGeo, aberratedTailAxisMat);
  aberratedTailAxisLine.computeLineDistances();
  aberratedTailAxisLine.frustumCulled = false;
  disposables.push(aberratedTailAxisGeo, aberratedTailAxisMat);
  tailGroup.add(aberratedTailAxisLine);

  // Pierścień cienia lodu mezosferycznego (+86,9 km) w przekroju na orbicie Księżyca (na osi optycznej!)
  const mesoCrossPts: THREE.Vector3[] = [];
  for (let i = 0; i <= 72; i++) {
    const a = (i / 72) * Math.PI * 2;
    mesoCrossPts.push(new THREE.Vector3(Math.cos(a), Math.sin(a), 0));
  }
  const mesoMoonShadowGeo = new THREE.BufferGeometry().setFromPoints(mesoCrossPts);
  const mesoMoonShadowMat = new THREE.LineDashedMaterial({
    color: 0x93c5fd,
    dashSize: 0.04,
    gapSize: 0.025,
    transparent: true,
    opacity: 0.85,
  });
  const mesoMoonShadowRing = new THREE.Line(mesoMoonShadowGeo, mesoMoonShadowMat);
  mesoMoonShadowRing.frustumCulled = false;
  disposables.push(mesoMoonShadowGeo, mesoMoonShadowMat);
  opticalMesoGroup.add(mesoMoonShadowRing);

  const tmpDipole = new THREE.Vector3();
  const tmpAberratedTailDir = new THREE.Vector3();
  const tmpTailEast = new THREE.Vector3();
  const tmpTailNorth = new THREE.Vector3();
  const tmpBasisMat = new THREE.Matrix4();
  const tmpOptBasisMat = new THREE.Matrix4();
  const upVec = new THREE.Vector3(0, 1, 0);

  const updateDynamicTailGeometry = (
    sunTiltDeg: number,
    termTiltDeg: number,
    moonDistAlongEr: number,
    dSeEr: number
  ) => {
    const sunTiltRad = (sunTiltDeg * Math.PI) / 180.0;
    const twistTan = Math.tan(((termTiltDeg * 0.45) * Math.PI) / 180.0);
    const hingeEr = 10.5;

    // 1. Aktualizacja falującej warstwy plazmowej (z od 7 R⊕ do 74 R⊕)
    const sheetAttr = sheetPlaneGeo.getAttribute('position') as THREE.BufferAttribute;
    const cols = SHEET_X_SEGS + 1;
    for (let iz = 0; iz <= SHEET_Z_SEGS; iz++) {
      const fz = iz / SHEET_Z_SEGS;
      const z = 7.0 + fz * 67.0;
      const halfWidth = Math.min(22.2, 13.5 + 8.8 * Math.pow(fz, 0.42));
      const hingeFactor = Math.min(1.0, (z - 4.0) / hingeEr);
      const baseY = Math.sin(sunTiltRad) * hingeEr * hingeFactor;
      for (let ix = 0; ix <= SHEET_X_SEGS; ix++) {
        const fx = (ix / SHEET_X_SEGS) * 2.0 - 1.0;
        const x = fx * halfWidth;
        const y = baseY + x * twistTan * hingeFactor;
        sheetAttr.setXYZ(iz * cols + ix, x, y, z);
      }
    }
    sheetAttr.needsUpdate = true;
    sheetPlaneGeo.computeVertexNormals();

    // 2. Aktualizacja 14 strug północnego i południowego płata ogona magnetycznego
    const lobeAttr = lobeGeo.getAttribute('position') as THREE.BufferAttribute;
    let ptr = 0;
    for (let s = 0; s < LOBE_STRANDS; s++) {
      const isNorth = s < LOBE_STRANDS / 2;
      const signLobe = isNorth ? 1.0 : -1.0;
      const subIdx = s % (LOBE_STRANDS / 2);
      const fracX = (subIdx / Math.max(1, LOBE_STRANDS / 2 - 1)) * 2.0 - 1.0; // -1 .. +1
      const spreadX = fracX * 14.5;
      const archPeakY = signLobe * (8.5 + 4.5 * (1.0 - Math.abs(fracX) * 0.55));

      for (let k = 0; k < LOBE_SEGS; k++) {
        const f0 = k / LOBE_SEGS;
        const f1 = (k + 1) / LOBE_SEGS;
        const evalPt = (f: number): [number, number, number] => {
          const z = 0.85 + f * 72.5;
          const openGrow = Math.pow(f, 0.42);
          const x = spreadX * (0.08 + 0.92 * openGrow);
          const hingeF = Math.min(1.0, Math.max(0.0, (z - 3.5) / hingeEr));
          const sheetY = Math.sin(sunTiltRad) * hingeEr * hingeF + x * twistTan * hingeF;
          const y =
            signLobe * 0.85 * (1.0 - openGrow) +
            (sheetY + archPeakY * Math.pow(f, 0.28)) * openGrow;
          return [x, y, z];
        };
        const p0 = evalPt(f0);
        const p1 = evalPt(f1);
        lobeAttr.setXYZ(ptr++, p0[0], p0[1], p0[2]);
        lobeAttr.setXYZ(ptr++, p1[0], p1[1], p1[2]);
      }
    }
    lobeAttr.needsUpdate = true;

    // 3. Przekrój ogona i warstwy plazmowej na dystansie orbity Księżyca
    const zMoon = THREE.MathUtils.clamp(moonDistAlongEr > 5 ? moonDistAlongEr : 60.2, 20.0, 72.0);
    const uMoon = (zMoon + 9.5) / (76.0 + 9.5);
    const rTailAtMoon = 23.4 * Math.pow(uMoon, 0.36) * (1.0 - 0.04 * uMoon);
    tailMoonRingLine.position.set(0, 0, zMoon);
    tailMoonRingLine.scale.set(rTailAtMoon, rTailAtMoon, 1.0);
    tailMoonRingLine.computeLineDistances();

    const sheetYAtMoon = Math.sin(sunTiltRad) * hingeEr;
    const lineAttr = sheetLineAtMoonGeo.getAttribute('position') as THREE.BufferAttribute;
    const hw = rTailAtMoon * 0.95;
    lineAttr.setXYZ(0, -hw, sheetYAtMoon - hw * twistTan, zMoon);
    lineAttr.setXYZ(1, hw, sheetYAtMoon + hw * twistTan, zMoon);
    lineAttr.needsUpdate = true;

    // 4. Przekrój ściany lodu mezosferycznego (+86,9 km) w odległości Księżyca
    const rMesoStartEr = 1.0 + HERALD_SREDNIA_SCIANA_KM / EARTH_RADIUS_KM;
    const sunRadiusEr = 695700.0 / EARTH_RADIUS_KM;
    const tanF2Meso = (sunRadiusEr - rMesoStartEr) / Math.max(1000.0, dSeEr);
    const rMesoEqAtMoon = Math.max(0.05, rMesoStartEr - zMoon * tanF2Meso);
    const rMesoPolAtMoon = Math.max(
      0.05,
      rMesoStartEr * EARTH_POLAR_SCALE - zMoon * tanF2Meso
    );
    mesoMoonShadowRing.visible = moonDistAlongEr > 10.0;
    if (mesoMoonShadowRing.visible) {
      mesoMoonShadowRing.position.set(0, 0, zMoon);
      mesoMoonShadowRing.scale.set(rMesoEqAtMoon, rMesoPolAtMoon, 1.0);
      mesoMoonShadowRing.computeLineDistances();
    }
  };

  return {
    group,
    update: ({
      visible,
      gmstRad,
      sunDirWorld,
      earthShadowDir,
      shadowEastUnit,
      shadowNorthUnit,
      moonPosRelEarthEr,
      cameraDistFromEarthEr,
      vEarthHelioKmPerSec,
    }) => {
      const telemetry = obliczTelemetrieMagnetosfery(
        gmstRad,
        sunDirWorld,
        earthShadowDir,
        shadowEastUnit,
        shadowNorthUnit,
        moonPosRelEarthEr,
        vEarthHelioKmPerSec
      );

      group.visible = visible;
      if (!visible) {
        return telemetry;
      }

      obliczOsDipolaGeomagnetycznegoSceny(gmstRad, tmpDipole);
      dipoleGroup.quaternion.setFromUnitVectors(upVec, tmpDipole);

      // Płynne dopasowanie przezroczystości do odległości kamery (aby przy dużym zbliżeniu na mapę zaćmienia Słońca ogon nie przesłaniał globu, a w Kamerze 4 całego Układu Słonecznego łagodnie wygasał)
      const tailFadeClose = THREE.MathUtils.smoothstep(cameraDistFromEarthEr, 3.2, 8.5);
      const tailFadeFar = 1.0 - THREE.MathUtils.smoothstep(cameraDistFromEarthEr, 320.0, 900.0);
      const tailOpacityFactor = tailFadeClose * tailFadeFar;
      const nearEarthFade = 1.0 - THREE.MathUtils.smoothstep(cameraDistFromEarthEr, 180.0, 600.0);

      mesoIceMat.uniforms.uSunDir.value.copy(sunDirWorld);
      mesoIceMat.uniforms.uDipoleAxis.value.copy(tmpDipole);
      mesoIceMat.uniforms.uOpacityScale.value = nearEarthFade;

      innerBeltLines.mat.opacity = innerBeltLines.baseOpacity * nearEarthFade * (0.45 + 0.55 * tailFadeClose);
      outerBeltLines.mat.opacity = outerBeltLines.baseOpacity * nearEarthFade * tailFadeClose;
      dipoleAxisMat.opacity = 0.65 * nearEarthFade;

      tailGroup.visible = tailOpacityFactor > 0.01;
      opticalMesoGroup.visible = tailGroup.visible;
      if (tailGroup.visible) {
        wyznaczOsOdchylonegoOgonaMagnetosfery(
          earthShadowDir,
          shadowEastUnit,
          vEarthHelioKmPerSec,
          tmpAberratedTailDir
        );
        tmpTailEast
          .copy(shadowEastUnit)
          .addScaledVector(tmpAberratedTailDir, -shadowEastUnit.dot(tmpAberratedTailDir));
        if (tmpTailEast.lengthSq() < 1e-10) {
          tmpTailEast.copy(shadowEastUnit);
        } else {
          tmpTailEast.normalize();
        }
        tmpTailNorth.crossVectors(tmpAberratedTailDir, tmpTailEast).normalize();
        if (tmpTailNorth.dot(shadowNorthUnit) < 0) {
          tmpTailNorth.negate();
        }

        tmpBasisMat.makeBasis(tmpTailEast, tmpTailNorth, tmpAberratedTailDir);
        tailGroup.quaternion.setFromRotationMatrix(tmpBasisMat);

        tmpOptBasisMat.makeBasis(shadowEastUnit, shadowNorthUnit, earthShadowDir);
        opticalMesoGroup.quaternion.setFromRotationMatrix(tmpOptBasisMat);

        magnetopauseMat.uniforms.uOpacityScale.value = tailOpacityFactor;
        lobeMat.opacity = 0.28 * tailOpacityFactor;
        sheetMat.opacity = 0.12 * tailOpacityFactor;
        tailMoonRingMat.opacity = 0.44 * tailOpacityFactor;
        sheetLineAtMoonMat.opacity = 0.58 * tailOpacityFactor;
        aberratedTailAxisMat.opacity = 0.62 * tailOpacityFactor;
        mesoMoonShadowMat.opacity = 0.85 * tailOpacityFactor;

        const moonAlongEr = moonPosRelEarthEr.dot(earthShadowDir);
        updateDynamicTailGeometry(
          telemetry.pochylenieDipolaWzdluzSloncaStopnie,
          telemetry.pochylenieDipolaNaTerminatorzeStopnie,
          moonAlongEr,
          23455.0
        );
      }

      return telemetry;
    },
    dispose: () => {
      for (const d of disposables) {
        d.dispose();
      }
    },
  };
}
