/**
 * Tabelle di Bayley-Pinneau — percentuale di statura adulta già raggiunta
 * in funzione dell'Età Ossea (atlante di Greulich & Pyle).
 *
 * Il metodo seleziona una delle tre tabelle in base allo scarto fra Età Ossea
 * ed Età Cronologica (accelerata / normale / ritardata) e applica:
 *     Statura Adulta Presunta = Statura Attuale / (%Matura / 100)
 *
 * ATTENZIONE (provenienza dei dati): valori APPROSSIMATI dalle tabelle
 * pubblicate, non trascritti verbatim. Da sostituire con la tabella ufficiale
 * prima di qualunque impiego clinico.
 */
import { monotoneCubic } from './curveBuilder';
import type { Sex } from './types';
import type { SkeletalMaturationClass } from '../utils/auxologyEngine';

type Knots = Array<[number, number]>;

/** Percentuale di statura adulta raggiunta — maturazione scheletrica NORMALE. */
const AVERAGE_M: Knots = [
  [6.0, 65.6], [7.0, 69.5], [8.0, 72.0], [9.0, 75.0], [10.0, 78.4], [10.5, 79.9],
  [11.0, 81.2], [11.5, 82.7], [12.0, 84.4], [12.5, 86.2], [13.0, 88.0],
  [13.5, 90.3], [14.0, 92.7], [14.5, 94.8], [15.0, 96.8], [15.5, 97.9],
  [16.0, 98.8], [16.5, 99.3], [17.0, 99.6], [17.5, 99.9], [18.0, 100.0],
];

const AVERAGE_F: Knots = [
  [6.0, 72.0], [7.0, 75.7], [8.0, 79.0], [9.0, 82.7], [9.5, 84.4], [10.0, 86.2],
  [10.5, 88.4], [11.0, 90.6], [11.5, 92.6], [12.0, 95.8], [12.5, 97.4],
  [13.0, 98.3], [13.5, 98.9], [14.0, 99.3], [14.5, 99.5], [15.0, 99.6],
  [15.5, 99.8], [16.0, 100.0], [17.0, 100.0], [18.0, 100.0],
];

/**
 * Scostamenti delle tabelle "accelerata" e "ritardata" rispetto alla normale.
 * A parità di Età Ossea il soggetto con maturazione accelerata ha già raggiunto
 * una quota maggiore della propria statura adulta; lo scarto si annulla in
 * prossimità della saldatura delle cartilagini di accrescimento.
 */
const ACCELERATED_DELTA: Knots = [
  [6.0, 1.6], [9.0, 1.4], [11.0, 1.1], [13.0, 0.8], [15.0, 0.4], [16.5, 0.1], [18.0, 0.0],
];

const RETARDED_DELTA: Knots = [
  [6.0, -2.2], [9.0, -1.9], [11.0, -1.5], [13.0, -1.1], [15.0, -0.5], [16.5, -0.1], [18.0, 0.0],
];

const curves = {
  M: monotoneCubic(AVERAGE_M),
  F: monotoneCubic(AVERAGE_F),
};

const deltas = {
  ACCELERATA: monotoneCubic(ACCELERATED_DELTA),
  RITARDATA: monotoneCubic(RETARDED_DELTA),
};

export const BAYLEY_PINNEAU_MIN_BONE_AGE = 6.0;
export const BAYLEY_PINNEAU_MAX_BONE_AGE = 18.0;

/**
 * Percentuale di statura adulta raggiunta per Età Ossea e classe di maturazione.
 * Il risultato è vincolato all'intervallo (0, 100].
 */
export function percentOfMatureHeight(
  boneAgeYears: number,
  sex: Sex,
  maturation: SkeletalMaturationClass,
): number {
  const clamped = Math.min(
    Math.max(boneAgeYears, BAYLEY_PINNEAU_MIN_BONE_AGE),
    BAYLEY_PINNEAU_MAX_BONE_AGE,
  );
  const base = curves[sex](clamped);
  const delta = maturation === 'NORMALE' ? 0 : deltas[maturation](clamped);
  const value = base + delta;
  return Math.min(100, Math.max(1, value));
}

/** true quando l'Età Ossea ricade nel dominio coperto dalle tabelle. */
export function isBoneAgeInRange(boneAgeYears: number): boolean {
  return (
    boneAgeYears >= BAYLEY_PINNEAU_MIN_BONE_AGE &&
    boneAgeYears <= BAYLEY_PINNEAU_MAX_BONE_AGE
  );
}
