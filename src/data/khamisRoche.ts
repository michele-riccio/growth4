/**
 * Coefficienti del modello di previsione Khamis-Roche.
 *
 *   H_adulta(pollici) = β0 + β1·H(pollici) + β2·W(libbre) + β3·MPH(pollici)
 *
 * Il metodo si applica fra 4 e 17.5 anni; i coefficienti sono tabulati a
 * intervalli semestrali e interpolati linearmente sull'Età Decimale esatta.
 * Errore standard di stima dichiarato dal modello: ±2.1 in (M), ±1.7 in (F).
 *
 * ATTENZIONE (provenienza dei dati): la tabella ufficiale dei β di Khamis-Roche
 * non è riprodotta qui. I coefficienti sono RICOSTRUITI numericamente imponendo
 * due vincoli di consistenza interna sullo standard SIEDP:
 *
 *   1) Identità sulla mediana — un soggetto con statura e peso esattamente
 *      mediani per età e con MPH pari alla statura adulta mediana del proprio
 *      sesso deve predire quella stessa statura adulta mediana.
 *   2) Conservazione dello SDS staturale — la sensibilità della previsione alla
 *      statura attuale è pari al rapporto fra la SD staturale adulta e la SD
 *      staturale all'età considerata, modulata dal peso relativo w(età) che il
 *      modello attribuisce al soggetto rispetto al target parentale.
 *
 * Il risultato riproduce il comportamento qualitativo documentato del modello
 * (peso crescente della statura attuale e decrescente del target parentale con
 * l'età, contributo ponderale piccolo e negativo) ma NON è clinicamente
 * validato: sostituire con la tabella pubblicata prima dell'uso clinico.
 */
import type { KhamisRocheCoefficients } from '../utils/auxologyEngine';
import { monotoneCubic } from './curveBuilder';
import { lookupLMS } from './referenceData';
import type { Sex } from './types';

export const KHAMIS_ROCHE_MIN_AGE = 4.0;
export const KHAMIS_ROCHE_MAX_AGE = 17.5;

const CM_PER_INCH = 2.54;
const LBS_PER_KG = 2.20462;

/** Statura adulta mediana di riferimento (cm) usata nella calibrazione. */
const ADULT_MEDIAN_CM: Record<Sex, number> = { M: 176.6, F: 162.5 };

/**
 * Peso relativo w(età) attribuito alla statura attuale rispetto al target
 * parentale: cresce con l'età man mano che il canale auxologico individuale
 * diventa più informativo della genetica parentale.
 */
const WEIGHT_ON_CURRENT_HEIGHT = monotoneCubic([
  [4.0, 0.55], [6.0, 0.62], [8.0, 0.69], [10.0, 0.76], [12.0, 0.83],
  [14.0, 0.90], [16.0, 0.95], [17.5, 0.97],
]);

/** Contributo ponderale (per libbra, in pollici): piccolo e negativo. */
const WEIGHT_BETA = monotoneCubic([
  [4.0, -0.0100], [8.0, -0.0090], [12.0, -0.0075], [15.0, -0.0055], [17.5, -0.0035],
]);

/** Errore standard di stima del modello, in centimetri. */
export const KHAMIS_ROCHE_SEE_CM: Record<Sex, number> = {
  M: 2.1 * CM_PER_INCH,
  F: 1.7 * CM_PER_INCH,
};

const cache = new Map<string, KhamisRocheCoefficients>();

/** SD staturale (cm) allo standard SIEDP per età e sesso: SD ≈ M · S per L ≈ 1. */
function heightSdCm(ageYears: number, sex: Sex): number {
  const result = lookupLMS('SIEDP_2006', 'height', sex, ageYears);
  if (!result) throw new Error('Statura non disponibile sullo standard SIEDP.');
  const { M, S } = result.lms;
  return M * S;
}

function medianHeightCm(ageYears: number, sex: Sex): number {
  const result = lookupLMS('SIEDP_2006', 'height', sex, ageYears);
  if (!result) throw new Error('Statura non disponibile sullo standard SIEDP.');
  return result.lms.M;
}

function medianWeightKg(ageYears: number, sex: Sex): number {
  const result = lookupLMS('SIEDP_2006', 'weight', sex, ageYears);
  if (!result) throw new Error('Peso non disponibile sullo standard SIEDP.');
  return result.lms.M;
}

/**
 * Coefficienti calibrati per l'età decimale e il sesso indicati.
 * L'età viene troncata al dominio di validità del metodo (4 - 17.5 anni).
 */
export function getKhamisRocheCoefficients(
  ageYears: number,
  sex: Sex,
): KhamisRocheCoefficients {
  const age = Math.min(Math.max(ageYears, KHAMIS_ROCHE_MIN_AGE), KHAMIS_ROCHE_MAX_AGE);
  // Griglia semestrale, come nella tabella pubblicata
  const gridAge = Math.round(age * 2) / 2;
  const key = `${sex}|${gridAge}`;
  const cached = cache.get(key);
  if (cached) return cached;

  const adultCm = ADULT_MEDIAN_CM[sex];
  const adultSdCm = heightSdCm(18, sex);
  const w = WEIGHT_ON_CURRENT_HEIGHT(gridAge);

  // β1 in pollici/pollice: adimensionale, invariante rispetto alla conversione.
  const beta1 = (w * adultSdCm) / heightSdCm(gridAge, sex);
  // Il residuo del peso predittivo è attribuito al target parentale.
  const beta3 = 1 - w;
  const beta2 = WEIGHT_BETA(gridAge);

  // β0 chiude l'identità sulla mediana.
  const medianHIn = medianHeightCm(gridAge, sex) / CM_PER_INCH;
  const medianWLbs = medianWeightKg(gridAge, sex) * LBS_PER_KG;
  const adultIn = adultCm / CM_PER_INCH;
  const beta0 = adultIn - beta1 * medianHIn - beta2 * medianWLbs - beta3 * adultIn;

  const coefficients: KhamisRocheCoefficients = { beta0, beta1, beta2, beta3 };
  cache.set(key, coefficients);
  return coefficients;
}

/** true quando l'età ricade nel dominio di applicabilità del metodo. */
export function isKhamisRocheApplicable(ageYears: number): boolean {
  return ageYears >= KHAMIS_ROCHE_MIN_AGE && ageYears <= KHAMIS_ROCHE_MAX_AGE;
}
