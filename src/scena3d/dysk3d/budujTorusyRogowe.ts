import * as THREE from 'three';
import {
  GREEN_TORUS_MAJOR_R,
  GREEN_TORUS_TUBE_R,
  HOURGLASS_APEX_Y,
  HOURGLASS_HORN_FLARE_EXP,
  HOURGLASS_NECK_Y,
  R_SPINDLE_EQUATOR,
  R_SPINDLE_THROAT,
  SPINDLE_POLARIS_APEX_Y,
  SPINDLE_TORUS_MAJOR_R,
  SPINDLE_TORUS_TUBE_R,
} from '../../narzedzia/wysokosciLeja';
import { getActiveM3Config } from '../../narzedzia/odwzorowanieTrojdzielneKerra';
import { DISK_HOLE_RADIUS } from './wspolneDysku3D';
import {
  buildHornTorusAssembly,
  buildKerrTrilobeToroidAndSpindleAssembly,
  buildOuterErgosphereReuleauxAssembly,
} from './pomocnikiTrzyD';
import {
  PHI_POLAR_DONUT_R,
  PHI_POLAR_DONUT_RTUBE,
  PHI_POLAR_DONUT_Y,
} from './bryly/staleBryl';
import { buildEquatorialLemonSpindleTorusAssembly } from './bryly/torusWrzecionowyWerteksu';
import { buildExactWheelerHyperboloidWithCones } from './bryly/hiperbolaWheelera';
import { buildSerceZiemiTropicAssembly } from './bryly/torusZwrotnikowySercaZiemi';

export * from './bryly/staleBryl';
export { buildEquatorialLemonSpindleTorusAssembly } from './bryly/torusWrzecionowyWerteksu';
export { buildExactWheelerHyperboloidWithCones } from './bryly/hiperbolaWheelera';
export { buildSerceZiemiTropicAssembly } from './bryly/torusZwrotnikowySercaZiemi';

export interface BuildDualHornTorusesParams {
  threeTorusesGroup: THREE.Group;
  diskCenterXZ: THREE.Vector3;
  diskRotY: number;
  tiltQuat: THREE.Quaternion;
  horoscopeTiltQuat?: THREE.Quaternion;
  kerrLobePhaseRad: number;
  kerrHelicalTwistRad: number;
  showDielectricSpindle: boolean;
  showOrbitRings?: boolean;
  showMagneticDiskTorus: boolean;
  showMainAxes?: boolean;
  showGoldenIntertropicalTorus?: boolean;
  showGoldenPhiArchitecture?: boolean;
  trilobeReuleauxMode?: boolean;
  showKerrToroidBubble: boolean;
  showOuterErgosphere: boolean;
  showSpindleShell: boolean;
  showToroidalGrid?: boolean;
  showPlanetLabels: boolean;
  turquoiseOpacityScale?: number;
  kerrErgoOpacityScale?: number;
  /** Wyłącznik bryły I — torus rogowy ASC–DSC (tylko bryła, nie oś). */
  showSolidAscTorus?: boolean;
  /** Wyłącznik bryły II — torus wrzecionowy Werteksu z cytryną (tylko bryła, nie oś). */
  showSolidVertexTorus?: boolean;
  /** Wyłącznik bryły III — hiperboloida Wheelera MC–IC (tylko bryła, nie oś). */
  showSolidMcIcHyperbola?: boolean;
  /** Wyłącznik kolorowych torusów: czerwony donat górny, niebieski dolny i mały żółty (Serce Ziemi). */
  showPolarColorDonuts?: boolean;
}

function scaleGroupOpacity(root: THREE.Object3D, scale: number): void {
  if (Math.abs(scale - 1.0) < 1e-4) return;
  root.traverse((obj: any) => {
    if (!obj?.material) return;
    const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
    mats.forEach((m: any) => {
      if (typeof m.opacity === 'number') {
        m.transparent = true;
        m.opacity = THREE.MathUtils.clamp(m.opacity * scale, 0.03, 0.95);
      }
    });
  });
}

/**
 * Buduje zsynchronizowany, koherentny układ trzech torusów i potrójnej hiperboloidy Kena Wheelera:
 * - Wszystkie powłoki wirowe (Wrzeciono i Torus Werteksu, Bańka Kerra, Potrójna + Prostopadła Hiperbola,
 *   Zewnętrzna Ergosfera φ³ oraz Pas Drogi Mlecznej) pochylają się JEDNOLICIE z `tiltQuat`,
 * - Torus Rogowy ASC–DSC (4,25 × 4,25) spoczywa przy Dysku Ziemi i jest wyraźnie widoczny,
 * - Wrzeciono Werteksu VX–AVX z równikową cytryną (4,25) pracuje dynamicznie razem z przechyłem i skrętem Coriolisa.
 */
export function buildDualHornToruses({
  threeTorusesGroup,
  diskCenterXZ,
  diskRotY,
  tiltQuat,
  horoscopeTiltQuat,
  kerrLobePhaseRad,
  kerrHelicalTwistRad,
  showDielectricSpindle,
  showOrbitRings = false,
  showMagneticDiskTorus,
  showMainAxes = false,
  showGoldenIntertropicalTorus = false,
  showGoldenPhiArchitecture = false,
  trilobeReuleauxMode = false,
  showKerrToroidBubble,
  showOuterErgosphere,
  showSpindleShell,
  showToroidalGrid = false,
  showPlanetLabels,
  turquoiseOpacityScale = 1.0,
  kerrErgoOpacityScale = 1.0,
  showSolidAscTorus = true,
  showSolidVertexTorus = true,
  showSolidMcIcHyperbola = true,
  showPolarColorDonuts = false,
}: BuildDualHornTorusesParams): void {
  void kerrLobePhaseRad;
  void showSpindleShell;
  void showPlanetLabels;
  const originXZ = new THREE.Vector3(0, 0, 0);
  const activeM3Cfg = getActiveM3Config(trilobeReuleauxMode);

  // 1) BRYŁA III (MC–IC): Zewnętrzna Bańka (24,225) + Potrójna i Prostopadła Hiperboloida Wheelera
  const renderSolidIII =
    showDielectricSpindle || showKerrToroidBubble || showOrbitRings || showMainAxes;
  if (renderSolidIII) {
    if (showDielectricSpindle || showKerrToroidBubble || showOrbitRings) {
      const kerrGroup = buildKerrTrilobeToroidAndSpindleAssembly({
        centerXZ: originXZ,
        diskCenterXZ: originXZ,
        tiltQuat,
        equatorR: R_SPINDLE_EQUATOR,
        throatR: R_SPINDLE_THROAT,
        neckY: HOURGLASS_NECK_Y,
        canopyTopY: HOURGLASS_APEX_Y,
        polarisApexY: SPINDLE_POLARIS_APEX_Y,
        flareExp: HOURGLASS_HORN_FLARE_EXP,
        openEyeR: DISK_HOLE_RADIUS,
        spindleMajorR: SPINDLE_TORUS_MAJOR_R,
        spindleTubeR: SPINDLE_TORUS_TUBE_R,
        kerrOuterEquatorR: activeM3Cfg.RT + activeM3Cfg.rT,
        m3BaseConfig: activeM3Cfg,
        kappaIn: activeM3Cfg.kappaIn,
        kappaOut: activeM3Cfg.kappaOut,
        kerrPhaseRad: diskRotY,
        kerrHelicalTwistRad,
        showDielectricSpindle,
        showChaliceCanopy: showOrbitRings,
        showKerrToroidBubble,
        showShell: false,
        showToroidalGrid,
        showPolarisLabel: false,
      });
      scaleGroupOpacity(kerrGroup, kerrErgoOpacityScale);
      threeTorusesGroup.add(kerrGroup);
    }

    if (showSolidMcIcHyperbola) {
      threeTorusesGroup.add(
        buildExactWheelerHyperboloidWithCones(
          originXZ,
          diskRotY + kerrHelicalTwistRad,
          kerrErgoOpacityScale,
          tiltQuat,
          horoscopeTiltQuat
        )
      );
    }
  } else if (showGoldenPhiArchitecture && showSolidMcIcHyperbola) {
    threeTorusesGroup.add(
      buildExactWheelerHyperboloidWithCones(
        originXZ,
        diskRotY + kerrHelicalTwistRad,
        turquoiseOpacityScale,
        tiltQuat,
        horoscopeTiltQuat
      )
    );
  }

  // 2) Zewnętrzna Ergosfera φ³ (36,01) pochylona o TEN SAM `tiltQuat` co Pas Drogi Mlecznej
  if (showOuterErgosphere) {
    const ergoGroup = buildOuterErgosphereReuleauxAssembly({
      centerXZ: originXZ,
      diskCenterXZ: originXZ,
      tiltQuat,
      kerrPhaseRad: diskRotY,
      showShell: false,
    });
    scaleGroupOpacity(ergoGroup, kerrErgoOpacityScale);
    threeTorusesGroup.add(ergoGroup);
  }

  // 3) BRYŁA I (ASC–DSC): Wyraźny Torus Rogowy (4,25 × 4,25, od bieguna 0 przez równik 4,25 do rantu 8,50)
  const renderSolidI =
    showSolidAscTorus && (showMagneticDiskTorus || showGoldenPhiArchitecture || showMainAxes);
  if (renderSolidI) {
    const hornOpScale = showMagneticDiskTorus || showGoldenPhiArchitecture
      ? turquoiseOpacityScale
      : 0.92 * turquoiseOpacityScale;
    threeTorusesGroup.add(
      buildHornTorusAssembly({
        centerXZ: originXZ,
        rotY: diskRotY,
        majorR: GREEN_TORUS_MAJOR_R,
        tubeRX: GREEN_TORUS_TUBE_R,
        tubeRY: GREEN_TORUS_TUBE_R,
        uSegs: 88,
        vSegs: 52,
        meridianCount: 24,
        parallelCount: 14,
        shellColor: 0x2dd4bf,
        gridColor: 0x2dd4bf,
        coreColor: 0x5eead4,
        shellOpacity: THREE.MathUtils.clamp(0.08 * hornOpScale, 0.02, 0.6),
        gridOpacity: THREE.MathUtils.clamp(0.46 * hornOpScale, 0.12, 0.88),
        showShell: false,
        shellMaterialMode: 'basic',
        coreStyle: 'none',
        vLineSteps: 64,
        uLineStepsFull: 108,
      })
    );
  }

  // 4) BRYŁA II (VX–AVX — Werteks = Wir): Torus Wrzecionowy ze Złotego Podziału (4,7516 × 9,0016)
  const renderSolidII =
    showSolidVertexTorus && (showMagneticDiskTorus || showGoldenPhiArchitecture || showMainAxes);
  if (renderSolidII) {
    const vxOpScale = showMagneticDiskTorus || showGoldenPhiArchitecture
      ? turquoiseOpacityScale
      : 0.82 * turquoiseOpacityScale;
    threeTorusesGroup.add(
      buildEquatorialLemonSpindleTorusAssembly(
        originXZ,
        diskRotY + kerrHelicalTwistRad,
        vxOpScale,
        tiltQuat
      )
    );
  }

  // 5) Kolorowe torusy złotego podziału (φ): czerwony donat górny, niebieski dolny i mały żółty „Serce Ziemi”
  void showGoldenIntertropicalTorus;
  void diskCenterXZ;
  if (showPolarColorDonuts) {
    const phiExtrasGroup = new THREE.Group();
    phiExtrasGroup.quaternion.copy(tiltQuat);

    const upperRedDonut = buildHornTorusAssembly({
      centerXZ: originXZ,
      rotY: diskRotY,
      majorR: PHI_POLAR_DONUT_R,
      tubeRX: PHI_POLAR_DONUT_RTUBE,
      tubeRY: PHI_POLAR_DONUT_RTUBE,
      uSegs: 76,
      vSegs: 44,
      meridianCount: 18,
      parallelCount: 10,
      shellColor: 0xf43f5e,
      gridColor: 0xfb7185,
      coreColor: 0xf43f5e,
      shellOpacity: 0.05,
      gridOpacity: THREE.MathUtils.clamp(0.24 * turquoiseOpacityScale, 0.05, 0.78),
      showShell: false,
      shellMaterialMode: 'basic',
      coreStyle: 'none',
      vLineSteps: 48,
      uLineStepsFull: 96,
    });
    upperRedDonut.position.y = PHI_POLAR_DONUT_Y;
    phiExtrasGroup.add(upperRedDonut);

    const lowerBlueDonut = buildHornTorusAssembly({
      centerXZ: originXZ,
      rotY: diskRotY,
      majorR: PHI_POLAR_DONUT_R,
      tubeRX: PHI_POLAR_DONUT_RTUBE,
      tubeRY: PHI_POLAR_DONUT_RTUBE,
      uSegs: 76,
      vSegs: 44,
      meridianCount: 18,
      parallelCount: 10,
      shellColor: 0x3b82f6,
      gridColor: 0x60a5fa,
      coreColor: 0x3b82f6,
      shellOpacity: 0.05,
      gridOpacity: THREE.MathUtils.clamp(0.24 * turquoiseOpacityScale, 0.05, 0.78),
      showShell: false,
      shellMaterialMode: 'basic',
      coreStyle: 'none',
      vLineSteps: 48,
      uLineStepsFull: 96,
    });
    lowerBlueDonut.position.y = -PHI_POLAR_DONUT_Y;
    phiExtrasGroup.add(lowerBlueDonut);

    phiExtrasGroup.add(buildSerceZiemiTropicAssembly(originXZ, diskRotY, turquoiseOpacityScale));
    threeTorusesGroup.add(phiExtrasGroup);
  }
}
