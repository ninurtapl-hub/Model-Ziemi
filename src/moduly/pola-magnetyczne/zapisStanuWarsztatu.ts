/**
 * Bezpieczny odczyt i zapis bieżącego układu stołu laboratoryjnego w pamięci przeglądarki,
 * chroniący ułożone magnesy, aktywną zakładkę i ustawienia optyki przed wyzerowaniem przy odświeżeniu okna.
 */

export const STORAGE_KEYS = {
  app: 'maglab_state_v1_app',
  ferrocell: 'maglab_state_v1_ferrocell',
  orbitals3d: 'maglab_state_v1_orbitals3d',
  vortexBox3d: 'maglab_state_v1_vortex_box_3d',
  laserBench: 'maglab_state_v1_laser_bench',
  prismCaustics: 'maglab_state_v1_prism_caustics',
  ribbedGlass: 'maglab_state_v1_ribbed_glass',
} as const;

export function loadPersistedState<T>(key: string): Partial<T> | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed === 'object') {
      return parsed as Partial<T>;
    }
    return null;
  } catch {
    return null;
  }
}

export function savePersistedState<T>(key: string, value: T): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Pomijamy błędy przekroczenia limitu lub zablokowanego magazynu w trybie prywatnym
  }
}
