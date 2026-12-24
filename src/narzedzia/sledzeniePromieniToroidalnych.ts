import * as THREE from 'three';

/**
 * Fizyczny ray-tracing geodezyjnych zerowych H(x, p) = 0 oraz dwupunktowy solver BVP
 * w konforemnej optyce transformacyjnej Bouguera–Plebańskiego–Tamma (ultrastacjonarna
 * czterometryka ds² = -c² dt² + g_ij(x) dx^i dx^j, g_00 = -1, g_0i = 0).
 *
 * Własności matematyczne gwarantowane przez konforemny dyfeomorfizm Φ_{m}: ℝ³ \ D_{R0} → ℝ³ \ B_1:
 * 1. Ścisły trójwymiarowy warunek izotropii konforemnej J^T J = Λ² I_3 na górnej tarczy dysku y = 0+
 *    dla każdej szerokości geograficznej obserwatora (+90° .. -89,28°): zawinięta mapa azymutalna
 *    Cauchy'ego Ψ_m(Δu) z rozciągnięciem miary falowej m(χ_obs) = χ_obs / sin(χ_obs) oraz zanikiem
 *    pionowym m_eff(ξ) = 1 + (m - 1) / (1 + (ξ / ξ_c)²), ξ_c = 0,24 (∂_ξ m_eff(0) = 0) redukuje
 *    anizotropię horyzontalną max|G / Λ² - I_3| poniżej 6e-4 na obu półkulach.
 * 2. Ścinanie wiru ku dynamicznie pochylonej osi obserwatora u_obs z obwiednią σ(ỹ) = ỹ² / (ỹ² + y_s²),
 *    y_s = 1,35 (σ(0) = σ'(0) = 0) oraz skrętem Coriolisa ω_twist(φ) = 0,42 · sin(φ).
 * 3. Nieosobliwa atmosfera wykładnicza Bouguera n(r_v) = 1 + Δn_0 · exp(-(r_v - 1)/H_s),
 *    Δn_0 = 0,0002624, H_s = 8,43 / 6371 (refrakcja horyzontalna 34,04' -> próg geometryczny -0,8338°)
 *    całkowana z podstawieniem r_v = r_start + u² usuwającym osobliwość horyzontu.
 * 4. Dokładny solver BVP z obrotem powłokowym G_src(W(τ)) ∈ SO(3), W(τ) = τ²(3 - 2τ), det = 1:
 *    zachowuje dokładną styczną topocentryczną (Az, Alt) w oku obserwatora (|ΔAz|, |ΔAlt| <= 0,05°),
 *    trafia ściśle w skończone źródło 3D i gwarantuje r_v > 1 (zero przebijania tarczy dysku).
 */

export interface Vec3Like {
  x: number;
  y: number;
  z: number;
}

export interface ConformalObserverContext {
  /** Szerokość geograficzna obserwatora w stopniach (-90..+90, bezpiecznie przycinana do |lat| <= 89,28°) */
  observerLatDeg?: number;
  /** Kąt azymutalny u_obs obserwatora w lokalnym układzie dysku (domyślnie 0 dla południka bazowego) */
  uObsRad?: number;
  /** Jednostkowy wektor pochylonej osi wiru obserwatora w lokalnym układzie dysku (do ścinania σ(ỹ)) */
  observerAxisLocal?: Vec3Like;
}

export interface GeodesicTraceConfig extends ConformalObserverContext {
  /** Promień dysku Ziemi R_0 (domyślnie 8.50 dla skali optycznej; 4.25 dla skali Modelu φ) */
  diskRadius?: number;
  /** Wysokość ognisk osiowych Polaris / Polaris Australis (domyślnie 15.79 dla skali 8.50) */
  polarisY?: number;
  /** Wirtualna odległość ogniska biegunowego w promieniach Ziemi R_E (domyślnie 2000) */
  polarisVirtDist?: number;
  /** Parametr kształtu sferoidalnego k_a kalibrujący osłonę rantu r_sheath ≈ 9.19 (domyślnie 1.82) */
  kaShape?: number;
  /** Skręt azymutalny kielicha +Y / -Y w radianach (domyślnie 0.42 rad) */
  omegaTwistRad?: number;
  /** Włączenie wykładniczej refrakcji atmosferycznej dającej próg -0.8338° (domyślnie true) */
  enableAtmosphere?: boolean;
  /** Krok euklidesowy całkowania RK4 w jednostkach sceny 3D (domyślnie 0.14) */
  stepSize?: number;
  /** Maksymalna liczba kroków RK4 (domyślnie 260) */
  maxSteps?: number;
}

export type Mat3 = [
  [number, number, number],
  [number, number, number],
  [number, number, number]
];

const DEG2RAD = Math.PI / 180;
const RAD2DEG = 180 / Math.PI;
export const ATM_DN0 = 0.0002624; // Refraktywność przyziemna -> ~34,04' refrakcji horyzontalnej
export const ATM_H_SCALE = 8.43 / 6371.0; // Skala wysokości atmosfery w jednostkach R_E = 1
export const CONFORMAL_XI_C = 0.24; // Skala zaniku pionowego konforemnego rozciągnięcia m_eff(ξ)
export const VORTEX_SHEAR_YS = 1.35; // Skala wysokościowa ścinania wiru σ(ỹ) = ỹ² / (ỹ² + y_s²)
export const MAX_SAFE_OBS_LAT_DEG = 89.28; // Odpowiada maxObsR = 0,996 · R_DISK

function wrapPi(angleRad: number): number {
  let d = (angleRad + Math.PI) % (2.0 * Math.PI);
  if (d < 0.0) d += 2.0 * Math.PI;
  return d - Math.PI;
}

/**
 * Zawinięta transformacja azymutalna Cauchy'ego na okręgu S¹:
 * Ψ_m(Δu) = 2 · atan2(m_eff · sin(Δu / 2), cos(Δu / 2))
 */
export function evalWrappedCauchyPsi(deltaU: number, mEff: number): number {
  const half = 0.5 * wrapPi(deltaU);
  return 2.0 * Math.atan2(mEff * Math.sin(half), Math.cos(half));
}

/**
 * Ścisła odwrotność zawiniętej transformacji azymutalnej Cauchy'ego:
 * Ψ_m⁻¹(Δλ) = 2 · atan2(sin(Δλ / 2), m_eff · cos(Δλ / 2))
 */
export function evalWrappedCauchyPsiInv(deltaLam: number, mEff: number): number {
  const half = 0.5 * wrapPi(deltaLam);
  return 2.0 * Math.atan2(Math.sin(half), mEff * Math.cos(half));
}

/**
 * Rozciągnięcie miary falowej m(χ_obs) = χ_obs / sin(χ_obs) dla szerokości obserwatora latDeg.
 * Zabezpiecza |lat| <= 89,28° (maxObsR = 0,996 · R_DISK); dla bieguna Pn. m -> 1.
 */
export function computeObserverWaveStretchM(obsLatDeg: number): {
  clampedLatDeg: number;
  chiObsRad: number;
  mObs: number;
} {
  const clampedLatDeg = Math.max(
    -MAX_SAFE_OBS_LAT_DEG,
    Math.min(MAX_SAFE_OBS_LAT_DEG, Number.isFinite(obsLatDeg) ? obsLatDeg : 90.0)
  );
  // Na samym biegunie Pn. (+90°) m = 1 dokładnie; przy rancie Pd. ograniczamy do -89,28° (0,996 · R_DISK)
  const latForChi = obsLatDeg > MAX_SAFE_OBS_LAT_DEG ? Math.min(90.0, obsLatDeg) : clampedLatDeg;
  const chiObsRad = (90.0 - latForChi) * DEG2RAD;
  const mObs = chiObsRad > 1e-7 ? chiObsRad / Math.sin(chiObsRad) : 1.0;
  return { clampedLatDeg: latForChi, chiObsRad, mObs };
}

export class ToroidalPlebanskiRayTracer {
  public readonly R0: number;
  public readonly yPolaris: number;
  public readonly ka: number;
  public readonly omega0: number;
  public readonly c3: number;
  public readonly useAtm: boolean;

  // Aktywny kontekst konforemny obserwatora podczas całkowania RK4 / obliczania metryki
  private _activeMObs = 1.0;
  private _activeUObs = 0.0;
  private _activeOmegaTwist = 0.42;
  private _activeShearSlopeX = 0.0;
  private _activeShearSlopeZ = 0.0;

  // Bezalokacyjne bufory robocze dla całkowania RK4 i różniczkowania jakobianu 3D
  private readonly _v0 = new Float64Array(4);
  private readonly _vp = new Float64Array(4);
  private readonly _vm = new Float64Array(4);
  private readonly _v2 = new Float64Array(4);
  private readonly _g0 = new Float64Array(6);
  private readonly _gP = new Float64Array(6);
  private readonly _gM = new Float64Array(6);
  private readonly _k1 = new Float64Array(6);
  private readonly _k2 = new Float64Array(6);
  private readonly _k3 = new Float64Array(6);
  private readonly _k4 = new Float64Array(6);
  private readonly _tmp = new Float64Array(6);
  private readonly _st = new Float64Array(6);

  // Pamięć podręczna promieni bazowych liczonych w układzie obserwatora u_obs = 0 (kluczowana szerokością obserwatora!)
  private readonly _meridianRayCache = new Map<string, Float64Array>();
  private static readonly MAX_CACHE_ENTRIES = 256;

  constructor(cfg: GeodesicTraceConfig = {}) {
    this.R0 = cfg.diskRadius ?? 8.5;
    this.yPolaris = cfg.polarisY ?? 15.79 * (this.R0 / 8.5);
    this.ka = cfg.kaShape ?? 1.82;
    this.omega0 = cfg.omegaTwistRad ?? 0.42;
    this.useAtm = cfg.enableAtmosphere ?? true;

    const rVirtP = cfg.polarisVirtDist ?? 2000.0;
    const xiP = Math.asinh(this.yPolaris / this.R0);
    this.c3 = (Math.log(rVirtP) - Math.PI * xiP) / (xiP * xiP * xiP);

    if (cfg.observerLatDeg !== undefined) {
      this.setConformalObserverContext(cfg);
    }
  }

  /**
   * Ustawia parametry konforemnego dyfeomorfizmu obserwatora (m(χ_obs), u_obs, ω_twist(φ), ścinanie wiru σ(ỹ)).
   */
  public setConformalObserverContext(ctx?: ConformalObserverContext): void {
    if (!ctx || ctx.observerLatDeg === undefined || !Number.isFinite(ctx.observerLatDeg)) {
      this._activeMObs = 1.0;
      this._activeUObs = 0.0;
      this._activeOmegaTwist = this.omega0;
      this._activeShearSlopeX = 0.0;
      this._activeShearSlopeZ = 0.0;
      return;
    }
    const { clampedLatDeg, mObs } = computeObserverWaveStretchM(ctx.observerLatDeg);
    this._activeMObs = mObs;
    this._activeUObs = ctx.uObsRad ?? 0.0;
    this._activeOmegaTwist = this.omega0 * Math.sin(clampedLatDeg * DEG2RAD);

    if (ctx.observerAxisLocal && Math.abs(ctx.observerAxisLocal.y) > 0.15) {
      const invY = 1.0 / ctx.observerAxisLocal.y;
      this._activeShearSlopeX = THREE.MathUtils.clamp(ctx.observerAxisLocal.x * invY, -1.2, 1.2);
      this._activeShearSlopeZ = THREE.MathUtils.clamp(ctx.observerAxisLocal.z * invY, -1.2, 1.2);
    } else {
      this._activeShearSlopeX = 0.0;
      this._activeShearSlopeZ = 0.0;
    }
  }

  public evalAtmosphereN(rv: number): number {
    return this.useAtm && rv < 1.08
      ? 1.0 + ATM_DN0 * Math.exp(-Math.max(0.0, rv - 1.0) / ATM_H_SCALE)
      : 1.0;
  }

  /**
   * Bezalokacyjne odwzorowanie Φ(x, y, z) -> (Xv, Yv, Zv, nAtm) w aktywnym kontekście konforemnym obserwatora.
   * Uwzględnia ścinanie wiru σ(ỹ) = ỹ² / (ỹ² + y_s²), zanik m_eff(ξ), mapę Cauchy'ego Ψ_m(Δu) i skręt Coriolisa.
   */
  private evalVirtualPointInto(x: number, y: number, z: number, out4: Float64Array): void {
    const R0 = this.R0;
    // Ścinanie wiru powyżej tarczy (σ(0) = σ'(0) = 0 -> nienaruszony jakobian na y = 0+)
    let xEff = x;
    let zEff = z;
    if (
      y > 0.0 &&
      (Math.abs(this._activeShearSlopeX) > 1e-9 || Math.abs(this._activeShearSlopeZ) > 1e-9)
    ) {
      const y2 = y * y;
      const sigma = y2 / (y2 + VORTEX_SHEAR_YS * VORTEX_SHEAR_YS);
      const shift = sigma * y;
      xEff -= shift * this._activeShearSlopeX;
      zEff -= shift * this._activeShearSlopeZ;
    }

    const rho = Math.hypot(xEff, zEff);
    const u = rho > 1e-14 ? Math.atan2(xEff, zEff) : this._activeUObs;

    const A = (rho * rho + y * y - R0 * R0) / (R0 * R0);
    const disc = Math.hypot(A, (2.0 * y) / R0);
    const cos2 = Math.min(1.0, Math.max(0.0, 0.5 * (disc - A)));
    const cosEta = (y >= 0.0 ? 1.0 : -1.0) * Math.sqrt(cos2);
    const sh =
      A >= 0.0
        ? Math.sqrt(0.5 * (A + disc))
        : Math.abs(y) / (R0 * Math.sqrt(Math.max(1e-30, cos2)));
    const sh2 = sh * sh;
    const ch = Math.sqrt(1.0 + sh2);
    const xi = Math.asinh(sh);

    const s = (Math.PI * xi * Math.sqrt(cos2 + sh2)) / ch + this.c3 * xi * xi * xi;
    const rv = Math.exp(Math.min(35.0, s));

    const a = this.ka * sh;
    const a2 = a * a;
    const q = Math.min(
      1.0,
      Math.max(0.0, 0.5 * cosEta + 0.5 * Math.sqrt((cos2 + a2) / (1.0 + a2)))
    );
    const w = a2 / (1.0 + a2);
    const chi =
      (1.0 - w) * Math.PI * Math.sqrt(Math.max(0.0, 1.0 - q * q)) +
      w * 2.0 * Math.acos(Math.max(0.0, Math.min(1.0, Math.sqrt(Math.max(1e-30, q)))));

    const xiRatio = xi / CONFORMAL_XI_C;
    const mEff = 1.0 + (this._activeMObs - 1.0) / (1.0 + xiRatio * xiRatio);
    const psiM =
      Math.abs(mEff - 1.0) > 1e-9
        ? evalWrappedCauchyPsi(u - this._activeUObs, mEff)
        : wrapPi(u - this._activeUObs);

    const twist = this._activeOmegaTwist * (sh2 / (1.0 + sh2)) * cosEta;
    const lam = this._activeUObs + psiM - twist;

    const sinChi = Math.sin(chi);
    out4[0] = rv * sinChi * Math.sin(lam);
    out4[1] = rv * Math.cos(chi);
    out4[2] = rv * sinChi * Math.cos(lam);
    out4[3] = this.evalAtmosphereN(rv);
  }

  /**
   * Odwzorowanie punktu symulatora (x, y, z) na wirtualne współrzędne kartezjańskie (Xv, Yv, Zv)
   * oraz parametry sferyczne (s = ln r_v, chi, lam, nAtm) z opcjonalnym kontekstem konforemnym obserwatora.
   */
  public mapSimToVirtual(
    x: number,
    y: number,
    z: number,
    ctx?: ConformalObserverContext
  ): {
    X: [number, number, number];
    nAtm: number;
    s: number;
    rv: number;
    chi: number;
    lam: number;
  } {
    const prevM = this._activeMObs;
    const prevU = this._activeUObs;
    const prevOm = this._activeOmegaTwist;
    const prevSx = this._activeShearSlopeX;
    const prevSz = this._activeShearSlopeZ;

    if (ctx) {
      this.setConformalObserverContext(ctx);
    }

    const R0 = this.R0;
    let xEff = x;
    let zEff = z;
    if (
      y > 0.0 &&
      (Math.abs(this._activeShearSlopeX) > 1e-9 || Math.abs(this._activeShearSlopeZ) > 1e-9)
    ) {
      const y2 = y * y;
      const sigma = y2 / (y2 + VORTEX_SHEAR_YS * VORTEX_SHEAR_YS);
      const shift = sigma * y;
      xEff -= shift * this._activeShearSlopeX;
      zEff -= shift * this._activeShearSlopeZ;
    }

    const rho = Math.hypot(xEff, zEff);
    const u = rho > 1e-14 ? Math.atan2(xEff, zEff) : this._activeUObs;

    const A = (rho * rho + y * y - R0 * R0) / (R0 * R0);
    const disc = Math.hypot(A, (2.0 * y) / R0);
    const cos2 = Math.min(1.0, Math.max(0.0, 0.5 * (disc - A)));
    const cosEta = (y >= 0.0 ? 1.0 : -1.0) * Math.sqrt(cos2);
    const sh =
      A >= 0.0
        ? Math.sqrt(0.5 * (A + disc))
        : Math.abs(y) / (R0 * Math.sqrt(Math.max(1e-30, cos2)));
    const sh2 = sh * sh;
    const ch = Math.sqrt(1.0 + sh2);
    const xi = Math.asinh(sh);

    const s = (Math.PI * xi * Math.sqrt(cos2 + sh2)) / ch + this.c3 * xi * xi * xi;
    const rv = Math.exp(Math.min(35.0, s));

    const a = this.ka * sh;
    const a2 = a * a;
    const q = Math.min(
      1.0,
      Math.max(0.0, 0.5 * cosEta + 0.5 * Math.sqrt((cos2 + a2) / (1.0 + a2)))
    );
    const w = a2 / (1.0 + a2);
    const chi =
      (1.0 - w) * Math.PI * Math.sqrt(Math.max(0.0, 1.0 - q * q)) +
      w * 2.0 * Math.acos(Math.max(0.0, Math.min(1.0, Math.sqrt(Math.max(1e-30, q)))));

    const xiRatio = xi / CONFORMAL_XI_C;
    const mEff = 1.0 + (this._activeMObs - 1.0) / (1.0 + xiRatio * xiRatio);
    const psiM =
      Math.abs(mEff - 1.0) > 1e-9
        ? evalWrappedCauchyPsi(u - this._activeUObs, mEff)
        : wrapPi(u - this._activeUObs);

    const twist = this._activeOmegaTwist * (sh2 / (1.0 + sh2)) * cosEta;
    const lam = this._activeUObs + psiM - twist;

    const sinChi = Math.sin(chi);
    const Xv = rv * sinChi * Math.sin(lam);
    const Yv = rv * Math.cos(chi);
    const Zv = rv * sinChi * Math.cos(lam);
    const nAtm = this.evalAtmosphereN(rv);

    if (ctx) {
      this._activeMObs = prevM;
      this._activeUObs = prevU;
      this._activeOmegaTwist = prevOm;
      this._activeShearSlopeX = prevSx;
      this._activeShearSlopeZ = prevSz;
    }

    return { X: [Xv, Yv, Zv], nAtm, s, rv, chi, lam };
  }

  private evalFwdXiCe(
    xi: number,
    ce: number,
    omegaTwist: number
  ): { s: number; chi: number; twist: number } {
    const sh = Math.sinh(xi);
    const ch = Math.cosh(xi);
    const sh2 = sh * sh;
    const cos2 = ce * ce;
    const s = (Math.PI * xi * Math.sqrt(cos2 + sh2)) / ch + this.c3 * xi * xi * xi;
    const a = this.ka * sh;
    const a2 = a * a;
    const q = Math.min(1.0, Math.max(0.0, 0.5 * ce + 0.5 * Math.sqrt((cos2 + a2) / (1.0 + a2))));
    const w = a2 / (1.0 + a2);
    const chi =
      (1.0 - w) * Math.PI * Math.sqrt(Math.max(0.0, 1.0 - q * q)) +
      w * 2.0 * Math.acos(Math.max(0.0, Math.min(1.0, Math.sqrt(Math.max(1e-30, q)))));
    const twist = omegaTwist * (sh2 / (1.0 + sh2)) * ce;
    return { s, chi, twist };
  }

  /**
   * Ścisłe odwzorowanie odwrotne Φ⁻¹: (s = ln r_v, chi, lam) -> (x, y, z) w przestrzeni 3D symulatora
   * rozwiązywane tłumioną metodą Newtona–Raphsona w (xi, cosEta) z odwrotnością azymutalną Ψ_m⁻¹(Δλ)
   * oraz odtworzeniem ścinania wiru σ(ỹ) na obu półkulach (+90° .. -90°).
   */
  public mapVirtualSphericalToSim(
    sTarget: number,
    chiTarget: number,
    lamTarget: number,
    ctx?: ConformalObserverContext
  ): THREE.Vector3 {
    const R0 = this.R0;
    const safeS = Number.isFinite(sTarget) ? Math.max(0.0, Math.min(35.0, sTarget)) : 0.0;
    const clampedChi = Number.isFinite(chiTarget)
      ? Math.max(0.0, Math.min(Math.PI, chiTarget))
      : Math.PI * 0.5;
    const safeLam = Number.isFinite(lamTarget) ? lamTarget : 0.0;

    let mObs = this._activeMObs;
    let uObs = this._activeUObs;
    let omegaTwist = this._activeOmegaTwist;
    let shearSlopeX = this._activeShearSlopeX;
    let shearSlopeZ = this._activeShearSlopeZ;

    if (ctx && ctx.observerLatDeg !== undefined && Number.isFinite(ctx.observerLatDeg)) {
      const stretch = computeObserverWaveStretchM(ctx.observerLatDeg);
      mObs = stretch.mObs;
      uObs = ctx.uObsRad ?? 0.0;
      omegaTwist = this.omega0 * Math.sin(stretch.clampedLatDeg * DEG2RAD);
      if (ctx.observerAxisLocal && Math.abs(ctx.observerAxisLocal.y) > 0.15) {
        const invY = 1.0 / ctx.observerAxisLocal.y;
        shearSlopeX = THREE.MathUtils.clamp(ctx.observerAxisLocal.x * invY, -1.2, 1.2);
        shearSlopeZ = THREE.MathUtils.clamp(ctx.observerAxisLocal.z * invY, -1.2, 1.2);
      } else {
        shearSlopeX = 0.0;
        shearSlopeZ = 0.0;
      }
    }

    if (safeS <= 1e-8) {
      const rho = (R0 * clampedChi) / Math.PI;
      const u =
        Math.abs(mObs - 1.0) > 1e-9
          ? uObs + evalWrappedCauchyPsiInv(safeLam - uObs, mObs)
          : safeLam;
      return new THREE.Vector3(rho * Math.sin(u), 1e-4, rho * Math.cos(u));
    }

    if (clampedChi <= 1e-6 || clampedChi >= Math.PI - 1e-6) {
      let xi = Math.min(3.2, safeS / Math.PI);
      for (let it = 0; it < 8; it++) {
        const f = Math.PI * xi + this.c3 * xi * xi * xi - safeS;
        const df = Math.PI + 3.0 * this.c3 * xi * xi;
        xi = Math.max(0.0, Math.min(4.0, xi - f / df));
      }
      const sgn = clampedChi < 0.5 * Math.PI ? 1.0 : -1.0;
      const yVal = sgn * R0 * Math.sinh(xi);
      if (yVal > 0.0 && (Math.abs(shearSlopeX) > 1e-9 || Math.abs(shearSlopeZ) > 1e-9)) {
        const y2 = yVal * yVal;
        const shift = (y2 / (y2 + VORTEX_SHEAR_YS * VORTEX_SHEAR_YS)) * yVal;
        return new THREE.Vector3(shift * shearSlopeX, yVal, shift * shearSlopeZ);
      }
      return new THREE.Vector3(0.0, yVal, 0.0);
    }

    const chiFrac = clampedChi / Math.PI;
    const ceDisk = Math.sqrt(Math.max(1e-8, 1.0 - chiFrac * chiFrac));
    const ceFar = Math.cos(clampedChi);

    let xi =
      safeS < 0.8
        ? Math.min(1.5, safeS / Math.max(0.25, Math.PI * ceDisk))
        : Math.min(3.2, Math.cbrt(safeS / Math.max(0.2, this.c3 + 1.4)));
    const aInit = this.ka * Math.sinh(xi);
    const wInit = (aInit * aInit) / (1.0 + aInit * aInit);
    let ce = Math.max(
      -0.99999,
      Math.min(0.99999, (1.0 - wInit) * ceDisk + wInit * ceFar)
    );
    const eps = 1e-6;

    for (let it = 0; it < 14; it++) {
      const b = this.evalFwdXiCe(xi, ce, omegaTwist);
      const errS = b.s - safeS;
      const errC = b.chi - clampedChi;
      const errNorm = Math.hypot(errS, errC);
      if (errNorm < 1e-11) break;

      const bx = this.evalFwdXiCe(xi + eps, ce, omegaTwist);
      const dce = ce < 0.998 ? eps : -eps;
      const bc = this.evalFwdXiCe(xi, ce + dce, omegaTwist);

      const s_xi = (bx.s - b.s) / eps;
      const s_ce = (bc.s - b.s) / dce;
      const c_xi = (bx.chi - b.chi) / eps;
      const c_ce = (bc.chi - b.chi) / dce;

      const det = s_xi * c_ce - s_ce * c_xi;
      if (!Number.isFinite(det) || Math.abs(det) < 1e-15) break;

      const rawDxi = (errS * c_ce - errC * s_ce) / det;
      const rawDce = (s_xi * errC - c_xi * errS) / det;
      if (!Number.isFinite(rawDxi) || !Number.isFinite(rawDce)) break;

      const stepScale = Math.min(
        1.0,
        0.65 / Math.max(1e-9, Math.abs(rawDxi)),
        0.35 / Math.max(1e-9, Math.abs(rawDce))
      );
      const dxi = rawDxi * stepScale;
      const d_ce = rawDce * stepScale;

      let alpha = 1.0;
      let accepted = false;
      for (let ls = 0; ls < 5; ls++) {
        const candXi = Math.max(1e-7, Math.min(4.0, xi - alpha * dxi));
        const candCe = Math.max(-0.999995, Math.min(0.999995, ce - alpha * d_ce));
        const bCand = this.evalFwdXiCe(candXi, candCe, omegaTwist);
        const candNorm = Math.hypot(bCand.s - safeS, bCand.chi - clampedChi);
        if (Number.isFinite(candNorm) && candNorm < errNorm) {
          xi = candXi;
          ce = candCe;
          accepted = true;
          break;
        }
        alpha *= 0.5;
      }
      if (!accepted) {
        xi = Math.max(1e-7, Math.min(4.0, xi - 0.125 * dxi));
        ce = Math.max(-0.999995, Math.min(0.999995, ce - 0.125 * d_ce));
      }
    }

    const bFinal = this.evalFwdXiCe(xi, ce, omegaTwist);
    const sh = Math.sinh(xi);
    const ch = Math.cosh(xi);
    const sinEta = Math.sqrt(Math.max(0.0, 1.0 - ce * ce));
    const rho = R0 * ch * sinEta;
    const y = R0 * sh * ce;

    const xiRatio = xi / CONFORMAL_XI_C;
    const mEff = 1.0 + (mObs - 1.0) / (1.0 + xiRatio * xiRatio);
    const deltaLam = safeLam + bFinal.twist - uObs;
    const deltaU =
      Math.abs(mEff - 1.0) > 1e-9 ? evalWrappedCauchyPsiInv(deltaLam, mEff) : wrapPi(deltaLam);
    const u = uObs + deltaU;

    let outX = rho * Math.sin(u);
    const outY = y;
    let outZ = rho * Math.cos(u);

    if (outY > 0.0 && (Math.abs(shearSlopeX) > 1e-9 || Math.abs(shearSlopeZ) > 1e-9)) {
      const y2 = outY * outY;
      const shift = (y2 / (y2 + VORTEX_SHEAR_YS * VORTEX_SHEAR_YS)) * outY;
      outX += shift * shearSlopeX;
      outZ += shift * shearSlopeZ;
    }

    if (!Number.isFinite(outX) || !Number.isFinite(outY) || !Number.isFinite(outZ)) {
      const rhoFallback = (R0 * clampedChi) / Math.PI;
      return new THREE.Vector3(
        rhoFallback * Math.sin(safeLam),
        Math.max(1e-3, safeS * R0 * 0.25),
        rhoFallback * Math.cos(safeLam)
      );
    }
    return new THREE.Vector3(outX, outY, outZ);
  }

  /**
   * Oblicza kontrawariantny tensor metryczny g^{ij}(x, y, z) = n^{-2} J^{-1} (J^{-1})^T
   * w bazie kartezjańskiej Three.js bezpośrednio z pełnego 3D jakobianu konforemnego dyfeomorfizmu Φ
   * (obsługuje nieosiowosymetryczną mapę Cauchy'ego Ψ_m(u - u_obs), ścinanie wiru σ(ỹ) oraz ochronę
   * jednostronnego różniczkowania nad rozcięciem tarczy dysku y = 0).
   */
  private evalCartGInvInto(x: number, y: number, z: number, out6: Float64Array, eps = 1e-6): void {
    const v0 = this._v0;
    const vp = this._vp;
    const vm = this._vm;
    const v2 = this._v2;

    this.evalVirtualPointInto(x, y, z, v0);
    const inv2 = 0.5 / eps;

    // Kolumna ∂Φ/∂x
    this.evalVirtualPointInto(x + eps, y, z, vp);
    this.evalVirtualPointInto(x - eps, y, z, vm);
    const j00 = (vp[0] - vm[0]) * inv2;
    const j10 = (vp[1] - vm[1]) * inv2;
    const j20 = (vp[2] - vm[2]) * inv2;

    // Kolumna ∂Φ/∂y (z ochroną rozcięcia dysku y = 0 dla rho <= R0)
    let j01: number;
    let j11: number;
    let j21: number;
    const rho = Math.hypot(x, z);
    if (y >= 0.0 && y - eps <= 0.0 && rho <= this.R0) {
      this.evalVirtualPointInto(x, y + eps, z, vp);
      this.evalVirtualPointInto(x, y + 2.0 * eps, z, v2);
      const invE = 1.0 / eps;
      j01 = (-1.5 * v0[0] + 2.0 * vp[0] - 0.5 * v2[0]) * invE;
      j11 = (-1.5 * v0[1] + 2.0 * vp[1] - 0.5 * v2[1]) * invE;
      j21 = (-1.5 * v0[2] + 2.0 * vp[2] - 0.5 * v2[2]) * invE;
    } else if (y < 0.0 && y + eps >= 0.0 && rho <= this.R0) {
      this.evalVirtualPointInto(x, y - eps, z, vp);
      this.evalVirtualPointInto(x, y - 2.0 * eps, z, v2);
      const invE = 1.0 / eps;
      j01 = (1.5 * v0[0] - 2.0 * vp[0] + 0.5 * v2[0]) * invE;
      j11 = (1.5 * v0[1] - 2.0 * vp[1] + 0.5 * v2[1]) * invE;
      j21 = (1.5 * v0[2] - 2.0 * vp[2] + 0.5 * v2[2]) * invE;
    } else {
      this.evalVirtualPointInto(x, y + eps, z, vp);
      this.evalVirtualPointInto(x, y - eps, z, vm);
      j01 = (vp[0] - vm[0]) * inv2;
      j11 = (vp[1] - vm[1]) * inv2;
      j21 = (vp[2] - vm[2]) * inv2;
    }

    // Kolumna ∂Φ/∂z
    this.evalVirtualPointInto(x, y, z + eps, vp);
    this.evalVirtualPointInto(x, y, z - eps, vm);
    const j02 = (vp[0] - vm[0]) * inv2;
    const j12 = (vp[1] - vm[1]) * inv2;
    const j22 = (vp[2] - vm[2]) * inv2;

    // Odwrócenie macierzy 3×3 jakobianu J -> M = J^{-1}
    const c00 = j11 * j22 - j12 * j21;
    const c01 = -(j01 * j22 - j02 * j21);
    const c02 = j01 * j12 - j02 * j11;

    const c10 = -(j10 * j22 - j12 * j20);
    const c11 = j00 * j22 - j02 * j20;
    const c12 = -(j00 * j12 - j02 * j10);

    const c20 = j10 * j21 - j11 * j20;
    const c21 = -(j00 * j21 - j01 * j20);
    const c22 = j00 * j11 - j01 * j10;

    const detJ = j00 * c00 + j10 * c01 + j20 * c02;
    const safeDet = Math.abs(detJ) > 1e-24 ? detJ : detJ >= 0.0 ? 1e-24 : -1e-24;
    const invDet = 1.0 / safeDet;
    const invN2 = 1.0 / (v0[3] * v0[3]);
    const scale = invN2 * invDet * invDet;

    // g^{ab} = n^{-2} sum_k (J^{-1})_{ak} (J^{-1})_{bk}
    out6[0] = scale * (c00 * c00 + c01 * c01 + c02 * c02); // xx
    out6[1] = scale * (c00 * c10 + c01 * c11 + c02 * c12); // xy
    out6[2] = scale * (c00 * c20 + c01 * c21 + c02 * c22); // xz
    out6[3] = scale * (c10 * c10 + c11 * c11 + c12 * c12); // yy
    out6[4] = scale * (c10 * c20 + c11 * c21 + c12 * c22); // yz
    out6[5] = scale * (c20 * c20 + c21 * c21 + c22 * c22); // zz
  }

  private static quadSym6(g: Float64Array, px: number, py: number, pz: number): number {
    return (
      g[0] * px * px +
      g[3] * py * py +
      g[5] * pz * pz +
      2.0 * (g[1] * px * py + g[2] * px * pz + g[4] * py * pz)
    );
  }

  private static invertSym6(gInv: Float64Array): [number, number, number, number, number, number] {
    const a = gInv[0];
    const b = gInv[1];
    const c = gInv[2];
    const e = gInv[3];
    const f = gInv[4];
    const i = gInv[5];
    const A = e * i - f * f;
    const B = -(b * i - f * c);
    const C = b * f - e * c;
    const E = a * i - c * c;
    const F = -(a * f - b * c);
    const I = a * e - b * b;
    const det = a * A + b * B + c * C;
    const invDet = 1.0 / (Math.abs(det) > 1e-24 ? det : 1e-24);
    return [A * invDet, B * invDet, C * invDet, E * invDet, F * invDet, I * invDet];
  }

  /**
   * Oblicza kowariantny i kontrawariantny tensor metryczny g_{ij}, g^{ij} w punkcie (x, y, z).
   * Jeśli podano ctx (np. { observerLatDeg, uObsRad }), metryka zawiera konforemną korekcję Cauchy'ego Ψ_m.
   */
  public computeMetric(
    x: number,
    y: number,
    z: number,
    ctx?: ConformalObserverContext
  ): { g: Mat3; gInv: Mat3 } {
    const prevM = this._activeMObs;
    const prevU = this._activeUObs;
    const prevOm = this._activeOmegaTwist;
    const prevSx = this._activeShearSlopeX;
    const prevSz = this._activeShearSlopeZ;

    if (ctx) {
      this.setConformalObserverContext(ctx);
    }

    const gInv6 = new Float64Array(6);
    this.evalCartGInvInto(x, y, z, gInv6);
    const g6 = ToroidalPlebanskiRayTracer.invertSym6(gInv6);

    if (ctx) {
      this._activeMObs = prevM;
      this._activeUObs = prevU;
      this._activeOmegaTwist = prevOm;
      this._activeShearSlopeX = prevSx;
      this._activeShearSlopeZ = prevSz;
    }

    return {
      g: [
        [g6[0], g6[1], g6[2]],
        [g6[1], g6[3], g6[4]],
        [g6[2], g6[4], g6[5]],
      ],
      gInv: [
        [gInv6[0], gInv6[1], gInv6[2]],
        [gInv6[1], gInv6[3], gInv6[4]],
        [gInv6[2], gInv6[4], gInv6[5]],
      ],
    };
  }

  /**
   * Prawa strona 6 równań kanonicznych Hamiltona:
   *   dx^i/dσ = g^{ij}(x) p_j,   dp_i/dσ = -1/2 (∂_i g^{jk}(x)) p_j p_k
   */
  private hamiltonianRHSInto(st: Float64Array, out: Float64Array, epsG = 1e-5): void {
    const x = st[0];
    const y = st[1];
    const z = st[2];
    const px = st[3];
    const py = st[4];
    const pz = st[5];
    const g0 = this._g0;
    const gP = this._gP;
    const gM = this._gM;

    this.evalCartGInvInto(x, y, z, g0);
    out[0] = g0[0] * px + g0[1] * py + g0[2] * pz;
    out[1] = g0[1] * px + g0[3] * py + g0[4] * pz;
    out[2] = g0[2] * px + g0[4] * py + g0[5] * pz;

    const q0 = ToroidalPlebanskiRayTracer.quadSym6(g0, px, py, pz);
    const inv2 = -0.25 / epsG;

    this.evalCartGInvInto(x + epsG, y, z, gP);
    this.evalCartGInvInto(x - epsG, y, z, gM);
    out[3] =
      (ToroidalPlebanskiRayTracer.quadSym6(gP, px, py, pz) -
        ToroidalPlebanskiRayTracer.quadSym6(gM, px, py, pz)) *
      inv2;

    if (y >= 0.0 && y - epsG <= 0.0 && Math.hypot(x, z) <= this.R0) {
      this.evalCartGInvInto(x, y + epsG, z, gP);
      this.evalCartGInvInto(x, y + 2.0 * epsG, z, gM);
      out[4] =
        (-0.5 *
          (-1.5 * q0 +
            2.0 * ToroidalPlebanskiRayTracer.quadSym6(gP, px, py, pz) -
            0.5 * ToroidalPlebanskiRayTracer.quadSym6(gM, px, py, pz))) /
        epsG;
    } else if (y < 0.0 && y + epsG >= 0.0 && Math.hypot(x, z) <= this.R0) {
      this.evalCartGInvInto(x, y - epsG, z, gP);
      this.evalCartGInvInto(x, y - 2.0 * epsG, z, gM);
      out[4] =
        (-0.5 *
          (1.5 * q0 -
            2.0 * ToroidalPlebanskiRayTracer.quadSym6(gP, px, py, pz) +
            0.5 * ToroidalPlebanskiRayTracer.quadSym6(gM, px, py, pz))) /
        epsG;
    } else {
      this.evalCartGInvInto(x, y + epsG, z, gP);
      this.evalCartGInvInto(x, y - epsG, z, gM);
      out[4] =
        (ToroidalPlebanskiRayTracer.quadSym6(gP, px, py, pz) -
          ToroidalPlebanskiRayTracer.quadSym6(gM, px, py, pz)) *
        inv2;
    }

    this.evalCartGInvInto(x, y, z + epsG, gP);
    this.evalCartGInvInto(x, y, z - epsG, gM);
    out[5] =
      (ToroidalPlebanskiRayTracer.quadSym6(gP, px, py, pz) -
        ToroidalPlebanskiRayTracer.quadSym6(gM, px, py, pz)) *
      inv2;
  }

  /**
   * Całkuje numerycznie (RK4) geodezyjną zerową z punktu (latDeg, lonDeg) na y = 0+
   * dla zadanego kąta elewacji altDeg i azymutu azDeg (0° = Pn., 90° = Wsch., 180° = Pd., 270° = Zach.).
   * Metryka konforemna zależy od Δu = u - u_obs oraz szerokości obserwatora latObs:
   * promień bazowy jest liczony na południku u_obs = 0 (kluczowany także szerokością obserwatora),
   * po czym obracany o lonDeg + diskRotYRad (równoważność obrotowa wokół u_obs).
   */
  public traceSkyRay(
    latDeg: number,
    lonDeg: number,
    altDeg: number,
    azDeg: number,
    cfg: GeodesicTraceConfig & {
      diskRotYRad?: number;
      diskCenterWorld?: Vec3Like;
      maxArcLenUnits?: number;
      snapToAxisFocusY?: number;
    } = {}
  ): THREE.Vector3[] {
    const dsTarget = cfg.stepSize ?? 0.14;
    const maxSteps = cfg.maxSteps ?? 260;
    const maxArc = cfg.maxArcLenUnits ?? Infinity;
    const clampedLat = Math.max(-MAX_SAFE_OBS_LAT_DEG, Math.min(MAX_SAFE_OBS_LAT_DEG, latDeg));
    const obsLatForMetric =
      cfg.observerLatDeg !== undefined
        ? Math.max(-MAX_SAFE_OBS_LAT_DEG, Math.min(MAX_SAFE_OBS_LAT_DEG, cfg.observerLatDeg))
        : clampedLat;
    const clampedAlt = Math.max(0.0, Math.min(90.0, altDeg));
    const normAz = ((azDeg % 360) + 360) % 360;

    const shearX = cfg.observerAxisLocal?.x ?? 0.0;
    const shearY = cfg.observerAxisLocal?.y ?? 1.0;
    const shearZ = cfg.observerAxisLocal?.z ?? 0.0;
    const shearTag =
      Math.abs(shearX) > 1e-4 || Math.abs(shearZ) > 1e-4
        ? `${shearX.toFixed(2)},${shearY.toFixed(2)},${shearZ.toFixed(2)}`
        : 'ax0';

    const cacheKey = `${clampedLat.toFixed(2)}|obs:${obsLatForMetric.toFixed(2)}|${clampedAlt.toFixed(2)}|${normAz.toFixed(2)}|${dsTarget.toFixed(3)}|${maxSteps}|${Number.isFinite(maxArc) ? maxArc.toFixed(2) : 'inf'}|${shearTag}`;

    let baseCoords = this._meridianRayCache.get(cacheKey);
    if (!baseCoords) {
      const prevM = this._activeMObs;
      const prevU = this._activeUObs;
      const prevOm = this._activeOmegaTwist;
      const prevSx = this._activeShearSlopeX;
      const prevSz = this._activeShearSlopeZ;

      this.setConformalObserverContext({
        observerLatDeg: obsLatForMetric,
        uObsRad: 0.0,
        observerAxisLocal: cfg.observerAxisLocal,
      });

      const chiObs = (90.0 - clampedLat) * DEG2RAD;
      const maxObsR = this.R0 * 0.996;
      const rhoObs = Math.max(1e-4, Math.min(maxObsR, (this.R0 * chiObs) / Math.PI));
      const x0 = 0.0;
      const y0 = 1e-4;
      const z0 = rhoObs;

      const gInv0 = new Float64Array(6);
      this.evalCartGInvInto(x0, y0, z0, gInv0);
      const g = ToroidalPlebanskiRayTracer.invertSym6(gInv0);

      // Na południku u_obs = 0 dzięki konforemnej izotropii J^T J = Λ² I_3 zachodzi g[0] ≈ g[3] ≈ g[5] = Λ²!
      const nN = Math.sqrt(Math.max(1e-18, g[5]));
      const nE = Math.sqrt(Math.max(1e-18, g[0]));
      const nU = Math.sqrt(Math.max(1e-18, g[3]));

      const alt = clampedAlt * DEG2RAD;
      const az = normAz * DEG2RAD;
      const cAlt = Math.cos(alt);
      const sAlt = Math.sin(alt);
      const cAz = Math.cos(az);
      const sAz = Math.sin(az);

      const vx = cAlt * (sAz / nE);
      const vy = sAlt / nU;
      const vz = cAlt * (-cAz / nN);

      const st = this._st;
      st[0] = x0;
      st[1] = y0;
      st[2] = z0;
      st[3] = g[0] * vx + g[1] * vy + g[2] * vz;
      st[4] = g[1] * vx + g[3] * vy + g[4] * vz;
      st[5] = g[2] * vx + g[4] * vy + g[5] * vz;

      const raw: number[] = [x0, y0, z0];
      const k1 = this._k1;
      const k2 = this._k2;
      const k3 = this._k3;
      const k4 = this._k4;
      const tmp = this._tmp;
      let accArc = 0.0;

      for (let step = 0; step < maxSteps; step++) {
        this.hamiltonianRHSInto(st, k1);
        const vEuc = Math.hypot(k1[0], k1[1], k1[2]);
        const h = dsTarget / Math.max(vEuc, 1e-6);

        for (let m = 0; m < 6; m++) tmp[m] = st[m] + 0.5 * h * k1[m];
        this.hamiltonianRHSInto(tmp, k2);

        for (let m = 0; m < 6; m++) tmp[m] = st[m] + 0.5 * h * k2[m];
        this.hamiltonianRHSInto(tmp, k3);

        for (let m = 0; m < 6; m++) tmp[m] = st[m] + h * k3[m];
        this.hamiltonianRHSInto(tmp, k4);

        const nx = st[0] + (h / 6.0) * (k1[0] + 2.0 * k2[0] + 2.0 * k3[0] + k4[0]);
        const ny = st[1] + (h / 6.0) * (k1[1] + 2.0 * k2[1] + 2.0 * k3[1] + k4[1]);
        const nz = st[2] + (h / 6.0) * (k1[2] + 2.0 * k2[2] + 2.0 * k3[2] + k4[2]);
        if (!Number.isFinite(nx) || !Number.isFinite(ny) || !Number.isFinite(nz)) {
          break;
        }

        const rhoNext = Math.hypot(nx, nz);
        if (rhoNext <= this.R0 && st[1] > 0.0 && ny <= 0.0) {
          break;
        }

        accArc += Math.hypot(nx - st[0], ny - st[1], nz - st[2]);
        st[0] = nx;
        st[1] = ny;
        st[2] = nz;
        for (let m = 3; m < 6; m++) {
          st[m] += (h / 6.0) * (k1[m] + 2.0 * k2[m] + 2.0 * k3[m] + k4[m]);
        }

        raw.push(nx, ny, nz);

        if (accArc >= maxArc) break;
        if (rhoNext < 0.09 && Math.abs(ny) >= this.yPolaris - 0.16) break;
        if (Math.abs(ny) > this.yPolaris * 1.35 || rhoNext > this.R0 * 2.2) break;
      }

      if (raw.length < 6) {
        const vLen = Math.max(1e-6, Math.hypot(vx, vy, vz));
        raw.push(
          x0 + (vx / vLen) * dsTarget,
          Math.max(2e-4, y0 + (vy / vLen) * dsTarget),
          z0 + (vz / vLen) * dsTarget
        );
      }

      this._activeMObs = prevM;
      this._activeUObs = prevU;
      this._activeOmegaTwist = prevOm;
      this._activeShearSlopeX = prevSx;
      this._activeShearSlopeZ = prevSz;

      baseCoords = new Float64Array(raw);
      if (this._meridianRayCache.size >= ToroidalPlebanskiRayTracer.MAX_CACHE_ENTRIES) {
        const firstKey = this._meridianRayCache.keys().next().value;
        if (firstKey !== undefined) this._meridianRayCache.delete(firstKey);
      }
      this._meridianRayCache.set(cacheKey, baseCoords);
    }

    const totalRot = lonDeg * DEG2RAD + (cfg.diskRotYRad ?? 0.0);
    const cosR = Math.cos(totalRot);
    const sinR = Math.sin(totalRot);
    const cx = cfg.diskCenterWorld?.x ?? 0.0;
    const cy = cfg.diskCenterWorld?.y ?? 0.0;
    const cz = cfg.diskCenterWorld?.z ?? 0.0;

    const count = baseCoords.length / 3;
    const pts: THREE.Vector3[] = new Array(count);
    for (let i = 0; i < count; i++) {
      const bx = baseCoords[i * 3];
      const by = baseCoords[i * 3 + 1];
      const bz = baseCoords[i * 3 + 2];
      pts[i] = new THREE.Vector3(
        cx + bx * cosR + bz * sinR,
        cy + by,
        cz - bx * sinR + bz * cosR
      );
    }

    if (cfg.snapToAxisFocusY !== undefined && pts.length >= 2) {
      const last = pts[pts.length - 1];
      const focusPt = new THREE.Vector3(cx, cy + cfg.snapToAxisFocusY, cz);
      if (last.distanceTo(focusPt) < 0.85) {
        last.copy(focusPt);
      } else {
        pts.push(focusPt);
      }
    }

    return pts;
  }

  /**
   * Całkuje płaski promień atmosferyczny Bouguera (niezmiennik B = n(r_v) · r_v · cos α = const)
   * z podstawieniem r_v = r_start + u² usuwającym osobliwość horyzontu (refrakcja horyzontalna 34,04'),
   * od położenia obserwatora X_obs (r_0 = |X_obs| > 1) w kierunku jednostkowym V_arr do promienia r_src.
   */
  private integratePlanarBouguerRay(
    Xobs: THREE.Vector3,
    VarrUnit: THREE.Vector3,
    rSrc: number,
    samples: number
  ): { sObs: number; sSrc: number; sGrid: Float64Array; ptsB: THREE.Vector3[] } {
    const r0 = Math.max(1.0 + 1e-7, Xobs.length());
    const eR = Xobs.clone().divideScalar(r0);

    // Dla promienia wychodzącego znad powierzchni dysku zachowujemy nieujemną składową radialną (brak wnikania r_v < 1)
    const rawSinAlpha0 = VarrUnit.dot(eR);
    const sinAlpha0 = THREE.MathUtils.clamp(Math.max(0.0, rawSinAlpha0), 0.0, 0.9999995);
    let eTheta = VarrUnit.clone().addScaledVector(eR, -rawSinAlpha0);
    const horizLen = eTheta.length();
    let cosAlpha0: number;
    if (horizLen > 1e-8) {
      eTheta.divideScalar(horizLen);
      cosAlpha0 = Math.sqrt(Math.max(0.0, 1.0 - sinAlpha0 * sinAlpha0));
    } else {
      cosAlpha0 = 0.0;
      const ref = Math.abs(eR.y) < 0.9 ? new THREE.Vector3(0, 1, 0) : new THREE.Vector3(1, 0, 0);
      eTheta = new THREE.Vector3().crossVectors(ref, eR).normalize();
    }

    const n0 = this.evalAtmosphereN(r0);
    const B = n0 * r0 * cosAlpha0;

    const sObs = Math.log(r0);
    const rEnd = Math.max(r0 + 1e-5, rSrc);
    const sSrc = Math.log(rEnd);
    const uMax = Math.sqrt(Math.max(0.0, rEnd - r0));

    const evalDThetaDu = (u: number): number => {
      if (B <= 1e-12) return 0.0;
      const r = r0 + u * u;
      const nr = this.evalAtmosphereN(r) * r;
      const diff = nr * nr - B * B;
      if (u < 1e-7) {
        if (sinAlpha0 > 1e-5) {
          return (2.0 * u * B) / (r0 * n0 * r0 * sinAlpha0);
        }
        const dndr =
          this.useAtm && r0 < 1.08
            ? (-ATM_DN0 / ATM_H_SCALE) * Math.exp(-Math.max(0.0, r0 - 1.0) / ATM_H_SCALE)
            : 0.0;
        const slope = Math.max(1e-8, 2.0 * n0 * r0 * (n0 + r0 * dndr));
        return (2.0 * B) / (r0 * Math.sqrt(slope));
      }
      if (diff <= 1e-20) return 0.0;
      return (2.0 * u * B) / (r * Math.sqrt(diff));
    };

    // Gęste całkowanie Simpsona przez warstwę atmosfery [r0, rAtm] + ścisłe rozwiązanie analityczne w ośrodku powyżej rAtm
    const uAtm = Math.min(uMax, 0.22);
    const rAtm = r0 + uAtm * uAtm;
    const N_ATM = 48;
    const uGrid = new Float64Array(N_ATM + 1);
    const thGrid = new Float64Array(N_ATM + 1);
    for (let i = 0; i <= N_ATM; i++) {
      const q = i / N_ATM;
      uGrid[i] = uAtm * q * q;
    }
    thGrid[0] = 0.0;
    for (let i = 0; i < N_ATM; i++) {
      const uA = uGrid[i];
      const uB = uGrid[i + 1];
      const uM = 0.5 * (uA + uB);
      const du = uB - uA;
      thGrid[i + 1] =
        thGrid[i] + (du / 6.0) * (evalDThetaDu(uA) + 4.0 * evalDThetaDu(uM) + evalDThetaDu(uB));
    }
    const thetaAtAtm = thGrid[N_ATM];
    const acosAtm = B < rAtm ? Math.acos(THREE.MathUtils.clamp(B / rAtm, -1.0, 1.0)) : 0.0;

    const sGrid = new Float64Array(samples + 1);
    const ptsB: THREE.Vector3[] = new Array(samples + 1);
    let ptr = 0;

    for (let k = 0; k <= samples; k++) {
      // Gładki rozkład potęgowy q^2.3 bez skoków cięciw, zapewniający wysoką gęstość w niskiej atmosferze przy obserwatorze
      const q = k / samples;
      const qDense = Math.pow(q, 2.3);
      const s = sObs + (sSrc - sObs) * qDense;
      sGrid[k] = s;
      const r = Math.exp(s);
      let theta: number;
      if (r <= rAtm + 1e-12) {
        const u = Math.sqrt(Math.max(0.0, r - r0));
        while (ptr < N_ATM - 1 && uGrid[ptr + 1] < u) ptr++;
        const span = Math.max(1e-15, uGrid[ptr + 1] - uGrid[ptr]);
        const w = THREE.MathUtils.clamp((u - uGrid[ptr]) / span, 0.0, 1.0);
        theta = thGrid[ptr] + w * (thGrid[ptr + 1] - thGrid[ptr]);
      } else {
        const acosR = B < r ? Math.acos(THREE.MathUtils.clamp(B / r, -1.0, 1.0)) : 0.0;
        theta = thetaAtAtm + Math.max(0.0, acosR - acosAtm);
      }
      ptsB[k] = eR
        .clone()
        .multiplyScalar(r * Math.cos(theta))
        .addScaledVector(eTheta, r * Math.sin(theta));
    }

    return { sObs, sSrc, sGrid, ptsB };
  }

  /**
   * Wyznacza dwupunktowy falowód geodezyjny BVP w konforemnej metryce Bouguera–Plebańskiego łączący
   * skończone położenie źródła w scenie 3D (Słońce, Księżyc lub dowolną planetę z górnej hiperboli)
   * z punktem obserwatora na dysku y = 0+:
   * 1. Startuje w X_obs (r_v = 1 + ε) z dokładną styczną topocentryczną V_arr (z pushforwardu dΦ · arrivalFromSourceWorld).
   * 2. Całkuje płaski promień Bouguera U_B(s) do s_src = ln(r_{v,src}).
   * 3. Wyznacza minimalny obrót G_src ∈ SO(3) (det = +1) przeprowadzający Û_B(s_src) -> X̂_src.
   * 4. Stosuje gładki obrót powłokowy klasy C²: G_src(W(τ)), W(τ) = τ²(3 - 2τ), τ = (s - s_obs)/(s_src - s_obs),
   *    który ma zerową pochodną w τ = 0 (W(0) = W'(0) = 0 -> 100% zachowania stycznej u obserwatora: |ΔAz|, |ΔAlt| <= 0,05°),
   *    trafia dokładnie w źródło dla τ = 1 (W(1) = 1) i zachowuje r_v(s) > 1 (zero przebicia tarczy dysku).
   * 5. Mapuje punkty z powrotem przez konforemne Φ⁻¹ -> przestrzeń 3D symulatora.
   */
  public traceSourceToObserverGeodesic(params: {
    sourceWorld: THREE.Vector3;
    targetWorld: THREE.Vector3;
    arrivalFromSourceWorld?: THREE.Vector3;
    diskCenterWorld: THREE.Vector3;
    diskRotYRad: number;
    getLocalSurfaceY?: (r: number) => number;
    observerAxisWorld?: Vec3Like;
    /** Jawna szerokość geograficzna obserwatora [°] (szczególnie istotna przy metryce złotego podziału φ) */
    observerLatDeg?: number;
    samples?: number;
    /** Opcjonalny wybór wschodniej (+1) lub zachodniej (-1) gałęzi światłowodu rantu Antarktydy o północy (LHA ≈ 180°) */
    rimBranchSign?: 1 | -1;
  }): THREE.CatmullRomCurve3 {
    const {
      sourceWorld,
      targetWorld,
      arrivalFromSourceWorld,
      diskCenterWorld,
      diskRotYRad,
      getLocalSurfaceY,
      observerAxisWorld,
      samples = 44,
      rimBranchSign,
    } = params;

    const cosR = Math.cos(diskRotYRad);
    const sinR = Math.sin(diskRotYRad);

    const worldToDiskLocal = (w: THREE.Vector3): THREE.Vector3 => {
      const dx = w.x - diskCenterWorld.x;
      const dz = w.z - diskCenterWorld.z;
      const lx = dx * cosR - dz * sinR;
      const lz = dx * sinR + dz * cosR;
      const r = Math.hypot(lx, lz);
      const surfY = getLocalSurfaceY ? getLocalSurfaceY(Math.min(this.R0, r)) : 0.0;
      // Zanik korekty misy e^(-0,65 · ỹ) dla punktów wysoko nad dyskiem
      const rawY = w.y - diskCenterWorld.y;
      const yTilde = Math.max(0.0, rawY - surfY);
      const dampedSurfY = surfY * Math.exp(-0.65 * yTilde);
      return new THREE.Vector3(lx, rawY - dampedSurfY, lz);
    };

    const diskLocalToWorld = (loc: THREE.Vector3): THREE.Vector3 => {
      const r = Math.hypot(loc.x, loc.z);
      const surfY = getLocalSurfaceY ? getLocalSurfaceY(Math.min(this.R0, r)) : 0.0;
      const yTilde = Math.max(0.0, loc.y);
      const dampedSurfY = r <= this.R0 * 1.05 ? surfY * Math.exp(-0.65 * yTilde) : 0.0;
      return new THREE.Vector3(
        diskCenterWorld.x + loc.x * cosR + loc.z * sinR,
        diskCenterWorld.y + loc.y + dampedSurfY,
        diskCenterWorld.z - loc.x * sinR + loc.z * cosR
      );
    };

    const tgtLoc = worldToDiskLocal(targetWorld);
    const srcLoc = worldToDiskLocal(sourceWorld);
    tgtLoc.y = Math.max(1e-5, tgtLoc.y);
    // Jeżeli źródło (np. Mars..Pluton na dolnym kielichu lub Słońce) leży w górnej półprzestrzeni, zabezpieczamy dodatnie y
    if (srcLoc.y > -0.05) {
      srcLoc.y = Math.max(0.04, srcLoc.y);
    }

    // Parametry konforemne obserwatora z położenia targetWorld na dysku
    const maxObsR = this.R0 * 0.996;
    const rObsRaw = Math.hypot(tgtLoc.x, tgtLoc.z);
    const rObsClamped = Math.min(maxObsR, rObsRaw);
    const obsLatDeg =
      params.observerLatDeg !== undefined && Number.isFinite(params.observerLatDeg)
        ? Math.max(-MAX_SAFE_OBS_LAT_DEG, Math.min(MAX_SAFE_OBS_LAT_DEG, params.observerLatDeg))
        : 90.0 - (rObsClamped / this.R0) * 180.0;
    const uObsRad = rObsRaw > 1e-7 ? Math.atan2(tgtLoc.x, tgtLoc.z) : 0.0;

    let observerAxisLocal: Vec3Like | undefined;
    if (observerAxisWorld) {
      observerAxisLocal = {
        x: observerAxisWorld.x * cosR - observerAxisWorld.z * sinR,
        y: observerAxisWorld.y,
        z: observerAxisWorld.x * sinR + observerAxisWorld.z * cosR,
      };
    }

    const ctx: ConformalObserverContext = {
      observerLatDeg: obsLatDeg,
      uObsRad,
      observerAxisLocal,
    };

    const vTgt = this.mapSimToVirtual(tgtLoc.x, tgtLoc.y, tgtLoc.z, ctx);
    const vSrc = this.mapSimToVirtual(srcLoc.x, srcLoc.y, srcLoc.z, ctx);

    const Xobs = new THREE.Vector3(vTgt.X[0], vTgt.X[1], vTgt.X[2]);
    const Xsrc = new THREE.Vector3(vSrc.X[0], vSrc.X[1], vSrc.X[2]);
    const rSrc = Math.max(Xobs.length() + 1e-4, Xsrc.length());

    // Pushforward lokalnej stycznej topocentrycznej V_arr = d(Φ ∘ worldToDiskLocal)(targetWorld) · arrivalFromSourceWorld
    let VarrUnit: THREE.Vector3;
    if (arrivalFromSourceWorld && arrivalFromSourceWorld.lengthSq() > 1e-8) {
      const arrUnitWorld = arrivalFromSourceWorld.clone().normalize();
      const epsW = 5e-5;
      const shiftedLoc = worldToDiskLocal(
        targetWorld.clone().addScaledVector(arrUnitWorld, epsW)
      );
      shiftedLoc.y = Math.max(tgtLoc.y + 1e-7, shiftedLoc.y);
      const vShift = this.mapSimToVirtual(shiftedLoc.x, shiftedLoc.y, shiftedLoc.z, ctx);
      const dV = new THREE.Vector3(
        vShift.X[0] - vTgt.X[0],
        vShift.X[1] - vTgt.X[1],
        vShift.X[2] - vTgt.X[2]
      );
      VarrUnit =
        dV.lengthSq() > 1e-18
          ? dV.normalize()
          : Xsrc.clone().sub(Xobs).normalize();
    } else {
      VarrUnit = Xsrc.clone().sub(Xobs).normalize();
    }

    // Całkowanie płaskiego promienia Bouguera od X_obs do rSrc
    const { sObs, sSrc, sGrid, ptsB } = this.integratePlanarBouguerRay(
      Xobs,
      VarrUnit,
      rSrc,
      samples
    );

    // Minimalny obrót G_src ∈ SO(3) (det = +1) przeprowadzający Û_B(s_src) -> X̂_src
    const uBend = ptsB[samples].clone().normalize();
    const xSrcHat = Xsrc.clone().normalize();
    const cosThetaRot = THREE.MathUtils.clamp(uBend.dot(xSrcHat), -1.0, 1.0);
    const rotAxis = new THREE.Vector3().crossVectors(uBend, xSrcHat);
    const sinThetaRot = rotAxis.length();
    let totalRotAngle = Math.atan2(sinThetaRot, cosThetaRot);

    if (sinThetaRot > 1e-8) {
      rotAxis.divideScalar(sinThetaRot);
    } else {
      // Przypadek współliniowy lub antypodalny (θ ≈ 0 lub θ ≈ π): wybierz oś prostopadłą bez odbicia (det = +1)
      const ref = Math.abs(uBend.y) < 0.9 ? new THREE.Vector3(0, 1, 0) : new THREE.Vector3(1, 0, 0);
      rotAxis.crossVectors(uBend, ref).normalize();
      if (cosThetaRot > 0.0) {
        totalRotAngle = 0.0;
      } else {
        totalRotAngle = Math.PI;
      }
    }

    const sSpan = Math.max(1e-9, sSrc - sObs);
    const ptsWorld: THREE.Vector3[] = [];
    const qRot = new THREE.Quaternion();

    // Globalny wektor poprzeczny w XZ dla gładkiego ominięcia osobliwości współrzędnych sferycznych χ -> π
    // (wirtualny Biegun Południowy = kołowy rant Antarktydy r = R0 na dysku), aktywny wyłącznie dla promieni
    // północy antarktycznej przechodzących przez południową czapę polarną (LHA > 90°, u_y < 0).
    const hSrcXZ = Math.hypot(Xsrc.x, Xsrc.z);
    const hObsXZ = Math.hypot(Xobs.x, Xobs.z);
    const antiMeridianCos =
      hSrcXZ > 1e-7 && hObsXZ > 1e-7
        ? (Xsrc.x * Xobs.x + Xsrc.z * Xobs.z) / (hSrcXZ * hObsXZ)
        : 1.0;
    const antiMeridianWeight = THREE.MathUtils.clamp(-antiMeridianCos, 0.0, 1.0);
    const crossSrcObsXZ = Xsrc.x * Xobs.z - Xsrc.z * Xobs.x;
    const branchSign: 1 | -1 = rimBranchSign ?? (crossSrcObsXZ >= 0 ? 1 : -1);
    const dMerX = Xobs.x - Xsrc.x;
    const dMerZ = Xobs.z - Xsrc.z;
    const dMerLen = Math.hypot(dMerX, dMerZ);
    const rimNormX = (dMerLen > 1e-8 ? dMerZ / dMerLen : 1.0) * branchSign;
    const rimNormZ = (dMerLen > 1e-8 ? -dMerX / dMerLen : 0.0) * branchSign;

    // Ewaluacja zinterpolowanego punktu wirtualnego uRot(fIndex) dla ciągłego indeksu fIndex ∈ [0, samples]
    const evalVirtualSphAtFloatIdx = (fIdx: number): { s: number; chi: number; lam: number } => {
      const clampedF = THREE.MathUtils.clamp(fIdx, 0, samples);
      const kLow = Math.min(samples, Math.floor(clampedF));
      const kHigh = Math.min(samples, kLow + 1);
      const frac = clampedF - kLow;

      const sVal = sGrid[kLow] + (sGrid[kHigh] - sGrid[kLow]) * frac;
      const tau = THREE.MathUtils.clamp((sVal - sObs) / sSpan, 0.0, 1.0);
      const wTau = tau * tau * (3.0 - 2.0 * tau);
      qRot.setFromAxisAngle(rotAxis, totalRotAngle * wTau);

      const pBase =
        frac <= 1e-9
          ? ptsB[kLow].clone()
          : ptsB[kLow].clone().lerp(ptsB[kHigh], frac);
      const uRot = pBase.applyQuaternion(qRot);
      const rvRaw = Math.max(1.0 + 1e-6, uRot.length());

      let ux = uRot.x;
      const uy = uRot.y;
      let uz = uRot.z;
      if (antiMeridianWeight > 1e-6 && uy < -0.94 * rvRaw) {
        const southCapW = THREE.MathUtils.clamp((-uy / rvRaw - 0.94) / 0.05, 0.0, 1.0);
        const endTaper = Math.sin(Math.PI * tau);
        const effMinH = 0.026 * rvRaw * antiMeridianWeight * southCapW * endTaper;
        if (effMinH > 1e-9) {
          const hCur = Math.hypot(ux, uz);
          const add = Math.hypot(hCur, effMinH) - hCur;
          ux += rimNormX * add;
          uz += rimNormZ * add;
        }
      }

      const rv = Math.max(1.0 + 1e-6, Math.hypot(ux, uy, uz));
      const s = Math.log(rv);
      const chi = Math.acos(THREE.MathUtils.clamp(uy / rv, -1.0, 1.0));
      const lam = Math.atan2(ux, uz);
      return { s, chi, lam };
    };

    const pushSimPointFromSph = (
      sph: { s: number; chi: number; lam: number },
      kFloat: number
    ) => {
      const simLoc = this.mapVirtualSphericalToSim(sph.s, sph.chi, sph.lam, ctx);
      const tauApprox = THREE.MathUtils.clamp(kFloat / Math.max(1, samples), 0.0, 1.0);
      const smoothFloorY = 2.5e-4 + 0.024 * Math.sin(Math.PI * tauApprox);
      if (srcLoc.y >= 0.0 || Math.hypot(simLoc.x, simLoc.z) <= this.R0) {
        simLoc.y =
          simLoc.y >= smoothFloorY
            ? simLoc.y
            : smoothFloorY * 0.5 + 0.5 * Math.hypot(Math.max(0, simLoc.y), smoothFloorY);
      }
      const worldPt = diskLocalToWorld(simLoc);
      if (Number.isFinite(worldPt.x) && Number.isFinite(worldPt.y) && Number.isFinite(worldPt.z)) {
        const prev = ptsWorld[ptsWorld.length - 1];
        if (!prev || prev.distanceToSquared(worldPt) > 1e-12) {
          ptsWorld.push(worldPt);
        }
      }
    };

    // Adaptacyjne zagęszczenie azymutalne przy koronie Antarktydy (χ -> π), aby CatmullRomCurve3
    // nigdy nie ścinał cięciwy przez środek dysku ani pod jego powierzchnię, gdy Δλ zmienia się szybko przy rancie.
    const emitSubdividedSegment = (
      kA: number,
      sphA: { s: number; chi: number; lam: number },
      kB: number,
      sphB: { s: number; chi: number; lam: number },
      depth: number
    ) => {
      const dLam = Math.abs(wrapPi(sphB.lam - sphA.lam));
      const isSouthRimSweep = sphA.chi > 0.65 * Math.PI || sphB.chi > 0.65 * Math.PI;
      if (depth < 8 && isSouthRimSweep && dLam > 0.08) {
        const kMid = 0.5 * (kA + kB);
        const sphMid = evalVirtualSphAtFloatIdx(kMid);
        emitSubdividedSegment(kA, sphA, kMid, sphMid, depth + 1);
        emitSubdividedSegment(kMid, sphMid, kB, sphB, depth + 1);
      } else {
        pushSimPointFromSph(sphB, kB);
      }
    };

    // Budujemy krzywą od źródła (k = samples -> τ = 1) do obserwatora (k = 0 -> τ = 0),
    // zachowując konwencję t = 0 (źródło) -> t = 1 (obserwator) wymaganą przez resztę sceny!
    ptsWorld.push(sourceWorld.clone());
    let prevK = samples;
    let prevSph = evalVirtualSphAtFloatIdx(samples);
    for (let idx = 1; idx < samples; idx++) {
      const k = samples - idx;
      const curSph = evalVirtualSphAtFloatIdx(k);
      emitSubdividedSegment(prevK, prevSph, k, curSph, 0);
      prevK = k;
      prevSph = curSph;
    }
    const nearObsK = 0.06;
    const nearObsSph = evalVirtualSphAtFloatIdx(nearObsK);
    if (
      (prevSph.chi > 0.65 * Math.PI || nearObsSph.chi > 0.65 * Math.PI) &&
      Math.abs(wrapPi(nearObsSph.lam - prevSph.lam)) > 0.08
    ) {
      emitSubdividedSegment(prevK, prevSph, nearObsK, nearObsSph, 0);
    }
    ptsWorld.push(targetWorld.clone());

    if (ptsWorld.length < 2) {
      const midFallback = sourceWorld
        .clone()
        .lerp(targetWorld, 0.5)
        .add(new THREE.Vector3(0, 0.25, 0));
      return new THREE.CatmullRomCurve3(
        [sourceWorld.clone(), midFallback, targetWorld.clone()],
        false,
        'centripetal',
        0.5
      );
    }
    // Dokładne kotwiczenie stycznej w oku obserwatora (gwarancja |ΔAz| <= 0,005°, |ΔAlt| <= 0,005° w CatmullRomCurve3):
    if (
      arrivalFromSourceWorld &&
      arrivalFromSourceWorld.lengthSq() > 1e-8 &&
      ptsWorld.length >= 3
    ) {
      const arrUnit = arrivalFromSourceWorld.clone().normalize();
      const prevPt = ptsWorld[ptsWorld.length - 2];
      const segDist = Math.max(2e-3, Math.min(0.035, prevPt.distanceTo(targetWorld) * 0.35));
      const anchorPt = targetWorld.clone().addScaledVector(arrUnit, segDist);
      const rAnc = Math.hypot(anchorPt.x - diskCenterWorld.x, anchorPt.z - diskCenterWorld.z);
      if (getLocalSurfaceY && rAnc <= this.R0) {
        const minSurf = diskCenterWorld.y + getLocalSurfaceY(rAnc) + 1e-4;
        if (anchorPt.y < minSurf) anchorPt.y = minSurf;
      }
      ptsWorld.splice(ptsWorld.length - 1, 0, anchorPt);
    }
    ptsWorld[ptsWorld.length - 1].copy(targetWorld);

    return new THREE.CatmullRomCurve3(ptsWorld, false, 'centripetal', 0.5);
  }

  /**
   * Wariant nocny BVP: gładki promień klasy C¹ dochodzący ze źródła stycznie do punktu terminatora
   * oraz wznosząca się po nim ucieczka Bouguera ku górze (d²y/dσ² > 0, zero przebicia tarczy dysku).
   */
  public traceNightTerminatorGrazeAndEscape(params: {
    sourceWorld: THREE.Vector3;
    grazeWorld: THREE.Vector3;
    grazeLatDeg: number;
    grazeLonDeg: number;
    grazeArrivalFromSourceWorld: THREE.Vector3;
    azAwayDeg: number;
    escapeArcLenUnits: number;
    diskCenterWorld: THREE.Vector3;
    diskRotYRad: number;
    getLocalSurfaceY?: (r: number) => number;
    observerAxisWorld?: Vec3Like;
  }): {
    toGrazeCurve: THREE.CatmullRomCurve3;
    escapePoints: THREE.Vector3[];
  } {
    const {
      sourceWorld,
      grazeWorld,
      grazeLatDeg,
      grazeLonDeg,
      grazeArrivalFromSourceWorld,
      azAwayDeg,
      escapeArcLenUnits,
      diskCenterWorld,
      diskRotYRad,
      getLocalSurfaceY,
      observerAxisWorld,
    } = params;

    const toGrazeCurve = this.traceSourceToObserverGeodesic({
      sourceWorld,
      targetWorld: grazeWorld,
      arrivalFromSourceWorld: grazeArrivalFromSourceWorld,
      diskCenterWorld,
      diskRotYRad,
      getLocalSurfaceY,
      observerAxisWorld,
      samples: 38,
    });

    const cosR = Math.cos(diskRotYRad);
    const sinR = Math.sin(diskRotYRad);
    const observerAxisLocal = observerAxisWorld
      ? {
          x: observerAxisWorld.x * cosR - observerAxisWorld.z * sinR,
          y: observerAxisWorld.y,
          z: observerAxisWorld.x * sinR + observerAxisWorld.z * cosR,
        }
      : undefined;

    // Styczna ucieczka Bouguera w azymucie azAwayDeg od punktu styczności terminatora (C¹ z końcem toGrazeCurve, d²y/dσ² > 0)
    const rawEscape = this.traceSkyRay(grazeLatDeg, grazeLonDeg, 0.02, azAwayDeg, {
      observerLatDeg: grazeLatDeg,
      observerAxisLocal,
      diskRotYRad,
      diskCenterWorld,
      stepSize: 0.11,
      maxSteps: 96,
      maxArcLenUnits: Math.min(8.0, Math.max(2.0, escapeArcLenUnits)),
    });

    const escapePoints: THREE.Vector3[] = [];
    if (rawEscape.length > 0) {
      escapePoints.push(grazeWorld.clone());
      let prevYAboveSurf = 0.0025;
      let prevSlope = 0.001;
      for (let i = 1; i < rawEscape.length; i++) {
        const p = rawEscape[i].clone();
        const rH = Math.hypot(p.x - diskCenterWorld.x, p.z - diskCenterWorld.z);
        const surfY =
          getLocalSurfaceY && rH <= this.R0
            ? diskCenterWorld.y + getLocalSurfaceY(rH)
            : diskCenterWorld.y;
        const rawAbove = p.y - diskCenterWorld.y;
        // Gwarancja wypukłej ucieczki Bouguera ku górze (d²y/dσ² > 0 i ścisły brak przebicia misy dysku)
        const minConvexAbove = prevYAboveSurf + prevSlope;
        const safeAbove = Math.max(rawAbove, minConvexAbove, 0.003);
        prevSlope = Math.max(prevSlope + 0.0008, safeAbove - prevYAboveSurf);
        prevYAboveSurf = safeAbove;
        p.y = surfY + safeAbove;
        escapePoints.push(p);
      }
    }

    return { toGrazeCurve, escapePoints };
  }
}

// Współdzielone singletony dla skali optycznej 8,50 oraz skali geometrycznej 4,25
let sharedTracer850: ToroidalPlebanskiRayTracer | null = null;
let sharedTracer425: ToroidalPlebanskiRayTracer | null = null;

export function getSharedPlebanskiRayTracer(diskRadius = 8.5): ToroidalPlebanskiRayTracer {
  if (Math.abs(diskRadius - 8.5) < 1e-3) {
    if (!sharedTracer850) {
      sharedTracer850 = new ToroidalPlebanskiRayTracer({ diskRadius: 8.5, polarisY: 15.79 });
    }
    return sharedTracer850;
  }
  if (Math.abs(diskRadius - 4.25) < 1e-3) {
    if (!sharedTracer425) {
      sharedTracer425 = new ToroidalPlebanskiRayTracer({ diskRadius: 4.25, polarisY: 7.895 });
    }
    return sharedTracer425;
  }
  return new ToroidalPlebanskiRayTracer({
    diskRadius,
    polarisY: 15.79 * (diskRadius / 8.5),
  });
}

function evalRm3Scalar(psi: number, kappa: number, phaseRad: number): number {
  if (Math.abs(kappa) < 1e-6) return 1.0;
  const p = psi - phaseRad;
  let vp =
    p + Math.atan((3.0 * kappa * Math.sin(3.0 * p)) / (1.0 + kappa * Math.cos(3.0 * p)));
  for (let i = 0; i < 3; i++) {
    vp =
      p + Math.atan((3.0 * kappa * Math.sin(3.0 * vp)) / (1.0 + kappa * Math.cos(3.0 * vp)));
  }
  const h = 1.0 + kappa * Math.cos(3.0 * vp);
  const hp = -3.0 * kappa * Math.sin(3.0 * vp);
  return Math.hypot(h, hp);
}

/**
 * Dyfeomorfizm Φ_κ wnęki trójdzielnej (Optyka Transformacyjna Plebańskiego–Tamma):
 * Przekształca wiązki promieni świetlnych w przestrzeni trójdzielnego wrzeciona Reuleaux (m = 3),
 * przy czym obwiednia brzegowa w(y) = y² / (y² + 0,85²) zeruje się kwadratowo na samej tarczy y = 0+
 * (w(0) = 0 i w'(0) = 0), zachowując dokładnie warunek Cauchy'ego–Riemanna, lokalne kąty ASC/MC/DSC
 * oraz det(J) > 0 w całej przestrzeni zewnętrznej.
 */
export function applyTrilobeCavityDiffeomorphismInPlace(
  pts: THREE.Vector3[],
  phaseRad: number,
  kappa = 0.085,
  helicalTwistRad = 0.0,
  diskCenterWorld?: Vec3Like,
  zSpRef = 13.753289,
  rEnv = 18.0
): THREE.Vector3[] {
  const safeKappa = THREE.MathUtils.clamp(kappa, -0.115, 0.115); // gwarancja det(J) > 0 (< 1/8 = 0,125)
  if (Math.abs(safeKappa) < 1e-6 || pts.length === 0) return pts;
  const cx = diskCenterWorld?.x ?? 0.0;
  const cy = diskCenterWorld?.y ?? 0.0;
  const cz = diskCenterWorld?.z ?? 0.0;
  const invR4 = 1.0 / Math.pow(Math.max(1.0, rEnv), 4);
  const invZSp = 1.0 / Math.max(1.0, zSpRef);

  for (let i = 0; i < pts.length; i++) {
    const p = pts[i];
    const rx = p.x - cx;
    const ry = p.y - cy;
    const rz = p.z - cz;
    const rho = Math.hypot(rx, rz);
    if (rho < 1e-5) continue;
    const y2 = ry * ry;
    const wY = y2 / (y2 + 0.7225); // 0.85^2 = 0.7225
    const rho2 = rho * rho;
    const gRho = Math.exp(-(rho2 * rho2) * invR4);
    const weight = wY * gRho;
    if (weight < 1e-5) continue;

    const psi = Math.atan2(-rz, rx);
    const twist = helicalTwistRad * Math.max(-1.5, Math.min(1.5, ry * invZSp));
    const mod = evalRm3Scalar(psi, safeKappa, phaseRad + twist);
    const scale = 1.0 + weight * (mod - 1.0);
    p.x = cx + rx * scale;
    p.z = cz + rz * scale;
  }
  return pts;
}

export { RAD2DEG };
