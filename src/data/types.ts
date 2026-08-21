/**
 * Tipi condivisi del layer dati auxologico.
 */
import type { LMSParameters } from '../utils/auxologyEngine';

export type Sex = 'M' | 'F';

export type MetricKey =
  | 'height'
  | 'weight'
  | 'bmi'
  | 'headCircumference'
  | 'waistCircumference';

export type StandardId =
  | 'SIEDP_2006'
  | 'WHO_2006_2007'
  | 'ACHONDROPLASIA'
  | 'DOWN'
  | 'TURNER'
  | 'PRADER_WILLI';

/**
 * Qualifica la provenienza dei parametri LMS erogati.
 *  - OFFICIAL_LMS : tabella LMS ufficiale importata verbatim dalla fonte.
 *  - MODELLED     : curva ricostruita per interpolazione da valori mediani e di
 *                   dispersione pubblicati; forma corretta, NON validata clinicamente.
 */
export type DataProvenance = 'OFFICIAL_LMS' | 'MODELLED';

/** Riga di una tabella LMS densa, indicizzata per età decimale. */
export interface LMSRow extends LMSParameters {
  age: number;
}

/** Tabella LMS densa per una combinazione standard × metrica × sesso. */
export interface LMSTable {
  minAge: number;
  maxAge: number;
  step: number;
  rows: LMSRow[];
}

/**
 * Specifica di una curva: nodi di ancoraggio per mediana (M), skewness (L)
 * e coefficiente di variazione (S), espressi come coppie [etàAnni, valore].
 * I nodi vengono infittiti dal curve builder tramite interpolazione monotona.
 */
export interface CurveSpec {
  m: Array<[number, number]>;
  l: Array<[number, number]>;
  s: Array<[number, number]>;
}

/** Definizione di una metrica all'interno di uno standard di riferimento. */
export interface MetricDefinition {
  label: string;
  unit: string;
  minAge: number;
  maxAge: number;
  curves: Record<Sex, CurveSpec>;
}

/** Definizione completa di uno standard di riferimento auxologico. */
export interface StandardDefinition {
  id: StandardId;
  label: string;
  shortLabel: string;
  source: string;
  provenance: DataProvenance;
  minAge: number;
  maxAge: number;
  /** Colore di accento usato dal modulo grafico per le curve dello standard. */
  accent: string;
  /** true quando lo standard è specifico per un solo sesso (es. Turner). */
  sexRestriction?: Sex;
  metrics: Partial<Record<MetricKey, MetricDefinition>>;
}

export const METRIC_LABELS: Record<MetricKey, string> = {
  height: 'Statura',
  weight: 'Peso',
  bmi: 'BMI',
  headCircumference: 'Circonferenza cranica',
  waistCircumference: 'Circonferenza vita',
};

export const METRIC_UNITS: Record<MetricKey, string> = {
  height: 'cm',
  weight: 'kg',
  bmi: 'kg/m²',
  headCircumference: 'cm',
  waistCircumference: 'cm',
};
