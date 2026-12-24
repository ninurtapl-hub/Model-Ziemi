import * as THREE from 'three';
import { HouseCusp } from '../../typy/astrologia';
import {
  M3Config,
  M3_CONFIG,
  buildReuleauxHouseSectorGeometryWorld,
  evalEclipticAnchorOnTiltedKerrBubble,
  sampleClosedToroidalMeridianWorld,
} from '../../narzedzia/odwzorowanieTrojdzielneKerra';
import {
  GYRO_RING1_INNER_R,
  GYRO_RING1_OUTER_R,
  GYRO_RING2_INNER_R,
  GYRO_RING2_OUTER_R,
  UPPER_HYPERBOLA_DIAL_INNER_R,
  UPPER_HYPERBOLA_DIAL_OUTER_R,
  ExtendedDisk3DFrame,
} from './obliczKlatkeDysku3D';
import {
  AST_PLANE_Y,
  HOROSCOPE_PLANE_Y,
  MC_PIN_TOP,
  R_DISK,
  ccwVecXZ,
  createArrowHead,
  createCompactNameSprite,
  createRadialHouseDegreeBadge,
  evalCurvedObserverDiskAxisArc,
  getCCWAngle,
} from './wspolneDysku3D';
import { sampleAscDscHornTorusCircles3D } from './osie/osRogowaAscendentu';
import {
  evalRayHitOnGoldenSpindleTorus,
  sampleVxAvxSpindleTorusCircles3D,
} from './osie/osWrzecionaWerteksu';
import { sampleMcIcHyperboloidAndKerrMeridian3D } from './osie/osHiperboliGorowania';
import {
  addRimGimbalJointAndArrow,
  addWheelerVortexPolarityGlyph3D,
} from './osie/pomocnikiOsi';

export { sampleAscDscHornTorusCircles3D } from './osie/osRogowaAscendentu';
export {
  evalRayHitOnGoldenSpindleTorus,
  sampleVxAvxSpindleTorusCircles3D,
} from './osie/osWrzecionaWerteksu';
export { sampleMcIcHyperboloidAndKerrMeridian3D } from './osie/osHiperboliGorowania';

export function mountOrthogonalAxesAndPersonalZenith3D(params: {
  zodiacRingGroup: THREE.Group;
  astrolabeGroup: THREE.Group;
  frame: ExtendedDisk3DFrame;
  vxLonDeg: number;
  hasVertex: boolean;
  cusps: HouseCusp[];
  selectedPlanetId: string | null;
  activeCameraPreset?: '1' | '2' | '3';
  showMainAxes: boolean;
  showHouseLunes: boolean;
  showSpindleShell: boolean;
  showZodiacRing: boolean;
  showHouseDegreeDial: boolean;
  showPlanetLabels: boolean;
  showMilkyWayRing?: boolean;
  activeM3Cfg?: M3Config;
  phase0?: number;
  maxAnisotropy: number;
  formatZodiacDegMin?: (lon: number) => string;
}): void {
  const {
    zodiacRingGroup,
    astrolabeGroup,
    frame,
    vxLonDeg,
    hasVertex,
    cusps,
    selectedPlanetId,
    activeCameraPreset = '1',
    showMainAxes,
    showHouseLunes,
    showSpindleShell,
    showZodiacRing,
    showHouseDegreeDial,
    showPlanetLabels,
    showMilkyWayRing = false,
    activeM3Cfg = M3_CONFIG,
    phase0 = 0,
    maxAnisotropy,
    formatZodiacDegMin,
  } = params;

  const isAscSelected = selectedPlanetId === 'Asc';
  const isMcSelected = selectedPlanetId === 'MC';
  const isVxSelected = selectedPlanetId === 'Vertex';
  const dscLonVal = (frame.ascLonVal + 180) % 360;
  const icLonVal = (frame.mcLonVal + 180) % 360;
  const avxLonVal = (vxLonDeg + 180) % 360;
  const originPt = new THREE.Vector3(0, 0, 0);

  if (showMainAxes) {
    // =========================================================================
    // A. FIZYCZNE ZAKOTWICZENIE W STANOWISKU OBSERWATORA obsWorldPos NA TARCZY DYSKU
    // =========================================================================
    const eMer = frame.mcFloorDirXZ.clone().normalize();
    const merDiskPts: THREE.Vector3[] = [];
    const merSteps = 48;
    for (let i = 0; i <= merSteps; i++) {
      const s = -R_DISK + (2 * R_DISK * i) / merSteps;
      merDiskPts.push(
        new THREE.Vector3(
          eMer.x * s,
          frame.getDiskSurfaceY(Math.abs(s)) + AST_PLANE_Y * 0.65,
          eMer.z * s
        )
      );
    }
    astrolabeGroup.add(
      new THREE.Line(
        new THREE.BufferGeometry().setFromPoints(merDiskPts),
        new THREE.LineBasicMaterial({
          color: 0xfacc15,
          transparent: true,
          opacity: isMcSelected ? 0.95 : 0.68,
        })
      )
    );

    // Wskaźnik czasu gwiazdowego RAMC (12h) na płaskim Kole 1 (y = 0):
    const pRamcIn = ccwVecXZ(GYRO_RING1_INNER_R - 0.04, frame.ramcAngle, 0.015);
    const pRamcOut = ccwVecXZ(GYRO_RING1_OUTER_R + 0.18, frame.ramcAngle, 0.015);
    astrolabeGroup.add(
      new THREE.Line(
        new THREE.BufferGeometry().setFromPoints([pRamcIn, pRamcOut]),
        new THREE.LineBasicMaterial({ color: 0xfacc15, transparent: true, opacity: 0.95 })
      ),
      createArrowHead(pRamcOut, eMer, 0.052, 0.22, 0xfacc15, 0.96)
    );

    const obsCollar = new THREE.Mesh(
      new THREE.RingGeometry(0.075, 0.125, 28).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({
        color: 0xfef08a,
        transparent: true,
        opacity: 0.94,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    obsCollar.position.copy(frame.gpsAxisPivot);
    astrolabeGroup.add(obsCollar);

    if (showMilkyWayRing) {
      for (const galNodeLon of [60, 240]) {
        const pNodeIn = frame.evalTiltedHoroscopePoint(galNodeLon, frame.zInnerRadius - 0.18, 0);
        const pNodeOut = frame.evalTiltedHoroscopePoint(galNodeLon, frame.zOuterRadius + 0.25, 0);
        astrolabeGroup.add(
          new THREE.Line(
            new THREE.BufferGeometry().setFromPoints([pNodeIn, pNodeOut]),
            new THREE.LineBasicMaterial({ color: 0xfde047, transparent: true, opacity: 0.78 })
          )
        );
      }
    }

    // =========================================================================
    // B1. BRYŁA I (TORUS ROGOWY 4,25 × 4,25): PĘTLA ASC–DSC + OKRĘGI TWORZĄCE + PEŁNA OŚ ŚREDNICOWA ASC ↔ DSC W 3D
    // =========================================================================
    const hornData = sampleAscDscHornTorusCircles3D(frame);
    const ascDiskArc = evalCurvedObserverDiskAxisArc(
      (hornData.ascAzimuthAngleCCW * 180) / Math.PI,
      frame.obsWorldXZ,
      R_DISK
    );
    const ascDiskPts: THREE.Vector3[] = [];
    for (let i = 0; i <= 48; i++) {
      const u = -1 + (2 * i) / 48;
      ascDiskPts.push(ascDiskArc.evalPointOnDisk(u, frame.getDiskSurfaceY, AST_PLANE_Y * 0.75));
    }

    astrolabeGroup.add(
      new THREE.Line(
        new THREE.BufferGeometry().setFromPoints(hornData.ascGeneratorCircle),
        new THREE.LineBasicMaterial({
          color: 0x34d399,
          transparent: true,
          opacity: isAscSelected ? 1.0 : 0.9,
          depthWrite: false,
        })
      ),
      new THREE.Line(
        new THREE.BufferGeometry().setFromPoints(hornData.dscGeneratorCircle),
        new THREE.LineBasicMaterial({
          color: 0x2dd4bf,
          transparent: true,
          opacity: isAscSelected ? 0.98 : 0.84,
          depthWrite: false,
        })
      ),
      new THREE.Line(
        new THREE.BufferGeometry().setFromPoints(ascDiskPts),
        new THREE.LineBasicMaterial({
          color: 0x38bdf8,
          transparent: true,
          opacity: isAscSelected ? 0.9 : 0.6,
        })
      )
    );

    for (const [azAng, col] of [
      [hornData.ascAzimuthAngleCCW, 0x38bdf8],
      [hornData.ascAzimuthAngleCCW + Math.PI, 0x0ea5e9],
    ] as const) {
      const p1 = ccwVecXZ(GYRO_RING1_INNER_R, azAng, 0.014);
      const p2 = ccwVecXZ(GYRO_RING1_OUTER_R + 0.14, azAng, 0.014);
      astrolabeGroup.add(
        new THREE.Line(
          new THREE.BufferGeometry().setFromPoints([p1, p2]),
          new THREE.LineBasicMaterial({ color: col, transparent: true, opacity: 0.88 })
        )
      );
    }

    const pAscRing3 = addRimGimbalJointAndArrow(
      astrolabeGroup,
      frame,
      frame.ascLonVal,
      frame.zInnerRadius,
      frame.zOuterRadius,
      0.42,
      0.076,
      0x38bdf8,
      isAscSelected ? 1.0 : 0.95
    );
    const pDscRing3 = addRimGimbalJointAndArrow(
      astrolabeGroup,
      frame,
      dscLonVal,
      frame.zInnerRadius,
      frame.zOuterRadius,
      0.32,
      0.062,
      0x0ea5e9,
      isAscSelected ? 0.95 : 0.86
    );

    // Pełna, ciągła oś średnicowa ASC ↔ (0,0,0) ↔ DSC rozpięta w płaszczyźnie Kosmogramu 3D:
    astrolabeGroup.add(
      new THREE.Line(
        new THREE.BufferGeometry().setFromPoints([pDscRing3, originPt, pAscRing3]),
        new THREE.LineBasicMaterial({
          color: 0x38bdf8,
          transparent: true,
          opacity: isAscSelected ? 1.0 : 0.86,
          depthWrite: false,
        })
      )
    );

    // =========================================================================
    // B2. BRYŁA II (DWA CZERWONE OKRĘGI OSI WERTEKSU PRZECINAJĄCE SIĘ W RÓWNIKOWYM WRZECIONIE + ⊕ / ⊖)
    // =========================================================================
    if (hasVertex) {
      const vxData = sampleVxAvxSpindleTorusCircles3D(frame, vxLonDeg);
      astrolabeGroup.add(
        // Dwa pełne czerwone okręgi tworzące osi Werteksu (środki ±4,7516, promień 9,0016, wrzeciono przez Równik ±4,25, sięgają 13,7533 w VX i AVX):
        new THREE.Line(
          new THREE.BufferGeometry().setFromPoints(vxData.primeVerticalWestCircle),
          new THREE.LineBasicMaterial({
            color: 0xf43f5e,
            transparent: true,
            opacity: isVxSelected ? 1.0 : 0.96,
            depthWrite: false,
          })
        ),
        new THREE.Line(
          new THREE.BufferGeometry().setFromPoints(vxData.primeVerticalEastCircle),
          new THREE.LineBasicMaterial({
            color: 0xfb7185,
            transparent: true,
            opacity: isVxSelected ? 1.0 : 0.94,
            depthWrite: false,
          })
        )
      );

      const pVxRing2 = addRimGimbalJointAndArrow(
        astrolabeGroup,
        frame,
        vxLonDeg,
        GYRO_RING2_INNER_R,
        GYRO_RING2_OUTER_R,
        0.3,
        0.068,
        0xf43f5e,
        isVxSelected ? 1.0 : 0.95
      );
      const pAvxRing2 = addRimGimbalJointAndArrow(
        astrolabeGroup,
        frame,
        avxLonVal,
        GYRO_RING2_INNER_R,
        GYRO_RING2_OUTER_R,
        0.24,
        0.056,
        0xfb7185,
        isVxSelected ? 0.95 : 0.86
      );

      // Symbole biegunowości ciśnienia Kena Wheelera (Werteks = Wir: ⊕ dośrodkowy VX, ⊖ odśrodkowy AVX):
      addWheelerVortexPolarityGlyph3D(
        astrolabeGroup,
        frame,
        vxLonDeg,
        GYRO_RING2_INNER_R - 0.44,
        true,
        0xf43f5e,
        isVxSelected ? 1.0 : 0.92
      );
      addWheelerVortexPolarityGlyph3D(
        astrolabeGroup,
        frame,
        avxLonVal,
        GYRO_RING2_INNER_R - 0.44,
        false,
        0xfb7185,
        isVxSelected ? 0.96 : 0.86
      );

      for (const [surfPt, ringPt, col] of [
        [vxData.vxSurfaceHit, pVxRing2, 0xf43f5e],
        [vxData.avxSurfaceHit, pAvxRing2, 0xfb7185],
      ] as const) {
        astrolabeGroup.add(
          new THREE.Line(
            new THREE.BufferGeometry().setFromPoints([surfPt, ringPt]),
            new THREE.LineBasicMaterial({ color: col, transparent: true, opacity: 0.95 })
          )
        );
      }

      const pVxRing3 = addRimGimbalJointAndArrow(
        astrolabeGroup,
        frame,
        vxLonDeg,
        frame.zInnerRadius,
        frame.zOuterRadius,
        0.38,
        0.072,
        0xf43f5e,
        isVxSelected ? 1.0 : 0.9
      );
      const pAvxRing3 = addRimGimbalJointAndArrow(
        astrolabeGroup,
        frame,
        avxLonVal,
        frame.zInnerRadius,
        frame.zOuterRadius,
        0.3,
        0.058,
        0xfb7185,
        isVxSelected ? 0.94 : 0.84
      );

      // Pełna, ciągła oś średnicowa VX ↔ (0,0,0) ↔ AVX łącząca cytrynę równikową, Koło 2 i Koło 3:
      astrolabeGroup.add(
        new THREE.Line(
          new THREE.BufferGeometry().setFromPoints([pAvxRing3, originPt, pVxRing3]),
          new THREE.LineBasicMaterial({
            color: 0xf43f5e,
            transparent: true,
            opacity: isVxSelected ? 1.0 : 0.86,
            depthWrite: false,
          })
        )
      );
    }

    // =========================================================================
    // B3. BRYŁA III (POTRÓJNA HIPERBOLA WHEELERA + GÓRNA TARCZA +20,40 + DOLNY OKRĄG -20,40): PEŁNA OŚ MC–IC W 3D!
    // =========================================================================
    const mcData = sampleMcIcHyperboloidAndKerrMeridian3D(frame, activeM3Cfg);
    const upperApexCenter = frame.observerAxisUnit.clone().multiplyScalar(MC_PIN_TOP);
    const lowerApexCenter = frame.observerAxisUnit.clone().multiplyScalar(-frame.icPinBottom);

    // Przegub i strzała MC na szczycie Górnej Tarczy Horoskopu (+20,40 wokół planet zewnętrznych):
    const pMcUpperDial = addRimGimbalJointAndArrow(
      astrolabeGroup,
      frame,
      frame.mcLonVal,
      UPPER_HYPERBOLA_DIAL_INNER_R,
      UPPER_HYPERBOLA_DIAL_OUTER_R,
      0.38,
      0.078,
      0xfacc15,
      isMcSelected ? 1.0 : 0.98,
      MC_PIN_TOP
    );
    // Przegub i strzała IC na dnie Dolnego Kielicha Hiperboli (-20,40):
    const pIcLowerDial = addRimGimbalJointAndArrow(
      astrolabeGroup,
      frame,
      icLonVal,
      UPPER_HYPERBOLA_DIAL_INNER_R,
      UPPER_HYPERBOLA_DIAL_INNER_R + 0.58,
      0.32,
      0.068,
      0xf59e0b,
      isMcSelected ? 0.96 : 0.9,
      -frame.icPinBottom
    );

    if (showPlanetLabels && activeCameraPreset !== '2' && formatZodiacDegMin) {
      const mcTopLabel = createCompactNameSprite(
        `MC ${formatZodiacDegMin(frame.mcLonVal)}`,
        '#fde047'
      );
      mcTopLabel.position.copy(
        frame.evalAxialFlangePoint(MC_PIN_TOP + 0.42, UPPER_HYPERBOLA_DIAL_OUTER_R + 0.85, frame.mcLonVal)
      );
      mcTopLabel.scale.multiplyScalar(0.84);

      const icBotLabel = createCompactNameSprite(
        `IC ${formatZodiacDegMin(icLonVal)}`,
        '#fbbf24'
      );
      icBotLabel.position.copy(
        frame.evalAxialFlangePoint(-frame.icPinBottom - 0.42, UPPER_HYPERBOLA_DIAL_INNER_R + 1.25, icLonVal)
      );
      icBotLabel.scale.multiplyScalar(0.8);
      astrolabeGroup.add(mcTopLabel, icBotLabel);
    }

    // Przeguby MC i IC na głównym Kole 3 (24,225):
    const pMcRing3 = addRimGimbalJointAndArrow(
      astrolabeGroup,
      frame,
      frame.mcLonVal,
      frame.zInnerRadius,
      frame.zOuterRadius,
      0.44,
      0.08,
      0xfacc15,
      isMcSelected ? 1.0 : 0.96
    );
    const pIcRing3 = addRimGimbalJointAndArrow(
      astrolabeGroup,
      frame,
      icLonVal,
      frame.zInnerRadius,
      frame.zOuterRadius,
      0.34,
      0.066,
      0xf59e0b,
      isMcSelected ? 0.96 : 0.88
    );

    astrolabeGroup.add(
      // Okrąg Górowania MC oraz okrąg Dołowania IC na kołnierzach hiperboli:
      new THREE.LineLoop(
        new THREE.BufferGeometry().setFromPoints(mcData.upperCulminationCircle),
        new THREE.LineBasicMaterial({
          color: 0xfacc15,
          transparent: true,
          opacity: isMcSelected ? 0.95 : 0.72,
        })
      ),
      new THREE.LineLoop(
        new THREE.BufferGeometry().setFromPoints(mcData.lowerAntiCulminationCircle),
        new THREE.LineBasicMaterial({
          color: 0xf59e0b,
          transparent: true,
          opacity: isMcSelected ? 0.9 : 0.62,
        })
      ),
      // Centralny rdzeń osi wiru (−kołnierz <-> 0,0,0 <-> +kołnierz) wraz z promieniami szczytowymi do MC i IC:
      new THREE.Line(
        new THREE.BufferGeometry().setFromPoints([
          pIcLowerDial,
          lowerApexCenter,
          originPt,
          upperApexCenter,
          pMcUpperDial,
        ]),
        new THREE.LineBasicMaterial({
          color: 0xfef08a,
          transparent: true,
          opacity: isMcSelected ? 0.98 : 0.88,
          depthWrite: false,
        })
      ),
      // Pełna oś średnicowa MC ↔ (0,0,0) ↔ IC w płaszczyźnie Ekliptyki Kosmogramu (Koło 3):
      new THREE.Line(
        new THREE.BufferGeometry().setFromPoints([pIcRing3, originPt, pMcRing3]),
        new THREE.LineBasicMaterial({
          color: 0xfacc15,
          transparent: true,
          opacity: isMcSelected ? 1.0 : 0.92,
          depthWrite: false,
        })
      )
    );

    const hasOuterRimDialBadges = showHouseDegreeDial && showZodiacRing && showPlanetLabels;
    if (showPlanetLabels && !hasOuterRimDialBadges && formatZodiacDegMin) {
      const rBadge = frame.zOuterRadius + 0.92;
      const placeInTiltedRing = (badge: THREE.Mesh, angleRad: number) => {
        badge.position.copy(ccwVecXZ(rBadge, angleRad, HOROSCOPE_PLANE_Y + 0.03));
        zodiacRingGroup.add(badge);
      };

      placeInTiltedRing(
        createRadialHouseDegreeBadge(
          'Asc',
          'ASC',
          formatZodiacDegMin(frame.ascLonVal),
          '#38bdf8',
          false,
          isAscSelected,
          1.24,
          new THREE.Vector3(),
          frame.ascAngle,
          maxAnisotropy
        ),
        frame.ascAngle
      );
      placeInTiltedRing(
        createRadialHouseDegreeBadge(
          'DC',
          'DSC',
          formatZodiacDegMin(dscLonVal),
          '#7dd3fc',
          false,
          isAscSelected,
          1.24,
          new THREE.Vector3(),
          frame.ascAngle + Math.PI,
          maxAnisotropy
        ),
        frame.ascAngle + Math.PI
      );
      placeInTiltedRing(
        createRadialHouseDegreeBadge(
          'MC',
          'MC',
          formatZodiacDegMin(frame.mcLonVal),
          '#facc15',
          false,
          isMcSelected,
          1.24,
          new THREE.Vector3(),
          frame.mcAngle,
          maxAnisotropy
        ),
        frame.mcAngle
      );
      placeInTiltedRing(
        createRadialHouseDegreeBadge(
          'IC',
          'IC',
          formatZodiacDegMin(icLonVal),
          '#f59e0b',
          false,
          isMcSelected,
          1.24,
          new THREE.Vector3(),
          frame.mcAngle + Math.PI,
          maxAnisotropy
        ),
        frame.mcAngle + Math.PI
      );

      if (hasVertex) {
        const vxAng = getCCWAngle(vxLonDeg);
        placeInTiltedRing(
          createRadialHouseDegreeBadge(
            'Vertex',
            'VX',
            formatZodiacDegMin(vxLonDeg),
            '#fb7185',
            false,
            isVxSelected,
            1.24,
            new THREE.Vector3(),
            vxAng,
            maxAnisotropy
          ),
          vxAng
        );
        placeInTiltedRing(
          createRadialHouseDegreeBadge(
            'AntiVertex',
            'AVX',
            formatZodiacDegMin(avxLonVal),
            '#93c5fd',
            false,
            isVxSelected,
            1.24,
            new THREE.Vector3(),
            vxAng + Math.PI,
            maxAnisotropy
          ),
          vxAng + Math.PI
        );
      }
    }
  }

  // =========================================================================
  // C. TRÓJWYMIAROWE WRZECIONO 12 DOMÓW POCHYLONE SYMETRYCZNIE Z OSIĄ OBSERWATORA (frame.tiltQuat)
  //    + CZYTELNE PROMIENIE KASPID 12 DOMÓW W PŁASZCZYŹNIE EKLEPTYKI DLA KAMERY 1 I KAMERY 2
  // =========================================================================
  if (showHouseLunes && cusps.length === 12) {
    const SPINDLE_SHELL_COLORS = [
      0x0ea5e9, 0x14b8a6, 0x0284c7, 0xd97706, 0x0d9488, 0x0369a1,
      0x38bdf8, 0x10b981, 0x6366f1, 0xfacc15, 0x34d399, 0x8b5cf6,
    ];

    const cuspAnchors = cusps.map((c) =>
      evalEclipticAnchorOnTiltedKerrBubble(
        c.lon,
        frame.tiltQuat,
        frame.horoscopeTiltQuat,
        phase0,
        activeM3Cfg
      )
    );

    if (showSpindleShell) {
      for (let h = 0; h < 12; h++) {
        const geo = buildReuleauxHouseSectorGeometryWorld(
          cuspAnchors[h].psiLocal,
          cuspAnchors[(h + 1) % 12].psiLocal,
          frame.tiltQuat,
          phase0,
          28,
          6,
          activeM3Cfg
        );
        const isAboveHorizon = h >= 6;
        astrolabeGroup.add(
          new THREE.Mesh(
            geo,
            new THREE.MeshBasicMaterial({
              color: SPINDLE_SHELL_COLORS[h],
              transparent: true,
              opacity: isAboveHorizon ? 0.075 : 0.045,
              side: THREE.DoubleSide,
              depthWrite: false,
            })
          )
        );
      }
    }

    cusps.forEach((c, idx) => {
      const isHorizonAxis = idx === 0 || idx === 6;
      const isMeridianAxis = idx === 3 || idx === 9;
      const isMainAxis = isHorizonAxis || isMeridianAxis;

      const innerCol = isHorizonAxis ? 0x38bdf8 : isMeridianAxis ? 0xfacc15 : 0x10b981;
      const outerCol = isHorizonAxis ? 0x0ea5e9 : isMeridianAxis ? 0xf59e0b : 0x34d399;

      const { innerPts, outerPts } = sampleClosedToroidalMeridianWorld(
        cuspAnchors[idx].psiLocal,
        frame.tiltQuat,
        phase0,
        40,
        52,
        activeM3Cfg
      );

      astrolabeGroup.add(
        new THREE.Line(
          new THREE.BufferGeometry().setFromPoints(innerPts),
          new THREE.LineBasicMaterial({
            color: innerCol,
            transparent: true,
            opacity: isMainAxis ? 0.9 : 0.66, // delikatnie podkreślone linie domów
            depthWrite: false,
          })
        ),
        new THREE.Line(
          new THREE.BufferGeometry().setFromPoints(outerPts),
          new THREE.LineBasicMaterial({
            color: outerCol,
            transparent: true,
            opacity: isMainAxis ? 0.52 : 0.3,
            depthWrite: false,
          })
        )
      );

      if (!isMainAxis || !showMainAxes) {
        const pSpokeInner = frame.evalTiltedHoroscopePoint(
          c.lon,
          GYRO_RING1_OUTER_R,
          AST_PLANE_Y * 0.4
        );
        const p3In = frame.evalTiltedHoroscopePoint(c.lon, frame.zInnerRadius, AST_PLANE_Y * 0.5);
        const p3Out = frame.evalTiltedHoroscopePoint(c.lon, frame.zOuterRadius, AST_PLANE_Y * 0.5);
        astrolabeGroup.add(
          new THREE.Line(
            new THREE.BufferGeometry().setFromPoints([pSpokeInner, p3In]),
            new THREE.LineBasicMaterial({
              color: outerCol,
              transparent: true,
              opacity: isMainAxis ? 0.76 : 0.42,
              depthWrite: false,
            })
          ),
          new THREE.Line(
            new THREE.BufferGeometry().setFromPoints([p3In, p3Out]),
            new THREE.LineBasicMaterial({ color: outerCol, transparent: true, opacity: 0.9 })
          )
        );
      }

      if (showPlanetLabels) {
        const nextLon = cusps[(idx + 1) % 12].lon;
        const spanDeg = (((nextLon - c.lon) % 360) + 360) % 360;
        const midLon = (c.lon + spanDeg * 0.5) % 360;
        const hBadge = createCompactNameSprite(`${idx + 1}`, '#34d399');
        hBadge.position.copy(
          frame.evalTiltedHoroscopePoint(midLon, frame.zInnerRadius - 0.85, AST_PLANE_Y + 0.1)
        );
        hBadge.scale.multiplyScalar(0.84);
        astrolabeGroup.add(hBadge);
      }
    });
  }
}
