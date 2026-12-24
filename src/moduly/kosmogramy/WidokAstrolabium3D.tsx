import React, { useEffect, useMemo, useRef, useState, useCallback } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { ActiveAspect, CelestialPosition, HouseCusp, HouseSystem } from '../../typy/astrologia';
import {
  ASTRO_ECL_CENTER_X,
  ASTRO_ECL_RADIUS,
  ASTRO_R_CAP,
  ASTRO_R_EQ,
  ASTRO_R_INNER_RIM,
  ASTRO_R_OUTER_LIMB,
  ASTROLABE_STARS,
  AstrolabeHouseMethod,
  AstrolabeObjectReadout,
  AstrolabeVisualStyle,
  computeAstrolabeReadout,
  createClimatePlateTexture,
  createMaterBackTexture,
  createMaterCavityTexture,
  createMaterFrontLimbTexture,
  createPointerBladeTexture,
  createReteEclipticTexture,
  eclipticToEquatorialDeg,
  getLocalSiderealDegrees,
  normalizeDeg,
  projectEquatorialToReteXY,
} from './geometriaAstrolabium';
import {
  Camera,
  ChevronDown,
  Columns,
  Compass,
  Eye,
  Hand,
  HelpCircle,
  Layers,
  RotateCcw,
  SlidersHorizontal,
  X,
} from 'lucide-react';

interface Astrolabe3DViewProps {
  positions: CelestialPosition[];
  cusps: HouseCusp[];
  aspects: ActiveAspect[];
  lat: number;
  lon: number;
  cityName: string;
  currentDate: Date;
  onDateTimeChange: (newDate: Date) => void;
  selectedPlanetId: string | null;
  onSelectPlanet: (id: string | null) => void;
  houseSystem?: HouseSystem;
  isSplitWith2D?: boolean;
  onToggleSplitWith2D?: () => void;
}

type DragInteractionMode = 'camera' | 'rete' | 'rule' | 'alidade';
type CameraPresetId = 'front' | 'angled' | 'side-exploded' | 'back';
type RightPopoverTab = 'controls' | 'readout' | 'guide' | null;

// Pre-alokowane wektory pomocnicze poza pętlą animacji (brak alokacji w klatce)
const _rayPlaneNormal = new THREE.Vector3(0, 0, 1);
const _dragPlane = new THREE.Plane(_rayPlaneNormal, 0);
const _hitPoint = new THREE.Vector3();
const _camTargetGoal = new THREE.Vector3(0, 0, 0);
const _camPosGoal = new THREE.Vector3(0, 0, 10.2);

/**
 * Nakłada płaskie współrzędne UV na bryłę wyciśniętą, kształtową lub pierścieniową (gwarantuje brak zniekształceń skali)
 */
function applyPlanarUVs(
  geometry: THREE.BufferGeometry,
  maxRadius: number,
  uvScaleFactor = 0.485,
  offsetX = 0,
  offsetY = 0,
  flipHorizontal = false
) {
  const pos = geometry.attributes.position;
  const uvs = new Float32Array(pos.count * 2);
  const signX = flipHorizontal ? -1 : 1;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i) - offsetX;
    const y = pos.getY(i) - offsetY;
    uvs[i * 2] = 0.5 + signX * (x / maxRadius) * uvScaleFactor;
    uvs[i * 2 + 1] = 0.5 + (y / maxRadius) * uvScaleFactor;
  }
  geometry.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
}

/**
 * Odwraca orientację ścianek płaskiej geometrii kształtowej tak, aby jej normalna wskazywała w stronę -Z (tył astrolabium)
 * przy zachowaniu dokładnych współrzędnych wierzchołków (x, y) bryły wyciśniętej.
 */
function flipShapeGeometryToBackZ(geometry: THREE.BufferGeometry) {
  const index = geometry.getIndex();
  if (index) {
    const arr = index.array;
    for (let i = 0; i < arr.length; i += 3) {
      const tmp = arr[i + 1];
      arr[i + 1] = arr[i + 2];
      arr[i + 2] = tmp;
    }
    index.needsUpdate = true;
  }
  const normals = geometry.attributes.normal;
  if (normals) {
    for (let i = 0; i < normals.count; i++) {
      normals.setXYZ(i, 0, 0, -1);
    }
    normals.needsUpdate = true;
  }
}

/**
 * Buduje płaski, fazowany mosiężny grot gwiazdy stałej na Pająku wzorowany na historycznym astrolabium:
 * ozdobna okrągła kryza z otworkiem u nasady + smukły sztyletowy lub płomienisty język zwężający się do ostrego czubka w punkcie gwiazdy.
 */
function createSculptedStarPointerGeometry(
  baseX: number,
  baseY: number,
  tipX: number,
  tipY: number,
  curveBend: number
): THREE.ExtrudeGeometry {
  const dx = tipX - baseX;
  const dy = tipY - baseY;
  const len = Math.max(0.18, Math.hypot(dx, dy));
  const ang = Math.atan2(dy, dx);

  // Kształt lokalny wzdłuż osi +X: (0, 0) = nasada na pierścieniu, (len, 0) = ostry czubek gwiazdy
  const collarR = Math.min(0.082, Math.max(0.052, len * 0.16));
  const neckX = Math.min(len * 0.34, collarR * 1.55);
  const halfNeckW = Math.min(0.044, collarR * 0.56);
  const midX = len * 0.58;
  const bendY = curveBend * Math.min(0.11, len * 0.16);

  const shape = new THREE.Shape();
  shape.moveTo(0, -collarR * 0.78);
  shape.quadraticCurveTo(collarR * 0.95, -collarR * 1.05, neckX, -halfNeckW);
  shape.quadraticCurveTo(midX, bendY - halfNeckW * 0.42, len, 0);
  shape.quadraticCurveTo(midX, bendY + halfNeckW * 0.42, neckX, halfNeckW);
  shape.quadraticCurveTo(collarR * 0.95, collarR * 1.05, 0, collarR * 0.78);
  shape.quadraticCurveTo(-collarR * 0.45, 0, 0, -collarR * 0.78);

  if (len > 0.34) {
    const hole = new THREE.Path();
    hole.absarc(collarR * 0.52, 0, collarR * 0.24, 0, Math.PI * 2, true);
    shape.holes.push(hole);
  }

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.046,
    bevelEnabled: true,
    bevelThickness: 0.008,
    bevelSize: 0.007,
    bevelSegments: 2,
    curveSegments: 20,
  });
  geo.translate(0, 0, -0.023);
  geo.rotateZ(ang);
  geo.translate(baseX, baseY, 0);
  return geo;
}

export const Astrolabe3DView: React.FC<Astrolabe3DViewProps> = ({
  positions,
  lat,
  lon,
  cityName,
  currentDate,
  onDateTimeChange,
  houseSystem = 'placidus',
  isSplitWith2D = false,
  onToggleSplitWith2D,
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);

  // Stan wizualny i mechaniczny analogowego astrolabium
  const [visualStyle, setVisualStyle] = useState<AstrolabeVisualStyle>('brass');
  const [explodePercent, setExplodePercent] = useState<number>(0);
  const [houseMethod, setHouseMethod] = useState<AstrolabeHouseMethod>(houseSystem);
  const [showHousesOnPlate, setShowHousesOnPlate] = useState<boolean>(false);
  const [showSeasonalHours, setShowSeasonalHours] = useState<boolean>(true);
  const [showAzimuths, setShowAzimuths] = useState<boolean>(true);

  // Sprzęgło ręcznego kręcenia tarczami i wskazówkami
  const [dragMode, setDragMode] = useState<DragInteractionMode>('camera');
  const [syncReteWithClock, setSyncReteWithClock] = useState<boolean>(true);
  const [manualReteDeg, setManualReteDeg] = useState<number | null>(null);
  const [manualRuleDeg, setManualRuleDeg] = useState<number | null>(null);
  const [manualAlidadeDeg, setManualAlidadeDeg] = useState<number | null>(null);
  const [selectedStarId, setSelectedStarId] = useState<string | null>(null);
  const [activeCameraPreset, setActiveCameraPreset] = useState<CameraPresetId>('front');
  const [rightPopover, setRightPopover] = useState<RightPopoverTab>(null);
  const [isMobileDockOpen, setIsMobileDockOpen] = useState<boolean>(false);

  const effectiveLat = lat;

  // Wyliczony lokalny czas gwiazdowy w stopniach [0..360) z bieżącej daty kosmogramu
  const computedLstDeg = useMemo(
    () => getLocalSiderealDegrees(currentDate, lon),
    [currentDate, lon]
  );

  // Kąt obrotu Pająka (lokalny czas gwiazdowy lub ręczne pokrętło próbne)
  const effectiveLstDeg =
    manualReteDeg !== null && !syncReteWithClock ? manualReteDeg : computedLstDeg;

  // Punkt odczytu analogowego astrolabium: stopień Słońca na kole Zodiaku albo wybrany grot gwiazdy stałej na Pająku
  const activeTargetInfo = useMemo(() => {
    if (selectedStarId) {
      const st = ASTROLABE_STARS.find((s) => s.id === selectedStarId);
      if (st) {
        return {
          kind: 'star' as const,
          id: st.id,
          name: st.name,
          subtitle: `Grot gwiazdy stałej na Pająku • ${st.constellationPl}`,
          raDeg: st.raDeg,
          decDeg: st.decDeg,
          house: 1,
          lonDeg: 0,
        };
      }
    }
    const sun = positions.find((item) => item.id === 'Sun');
    if (!sun) {
      return {
        kind: 'sun' as const,
        id: 'Sun',
        name: 'Stopień Słońca na Ekliptyce',
        subtitle: 'Koło Zodiaku 360° na Pająku',
        raDeg: 0,
        decDeg: 0,
        house: 1,
        lonDeg: 0,
      };
    }
    const eq =
      sun.ra !== undefined && sun.dec !== undefined
        ? { raDeg: sun.ra, decDeg: sun.dec }
        : eclipticToEquatorialDeg(sun.lon, sun.eclLat || 0);
    return {
      kind: 'sun' as const,
      id: 'Sun',
      name: `Stopień Słońca (${sun.formattedText})`,
      subtitle: `Koło Zodiaku 360° na Pająku • Dom ${sun.house}`,
      raDeg: eq.raDeg,
      decDeg: eq.decDeg,
      house: sun.house,
      lonDeg: sun.lon,
    };
  }, [selectedStarId, positions]);

  // Kąt przedniej Reguły (w stopniach zgodnie z ruchem wskazówek zegara od górnej osi pod Tronem = kąt godzinny na tarczy 360°)
  const autoRuleDeg = useMemo(
    () => normalizeDeg(effectiveLstDeg - activeTargetInfo.raDeg),
    [effectiveLstDeg, activeTargetInfo.raDeg]
  );
  const effectiveRuleDeg = manualRuleDeg !== null ? manualRuleDeg : autoRuleDeg;

  // Kąt tylnej Alidady: wskazuje długość ekliptyczną Słońca i dokładną datę na kole kalendarza na tyle Matki
  const sunLonDeg = useMemo(() => {
    const sun = positions.find((p) => p.id === 'Sun');
    return sun ? sun.lon : 0;
  }, [positions]);
  const effectiveAlidadeDeg = manualAlidadeDeg !== null ? manualAlidadeDeg : sunLonDeg;

  // Odczyt analogowy z tarcz dla stopnia Słońca lub wybranej gwiazdy stałej
  const analogReadout: AstrolabeObjectReadout = useMemo(
    () =>
      computeAstrolabeReadout(
        activeTargetInfo.name,
        activeTargetInfo.subtitle,
        activeTargetInfo.raDeg,
        activeTargetInfo.decDeg,
        effectiveLstDeg,
        effectiveLat,
        activeTargetInfo.house
      ),
    [activeTargetInfo, effectiveLstDeg, effectiveLat]
  );

  const sceneRefs = useRef<{
    requestRender: () => void;
    triggerCameraPreset: (preset: CameraPresetId) => void;
    setExplodeTarget: (val01: number) => void;
    setReteTargetRad: (rad: number) => void;
    setRuleTargetRad: (rad: number) => void;
    setAlidadeTargetRad: (rad: number) => void;
    setOrbitEnabled: (enabled: boolean) => void;
    rebuildStyleAndPlate: () => void;
  } | null>(null);

  const latestStateRef = useRef({
    visualStyle,
    effectiveLat,
    houseMethod,
    showHousesOnPlate,
    showSeasonalHours,
    showAzimuths,
    dragMode,
    syncReteWithClock,
    currentDate,
    effectiveLstDeg,
    effectiveRuleDeg,
    effectiveAlidadeDeg,
    onDateTimeChange,
  });

  latestStateRef.current = {
    visualStyle,
    effectiveLat,
    houseMethod,
    showHousesOnPlate,
    showSeasonalHours,
    showAzimuths,
    dragMode,
    syncReteWithClock,
    currentDate,
    effectiveLstDeg,
    effectiveRuleDeg,
    effectiveAlidadeDeg,
    onDateTimeChange,
  };

  // Inicjalizacja sceny Three.js (jeden stabilny kontekst WebGL)
  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = (() => {
      const probeCanvas = document.createElement('canvas');
      const gl = probeCanvas.getContext('webgl2');
      if (!gl) return true;
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
      const gpu = String(gl.getParameter(param));
      gl.getExtension('WEBGL_lose_context')?.loseContext();
      return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    })();

    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      powerPreference: 'high-performance',
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    const initW = Math.max(320, container.clientWidth);
    const initH = Math.max(320, container.clientHeight);
    renderer.setSize(initW, initH);
    renderer.domElement.className = 'w-full h-full block outline-none select-none';
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const maxAniso = renderer.capabilities.getMaxAnisotropy();

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x060a12);
    scene.fog = new THREE.FogExp2(0x060a12, 0.014);

    // Studyjna mapa odbić dla szczotkowanego mosiądzu
    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const envRT = pmremGenerator.fromScene(new RoomEnvironment(), 0.04);
    scene.environment = envRT.texture;
    pmremGenerator.dispose();

    const camera = new THREE.PerspectiveCamera(38, initW / initH, 0.1, 120);
    camera.position.set(0, 0.28, 10.9);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.07;
    controls.minDistance = 4.2;
    controls.maxDistance = 24.0;
    controls.target.set(0, 0.25, 0);

    // Oświetlenie 3-punktowe wydobywające grawerunek i fazowane krawędzie mosiądzu
    const hemiLight = new THREE.HemisphereLight(0xfff5e0, 0x1a1612, 0.78);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xfff1d2, 1.9);
    keyLight.position.set(5.2, 7.6, 9.2);
    if (!isSoftwareGl) {
      keyLight.castShadow = true;
      keyLight.shadow.mapSize.set(1024, 1024);
      keyLight.shadow.camera.near = 2;
      keyLight.shadow.camera.far = 26;
      const d = 5.5;
      keyLight.shadow.camera.left = -d;
      keyLight.shadow.camera.right = d;
      keyLight.shadow.camera.top = d;
      keyLight.shadow.camera.bottom = -d;
      keyLight.shadow.bias = -0.0005;
      keyLight.shadow.normalBias = 0.02;
    }
    scene.add(keyLight);

    const backKeyLight = new THREE.DirectionalLight(0xffebd0, 1.5);
    backKeyLight.position.set(-5.0, 6.2, -9.6);
    scene.add(backKeyLight);

    const rimLight = new THREE.DirectionalLight(0xcbd5e1, 0.55);
    rimLight.position.set(-7.5, -4.5, 3.2);
    scene.add(rimLight);

    // =========================================================================
    // BUDOWA 7 ANALOGOWYCH WARSTW MECHANIZMU ASTROLABIUM NA WSPÓLNEJ OSI
    // =========================================================================
    const rootAstrolabe = new THREE.Group();
    scene.add(rootAstrolabe);

    const layerLinchpinGroup = new THREE.Group();
    const layerAlidadeGroup = new THREE.Group();
    const layerMaterBackGroup = new THREE.Group();
    const layerMaterBodyGroup = new THREE.Group();
    const layerClimatePlateGroup = new THREE.Group();
    const layerReteGroup = new THREE.Group();
    const layerRuleFrontGroup = new THREE.Group();
    const centralAxleMeshGroup = new THREE.Group();

    rootAstrolabe.add(
      centralAxleMeshGroup,
      layerLinchpinGroup,
      layerAlidadeGroup,
      layerMaterBackGroup,
      layerMaterBodyGroup,
      layerClimatePlateGroup,
      layerReteGroup,
      layerRuleFrontGroup
    );

    let dynamicTextures: THREE.Texture[] = [];
    const registerTex = <T extends THREE.Texture>(t: T): T => {
      dynamicTextures.push(t);
      return t;
    };

    // Materiały mosiądzu i stali (zróżnicowana chropowatość między sąsiednimi częściami)
    const matBrassBody = new THREE.MeshStandardMaterial({
      color: 0xc99c47,
      metalness: 0.86,
      roughness: 0.34,
    });
    const matBrassAccent = new THREE.MeshStandardMaterial({
      color: 0xe3bd68,
      metalness: 0.92,
      roughness: 0.16,
    });
    const matDarkIron = new THREE.MeshStandardMaterial({
      color: 0x57534e,
      metalness: 0.82,
      roughness: 0.42,
    });
    const matReteStructure = new THREE.MeshPhysicalMaterial({
      color: 0xdab057,
      metalness: 0.88,
      roughness: 0.22,
      clearcoat: 0.25,
    });
    const matRuleStructure = new THREE.MeshPhysicalMaterial({
      color: 0xd4aa52,
      metalness: 0.86,
      roughness: 0.26,
      clearcoat: 0.22,
    });

    const matMaterFrontFace = new THREE.MeshStandardMaterial({
      roughness: 0.34,
      metalness: 0.72,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });
    const matMaterCavityFace = new THREE.MeshStandardMaterial({
      roughness: 0.44,
      metalness: 0.68,
    });
    const matMaterBackFace = new THREE.MeshStandardMaterial({
      roughness: 0.34,
      metalness: 0.72,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });
    const matClimatePlateFace = new THREE.MeshStandardMaterial({
      roughness: 0.38,
      metalness: 0.66,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });
    const matEclipticRingFace = new THREE.MeshPhysicalMaterial({
      roughness: 0.28,
      metalness: 0.78,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });
    const matRuleScaleFace = new THREE.MeshPhysicalMaterial({
      roughness: 0.28,
      metalness: 0.76,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });
    const matAlidadeScaleFace = new THREE.MeshPhysicalMaterial({
      roughness: 0.28,
      metalness: 0.76,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });

    // --- Środkowy sworzeń osiowy (rozciąga się podczas rozsuwania 7 warstw) ---
    const axleShaftGeo = new THREE.CylinderGeometry(0.066, 0.066, 1.0, 28);
    axleShaftGeo.rotateX(Math.PI / 2);
    const axleShaftMesh = new THREE.Mesh(axleShaftGeo, matDarkIron);
    centralAxleMeshGroup.add(axleShaftMesh);

    const axleFrontPinGeo = new THREE.CylinderGeometry(0.095, 0.105, 0.065, 28);
    axleFrontPinGeo.rotateX(Math.PI / 2);
    const axleFrontPinMesh = new THREE.Mesh(axleFrontPinGeo, matDarkIron);
    centralAxleMeshGroup.add(axleFrontPinMesh);

    // --- WARSTWA 3: Korpus Matki + Obręcz Przednia 360° + Wielolistny Tron i Pierścień ---
    const rimShape = new THREE.Shape();
    rimShape.absarc(0, 0, ASTRO_R_OUTER_LIMB, 0, Math.PI * 2, false);
    const rimHole = new THREE.Path();
    rimHole.absarc(0, 0, ASTRO_R_INNER_RIM, 0, Math.PI * 2, true);
    rimShape.holes.push(rimHole);

    const rimExtrudeGeo = new THREE.ExtrudeGeometry(rimShape, {
      depth: 0.16,
      bevelEnabled: true,
      bevelThickness: 0.024,
      bevelSize: 0.024,
      bevelSegments: 3,
      curveSegments: 112,
    });
    rimExtrudeGeo.translate(0, 0, -0.04);
    const rimBodyMesh = new THREE.Mesh(rimExtrudeGeo, matBrassBody);
    rimBodyMesh.castShadow = !isSoftwareGl;
    rimBodyMesh.receiveShadow = !isSoftwareGl;
    layerMaterBodyGroup.add(rimBodyMesh);

    // Płaszczyzna grawerowana przedniej obręczy 360° (10, 20, 30 ... 360)
    const frontLimbFaceGeo = new THREE.RingGeometry(ASTRO_R_INNER_RIM, ASTRO_R_OUTER_LIMB, 144, 2);
    applyPlanarUVs(frontLimbFaceGeo, ASTRO_R_OUTER_LIMB, 0.485);
    const frontLimbFaceMesh = new THREE.Mesh(frontLimbFaceGeo, matMaterFrontFace);
    frontLimbFaceMesh.position.z = 0.146;
    layerMaterBodyGroup.add(frontLimbFaceMesh);

    // Dno gniazda Matki
    const cavityDiscGeo = new THREE.CylinderGeometry(
      ASTRO_R_INNER_RIM + 0.02,
      ASTRO_R_INNER_RIM + 0.02,
      0.06,
      96
    );
    cavityDiscGeo.rotateX(Math.PI / 2);
    cavityDiscGeo.translate(0, 0, -0.05);
    layerMaterBodyGroup.add(new THREE.Mesh(cavityDiscGeo, matBrassBody));

    const cavityFaceGeo = new THREE.CircleGeometry(ASTRO_R_INNER_RIM, 96);
    applyPlanarUVs(cavityFaceGeo, ASTRO_R_INNER_RIM, 0.485);
    const cavityFaceMesh = new THREE.Mesh(cavityFaceGeo, matMaterCavityFace);
    cavityFaceMesh.position.z = -0.018;
    layerMaterBodyGroup.add(cavityFaceMesh);

    // Wielolistny renesansowy Tron + pionowa rysa południkowa + strzemiączko + kółko
    const rLimb = ASTRO_R_OUTER_LIMB;
    const throneShape = new THREE.Shape();
    throneShape.moveTo(-1.32, rLimb - 0.24);
    throneShape.quadraticCurveTo(-1.05, rLimb + 0.04, -0.78, rLimb + 0.08);
    throneShape.bezierCurveTo(-0.68, rLimb + 0.34, -0.44, rLimb + 0.42, -0.32, rLimb + 0.34);
    throneShape.bezierCurveTo(-0.24, rLimb + 0.62, -0.10, rLimb + 0.74, 0, rLimb + 0.76);
    throneShape.bezierCurveTo(0.10, rLimb + 0.74, 0.24, rLimb + 0.62, 0.32, rLimb + 0.34);
    throneShape.bezierCurveTo(0.44, rLimb + 0.42, 0.68, rLimb + 0.34, 0.78, rLimb + 0.08);
    throneShape.quadraticCurveTo(1.05, rLimb + 0.04, 1.32, rLimb - 0.24);
    throneShape.lineTo(-1.32, rLimb - 0.24);

    const throneGeo = new THREE.ExtrudeGeometry(throneShape, {
      depth: 0.145,
      bevelEnabled: true,
      bevelThickness: 0.022,
      bevelSize: 0.022,
      bevelSegments: 3,
      curveSegments: 32,
    });
    throneGeo.translate(0, 0, -0.04);
    const throneMesh = new THREE.Mesh(throneGeo, matBrassBody);
    throneMesh.castShadow = !isSoftwareGl;
    layerMaterBodyGroup.add(throneMesh);

    // Pionowa rysa południkowa wygrawerowana przez środek Tronu na przedłużeniu kreski 360|0
    const meridianGrooveGeo = new THREE.BoxGeometry(0.022, 0.78, 0.198);
    meridianGrooveGeo.translate(0, rLimb + 0.34, 0.032);
    layerMaterBodyGroup.add(new THREE.Mesh(meridianGrooveGeo, matDarkIron));

    // Strzemiączko obrotowe (uchwyt przegubowy na szczycie Tronu z nitem) i masywne kółko zawieszenia
    const clevisGeo = new THREE.BoxGeometry(0.24, 0.42, 0.22);
    clevisGeo.translate(0, rLimb + 0.74, 0.032);
    layerMaterBodyGroup.add(new THREE.Mesh(clevisGeo, matBrassAccent));

    const clevisPinGeo = new THREE.CylinderGeometry(0.068, 0.068, 0.27, 20);
    clevisPinGeo.rotateX(Math.PI / 2);
    clevisPinGeo.translate(0, rLimb + 0.62, 0.032);
    layerMaterBodyGroup.add(new THREE.Mesh(clevisPinGeo, matDarkIron));

    const suspRingGeo = new THREE.TorusGeometry(0.50, 0.068, 22, 64);
    suspRingGeo.translate(0, rLimb + 1.28, 0.032);
    layerMaterBodyGroup.add(new THREE.Mesh(suspRingGeo, matDarkIron));

    // --- WARSTWA 2: Tylna Tarcza Matki ---
    const backDiscGeo = new THREE.CylinderGeometry(
      ASTRO_R_OUTER_LIMB,
      ASTRO_R_OUTER_LIMB,
      0.055,
      112
    );
    backDiscGeo.rotateX(Math.PI / 2);
    layerMaterBackGroup.add(new THREE.Mesh(backDiscGeo, matBrassBody));

    const backFaceGeo = new THREE.CircleGeometry(ASTRO_R_OUTER_LIMB - 0.01, 128);
    backFaceGeo.rotateY(Math.PI);
    {
      const pos = backFaceGeo.attributes.position;
      const uvs = new Float32Array(pos.count * 2);
      for (let i = 0; i < pos.count; i++) {
        const x = pos.getX(i);
        const y = pos.getY(i);
        uvs[i * 2] = 0.5 - (x / ASTRO_R_OUTER_LIMB) * 0.485;
        uvs[i * 2 + 1] = 0.5 + (y / ASTRO_R_OUTER_LIMB) * 0.485;
      }
      backFaceGeo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
    }
    const backFaceMesh = new THREE.Mesh(backFaceGeo, matMaterBackFace);
    backFaceMesh.position.z = -0.03;
    layerMaterBackGroup.add(backFaceMesh);

    // --- WARSTWA 4: Wymienna Tarcza Szerokości (Klimatu) ---
    const plateDiscGeo = new THREE.CylinderGeometry(ASTRO_R_CAP, ASTRO_R_CAP, 0.05, 112);
    plateDiscGeo.rotateX(Math.PI / 2);
    const plateDiscMesh = new THREE.Mesh(plateDiscGeo, matBrassBody);
    plateDiscMesh.receiveShadow = !isSoftwareGl;
    layerClimatePlateGroup.add(plateDiscMesh);

    const lugGeo = new THREE.BoxGeometry(0.22, 0.14, 0.05);
    lugGeo.translate(0, ASTRO_R_CAP + 0.04, 0);
    layerClimatePlateGroup.add(new THREE.Mesh(lugGeo, matBrassAccent));

    const plateFaceGeo = new THREE.RingGeometry(0.085, ASTRO_R_CAP - 0.005, 128, 2);
    applyPlanarUVs(plateFaceGeo, ASTRO_R_CAP, 0.488);
    const plateFaceMesh = new THREE.Mesh(plateFaceGeo, matClimatePlateFace);
    plateFaceMesh.position.z = 0.027;
    plateFaceMesh.receiveShadow = !isSoftwareGl;
    layerClimatePlateGroup.add(plateFaceMesh);

    // --- WARSTWA 5: Ażurowy Pająk (Tarcza Zodiaku 360°, Okrągły Pierścień Dolny i 18 Rzeźbionych Grotów Gwiazd) ---
    const reteStaticStructure = new THREE.Group();
    layerReteGroup.add(reteStaticStructure);

    // 1. Zewnętrzny pierścień nośny Pająka na obwodzie Zwrotnika Koziorożca
    const reteOuterInnerR = ASTRO_R_CAP - 0.14;
    const reteOuterShape = new THREE.Shape();
    reteOuterShape.absarc(0, 0, ASTRO_R_CAP, 0, Math.PI * 2, false);
    const reteOuterHole = new THREE.Path();
    reteOuterHole.absarc(0, 0, reteOuterInnerR, 0, Math.PI * 2, true);
    reteOuterShape.holes.push(reteOuterHole);
    const reteOuterGeo = new THREE.ExtrudeGeometry(reteOuterShape, {
      depth: 0.054,
      bevelEnabled: true,
      bevelThickness: 0.011,
      bevelSize: 0.011,
      bevelSegments: 2,
      curveSegments: 112,
    });
    reteOuterGeo.translate(0, 0, -0.027);
    const reteOuterMesh = new THREE.Mesh(reteOuterGeo, matReteStructure);
    reteOuterMesh.castShadow = !isSoftwareGl;
    reteStaticStructure.add(reteOuterMesh);

    // 2. Centralna piasta Pająka wokół osi Bieguna Północnego
    const reteHubShape = new THREE.Shape();
    reteHubShape.absarc(0, 0, 0.22, 0, Math.PI * 2, false);
    const reteHubHole = new THREE.Path();
    reteHubHole.absarc(0, 0, 0.082, 0, Math.PI * 2, true);
    reteHubShape.holes.push(reteHubHole);
    const reteHubGeo = new THREE.ExtrudeGeometry(reteHubShape, {
      depth: 0.054,
      bevelEnabled: true,
      bevelThickness: 0.01,
      bevelSize: 0.01,
      bevelSegments: 2,
      curveSegments: 48,
    });
    reteHubGeo.translate(0, 0, -0.027);
    reteStaticStructure.add(new THREE.Mesh(reteHubGeo, matReteStructure));

    // 3. Mimośrodowe koło Zodiaku 360° (10, 20, 30 w każdym znaku + łukowe nazwy 12 znaków)
    const eclBandHalf = 0.22;
    const eclOuterR = ASTRO_ECL_RADIUS + eclBandHalf * 0.32;
    const eclInnerR = ASTRO_ECL_RADIUS - eclBandHalf * 1.48;

    const eclShape = new THREE.Shape();
    eclShape.absarc(ASTRO_ECL_CENTER_X, 0, eclOuterR, 0, Math.PI * 2, false);
    const eclHole = new THREE.Path();
    eclHole.absarc(ASTRO_ECL_CENTER_X, 0, eclInnerR, 0, Math.PI * 2, true);
    eclShape.holes.push(eclHole);
    const eclExtrudeGeo = new THREE.ExtrudeGeometry(eclShape, {
      depth: 0.058,
      bevelEnabled: true,
      bevelThickness: 0.011,
      bevelSize: 0.011,
      bevelSegments: 2,
      curveSegments: 128,
    });
    eclExtrudeGeo.translate(0, 0, -0.028);
    const eclBodyMesh = new THREE.Mesh(eclExtrudeGeo, matReteStructure);
    eclBodyMesh.castShadow = !isSoftwareGl;
    reteStaticStructure.add(eclBodyMesh);

    const eclFaceGeo = new THREE.RingGeometry(eclInnerR, eclOuterR, 144, 2);
    eclFaceGeo.translate(ASTRO_ECL_CENTER_X, 0, 0.042);
    applyPlanarUVs(eclFaceGeo, ASTRO_ECL_RADIUS + eclBandHalf * 0.35, 0.485, ASTRO_ECL_CENTER_X, 0);
    const eclFaceMesh = new THREE.Mesh(eclFaceGeo, matEclipticRingFace);
    reteStaticStructure.add(eclFaceMesh);

    // 4. Klasyczna stolarka ażurowa Pająka:
    // a) Okrągły pierścień nośny styczny między stroną Raka koła Zodiaku a obręczą Zwrotnika Koziorożca
    const cancerOuterEdgeX = ASTRO_ECL_CENTER_X - eclOuterR;
    const capInnerEdgeX = -reteOuterInnerR;
    const subRingCenterX = (cancerOuterEdgeX + capInnerEdgeX) * 0.5;
    const subRingOuterR = Math.abs(cancerOuterEdgeX - capInnerEdgeX) * 0.5 + 0.03;
    const subRingInnerR = Math.max(0.18, subRingOuterR - 0.115);

    const subRingShape = new THREE.Shape();
    subRingShape.absarc(subRingCenterX, 0, subRingOuterR, 0, Math.PI * 2, false);
    const subRingHole = new THREE.Path();
    subRingHole.absarc(subRingCenterX, 0, subRingInnerR, 0, Math.PI * 2, true);
    subRingShape.holes.push(subRingHole);
    const subRingGeo = new THREE.ExtrudeGeometry(subRingShape, {
      depth: 0.052,
      bevelEnabled: true,
      bevelThickness: 0.01,
      bevelSize: 0.01,
      bevelSegments: 2,
      curveSegments: 64,
    });
    subRingGeo.translate(0, 0, -0.026);
    const subRingMesh = new THREE.Mesh(subRingGeo, matReteStructure);
    subRingMesh.castShadow = !isSoftwareGl;
    reteStaticStructure.add(subRingMesh);

    // b) Krótki łącznik od piasty centralnej (0, 0) do wewnętrznego brzegu Raka (na osi -X)
    const cancerInnerEdgeX = ASTRO_ECL_CENTER_X - eclInnerR;
    const hubLinkLen = Math.max(0.2, Math.abs(cancerInnerEdgeX) - 0.19);
    const hubLinkGeo = new THREE.BoxGeometry(hubLinkLen, 0.072, 0.048);
    hubLinkGeo.translate(-(0.19 + hubLinkLen * 0.5), 0, 0);
    const hubLinkMesh = new THREE.Mesh(hubLinkGeo, matReteStructure);
    hubLinkMesh.castShadow = !isSoftwareGl;
    reteStaticStructure.add(hubLinkMesh);

    // c) Cztery symetryczne zewnętrzne poprzeczki nośne między kołem Zodiaku a obręczą Zwrotnika Koziorożca
    [Math.PI * 0.46, -Math.PI * 0.46, Math.PI * 0.76, -Math.PI * 0.76].forEach((ang) => {
      const outerPtX = Math.cos(ang) * (reteOuterInnerR + 0.03);
      const outerPtY = Math.sin(ang) * (reteOuterInnerR + 0.03);
      const dx = outerPtX - ASTRO_ECL_CENTER_X;
      const dy = outerPtY;
      const d = Math.hypot(dx, dy) || 1;
      const innerPtX = ASTRO_ECL_CENTER_X + (dx / d) * (eclOuterR - 0.02);
      const innerPtY = (dy / d) * (eclOuterR - 0.02);
      const bridgeLen = Math.hypot(outerPtX - innerPtX, outerPtY - innerPtY);
      const bridgeAng = Math.atan2(outerPtY - innerPtY, outerPtX - innerPtX);

      const bridgeGeo = new THREE.BoxGeometry(bridgeLen, 0.088, 0.05);
      bridgeGeo.rotateZ(bridgeAng);
      bridgeGeo.translate((outerPtX + innerPtX) * 0.5, (outerPtY + innerPtY) * 0.5, 0);
      const bridgeMesh = new THREE.Mesh(bridgeGeo, matReteStructure);
      bridgeMesh.castShadow = !isSoftwareGl;
      reteStaticStructure.add(bridgeMesh);
    });

    // 5. 18 rzeźbionych, płaskich mosiężnych Grotów Gwiazd Stałych
    const interactiveMeshes: THREE.Object3D[] = [];
    const invisibleHitMat = new THREE.MeshBasicMaterial({
      colorWrite: false,
      depthWrite: false,
      transparent: true,
      opacity: 0,
    });


    ASTROLABE_STARS.forEach((star, idx) => {
      const tip = projectEquatorialToReteXY(star.raDeg, star.decDeg, ASTRO_R_EQ);
      if (tip.r > ASTRO_R_CAP * 0.99) return;

      // Wybierz najbliższy element nośny Pająka jako podstawę grotu (koło Ekliptyki, obręcz zewnętrzna, pierścień dolny lub piasta)
      const dxEcl = tip.x - ASTRO_ECL_CENTER_X;
      const dyEcl = tip.y;
      const distCenterEcl = Math.hypot(dxEcl, dyEcl) || 1;
      const targetEclR = distCenterEcl < (eclInnerR + eclOuterR) * 0.5 ? eclInnerR + 0.02 : eclOuterR - 0.02;
      const candEcl = {
        x: ASTRO_ECL_CENTER_X + (dxEcl / distCenterEcl) * targetEclR,
        y: (dyEcl / distCenterEcl) * targetEclR,
      };

      const candOuter = {
        x: (tip.x / (tip.r || 1)) * (reteOuterInnerR + 0.02),
        y: (tip.y / (tip.r || 1)) * (reteOuterInnerR + 0.02),
      };

      const dxSub = tip.x - subRingCenterX;
      const dySub = tip.y;
      const distCenterSub = Math.hypot(dxSub, dySub) || 1;
      const targetSubR =
        distCenterSub < (subRingInnerR + subRingOuterR) * 0.5
          ? subRingInnerR + 0.02
          : subRingOuterR - 0.02;
      const candSub = {
        x: subRingCenterX + (dxSub / distCenterSub) * targetSubR,
        y: (dySub / distCenterSub) * targetSubR,
      };

      const candidates = [candEcl, candOuter, candSub];
      if (tip.r < 0.95) {
        candidates.push({
          x: (tip.x / (tip.r || 1)) * 0.20,
          y: (tip.y / (tip.r || 1)) * 0.20,
        });
      }

      let bestBase = candEcl;
      let bestDist = Infinity;
      for (const c of candidates) {
        const d = Math.hypot(tip.x - c.x, tip.y - c.y);
        if (d > 0.14 && d < bestDist) {
          bestDist = d;
          bestBase = c;
        }
      }

      const curveBend = tip.r < 0.95 ? (idx % 2 === 0 ? 1.35 : -1.35) : idx % 3 === 0 ? 0.45 : idx % 3 === 1 ? -0.45 : 0;
      const pointerGeo = createSculptedStarPointerGeometry(
        bestBase.x,
        bestBase.y,
        tip.x,
        tip.y,
        curveBend
      );
      const pointerMesh = new THREE.Mesh(pointerGeo, matReteStructure);
      pointerMesh.castShadow = !isSoftwareGl;
      reteStaticStructure.add(pointerMesh);

      // Niewidoczna strefa kliknięcia na samym czubku grotu (do wygodnego odczytu wybranej gwiazdy bez psucia wyglądu)
      const hitProxy = new THREE.Mesh(new THREE.SphereGeometry(0.09, 8, 8), invisibleHitMat);
      hitProxy.position.set(tip.x, tip.y, 0.03);
      hitProxy.userData = { kind: 'star', starId: star.id };
      reteStaticStructure.add(hitProxy);
      interactiveMeshes.push(hitProxy);
    });

    // --- WARSTWA 6: Przednia Dwuramienna Reguła Odczytowa (dokładnie jak główna oś na zdjęciu!) ---
    // Wspólna prosta krawędź odczytowa (fiducjalna) przechodzi ściśle przez środek (0, 0) wzdłuż x = 0 od +R do -R:
    // - Główne ramię słoneczne (+Y) ma ostrą krawędź na x = 0 oraz fazowane pióro po stronie x > 0
    // - Przeciwległe ramię (-Y) ma ostrą krawędź na x = 0 oraz fazowane pióro po stronie x < 0
    const ruleTipR = ASTRO_R_OUTER_LIMB - 0.06;
    const hubBossR = 0.255;
    const armW = 0.178;
    const tipTaperStart = ASTRO_R_INNER_RIM - 0.10;

    const ruleShape = new THREE.Shape();
    // Start od ostrego czubka głównego ramienia (+Y) na linii x = 0
    ruleShape.moveTo(0, ruleTipR);
    // Zewnętrzny profil głównego ramienia po stronie x > 0
    ruleShape.quadraticCurveTo(armW * 0.62, tipTaperStart + 0.34, armW * 0.78, tipTaperStart);
    ruleShape.lineTo(armW, hubBossR * 0.86);
    // Półokrągła piasta po prawej stronie (x > 0) przechodząca do x = 0 na dole piasty
    ruleShape.absarc(0, 0, hubBossR, Math.acos(armW / hubBossR), -Math.PI * 0.5, true);
    // Prosta krawędź odczytowa przeciwległego ramienia (-Y) biegnąca ściśle po linii x = 0 aż do dolnego czubka!
    ruleShape.lineTo(0, -ruleTipR);
    // Zewnętrzny profil przeciwległego ramienia po stronie x < 0
    ruleShape.quadraticCurveTo(-armW * 0.62, -(tipTaperStart + 0.34), -armW * 0.78, -tipTaperStart);
    ruleShape.lineTo(-armW, -hubBossR * 0.86);
    // Półokrągła piasta po lewej stronie (x < 0) przechodząca do x = 0 u góry piasty
    ruleShape.absarc(0, 0, hubBossR, -Math.PI + Math.acos(armW / hubBossR), Math.PI * 0.5, true);
    // Prosta krawędź odczytowa głównego ramienia (+Y) biegnąca ściśle po linii x = 0 aż do górnego czubka!
    ruleShape.lineTo(0, ruleTipR);

    const ruleCenterHole = new THREE.Path();
    ruleCenterHole.absarc(0, 0, 0.072, 0, Math.PI * 2, true);
    ruleShape.holes.push(ruleCenterHole);

    const ruleExtrudeGeo = new THREE.ExtrudeGeometry(ruleShape, {
      depth: 0.038,
      bevelEnabled: true,
      bevelThickness: 0.007,
      bevelSize: 0.006,
      bevelSegments: 2,
      curveSegments: 48,
    });
    const ruleBodyMesh = new THREE.Mesh(ruleExtrudeGeo, matRuleStructure);
    ruleBodyMesh.castShadow = !isSoftwareGl;
    layerRuleFrontGroup.add(ruleBodyMesh);

    // Grawerowana górna powierzchnia Reguły dopasowana w 100% do kształtu piór (ZERO wystającego prostokąta!)
    const ruleTopFaceGeo = new THREE.ShapeGeometry(ruleShape, 48);
    applyPlanarUVs(ruleTopFaceGeo, ASTRO_R_OUTER_LIMB, 0.485);
    const ruleTopFaceMesh = new THREE.Mesh(ruleTopFaceGeo, matRuleScaleFace);
    ruleTopFaceMesh.position.z = 0.046;
    layerRuleFrontGroup.add(ruleTopFaceMesh);

    // Klasyczna mosiężna podkładka centralna i wąska zawleczka czołowa na piaście (dokładnie jak w środku zdjęcia!)
    const frontCollarGeo = new THREE.CylinderGeometry(0.185, 0.205, 0.026, 36);
    frontCollarGeo.rotateX(Math.PI / 2);
    frontCollarGeo.translate(0, 0, 0.056);
    layerRuleFrontGroup.add(new THREE.Mesh(frontCollarGeo, matBrassAccent));

    const frontCotterGeo = new THREE.BoxGeometry(0.036, 0.62, 0.028);
    frontCotterGeo.translate(0, 0, 0.074);
    layerRuleFrontGroup.add(new THREE.Mesh(frontCotterGeo, matBrassAccent));

    // --- WARSTWA 1: Tylna Dwuramienna Alidada z Przeziernikami (wzdłuż osi X, krawędź odczytowa na y = 0) ---
    // Główne ramię słoneczne/kalendarzowe biegnie w stronę -X (przy kącie 0° wskazuje 0° Barana / 21 marca po prawej stronie tyłu)
    const aliTipR = ASTRO_R_OUTER_LIMB - 0.05;
    const aliBossR = 0.25;
    const aliArmW = 0.168;
    const aliTaperStart = ASTRO_R_OUTER_LIMB - 0.82;

    const alidadeShape = new THREE.Shape();
    // Start od ostrego czubka głównego ramienia (-X) na prostej odczytowej y = 0
    alidadeShape.moveTo(-aliTipR, 0);
    // Pióro głównego ramienia po stronie y > 0
    alidadeShape.quadraticCurveTo(-(aliTaperStart + 0.34), aliArmW * 0.62, -aliTaperStart, aliArmW * 0.80);
    alidadeShape.lineTo(-aliBossR * 0.86, aliArmW);
    alidadeShape.absarc(0, 0, aliBossR, Math.PI - Math.asin(aliArmW / aliBossR), 0, true);
    // Prosta krawędź odczytowa przeciwległego ramienia (+X) ściśle po y = 0 aż do czubka (+aliTipR, 0)
    alidadeShape.lineTo(aliTipR, 0);
    // Pióro przeciwległego ramienia po stronie y < 0
    alidadeShape.quadraticCurveTo(aliTaperStart + 0.34, -aliArmW * 0.62, aliTaperStart, -aliArmW * 0.80);
    alidadeShape.lineTo(aliBossR * 0.86, -aliArmW);
    alidadeShape.absarc(0, 0, aliBossR, -Math.asin(aliArmW / aliBossR), Math.PI, true);
    // Prosta krawędź odczytowa głównego ramienia (-X) ściśle po y = 0 aż do (-aliTipR, 0)
    alidadeShape.lineTo(-aliTipR, 0);

    const aliCenterHole = new THREE.Path();
    aliCenterHole.absarc(0, 0, 0.072, 0, Math.PI * 2, true);
    alidadeShape.holes.push(aliCenterHole);

    const alidadeExtrudeGeo = new THREE.ExtrudeGeometry(alidadeShape, {
      depth: 0.038,
      bevelEnabled: true,
      bevelThickness: 0.007,
      bevelSize: 0.006,
      bevelSegments: 2,
      curveSegments: 48,
    });
    alidadeExtrudeGeo.translate(0, 0, -0.038);
    const alidadeBodyMesh = new THREE.Mesh(alidadeExtrudeGeo, matRuleStructure);
    alidadeBodyMesh.castShadow = !isSoftwareGl;
    layerAlidadeGroup.add(alidadeBodyMesh);

    const alidadeBackFaceGeo = new THREE.ShapeGeometry(alidadeShape, 48);
    applyPlanarUVs(alidadeBackFaceGeo, ASTRO_R_OUTER_LIMB, 0.485);
    flipShapeGeometryToBackZ(alidadeBackFaceGeo);
    const alidadeBackFaceMesh = new THREE.Mesh(alidadeBackFaceGeo, matAlidadeScaleFace);
    alidadeBackFaceMesh.position.z = -0.046;
    layerAlidadeGroup.add(alidadeBackFaceMesh);

    // Dwa cienkie, składane mosiężne przezierniki (blaszki celownicze z otworkiem słonecznym i górną szczeliną gwiazdową)
    [-ASTRO_R_CAP * 0.62, ASTRO_R_CAP * 0.62].forEach((xPos) => {
      const vaneW = 0.22;
      const vaneH = 0.42;
      const vaneShape = new THREE.Shape();
      vaneShape.moveTo(-vaneW * 0.5, 0);
      vaneShape.lineTo(vaneW * 0.5, 0);
      vaneShape.lineTo(vaneW * 0.5, vaneH - 0.06);
      vaneShape.lineTo(vaneW * 0.30, vaneH);
      vaneShape.lineTo(-vaneW * 0.30, vaneH);
      vaneShape.lineTo(-vaneW * 0.5, vaneH - 0.06);
      vaneShape.closePath();

      // Dolny otworek na promień Słońca (dokładnie w osi odczytowej y = 0)
      const pinhole = new THREE.Path();
      pinhole.absarc(0, vaneH * 0.40, 0.024, 0, Math.PI * 2, true);
      vaneShape.holes.push(pinhole);

      // Górna wąska szczelina celownicza dla gwiazd (również w osi y = 0)
      const slit = new THREE.Path();
      slit.moveTo(-0.009, vaneH * 0.64);
      slit.lineTo(0.009, vaneH * 0.64);
      slit.lineTo(0.009, vaneH * 0.88);
      slit.lineTo(-0.009, vaneH * 0.88);
      slit.closePath();
      vaneShape.holes.push(slit);

      const vaneGeo = new THREE.ExtrudeGeometry(vaneShape, {
        depth: 0.026,
        bevelEnabled: true,
        bevelThickness: 0.004,
        bevelSize: 0.004,
        bevelSegments: 1,
      });
      // Ustawienie cienkiej blaszki (grubość 0.026 wzdłuż X) prostopadle do płaszczyzny Alidady, wystającej w stronę -Z:
      // Przed obrotem: X_local = szerokość (Y docelowe), Y_local = wysokość (w stronę -Z docelowo), Z_local = grubość (wzdłuż X docelowo)
      vaneGeo.rotateZ(Math.PI / 2);
      vaneGeo.rotateY(-Math.PI / 2);
      vaneGeo.translate(xPos - 0.013, 0, -0.042);
      const vaneMesh = new THREE.Mesh(vaneGeo, matBrassAccent);
      vaneMesh.castShadow = !isSoftwareGl;
      layerAlidadeGroup.add(vaneMesh);
    });

    // --- WARSTWA 0: Tylna Podkładka i Klinowa Przetyczka Osi („Koń”) ---
    const washerGeo = new THREE.CylinderGeometry(0.24, 0.26, 0.032, 36);
    washerGeo.rotateX(Math.PI / 2);
    layerLinchpinGroup.add(new THREE.Mesh(washerGeo, matBrassAccent));

    const wedgeShape = new THREE.Shape();
    wedgeShape.moveTo(-0.34, -0.028);
    wedgeShape.lineTo(0.32, -0.044);
    wedgeShape.lineTo(0.42, 0.055);
    wedgeShape.quadraticCurveTo(0.34, 0.14, 0.24, 0.052);
    wedgeShape.lineTo(-0.34, 0.028);
    wedgeShape.closePath();

    const wedgeGeo = new THREE.ExtrudeGeometry(wedgeShape, {
      depth: 0.042,
      bevelEnabled: true,
      bevelThickness: 0.006,
      bevelSize: 0.006,
      bevelSegments: 2,
    });
    wedgeGeo.translate(0, 0, -0.062);
    layerLinchpinGroup.add(new THREE.Mesh(wedgeGeo, matBrassAccent));

    // =========================================================================
    // AKTUALIZACJA STYLU I DYNAMICZNYCH TARCZ GRAWEROWANYCH
    // =========================================================================
    const rebuildStyleAndPlate = () => {
      const st = latestStateRef.current;

      dynamicTextures.forEach((t) => t.dispose());
      dynamicTextures = [];

      if (st.visualStyle === 'brass') {
        matBrassBody.color.setHex(0xc89a45);
        matBrassBody.metalness = 0.86;
        matBrassBody.roughness = 0.32;

        matBrassAccent.color.setHex(0xe3bd68);
        matBrassAccent.metalness = 0.92;
        matBrassAccent.roughness = 0.18;

        matReteStructure.color.setHex(0xdab056);
        matReteStructure.metalness = 0.88;
        matReteStructure.roughness = 0.22;
        matReteStructure.transparent = false;
        matReteStructure.opacity = 1.0;

        matRuleStructure.color.setHex(0xd4a950);
        matRuleStructure.metalness = 0.86;
        matRuleStructure.roughness = 0.25;
        matRuleStructure.transparent = false;
        matRuleStructure.opacity = 1.0;

        matMaterFrontFace.metalness = 0.72;
        matMaterFrontFace.roughness = 0.32;
        matMaterBackFace.metalness = 0.72;
        matMaterBackFace.roughness = 0.32;
        matClimatePlateFace.metalness = 0.68;
        matClimatePlateFace.roughness = 0.36;

        matEclipticRingFace.transparent = false;
        matEclipticRingFace.opacity = 1.0;
        matEclipticRingFace.metalness = 0.78;

        matRuleScaleFace.transparent = false;
        matRuleScaleFace.opacity = 1.0;
        matRuleScaleFace.metalness = 0.76;

        matAlidadeScaleFace.transparent = false;
        matAlidadeScaleFace.opacity = 1.0;
        matAlidadeScaleFace.metalness = 0.76;
      } else if (st.visualStyle === 'foil') {
        matBrassBody.color.setHex(0xd6cbb5);
        matBrassBody.metalness = 0.12;
        matBrassBody.roughness = 0.68;

        matBrassAccent.color.setHex(0x94a3b8);
        matBrassAccent.metalness = 0.65;
        matBrassAccent.roughness = 0.30;

        matReteStructure.color.setHex(0xbae6fd);
        matReteStructure.metalness = 0.05;
        matReteStructure.roughness = 0.12;
        matReteStructure.transparent = true;
        matReteStructure.opacity = 0.42;

        matRuleStructure.color.setHex(0xfde68a);
        matRuleStructure.metalness = 0.05;
        matRuleStructure.roughness = 0.12;
        matRuleStructure.transparent = true;
        matRuleStructure.opacity = 0.50;

        matMaterFrontFace.metalness = 0.08;
        matMaterFrontFace.roughness = 0.65;
        matMaterBackFace.metalness = 0.08;
        matMaterBackFace.roughness = 0.65;
        matClimatePlateFace.metalness = 0.06;
        matClimatePlateFace.roughness = 0.68;

        matEclipticRingFace.transparent = true;
        matEclipticRingFace.opacity = 0.76;
        matEclipticRingFace.metalness = 0.08;

        matRuleScaleFace.transparent = true;
        matRuleScaleFace.opacity = 0.80;
        matRuleScaleFace.metalness = 0.08;

        matAlidadeScaleFace.transparent = true;
        matAlidadeScaleFace.opacity = 0.80;
        matAlidadeScaleFace.metalness = 0.08;
      } else {
        matBrassBody.color.setHex(0x111c2d);
        matBrassBody.metalness = 0.25;
        matBrassBody.roughness = 0.55;

        matBrassAccent.color.setHex(0x38bdf8);
        matBrassAccent.metalness = 0.45;
        matBrassAccent.roughness = 0.35;

        matReteStructure.color.setHex(0x1e293b);
        matReteStructure.metalness = 0.2;
        matReteStructure.roughness = 0.4;
        matReteStructure.transparent = true;
        matReteStructure.opacity = 0.68;

        matRuleStructure.color.setHex(0x334155);
        matRuleStructure.metalness = 0.2;
        matRuleStructure.roughness = 0.4;
        matRuleStructure.transparent = true;
        matRuleStructure.opacity = 0.72;

        matMaterFrontFace.metalness = 0.1;
        matMaterFrontFace.roughness = 0.55;
        matMaterBackFace.metalness = 0.1;
        matMaterBackFace.roughness = 0.55;
        matClimatePlateFace.metalness = 0.1;
        matClimatePlateFace.roughness = 0.55;

        matEclipticRingFace.transparent = true;
        matEclipticRingFace.opacity = 0.88;
        matEclipticRingFace.metalness = 0.1;

        matRuleScaleFace.transparent = true;
        matRuleScaleFace.opacity = 0.88;
        matRuleScaleFace.metalness = 0.1;

        matAlidadeScaleFace.transparent = true;
        matAlidadeScaleFace.opacity = 0.88;
        matAlidadeScaleFace.metalness = 0.1;
      }

      matMaterFrontFace.map = registerTex(createMaterFrontLimbTexture(st.visualStyle, maxAniso));
      matMaterCavityFace.map = registerTex(createMaterCavityTexture(st.visualStyle, maxAniso));
      matMaterBackFace.map = registerTex(createMaterBackTexture(st.visualStyle, maxAniso));
      matClimatePlateFace.map = registerTex(
        createClimatePlateTexture(
          st.effectiveLat,
          st.houseMethod,
          st.visualStyle,
          {
            showHouses: st.showHousesOnPlate,
            showSeasonalHours: st.showSeasonalHours,
            showAzimuths: st.showAzimuths,
            showTwilight: false,
          },
          maxAniso
        )
      );
      matEclipticRingFace.map = registerTex(createReteEclipticTexture(st.visualStyle, maxAniso));
      matRuleScaleFace.map = registerTex(
        createPointerBladeTexture('front-rule', st.visualStyle, maxAniso)
      );
      matAlidadeScaleFace.map = registerTex(
        createPointerBladeTexture('back-alidade', st.visualStyle, maxAniso)
      );

      [
        matBrassBody,
        matBrassAccent,
        matReteStructure,
        matRuleStructure,
        matMaterFrontFace,
        matMaterCavityFace,
        matMaterBackFace,
        matClimatePlateFace,
        matEclipticRingFace,
        matRuleScaleFace,
        matAlidadeScaleFace,
      ].forEach((m) => {
        m.needsUpdate = true;
      });
    };

    rebuildStyleAndPlate();

    // =========================================================================
    // KINEMATYKA PŁYNNEGO ROZSUWANIA WARSTW, OBROTU TARCZ I KAMERY
    // =========================================================================
    let explodeCurrent = 0;
    let explodeGoal = 0;

    let reteRadCurrent = -(latestStateRef.current.effectiveLstDeg * Math.PI) / 180;
    let reteRadGoal = reteRadCurrent;

    let ruleRadCurrent = -(latestStateRef.current.effectiveRuleDeg * Math.PI) / 180;
    let ruleRadGoal = ruleRadCurrent;

    let alidadeRadCurrent = (latestStateRef.current.effectiveAlidadeDeg * Math.PI) / 180;
    let alidadeRadGoal = alidadeRadCurrent;

    let animatingCamera = false;

    const applyMechanicalTransforms = () => {
      const e = explodeCurrent;
      const zMaterBody = 0;
      const zMaterBack = -0.072 - e * 1.15;
      const zAlidade = -0.118 - e * 2.35;
      const zLinchpin = -0.185 - e * 3.45;

      const zClimatePlate = 0.018 + e * 1.25;
      const zRete = 0.086 + e * 2.55;
      const zRule = 0.156 + e * 3.75;

      layerLinchpinGroup.position.z = zLinchpin;
      layerAlidadeGroup.position.z = zAlidade;
      layerMaterBackGroup.position.z = zMaterBack;
      layerMaterBodyGroup.position.z = zMaterBody;
      layerClimatePlateGroup.position.z = zClimatePlate;
      layerReteGroup.position.z = zRete;
      layerRuleFrontGroup.position.z = zRule;

      const frontTipZ = zRule + 0.088;
      const backTipZ = zLinchpin - 0.12;
      const totalSpan = Math.max(0.42, frontTipZ - backTipZ);
      axleShaftMesh.scale.set(1, 1, totalSpan);
      axleShaftMesh.position.z = (frontTipZ + backTipZ) * 0.5;
      axleFrontPinMesh.position.z = frontTipZ + 0.015;

      layerReteGroup.rotation.z = reteRadCurrent;
      layerRuleFrontGroup.rotation.z = ruleRadCurrent;

      // Na tylnej tarczy (widok od -Z: prawo ekranu = -X = 0° Barana, góra ekranu = +Y = 0° Raka, lewo = +X = 0° Wagi):
      // główne ramię Alidady leży wzdłuż -X, więc obrót wokół +Z o -alidadeRad ustawia je w punkcie (-R cos λ, +R sin λ),
      // czyli dokładnie przeciwzegarowo po skali Zodiaku i Kalendarza na tyle Matki!
      layerAlidadeGroup.rotation.z = -alidadeRadCurrent;
    };

    applyMechanicalTransforms();

    let frameId = 0;
    let renderBusy = false;
    let renderDirty = false;
    let lastTickMs = performance.now();
    let isDisposed = false;

    const afterDraw = (cb: () => void) => {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      if (!gl || typeof gl.fenceSync !== 'function') {
        frameId = window.setTimeout(cb, 80);
        return;
      }
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (isDisposed) return;
        const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    };

    const dampAngle = (current: number, goal: number, lambda: number, dt: number): number => {
      let diff = ((goal - current + Math.PI) % (Math.PI * 2)) - Math.PI;
      if (diff < -Math.PI) diff += Math.PI * 2;
      return current + diff * (1 - Math.exp(-lambda * dt));
    };

    const requestRender = () => {
      if (isDisposed) return;
      if (renderBusy) {
        renderDirty = true;
        return;
      }
      renderBusy = true;
      frameId = requestAnimationFrame((now) => {
        if (isDisposed) return;
        renderDirty = false;
        const dt = Math.min(0.08, Math.max(0.001, (now - lastTickMs) / 1000));
        lastTickMs = now;

        let stillMoving = false;

        if (Math.abs(explodeGoal - explodeCurrent) > 0.0008) {
          explodeCurrent = THREE.MathUtils.damp(explodeCurrent, explodeGoal, 9.5, dt);
          stillMoving = true;
        } else {
          explodeCurrent = explodeGoal;
        }

        const nextRete = dampAngle(reteRadCurrent, reteRadGoal, 14, dt);
        if (Math.abs(nextRete - reteRadCurrent) > 0.0004) {
          reteRadCurrent = nextRete;
          stillMoving = true;
        } else {
          reteRadCurrent = reteRadGoal;
        }

        const nextRule = dampAngle(ruleRadCurrent, ruleRadGoal, 14, dt);
        if (Math.abs(nextRule - ruleRadCurrent) > 0.0004) {
          ruleRadCurrent = nextRule;
          stillMoving = true;
        } else {
          ruleRadCurrent = ruleRadGoal;
        }

        const nextAlidade = dampAngle(alidadeRadCurrent, alidadeRadGoal, 14, dt);
        if (Math.abs(nextAlidade - alidadeRadCurrent) > 0.0004) {
          alidadeRadCurrent = nextAlidade;
          stillMoving = true;
        } else {
          alidadeRadCurrent = alidadeRadGoal;
        }

        if (animatingCamera) {
          camera.position.lerp(_camPosGoal, 1 - Math.exp(-8.5 * dt));
          controls.target.lerp(_camTargetGoal, 1 - Math.exp(-8.5 * dt));
          if (
            camera.position.distanceTo(_camPosGoal) < 0.015 &&
            controls.target.distanceTo(_camTargetGoal) < 0.015
          ) {
            camera.position.copy(_camPosGoal);
            controls.target.copy(_camTargetGoal);
            animatingCamera = false;
          } else {
            stillMoving = true;
          }
        }

        applyMechanicalTransforms();
        controls.update();
        renderer.render(scene, camera);

        const done = () => {
          renderBusy = false;
          if (renderDirty || stillMoving) {
            requestRender();
          }
        };

        if (isSoftwareGl) afterDraw(done);
        else done();
      });
    };

    controls.addEventListener('start', () => {
      animatingCamera = false;
    });
    controls.addEventListener('change', requestRender);

    const triggerCameraPreset = (preset: CameraPresetId) => {
      animatingCamera = true;
      if (preset === 'front') {
        _camTargetGoal.set(0, 0.25, 0);
        _camPosGoal.set(0, 0.28, 10.9);
      } else if (preset === 'angled') {
        _camTargetGoal.set(0, 0.15, 0.2);
        _camPosGoal.set(4.9, -3.5, 8.9);
      } else if (preset === 'side-exploded') {
        _camTargetGoal.set(0, 0.15, 0.2);
        _camPosGoal.set(10.8, 1.8, 3.8);
      } else if (preset === 'back') {
        _camTargetGoal.set(0, 0.25, 0);
        _camPosGoal.set(0, 0.28, -10.9);
      }
      requestRender();
    };

    // =========================================================================
    // INTERAKCJA MYSZKĄ / DOTYKIEM: CHWYT TARCZ I KLIKANIE GROTÓW GWIAZD
    // =========================================================================
    const raycaster = new THREE.Raycaster();
    const pointerNdc = new THREE.Vector2();
    let isDraggingDisc = false;
    let dragPrevAngle = 0;
    let pointerDownPos = { x: 0, y: 0 };

    const getPointerPlaneAngle = (
      clientX: number,
      clientY: number,
      planeZ: number
    ): number | null => {
      const rect = renderer.domElement.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return null;
      pointerNdc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
      pointerNdc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointerNdc, camera);
      _dragPlane.set(_rayPlaneNormal, -planeZ);
      const hit = raycaster.ray.intersectPlane(_dragPlane, _hitPoint);
      if (!hit) return null;
      return Math.atan2(hit.y, hit.x);
    };

    const onPointerDown = (ev: PointerEvent) => {
      pointerDownPos = { x: ev.clientX, y: ev.clientY };
      const st = latestStateRef.current;
      if (st.dragMode === 'camera') return;

      const planeZ =
        st.dragMode === 'rete'
          ? layerReteGroup.position.z
          : st.dragMode === 'rule'
          ? layerRuleFrontGroup.position.z
          : layerAlidadeGroup.position.z;

      const ang = getPointerPlaneAngle(ev.clientX, ev.clientY, planeZ);
      if (ang !== null) {
        isDraggingDisc = true;
        dragPrevAngle = ang;
        controls.enabled = false;
        renderer.domElement.setPointerCapture(ev.pointerId);
      }
    };

    const onPointerMove = (ev: PointerEvent) => {
      if (!isDraggingDisc) return;
      const st = latestStateRef.current;
      const planeZ =
        st.dragMode === 'rete'
          ? layerReteGroup.position.z
          : st.dragMode === 'rule'
          ? layerRuleFrontGroup.position.z
          : layerAlidadeGroup.position.z;

      const ang = getPointerPlaneAngle(ev.clientX, ev.clientY, planeZ);
      if (ang === null) return;

      let deltaRad = ang - dragPrevAngle;
      if (deltaRad > Math.PI) deltaRad -= Math.PI * 2;
      if (deltaRad < -Math.PI) deltaRad += Math.PI * 2;
      dragPrevAngle = ang;

      const deltaDeg = (deltaRad * 180) / Math.PI;

      if (st.dragMode === 'rete') {
        const dLstDeg = -deltaDeg;
        if (st.syncReteWithClock) {
          const deltaMs = (dLstDeg / 360) * 86164090.5;
          st.onDateTimeChange(new Date(st.currentDate.getTime() + deltaMs));
        } else {
          setManualReteDeg(normalizeDeg(st.effectiveLstDeg + dLstDeg));
        }
      } else if (st.dragMode === 'rule') {
        setManualRuleDeg(normalizeDeg(st.effectiveRuleDeg - deltaDeg));
      } else if (st.dragMode === 'alidade') {
        // Przy patrzeniu od tyłu (-Z) obrót Alidady wyraża się przez rotation.z = -alidadeRad,
        // więc zmiana kąta atan2(y, x) o deltaDeg odpowiada d(alidadeDeg) = -deltaDeg (1:1 za kursorem!)
        setManualAlidadeDeg(normalizeDeg(st.effectiveAlidadeDeg - deltaDeg));
      }
    };

    const onPointerUp = (ev: PointerEvent) => {
      if (isDraggingDisc) {
        isDraggingDisc = false;
        controls.enabled = latestStateRef.current.dragMode === 'camera';
        try {
          renderer.domElement.releasePointerCapture(ev.pointerId);
        } catch {
          // Ignorujemy zwolnienie poza uchwytem
        }
        return;
      }

      const moveDist = Math.hypot(ev.clientX - pointerDownPos.x, ev.clientY - pointerDownPos.y);
      if (moveDist > 6) return;

      const rect = renderer.domElement.getBoundingClientRect();
      pointerNdc.x = ((ev.clientX - rect.left) / rect.width) * 2 - 1;
      pointerNdc.y = -((ev.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointerNdc, camera);

      const hits = raycaster.intersectObjects(interactiveMeshes, false);
      if (hits.length > 0) {
        const data = hits[0].object.userData;
        if (data.kind === 'star' && data.starId) {
          setSelectedStarId(data.starId);
          setManualRuleDeg(null);
        }
      }
    };

    const domEl = renderer.domElement;
    domEl.addEventListener('pointerdown', onPointerDown);
    domEl.addEventListener('pointermove', onPointerMove);
    domEl.addEventListener('pointerup', onPointerUp);

    const resizeObs = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const w = Math.max(240, Math.floor(entry.contentRect.width));
        const h = Math.max(240, Math.floor(entry.contentRect.height));
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        renderer.setSize(w, h);
        requestRender();
      }
    });
    resizeObs.observe(container);

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }
    requestRender();

    sceneRefs.current = {
      requestRender,
      triggerCameraPreset,
      setExplodeTarget: (val01: number) => {
        explodeGoal = val01;
        requestRender();
      },
      setReteTargetRad: (rad: number) => {
        reteRadGoal = rad;
        requestRender();
      },
      setRuleTargetRad: (rad: number) => {
        ruleRadGoal = rad;
        requestRender();
      },
      setAlidadeTargetRad: (rad: number) => {
        alidadeRadGoal = rad;
        requestRender();
      },
      setOrbitEnabled: (enabled: boolean) => {
        controls.enabled = enabled;
      },
      rebuildStyleAndPlate: () => {
        rebuildStyleAndPlate();
        requestRender();
      },
    };

    return () => {
      isDisposed = true;
      sceneRefs.current = null;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      resizeObs.disconnect();
      domEl.removeEventListener('pointerdown', onPointerDown);
      domEl.removeEventListener('pointermove', onPointerMove);
      domEl.removeEventListener('pointerup', onPointerUp);
      controls.dispose();

      dynamicTextures.forEach((t) => t.dispose());
      envRT.dispose();
      rootAstrolabe.traverse((obj) => {
        if ((obj as THREE.Mesh).geometry) (obj as THREE.Mesh).geometry.dispose();
        const m = (obj as THREE.Mesh).material;
        if (Array.isArray(m)) m.forEach((item) => item.dispose());
        else if (m) m.dispose();
      });
      try {
        renderer.forceContextLoss();
      } catch {}
      renderer.dispose();
    };
  }, []);

  useEffect(() => {
    sceneRefs.current?.setOrbitEnabled(dragMode === 'camera');
  }, [dragMode]);

  useEffect(() => {
    sceneRefs.current?.setExplodeTarget(explodePercent / 100);
  }, [explodePercent]);

  useEffect(() => {
    sceneRefs.current?.setReteTargetRad(-(effectiveLstDeg * Math.PI) / 180);
  }, [effectiveLstDeg]);

  useEffect(() => {
    sceneRefs.current?.setRuleTargetRad(-(effectiveRuleDeg * Math.PI) / 180);
  }, [effectiveRuleDeg]);

  useEffect(() => {
    sceneRefs.current?.setAlidadeTargetRad((effectiveAlidadeDeg * Math.PI) / 180);
  }, [effectiveAlidadeDeg]);

  useEffect(() => {
    sceneRefs.current?.rebuildStyleAndPlate();
  }, [
    visualStyle,
    effectiveLat,
    houseMethod,
    showHousesOnPlate,
    showSeasonalHours,
    showAzimuths,
  ]);

  const handleSelectCameraPreset = useCallback(
    (preset: CameraPresetId) => {
      setActiveCameraPreset(preset);
      if (preset === 'side-exploded' && explodePercent < 45) {
        setExplodePercent(75);
      }
      sceneRefs.current?.triggerCameraPreset(preset);
    },
    [explodePercent]
  );

  const handleToggleExploded = useCallback(() => {
    if (explodePercent > 10) {
      setExplodePercent(0);
      setActiveCameraPreset('front');
      sceneRefs.current?.triggerCameraPreset('front');
    } else {
      setExplodePercent(80);
      setActiveCameraPreset('side-exploded');
      sceneRefs.current?.triggerCameraPreset('side-exploded');
    }
  }, [explodePercent]);

  const handleReteSliderChange = useCallback(
    (newDeg: number) => {
      if (syncReteWithClock) {
        let diffDeg = newDeg - computedLstDeg;
        if (diffDeg > 180) diffDeg -= 360;
        if (diffDeg < -180) diffDeg += 360;
        const deltaMs = (diffDeg / 360) * 86164090.5;
        onDateTimeChange(new Date(currentDate.getTime() + deltaMs));
      } else {
        setManualReteDeg(newDeg);
      }
    },
    [syncReteWithClock, computedLstDeg, currentDate, onDateTimeChange]
  );

  return (
    <div className="relative w-full h-full overflow-hidden bg-[#060a12] select-none">
      {/* PŁÓTNO ANALOGOWEGO ASTROLABIUM */}
      <div
        ref={mountRef}
        className={`w-full h-full touch-none ${
          dragMode === 'camera' ? 'cursor-grab active:cursor-grabbing' : 'cursor-crosshair'
        }`}
      />

      {/* DOK IKON (komputer: prawy górny; telefon: wyciągany z dołu po lewej w górę) */}
      <div className="absolute left-2 bottom-2 lg:left-auto lg:bottom-auto lg:top-12 lg:right-2.5 z-30 flex flex-row lg:flex-row-reverse items-end lg:items-start gap-2 pointer-events-none">
        <div className="flex flex-col items-start lg:items-center gap-1.5 pointer-events-none">
          <div
            className={`${
              isMobileDockOpen ? 'flex animate-disk-slide-up' : 'hidden'
            } lg:flex pointer-events-auto flex-col items-center gap-1.5 bg-[#0a0f1d]/90 border border-slate-800/90 rounded-2xl p-1.5 shadow-2xl`}
          >
          {/* 0. Instrukcja odczytu analogowego astrolabium krok po kroku */}
          <button
            type="button"
            onClick={() => setRightPopover((p) => (p === 'guide' ? null : 'guide'))}
            title="Instrukcja analogowego odczytu z tarczy 360°"
            className={`w-9 h-9 rounded-xl flex items-center justify-center border transition-all cursor-pointer ${
              rightPopover === 'guide'
                ? 'bg-emerald-500/25 border-emerald-400/70 text-emerald-200 shadow-inner'
                : 'bg-slate-900/90 border-slate-800 text-emerald-400 hover:text-emerald-200 hover:border-slate-700'
            }`}
          >
            <HelpCircle className="w-4 h-4" />
          </button>

          {/* 1. Ustawienia mechanizmu, tarcz i kręcenia */}
          <button
            type="button"
            onClick={() => setRightPopover((p) => (p === 'controls' ? null : 'controls'))}
            title="Ustawienia tarcz, warstw i kręcenia Pająkiem, Regułą oraz Alidadą"
            className={`w-9 h-9 rounded-xl flex items-center justify-center border transition-all cursor-pointer ${
              rightPopover === 'controls'
                ? 'bg-amber-500/25 border-amber-400/70 text-amber-200 shadow-inner'
                : 'bg-slate-900/90 border-slate-800 text-slate-300 hover:text-white hover:border-slate-700'
            }`}
          >
            <SlidersHorizontal className="w-4 h-4" />
          </button>

          {/* 2. Odczyt z tarcz astrolabium */}
          <button
            type="button"
            onClick={() => setRightPopover((p) => (p === 'readout' ? null : 'readout'))}
            title="Odczyt z tarcz astrolabium (wysokość, azymut, stopień na obręczy 360°)"
            className={`w-9 h-9 rounded-xl flex items-center justify-center border transition-all cursor-pointer ${
              rightPopover === 'readout'
                ? 'bg-sky-500/25 border-sky-400/70 text-sky-200 shadow-inner'
                : 'bg-slate-900/90 border-slate-800 text-slate-300 hover:text-white hover:border-slate-700'
            }`}
          >
            <Compass className="w-4 h-4" />
          </button>

          <div className="w-5 h-px bg-slate-800/90 my-0.5" />

          {/* 3. Przełącznik Przód / Tył Matki jednym kliknięciem */}
          <button
            type="button"
            onClick={() =>
              handleSelectCameraPreset(activeCameraPreset === 'back' ? 'front' : 'back')
            }
            title={
              activeCameraPreset === 'back'
                ? 'Pokaż przód astrolabium (Tarcza 360°, Pająk i Reguła)'
                : 'Odwróć na tył Matki (Kalendarz, Zodiak 360°, Cień i Alidada)'
            }
            className={`w-9 h-9 rounded-xl flex items-center justify-center border transition-all cursor-pointer ${
              activeCameraPreset === 'back'
                ? 'bg-sky-500/25 border-sky-400/70 text-sky-200'
                : 'bg-slate-900/90 border-slate-800 text-slate-400 hover:text-slate-200 hover:border-slate-700'
            }`}
          >
            <Camera className="w-4 h-4" />
          </button>

          {/* 4. Rozsuń 7 warstw na wspólnej osi */}
          <button
            type="button"
            onClick={handleToggleExploded}
            title={
              explodePercent > 10
                ? 'Złóż wszystkie tarcze z powrotem'
                : 'Rozsuń 7 warstw astrolabium na wspólnej osi'
            }
            className={`w-9 h-9 rounded-xl flex items-center justify-center border transition-all cursor-pointer ${
              explodePercent > 10
                ? 'bg-amber-500/25 border-amber-400/70 text-amber-200'
                : 'bg-slate-900/90 border-slate-800 text-slate-400 hover:text-slate-200 hover:border-slate-700'
            }`}
          >
            <Layers className="w-4 h-4" />
          </button>

          {/* 5. Porównaj obok z płaskim kosmogramem */}
          {onToggleSplitWith2D && (
            <button
              type="button"
              onClick={onToggleSplitWith2D}
              title={isSplitWith2D ? 'Ukryj koło płaskie obok' : 'Pokaż koło płaskie obok astrolabium'}
              className={`w-9 h-9 rounded-xl flex items-center justify-center border transition-all cursor-pointer ${
                isSplitWith2D
                  ? 'bg-violet-500/25 border-violet-400/70 text-violet-200'
                  : 'bg-slate-900/90 border-slate-800 text-slate-400 hover:text-slate-200 hover:border-slate-700'
              }`}
            >
              <Columns className="w-4 h-4" />
            </button>
          )}
          </div>

          <button
            type="button"
            data-testid="astrolabe-mobile-menu-trigger"
            aria-label={isMobileDockOpen ? 'Zwiń menu astrolabium' : 'Wysuń menu astrolabium'}
            aria-expanded={isMobileDockOpen}
            title={isMobileDockOpen ? 'Zwiń menu astrolabium' : 'Wysuń menu astrolabium'}
            onClick={() => {
              if (isMobileDockOpen) setRightPopover(null);
              setIsMobileDockOpen((v) => !v);
            }}
            className={`lg:hidden pointer-events-auto w-8 h-8 rounded-xl border flex items-center justify-center shrink-0 shadow-lg transition-colors cursor-pointer ${
              isMobileDockOpen
                ? 'bg-sky-500/25 text-sky-200 border-sky-400/80 shadow-[0_0_10px_rgba(56,189,248,0.25)]'
                : 'bg-slate-950/90 text-sky-300 border-slate-700/80 hover:bg-slate-900 hover:border-sky-400/70'
            }`}
          >
            {isMobileDockOpen ? <ChevronDown className="w-4 h-4" /> : <Layers className="w-4 h-4" />}
          </button>
        </div>

        {/* BOCZNY PANEL: USTAWIENIA TARCZ, WARSTW I KRĘCENIA */}
        {rightPopover === 'controls' && (
          <div className="pointer-events-auto w-[calc(100cqw-4.25rem)] max-w-[340px] max-h-[calc(100cqh-7rem)] overflow-y-auto overscroll-contain bg-[#080d1a]/95 border border-slate-800 rounded-2xl p-3.5 shadow-2xl space-y-3.5 text-xs">
            <div className="flex items-center justify-between border-b border-slate-800 pb-2">
              <span className="font-bold text-slate-100 flex items-center gap-1.5">
                <SlidersHorizontal className="w-3.5 h-3.5 text-amber-400" />
                Mechanizm i Tarcze Astrolabium
              </span>
              <button
                type="button"
                onClick={() => setRightPopover(null)}
                className="p-1 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800/80 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="space-y-1.5">
              <div className="text-[11px] font-semibold text-slate-400">Ujęcie kamery</div>
              <div className="grid grid-cols-2 gap-1.5">
                {(
                  [
                    { id: 'front', label: 'Przód (Pająk)' },
                    { id: 'back', label: 'Tył (Alidada)' },
                    { id: 'angled', label: 'Pod kątem' },
                    { id: 'side-exploded', label: 'Rozsunięte (7 części)' },
                  ] as const
                ).map((cam) => (
                  <button
                    key={cam.id}
                    type="button"
                    onClick={() => handleSelectCameraPreset(cam.id)}
                    className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold border transition-colors cursor-pointer ${
                      activeCameraPreset === cam.id
                        ? 'bg-sky-500/20 text-sky-200 border-sky-400/50'
                        : 'bg-slate-900 text-slate-400 border-slate-800 hover:text-slate-200'
                    }`}
                  >
                    {cam.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-1.5">
              <div className="text-[11px] font-semibold text-slate-400">Materiał tarcz</div>
              <div className="grid grid-cols-3 gap-1.5">
                {(
                  [
                    { id: 'brass', label: 'Mosiądz' },
                    { id: 'foil', label: 'Folia' },
                    { id: 'drafting', label: 'Schemat' },
                  ] as const
                ).map((st) => (
                  <button
                    key={st.id}
                    type="button"
                    onClick={() => setVisualStyle(st.id)}
                    className={`px-2 py-1.5 rounded-lg text-xs font-semibold border transition-colors cursor-pointer ${
                      visualStyle === st.id
                        ? 'bg-amber-500/25 text-amber-200 border-amber-500/50'
                        : 'bg-slate-900 text-slate-400 border-slate-800 hover:text-slate-200'
                    }`}
                  >
                    {st.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-1">
              <div className="flex items-center justify-between text-[11px]">
                <span className="text-slate-300 font-semibold">Rozsunięcie 7 warstw na osi</span>
                <span className="font-mono text-amber-300 font-bold">{explodePercent}%</span>
              </div>
              <input
                type="range"
                min={0}
                max={100}
                step={1}
                value={explodePercent}
                onChange={(e) => setExplodePercent(Number(e.target.value))}
                className="w-full accent-amber-400 cursor-pointer"
              />
            </div>

            <div className="space-y-2 pt-2 border-t border-slate-800/90">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-semibold text-slate-300 flex items-center gap-1">
                  <Hand className="w-3.5 h-3.5 text-sky-400" />
                  Chwyt myszką na tarczy
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setManualReteDeg(null);
                    setManualRuleDeg(null);
                    setManualAlidadeDeg(null);
                    setSelectedStarId(null);
                    setDragMode('camera');
                  }}
                  className="px-2 py-0.5 rounded bg-slate-900 text-slate-300 border border-slate-700 hover:text-white flex items-center gap-1 text-[11px] cursor-pointer"
                >
                  <RotateCcw className="w-3 h-3" />
                  Wyrównaj
                </button>
              </div>

              <div className="grid grid-cols-2 gap-1.5">
                {(
                  [
                    { id: 'camera', label: 'Obrót widoku' },
                    { id: 'rete', label: 'Kręć Pająkiem' },
                    { id: 'rule', label: 'Kręć Regułą' },
                    { id: 'alidade', label: 'Kręć Alidadą' },
                  ] as const
                ).map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => {
                      setDragMode(m.id);
                      if (m.id === 'alidade' && activeCameraPreset !== 'back') {
                        handleSelectCameraPreset('back');
                      }
                      if ((m.id === 'rete' || m.id === 'rule') && activeCameraPreset === 'back') {
                        handleSelectCameraPreset('front');
                      }
                    }}
                    className={`px-2 py-1.5 rounded-lg text-xs font-semibold border transition-colors cursor-pointer ${
                      dragMode === m.id
                        ? 'bg-sky-500/25 text-sky-200 border-sky-400/50'
                        : 'bg-slate-900 text-slate-400 border-slate-800 hover:text-slate-200'
                    }`}
                  >
                    {m.label}
                  </button>
                ))}
              </div>

              <button
                type="button"
                onClick={() => {
                  setSyncReteWithClock((v) => !v);
                  setManualReteDeg(null);
                }}
                className={`w-full px-2.5 py-1.5 rounded-lg text-xs font-semibold border transition-colors cursor-pointer ${
                  syncReteWithClock
                    ? 'bg-emerald-500/20 text-emerald-200 border-emerald-500/40'
                    : 'bg-amber-500/20 text-amber-200 border-amber-500/40'
                }`}
              >
                {syncReteWithClock
                  ? 'Pająk sprzężony z głównym zegarem'
                  : 'Pająk rozpięty (obrót próbny)'}
              </button>

              <div className="space-y-2 pt-1">
                <div>
                  <div className="flex justify-between text-[11px] text-slate-300">
                    <span>Obrót Pająka (360°)</span>
                    <span className="font-mono text-sky-300">{effectiveLstDeg.toFixed(1)}°</span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={360}
                    step={0.5}
                    value={effectiveLstDeg}
                    onChange={(e) => handleReteSliderChange(Number(e.target.value))}
                    className="w-full accent-sky-400 cursor-pointer"
                  />
                </div>

                <div>
                  <div className="flex justify-between text-[11px] text-slate-300">
                    <span>Przednia Reguła (360°)</span>
                    <span className="font-mono text-amber-300">{effectiveRuleDeg.toFixed(1)}°</span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={360}
                    step={0.5}
                    value={effectiveRuleDeg}
                    onChange={(e) => setManualRuleDeg(Number(e.target.value))}
                    className="w-full accent-amber-400 cursor-pointer"
                  />
                </div>

                <div>
                  <div className="flex justify-between text-[11px] text-slate-300">
                    <span>Tylna Alidada (Zodiak 360°)</span>
                    <span className="font-mono text-emerald-300">
                      {effectiveAlidadeDeg.toFixed(1)}°
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={360}
                    step={0.5}
                    value={effectiveAlidadeDeg}
                    onChange={(e) => setManualAlidadeDeg(Number(e.target.value))}
                    className="w-full accent-emerald-400 cursor-pointer"
                  />
                </div>
              </div>
            </div>

            <div className="space-y-2 pt-2 border-t border-slate-800/90">
              <div className="text-[11px] font-semibold text-slate-400">
                Grawerunek płyty pod Pająkiem ({cityName} • {effectiveLat.toFixed(1)}°)
              </div>
              <div className="flex flex-wrap gap-1.5">
                <button
                  type="button"
                  onClick={() => setShowAzimuths((v) => !v)}
                  className={`px-2.5 py-1 rounded-lg text-xs font-semibold border flex items-center gap-1 cursor-pointer ${
                    showAzimuths
                      ? 'bg-sky-500/20 text-sky-200 border-sky-500/40'
                      : 'bg-slate-900 text-slate-400 border-slate-800'
                  }`}
                >
                  <Eye className="w-3 h-3" />
                  Łuki azymutów
                </button>
                <button
                  type="button"
                  onClick={() => setShowSeasonalHours((v) => !v)}
                  className={`px-2.5 py-1 rounded-lg text-xs font-semibold border flex items-center gap-1 cursor-pointer ${
                    showSeasonalHours
                      ? 'bg-amber-500/20 text-amber-200 border-amber-500/40'
                      : 'bg-slate-900 text-slate-400 border-slate-800'
                  }`}
                >
                  <Eye className="w-3 h-3" />
                  Godziny 1..12
                </button>
                <button
                  type="button"
                  onClick={() => setShowHousesOnPlate((v) => !v)}
                  className={`px-2.5 py-1 rounded-lg text-xs font-semibold border flex items-center gap-1 cursor-pointer ${
                    showHousesOnPlate
                      ? 'bg-violet-500/20 text-violet-200 border-violet-500/40'
                      : 'bg-slate-900 text-slate-400 border-slate-800'
                  }`}
                >
                  <Eye className="w-3 h-3" />
                  12 Domów
                </button>
              </div>

              {showHousesOnPlate && (
                <div className="grid grid-cols-2 gap-1 pt-1">
                  {(
                    [
                      { id: 'placidus', label: 'Placidus' },
                      { id: 'topocentric', label: 'Topocentryczny' },
                      { id: 'regiomontanus', label: 'Regiomontanus' },
                      { id: 'campanus', label: 'Campanus' },
                      { id: 'alcabitius', label: 'Alcabitius' },
                    ] as const
                  ).map((hm) => (
                    <button
                      key={hm.id}
                      type="button"
                      onClick={() => setHouseMethod(hm.id)}
                      className={`px-2 py-1 rounded-md text-[11px] font-semibold border transition-colors cursor-pointer ${
                        houseMethod === hm.id
                          ? 'bg-violet-500/25 text-violet-200 border-violet-400/50'
                          : 'bg-slate-900 text-slate-400 border-slate-800 hover:text-slate-200'
                      }`}
                    >
                      {hm.label}
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {/* BOCZNY PANEL: ODCZYT ANALOGOWY Z TARCZ ASTROLABIUM */}
        {rightPopover === 'readout' && (
          <div className="pointer-events-auto w-[calc(100cqw-4.25rem)] max-w-[325px] max-h-[calc(100cqh-7rem)] overflow-y-auto overscroll-contain bg-[#080d1a]/95 border border-slate-800 rounded-2xl p-3.5 shadow-2xl space-y-2.5 text-xs">
            <div className="flex items-center justify-between border-b border-slate-800 pb-2">
              <span className="font-bold text-amber-300 flex items-center gap-1.5">
                <Compass className="w-3.5 h-3.5" />
                Odczyt z tarcz • {cityName} ({effectiveLat.toFixed(1)}°)
              </span>
              <button
                type="button"
                onClick={() => setRightPopover(null)}
                className="p-1 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800/80 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>

            <div>
              <div className="text-sm font-bold text-slate-100">{analogReadout.name}</div>
              <div className="text-[11px] text-slate-400 mt-0.5">{analogReadout.subtitle}</div>
            </div>

            <div className="grid grid-cols-2 gap-2 pt-1 font-mono text-[11px]">
              <div className="bg-slate-900/90 border border-slate-800 rounded-lg p-2">
                <div className="text-slate-400 text-[10px]">Wysokość (Almukantarat)</div>
                <div
                  className={`text-sm font-bold mt-0.5 ${
                    analogReadout.isAboveHorizon ? 'text-emerald-300' : 'text-rose-300'
                  }`}
                >
                  {analogReadout.altitudeDeg >= 0 ? '+' : ''}
                  {analogReadout.altitudeDeg.toFixed(1)}°
                </div>
              </div>
              <div className="bg-slate-900/90 border border-slate-800 rounded-lg p-2">
                <div className="text-slate-400 text-[10px]">Azymut</div>
                <div className="text-sm font-bold text-sky-300 mt-0.5">
                  {analogReadout.azimuthDeg.toFixed(0)}° ({analogReadout.azimuthDirLabel})
                </div>
              </div>
              <div className="bg-slate-900/90 border border-slate-800 rounded-lg p-2">
                <div className="text-slate-400 text-[10px]">Obręcz główna 360°</div>
                <div className="text-xs font-bold text-amber-300 mt-0.5">
                  {analogReadout.limbDegLabel} ({analogReadout.limbTimeLabel})
                </div>
              </div>
              <div className="bg-slate-900/90 border border-slate-800 rounded-lg p-2">
                <div className="text-slate-400 text-[10px]">Godzina nierówna</div>
                <div className="text-xs font-bold text-slate-200 mt-0.5">
                  {analogReadout.seasonalHourLabel}
                </div>
              </div>
            </div>

            {selectedStarId && (
              <button
                type="button"
                onClick={() => setSelectedStarId(null)}
                className="w-full px-2.5 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-200 font-semibold transition-colors cursor-pointer"
              >
                Wróć do odczytu stopnia Słońca na Ekliptyce
              </button>
            )}
          </div>
        )}

        {/* BOCZNY PANEL: INSTRUKCJA ANALOGOWEGO ODCZYTU ASTROLABIUM W 4 KROKACH */}
        {rightPopover === 'guide' && (
          <div className="pointer-events-auto w-[calc(100cqw-4.25rem)] max-w-[355px] max-h-[calc(100cqh-7rem)] overflow-y-auto overscroll-contain bg-[#080d1a]/95 border border-slate-800 rounded-2xl p-3.5 shadow-2xl space-y-3 text-xs">
            <div className="flex items-center justify-between border-b border-slate-800 pb-2">
              <span className="font-bold text-emerald-300 flex items-center gap-1.5">
                <HelpCircle className="w-3.5 h-3.5" />
                Jak odczytać analogowe astrolabium
              </span>
              <button
                type="button"
                onClick={() => setRightPopover(null)}
                className="p-1 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800/80 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="space-y-2.5 text-slate-300 leading-relaxed">
              <div className="bg-slate-900/90 border border-slate-800 rounded-xl p-2.5 space-y-1">
                <div className="font-bold text-amber-300">
                  1. Stopień Słońca z daty (Tył Matki i Alidada)
                </div>
                <p className="text-[11px] text-slate-300">
                  Odwróć astrolabium na tył. Ustaw ostrą krawędź odczytową dwuramiennej{' '}
                  <span className="text-amber-300 font-semibold">Alidady</span> na dniu i miesiącu w
                  kole Kalendarza — ta sama krawędź od razu wskazuje dokładny stopień Zodiaku (
                  <span className="font-mono font-bold text-slate-100">{analogReadout.name}</span>).
                </p>
              </div>

              <div className="bg-slate-900/90 border border-slate-800 rounded-xl p-2.5 space-y-1">
                <div className="font-bold text-amber-300">
                  2. Koło Zodiaku 360° na Pająku (Przód)
                </div>
                <p className="text-[11px] text-slate-300">
                  Na mimośrodowej tarczy Pająka każdy z dwunastu znaków jest podzielony po{' '}
                  <span className="font-mono text-slate-100">10, 20, 30</span> stopni (razem{' '}
                  <span className="font-mono text-slate-100">360°</span>). Główne ramię{' '}
                  <span className="text-amber-300 font-semibold">Reguły</span> (oznaczone dyskretną
                  grawerowaną puncą <span className="font-mono">☉</span>) przecina swoim prostym
                  ostrzem ten właśnie stopień Słońca.
                </p>
              </div>

              <div className="bg-slate-900/90 border border-slate-800 rounded-xl p-2.5 space-y-1">
                <div className="font-bold text-amber-300">
                  3. Główna obręcz 360° (Kąt godzinny i czas)
                </div>
                <p className="text-[11px] text-slate-300">
                  Prosta krawędź odczytowa dwuramiennej Reguły przechodzi ściśle przez środek osi i
                  wskazuje na zewnętrznej obręczy (<span className="font-mono">10, 20 ... 360</span>)
                  kąt godzinny od południka górnego pod Tronem:{' '}
                  <span className="font-mono font-bold text-slate-100">
                    {analogReadout.limbDegLabel}
                  </span>{' '}
                  (czyli po przeliczeniu{' '}
                  <span className="font-mono text-amber-300">15° = 1 godz.</span> czas słoneczny{' '}
                  <span className="font-mono font-bold text-slate-100">
                    {analogReadout.limbTimeLabel}
                  </span>
                  ).
                </p>
              </div>

              <div className="bg-slate-900/90 border border-slate-800 rounded-xl p-2.5 space-y-1">
                <div className="font-bold text-amber-300">
                  4. Wysokość, Wschód i godziny nierówne 1..12
                </div>
                <p className="text-[11px] text-slate-300">
                  Pod Pająkiem wygrawerowana jest w mosiądzu pajęczyna almukantaratów (co{' '}
                  <span className="font-mono">5°</span>) i azymutów nad grubym łukiem Horyzontu oraz
                  łuki dwunastu godzin nierównych (<span className="font-mono">1..12</span>) pod
                  Horyzontem. Lewy brzeg Horyzontu wyznacza wschodzący znak Zodiaku.
                </p>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
