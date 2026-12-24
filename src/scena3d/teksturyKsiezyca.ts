import * as THREE from 'three';

export interface MoonTextureBundle {
  albedoMap: THREE.Texture;
  normalMap: THREE.Texture;
  demMap: THREE.Texture;
}

/**
 * Ładuje lokalny zestaw oficjalnych map Księżyca NASA LRO (SVS CGI Moon Kit 4720):
 * 1) albedoMap: fotograficzna mozaika globalna LROC WAC 4096×2048 (środek 0° w Sinus Medii)
 * 2) normalMap: mapa normalnych w przestrzeni stycznej 4096×2048 policzona z 16-bitowej altimetrii laserowej LOLA LDEM (16 px/°)
 * 3) demMap: znormalizowana mapa wysokości LOLA 2048×1024 (-9,2 km do +10,8 km względem sfery 1737,4 km) do rzeźby bryły 3D.
 */
export function createMoonTextures(
  maxAnisotropy = 8,
  onTextureUpdated?: () => void
): MoonTextureBundle {
  const loader = new THREE.TextureLoader();

  const configureTex = (tex: THREE.Texture, isColor: boolean) => {
    tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.ClampToEdgeWrapping;
    tex.anisotropy = maxAnisotropy;
    tex.minFilter = THREE.LinearMipmapLinearFilter;
    tex.magFilter = THREE.LinearFilter;
    tex.generateMipmaps = true;
    tex.needsUpdate = true;
    return tex;
  };

  const basePath = `${import.meta.env.BASE_URL || '/'}textures/`;

  const albedoMap = configureTex(
    loader.load(`${basePath}moon_lroc_4k.jpg`, () => onTextureUpdated?.()),
    true
  );

  const normalMap = configureTex(
    loader.load(`${basePath}moon_lola_normal_4k.jpg`, () => onTextureUpdated?.()),
    false
  );

  const demMap = configureTex(
    loader.load(`${basePath}moon_lola_dem_2k.png`, () => onTextureUpdated?.()),
    false
  );
  demMap.generateMipmaps = false;
  demMap.minFilter = THREE.LinearFilter;

  return {
    albedoMap,
    normalMap,
    demMap,
  };
}
