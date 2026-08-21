/**
 * Stato globale reattivo di Growth 4 SIEDP.
 *
 * Il modello dello stato separa nettamente il DATO GREZZO (anagrafica e
 * misurazioni inserite dall'operatore) dal DATO DERIVATO (età decimale ed età
 * corretta, BMI, Z-Score, percentili, velocità di crescita, classificazione
 * dell'adiposità). Ogni mutazione che invalida i valori derivati — inserimento o
 * modifica di una visita, variazione dell'anagrafica, cambio dello standard di
 * riferimento — innesca il ricalcolo integrale della serie storica.
 *
 * Questa scelta garantisce che la commutazione fra SIEDP e WHO (o fra le carte
 * sindromiche) riallinei istantaneamente TUTTI gli Z-Score già in tabella, senza
 * possibilità di stati misti fra standard diversi.
 */
import { create } from 'zustand';
import {
  calculateBMI,
  calculateCorrectedAge,
  calculateDecimalAge,
  calculateLMSPercentile,
  calculateLMSZScore,
  calculateTargetParentalHeight,
  classifySkeletalMaturation,
  predictAdultHeightBayleyPinneau,
  predictAdultHeightKhamisRoche,
  type LMSParameters,
  type SkeletalMaturationClass,
} from '../utils/auxologyEngine';
import { assessGrowthVelocity, type GrowthVelocityAssessment } from '../utils/growthVelocity';
import {
  classifyAdiposity,
  heightDeviationFromTargetSD,
  type AdiposityAssessment,
  type AifaClinicalInput,
} from '../utils/clinicalCriteria';
import { getStandard, lookupLMS } from '../data/referenceData';
import type { MetricKey, Sex, StandardId } from '../data/types';
import {
  getKhamisRocheCoefficients,
  isKhamisRocheApplicable,
  KHAMIS_ROCHE_SEE_CM,
} from '../data/khamisRoche';
import { isBoneAgeInRange, percentOfMatureHeight } from '../data/bayleyPinneau';

export type { Sex };
export type ReferenceStandard = StandardId;

/** Firma del risolutore LMS accettata da addVisit, come da specifica. */
export type LMSResolver = (metric: MetricKey, age: number, sex: Sex) => LMSParameters | null;

/* --------------------------------- MODELLO --------------------------------- */

/** Misurazione grezza inserita dall'operatore. */
export interface VisitInput {
  id: string;
  visitDate: string;
  heightCm: number;
  weightKg: number;
  headCircumferenceCm?: number;
  waistCircumferenceCm?: number;
  boneAgeYears?: number;
  notes?: string;
}

/** Esito di una singola metrica rispetto allo standard selezionato. */
export interface MetricAssessment {
  value: number;
  zScore: number;
  percentile: number;
  /** true quando l'età esce dal dominio coperto dallo standard. */
  outOfRange: boolean;
}

/** Visita con l'intero corredo di valori derivati. */
export interface VisitRecord extends VisitInput {
  decimalAge: number;
  correctedAge?: number;
  /** Età effettivamente usata per la lettura delle tabelle LMS. */
  evaluationAge: number;
  /** true se alla visita si applica la correzione per prematurità. */
  correctionApplied: boolean;
  bmi: number;

  height: MetricAssessment | null;
  weight: MetricAssessment | null;
  bmiAssessment: MetricAssessment | null;
  headCircumference: MetricAssessment | null;
  waistCircumference: MetricAssessment | null;

  /** Campi piatti mantenuti per compatibilità con la specifica originale. */
  heightCm: number;
  heightZScore: number;
  heightPercentile: number;
  weightZScore: number;
  weightPercentile: number;
  bmiZScore: number;
  bmiPercentile: number;

  growthVelocity: GrowthVelocityAssessment | null;
  adiposity: AdiposityAssessment | null;
  skeletalMaturation: SkeletalMaturationClass | null;
}

export interface PatientProfile {
  firstName: string;
  lastName: string;
  birthDate: string;
  sex: Sex;
  gestationalWeeks: number;
  motherHeightCm: number;
  fatherHeightCm: number;
  /** Identificativo clinico interno (cartella / codice paziente). */
  recordId?: string;
}

export interface AdultHeightPrediction {
  khamisRoche: { predictedHeightCm: number; marginOfErrorCm: number } | null;
  bayleyPinneau: {
    predictedHeightCm: number;
    percentOfMatureHeight: number;
    maturation: SkeletalMaturationClass;
  } | null;
}

interface AuxologyState {
  patient: PatientProfile;
  /** Misurazioni grezze, ordinate per data di visita. */
  visits: VisitInput[];
  /** Serie derivata, ricalcolata a ogni mutazione. */
  records: VisitRecord[];
  selectedStandard: ReferenceStandard;
  /** Metrica attualmente tracciata dal modulo grafico. */
  selectedMetric: MetricKey;
  aifaInput: AifaClinicalInput;

  setPatient: (patient: Partial<PatientProfile>) => void;
  setSelectedStandard: (standard: ReferenceStandard) => void;
  setSelectedMetric: (metric: MetricKey) => void;
  setAifaInput: (input: Partial<AifaClinicalInput>) => void;

  addVisit: (visit: Omit<VisitInput, 'id'>, getLMS?: LMSResolver) => void;
  updateVisit: (id: string, patch: Partial<Omit<VisitInput, 'id'>>) => void;
  removeVisit: (id: string) => void;
  clearVisits: () => void;

  getTargetParental: () => { targetCm: number; rangeMinCm: number; rangeMaxCm: number };
  getLatestRecord: () => VisitRecord | null;
  getAdultHeightPrediction: () => AdultHeightPrediction;
  /** Scarto in SD fra la statura attuale e il Target Parentale. */
  getHeightDeviationFromTargetSD: () => number | null;
}

/* ------------------------------ UTILITY INTERNE ------------------------------ */

function newId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `visit-${Math.random().toString(36).slice(2)}-${performance.now().toString(36)}`;
}

/**
 * Mediana e SD staturale adulta dello standard selezionato, usate per esprimere
 * il Target Parentale in SD. Ricadono sullo standard SIEDP quando lo standard
 * corrente non copre la statura all'età adulta.
 */
function adultHeightReference(
  standard: StandardId,
  sex: Sex,
): { medianCm: number; sdCm: number } {
  const def = getStandard(standard).metrics.height;
  const age = def ? def.maxAge : 18;
  const result = lookupLMS(standard, 'height', sex, age) ?? lookupLMS('SIEDP_2006', 'height', sex, 18);
  if (!result) return { medianCm: sex === 'M' ? 176.6 : 162.5, sdCm: 6.5 };
  const { M, S } = result.lms;
  return { medianCm: M, sdCm: M * S };
}

function assessMetric(
  standard: StandardId,
  metric: MetricKey,
  sex: Sex,
  age: number,
  value: number | undefined,
): MetricAssessment | null {
  if (value === undefined || !Number.isFinite(value) || value <= 0) return null;
  const lookup = lookupLMS(standard, metric, sex, age);
  if (!lookup) return null;
  try {
    return {
      value,
      zScore: calculateLMSZScore(value, lookup.lms),
      percentile: calculateLMSPercentile(value, lookup.lms),
      outOfRange: lookup.outOfRange,
    };
  } catch {
    return null;
  }
}

/**
 * Ricalcolo integrale della serie storica.
 * La velocità di crescita di ogni visita è riferita alla visita immediatamente
 * precedente in ordine di età; la prima visita non ha VC definita.
 */
export function computeRecords(
  patient: PatientProfile,
  visits: VisitInput[],
  standard: StandardId,
  resolver?: LMSResolver,
): VisitRecord[] {
  const birthDate = new Date(patient.birthDate);
  if (Number.isNaN(birthDate.getTime())) return [];

  const partial = visits
    .map((visit) => {
      const visitDate = new Date(visit.visitDate);
      if (Number.isNaN(visitDate.getTime())) return null;

      let decimalAge: number;
      try {
        decimalAge = calculateDecimalAge(birthDate, visitDate);
      } catch {
        return null;
      }

      const correctedAge = calculateCorrectedAge(decimalAge, patient.gestationalWeeks);
      const correctionApplied = patient.gestationalWeeks < 37 && decimalAge <= 2.0;
      const evaluationAge = correctionApplied ? correctedAge : decimalAge;

      let bmi: number;
      try {
        bmi = calculateBMI(visit.weightKg, visit.heightCm);
      } catch {
        return null;
      }

      // Il risolutore esplicito, quando fornito, ha la precedenza sul registry.
      const readMetric = (metric: MetricKey, value: number | undefined): MetricAssessment | null => {
        if (!resolver) return assessMetric(standard, metric, patient.sex, evaluationAge, value);
        if (value === undefined || !Number.isFinite(value) || value <= 0) return null;
        const lms = resolver(metric, evaluationAge, patient.sex);
        if (!lms) return null;
        try {
          return {
            value,
            zScore: calculateLMSZScore(value, lms),
            percentile: calculateLMSPercentile(value, lms),
            outOfRange: false,
          };
        } catch {
          return null;
        }
      };

      const height = readMetric('height', visit.heightCm);
      const weight = readMetric('weight', visit.weightKg);
      const bmiAssessment = readMetric('bmi', bmi);
      const headCircumference = readMetric('headCircumference', visit.headCircumferenceCm);
      const waistCircumference = readMetric('waistCircumference', visit.waistCircumferenceCm);

      const record: VisitRecord = {
        ...visit,
        decimalAge,
        correctedAge: patient.gestationalWeeks < 37 ? correctedAge : undefined,
        evaluationAge,
        correctionApplied,
        bmi,
        height,
        weight,
        bmiAssessment,
        headCircumference,
        waistCircumference,
        heightCm: visit.heightCm,
        heightZScore: height?.zScore ?? NaN,
        heightPercentile: height?.percentile ?? NaN,
        weightZScore: weight?.zScore ?? NaN,
        weightPercentile: weight?.percentile ?? NaN,
        bmiZScore: bmiAssessment?.zScore ?? NaN,
        bmiPercentile: bmiAssessment?.percentile ?? NaN,
        growthVelocity: null,
        adiposity: bmiAssessment ? classifyAdiposity(bmiAssessment.zScore, evaluationAge) : null,
        skeletalMaturation:
          visit.boneAgeYears !== undefined
            ? classifySkeletalMaturation(visit.boneAgeYears, decimalAge)
            : null,
      };
      return record;
    })
    .filter((r): r is VisitRecord => r !== null)
    .sort((a, b) => a.decimalAge - b.decimalAge);

  // Velocità di crescita rispetto alla rilevazione precedente
  for (let i = 1; i < partial.length; i++) {
    const prev = partial[i - 1];
    const curr = partial[i];
    partial[i].growthVelocity = assessGrowthVelocity(
      standard,
      patient.sex,
      { ageYears: prev.evaluationAge, heightCm: prev.heightCm },
      { ageYears: curr.evaluationAge, heightCm: curr.heightCm },
    );
  }

  return partial;
}

const DEFAULT_PATIENT: PatientProfile = {
  firstName: '',
  lastName: '',
  birthDate: '',
  sex: 'M',
  gestationalWeeks: 40,
  motherHeightCm: 165,
  fatherHeightCm: 178,
  recordId: '',
};

export const useAuxologyStore = create<AuxologyState>((set, get) => {
  /** Applica una mutazione e ricalcola la serie derivata in un'unica transizione. */
  const recompute = (
    patient: PatientProfile,
    visits: VisitInput[],
    standard: StandardId,
    resolver?: LMSResolver,
  ) => ({
    patient,
    visits,
    selectedStandard: standard,
    records: computeRecords(patient, visits, standard, resolver),
  });

  return {
    patient: DEFAULT_PATIENT,
    visits: [],
    records: [],
    selectedStandard: 'SIEDP_2006',
    selectedMetric: 'height',
    aifaInput: {},

    setPatient: (updated) =>
      set((state) => {
        const patient = { ...state.patient, ...updated };
        return recompute(patient, state.visits, state.selectedStandard);
      }),

    setSelectedStandard: (standard) =>
      set((state) => recompute(state.patient, state.visits, standard)),

    setSelectedMetric: (metric) => set({ selectedMetric: metric }),

    setAifaInput: (input) => set((state) => ({ aifaInput: { ...state.aifaInput, ...input } })),

    addVisit: (visitData, getLMS) =>
      set((state) => {
        const visits = [...state.visits, { ...visitData, id: newId() }].sort(
          (a, b) => a.visitDate.localeCompare(b.visitDate),
        );
        return recompute(state.patient, visits, state.selectedStandard, getLMS);
      }),

    updateVisit: (id, patch) =>
      set((state) => {
        const visits = state.visits
          .map((v) => (v.id === id ? { ...v, ...patch } : v))
          .sort((a, b) => a.visitDate.localeCompare(b.visitDate));
        return recompute(state.patient, visits, state.selectedStandard);
      }),

    removeVisit: (id) =>
      set((state) => {
        const visits = state.visits.filter((v) => v.id !== id);
        return recompute(state.patient, visits, state.selectedStandard);
      }),

    clearVisits: () =>
      set((state) => recompute(state.patient, [], state.selectedStandard)),

    getTargetParental: () => {
      const { motherHeightCm, fatherHeightCm, sex } = get().patient;
      return calculateTargetParentalHeight(motherHeightCm, fatherHeightCm, sex);
    },

    getLatestRecord: () => {
      const { records } = get();
      return records.length > 0 ? records[records.length - 1] : null;
    },

    getHeightDeviationFromTargetSD: () => {
      const { patient, selectedStandard } = get();
      const latest = get().getLatestRecord();
      if (!latest || !latest.height) return null;
      const target = get().getTargetParental();
      const { medianCm, sdCm } = adultHeightReference(selectedStandard, patient.sex);
      return heightDeviationFromTargetSD(latest.height.zScore, target.targetCm, medianCm, sdCm);
    },

    getAdultHeightPrediction: () => {
      const { patient } = get();
      const latest = get().getLatestRecord();
      const empty: AdultHeightPrediction = { khamisRoche: null, bayleyPinneau: null };
      if (!latest) return empty;

      const prediction: AdultHeightPrediction = { khamisRoche: null, bayleyPinneau: null };

      if (isKhamisRocheApplicable(latest.decimalAge)) {
        const coeff = getKhamisRocheCoefficients(latest.decimalAge, patient.sex);
        const kr = predictAdultHeightKhamisRoche(
          latest.heightCm,
          latest.weightKg,
          patient.motherHeightCm,
          patient.fatherHeightCm,
          coeff,
        );
        prediction.khamisRoche = {
          predictedHeightCm: kr.predictedHeightCm,
          marginOfErrorCm: KHAMIS_ROCHE_SEE_CM[patient.sex],
        };
      }

      if (latest.boneAgeYears !== undefined && isBoneAgeInRange(latest.boneAgeYears)) {
        const maturation = classifySkeletalMaturation(latest.boneAgeYears, latest.decimalAge);
        const percent = percentOfMatureHeight(latest.boneAgeYears, patient.sex, maturation);
        const bp = predictAdultHeightBayleyPinneau(latest.heightCm, percent);
        prediction.bayleyPinneau = {
          predictedHeightCm: bp.predictedHeightCm,
          percentOfMatureHeight: percent,
          maturation,
        };
      }

      return prediction;
    },
  };
});
