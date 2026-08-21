/**
 * Verifica dell'invariante normativo WHO sui cut-off del BMI.
 *
 * La Growth Reference WHO 5-19 anni è costruita in modo che a 19 anni le curve
 * di Z-Score si raccordino ai cut-off dell'adulto:
 *     Z = +1  ->  BMI 25 kg/m² (sovrappeso)
 *     Z = +2  ->  BMI 30 kg/m² (obesità)
 * I nodi LMS a 19 anni del dataset sono risolti numericamente su questi vincoli:
 * questo test ne impedisce la regressione a fronte di future modifiche.
 */
import { describe, it, expect } from 'vitest';
import { lookupLMS } from './referenceData';
import { calculateLMSValueFromZScore, calculateLMSZScore } from '../utils/auxologyEngine';
import type { Sex } from './types';

describe('Cut-off normativi WHO del BMI a 19 anni', () => {
  const sexes: Sex[] = ['M', 'F'];

  it('Dovrebbe far coincidere Z = +1 con un BMI di 25 kg/m²', () => {
    for (const sex of sexes) {
      const lms = lookupLMS('WHO_2006_2007', 'bmi', sex, 19)!.lms;
      expect(calculateLMSValueFromZScore(1, lms)).toBeCloseTo(25.0, 6);
    }
  });

  it('Dovrebbe far coincidere Z = +2 con un BMI di 30 kg/m²', () => {
    for (const sex of sexes) {
      const lms = lookupLMS('WHO_2006_2007', 'bmi', sex, 19)!.lms;
      expect(calculateLMSValueFromZScore(2, lms)).toBeCloseTo(30.0, 6);
    }
  });

  it('Dovrebbe riconoscere il BMI 25 / 30 come esattamente +1 / +2 SD', () => {
    for (const sex of sexes) {
      const lms = lookupLMS('WHO_2006_2007', 'bmi', sex, 19)!.lms;
      expect(calculateLMSZScore(25, lms)).toBeCloseTo(1.0, 6);
      expect(calculateLMSZScore(30, lms)).toBeCloseTo(2.0, 6);
    }
  });

  it('Dovrebbe mantenere mediana e code entro valori fisiologici a 19 anni', () => {
    for (const sex of sexes) {
      const lms = lookupLMS('WHO_2006_2007', 'bmi', sex, 19)!.lms;
      expect(lms.M).toBeGreaterThan(20);
      expect(lms.M).toBeLessThan(23);
      // Magrezza (-2 SD) e magrezza severa (-3 SD)
      expect(calculateLMSValueFromZScore(-2, lms)).toBeGreaterThan(15.5);
      expect(calculateLMSValueFromZScore(-2, lms)).toBeLessThan(18);
      expect(calculateLMSValueFromZScore(-3, lms)).toBeGreaterThan(14);
    }
  });

  it('Dovrebbe mantenere la mediana del BMI monotona nella fascia 5-19 anni', () => {
    for (const sex of sexes) {
      let previous = -Infinity;
      for (let age = 6; age <= 19.0001; age += 0.25) {
        const { M } = lookupLMS('WHO_2006_2007', 'bmi', sex, age)!.lms;
        expect(M).toBeGreaterThanOrEqual(previous - 1e-9);
        previous = M;
      }
    }
  });
});
