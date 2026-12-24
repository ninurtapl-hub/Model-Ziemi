export type PatternedSurfaceKind =
  | 'ribbed_tubes'
  | 'crossed_90'
  | 'triple_60'
  | 'stamped_hex'
  | 'circular_scratches'
  | 'radial_grooves'
  | 'grooved_rainbow_disc';

export type LampLayoutMode = 'single' | 'pair' | 'quad_210a' | 'ring_18';

export type LampColorPaletteMode = 'warm_white' | 'multicolor';

export interface BackLampSource {
  id: string;
  label: string;
  xMm: number;
  yMm: number;
  /** RGB w przedziale 0..1 */
  rgb: [number, number, number];
  intensity: number;
}

export interface ObserverEye3D {
  xMm: number;
  yMm: number;
  zMm: number;
}

export interface RibbedGlassConfig {
  surfaceKind: PatternedSurfaceKind;
  /** Kąt orientacji rowków / rurek / siatki w stopniach (0° = rowki poziome -> smuga pionowa) */
  plateAngleDeg: number;
  /** Szerokość kątowa rozmycia podłużnego rowków (sigma_parallel) */
  grooveSigma: number;
  /** Poprzeczny zasięg wachlarza ugięcia na zaokrąglonym grzbiecie rowka / rurki */
  lateralSpread: number;
  /** Odległość lampek za szybą (lampki leżą w płaszczyźnie z = -lampDepthMm < 0) */
  lampDepthMm: number;
  /** Położenie oka obserwatora przed szybą (z = eye.zMm > 0) */
  eye: ObserverEye3D;
  /** Lista aktywnych lampek za szybą */
  lamps: BackLampSource[];
  /** Widoczność struktury rowków samej szyby w tle */
  grooveOverlayStrength: number;
  /** Stopień mleczności / zmatowienia tafli szkła (0 = ciemnia i czyste szkło, 0.6+ = mleczna szyba) */
  milkiness?: number;
  /** Wzmocnienie jasności smug */
  exposure: number;
}

export interface ProjectedLampOnGlass {
  id: string;
  label: string;
  xMm: number;
  yMm: number;
  rgb: [number, number, number];
}

export interface TubeCrossSectionRay {
  impactFactor: number;
  entryPoint: [number, number];
  exitPoint: [number, number];
  incomingStart: [number, number];
  outgoingEnd: [number, number];
  internalBouncePoint?: [number, number];
  internalBounceExitEnd?: [number, number];
  deflectionAngleDeg: number;
  transmittedWeight: number;
}

export interface RibbedGlassPreset {
  id: string;
  shortLabel: string;
  title: string;
  subtitle: string;
  surfaceKind: PatternedSurfaceKind;
  plateAngleDeg: number;
  grooveSigma: number;
  lateralSpread: number;
  lampLayout: LampLayoutMode;
  colorMode: LampColorPaletteMode;
  lampDepthMm: number;
  eye: ObserverEye3D;
  milkiness?: number;
  autoHeadSway?: boolean;
}

export const RIBBED_PLATE_HALF_EXTENT_MM = 95;

export const SURFACE_KIND_SPECS: Array<{
  id: PatternedSurfaceKind;
  shortLabel: string;
  fullLabel: string;
  mechanismNote: string;
}> = [
  {
    id: 'ribbed_tubes',
    shortLabel: 'Prążki / Rurki',
    fullLabel: 'Szkło prążkowane / rząd przezroczystych rurek (Rys. 2.10a–b, 2.10A)',
    mechanismNote:
      'Załamanie i odbicie na zaokrąglonych grzbietach rozrzuca światło wyłącznie prostopadle do osi rowków — jasna smuga przecina każdą lampkę pod kątem 90° do prążków.',
  },
  {
    id: 'crossed_90',
    shortLabel: 'Krzyż 90°',
    fullLabel: 'Dwie skrzyżowane warstwy prążków pod kątem 90°',
    mechanismNote:
      'Dwie prostopadłe warstwy rowków tworzą na każdej lampce czteroramienny krzyż, który przesuwa się po szybie razem z ruchem głowy obserwatora.',
  },
  {
    id: 'triple_60',
    shortLabel: 'Siatka 3× (60°)',
    fullLabel: 'Potrójna siatka przezroczystych żyłek 0° / 60° / 120° (Rys. 2.10c–d)',
    mechanismNote:
      'Trzy warstwy włókien obrócone co 60° składają trzy smugi kociego oka w sześcioramienną gwiazdę (asteryzm znany z szafirów gwiaździstych).',
  },
  {
    id: 'stamped_hex',
    shortLabel: 'Tłoczona 6-kąt',
    fullLabel: 'Szkło tłoczone w sześciokątne wypukłości (Rys. 2.10A, str. 31)',
    mechanismNote:
      'Sześciokątne kopułki wytłoczone w szkle uginają promienie pod stałym kątem nachylenia ścianek, tworząc świetliste pierścienie przecinające się w przestrzeni między lampkami.',
  },
  {
    id: 'circular_scratches',
    shortLabel: 'Rysy kołowe',
    fullLabel: 'Szczotkowana półkula / tarcza z okrągłymi rysami (Rys. 2.10B)',
    mechanismNote:
      'Gdy rysy biegną po współśrodkowych okręgach, kierunek prostopadły do rys celuje promieniście przez środek tarczy, a krzywizna półkuli wygina smugi przy ruchu głowy.',
  },
  {
    id: 'radial_grooves',
    shortLabel: 'Rowki promieniste',
    fullLabel: 'Promieniste rowki wokół środka — odpowiednik mikroigieł nad biegunem magnesu',
    mechanismNote:
      'Sztywne rowki rozchodzące się promieniście ze środka mają identyczną geometrię jak igły magnetytu wokół bieguna: bez magnesu i bez cieczy rysują te same zamknięte pętle i rozetę.',
  },
  {
    id: 'grooved_rainbow_disc',
    shortLabel: 'Płyta tęczowa',
    fullLabel: 'Gęste równe ścieżki 1,6 µm kontra nieregularne prążki (Rys. 2.4a–b)',
    mechanismNote:
      'Stały mikroskopijny odstęp sąsiednich rowków (1,6 µm) dodaje warunek zgodności faz dla poszczególnych barw, rozszczepiając białą smugę na tęczowe skrzydła ugięcia.',
  },
];

const WARM_WHITE_RGB: [number, number, number] = [1.0, 0.94, 0.82];

const MULTICOLOR_QUAD_PALETTE: Array<{
  label: string;
  rgb: [number, number, number];
}> = [
  { label: 'Czerwona', rgb: [1.0, 0.3, 0.24] },
  { label: 'Złota', rgb: [1.0, 0.82, 0.22] },
  { label: 'Zielona', rgb: [0.24, 0.94, 0.48] },
  { label: 'Błękitna', rgb: [0.28, 0.72, 1.0] },
];

export function buildLampSourcesForLayout(
  layout: LampLayoutMode,
  colorMode: LampColorPaletteMode
): BackLampSource[] {
  if (layout === 'single') {
    return [
      {
        id: 'lamp-1',
        label: 'Lampka 1',
        xMm: 0,
        yMm: 0,
        rgb: colorMode === 'warm_white' ? WARM_WHITE_RGB : [1.0, 0.86, 0.32],
        intensity: 1.0,
      },
    ];
  }

  if (layout === 'pair') {
    return [
      {
        id: 'lamp-1',
        label: 'Lampka lewa',
        xMm: -34,
        yMm: -10,
        rgb: colorMode === 'warm_white' ? WARM_WHITE_RGB : [1.0, 0.34, 0.26],
        intensity: 1.0,
      },
      {
        id: 'lamp-2',
        label: 'Lampka prawa',
        xMm: 34,
        yMm: 14,
        rgb: colorMode === 'warm_white' ? WARM_WHITE_RGB : [0.28, 0.78, 1.0],
        intensity: 1.0,
      },
    ];
  }

  if (layout === 'quad_210a') {
    const coords: Array<[number, number]> = [
      [-34, 28],
      [32, 30],
      [-30, -30],
      [36, -26],
    ];
    return coords.map(([xMm, yMm], idx) => ({
      id: `lamp-${idx + 1}`,
      label: `Lampka ${idx + 1}`,
      xMm,
      yMm,
      rgb:
        colorMode === 'warm_white'
          ? WARM_WHITE_RGB
          : MULTICOLOR_QUAD_PALETTE[idx % MULTICOLOR_QUAD_PALETTE.length].rgb,
      intensity: 0.96,
    }));
  }

  // Wianuszek 18 diod na obwodzie (jak pierścień oświetlający w soczewce Ferrocell)
  const ringCount = 18;
  const ringRadiusMm = 74;
  const ringLamps: BackLampSource[] = [];
  for (let i = 0; i < ringCount; i++) {
    const angle = (i / ringCount) * Math.PI * 2;
    const paletteEntry = MULTICOLOR_QUAD_PALETTE[i % MULTICOLOR_QUAD_PALETTE.length];
    ringLamps.push({
      id: `ring-lamp-${i + 1}`,
      label: `Dioda ${i + 1}`,
      xMm: Number((ringRadiusMm * Math.cos(angle)).toFixed(2)),
      yMm: Number((ringRadiusMm * Math.sin(angle)).toFixed(2)),
      rgb: colorMode === 'warm_white' ? WARM_WHITE_RGB : paletteEntry.rgb,
      intensity: 0.86,
    });
  }
  return ringLamps;
}

export const RIBBED_GLASS_PRESETS: RibbedGlassPreset[] = [
  {
    id: 'single_ribbed_90',
    shortLabel: '1. Smuga 90°',
    title: '1. Jedna lampka za szkłem prążkowanym — smuga prostopadła do rowków (Rys. 2.10a–b)',
    subtitle: 'Poziome prążki rozciągają obraz lampki w pionową świetlistą linię (kocie oko)',
    surfaceKind: 'ribbed_tubes',
    plateAngleDeg: 0,
    grooveSigma: 0.036,
    lateralSpread: 0.62,
    lampLayout: 'single',
    colorMode: 'warm_white',
    lampDepthMm: 95,
    eye: { xMm: 0, yMm: 0, zMm: 220 },
    milkiness: 0.62,
    autoHeadSway: false,
  },
  {
    id: 'head_parallax_210e',
    shortLabel: '2. Ruch głowy',
    title: '2. Ruch głowy obserwatora — wędrówka smugi po szybie (Rys. 2.10e)',
    subtitle: 'Gdy przesuwasz oko w bok, smuga sunie po nieruchomych rowkach razem z pozornym obrazem lampki',
    surfaceKind: 'ribbed_tubes',
    plateAngleDeg: 0,
    grooveSigma: 0.036,
    lateralSpread: 0.64,
    lampLayout: 'single',
    colorMode: 'warm_white',
    lampDepthMm: 105,
    eye: { xMm: 46, yMm: 0, zMm: 210 },
    milkiness: 0.62,
    autoHeadSway: true,
  },
  {
    id: 'four_lamps_tubes_210a',
    shortLabel: '3. 4 lampki',
    title: '3. Cztery lampki za rzędem przezroczystych rurek (Rys. 2.10A)',
    subtitle: 'Każda lampka tworzy własny stożek załamań — smugi krzyżują się pod lekkim skosem rowków',
    surfaceKind: 'ribbed_tubes',
    plateAngleDeg: 22,
    grooveSigma: 0.034,
    lateralSpread: 0.66,
    lampLayout: 'quad_210a',
    colorMode: 'multicolor',
    lampDepthMm: 95,
    eye: { xMm: 0, yMm: 0, zMm: 220 },
    milkiness: 0.58,
    autoHeadSway: false,
  },
  {
    id: 'triple_grid_star_210cd',
    shortLabel: '4. Gwiazda 6×',
    title: '4. Potrójna siatka żyłek 0° / 60° / 120° — sześcioramienna gwiazda (Rys. 2.10c–d)',
    subtitle: 'Trzy skrzyżowane kierunki włókien dają sześcioramienny asteryzm na każdej lampce',
    surfaceKind: 'triple_60',
    plateAngleDeg: 0,
    grooveSigma: 0.028,
    lateralSpread: 0.56,
    lampLayout: 'pair',
    colorMode: 'multicolor',
    lampDepthMm: 90,
    eye: { xMm: 0, yMm: 0, zMm: 220 },
    milkiness: 0.5,
    autoHeadSway: false,
  },
  {
    id: 'stamped_hex_rings',
    shortLabel: '5. Sześciokąty',
    title: '5. Szkło tłoczone w sześciokąty — świetliste pierścienie między lampkami (str. 31)',
    subtitle: 'Nachylone ścianki wytłoczonych komórek tworzą wokół lampek przecinające się aureole',
    surfaceKind: 'stamped_hex',
    plateAngleDeg: 0,
    grooveSigma: 0.045,
    lateralSpread: 0.58,
    lampLayout: 'quad_210a',
    colorMode: 'warm_white',
    lampDepthMm: 95,
    eye: { xMm: 0, yMm: 0, zMm: 220 },
    milkiness: 0.58,
    autoHeadSway: false,
  },
  {
    id: 'radial_vs_ferrocell',
    shortLabel: '6. Rozeta bez pola',
    title: '6. Promieniste rowki i wianuszek 18 diod — ta sama rozeta co w soczewce!',
    subtitle: 'Zwykła porysowana promieniście płytka bez kropli ferrofluidu rysuje identyczne pętle jak biegun magnesu',
    surfaceKind: 'radial_grooves',
    plateAngleDeg: 0,
    grooveSigma: 0.032,
    lateralSpread: 0.68,
    lampLayout: 'ring_18',
    colorMode: 'warm_white',
    lampDepthMm: 18,
    eye: { xMm: 0, yMm: 0, zMm: 230 },
    milkiness: 0.36,
    autoHeadSway: false,
  },
  {
    id: 'rainbow_grooved_disc_24a',
    shortLabel: '7. Tęcza 1,6 µm',
    title: '7. Płyta z równymi rowkami 1,6 µm — rozszczepienie tęczowe kontra gładka smuga (Rys. 2.4a)',
    subtitle: 'Stały odstęp ścieżek rozkłada białe światło na barwne rzędy ugięcia wzdłuż łuku kociego oka',
    surfaceKind: 'grooved_rainbow_disc',
    plateAngleDeg: 0,
    grooveSigma: 0.034,
    lateralSpread: 0.72,
    lampLayout: 'pair',
    colorMode: 'warm_white',
    lampDepthMm: 95,
    eye: { xMm: 0, yMm: -18, zMm: 220 },
    milkiness: 0.3,
    autoHeadSway: false,
  },
];

/**
 * Rzutuje położenie lampki (z = -lampDepthMm < 0) wzdłuż prostej do oka obserwatora (z = eye.zMm > 0)
 * na płaszczyznę szyby z = 0. Punkt ten zawsze spełnia R_hat == I_hat (kotwica każdej smugi).
 */
export function projectLampToGlassPlane(
  lamp: BackLampSource,
  lampDepthMm: number,
  eye: ObserverEye3D
): ProjectedLampOnGlass {
  const dLamp = Math.max(5, lampDepthMm);
  const dEye = Math.max(20, eye.zMm);
  const denom = dEye + dLamp;
  const xMm = (dEye * lamp.xMm + dLamp * eye.xMm) / denom;
  const yMm = (dEye * lamp.yMm + dLamp * eye.yMm) / denom;
  return {
    id: lamp.id,
    label: lamp.label,
    xMm,
    yMm,
    rgb: lamp.rgb,
  };
}

const RAINBOW_SPECTRAL_BANDS: Array<{
  wavelengthUm: number;
  rgbWeight: [number, number, number];
}> = [
  { wavelengthUm: 0.435, rgbWeight: [0.16, 0.04, 0.95] },
  { wavelengthUm: 0.475, rgbWeight: [0.0, 0.46, 1.0] },
  { wavelengthUm: 0.515, rgbWeight: [0.04, 0.92, 0.44] },
  { wavelengthUm: 0.555, rgbWeight: [0.42, 0.98, 0.06] },
  { wavelengthUm: 0.59, rgbWeight: [0.98, 0.78, 0.02] },
  { wavelengthUm: 0.635, rgbWeight: [1.0, 0.24, 0.02] },
];

/**
 * Oblicza liniowe składowe jasności RGB [0..1+] w punkcie (xMm, yMm, z_surf) na prążkowanej szybie
 * widziane przez obserwatora w punkcie config.eye.
 */
export function evaluatePatternedGlassPixelRGB(
  xMm: number,
  yMm: number,
  config: RibbedGlassConfig
): [number, number, number] {
  const {
    surfaceKind,
    plateAngleDeg,
    grooveSigma,
    lateralSpread,
    lampDepthMm,
    eye,
    lamps,
    exposure,
  } = config;

  const dLamp = Math.max(5, lampDepthMm);
  const dEye = Math.max(20, eye.zMm);
  const sigmaPar = Math.max(0.012, grooveSigma);
  const invTwoSigmaSq = 1 / (2 * sigmaPar * sigmaPar);
  const sigmaLat = Math.max(0.14, lateralSpread);
  const invTwoLatSq = 1 / (2 * sigmaLat * sigmaLat);

  // Dla szczotkowanej półkuli (Rys. 2.10B) uwzględniamy wypukłość z_surf(r) >= 0
  const rSq = xMm * xMm + yMm * yMm;
  const rCenter = Math.sqrt(rSq);
  const zSurfMm =
    surfaceKind === 'circular_scratches'
      ? 22 * Math.max(0, 1 - rSq / (108 * 108))
      : 0;

  // Wektor jednostkowy R_hat od punktu na szybie do oka obserwatora
  const rxRaw = eye.xMm - xMm;
  const ryRaw = eye.yMm - yMm;
  const rzRaw = dEye - zSurfMm;
  const rDist = Math.hypot(rxRaw, ryRaw, rzRaw) || 1;
  const rHatX = rxRaw / rDist;
  const rHatY = ryRaw / rDist;

  // Przygotuj lokalne kierunki styczne rowków t_s = (tx, ty)
  const baseRad = (plateAngleDeg * Math.PI) / 180;
  let tangentCount = 0;
  let t0x = 1;
  let t0y = 0;
  let t1x = 0;
  let t1y = 1;
  let t2x = 0;
  let t2y = 0;

  if (surfaceKind === 'ribbed_tubes') {
    tangentCount = 1;
    t0x = Math.cos(baseRad);
    t0y = Math.sin(baseRad);
  } else if (surfaceKind === 'crossed_90') {
    tangentCount = 2;
    t0x = Math.cos(baseRad);
    t0y = Math.sin(baseRad);
    t1x = -t0y;
    t1y = t0x;
  } else if (surfaceKind === 'triple_60') {
    tangentCount = 3;
    t0x = Math.cos(baseRad);
    t0y = Math.sin(baseRad);
    t1x = Math.cos(baseRad + Math.PI / 3);
    t1y = Math.sin(baseRad + Math.PI / 3);
    t2x = Math.cos(baseRad + (2 * Math.PI) / 3);
    t2y = Math.sin(baseRad + (2 * Math.PI) / 3);
  } else if (
    surfaceKind === 'circular_scratches' ||
    surfaceKind === 'grooved_rainbow_disc'
  ) {
    tangentCount = 1;
    if (rCenter > 0.35) {
      t0x = -yMm / rCenter;
      t0y = xMm / rCenter;
    } else {
      t0x = 1;
      t0y = 0;
    }
  } else if (surfaceKind === 'radial_grooves') {
    tangentCount = 1;
    if (rCenter > 0.35) {
      t0x = xMm / rCenter;
      t0y = yMm / rCenter;
    } else {
      t0x = 1;
      t0y = 0;
    }
  }

  const milk = Math.max(0, Math.min(1, config.milkiness ?? 0));
  const lampCountNorm = lamps.length > 4 ? 4 / lamps.length : 1;

  // Bazowa mleczna biel matowego szkła (rozproszone światło otoczenia w masie mlecznej szyby)
  const frostAmbientR = 0.012 + milk * 0.52;
  const frostAmbientG = 0.016 + milk * 0.56;
  const frostAmbientB = 0.026 + milk * 0.61;

  // Miękka poświata lampek rozproszona izotropowo w mlecznej strukturze szyby
  let milkDiffuseR = 0;
  let milkDiffuseG = 0;
  let milkDiffuseB = 0;

  // Kierunkowe smugi załamania/odbicia na rowkach oraz bezpośredni rdzeń żarnika
  let dirR = 0;
  let dirG = 0;
  let dirB = 0;

  const streakContrastBoost = 1 + milk * 1.15;

  for (let m = 0; m < lamps.length; m++) {
    const lamp = lamps[m];
    // Wektor jednostkowy I_hat od lampki (x_L, y_L, -dLamp) do punktu na szybie (x, y, zSurf)
    const ixRaw = xMm - lamp.xMm;
    const iyRaw = yMm - lamp.yMm;
    const izRaw = zSurfMm + dLamp;
    const iDist = Math.hypot(ixRaw, iyRaw, izRaw) || 1;
    const iHatX = ixRaw / iDist;
    const iHatY = iyRaw / iDist;

    // Różnica wektorów kierunkowych w płaszczyźnie szyby: delta = R_hat_xy - I_hat_xy
    const dx = rHatX - iHatX;
    const dy = rHatY - iHatY;
    const deltaMagSq = dx * dx + dy * dy;

    if (milk > 0.001) {
      // Mleczne zmatowienie szkła rozlewa miękką poświatę wokół każdej lampki z tyłu
      const softHalo =
        0.34 * Math.exp(-deltaMagSq / (2 * 0.26 * 0.26)) +
        0.15 * Math.exp(-deltaMagSq / (2 * 0.65 * 0.65));
      const diffGain = milk * lamp.intensity * lampCountNorm * softHalo;
      milkDiffuseR += diffGain * (0.35 + 0.65 * lamp.rgb[0]);
      milkDiffuseG += diffGain * (0.35 + 0.65 * lamp.rgb[1]);
      milkDiffuseB += diffGain * (0.35 + 0.65 * lamp.rgb[2]);
    }

    // Bezpośredni prześwit żarnika / diody przez szybę
    const bulbCore =
      1.45 * Math.exp(-deltaMagSq / (2 * 0.018 * 0.018)) +
      0.38 * Math.exp(-deltaMagSq / (2 * 0.055 * 0.055));

    let streakWeight = 0;

    if (surfaceKind === 'stamped_hex') {
      // Sześciokątne wytłoczenia w szkle: ścianki kopułek mają pierścień maksymalnego nachylenia
      // o symetrii sześciokątnej, co daje świetliste pierścienie przecinające się między lampkami
      const deltaMag = Math.sqrt(deltaMagSq);
      const phi = Math.atan2(dy, dx);
      const hexMod = 1 + 0.11 * Math.cos(6 * (phi - baseRad));
      const ringRadius = 0.24 * hexMod;
      const ringDiff = deltaMag - ringRadius;
      const primaryRing =
        0.96 * Math.exp(-(ringDiff * ringDiff) / (2 * (sigmaPar * 1.15) ** 2));

      // Drugi słabszy rząd załamania oraz delikatne 6 ramion z krawędzi sześciokątów
      const outerDiff = deltaMag - ringRadius * 1.68;
      const outerRing =
        0.28 * Math.exp(-(outerDiff * outerDiff) / (2 * (sigmaPar * 1.45) ** 2));

      let spokeSum = 0;
      for (let s = 0; s < 3; s++) {
        const ang = baseRad + (s * Math.PI) / 3;
        const tx = Math.cos(ang);
        const ty = Math.sin(ang);
        const par = tx * dx + ty * dy;
        const perp = -ty * dx + tx * dy;
        spokeSum +=
          0.24 *
          Math.exp(-par * par * invTwoSigmaSq * 0.8) *
          Math.exp(-perp * perp * invTwoLatSq * 1.4);
      }

      streakWeight = primaryRing + outerRing + spokeSum;
    } else if (surfaceKind === 'grooved_rainbow_disc') {
      // Płyta ze stałym odstępem rowków Lambda = 1,6 um:
      // warunek stożkowy wzdłuż ścieżki (t . delta = 0) * warunek siatkowy w poprzek (g . delta = m * lambda / Lambda)
      const par = t0x * dx + t0y * dy;
      const coneFactor = Math.exp(-par * par * invTwoSigmaSq);

      if (coneFactor > 0.002) {
        // Wektor poprzeczny (promieniowy) g_hat = (x/r, y/r) = (t0y, -t0x)
        const gx = t0y;
        const gy = -t0x;
        const gDotDelta = gx * dx + gy * dy;

        // Rząd zerowy m = 0 (odbicie/przejście bez rozszczepienia barw)
        const zeroOrder =
          0.44 * coneFactor * Math.exp(-(gDotDelta * gDotDelta) / (2 * 0.045 * 0.045));
        const baseGain = lamp.intensity * exposure * streakContrastBoost;
        dirR += baseGain * lamp.rgb[0] * (bulbCore + zeroOrder);
        dirG += baseGain * lamp.rgb[1] * (bulbCore + zeroOrder);
        dirB += baseGain * lamp.rgb[2] * (bulbCore + zeroOrder);

        // Rzędy dyfrakcyjne m = -2, -1, +1, +2 dla pasm widmowych
        const groovePitchUm = 1.6;
        const sigmaOrder = 0.036;
        const invTwoOrderSq = 1 / (2 * sigmaOrder * sigmaOrder);

        for (let bIdx = 0; bIdx < RAINBOW_SPECTRAL_BANDS.length; bIdx++) {
          const band = RAINBOW_SPECTRAL_BANDS[bIdx];
          const step = band.wavelengthUm / groovePitchUm;

          let orderSum = 0;
          for (const order of [-2, -1, 1, 2]) {
            const diff = gDotDelta - order * step;
            const wOrder = Math.abs(order) === 1 ? 0.85 : 0.42;
            orderSum += wOrder * Math.exp(-diff * diff * invTwoOrderSq);
          }

          const spectralVal =
            coneFactor * orderSum * lamp.intensity * exposure * streakContrastBoost * 0.95;
          // Mnożymy przez widmo lampki (biała lampka ma wszystkie składowe, kolorowa filtruje własną barwę)
          dirR += spectralVal * band.rgbWeight[0] * (0.2 + 0.8 * lamp.rgb[0]);
          dirG += spectralVal * band.rgbWeight[1] * (0.2 + 0.8 * lamp.rgb[1]);
          dirB += spectralVal * band.rgbWeight[2] * (0.2 + 0.8 * lamp.rgb[2]);
        }
      } else {
        const coreGain = lamp.intensity * exposure * streakContrastBoost * bulbCore;
        dirR += coreGain * lamp.rgb[0];
        dirG += coreGain * lamp.rgb[1];
        dirB += coreGain * lamp.rgb[2];
      }
      continue;
    } else {
      // Standardowe prawo stożkowego załamania/odbicia na gładkich rurkach, prążkach i włóknach:
      // t_s . (R_hat - I_hat) = 0
      const layerGain = tangentCount === 3 ? 0.72 : tangentCount === 2 ? 0.82 : 1.0;

      const par0 = t0x * dx + t0y * dy;
      const perp0 = -t0y * dx + t0x * dy;
      streakWeight +=
        layerGain *
        Math.exp(-par0 * par0 * invTwoSigmaSq) *
        Math.exp(-perp0 * perp0 * invTwoLatSq);

      if (tangentCount >= 2) {
        const par1 = t1x * dx + t1y * dy;
        const perp1 = -t1y * dx + t1x * dy;
        streakWeight +=
          layerGain *
          Math.exp(-par1 * par1 * invTwoSigmaSq) *
          Math.exp(-perp1 * perp1 * invTwoLatSq);
      }

      if (tangentCount >= 3) {
        const par2 = t2x * dx + t2y * dy;
        const perp2 = -t2y * dx + t2x * dy;
        streakWeight +=
          layerGain *
          Math.exp(-par2 * par2 * invTwoSigmaSq) *
          Math.exp(-perp2 * perp2 * invTwoLatSq);
      }
    }

    const totalVal =
      lamp.intensity *
      exposure *
      (bulbCore * streakContrastBoost + streakWeight * streakContrastBoost);
    dirR += totalVal * lamp.rgb[0];
    dirG += totalVal * lamp.rgb[1];
    dirB += totalVal * lamp.rgb[2];
  }

  // W miejscu silnej kierunkowej smugi z lampki bezpośredni strumień dominuje nad szarobiałym tłem mlecznym,
  // zachowując żywą barwę kolorowych lampek i wyraźny odblask na mlecznej szybie
  const dirPeak = Math.max(dirR, dirG, dirB);
  const frostDamping = milk > 0 ? 1 / (1 + dirPeak * 0.65) : 1;
  const outR = frostAmbientR * frostDamping + milkDiffuseR * frostDamping + dirR;
  const outG = frostAmbientG * frostDamping + milkDiffuseG * frostDamping + dirG;
  const outB = frostAmbientB * frostDamping + milkDiffuseB * frostDamping + dirB;

  return [outR, outG, outB];
}

function evalSubtleGrooveTexture(
  xMm: number,
  yMm: number,
  surfaceKind: PatternedSurfaceKind,
  plateAngleDeg: number
): number {
  const rad = (plateAngleDeg * Math.PI) / 180;
  const c = Math.cos(rad);
  const s = Math.sin(rad);

  if (surfaceKind === 'ribbed_tubes') {
    const perpCoord = -s * xMm + c * yMm;
    return 0.5 + 0.5 * Math.cos((perpCoord / 4.2) * Math.PI * 2);
  }
  if (surfaceKind === 'crossed_90') {
    const p1 = -s * xMm + c * yMm;
    const p2 = c * xMm + s * yMm;
    return (
      0.5 +
      0.25 * Math.cos((p1 / 4.6) * Math.PI * 2) +
      0.25 * Math.cos((p2 / 4.6) * Math.PI * 2)
    );
  }
  if (surfaceKind === 'triple_60') {
    let acc = 0;
    for (let k = 0; k < 3; k++) {
      const a = rad + (k * Math.PI) / 3;
      const p = -Math.sin(a) * xMm + Math.cos(a) * yMm;
      acc += Math.cos((p / 5.2) * Math.PI * 2);
    }
    return 0.5 + (acc / 6);
  }
  if (surfaceKind === 'stamped_hex') {
    let acc = 0;
    for (let k = 0; k < 3; k++) {
      const a = rad + (k * Math.PI) / 3;
      const p = -Math.sin(a) * xMm + Math.cos(a) * yMm;
      acc += Math.cos((p / 7.5) * Math.PI * 2);
    }
    return 0.5 + acc / 6;
  }
  if (surfaceKind === 'circular_scratches' || surfaceKind === 'grooved_rainbow_disc') {
    const r = Math.hypot(xMm, yMm);
    const pitch = surfaceKind === 'grooved_rainbow_disc' ? 2.6 : 3.8;
    return 0.5 + 0.5 * Math.cos((r / pitch) * Math.PI * 2);
  }
  // radial_grooves
  const angle = Math.atan2(yMm, xMm);
  return 0.5 + 0.5 * Math.cos(angle * 72);
}

function toneMapChannel(linearVal: number): number {
  const mapped = 1 - Math.exp(-Math.max(0, linearVal) * 1.15);
  const gamma = Math.pow(mapped, 0.88);
  return Math.max(0, Math.min(255, Math.round(gamma * 255)));
}

/**
 * Renderuje bufor RGBA (width x height) widoku przez prążkowaną szybę oczami obserwatora.
 */
export function renderPatternedGlassBuffer(
  width: number,
  height: number,
  config: RibbedGlassConfig,
  halfExtentMm = RIBBED_PLATE_HALF_EXTENT_MM
): Uint8ClampedArray {
  const buf = new Uint8ClampedArray(width * height * 4);
  const invW = width > 1 ? 1 / (width - 1) : 0;
  const invH = height > 1 ? 1 / (height - 1) : 0;
  const texStrength = Math.max(0, Math.min(1, config.grooveOverlayStrength));
  const milk = Math.max(0, Math.min(1, config.milkiness ?? 0));

  for (let py = 0; py < height; py++) {
    const yMm = (1 - 2 * py * invH) * halfExtentMm;
    for (let px = 0; px < width; px++) {
      const xMm = (2 * px * invW - 1) * halfExtentMm;
      const [linR, linG, linB] = evaluatePatternedGlassPixelRGB(xMm, yMm, config);

      let ridgeModR = 0;
      let ridgeModG = 0;
      let ridgeModB = 0;
      if (texStrength > 0.001) {
        const ridge = evalSubtleGrooveTexture(
          xMm,
          yMm,
          config.surfaceKind,
          config.plateAngleDeg
        );
        // Na mlecznym szkle rowki mają wyraźny plastyczny światłocień (jaśniejsze grzbiety i chłodniejsze zagłębienia)
        const centeredRidge = ridge - 0.5;
        const reliefAmp = texStrength * (0.055 + milk * 0.22);
        const crestSheen = texStrength * milk * 0.09 * Math.pow(ridge, 3);
        ridgeModR = centeredRidge * reliefAmp * 0.88 + crestSheen * 0.96;
        ridgeModG = centeredRidge * reliefAmp * 0.96 + crestSheen * 0.99;
        ridgeModB = centeredRidge * reliefAmp * 1.06 + crestSheen * 1.04;
      }

      // Szlifowana krawędź mlecznej tafli szkła
      const edgeFactor =
        Math.max(Math.abs(xMm), Math.abs(yMm)) / halfExtentMm;
      const bevelBoost = edgeFactor > 0.955 ? 0.04 + milk * 0.14 : 0;

      const idx = (py * width + px) * 4;
      buf[idx] = toneMapChannel(linR + ridgeModR + bevelBoost * 0.9);
      buf[idx + 1] = toneMapChannel(linG + ridgeModG + bevelBoost * 0.98);
      buf[idx + 2] = toneMapChannel(linB + ridgeModB + bevelBoost * 1.08);
      buf[idx + 3] = 255;
    }
  }

  return buf;
}

function refract2D(
  ix: number,
  iy: number,
  nx: number,
  ny: number,
  eta: number
): [number, number] | null {
  const cosI = -(ix * nx + iy * ny);
  const sinT2 = eta * eta * (1 - cosI * cosI);
  if (sinT2 > 1) return null;
  const cosT = Math.sqrt(Math.max(0, 1 - sinT2));
  const rx = eta * ix + (eta * cosI - cosT) * nx;
  const ry = eta * iy + (eta * cosI - cosT) * ny;
  const len = Math.hypot(rx, ry) || 1;
  return [rx / len, ry / len];
}

function reflect2D(ix: number, iy: number, nx: number, ny: number): [number, number] {
  const dot = ix * nx + iy * ny;
  const rx = ix - 2 * dot * nx;
  const ry = iy - 2 * dot * ny;
  const len = Math.hypot(rx, ry) || 1;
  return [rx / len, ry / len];
}

/**
 * Śledzi bieg wiązki równoległych promieni przez kołowy przekrój pojedynczego szklanego prążka / rurki
 * o promieniu R = 1 (oś rurki jest prostopadła do ekranu — zgodnie z Rys. 2.10A i Rys. 3.2c).
 * Pokazuje mechanicznie, dlaczego zaokrąglony grzbiet szkła rozrzuca promienie w szeroki wachlarz
 * w płaszczyźnie prostopadłej do rowka.
 */
export function traceTubeCrossSectionRays(
  incidentAngleDeg = 0,
  nGlass = 1.52,
  rayCount = 9
): TubeCrossSectionRay[] {
  const thetaIn = (incidentAngleDeg * Math.PI) / 180;
  const dirInX = Math.cos(thetaIn);
  const dirInY = Math.sin(thetaIn);
  // Wektor prostopadły do kierunku padania do rozmieszczenia równoległych promieni (parametr zderzenia b)
  const perpX = -dirInY;
  const perpY = dirInX;

  const rays: TubeCrossSectionRay[] = [];
  const count = Math.max(3, rayCount);

  for (let i = 0; i < count; i++) {
    const t = count > 1 ? i / (count - 1) : 0.5;
    const b = -0.86 + t * 1.72; // b w [-0.86, +0.86] promienia R = 1
    const chord = Math.sqrt(Math.max(0, 1 - b * b));

    // Punkt wejścia na przednią ściankę walca o promieniu R = 1
    const p1x = b * perpX - chord * dirInX;
    const p1y = b * perpY - chord * dirInY;
    const startX = p1x - 1.25 * dirInX;
    const startY = p1y - 1.25 * dirInY;

    // Normalna zewnętrzna w punkcie wejścia P1
    const n1x = p1x;
    const n1y = p1y;

    const refrInside = refract2D(dirInX, dirInY, n1x, n1y, 1 / nGlass);
    if (!refrInside) continue;
    const [midX, midY] = refrInside;

    // Przecięcie promienia wewnętrznego P1 + s * mid z okręgiem x^2 + y^2 = 1:
    // |P1|^2 = 1 => 1 + 2 s (P1 . mid) + s^2 = 1 => s = -2 (P1 . mid)
    const p1DotMid = p1x * midX + p1y * midY;
    const sExit = Math.max(0.01, -2 * p1DotMid);
    const p2x = p1x + sExit * midX;
    const p2y = p1y + sExit * midY;

    // Normalna wewnętrzna skierowana do środka w punkcie wyjścia P2 (-P2)
    const n2InwardX = -p2x;
    const n2InwardY = -p2y;

    const refrOut = refract2D(midX, midY, n2InwardX, n2InwardY, nGlass);
    const [outX, outY] = refrOut ?? reflect2D(midX, midY, n2InwardX, n2InwardY);

    const endX = p2x + 1.45 * outX;
    const endY = p2y + 1.45 * outY;

    // Wewnętrzne odbicie częściowe (Rys. 3.2c — odbicie od tylnej ścianki i wyjście pod szerokim kątem)
    const bounceDir = reflect2D(midX, midY, n2InwardX, n2InwardY);
    const p2DotBounce = p2x * bounceDir[0] + p2y * bounceDir[1];
    const sBounce = Math.max(0.01, -2 * p2DotBounce);
    const p3x = p2x + sBounce * bounceDir[0];
    const p3y = p2y + sBounce * bounceDir[1];
    const bounceOut = refract2D(bounceDir[0], bounceDir[1], -p3x, -p3y, nGlass);

    const deflectionRad = Math.atan2(
      dirInX * outY - dirInY * outX,
      dirInX * outX + dirInY * outY
    );

    rays.push({
      impactFactor: b,
      entryPoint: [p1x, p1y],
      exitPoint: [p2x, p2y],
      incomingStart: [startX, startY],
      outgoingEnd: [endX, endY],
      internalBouncePoint: [p3x, p3y],
      internalBounceExitEnd: bounceOut
        ? [p3x + 0.95 * bounceOut[0], p3y + 0.95 * bounceOut[1]]
        : undefined,
      deflectionAngleDeg: (deflectionRad * 180) / Math.PI,
      transmittedWeight: 1 - 0.35 * b * b,
    });
  }

  return rays;
}

const MAX_SHADER_LAMPS = 24;

const RIBBED_GLASS_VERT_SHADER = `#version 300 es
precision highp float;
const vec2 POS[3] = vec2[3](
  vec2(-1.0, -1.0),
  vec2(3.0, -1.0),
  vec2(-1.0, 3.0)
);
out vec2 vUv;
void main() {
  vec2 p = POS[gl_VertexID];
  vUv = p * 0.5 + 0.5;
  gl_Position = vec4(p, 0.0, 1.0);
}
`;

const RIBBED_GLASS_FRAG_SHADER = `#version 300 es
precision highp float;
in vec2 vUv;
out vec4 fragColor;

uniform int uSurfaceKind;
uniform float uPlateAngleRad;
uniform float uGrooveSigma;
uniform float uLateralSpread;
uniform float uLampDepthMm;
uniform vec3 uEye;
uniform int uLampCount;
uniform vec2 uLampPos[${MAX_SHADER_LAMPS}];
uniform vec3 uLampRgb[${MAX_SHADER_LAMPS}];
uniform float uLampIntensity[${MAX_SHADER_LAMPS}];
uniform float uGrooveOverlayStrength;
uniform float uMilkiness;
uniform float uExposure;
uniform float uHalfExtentMm;

const float PI = 3.141592653589793;
const float BAND_WL[6] = float[6](0.435, 0.475, 0.515, 0.555, 0.590, 0.635);
const vec3 BAND_RGB[6] = vec3[6](
  vec3(0.16, 0.04, 0.95),
  vec3(0.00, 0.46, 1.00),
  vec3(0.04, 0.92, 0.44),
  vec3(0.42, 0.98, 0.06),
  vec3(0.98, 0.78, 0.02),
  vec3(1.00, 0.24, 0.02)
);

float evalGrooveTex(float xMm, float yMm) {
  float c = cos(uPlateAngleRad);
  float s = sin(uPlateAngleRad);
  if (uSurfaceKind == 0) {
    float p = -s * xMm + c * yMm;
    return 0.5 + 0.5 * cos((p / 4.2) * 2.0 * PI);
  }
  if (uSurfaceKind == 1) {
    float p1 = -s * xMm + c * yMm;
    float p2 = c * xMm + s * yMm;
    return 0.5 + 0.25 * cos((p1 / 4.6) * 2.0 * PI) + 0.25 * cos((p2 / 4.6) * 2.0 * PI);
  }
  if (uSurfaceKind == 2) {
    float acc = 0.0;
    for (int k = 0; k < 3; k++) {
      float a = uPlateAngleRad + float(k) * (PI / 3.0);
      float p = -sin(a) * xMm + cos(a) * yMm;
      acc += cos((p / 5.2) * 2.0 * PI);
    }
    return 0.5 + acc / 6.0;
  }
  if (uSurfaceKind == 3) {
    float acc = 0.0;
    for (int k = 0; k < 3; k++) {
      float a = uPlateAngleRad + float(k) * (PI / 3.0);
      float p = -sin(a) * xMm + cos(a) * yMm;
      acc += cos((p / 7.5) * 2.0 * PI);
    }
    return 0.5 + acc / 6.0;
  }
  if (uSurfaceKind == 4 || uSurfaceKind == 6) {
    float r = length(vec2(xMm, yMm));
    float pitch = uSurfaceKind == 6 ? 2.6 : 3.8;
    return 0.5 + 0.5 * cos((r / pitch) * 2.0 * PI);
  }
  float ang = atan(yMm, xMm);
  return 0.5 + 0.5 * cos(ang * 72.0);
}

vec3 toneMap(vec3 lin) {
  vec3 mapped = vec3(1.0) - exp(-max(vec3(0.0), lin) * 1.15);
  return pow(mapped, vec3(0.88));
}

void main() {
  float xMm = (vUv.x * 2.0 - 1.0) * uHalfExtentMm;
  float yMm = (vUv.y * 2.0 - 1.0) * uHalfExtentMm;

  float dLamp = max(5.0, uLampDepthMm);
  float dEye = max(20.0, uEye.z);
  float sigmaPar = max(0.012, uGrooveSigma);
  float invTwoSigmaSq = 1.0 / (2.0 * sigmaPar * sigmaPar);
  float sigmaLat = max(0.14, uLateralSpread);
  float invTwoLatSq = 1.0 / (2.0 * sigmaLat * sigmaLat);

  float rSq = xMm * xMm + yMm * yMm;
  float rCenter = sqrt(rSq);
  float zSurfMm = (uSurfaceKind == 4) ? 22.0 * max(0.0, 1.0 - rSq / (108.0 * 108.0)) : 0.0;

  vec3 rVec = vec3(uEye.x - xMm, uEye.y - yMm, dEye - zSurfMm);
  vec2 rHat = rVec.xy / max(1e-5, length(rVec));

  int tangentCount = 0;
  vec2 t0 = vec2(1.0, 0.0);
  vec2 t1 = vec2(0.0, 1.0);
  vec2 t2 = vec2(0.0, 0.0);

  if (uSurfaceKind == 0) {
    tangentCount = 1;
    t0 = vec2(cos(uPlateAngleRad), sin(uPlateAngleRad));
  } else if (uSurfaceKind == 1) {
    tangentCount = 2;
    t0 = vec2(cos(uPlateAngleRad), sin(uPlateAngleRad));
    t1 = vec2(-t0.y, t0.x);
  } else if (uSurfaceKind == 2) {
    tangentCount = 3;
    t0 = vec2(cos(uPlateAngleRad), sin(uPlateAngleRad));
    t1 = vec2(cos(uPlateAngleRad + PI / 3.0), sin(uPlateAngleRad + PI / 3.0));
    t2 = vec2(cos(uPlateAngleRad + 2.0 * PI / 3.0), sin(uPlateAngleRad + 2.0 * PI / 3.0));
  } else if (uSurfaceKind == 4 || uSurfaceKind == 6) {
    tangentCount = 1;
    t0 = (rCenter > 0.35) ? vec2(-yMm / rCenter, xMm / rCenter) : vec2(1.0, 0.0);
  } else if (uSurfaceKind == 5) {
    tangentCount = 1;
    t0 = (rCenter > 0.35) ? vec2(xMm / rCenter, yMm / rCenter) : vec2(1.0, 0.0);
  }

  float milk = clamp(uMilkiness, 0.0, 1.0);
  float lampCountNorm = (uLampCount > 4) ? (4.0 / float(uLampCount)) : 1.0;

  vec3 frostAmbient = vec3(
    0.012 + milk * 0.52,
    0.016 + milk * 0.56,
    0.026 + milk * 0.61
  );
  vec3 milkDiffuse = vec3(0.0);
  vec3 dirCol = vec3(0.0);
  float streakContrastBoost = 1.0 + milk * 1.15;

  for (int m = 0; m < ${MAX_SHADER_LAMPS}; m++) {
    if (m >= uLampCount) break;
    vec2 lPos = uLampPos[m];
    vec3 lRgb = uLampRgb[m];
    float lInt = uLampIntensity[m];

    vec3 iVec = vec3(xMm - lPos.x, yMm - lPos.y, zSurfMm + dLamp);
    vec2 iHat = iVec.xy / max(1e-5, length(iVec));
    vec2 dlt = rHat - iHat;
    float deltaMagSq = dot(dlt, dlt);

    if (milk > 0.001) {
      float softHalo =
        0.34 * exp(-deltaMagSq / (2.0 * 0.26 * 0.26)) +
        0.15 * exp(-deltaMagSq / (2.0 * 0.65 * 0.65));
      float diffGain = milk * lInt * lampCountNorm * softHalo;
      milkDiffuse += diffGain * (vec3(0.35) + 0.65 * lRgb);
    }

    float bulbCore =
      1.45 * exp(-deltaMagSq / (2.0 * 0.018 * 0.018)) +
      0.38 * exp(-deltaMagSq / (2.0 * 0.055 * 0.055));

    if (uSurfaceKind == 3) {
      float deltaMag = sqrt(deltaMagSq);
      float phi = atan(dlt.y, dlt.x);
      float hexMod = 1.0 + 0.11 * cos(6.0 * (phi - uPlateAngleRad));
      float ringRadius = 0.24 * hexMod;
      float ringDiff = deltaMag - ringRadius;
      float primaryRing = 0.96 * exp(-(ringDiff * ringDiff) / (2.0 * pow(sigmaPar * 1.15, 2.0)));
      float outerDiff = deltaMag - ringRadius * 1.68;
      float outerRing = 0.28 * exp(-(outerDiff * outerDiff) / (2.0 * pow(sigmaPar * 1.45, 2.0)));

      float spokeSum = 0.0;
      for (int s = 0; s < 3; s++) {
        float ang = uPlateAngleRad + float(s) * (PI / 3.0);
        vec2 ts = vec2(cos(ang), sin(ang));
        float par = dot(ts, dlt);
        float perp = -ts.y * dlt.x + ts.x * dlt.y;
        spokeSum += 0.24 * exp(-par * par * invTwoSigmaSq * 0.8) * exp(-perp * perp * invTwoLatSq * 1.4);
      }
      float totalVal = lInt * uExposure * (bulbCore + primaryRing + outerRing + spokeSum) * streakContrastBoost;
      dirCol += totalVal * lRgb;
    } else if (uSurfaceKind == 6) {
      float par = dot(t0, dlt);
      float coneFactor = exp(-par * par * invTwoSigmaSq);
      if (coneFactor > 0.002) {
        vec2 gHat = vec2(t0.y, -t0.x);
        float gDotDelta = dot(gHat, dlt);
        float zeroOrder = 0.44 * coneFactor * exp(-(gDotDelta * gDotDelta) / (2.0 * 0.045 * 0.045));
        float baseGain = lInt * uExposure * streakContrastBoost;
        dirCol += baseGain * lRgb * (bulbCore + zeroOrder);

        float invTwoOrderSq = 1.0 / (2.0 * 0.036 * 0.036);
        for (int bIdx = 0; bIdx < 6; bIdx++) {
          float stepVal = BAND_WL[bIdx] / 1.6;
          float d1 = gDotDelta + 2.0 * stepVal;
          float d2 = gDotDelta + stepVal;
          float d3 = gDotDelta - stepVal;
          float d4 = gDotDelta - 2.0 * stepVal;
          float orderSum =
            0.42 * exp(-d1 * d1 * invTwoOrderSq) +
            0.85 * exp(-d2 * d2 * invTwoOrderSq) +
            0.85 * exp(-d3 * d3 * invTwoOrderSq) +
            0.42 * exp(-d4 * d4 * invTwoOrderSq);
          float spectralVal = coneFactor * orderSum * baseGain * 0.95;
          dirCol += spectralVal * BAND_RGB[bIdx] * (vec3(0.2) + 0.8 * lRgb);
        }
      } else {
        dirCol += lInt * uExposure * streakContrastBoost * bulbCore * lRgb;
      }
    } else {
      float layerGain = (tangentCount == 3) ? 0.72 : ((tangentCount == 2) ? 0.82 : 1.0);
      float par0 = dot(t0, dlt);
      float perp0 = -t0.y * dlt.x + t0.x * dlt.y;
      float streakWeight = layerGain * exp(-par0 * par0 * invTwoSigmaSq) * exp(-perp0 * perp0 * invTwoLatSq);
      if (tangentCount >= 2) {
        float par1 = dot(t1, dlt);
        float perp1 = -t1.y * dlt.x + t1.x * dlt.y;
        streakWeight += layerGain * exp(-par1 * par1 * invTwoSigmaSq) * exp(-perp1 * perp1 * invTwoLatSq);
      }
      if (tangentCount >= 3) {
        float par2 = dot(t2, dlt);
        float perp2 = -t2.y * dlt.x + t2.x * dlt.y;
        streakWeight += layerGain * exp(-par2 * par2 * invTwoSigmaSq) * exp(-perp2 * perp2 * invTwoLatSq);
      }
      float totalVal = lInt * uExposure * (bulbCore + streakWeight) * streakContrastBoost;
      dirCol += totalVal * lRgb;
    }
  }

  float dirPeak = max(dirCol.r, max(dirCol.g, dirCol.b));
  float frostDamping = (milk > 0.0) ? (1.0 / (1.0 + dirPeak * 0.65)) : 1.0;
  vec3 linCol = (frostAmbient + milkDiffuse) * frostDamping + dirCol;

  float texStrength = clamp(uGrooveOverlayStrength, 0.0, 1.0);
  if (texStrength > 0.001) {
    float ridge = evalGrooveTex(xMm, yMm);
    float centered = ridge - 0.5;
    float reliefAmp = texStrength * (0.055 + milk * 0.22);
    float crestSheen = texStrength * milk * 0.09 * ridge * ridge * ridge;
    linCol += vec3(
      centered * reliefAmp * 0.88 + crestSheen * 0.96,
      centered * reliefAmp * 0.96 + crestSheen * 0.99,
      centered * reliefAmp * 1.06 + crestSheen * 1.04
    );
  }

  float edgeFactor = max(abs(xMm), abs(yMm)) / uHalfExtentMm;
  if (edgeFactor > 0.955) {
    float bevel = 0.04 + milk * 0.14;
    linCol += bevel * vec3(0.90, 0.98, 1.08);
  }

  fragColor = vec4(toneMap(linCol), 1.0);
}
`;

const SURFACE_KIND_TO_INT: Record<PatternedSurfaceKind, number> = {
  ribbed_tubes: 0,
  crossed_90: 1,
  triple_60: 2,
  stamped_hex: 3,
  circular_scratches: 4,
  radial_grooves: 5,
  grooved_rainbow_disc: 6,
};

export class RibbedGlassWebGLRenderer {
  private gl: WebGL2RenderingContext | null = null;
  private program: WebGLProgram | null = null;
  private vao: WebGLVertexArrayObject | null = null;
  private locs: Record<string, WebGLUniformLocation | null> = {};
  private lampPosBuf = new Float32Array(MAX_SHADER_LAMPS * 2);
  private lampRgbBuf = new Float32Array(MAX_SHADER_LAMPS * 3);
  private lampIntBuf = new Float32Array(MAX_SHADER_LAMPS);

  constructor(canvas: HTMLCanvasElement) {
    const gl = canvas.getContext('webgl2', {
      alpha: false,
      antialias: false,
      preserveDrawingBuffer: true,
    });
    if (!gl) return;

    const vs = gl.createShader(gl.VERTEX_SHADER);
    const fs = gl.createShader(gl.FRAGMENT_SHADER);
    if (!vs || !fs) return;

    gl.shaderSource(vs, RIBBED_GLASS_VERT_SHADER);
    gl.compileShader(vs);
    if (!gl.getShaderParameter(vs, gl.COMPILE_STATUS)) {
      gl.deleteShader(vs);
      gl.deleteShader(fs);
      return;
    }

    gl.shaderSource(fs, RIBBED_GLASS_FRAG_SHADER);
    gl.compileShader(fs);
    if (!gl.getShaderParameter(fs, gl.COMPILE_STATUS)) {
      gl.deleteShader(vs);
      gl.deleteShader(fs);
      return;
    }

    const prog = gl.createProgram();
    if (!prog) return;
    gl.attachShader(prog, vs);
    gl.attachShader(prog, fs);
    gl.linkProgram(prog);
    gl.deleteShader(vs);
    gl.deleteShader(fs);

    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
      gl.deleteProgram(prog);
      return;
    }

    this.gl = gl;
    this.program = prog;
    this.vao = gl.createVertexArray();

    const names = [
      'uSurfaceKind',
      'uPlateAngleRad',
      'uGrooveSigma',
      'uLateralSpread',
      'uLampDepthMm',
      'uEye',
      'uLampCount',
      'uLampPos[0]',
      'uLampRgb[0]',
      'uLampIntensity[0]',
      'uGrooveOverlayStrength',
      'uMilkiness',
      'uExposure',
      'uHalfExtentMm',
    ];
    for (const name of names) {
      this.locs[name] = gl.getUniformLocation(prog, name);
    }
  }

  get isAvailable(): boolean {
    return this.gl !== null && this.program !== null;
  }

  render(config: RibbedGlassConfig, halfExtentMm = RIBBED_PLATE_HALF_EXTENT_MM): boolean {
    const gl = this.gl;
    const prog = this.program;
    if (!gl || !prog) return false;

    gl.viewport(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight);
    gl.useProgram(prog);
    if (this.vao) gl.bindVertexArray(this.vao);

    const count = Math.min(MAX_SHADER_LAMPS, config.lamps.length);
    for (let i = 0; i < count; i++) {
      const l = config.lamps[i];
      this.lampPosBuf[i * 2] = l.xMm;
      this.lampPosBuf[i * 2 + 1] = l.yMm;
      this.lampRgbBuf[i * 3] = l.rgb[0];
      this.lampRgbBuf[i * 3 + 1] = l.rgb[1];
      this.lampRgbBuf[i * 3 + 2] = l.rgb[2];
      this.lampIntBuf[i] = l.intensity;
    }

    gl.uniform1i(this.locs.uSurfaceKind, SURFACE_KIND_TO_INT[config.surfaceKind] ?? 0);
    gl.uniform1f(this.locs.uPlateAngleRad, (config.plateAngleDeg * Math.PI) / 180);
    gl.uniform1f(this.locs.uGrooveSigma, config.grooveSigma);
    gl.uniform1f(this.locs.uLateralSpread, config.lateralSpread);
    gl.uniform1f(this.locs.uLampDepthMm, config.lampDepthMm);
    gl.uniform3f(this.locs.uEye, config.eye.xMm, config.eye.yMm, config.eye.zMm);
    gl.uniform1i(this.locs.uLampCount, count);
    if (count > 0) {
      gl.uniform2fv(this.locs['uLampPos[0]'], this.lampPosBuf, 0, count * 2);
      gl.uniform3fv(this.locs['uLampRgb[0]'], this.lampRgbBuf, 0, count * 3);
      gl.uniform1fv(this.locs['uLampIntensity[0]'], this.lampIntBuf, 0, count);
    }
    gl.uniform1f(this.locs.uGrooveOverlayStrength, config.grooveOverlayStrength);
    gl.uniform1f(this.locs.uMilkiness, config.milkiness ?? 0);
    gl.uniform1f(this.locs.uExposure, config.exposure);
    gl.uniform1f(this.locs.uHalfExtentMm, halfExtentMm);

    gl.drawArrays(gl.TRIANGLES, 0, 3);
    return true;
  }

  dispose(): void {
    if (this.gl && this.program) {
      this.gl.deleteProgram(this.program);
    }
    if (this.gl && this.vao) {
      this.gl.deleteVertexArray(this.vao);
    }
    this.gl = null;
    this.program = null;
    this.vao = null;
  }
}
