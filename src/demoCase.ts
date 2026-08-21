/**
 * Caso dimostrativo per la validazione del rendering e delle logiche cliniche.
 *
 * Profilo: maschio nato a termine, con canale auxologico progressivamente
 * deficitario rispetto al Target Parentale e velocità di crescita in calo —
 * lo scenario tipico che attiva la verifica dei criteri della Nota 39 AIFA.
 */
import type { PatientProfile, VisitInput } from './store/useAuxologyStore';

export const DEMO_PATIENT: PatientProfile = {
  firstName: 'Mario',
  lastName: 'Rossi',
  birthDate: '2015-03-12',
  sex: 'M',
  gestationalWeeks: 40,
  motherHeightCm: 168,
  fatherHeightCm: 182,
  recordId: 'AUX-2024-0117',
};

export const DEMO_VISITS: Array<Omit<VisitInput, 'id'>> = [
  { visitDate: '2019-03-20', heightCm: 96.5, weightKg: 14.2 },
  { visitDate: '2020-03-18', heightCm: 102.0, weightKg: 16.0 },
  { visitDate: '2021-03-22', heightCm: 107.4, weightKg: 17.9 },
  { visitDate: '2022-03-15', heightCm: 112.1, weightKg: 19.8 },
  { visitDate: '2023-03-21', heightCm: 116.3, weightKg: 21.9 },
  { visitDate: '2024-03-19', heightCm: 119.8, weightKg: 24.1, boneAgeYears: 7.5 },
  { visitDate: '2025-03-18', heightCm: 123.0, weightKg: 26.5, boneAgeYears: 8.5 },
];
