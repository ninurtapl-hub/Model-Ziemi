import * as THREE from 'three';
import {
  EARTH_POLAR_SCALE,
  EARTH_RADIUS_KM,
  MOON_LOLA_COM_RADIUS_KM,
  SUN_PHOTOSPHERE_IAU2015_KM,
} from '../../../astronomia/efemerydy';

/**
 * Program cieniujący globu Ziemi (IERS 2010):
 * - Domyślnie używa jednego stałego promienia Księżyca (1737,151 km) i czystej fotosfery Słońca (695 700,0 km).
 * - Opcjonalne mieszanie dwóch promieni katalogowych uruchamia się wyłącznie po jawnym włączeniu w pracowni.
 */
export function createEarthEclipseShaderMaterial(
  dayMap: THREE.Texture,
  nightAndSpecMap: THREE.Texture,
  cloudsMap: THREE.Texture
): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uDayMap: { value: dayMap },
      uNightSpecMap: { value: nightAndSpecMap },
      uCloudsMap: { value: cloudsMap },
      uSunPosWorld: { value: new THREE.Vector3(23455, 0, 0) },
      uMoonPosWorld: { value: new THREE.Vector3(60, 0, 0) },
      uCameraPosRelEarth: { value: new THREE.Vector3(0, 0, 3.5) },
      uSunRadiusEr: { value: SUN_PHOTOSPHERE_IAU2015_KM / EARTH_RADIUS_KM },
      uMoonRadiusEr: { value: MOON_LOLA_COM_RADIUS_KM / EARTH_RADIUS_KM },
      uMoonMeanRadiusEr: { value: MOON_LOLA_COM_RADIUS_KM / EARTH_RADIUS_KM },
      uDualRadiusPatch: { value: 0.0 },
      uPolarScaleSq: { value: EARTH_POLAR_SCALE * EARTH_POLAR_SCALE },
      uShowContours: { value: 1.0 },
      uShowGraticule: { value: 1.0 },
      uShowClouds: { value: 1.0 },
    },
    vertexShader: /* glsl */ `
      #include <common>
      #include <logdepthbuf_pars_vertex>
      varying vec2 vUv;
      varying vec3 vPosRelEarth;

      void main() {
        vUv = uv;
        vPosRelEarth = mat3(modelMatrix) * position;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        #include <logdepthbuf_vertex>
      }
    `,
    fragmentShader: /* glsl */ `
      #include <common>
      #include <logdepthbuf_pars_fragment>
      uniform sampler2D uDayMap;
      uniform sampler2D uNightSpecMap;
      uniform sampler2D uCloudsMap;

      uniform vec3 uSunPosWorld;
      uniform vec3 uMoonPosWorld;
      uniform vec3 uCameraPosRelEarth;
      uniform float uSunRadiusEr;
      uniform float uMoonRadiusEr;
      uniform float uMoonMeanRadiusEr;
      uniform float uDualRadiusPatch;
      uniform float uPolarScaleSq;

      uniform float uShowContours;
      uniform float uShowGraticule;
      uniform float uShowClouds;

      varying vec2 vUv;
      varying vec3 vPosRelEarth;

      float computeSolarDiskObscuration(float rS, float rM, float d) {
        if (d >= rS + rM) return 0.0;
        if (d <= abs(rM - rS)) {
          if (rM >= rS) return 1.0;
          return (rM * rM) / (rS * rS);
        }
        float rS2 = rS * rS;
        float rM2 = rM * rM;
        float cosAlpha = clamp((d * d + rS2 - rM2) / (2.0 * d * rS), -1.0, 1.0);
        float cosBeta  = clamp((d * d + rM2 - rS2) / (2.0 * d * rM), -1.0, 1.0);
        float alpha = acos(cosAlpha);
        float beta  = acos(cosBeta);
        float term = max(0.0, (-d + rS + rM) * (d + rS - rM) * (d - rS + rM) * (d + rS + rM));
        float overlapArea = rS2 * alpha + rM2 * beta - 0.5 * sqrt(term);
        float sunArea = PI * rS2;
        return clamp(overlapArea / sunArea, 0.0, 1.0);
      }

      void main() {
        #include <logdepthbuf_fragment>
        vec3 N = normalize(vec3(vPosRelEarth.x, vPosRelEarth.y / uPolarScaleSq, vPosRelEarth.z));
        vec3 toSunVec = uSunPosWorld - vPosRelEarth;
        float distToSun = length(toSunVec);
        vec3 L = toSunVec / distToSun;

        vec3 toMoonVec = uMoonPosWorld - vPosRelEarth;
        float distToMoon = length(toMoonVec);
        vec3 M = toMoonVec / distToMoon;

        vec3 dayColor = texture2D(uDayMap, vUv).rgb;
        vec3 nightSpec = texture2D(uNightSpecMap, vUv).rgb;
        float isOcean = nightSpec.r;
        float cityLightIntensity = nightSpec.g;
        float cloudAlpha = texture2D(uCloudsMap, vUv).a * uShowClouds;

        float cosZenith = dot(N, L);
        float dayFactor = smoothstep(-0.08, 0.12, cosZenith);
        float twilightBand = smoothstep(-0.12, 0.02, cosZenith) * (1.0 - smoothstep(0.02, 0.22, cosZenith));

        float obscuration = 0.0;
        bool inTotalOrAnnular = false;
        bool isTotalUmbra = false;

        if (cosZenith > -0.03 && dot(L, M) > 0.95) {
          float angularRadiusSun = asin(clamp(uSunRadiusEr / distToSun, 0.0, 0.99));
          float angularRadiusMoonUmbra = asin(clamp(uMoonRadiusEr / distToMoon, 0.0, 0.99));
          float sinSep = length(cross(L, M));
          float angularSep = asin(clamp(sinSep, 0.0, 1.0));

          float activeMoonRad = angularRadiusMoonUmbra;
          if (uDualRadiusPatch > 0.5) {
            float angularRadiusMoonPen = asin(clamp(uMoonMeanRadiusEr / distToMoon, 0.0, 0.99));
            float centralEdge = abs(angularRadiusSun - angularRadiusMoonUmbra);
            float outerEdgePen = angularRadiusSun + angularRadiusMoonPen;
            float penBlend = clamp((angularSep - centralEdge) / max(1e-6, outerEdgePen - centralEdge), 0.0, 1.0);
            activeMoonRad = mix(angularRadiusMoonUmbra, angularRadiusMoonPen, penBlend);
          }
          obscuration = computeSolarDiskObscuration(angularRadiusSun, activeMoonRad, angularSep);

          if (angularRadiusMoonUmbra >= angularRadiusSun && angularSep <= (angularRadiusMoonUmbra - angularRadiusSun)) {
            inTotalOrAnnular = true;
            isTotalUmbra = true;
          } else if (angularRadiusMoonUmbra < angularRadiusSun && angularSep <= (angularRadiusSun - angularRadiusMoonUmbra)) {
            inTotalOrAnnular = true;
            isTotalUmbra = false;
          }
        }

        vec3 V = normalize(uCameraPosRelEarth - vPosRelEarth);
        vec3 H = normalize(L + V);
        float specBase = pow(max(0.0, dot(N, H)), 48.0);
        float spec = specBase * isOcean * (1.0 - cloudAlpha * 0.85) * dayFactor * (1.0 - obscuration);

        vec3 surfaceDay = mix(dayColor, vec3(0.95, 0.97, 1.0), cloudAlpha * 0.65);
        float diffuse = max(0.06, cosZenith);
        vec3 litDay = surfaceDay * (0.18 + 0.88 * diffuse) + vec3(0.45, 0.65, 0.85) * spec * 0.45;

        litDay += vec3(0.55, 0.22, 0.06) * twilightBand * 0.45 * (1.0 - obscuration * 0.8);

        vec3 nightBase = dayColor * 0.055 + vec3(0.01, 0.02, 0.045);
        vec3 cityColor = vec3(1.0, 0.78, 0.38) * cityLightIntensity * (1.0 - cloudAlpha * 0.6) * 0.95;
        vec3 finalColor = mix(nightBase + cityColor, litDay, dayFactor);

        if (obscuration > 0.0001) {
          float shadowDarkening = mix(1.0, 0.06, pow(obscuration, 1.35));
          finalColor *= shadowDarkening;

          if (obscuration > 0.75 && !inTotalOrAnnular) {
            float rimFactor = smoothstep(0.75, 0.99, obscuration);
            finalColor = mix(finalColor, finalColor * vec3(0.85, 0.75, 1.05) + vec3(0.04, 0.02, 0.01), rimFactor * 0.5);
          }

          if (inTotalOrAnnular) {
            if (isTotalUmbra) {
              finalColor = mix(finalColor, vec3(0.008, 0.006, 0.014), 0.92);
            } else {
              finalColor = mix(finalColor, vec3(0.09, 0.04, 0.01), 0.78);
            }
          }

          if (uShowContours > 0.5) {
            float outerEdge = smoothstep(0.001, 0.006, obscuration) * (1.0 - smoothstep(0.006, 0.014, obscuration));
            finalColor = mix(finalColor, vec3(0.02, 0.71, 0.83), outerEdge * 0.85);

            float scaledObs = obscuration * 5.0;
            float frac = abs(fract(scaledObs + 0.5) - 0.5);
            float contourLine = 1.0 - smoothstep(0.0, 0.028, frac);
            if (obscuration > 0.05 && obscuration < 0.96) {
              finalColor = mix(finalColor, vec3(0.02, 0.71, 0.83), contourLine * 0.55);
            }

            float angularRadiusSun = asin(clamp(uSunRadiusEr / distToSun, 0.0, 0.99));
            float angularRadiusMoon = asin(clamp(uMoonRadiusEr / distToMoon, 0.0, 0.99));
            float angularSep = asin(clamp(length(cross(L, M)), 0.0, 1.0));
            float centralLim = abs(angularRadiusMoon - angularRadiusSun);
            float distFromCentralEdge = abs(angularSep - centralLim) / max(0.0001, angularRadiusSun);
            float umbraRing = 1.0 - smoothstep(0.0, 0.035, distFromCentralEdge);
            vec3 ringTint = isTotalUmbra ? vec3(0.98, 0.62, 0.04) : vec3(0.95, 0.35, 0.25);
            finalColor = mix(finalColor, ringTint, umbraRing * 0.95);
          }
        }

        if (uShowGraticule > 0.5) {
          float latDeg = (vUv.y - 0.5) * 180.0;
          float lonDeg = (vUv.x - 0.5) * 360.0;

          float latGrid = abs(fract(latDeg / 15.0 + 0.5) - 0.5) * 15.0;
          float lonGrid = abs(fract(lonDeg / 15.0 + 0.5) - 0.5) * 15.0;
          float gridMask = (1.0 - smoothstep(0.0, 0.22, latGrid)) + (1.0 - smoothstep(0.0, 0.22, lonGrid));
          finalColor = mix(finalColor, vec3(0.38, 0.55, 0.72), clamp(gridMask, 0.0, 1.0) * 0.16);

          float eqMask = 1.0 - smoothstep(0.0, 0.28, abs(latDeg));
          float pmMask = 1.0 - smoothstep(0.0, 0.28, abs(lonDeg));
          finalColor = mix(finalColor, vec3(0.06, 0.72, 0.83), max(eqMask, pmMask) * 0.32);
        }

        gl_FragColor = vec4(finalColor, 1.0);
      }
    `,
  });
}
