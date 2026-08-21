/**
 * Motore Matematico Auxologico per Growth 4 SIEDP
 * Replicazione fedele delle formule LMS (Cole & Green), dell'Età Decimale
 * e dei modelli predittivi di statura adulta finale.
 *
 * Le funzioni di questo modulo sono PURE e DETERMINISTICHE: non leggono stato
 * globale, non dipendono dall'ora di sistema e non effettuano arrotondamenti
 * intermedi. L'arrotondamento è demandato esclusivamente al layer di presentazione.
 */

export interface LMSParameters {
  L: number;
  M: number;
  S: number;
}

export interface KhamisRocheCoefficients {
  beta0: number;
  beta1: number;
  beta2: number;
  beta3: number;
}

/**
 * Funzione di Errore Complementare (erfc) per il calcolo preciso della CDF Normale.
 * Approssimazione di Abramowitz & Stegun 7.1.26 (errore assoluto massimo 1.5e-7).
 */
export function erfc(x: number): number {
  const a1 = 0.254829592;
  const a2 = -0.284496736;
  const a3 = 1.421413741;
  const a4 = -1.453152027;
  const a5 = 1.061405429;
  const p = 0.3275911;
  const sign = x < 0 ? -1 : 1;
  const absX = Math.abs(x);
  const t = 1.0 / (1.0 + p * absX);
  const y = 1.0 - (((((a5 * t + a4) * t) + a3) * t + a2) * t + a1) * t * Math.exp(-absX * absX);
  return sign === 1 ? 1.0 - y : 1.0 + y;
}

/**
 * Funzione di Distribuzione Accumulata (CDF) della Distribuzione Normale Standard.
 */
export function normalCDF(z: number): number {
  return 0.5 * erfc(-z / Math.SQRT2);
}

/**
 * Trasformazione LMS di Cole & Green in Z-Score (SD).
 *   L != 0 :  Z = ((X/M)^L - 1) / (L * S)
 *   L == 0 :  Z = ln(X/M) / S
 */
export function calculateLMSZScore(value: number, lms: LMSParameters): number {
  const { L, M, S } = lms;
  if (value <= 0 || M <= 0 || S <= 0) {
    throw new Error('I parametri antropometrici e LMS devono essere strettamente positivi.');
  }
  if (Math.abs(L) < 0.0001) {
    return Math.log(value / M) / S;
  }
  return (Math.pow(value / M, L) - 1) / (L * S);
}

/**
 * Calcolo del Percentile esatto (0 - 100) da valore e parametri LMS.
 */
export function calculateLMSPercentile(value: number, lms: LMSParameters): number {
  const zScore = calculateLMSZScore(value, lms);
  return normalCDF(zScore) * 100;
}

/**
 * Calcolo della coordinata antropometrica reale partendo dallo Z-Score.
 *   L != 0 :  X = M * (1 + L*S*Z)^(1/L)
 *   L == 0 :  X = M * exp(S*Z)
 */
export function calculateLMSValueFromZScore(zScore: number, lms: LMSParameters): number {
  const { L, M, S } = lms;
  if (Math.abs(L) < 0.0001) {
    return M * Math.exp(S * zScore);
  }
  return M * Math.pow(1 + L * S * zScore, 1 / L);
}

/**
 * Calcolo dell'Età Decimale esatta tenendo conto degli anni bisestili
 * (anno gregoriano medio = 365.2425 giorni).
 */
export function calculateDecimalAge(birthDate: Date, visitDate: Date): number {
  const msPerDay = 24 * 60 * 60 * 1000;
  const diffDays = (visitDate.getTime() - birthDate.getTime()) / msPerDay;
  if (diffDays < 0) {
    throw new Error('La data della visita non può precedere la data di nascita.');
  }
  return diffDays / 365.2425;
}

/**
 * Calcolo dell'Età Corretta per i nati pretermine (< 37 settimane gestazionali).
 * La correzione si applica fino al compimento del 24° mese di vita.
 */
export function calculateCorrectedAge(decimalAgeYears: number, gestationalWeeks: number): number {
  if (gestationalWeeks >= 37 || decimalAgeYears > 2.0) {
    return decimalAgeYears;
  }
  const weeksPreterm = 40 - gestationalWeeks;
  const yearsPreterm = weeksPreterm / 52.1775;
  const corrected = decimalAgeYears - yearsPreterm;
  return corrected < 0 ? 0 : corrected;
}

/**
 * Target Parentale (Tanner) con intervallo di confidenza a ±2 SD (±8.5 cm).
 *   Maschi:  [(Altezza Madre + 13) + Altezza Padre] / 2
 *   Femmine: [(Altezza Padre - 13) + Altezza Madre] / 2
 */
export function calculateTargetParentalHeight(
  motherHeightCm: number,
  fatherHeightCm: number,
  sex: 'M' | 'F',
): { targetCm: number; rangeMinCm: number; rangeMaxCm: number } {
  const targetCm =
    sex === 'M'
      ? ((motherHeightCm + 13) + fatherHeightCm) / 2
      : ((fatherHeightCm - 13) + motherHeightCm) / 2;
  return {
    targetCm,
    rangeMinCm: targetCm - 8.5,
    rangeMaxCm: targetCm + 8.5,
  };
}

/**
 * Previsione della Statura Adulta con Metodo Khamis-Roche.
 * Regressione lineare multipla su: statura (pollici), peso (libbre),
 * media delle stature parentali (pollici), con intercetta specifica per sesso ed età.
 */
export function predictAdultHeightKhamisRoche(
  heightCm: number,
  weightKg: number,
  motherHeightCm: number,
  fatherHeightCm: number,
  coeff: KhamisRocheCoefficients,
): { predictedHeightCm: number; marginOfErrorCm: number } {
  const heightInches = heightCm / 2.54;
  const weightLbs = weightKg * 2.20462;
  const midParentInches = ((motherHeightCm + fatherHeightCm) / 2) / 2.54;
  const predictedInches =
    coeff.beta0 +
    coeff.beta1 * heightInches +
    coeff.beta2 * weightLbs +
    coeff.beta3 * midParentInches;
  return {
    predictedHeightCm: predictedInches * 2.54,
    marginOfErrorCm: 5.0,
  };
}

/* ------------------------------------------------------------------------- *
 * ESTENSIONI DEL MOTORE
 * Funzioni aggiuntive richieste dalle specifiche cliniche di Growth 4 SIEDP.
 * ------------------------------------------------------------------------- */

/**
 * Maturazione scheletrica: rapporto fra Età Ossea ed Età Cronologica.
 * Convenzione Bayley-Pinneau/Greulich & Pyle adottata da Growth 4:
 *   - Accelerata: EO supera l'EC di almeno 1 anno
 *   - Ritardata : EO è inferiore all'EC di almeno 1 anno
 *   - Normale   : scarto entro ±1 anno
 */
export type SkeletalMaturationClass = 'RITARDATA' | 'NORMALE' | 'ACCELERATA';

export function classifySkeletalMaturation(
  boneAgeYears: number,
  chronologicalAgeYears: number,
): SkeletalMaturationClass {
  const delta = boneAgeYears - chronologicalAgeYears;
  if (delta >= 1.0) return 'ACCELERATA';
  if (delta <= -1.0) return 'RITARDATA';
  return 'NORMALE';
}

/**
 * Previsione della Statura Adulta con Metodo Bayley-Pinneau.
 *   Altezza Finale Presunta = Statura Attuale / (%MaturaAttesa / 100)
 * La percentuale di statura adulta già raggiunta è funzione dell'Età Ossea e
 * della tabella (normale / accelerata / ritardata) selezionata dalla classe di
 * maturazione scheletrica.
 */
export function predictAdultHeightBayleyPinneau(
  heightCm: number,
  percentOfMatureHeight: number,
): { predictedHeightCm: number; percentOfMatureHeight: number } {
  if (percentOfMatureHeight <= 0 || percentOfMatureHeight > 100) {
    throw new Error('La percentuale di statura adulta raggiunta deve essere compresa fra 0 e 100.');
  }
  return {
    predictedHeightCm: heightCm / (percentOfMatureHeight / 100),
    percentOfMatureHeight,
  };
}

/**
 * Velocità di Crescita annualizzata (cm/anno) fra due rilevazioni successive.
 * Restituisce null se l'intervallo temporale è nullo o negativo.
 */
export function calculateGrowthVelocity(
  previousHeightCm: number,
  previousAgeYears: number,
  currentHeightCm: number,
  currentAgeYears: number,
): number | null {
  const deltaAge = currentAgeYears - previousAgeYears;
  if (deltaAge <= 0) return null;
  return (currentHeightCm - previousHeightCm) / deltaAge;
}

/**
 * Indice di Massa Corporea (kg/m²).
 */
export function calculateBMI(weightKg: number, heightCm: number): number {
  if (weightKg <= 0 || heightCm <= 0) {
    throw new Error('Peso e statura devono essere strettamente positivi.');
  }
  return weightKg / Math.pow(heightCm / 100, 2);
}

/**
 * Interpolazione lineare generica su un valore scalare.
 */
export function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

/**
 * Interpolazione lineare dei tre parametri LMS fra due nodi tabellari adiacenti.
 * Growth 4 SIEDP interpola L, M ed S separatamente in funzione dell'età decimale.
 */
export function interpolateLMS(
  lower: LMSParameters,
  upper: LMSParameters,
  t: number,
): LMSParameters {
  const clamped = t < 0 ? 0 : t > 1 ? 1 : t;
  return {
    L: lerp(lower.L, upper.L, clamped),
    M: lerp(lower.M, upper.M, clamped),
    S: lerp(lower.S, upper.S, clamped),
  };
}

/**
 * Conversione da percentile (0-100 esclusi gli estremi) a Z-Score, tramite
 * inversione della CDF normale standard (algoritmo di Acklam, |err| < 1.15e-9).
 * Necessaria per i criteri normativi espressi in centili (es. Nota 39 AIFA: VC < 50° p.).
 */
export function percentileToZScore(percentile: number): number {
  if (percentile <= 0 || percentile >= 100) {
    throw new Error('Il percentile deve essere strettamente compreso fra 0 e 100.');
  }
  const p = percentile / 100;

  const a = [-3.969683028665376e1, 2.209460984245205e2, -2.759285104469687e2,
             1.383577518672690e2, -3.066479806614716e1, 2.506628277459239e0];
  const b = [-5.447609879822406e1, 1.615858368580409e2, -1.556989798598866e2,
             6.680131188771972e1, -1.328068155288572e1];
  const c = [-7.784894002430293e-3, -3.223964580411365e-1, -2.400758277161838e0,
             -2.549732539343734e0, 4.374664141464968e0, 2.938163982698783e0];
  const d = [7.784695709041462e-3, 3.224671290700398e-1, 2.445134137142996e0,
             3.754408661907416e0];

  const pLow = 0.02425;
  const pHigh = 1 - pLow;
  let q: number;
  let r: number;

  if (p < pLow) {
    q = Math.sqrt(-2 * Math.log(p));
    return (((((c[0] * q + c[1]) * q + c[2]) * q + c[3]) * q + c[4]) * q + c[5]) /
           ((((d[0] * q + d[1]) * q + d[2]) * q + d[3]) * q + 1);
  }
  if (p > pHigh) {
    q = Math.sqrt(-2 * Math.log(1 - p));
    return -(((((c[0] * q + c[1]) * q + c[2]) * q + c[3]) * q + c[4]) * q + c[5]) /
            ((((d[0] * q + d[1]) * q + d[2]) * q + d[3]) * q + 1);
  }
  q = p - 0.5;
  r = q * q;
  return (((((a[0] * r + a[1]) * r + a[2]) * r + a[3]) * r + a[4]) * r + a[5]) * q /
         (((((b[0] * r + b[1]) * r + b[2]) * r + b[3]) * r + b[4]) * r + 1);
}

/**
 * Z-Score corrispondenti ai centili canonici tracciati da Growth 4 SIEDP.
 */
export const CANONICAL_PERCENTILES = [3, 10, 25, 50, 75, 90, 97] as const;
export const CANONICAL_SD_LINES = [-3, -2, -1, 0, 1, 2, 3] as const;
