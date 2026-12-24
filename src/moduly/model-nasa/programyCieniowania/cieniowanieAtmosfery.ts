import * as THREE from 'three';
import {
  EARTH_POLAR_SCALE,
  EARTH_RADIUS_KM,
  MOON_RADIUS_KM,
  SUN_RADIUS_KM,
} from '../../../astronomia/efemerydy';

/**
 * Pełna wysokość geometryczna powłoki atmosferycznej na globie 3D w skali 1:1 (115 km):
 * obejmuje troposferę (0–12 km), stratosferę z warstwą ozonową (12–50 km),
 * mezosferę (50–87 km) oraz cienką poświatę górnej atmosfery w okolicach linii Kármána (87–115 km).
 */
export const ATMO_TOP_ALTITUDE_KM = 115.0;
export const ATMO_SHELL_RADIUS_ER = 1.0 + ATMO_TOP_ALTITUDE_KM / EARTH_RADIUS_KM;

/**
 * Wielowarstwowy program cieniujący pełnej atmosfery Ziemi w rzeczywistej skali kilometrowej (0–115 km)
 * oparty na dokładnej wysokości stycznego promienia wzroku nad spłaszczoną elipsoidą globu
 * oraz wycinaniu stożka cienia Księżyca podczas zaćmień Słońca.
 */
export function createAtmosphereShaderMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uSunPosWorld: { value: new THREE.Vector3(23455, 0, 0) },
      uMoonPosWorld: { value: new THREE.Vector3(60, 0, 0) },
      uCameraPosRelEarth: { value: new THREE.Vector3(0, 0, 3.5) },
      uSunRadiusEr: { value: SUN_RADIUS_KM / EARTH_RADIUS_KM },
      uMoonRadiusEr: { value: MOON_RADIUS_KM / EARTH_RADIUS_KM },
      uPolarScale: { value: EARTH_POLAR_SCALE },
      uEarthRadiusKm: { value: EARTH_RADIUS_KM },
      uAtmosphereIntensity: { value: 1.0 },
    },
    vertexShader: /* glsl */ `
      #include <common>
      #include <logdepthbuf_pars_vertex>
      varying vec3 vPosRelEarth;

      void main() {
        vPosRelEarth = mat3(modelMatrix) * position;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        #include <logdepthbuf_vertex>
      }
    `,
    fragmentShader: /* glsl */ `
      #include <common>
      #include <logdepthbuf_pars_fragment>
      uniform vec3 uSunPosWorld;
      uniform vec3 uMoonPosWorld;
      uniform vec3 uCameraPosRelEarth;
      uniform float uSunRadiusEr;
      uniform float uMoonRadiusEr;
      uniform float uPolarScale;
      uniform float uEarthRadiusKm;
      uniform float uAtmosphereIntensity;

      varying vec3 vPosRelEarth;

      void main() {
        #include <logdepthbuf_fragment>

        // Przejście do przestrzeni sferycznej, w której spłaszczona elipsoida Ziemi ma dokładny promień 1.0
        vec3 camSph = vec3(
          uCameraPosRelEarth.x,
          uCameraPosRelEarth.y / uPolarScale,
          uCameraPosRelEarth.z
        );
        vec3 fragSph = vec3(
          vPosRelEarth.x,
          vPosRelEarth.y / uPolarScale,
          vPosRelEarth.z
        );
        vec3 rayVec = fragSph - camSph;
        float rayLen = max(1e-6, length(rayVec));
        vec3 rayDir = rayVec / rayLen;

        // Najbliższy punkt promienia wzroku względem środka Ziemi -> rzeczywista wysokość styczna w kilometrach (0..115 km)
        float tClosest = clamp(-dot(camSph, rayDir), 0.0, rayLen);
        vec3 closestSph = camSph + rayDir * tClosest;
        float rMinEr = length(closestSph);
        float hKm = max(0.0, (rMinEr - 1.0) * uEarthRadiusKm);

        if (hKm >= 114.8) {
          discard;
        }

        // Punkt i normalna w miejscu najniższego przelotu promienia nad horyzontem globu
        vec3 tangentPosRelEarth = vec3(
          closestSph.x,
          closestSph.y * uPolarScale,
          closestSph.z
        );
        vec3 N = normalize(vec3(
          closestSph.x,
          closestSph.y / uPolarScale,
          closestSph.z
        ));

        vec3 toSun = uSunPosWorld - tangentPosRelEarth;
        float distSun = max(1e-3, length(toSun));
        vec3 L = toSun / distSun;

        vec3 toMoon = uMoonPosWorld - tangentPosRelEarth;
        float distMoon = max(1e-3, length(toMoon));
        vec3 M = toMoon / distMoon;

        float sunDot = dot(N, L);
        float dayFactor = smoothstep(-0.16, 0.22, sunDot);
        float twilightBand =
          smoothstep(-0.20, -0.01, sunDot) * (1.0 - smoothstep(0.02, 0.28, sunDot));

        // Tłumienie świecenia atmosfery w stożku cienia Księżyca podczas zaćmienia Słońca
        float shadowAtten = 1.0;
        if (sunDot > -0.18 && dot(L, M) > 0.95) {
          float rS = asin(clamp(uSunRadiusEr / distSun, 0.0, 0.99));
          float rM = asin(clamp(uMoonRadiusEr / distMoon, 0.0, 0.99));
          float sep = asin(clamp(length(cross(L, M)), 0.0, 1.0));
          if (sep < rS + rM) {
            float obs = 1.0 - smoothstep(abs(rM - rS), rS + rM, sep);
            shadowAtten = mix(1.0, 0.07, obs);
          }
        }

        // 1. Troposfera (0 – 12 km): największa gęstość, jasny błękit horyzontu oraz pomarańczowo-czerwona łuna zmierzchu
        float tropoDensity = exp(-hKm / 7.8);
        vec3 tropoDayCol = vec3(0.42, 0.74, 1.0);
        vec3 tropoSunsetCol = vec3(0.98, 0.36, 0.11);
        vec3 tropoCol = mix(tropoDayCol, tropoSunsetCol, twilightBand * 0.82);

        // 2. Stratosfera i Ozonosfera (12 – 50 km, maksimum ozonu 15 – 35 km): czysty szafirowo-turkusowy pas
        float stratoRise = smoothstep(3.0, 14.0, hKm);
        float stratoDecay = exp(-max(0.0, hKm - 14.0) / 11.2);
        float stratoDensity = stratoRise * stratoDecay;
        float ozoneBand = exp(-pow((hKm - 24.0) / 9.5, 2.0));
        vec3 stratoCol = mix(vec3(0.11, 0.44, 0.96), vec3(0.06, 0.68, 0.86), ozoneBand * 0.48);

        // 3. Mezosfera (50 – 87 km): wykładniczy zanik w głęboki indygo-granat
        float mezoDensity = smoothstep(32.0, 52.0, hKm) * exp(-max(0.0, hKm - 50.0) / 13.5) * 0.18;
        vec3 mezoCol = vec3(0.10, 0.22, 0.58);

        // 4. Mezopauza / Dolna Termosfera (87 – 110 km, okolice linii Kármána 100 km):
        // delikatna poświata wzbudzonego sodu i tlenu atomowego widoczna na zdjęciach orbitalnych
        float airglowFilament =
          exp(-pow((hKm - 95.0) / 5.2, 2.0)) * smoothstep(114.5, 103.0, hKm);
        vec3 airglowCol = mix(vec3(0.16, 0.78, 0.56), vec3(0.82, 0.64, 0.24), 0.30);

        float litLower = (tropoDensity * 0.92 + stratoDensity * 0.70 + mezoDensity) * dayFactor * shadowAtten;
        float twilightBoost = tropoDensity * twilightBand * 0.38 * shadowAtten;
        float airglowAlpha = airglowFilament * mix(0.11, 0.07, dayFactor) * shadowAtten;

        vec3 combinedRgb =
          tropoCol * (tropoDensity * 0.92 * dayFactor + twilightBoost) * shadowAtten +
          stratoCol * (stratoDensity * 0.72 * dayFactor) * shadowAtten +
          mezoCol * (mezoDensity * dayFactor) * shadowAtten +
          airglowCol * airglowAlpha;

        float outAlpha = clamp(
          (litLower + twilightBoost + airglowAlpha) * uAtmosphereIntensity,
          0.0,
          0.95
        );

        if (outAlpha < 0.002) {
          discard;
        }

        gl_FragColor = vec4(combinedRgb * uAtmosphereIntensity, outAlpha);
      }
    `,
    transparent: true,
    side: THREE.BackSide,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
}
