/**
 * Riferimento per la Velocità di Crescita staturale (cm/anno).
 *
 * La Nota 39 AIFA esprime i criteri di rimborsabilità in SD di Velocità di
 * Crescita e in centili; occorre quindi una curva di riferimento per la VC.
 *
 * DERIVAZIONE: la VC attesa a una data età è ottenuta per differenziazione
 * numerica della mediana staturale dello standard selezionato, valutata
 * sull'intervallo centrato [età - 0.5, età + 0.5]. È l'incremento annuo di un
 * soggetto che percorre esattamente il 50° centile e coincide, per costruzione,
 * con la VC mediana di popolazione.
 *
 * La dispersione è modellata come frazione della VC attesa con un valore minimo
 * assoluto, riproducendo l'ordine di grandezza delle SD tabulate in letteratura
 * (≈ 1 cm/anno in età prepuberale). Le tabelle VC ufficiali, quando disponibili,
 * vanno sostituite a questo modello: vedi src/data/README.md.
 */
import { lookupLMS } from '../data/referenceData';
import type { MetricKey, Sex, StandardId } from '../data/types';
import { normalCDF } from './auxologyEngine';

/** Frazione della VC attesa assunta come SD, e pavimento assoluto (cm/anno). */
const VELOCITY_SD_FRACTION = 0.18;
const VELOCITY_SD_FLOOR_CM = 0.8;

const HEIGHT: MetricKey = 'height';

/** Velocità di Crescita mediana attesa (cm/anno) all'età indicata. */
export function expectedGrowthVelocity(
  standard: StandardId,
  sex: Sex,
  ageYears: number,
): number | null {
  const halfWindow = 0.5;
  const lower = lookupLMS(standard, HEIGHT, sex, Math.max(0, ageYears - halfWindow));
  const upper = lookupLMS(standard, HEIGHT, sex, ageYears + halfWindow);
  if (!lower || !upper) return null;

  const span = upper.effectiveAge - lower.effectiveAge;
  if (span <= 0) return null;
  return (upper.lms.M - lower.lms.M) / span;
}

/** SD della Velocità di Crescita (cm/anno) all'età indicata. */
export function growthVelocitySD(
  standard: StandardId,
  sex: Sex,
  ageYears: number,
): number | null {
  const expected = expectedGrowthVelocity(standard, sex, ageYears);
  if (expected === null) return null;
  return Math.max(Math.abs(expected) * VELOCITY_SD_FRACTION, VELOCITY_SD_FLOOR_CM);
}

export interface GrowthVelocityAssessment {
  velocityCmPerYear: number;
  expectedCmPerYear: number;
  sdCmPerYear: number;
  zScore: number;
  percentile: number;
  /** Età media dell'intervallo su cui la VC è stata misurata. */
  midAgeYears: number;
  /** Ampiezza dell'intervallo in anni: sotto 0.5 la stima è poco affidabile. */
  intervalYears: number;
  reliable: boolean;
}

/**
 * Valuta la Velocità di Crescita fra due rilevazioni successive e la converte
 * in Z-Score e percentile rispetto al riferimento dello standard selezionato.
 * Restituisce null se l'intervallo è nullo o lo standard non copre la statura.
 */
export function assessGrowthVelocity(
  standard: StandardId,
  sex: Sex,
  previous: { ageYears: number; heightCm: number },
  current: { ageYears: number; heightCm: number },
): GrowthVelocityAssessment | null {
  const intervalYears = current.ageYears - previous.ageYears;
  if (intervalYears <= 0) return null;

  const velocityCmPerYear = (current.heightCm - previous.heightCm) / intervalYears;
  const midAgeYears = (current.ageYears + previous.ageYears) / 2;

  const expected = expectedGrowthVelocity(standard, sex, midAgeYears);
  const sd = growthVelocitySD(standard, sex, midAgeYears);
  if (expected === null || sd === null || sd <= 0) return null;

  const zScore = (velocityCmPerYear - expected) / sd;

  return {
    velocityCmPerYear,
    expectedCmPerYear: expected,
    sdCmPerYear: sd,
    zScore,
    percentile: normalCDF(zScore) * 100,
    midAgeYears,
    intervalYears,
    // Intervalli inferiori a 6 mesi amplificano l'errore di misura staturale
    reliable: intervalYears >= 0.5,
  };
}
