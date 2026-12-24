import * as THREE from 'three';
import { CelestialPosition } from '../../typy/astrologia';
import { computeFortunaSpiritColumn3D } from '../../narzedzia/obliczeniaBadawczeNieba';
import {
  CustomGeometryStorageState,
  computeCustomWheelGeometry,
} from '../../narzedzia/wlasnaGeometriaKola';
import {
  SUB_CORE_BASE_RADIUS,
  SUB_CORE_EPS3,
  buildHermiteStreamlinePoints,
} from '../../narzedzia/silnikFalPoddyskowych';
import { PlanetsAndOrbitsBuildResult } from './budujPlanetyIOrbity';
import {
  AST_PLANE_Y,
  ClickablePlanetEntry,
  Disk3DFrame,
  ccwVecXZ,
  createArrowHead,
  createCompactNameSprite,
  createVolumetricChord,
  getCCWAngle,
} from './wspolneDysku3D';

export interface BuildFortunaAndCustomChordsParams {
  astrolabeGroup: THREE.Group;
  frame: Disk3DFrame;
  positions: CelestialPosition[];
  selectedPlanetId: string | null;
  showIntersectionConstruction: boolean;
  showFourthPoint: boolean;
  showSubDiskBeam: boolean;
  showPlanetLabels: boolean;
  customGeometry?: CustomGeometryStorageState;
  planetsResult: PlanetsAndOrbitsBuildResult;
  clickablePlanets: ClickablePlanetEntry[];
}

/**
 * Buduje konstrukcję cięciw Fortuny (⊗) i Punktu Ducha (⦶), pionowy wał fazowy,
 * nitki sprzężenia Hermite'a oraz własne połączenia cięciwowe użytkownika z customGeometry.
 */
export function buildFortunaAndCustomChords({
  astrolabeGroup,
  frame,
  positions,
  selectedPlanetId,
  showIntersectionConstruction,
  showFourthPoint,
  showSubDiskBeam,
  showPlanetLabels,
  customGeometry,
  planetsResult,
  clickablePlanets,
}: BuildFortunaAndCustomChordsParams): void {
  const { ascLonVal, zInnerRadius, horoscopeTiltQuat } = frame;
  const invHoroscopeTiltQuat = horoscopeTiltQuat.clone().invert();
  const {
    sunPosData,
    sunCenterXZ,
    moonWorldPos,
    lilithWorldPos,
    selenaWorldPos,
    subCoreCenter,
    lunarPhaseRadForEngine,
  } = planetsResult;

  const fortEntry = positions.find((p) => p.id === 'Fortuna');
  const moonEntry = positions.find((p) => p.id === 'Moon');

  if (showIntersectionConstruction && fortEntry) {
    const tiltedFortGroup = new THREE.Group();
    tiltedFortGroup.quaternion.copy(horoscopeTiltQuat);
    astrolabeGroup.add(tiltedFortGroup);

    const isFortSelected = selectedPlanetId === 'Fortuna';
    const isSpiritSelected = selectedPlanetId === 'Spirit';
    const renderFourth = showFourthPoint || isFortSelected || isSpiritSelected;
    const renderCouplingThreads = showSubDiskBeam || isFortSelected || isSpiritSelected;

    // Wysokość płaszczyzny cięciw nieznacznie ponad płaszczyzną kołyszącego się Koła Horoskopu w (0, 0, 0)
    const fortDialY = AST_PLANE_Y + 0.068;
    const hubFortOrigin = new THREE.Vector3(0, fortDialY, 0);
    const col = computeFortunaSpiritColumn3D(
      ascLonVal,
      sunPosData?.lon ?? 0,
      moonEntry?.lon ?? 0,
      zInnerRadius,
      fortDialY
    );

    // Subtelne rzutowanie Słońca i Księżyca z przestrzeni na współosiowe Koło Horoskopu w (0, 0, 0)
    const sunInTiltedLocal = sunCenterXZ.clone().applyQuaternion(invHoroscopeTiltQuat);
    const sunDropDash = new THREE.Line(
      new THREE.BufferGeometry().setFromPoints([sunInTiltedLocal, col.sunDial]),
      new THREE.LineDashedMaterial({
        color: 0xfacc15,
        dashSize: 0.24,
        gapSize: 0.18,
        transparent: true,
        opacity: 0.4,
      })
    );
    sunDropDash.computeLineDistances();

    const sunRadDash = new THREE.Line(
      new THREE.BufferGeometry().setFromPoints([hubFortOrigin, col.sunDial]),
      new THREE.LineDashedMaterial({
        color: 0xfacc15,
        dashSize: 0.2,
        gapSize: 0.16,
        transparent: true,
        opacity: 0.34,
      })
    );
    sunRadDash.computeLineDistances();
    tiltedFortGroup.add(sunDropDash, sunRadDash);

    const moonInTiltedLocal = moonWorldPos
      ? moonWorldPos.clone().applyQuaternion(invHoroscopeTiltQuat)
      : null;

    if (moonInTiltedLocal) {
      const moonDropDash = new THREE.Line(
        new THREE.BufferGeometry().setFromPoints([moonInTiltedLocal, col.moonDial]),
        new THREE.LineDashedMaterial({
          color: 0x93c5fd,
          dashSize: 0.24,
          gapSize: 0.18,
          transparent: true,
          opacity: 0.42,
        })
      );
      moonDropDash.computeLineDistances();

      const moonRadDash = new THREE.Line(
        new THREE.BufferGeometry().setFromPoints([hubFortOrigin, col.moonDial]),
        new THREE.LineDashedMaterial({
          color: 0x93c5fd,
          dashSize: 0.2,
          gapSize: 0.16,
          transparent: true,
          opacity: 0.34,
        })
      );
      moonRadDash.computeLineDistances();
      tiltedFortGroup.add(moonDropDash, moonRadDash);
    }

    // Kotwice brzegowe na pochylonym Kole Horoskopu
    const rimPins: { pt: THREE.Vector3; colHex: number }[] = [
      { pt: col.sunDial, colHex: 0xfacc15 },
      { pt: col.moonDial, colHex: 0x93c5fd },
      { pt: col.ascDial, colHex: 0x38bdf8 },
      { pt: col.fortDial, colHex: isFortSelected ? 0x5eead4 : 0x10b981 },
    ];
    if (renderFourth) {
      rimPins.push({
        pt: col.spiritDial,
        colHex: isSpiritSelected ? 0xf0abfc : 0xd946ef,
      });
    }
    rimPins.forEach(({ pt, colHex }) => {
      const dialPin = new THREE.Mesh(
        new THREE.SphereGeometry(0.052, 14, 14),
        new THREE.MeshBasicMaterial({ color: colHex })
      );
      dialPin.position.copy(pt);
      tiltedFortGroup.add(dialPin);
    });

    // Cienkie turkusowe cięciwy Fortuny (⊗) na płaszczyźnie pochylonego horoskopu
    const [fp1, fp2, fq1, fq2] = col.activeFortunaChords;
    const thinChordRadius = 0.011;
    const fortChordOpacity = isFortSelected ? 0.88 : 0.52;
    if (fp1.distanceToSquared(fp2) > 1e-5) {
      tiltedFortGroup.add(
        createVolumetricChord(fp1, fp2, thinChordRadius, 0x2dd4bf, fortChordOpacity)
      );
    }
    if (fq1.distanceToSquared(fq2) > 1e-5) {
      tiltedFortGroup.add(
        createVolumetricChord(fq1, fq2, thinChordRadius, 0x5eead4, fortChordOpacity)
      );
    }

    // Przerywana oś symetrii Fortuny
    const fSymRad = getCCWAngle(col.fortunaSymAxisLonDeg);
    const fSymDash = new THREE.Line(
      new THREE.BufferGeometry().setFromPoints([
        ccwVecXZ(zInnerRadius, fSymRad + Math.PI, fortDialY),
        ccwVecXZ(zInnerRadius, fSymRad, fortDialY),
      ]),
      new THREE.LineDashedMaterial({
        color: 0x99f6e4,
        dashSize: 0.22,
        gapSize: 0.18,
        transparent: true,
        opacity: 0.34,
      })
    );
    fSymDash.computeLineDistances();
    tiltedFortGroup.add(fSymDash);

    // Węzeł zakotwiczenia w punkcie przecięcia turkusowych cięciw + pionowa linia spadku do dolnego oczka Fortuny (⊗)
    const fortCrossNode = new THREE.Mesh(
      new THREE.SphereGeometry(0.044, 14, 14),
      new THREE.MeshBasicMaterial({ color: 0x5eead4 })
    );
    fortCrossNode.position.copy(col.fortunaEye2D);
    tiltedFortGroup.add(fortCrossNode);

    if (col.verticalJumpUnits > 0.02) {
      const fortPlumbDash = new THREE.Line(
        new THREE.BufferGeometry().setFromPoints([col.fortunaEye2D, col.fortunaLower3D]),
        new THREE.LineDashedMaterial({
          color: 0x5eead4,
          dashSize: 0.15,
          gapSize: 0.11,
          transparent: true,
          opacity: 0.84,
        })
      );
      fortPlumbDash.computeLineDistances();

      const fortPlumbXray = new THREE.Line(
        new THREE.BufferGeometry().setFromPoints([col.fortunaEye2D, col.fortunaLower3D]),
        new THREE.LineDashedMaterial({
          color: 0x5eead4,
          dashSize: 0.15,
          gapSize: 0.11,
          transparent: true,
          opacity: 0.38,
          depthTest: false,
          depthWrite: false,
        })
      );
      fortPlumbXray.computeLineDistances();
      fortPlumbXray.renderOrder = 14;
      tiltedFortGroup.add(fortPlumbDash, fortPlumbXray);
    }

    // Cienkie fioletowe cięciwy Punktu Ducha (⦶), wznios (+Y) oraz poziomy mostek rzutowy
    if (renderFourth) {
      const [sp1, sp2, sq1, sq2] = col.activeSpiritChords;
      const spiritChordOpacity = isSpiritSelected ? 0.88 : 0.5;
      if (sp1.distanceToSquared(sp2) > 1e-5) {
        tiltedFortGroup.add(
          createVolumetricChord(sp1, sp2, thinChordRadius, 0xd946ef, spiritChordOpacity)
        );
      }
      if (sq1.distanceToSquared(sq2) > 1e-5) {
        tiltedFortGroup.add(
          createVolumetricChord(sq1, sq2, thinChordRadius, 0xe879f9, spiritChordOpacity)
        );
      }

      const sSymRad = getCCWAngle(col.spiritSymAxisLonDeg);
      const sSymDash = new THREE.Line(
        new THREE.BufferGeometry().setFromPoints([
          ccwVecXZ(zInnerRadius, sSymRad + Math.PI, fortDialY),
          ccwVecXZ(zInnerRadius, sSymRad, fortDialY),
        ]),
        new THREE.LineDashedMaterial({
          color: 0xf5d0fe,
          dashSize: 0.22,
          gapSize: 0.18,
          transparent: true,
          opacity: 0.34,
        })
      );
      sSymDash.computeLineDistances();
      tiltedFortGroup.add(sSymDash);

      const spiritCrossNode = new THREE.Mesh(
        new THREE.SphereGeometry(0.044, 14, 14),
        new THREE.MeshBasicMaterial({ color: 0xf0abfc })
      );
      spiritCrossNode.position.copy(col.spiritEye2D);
      tiltedFortGroup.add(spiritCrossNode);

      if (col.verticalJumpUnits > 0.02) {
        const spiritPlumbDash = new THREE.Line(
          new THREE.BufferGeometry().setFromPoints([col.spiritEye2D, col.spiritUpper3D]),
          new THREE.LineDashedMaterial({
            color: 0xe879f9,
            dashSize: 0.15,
            gapSize: 0.11,
            transparent: true,
            opacity: 0.86,
          })
        );
        spiritPlumbDash.computeLineDistances();
        tiltedFortGroup.add(spiritPlumbDash);
      }

      if (col.fortunaEye2D.distanceToSquared(col.spiritEye2D) > 1e-5) {
        const planarBridgeDash = new THREE.Line(
          new THREE.BufferGeometry().setFromPoints([col.fortunaEye2D, col.spiritEye2D]),
          new THREE.LineDashedMaterial({
            color: 0xfde047,
            dashSize: 0.14,
            gapSize: 0.12,
            transparent: true,
            opacity: 0.56,
          })
        );
        planarBridgeDash.computeLineDistances();
        tiltedFortGroup.add(planarBridgeDash);
      }
    }

    // Środek mostka fazowego na płaszczyźnie pochylonego horoskopu
    const phaseMidpointMesh = new THREE.Mesh(
      new THREE.SphereGeometry(0.092, 20, 20),
      new THREE.MeshStandardMaterial({
        color: 0xfef08a,
        emissive: 0xfacc15,
        emissiveIntensity: 0.82,
        metalness: 0.32,
        roughness: 0.28,
      })
    );
    phaseMidpointMesh.position.copy(col.phaseBridgeMidpointWorld);

    const phaseMidpointRing = new THREE.Mesh(
      new THREE.RingGeometry(0.12, 0.168, 36).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({
        color: 0xfde047,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.9,
        depthWrite: false,
      })
    );
    phaseMidpointRing.position
      .copy(col.phaseBridgeMidpointWorld)
      .add(new THREE.Vector3(0, 0.005, 0));
    tiltedFortGroup.add(phaseMidpointMesh, phaseMidpointRing);

    // Oś skoku fazy synodycznej (±2,125 jedn.)
    const colTopPt = renderFourth ? col.spiritUpper3D : col.phaseBridgeMidpointWorld;
    if (col.fortunaLower3D.distanceToSquared(colTopPt) > 1e-5) {
      tiltedFortGroup.add(
        createVolumetricChord(col.fortunaLower3D, colTopPt, 0.022, 0xfacc15, 0.94)
      );
      const lowerShaftXray = new THREE.Line(
        new THREE.BufferGeometry().setFromPoints([
          col.phaseBridgeMidpointWorld,
          col.fortunaLower3D,
        ]),
        new THREE.LineBasicMaterial({
          color: 0xfde047,
          transparent: true,
          opacity: 0.38,
          depthTest: false,
          depthWrite: false,
        })
      );
      lowerShaftXray.renderOrder = 14;
      tiltedFortGroup.add(lowerShaftXray);
    }

    // Strzałki kierunkowe wzdłuż osi skoku fazy synodycznej
    if (col.verticalJumpUnits > 0.12) {
      const rawShaftVec = colTopPt.clone().sub(col.fortunaLower3D);
      const shaftDir =
        rawShaftVec.lengthSq() > 1e-6
          ? rawShaftVec.normalize().multiplyScalar(col.isWaxingPhase ? 1 : -1)
          : new THREE.Vector3(0, col.isWaxingPhase ? 1 : -1, 0);
      const lowerArrowPos = col.phaseBridgeMidpointWorld
        .clone()
        .lerp(col.fortunaLower3D, 0.52);
      tiltedFortGroup.add(
        createArrowHead(lowerArrowPos, shaftDir, 0.058, 0.22, 0xfef08a, 0.94)
      );
      if (renderFourth) {
        const upperArrowPos = col.phaseBridgeMidpointWorld
          .clone()
          .lerp(col.spiritUpper3D, 0.52);
        tiltedFortGroup.add(
          createArrowHead(upperArrowPos, shaftDir, 0.058, 0.22, 0xfef08a, 0.94)
        );
      }
    }

    // Dolne turkusowe oczko Fortuny (⊗)
    const fortLowerGroup = new THREE.Group();
    fortLowerGroup.position.copy(col.fortunaLower3D);
    const fortLowerSphere = new THREE.Mesh(
      new THREE.SphereGeometry(0.084, 18, 18),
      new THREE.MeshStandardMaterial({
        color: 0x2dd4bf,
        emissive: 0x0d9488,
        emissiveIntensity: isFortSelected ? 1.05 : 0.76,
        metalness: 0.38,
        roughness: 0.28,
      })
    );
    const fortLowerCollar = new THREE.Mesh(
      new THREE.TorusGeometry(0.145, 0.022, 12, 36).rotateX(Math.PI / 2),
      new THREE.MeshBasicMaterial({
        color: 0x5eead4,
        transparent: true,
        opacity: 0.92,
      })
    );
    const fortLowerXrayRing = new THREE.Mesh(
      new THREE.RingGeometry(0.125, 0.165, 32).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({
        color: 0x5eead4,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: isFortSelected ? 0.65 : 0.42,
        depthTest: false,
        depthWrite: false,
      })
    );
    fortLowerXrayRing.renderOrder = 15;
    fortLowerGroup.add(fortLowerSphere, fortLowerCollar, fortLowerXrayRing);
    if (showPlanetLabels && col.verticalJumpUnits > 0.06) {
      const fEyeLbl = createCompactNameSprite('⊗ OCZKO FORTUNY', '#5eead4');
      fEyeLbl.position.set(0, -0.34, 0);
      fEyeLbl.scale.multiplyScalar(0.74);
      fortLowerGroup.add(fEyeLbl);
    }
    tiltedFortGroup.add(fortLowerGroup);
    clickablePlanets.push({ id: 'Fortuna', mesh: fortLowerSphere });

    // Górne fioletowe oczko Punktu Ducha (⦶)
    if (renderFourth) {
      const spiritUpperGroup = new THREE.Group();
      spiritUpperGroup.position.copy(col.spiritUpper3D);
      const spiritUpperSphere = new THREE.Mesh(
        new THREE.SphereGeometry(0.084, 18, 18),
        new THREE.MeshStandardMaterial({
          color: 0xd946ef,
          emissive: 0xa21caf,
          emissiveIntensity: isSpiritSelected ? 1.05 : 0.76,
          metalness: 0.38,
          roughness: 0.28,
        })
      );
      const spiritUpperCollar = new THREE.Mesh(
        new THREE.TorusGeometry(0.145, 0.022, 12, 36).rotateX(Math.PI / 2),
        new THREE.MeshBasicMaterial({
          color: 0xf0abfc,
          transparent: true,
          opacity: 0.92,
        })
      );
      spiritUpperGroup.add(spiritUpperSphere, spiritUpperCollar);
      if (showPlanetLabels && col.verticalJumpUnits > 0.06) {
        const sEyeLbl = createCompactNameSprite('⦶ PUNKT DUCHA', '#f0abfc');
        sEyeLbl.position.set(0, 0.34, 0);
        sEyeLbl.scale.multiplyScalar(0.74);
        spiritUpperGroup.add(sEyeLbl);
      }
      tiltedFortGroup.add(spiritUpperGroup);
      clickablePlanets.push({ id: 'Spirit', mesh: spiritUpperSphere });
    }

    // Gładkie nitki sprzężenia Hermite'a C^∞ ze świata poddyskowego do pochylonego oczka
    if (renderCouplingThreads) {
      if (lilithWorldPos && selenaWorldPos) {
        const coreTopSocketLocal = subCoreCenter
          .clone()
          .add(new THREE.Vector3(0, SUB_CORE_BASE_RADIUS + SUB_CORE_EPS3, 0))
          .applyQuaternion(invHoroscopeTiltQuat);
        const lowerHermitePts = buildHermiteStreamlinePoints(
          col.fortunaLower3D,
          coreTopSocketLocal,
          new THREE.Vector3(0, -1, 0),
          new THREE.Vector3(0, -1, 0),
          lunarPhaseRadForEngine,
          36,
          0.82,
          0.045
        );
        const lowerThread = new THREE.Line(
          new THREE.BufferGeometry().setFromPoints(lowerHermitePts),
          new THREE.LineDashedMaterial({
            color: 0x5eead4,
            dashSize: 0.22,
            gapSize: 0.16,
            transparent: true,
            opacity: 0.84,
          })
        );
        lowerThread.computeLineDistances();
        const lowerThreadXray = new THREE.Line(
          new THREE.BufferGeometry().setFromPoints(lowerHermitePts),
          new THREE.LineDashedMaterial({
            color: 0x5eead4,
            dashSize: 0.22,
            gapSize: 0.16,
            transparent: true,
            opacity: 0.38,
            depthTest: false,
            depthWrite: false,
          })
        );
        lowerThreadXray.computeLineDistances();
        lowerThreadXray.renderOrder = 13;
        tiltedFortGroup.add(lowerThread, lowerThreadXray);
      }

      if (renderFourth && moonInTiltedLocal) {
        const upperThread = new THREE.Line(
          new THREE.BufferGeometry().setFromPoints([col.spiritUpper3D, moonInTiltedLocal]),
          new THREE.LineDashedMaterial({
            color: 0xe879f9,
            dashSize: 0.22,
            gapSize: 0.16,
            transparent: true,
            opacity: 0.78,
          })
        );
        upperThread.computeLineDistances();
        tiltedFortGroup.add(upperThread);
      }
    }
  }

  // Własne połączenia punktów (cięciwy, oczka przecięć, osie symetrii i mostek S) na współosiowym Kole Horoskopu
  if (customGeometry && customGeometry.chords.length > 0) {
    const customGeoComputed = computeCustomWheelGeometry(
      customGeometry.chords,
      customGeometry.visibleGroups,
      positions
    );
    if (customGeoComputed.resolvedChords.length > 0) {
      const tiltedCustomGroup = new THREE.Group();
      tiltedCustomGroup.quaternion.copy(horoscopeTiltQuat);
      astrolabeGroup.add(tiltedCustomGroup);

      const customDialY = AST_PLANE_Y + 0.074;
      const ptOn3DRim = (lonDeg: number): THREE.Vector3 =>
        ccwVecXZ(zInnerRadius, getCCWAngle(lonDeg), customDialY);

      // 1) Przerywane osie symetrii przez centrum dla oczek przecięć
      if (customGeometry.showSymmetryAxes && customGeoComputed.intersections.length > 0) {
        for (const it of customGeoComputed.intersections) {
          const symRad = getCCWAngle(it.lonDeg);
          const symLine = new THREE.Line(
            new THREE.BufferGeometry().setFromPoints([
              ccwVecXZ(zInnerRadius, symRad + Math.PI, customDialY),
              ccwVecXZ(zInnerRadius, symRad, customDialY),
            ]),
            new THREE.LineDashedMaterial({
              color: new THREE.Color(it.color),
              dashSize: 0.22,
              gapSize: 0.18,
              transparent: true,
              opacity: 0.44,
            })
          );
          symLine.computeLineDistances();
          tiltedCustomGroup.add(symLine);
        }
      }

      // 2) Cięciwy użytkownika rozpięte na obręczy pochylonego koła Horoskopu
      for (const rc of customGeoComputed.resolvedChords) {
        const pFrom = ptOn3DRim(rc.fromLon);
        const pTo = ptOn3DRim(rc.toLon);
        if (pFrom.distanceToSquared(pTo) > 1e-5) {
          tiltedCustomGroup.add(
            createVolumetricChord(
              pFrom,
              pTo,
              0.014,
              new THREE.Color(rc.groupMeta.color),
              0.86
            )
          );
        }
        for (const rimPt of [pFrom, pTo]) {
          const pin = new THREE.Mesh(
            new THREE.SphereGeometry(0.056, 12, 12),
            new THREE.MeshBasicMaterial({ color: new THREE.Color(rc.groupMeta.glowColor) })
          );
          pin.position.copy(rimPt);
          tiltedCustomGroup.add(pin);
        }
      }

      // 3) Oczka przecięć cięciw (P1, P2, ...)
      const eye3DPts: THREE.Vector3[] = [];
      for (const it of customGeoComputed.intersections) {
        const p1 = ptOn3DRim(it.chord1.fromLon);
        const p2 = ptOn3DRim(it.chord1.toLon);
        const eyePt = p1.clone().lerp(p2, it.t);
        eye3DPts.push(eyePt);

        if (customGeometry.showIntersections) {
          const eyeSphere = new THREE.Mesh(
            new THREE.SphereGeometry(0.076, 16, 16),
            new THREE.MeshStandardMaterial({
              color: new THREE.Color(it.color),
              emissive: new THREE.Color(it.color),
              emissiveIntensity: 0.8,
              metalness: 0.35,
              roughness: 0.28,
            })
          );
          eyeSphere.position.copy(eyePt);

          const eyeRing = new THREE.Mesh(
            new THREE.RingGeometry(0.11, 0.15, 32).rotateX(-Math.PI / 2),
            new THREE.MeshBasicMaterial({
              color: new THREE.Color(it.color),
              side: THREE.DoubleSide,
              transparent: true,
              opacity: 0.9,
              depthWrite: false,
            })
          );
          eyeRing.position.copy(eyePt).add(new THREE.Vector3(0, 0.004, 0));
          tiltedCustomGroup.add(eyeSphere, eyeRing);
        }
      }

      // 4) Mostek równowagi i punkt środkowy S między oczkami
      if (customGeometry.showEyeletBridge && eye3DPts.length >= 2) {
        const bridgeLine = new THREE.Line(
          new THREE.BufferGeometry().setFromPoints(
            eye3DPts.length === 2 ? eye3DPts : [...eye3DPts, eye3DPts[0]]
          ),
          new THREE.LineDashedMaterial({
            color: 0xfde047,
            dashSize: 0.16,
            gapSize: 0.12,
            transparent: true,
            opacity: 0.85,
          })
        );
        bridgeLine.computeLineDistances();
        tiltedCustomGroup.add(bridgeLine);

        const midPt = new THREE.Vector3();
        for (const ep of eye3DPts) midPt.add(ep);
        midPt.divideScalar(eye3DPts.length);

        const sBall = new THREE.Mesh(
          new THREE.SphereGeometry(0.088, 18, 18),
          new THREE.MeshStandardMaterial({
            color: 0xfef08a,
            emissive: 0xfacc15,
            emissiveIntensity: 0.85,
            metalness: 0.32,
            roughness: 0.28,
          })
        );
        sBall.position.copy(midPt);
        tiltedCustomGroup.add(sBall);
      }
    }
  }
}
