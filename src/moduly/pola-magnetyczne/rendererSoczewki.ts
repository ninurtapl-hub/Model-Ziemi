import {
  FerroFieldGrid,
  FerroOpticsConfig,
  FERRO_LED_COLORS,
  FERROCELL_RADIUS_MM,
  FERROCELL_HALF_SIDE_MM,
  computeFerrocellStericKappaZ,
  applyHelicalFieldTwistXY,
  computeMagnetiteMieEfficiency,
  buildLedSources,
} from './fizykaSoczewki';

/**
 * Trójwymiarowe wektorowe prawo Snelliusa na bocznej ściance tafli szkła soczewki Ferrocell:
 * wyznacza punkt wejścia promienia z diody obwodowej Lk do walcowej (lub kwadratowej) krawędzi szkła
 * i załamuje pełny wektor 3D (zarówno kąt poziomy w płaszczyźnie XY, jak i pochylenie pionowe Z).
 */
export function refractRimAirToFilm3D(
  ledX: number,
  ledY: number,
  ledZ: number,
  targetX: number,
  targetY: number,
  nFilmRaw: number,
  isSquare = false,
  cellRadiusMm = FERROCELL_RADIUS_MM
): [number, number, number] {
  const nFilm = Math.max(1.0, nFilmRaw);
  const dx = targetX - ledX;
  const dy = targetY - ledY;
  const dz = -ledZ;
  const invD = 1 / Math.max(Math.hypot(dx, dy, dz), 1e-6);
  const ix = dx * invD;
  const iy = dy * invD;
  const iz = dz * invD;

  let nx = 0;
  let ny = 0;
  if (isSquare) {
    if (Math.abs(ledX) >= Math.abs(ledY)) {
      nx = ledX >= 0 ? 1 : -1;
    } else {
      ny = ledY >= 0 ? 1 : -1;
    }
  } else {
    // Punkt przecięcia rzutu promienia z walcową krawędzią szkła o promieniu cellRadiusMm
    const a = dx * dx + dy * dy;
    const b = ledX * dx + ledY * dy;
    const c = ledX * ledX + ledY * ledY - cellRadiusMm * cellRadiusMm;
    let ex = ledX;
    let ey = ledY;
    if (c > 0 && b < 0 && a > 1e-8) {
      const disc = b * b - a * c;
      if (disc >= 0) {
        const t = Math.max(0, Math.min(1, (-b - Math.sqrt(disc)) / a));
        ex = ledX + t * dx;
        ey = ledY + t * dy;
      }
    }
    const eLen = Math.hypot(ex, ey);
    if (eLen > 1e-6) {
      nx = ex / eLen;
      ny = ey / eLen;
    } else {
      nx = 1;
    }
  }

  // Normalna zewnętrzna N_out = (nx, ny, 0) skierowana ze szkła ku powietrzu (przeciwnie do promienia padającego)
  const cosI = -(ix * nx + iy * ny);
  if (cosI <= 1e-5) {
    // Promień styczny poza krawędzią — graniczne załamanie pod kątem granicznym
    const eta = 1 / nFilm;
    const fx = ix * eta;
    const fy = iy * eta;
    const fz = iz * eta;
    const rem = Math.sqrt(Math.max(0, 1 - (fx * fx + fy * fy + fz * fz)));
    const rx = fx - rem * nx;
    const ry = fy - rem * ny;
    const rLen = Math.hypot(rx, ry, fz) || 1;
    return [rx / rLen, ry / rLen, fz / rLen];
  }

  const eta = 1 / nFilm;
  const k = Math.max(0, 1 - eta * eta * (1 - cosI * cosI));
  const scaleN = eta * cosI - Math.sqrt(k);
  const rx = eta * ix + scaleN * nx;
  const ry = eta * iy + scaleN * ny;
  const rz = eta * iz;
  const rLen = Math.hypot(rx, ry, rz) || 1;
  return [rx / rLen, ry / rLen, rz / rLen];
}

const VERTEX_SHADER_SRC = `#version 300 es
precision highp float;
const vec2 POS[6] = vec2[6](
  vec2(-1.0, -1.0),
  vec2( 1.0, -1.0),
  vec2(-1.0,  1.0),
  vec2(-1.0,  1.0),
  vec2( 1.0, -1.0),
  vec2( 1.0,  1.0)
);
void main() {
  gl_Position = vec4(POS[gl_VertexID], 0.0, 1.0);
}
`;

const FRAGMENT_SHADER_SRC = `#version 300 es
precision highp float;

uniform sampler2D uFieldTex;
uniform ivec2 uGridSize;
uniform vec2 uResolution;
uniform int uMode; // 0 = ciemne pole (diody), 1 = skrzyżowane polaryzatory
uniform int uLedCount;
uniform float uNormLedCount;
uniform vec4 uLedPos[96];   // xyz = pozycja diody w mm (prawoskrętny X, Y, Z)
uniform vec4 uLedColor[96]; // rgb = kolor liniowy, w = długość fali w nm
uniform vec3 uBaseColor;
uniform float uBaseWavelength;
uniform int uIsRainbow;
uniform float uSharpness;
uniform float uExposure;
uniform float uObserverZ;
uniform vec3 uObserverPos;
uniform float uFluidDilution;
uniform float uPolarizerRad;
uniform float uStripMode; // 0 = pierścień/kierunkowe, 1 = pasek poziomy, 2 = pionowy, 3 = krzyż
uniform float uStripOffsetMm;
uniform float uCellRadiusMm;
uniform int uIsSquare;
uniform float uCellHalfSideMm;
uniform int uMirrorBacked;
uniform float uGlassMilkiness;
uniform float uFilmRefractiveIndex;
uniform float uFilmConfinement;
uniform float uCritFieldGauss;
uniform float uHelicalFieldTwist;
uniform float uFaradayGyrotropy;
uniform float uBraggDispersion;

out vec4 fragColor;

vec4 sampleFieldBilinear(vec2 uvScreen) {
  float fx = clamp(uvScreen.x, 0.0, 1.0) * float(uGridSize.x - 1);
  float fy = clamp(uvScreen.y, 0.0, 1.0) * float(uGridSize.y - 1);
  int x0 = int(floor(fx));
  int y0 = int(floor(fy));
  int x1 = min(x0 + 1, uGridSize.x - 1);
  int y1 = min(y0 + 1, uGridSize.y - 1);
  float tx = fx - float(x0);
  float ty = fy - float(y0);

  vec4 c00 = texelFetch(uFieldTex, ivec2(x0, y0), 0);
  vec4 c10 = texelFetch(uFieldTex, ivec2(x1, y0), 0);
  vec4 c01 = texelFetch(uFieldTex, ivec2(x0, y1), 0);
  vec4 c11 = texelFetch(uFieldTex, ivec2(x1, y1), 0);

  return mix(mix(c00, c10, tx), mix(c01, c11, tx), ty);
}

vec3 wavelengthPalette(float t) {
  vec3 a = vec3(0.52, 0.50, 0.52);
  vec3 b = vec3(0.48, 0.48, 0.46);
  vec3 c = vec3(1.0, 1.0, 1.0);
  vec3 d = vec3(0.00, 0.33, 0.67);
  return clamp(a + b * cos(6.2831853 * (c * t + d)), 0.0, 1.0);
}

// Widmowa sprawność rozpraszania Mie i absorpcji pasmowej submikronowych kolumn Fe3O4:
// silne tłumienie fal krótkich (405-470 nm), maksimum rozpraszania Mie w zieleni (~532-550 nm) i łagodny spadek w czerwieni.
vec3 applyMagnetiteTransmission(vec3 col, float wavelengthNm, float bMag) {
  float wl = clamp(wavelengthNm, 380.0, 720.0);
  float sat = (bMag * bMag) / (bMag * bMag + 650.0 * 650.0);
  float shortWaveAbsorb = clamp((545.0 - wl) / 145.0, 0.0, 1.0);
  float greenDelta = (wl - 540.0) / 85.0;
  float greenPeak = exp(-greenDelta * greenDelta);
  float redRolloff = clamp((wl - 565.0) / 160.0, 0.0, 1.0);
  float baseEff = 1.0 + 0.10 * greenPeak - 0.16 * shortWaveAbsorb - 0.08 * redRolloff;
  float mieEff = 1.0 + (baseEff - 1.0) * (0.35 + 0.65 * sat);
  return col * mieEff;
}

// Załamanie Snelliusa przez poziomą taflę szkła (normalna +Z): obserwator oraz diody pod soczewką
vec3 refractHorizontalAirToFilm(vec3 rayAir, float nFilm) {
  vec2 xyFilm = rayAir.xy / nFilm;
  float sgnZ = (rayAir.z >= 0.0) ? 1.0 : -1.0;
  float zFilm = sgnZ * sqrt(max(0.0, 1.0 - dot(xyFilm, xyFilm)));
  return normalize(vec3(xyFilm, zFilm));
}

// Pełne wektorowe załamanie Snelliusa 3D na bocznej ściance tafli szkła (walcowej lub kwadratowej)
vec3 refractRimAirToFilm(vec3 rayAir, vec3 ledPos, vec2 targetXY, float nFilm) {
  vec2 nOutXY = vec2(1.0, 0.0);
  if (uIsSquare == 1) {
    if (abs(ledPos.x) >= abs(ledPos.y)) {
      nOutXY = vec2(ledPos.x >= 0.0 ? 1.0 : -1.0, 0.0);
    } else {
      nOutXY = vec2(0.0, ledPos.y >= 0.0 ? 1.0 : -1.0);
    }
  } else {
    vec2 dXY = targetXY - ledPos.xy;
    float a = dot(dXY, dXY);
    float b = dot(ledPos.xy, dXY);
    float c = dot(ledPos.xy, ledPos.xy) - uCellRadiusMm * uCellRadiusMm;
    vec2 entryXY = ledPos.xy;
    if (c > 0.0 && b < 0.0 && a > 1e-8) {
      float disc = b * b - a * c;
      if (disc >= 0.0) {
        float t = clamp((-b - sqrt(disc)) / a, 0.0, 1.0);
        entryXY = ledPos.xy + t * dXY;
      }
    }
    float eLen = length(entryXY);
    nOutXY = (eLen > 1e-6) ? (entryXY / eLen) : vec2(1.0, 0.0);
  }

  vec3 N_out = vec3(nOutXY, 0.0);
  float eta = 1.0 / nFilm;
  float cosI = -dot(rayAir, N_out);
  if (cosI <= 1e-5) {
    vec3 f = eta * rayAir;
    float rem = sqrt(max(0.0, 1.0 - dot(f, f)));
    return normalize(f - rem * N_out);
  }
  float k = max(0.0, 1.0 - eta * eta * (1.0 - cosI * cosI));
  return normalize(eta * rayAir + (eta * cosI - sqrt(k)) * N_out);
}

void main() {
  vec2 uvScreen = vec2(
    gl_FragCoord.x / uResolution.x,
    1.0 - (gl_FragCoord.y / uResolution.y)
  );

  float xMm = mix(-100.0, 100.0, uvScreen.x);
  float yMm = mix(-100.0, 100.0, uvScreen.y);
  vec3 P = vec3(xMm, -yMm, 0.0);

  // Tło obudowy poza taflą soczewki (#020617 w przestrzeni liniowej)
  vec3 bezelLinear = vec3(0.0006, 0.0018, 0.0075);
  float rimMask = 1.0;
  if (uIsSquare == 1) {
    vec2 qSq = abs(P.xy) - vec2(uCellHalfSideMm - 2.0);
    float distSq = length(max(qSq, 0.0)) + min(max(qSq.x, qSq.y), 0.0) - 2.0;
    if (distSq > 1.2) {
      fragColor = vec4(pow(bezelLinear, vec3(1.0 / 2.15)), 1.0);
      return;
    }
    rimMask = smoothstep(0.9, -0.7, distSq);
  } else {
    float rCell = length(P.xy);
    if (rCell > uCellRadiusMm + 1.2) {
      fragColor = vec4(pow(bezelLinear, vec3(1.0 / 2.15)), 1.0);
      return;
    }
    rimMask = smoothstep(uCellRadiusMm + 0.9, uCellRadiusMm - 0.8, rCell);
  }

  vec4 f = sampleFieldBilinear(uvScreen);
  vec3 B = f.xyz;
  float poleSign = clamp(f.w, -1.0, 1.0);

  float bPar = length(B.xy);
  float bMag = length(B);
  float nFilm = max(1.0, uFilmRefractiveIndex);

  // Opcjonalna badawcza składowa śrubowa (chiralna) pola w płaszczyźnie filmu, niezmiennicza przesuwnie
  // i fizycznie odwracająca skrętność wiru po odwróceniu znaku bieguna (N <-> S); dla uHelicalFieldTwist == 0 wynosi dokładnie 0.
  float twistRatio = 0.35 + 0.65 * (abs(B.z) / max(bMag, 1.0));
  float signedTwist = uHelicalFieldTwist * poleSign * twistRatio;
  vec2 bTwistedXY = B.xy + signedTwist * vec2(-B.y, B.x);
  vec3 B_work = vec3(bTwistedXY, B.z);
  float bWorkPar = length(B_work.xy);

  // Jednolita równowaga magnetyczno-steryczna kolumn nanocząstek Fe3O4 w komorze Hele-Shawa (~10 um),
  // zależna wyłącznie od lokalnego natężenia pola |B| i ograniczenia szyb (niezależna od strony położenia magnesu):
  float torqueSat = (bMag * bMag) / (bMag * bMag + 95.0 * 95.0);
  float confScale = max(0.05, uFilmConfinement) / 0.42;
  float kappaZ = mix(0.04, 0.22 * confScale, torqueSat);

  vec3 B_eff = vec3(B_work.x, B_work.y, B_work.z * kappaZ);
  float bEffLen = max(length(B_eff), 1e-5);
  vec3 b_hat = B_eff / bEffLen;

  // Termodynamiczny stopień uporządkowania łańcuchów (zanika w punktach zerowych B -> 0, utrzymuje linie aż po obwód R = 95.5 mm)
  float bCrit = max(0.05, uCritFieldGauss);
  float chainOrder = (bMag * bMag) / (bMag * bMag + bCrit * bCrit);
  float sin2Zenith = max(0.0, 1.0 - b_hat.z * b_hat.z);
  float alignDarkfield = chainOrder * smoothstep(0.006, 0.14, sin2Zenith);

  vec3 bgFluid = vec3(0.0012, 0.0013, 0.0019);
  float milk = clamp(uGlassMilkiness, 0.0, 1.0);
  float milkLin = milk * milk;

  // Dymiona / półmatowa tafla szkła soczewki ze szlifowaną krawędzią
  float rNorm = (uIsSquare == 1)
    ? max(abs(P.x), abs(P.y)) / max(1.0, uCellHalfSideMm)
    : length(P.xy) / max(1.0, uCellRadiusMm);
  float domeLight = clamp(1.0 - 0.25 * length((P.xy - vec2(-28.0, 30.0)) / 110.0), 0.74, 1.06);
  float rimBevel = smoothstep(0.935, 0.996, rNorm);
  float verticalPoleWindow = 0.24 + 0.76 * smoothstep(0.015, 0.25, sin2Zenith);
  vec3 glassFrost =
    vec3(0.068, 0.078, 0.092) * (milkLin * domeLight * verticalPoleWindow) +
    vec3(0.11, 0.14, 0.18) * (milk * rimBevel);

  if (uMode == 0) {
    vec3 O = uObserverPos;
    vec3 R_air = normalize(O - P);
    vec3 R_hat = refractHorizontalAirToFilm(R_air, nFilm);

    // Paralaksa i załamanie dla płaskiego lustra pod dolną szybą (Tufaile Rozdz. 2e)
    float effMirrorDepth = 7.5 / nFilm;
    vec3 P_mir = P * (uObserverZ / (uObserverZ + effMirrorDepth));
    vec3 R_mirror_hat = vec3(0.0);
    vec3 b_hat_mirror = b_hat;
    if (uMirrorBacked == 1) {
      vec3 O_mirror = vec3(0.0, 0.0, -7.5 - uObserverZ);
      R_mirror_hat = refractHorizontalAirToFilm(normalize(O_mirror - P_mir), nFilm);
      float kappaMir = max(kappaZ, 0.14);
      vec3 B_mirror = vec3(B_work.x, B_work.y, B_work.z * kappaMir);
      b_hat_mirror = B_mirror / max(length(B_mirror), 1e-5);
    }

    vec3 accum = vec3(0.0);
    vec3 milkEdgeAccum = vec3(0.0);
    float normFactor = 1.0 / max(1.0, uNormLedCount * 0.084);
    float singlePointBoost = (uLedCount == 1) ? 1.42 : 1.0;
    float invSharp = (0.0082 * singlePointBoost) / uSharpness;
    float weakBScale = 1.0 + 0.06 * (4.0 / (bWorkPar + 4.0));
    float baseSigma = invSharp * (uBaseWavelength / 550.0) * weakBScale;
    float pxToPerMm = max(1.0, uResolution.x) / 200.0;
    vec3 monoLedCol = applyMagnetiteTransmission(uBaseColor, uBaseWavelength, bMag);

    for (int k = 0; k < 96; k++) {
      if (k >= uLedCount) break;
      vec3 rawCol = uLedColor[k].rgb;
      if (rawCol.r + rawCol.g + rawCol.b < 0.001) continue;

      vec3 Lk = uLedPos[k].xyz;
      if (uStripMode > 0.5) {
        Lk.z = -5.5;
      }
      vec3 dVec = P - Lk;
      float dist2 = dot(dVec, dVec);
      float invDist = inversesqrt(max(dist2, 1e-6));
      vec3 I_air = dVec * invDist;
      vec3 I_hat = (abs(Lk.z) < 4.0)
        ? refractRimAirToFilm(I_air, Lk, P.xy, nFilm)
        : refractHorizontalAirToFilm(I_air, nFilm);

      float lambdaNm = uBaseWavelength;
      float rawSigma = baseSigma;
      if (uIsRainbow == 1) {
        lambdaNm = uLedColor[k].w;
        rawSigma = invSharp * (lambdaNm / 550.0) * weakBScale;
      }

      vec3 ledBaseCol = (uIsRainbow == 1)
        ? applyMagnetiteTransmission(rawCol, lambdaNm, bMag)
        : monoLedCol;
      float att = 1.0 / (1.0 + 0.000015 * dist2);

      if (milk > 0.001) {
        float dMm = sqrt(dist2);
        float edgeGlow = exp(-dMm / 11.0) * 0.085;
        milkEdgeAccum += ledBaseCol * edgeGlow;
      }

      vec3 diffVec = R_hat - I_hat;
      float diffLen2 = dot(diffVec, diffVec);
      if (diffLen2 >= 1e-6) {
        float cosPsi = dot(b_hat, diffVec) * inversesqrt(diffLen2);

        float gradPx = length(vec2(dFdx(cosPsi), dFdy(cosPsi)));
        float gradPerMm = gradPx * pxToPerMm;
        float minSigma = max(0.0014, 0.55 * gradPx);
        float maxSigma = max(0.0034 * singlePointBoost, 0.62 * singlePointBoost * gradPerMm);
        float effSigma = clamp(rawSigma, minSigma, max(minSigma, maxSigma));
        float primaryInv2Sig2 = 1.0 / (2.0 * effSigma * effSigma);

        float t = (cosPsi * cosPsi) * primaryInv2Sig2;
        if (t < 56.0) {
          vec3 ledCol = ledBaseCol;
          if (uBraggDispersion > 0.001) {
            float braggPhase = clamp(
              0.48 + 16.0 * cosPsi + 0.22 * (bMag / (bMag + 450.0)) - 0.30 * diffVec.z,
              0.0,
              1.0
            );
            vec3 braggTint = wavelengthPalette(0.06 + 0.78 * braggPhase);
            ledCol = mix(ledCol, ledCol * (0.45 + 1.15 * braggTint), clamp(uBraggDispersion, 0.0, 1.0));
          }
          float scatter = (t < 14.0) ? exp(-t) : 0.0;
          float halo = 0.014 * exp(-t * 0.28);
          accum += ledCol * (alignDarkfield * (scatter + halo) * att);
        }
      }

      if (uLedCount == 1) {
        // Bezpośrednia plamka pojedynczego źródła punktowego rzutowana na płaszczyznę tafli (Rys. 8b i Rys. 10)
        float denom = max(1.0, O.z - Lk.z);
        vec2 directPt = Lk.xy + (O.xy - Lk.xy) * ((-Lk.z) / denom);
        float dSpot2 = dot(P.xy - directPt, P.xy - directPt);
        accum += ledBaseCol * (1.8 * exp(-dSpot2 / 7.5));
      }

      if (uMirrorBacked == 1) {
        vec3 dMir = P_mir - Lk;
        vec3 I_mir_air = dMir * inversesqrt(max(dot(dMir, dMir), 1e-6));
        vec3 I_mir = (abs(Lk.z) < 4.0)
          ? refractRimAirToFilm(I_mir_air, Lk, P_mir.xy, nFilm)
          : refractHorizontalAirToFilm(I_mir_air, nFilm);
        vec3 diffMir = R_mirror_hat - I_mir;
        float diffMir2 = dot(diffMir, diffMir);
        if (diffMir2 >= 1e-6) {
          float cosPsiMir = dot(b_hat_mirror, diffMir) * inversesqrt(diffMir2);
          float gradMirPx = length(vec2(dFdx(cosPsiMir), dFdy(cosPsiMir)));
          float gradMirMm = gradMirPx * pxToPerMm;
          float minSigMir = max(0.0013, 0.52 * gradMirPx);
          float maxSigMir = max(0.0029 * singlePointBoost, 0.52 * singlePointBoost * gradMirMm);
          float sigMir = clamp(rawSigma * 0.82, minSigMir, max(minSigMir, maxSigMir));
          float tMir = (cosPsiMir * cosPsiMir) / (2.0 * sigMir * sigMir);
          if (tMir < 14.0) {
            accum += ledBaseCol * (0.38 * alignDarkfield * exp(-tMir) * att);
          }
        }
      }
    }

    float mirrorNorm = (uMirrorBacked == 1) ? (1.0 / 1.22) : 1.0;
    float singleExposureBoost = (uLedCount == 1) ? 1.35 : 1.0;
    vec3 lit = accum * normFactor * mirrorNorm * uExposure * 1.82 * singleExposureBoost;

    if (uStripMode > 0.5) {
      float stripGlow = 0.0;
      if (uStripMode == 1.0 || uStripMode == 3.0) {
        float dyStrip = abs(P.y - (-uStripOffsetMm));
        stripGlow = max(stripGlow, exp(-(dyStrip * dyStrip) / 1.8));
      }
      if (uStripMode == 2.0 || uStripMode == 3.0) {
        float dxStrip = abs(P.x - uStripOffsetMm);
        stripGlow = max(stripGlow, exp(-(dxStrip * dxStrip) / 1.8));
      }
      vec3 stripTint = uIsRainbow == 1
        ? wavelengthPalette((P.x + P.y + 200.0) / 400.0)
        : uBaseColor;
      lit += stripTint * stripGlow * 0.30;
    }

    // Stopień rozcieńczenia zawiesiny (Rys. 4-5 pracy z 2025 r.):
    // 2.5 = optymalne przejrzyste horocykle (mnożnik 1.0); 0.0 = nierozcieńczony 1:0 (rdzawe tłumienie)
    float dilFactor = clamp(uFluidDilution / 2.5, 0.0, 1.4);
    float dilGain = mix(0.14, 1.0, smoothstep(0.0, 1.0, dilFactor));
    vec3 rustAbsorb = mix(vec3(0.045, 0.012, 0.004), vec3(0.0), smoothstep(0.0, 0.9, dilFactor));

    vec3 dirLit = lit * (1.0 + milk * 0.70) * dilGain + rustAbsorb;
    vec3 milkDiffuse = milkEdgeAccum * normFactor * (0.28 * milk);
    float dirPeak = max(dirLit.r, max(dirLit.g, dirLit.b));
    float frostDamping = (milk > 0.001) ? (1.0 / (1.0 + dirPeak * 1.25)) : 1.0;

    vec3 cellLinear = vec3(1.0) - exp(-(bgFluid + (glassFrost + milkDiffuse) * frostDamping + dirLit));
    vec3 finalLinear = mix(bezelLinear, cellLinear, rimMask);
    fragColor = vec4(pow(clamp(finalLinear, 0.0, 1.0), vec3(1.0 / 2.15)), 1.0);
    return;
  }

  // uMode == 1: TRYB SKRZYŻOWANYCH POLARYZATORÓW — ścisły iloczyn macierzy Jonesa 2x2:
  // A = <e_A | R(thetaF/2) * J_lin(thetaM) * R(thetaF/2) | e_P>
  float retardPass = (uMirrorBacked == 1) ? 2.0 : 1.0;
  float thetaF =
    uFaradayGyrotropy *
    retardPass *
    0.68 *
    (B.z / (abs(B.z) + 260.0)) *
    (550.0 / max(400.0, uBaseWavelength));

  float thetaM = atan(B_work.y, B_work.x);
  float bNorm = bWorkPar / (bWorkPar + 95.0);
  float retardDeg = 46.0 * retardPass * bNorm;
  float deltaRad = (retardDeg * 3.14159265 / 180.0) * (550.0 / max(400.0, uBaseWavelength));

  float dichr = 0.62 * bNorm;
  float tPar = 0.88;
  float tPerp = 0.88 - dichr;

  float bzOptic = 0.30 * B.z;
  float polAlign = (bWorkPar * bWorkPar) / (bWorkPar * bWorkPar + bzOptic * bzOptic + 26.0 * 26.0);
  float s2 = sqrt(polAlign) * sin(2.0 * (thetaM - uPolarizerRad));
  float sF = sqrt(chainOrder) * sin(thetaF) * 1.28;
  float halfDelta = 0.5 * deltaRad;
  float reJones = 0.5 * cos(halfDelta) * ((tPar - tPerp) * s2 + (tPar + tPerp) * sF);
  float imJones = 0.5 * sin(halfDelta) * ((tPar + tPerp) * s2 + (tPar - tPerp) * sF);
  float jonesTrans = 4.0 * (reJones * reJones + imJones * imJones);
  float intensity = jonesTrans * uExposure * 2.35;

  vec3 polColor;
  if (uIsRainbow == 1) {
    float phaseShift = clamp(bWorkPar / 1200.0, 0.0, 1.0);
    polColor = wavelengthPalette(0.08 + 0.72 * phaseShift) * intensity;
  } else {
    polColor = applyMagnetiteTransmission(uBaseColor, uBaseWavelength, bMag) * intensity;
  }
  if (abs(uFaradayGyrotropy) > 0.001) {
    float nsSign = B.z / (abs(B.z) + 140.0);
    vec3 nsTint = vec3(1.0 + 0.24 * nsSign, 1.0 - 0.04 * abs(nsSign), 1.0 - 0.24 * nsSign);
    polColor *= mix(vec3(1.0), nsTint, clamp(abs(uFaradayGyrotropy), 0.0, 1.0));
  }

  vec3 polBoosted = polColor * (1.0 + milk * 0.55);
  float polPeak = max(polBoosted.r, max(polBoosted.g, polBoosted.b));
  float polFrostDamp = (milk > 0.001) ? (1.0 / (1.0 + polPeak * 1.15)) : 1.0;
  vec3 cellLinear = vec3(1.0) - exp(-(vec3(0.004, 0.005, 0.009) + glassFrost * 0.65 * polFrostDamp + polBoosted));
  vec3 finalLinear = mix(bezelLinear, cellLinear, rimMask);
  fragColor = vec4(pow(clamp(finalLinear, 0.0, 1.0), vec3(1.0 / 2.15)), 1.0);
}
`;

export interface FerroWebGLHandle {
  render: (grid: FerroFieldGrid, config: FerroOpticsConfig) => void;
  dispose: () => void;
  isWebGL2: boolean;
}

function compileShader(gl: WebGL2RenderingContext, type: number, src: string): WebGLShader | null {
  const sh = gl.createShader(type);
  if (!sh) return null;
  gl.shaderSource(sh, src);
  gl.compileShader(sh);
  if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
    gl.deleteShader(sh);
    return null;
  }
  return sh;
}

export function createFerrocellRenderer(canvas: HTMLCanvasElement): FerroWebGLHandle {
  const gl = canvas.getContext('webgl2', {
    alpha: false,
    antialias: false,
    depth: false,
    stencil: false,
    preserveDrawingBuffer: true,
  });

  if (gl) {
    const vs = compileShader(gl, gl.VERTEX_SHADER, VERTEX_SHADER_SRC);
    const fs = compileShader(gl, gl.FRAGMENT_SHADER, FRAGMENT_SHADER_SRC);
    const prog = gl.createProgram();

    if (vs && fs && prog) {
      gl.attachShader(prog, vs);
      gl.attachShader(prog, fs);
      gl.linkProgram(prog);

      if (gl.getProgramParameter(prog, gl.LINK_STATUS)) {
        const vao = gl.createVertexArray();
        const tex = gl.createTexture();
        gl.bindTexture(gl.TEXTURE_2D, tex);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);

        const locFieldTex = gl.getUniformLocation(prog, 'uFieldTex');
        const locGridSize = gl.getUniformLocation(prog, 'uGridSize');
        const locResolution = gl.getUniformLocation(prog, 'uResolution');
        const locMode = gl.getUniformLocation(prog, 'uMode');
        const locLedCount = gl.getUniformLocation(prog, 'uLedCount');
        const locNormLedCount = gl.getUniformLocation(prog, 'uNormLedCount');
        const locLedPos = gl.getUniformLocation(prog, 'uLedPos[0]');
        const locLedColor = gl.getUniformLocation(prog, 'uLedColor[0]');
        const locBaseColor = gl.getUniformLocation(prog, 'uBaseColor');
        const locBaseWavelength = gl.getUniformLocation(prog, 'uBaseWavelength');
        const locIsRainbow = gl.getUniformLocation(prog, 'uIsRainbow');
        const locSharpness = gl.getUniformLocation(prog, 'uSharpness');
        const locExposure = gl.getUniformLocation(prog, 'uExposure');
        const locObserverZ = gl.getUniformLocation(prog, 'uObserverZ');
        const locObserverPos = gl.getUniformLocation(prog, 'uObserverPos');
        const locFluidDilution = gl.getUniformLocation(prog, 'uFluidDilution');
        const locPolarizerRad = gl.getUniformLocation(prog, 'uPolarizerRad');
        const locStripMode = gl.getUniformLocation(prog, 'uStripMode');
        const locStripOffsetMm = gl.getUniformLocation(prog, 'uStripOffsetMm');
        const locCellRadiusMm = gl.getUniformLocation(prog, 'uCellRadiusMm');
        const locIsSquare = gl.getUniformLocation(prog, 'uIsSquare');
        const locCellHalfSideMm = gl.getUniformLocation(prog, 'uCellHalfSideMm');
        const locMirrorBacked = gl.getUniformLocation(prog, 'uMirrorBacked');
        const locGlassMilkiness = gl.getUniformLocation(prog, 'uGlassMilkiness');
        const locFilmRefractiveIndex = gl.getUniformLocation(prog, 'uFilmRefractiveIndex');
        const locFilmConfinement = gl.getUniformLocation(prog, 'uFilmConfinement');
        const locCritFieldGauss = gl.getUniformLocation(prog, 'uCritFieldGauss');
        const locHelicalFieldTwist = gl.getUniformLocation(prog, 'uHelicalFieldTwist');
        const locFaradayGyrotropy = gl.getUniformLocation(prog, 'uFaradayGyrotropy');
        const locBraggDispersion = gl.getUniformLocation(prog, 'uBraggDispersion');

        const ledPosBuf = new Float32Array(96 * 4);
        const ledColBuf = new Float32Array(96 * 4);
        let lastUploadedGrid: FerroFieldGrid | null = null;

        return {
          isWebGL2: true,
          render(grid: FerroFieldGrid, config: FerroOpticsConfig) {
            gl.viewport(0, 0, canvas.width, canvas.height);
            gl.useProgram(prog);
            gl.bindVertexArray(vao);

            gl.activeTexture(gl.TEXTURE0);
            gl.bindTexture(gl.TEXTURE_2D, tex);
            if (grid !== lastUploadedGrid) {
              gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
              gl.texImage2D(
                gl.TEXTURE_2D,
                0,
                gl.RGBA32F,
                grid.cols,
                grid.rows,
                0,
                gl.RGBA,
                gl.FLOAT,
                grid.packedRGBA
              );
              lastUploadedGrid = grid;
            }

            const colorSpec =
              FERRO_LED_COLORS.find((c) => c.id === config.colorId) ?? FERRO_LED_COLORS[7];

            const modeInt = config.mode === 'polarized_crossed' ? 1 : 0;

            let stripMode = 0;
            if (config.mode === 'darkfield_strip_h') stripMode = 1;
            else if (config.mode === 'darkfield_strip_v') stripMode = 2;
            else if (config.mode === 'darkfield_crossed') stripMode = 3;

            const leds = modeInt === 0 ? buildLedSources(config) : [];
            const nLeds = Math.min(96, leds.length);
            const normLedCount =
              config.mode === 'darkfield_crossed'
                ? Math.max(16, Math.round(config.ledCount) * 1.15)
                : config.mode === 'darkfield_directional'
                  ? Math.max(16, nLeds * 0.92)
                  : Math.max(1, nLeds);
            for (let i = 0; i < nLeds; i++) {
              const s = leds[i];
              ledPosBuf[i * 4] = s.x;
              ledPosBuf[i * 4 + 1] = s.y;
              ledPosBuf[i * 4 + 2] = s.z;
              ledPosBuf[i * 4 + 3] = 1.0;

              ledColBuf[i * 4] = s.r;
              ledColBuf[i * 4 + 1] = s.g;
              ledColBuf[i * 4 + 2] = s.b;
              ledColBuf[i * 4 + 3] = s.wavelengthNm;
            }

            gl.uniform1i(locFieldTex, 0);
            gl.uniform2i(locGridSize, grid.cols, grid.rows);
            gl.uniform2f(locResolution, canvas.width, canvas.height);
            gl.uniform1i(locMode, modeInt);
            gl.uniform1i(locLedCount, nLeds);
            gl.uniform1f(locNormLedCount, normLedCount);
            if (nLeds > 0) {
              gl.uniform4fv(locLedPos, ledPosBuf);
              gl.uniform4fv(locLedColor, ledColBuf);
            }
            gl.uniform3f(
              locBaseColor,
              colorSpec.rgbLinear[0],
              colorSpec.rgbLinear[1],
              colorSpec.rgbLinear[2]
            );
            gl.uniform1f(locBaseWavelength, colorSpec.wavelengthNm);
            gl.uniform1i(
              locIsRainbow,
              config.colorId === 'rainbow' || config.colorId === 'wheeler_rgb' ? 1 : 0
            );
            gl.uniform1f(locSharpness, config.sharpness);
            gl.uniform1f(locExposure, config.exposure);
            gl.uniform1f(locObserverZ, config.observerHeightMm);
            const tiltRad = (Math.max(0, Math.min(78, config.observerTiltDeg ?? 0)) * Math.PI) / 180;
            const azRad = ((config.observerAzimuthDeg ?? 90) * Math.PI) / 180;
            const obsR = config.observerHeightMm;
            const obsX = obsR * Math.sin(tiltRad) * Math.cos(azRad);
            const obsY = obsR * Math.sin(tiltRad) * Math.sin(azRad);
            const obsZ = Math.max(15, obsR * Math.cos(tiltRad));
            gl.uniform3f(locObserverPos, obsX, obsY, obsZ);
            gl.uniform1f(
              locFluidDilution,
              Math.max(0, Math.min(6, config.fluidDilutionRatio ?? 2.5))
            );
            gl.uniform1f(locPolarizerRad, (-config.polarizerAngleDeg * Math.PI) / 180.0);
            gl.uniform1f(locStripMode, stripMode);
            gl.uniform1f(locStripOffsetMm, config.stripOffsetMm);
            gl.uniform1f(locCellRadiusMm, FERROCELL_RADIUS_MM);
            gl.uniform1i(locIsSquare, config.lensShape === 'square' ? 1 : 0);
            gl.uniform1f(locCellHalfSideMm, FERROCELL_HALF_SIDE_MM);
            gl.uniform1i(locMirrorBacked, config.mirrorBacked ? 1 : 0);
            gl.uniform1f(
              locGlassMilkiness,
              Math.max(0, Math.min(1, config.glassMilkiness ?? 0))
            );
            gl.uniform1f(
              locFilmRefractiveIndex,
              Math.max(1.0, Math.min(2.2, config.filmRefractiveIndex ?? 1.47))
            );
            gl.uniform1f(
              locFilmConfinement,
              Math.max(0.05, Math.min(1.5, config.filmConfinement ?? 0.42))
            );
            gl.uniform1f(
              locCritFieldGauss,
              Math.max(0.05, Math.min(120.0, config.critFieldGauss ?? 0.85))
            );
            gl.uniform1f(
              locHelicalFieldTwist,
              Math.max(-1.0, Math.min(1.0, config.helicalFieldTwist ?? 0.0))
            );
            gl.uniform1f(
              locFaradayGyrotropy,
              Math.max(-1.0, Math.min(1.0, config.faradayGyrotropy ?? 0.0))
            );
            gl.uniform1f(
              locBraggDispersion,
              Math.max(0.0, Math.min(1.0, config.braggDispersion ?? 0.0))
            );

            gl.drawArrays(gl.TRIANGLES, 0, 6);
          },
          dispose() {
            lastUploadedGrid = null;
            if (tex) gl.deleteTexture(tex);
            if (vao) gl.deleteVertexArray(vao);
            gl.deleteProgram(prog);
            gl.deleteShader(vs);
            gl.deleteShader(fs);
          },
        };
      }
    }
  }

  // Awaryjny renderer programowy 2D (z reużywanym buforem i szybkim odrzucaniem ciemnych diod)
  const ctx = canvas.getContext('2d');
  let tmpCanvas: HTMLCanvasElement | null = null;
  let tmpCtx: CanvasRenderingContext2D | null = null;
  let cachedImg: ImageData | null = null;
  let cachedW = 0;
  let cachedH = 0;

  return {
    isWebGL2: false,
    render(grid: FerroFieldGrid, config: FerroOpticsConfig) {
      if (!ctx) return;
      const w = grid.cols;
      const h = grid.rows;
      if (!cachedImg || cachedW !== w || cachedH !== h) {
        cachedImg = ctx.createImageData(w, h);
        cachedW = w;
        cachedH = h;
        tmpCanvas = document.createElement('canvas');
        tmpCanvas.width = w;
        tmpCanvas.height = h;
        tmpCtx = tmpCanvas.getContext('2d');
      }
      const img = cachedImg;
      const out = img.data;
      const src = grid.packedRGBA;
      const leds = buildLedSources(config);
      const colorSpec =
        FERRO_LED_COLORS.find((c) => c.id === config.colorId) ?? FERRO_LED_COLORS[7];
      const polRad = (-config.polarizerAngleDeg * Math.PI) / 180;

      for (let r = 0; r < h; r++) {
        const yMm = -100 + (200 * r) / (h - 1);
        const Y = -yMm;
        for (let c = 0; c < w; c++) {
          const xMm = -100 + (200 * c) / (w - 1);
          const X = xMm;
          const idx4 = (r * w + c) * 4;

          const isOut =
            config.lensShape === 'square'
              ? Math.max(Math.abs(X), Math.abs(Y)) > FERROCELL_HALF_SIDE_MM + 0.5
              : Math.hypot(X, Y) > FERROCELL_RADIUS_MM + 0.5;
          if (isOut) {
            out[idx4] = 2;
            out[idx4 + 1] = 6;
            out[idx4 + 2] = 23;
            out[idx4 + 3] = 255;
            continue;
          }

          const bxRaw = src[idx4];
          const byRaw = src[idx4 + 1];
          const bz = src[idx4 + 2];
          const poleSign = src[idx4 + 3];
          const bMag = Math.hypot(bxRaw, byRaw, bz);
          const nFilm = Math.max(1.0, config.filmRefractiveIndex ?? 1.47);
          const [bx, by] = applyHelicalFieldTwistXY(
            bxRaw,
            byRaw,
            bz,
            config.helicalFieldTwist ?? 0.0,
            poleSign
          );
          const bPar = Math.hypot(bx, by);

          const filmConf = Math.max(0.05, config.filmConfinement ?? 0.42);
          const wz = computeFerrocellStericKappaZ(bMag, filmConf);
          const bEffZ = bz * wz;
          const bEffLen = Math.max(Math.hypot(bPar, bEffZ), 1e-5);
          const bCrit = Math.max(0.05, config.critFieldGauss ?? 0.85);
          const chainOrder = (bMag * bMag) / (bMag * bMag + bCrit * bCrit);
          const bHz = bEffZ / bEffLen;
          const sin2Zen = Math.max(0, 1 - bHz * bHz);
          const zenSmooth = Math.max(0, Math.min(1, (sin2Zen - 0.006) / 0.134));
          const align = chainOrder * zenSmooth * zenSmooth * (3 - 2 * zenSmooth);
          const milk = Math.max(0, Math.min(1, config.glassMilkiness ?? 0));
          const milkLin = milk * milk;
          const rNorm2d =
            config.lensShape === 'square'
              ? Math.max(Math.abs(X), Math.abs(Y)) / FERROCELL_HALF_SIDE_MM
              : Math.hypot(X, Y) / FERROCELL_RADIUS_MM;
          const rim2d = rNorm2d > 0.935 ? Math.min(1, (rNorm2d - 0.935) / 0.06) : 0;
          const frostR = 0.0013 + milkLin * 0.068 + milk * rim2d * 0.11;
          const frostG = 0.0014 + milkLin * 0.078 + milk * rim2d * 0.14;
          const frostB = 0.0019 + milkLin * 0.092 + milk * rim2d * 0.18;
          const bSatMie = (bMag * bMag) / (bMag * bMag + 650 * 650);

          let rr = 0;
          let gg = 0;
          let bb = 0;

          if (config.mode === 'polarized_crossed') {
            const faradayGyr = Math.max(-1.0, Math.min(1.0, config.faradayGyrotropy ?? 0.0));
            const passMul = config.mirrorBacked ? 2.0 : 1.0;
            const wl = Math.max(400, colorSpec.wavelengthNm);
            const thetaF =
              faradayGyr *
              passMul *
              0.68 *
              (bz / (Math.abs(bz) + 260)) *
              (550 / wl);
            const thetaM = Math.atan2(by, bx);
            const bNorm = bPar / (bPar + 95);
            const deltaRad = ((46 * passMul * bNorm * Math.PI) / 180) * (550 / wl);
            const tPar = 0.88;
            const tPerp = 0.88 - 0.62 * bNorm;
            const bzOpt = 0.30 * bz;
            const polAlign = (bPar * bPar) / (bPar * bPar + bzOpt * bzOpt + 26 * 26);
            const s2 = Math.sqrt(polAlign) * Math.sin(2 * (thetaM - polRad));
            const sF = Math.sqrt(chainOrder) * Math.sin(thetaF) * 1.28;
            const reJ = 0.5 * Math.cos(0.5 * deltaRad) * ((tPar - tPerp) * s2 + (tPar + tPerp) * sF);
            const imJ = 0.5 * Math.sin(0.5 * deltaRad) * ((tPar + tPerp) * s2 + (tPar - tPerp) * sF);
            const intensity = 4 * (reJ * reJ + imJ * imJ) * config.exposure * 2.35;
            const mieEff = computeMagnetiteMieEfficiency(wl, bSatMie);
            let polR = colorSpec.rgbLinear[0] * mieEff * intensity;
            let polG = colorSpec.rgbLinear[1] * mieEff * intensity;
            let polB = colorSpec.rgbLinear[2] * mieEff * intensity;
            if (Math.abs(faradayGyr) > 0.001) {
              const nsSign = bz / (Math.abs(bz) + 140);
              const gMix = Math.min(1, Math.abs(faradayGyr));
              polR *= 1 + 0.24 * nsSign * gMix;
              polG *= 1 - 0.04 * Math.abs(nsSign) * gMix;
              polB *= 1 - 0.24 * nsSign * gMix;
            }
            rr += polR;
            gg += polG;
            bb += polB;
          } else {
            const bHx = bx / bEffLen;
            const bHy = by / bEffLen;
            const isSq = config.lensShape === 'square';
            const isRainbowMode = config.colorId === 'rainbow' || config.colorId === 'wheeler_rgb';
            const baseMie = computeMagnetiteMieEfficiency(colorSpec.wavelengthNm, bSatMie);

            const tiltRad2d = (Math.max(0, Math.min(78, config.observerTiltDeg ?? 0)) * Math.PI) / 180;
            const azRad2d = ((config.observerAzimuthDeg ?? 90) * Math.PI) / 180;
            const obsR2d = config.observerHeightMm;
            const rx = obsR2d * Math.sin(tiltRad2d) * Math.cos(azRad2d) - X;
            const ry = obsR2d * Math.sin(tiltRad2d) * Math.sin(azRad2d) - Y;
            const rz = Math.max(15, obsR2d * Math.cos(tiltRad2d));
            const rInv = 1 / Math.hypot(rx, ry, rz);
            const rFilmX = (rx * rInv) / nFilm;
            const rFilmY = (ry * rInv) / nFilm;
            const rFilmZ = Math.sqrt(Math.max(0, 1 - rFilmX * rFilmX - rFilmY * rFilmY));
            const rFLen = Math.hypot(rFilmX, rFilmY, rFilmZ) || 1;
            const rHx = rFilmX / rFLen;
            const rHy = rFilmY / rFLen;
            const rHz = rFilmZ / rFLen;

            const singleBoost = leds.length === 1 ? 1.4 : 1.0;
            const sigma = (0.018 * singleBoost) / config.sharpness;
            const inv2Sig2 = 1 / (2 * sigma * sigma);
            const mirrorNorm = config.mirrorBacked ? 1 / 1.22 : 1;
            const normCount =
              config.mode === 'darkfield_crossed'
                ? Math.max(16, Math.round(config.ledCount) * 1.15)
                : config.mode === 'darkfield_directional'
                  ? Math.max(16, leds.length * 0.92)
                  : Math.max(1, leds.length);
            const norm =
              ((config.exposure * 1.82 * (leds.length === 1 ? 1.35 : 1.0)) /
                Math.max(1, normCount * 0.088)) *
              mirrorNorm;

            const rMirZ = -7.5 - config.observerHeightMm;
            const rMirInv = 1 / Math.hypot(rx, ry, rMirZ);
            const rmX = (rx * rMirInv) / nFilm;
            const rmY = (ry * rMirInv) / nFilm;
            const rmZ = -Math.sqrt(Math.max(0, 1 - rmX * rmX - rmY * rmY));
            const rMirHx = rmX;
            const rMirHy = rmY;
            const rMirHz = rmZ;
            const bMirZ = bz * Math.max(wz, 0.14);
            const invBMir = 1 / Math.max(Math.hypot(bPar, bMirZ), 1e-5);
            const bMirHx = bx * invBMir;
            const bMirHy = by * invBMir;
            const bMirHz = bMirZ * invBMir;

            for (let k = 0; k < leds.length; k++) {
              const L = leds[k];
              if (L.r + L.g + L.b < 0.001) continue;
              const lz =
                config.mode === 'darkfield_strip_h' ||
                config.mode === 'darkfield_strip_v' ||
                config.mode === 'darkfield_crossed'
                  ? -5.5
                  : L.z;
              const dx = X - L.x;
              const dy = Y - L.y;
              const dz = -lz;
              const d2 = dx * dx + dy * dy + dz * dz + 1e-6;
              let ihx: number;
              let ihy: number;
              let ihz: number;
              if (Math.abs(lz) < 4.0) {
                [ihx, ihy, ihz] = refractRimAirToFilm3D(
                  L.x,
                  L.y,
                  lz,
                  X,
                  Y,
                  nFilm,
                  isSq,
                  FERROCELL_RADIUS_MM
                );
              } else {
                const invD = 1 / Math.sqrt(d2);
                ihx = (dx * invD) / nFilm;
                ihy = (dy * invD) / nFilm;
                ihz =
                  (dz >= 0 ? 1 : -1) * Math.sqrt(Math.max(0, 1 - ihx * ihx - ihy * ihy));
              }
              const mieLed = isRainbowMode
                ? computeMagnetiteMieEfficiency(L.wavelengthNm, bSatMie)
                : baseMie;
              const nx = rHx - ihx;
              const ny = rHy - ihy;
              const nz = rHz - ihz;
              const nLen2 = nx * nx + ny * ny + nz * nz + 1e-8;
              const cosPsi = (bHx * nx + bHy * ny + bHz * nz) / Math.sqrt(nLen2);
              const t = cosPsi * cosPsi * inv2Sig2;
              if (t < 14.0) {
                const wgt = align * Math.exp(-t) * (1 / (1 + 0.000018 * d2)) * norm * mieLed;
                rr += L.r * wgt;
                gg += L.g * wgt;
                bb += L.b * wgt;
              }
              if (config.mirrorBacked) {
                const mx = rMirHx - ihx;
                const my = rMirHy - ihy;
                const mz = rMirHz - ihz;
                const mLen2 = mx * mx + my * my + mz * mz + 1e-8;
                const cosMir = (bMirHx * mx + bMirHy * my + bMirHz * mz) / Math.sqrt(mLen2);
                const tMir = cosMir * cosMir * inv2Sig2 * 0.85;
                if (tMir < 14.0) {
                  const wMir =
                    0.5 * align * Math.exp(-tMir) * (1 / (1 + 0.000018 * d2)) * norm * mieLed;
                  rr += L.r * wMir;
                  gg += L.g * wMir;
                  bb += L.b * wMir;
                }
              }
            }
          }

          const streakBoost = 1 + milk * 0.7;
          const dirR = rr * streakBoost;
          const dirG = gg * streakBoost;
          const dirB = bb * streakBoost;
          const dirPeak = Math.max(dirR, dirG, dirB);
          const frostDamp = milk > 0 ? 1 / (1 + dirPeak * 1.25) : 1;
          const totR = frostR * frostDamp + dirR;
          const totG = frostG * frostDamp + dirG;
          const totB = frostB * frostDamp + dirB;

          out[idx4] = Math.min(255, Math.round(Math.pow(1 - Math.exp(-totR), 1 / 2.15) * 255));
          out[idx4 + 1] = Math.min(255, Math.round(Math.pow(1 - Math.exp(-totG), 1 / 2.15) * 255));
          out[idx4 + 2] = Math.min(255, Math.round(Math.pow(1 - Math.exp(-totB), 1 / 2.15) * 255));
          out[idx4 + 3] = 255;
        }
      }

      if (tmpCtx && tmpCanvas) {
        tmpCtx.putImageData(img, 0, 0);
        ctx.imageSmoothingEnabled = true;
        ctx.drawImage(tmpCanvas, 0, 0, canvas.width, canvas.height);
      }
    },
    dispose() {
      tmpCanvas = null;
      tmpCtx = null;
      cachedImg = null;
    },
  };
}
