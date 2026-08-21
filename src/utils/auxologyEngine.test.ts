import { describe, it, expect } from 'vitest';
import {
  calculateBMI,
  calculateCorrectedAge,
  calculateDecimalAge,
  calculateGrowthVelocity,
  calculateLMSPercentile,
  calculateLMSValueFromZScore,
  calculateLMSZScore,
  calculateTargetParentalHeight,
  classifySkeletalMaturation,
  erfc,
  interpolateLMS,
  normalCDF,
  percentileToZScore,
  predictAdultHeightBayleyPinneau,
  predictAdultHeightKhamisRoche,
  type LMSParameters,
} from './auxologyEngine';

describe('Engine Matematico Auxologico - Validazione LMS', () => {
  const sampleLMS: LMSParameters = { L: 0.125, M: 138.5, S: 0.042 };

  it('Dovrebbe calcolare Z-Score = 0 in corrispondenza della mediana M', () => {
    expect(calculateLMSZScore(138.5, sampleLMS)).toBeCloseTo(0.0, 4);
  });

  it('Dovrebbe restituire il 50° percentile esatto per il valore M', () => {
    expect(calculateLMSPercentile(138.5, sampleLMS)).toBeCloseTo(50.0, 2);
  });

  it('Dovrebbe invertire esattamente lo Z-Score alla coordinata reale', () => {
    const targetZ = 1.96;
    const value = calculateLMSValueFromZScore(targetZ, sampleLMS);
    expect(calculateLMSZScore(value, sampleLMS)).toBeCloseTo(targetZ, 4);
  });

  it('Dovrebbe applicare il ramo logaritmico quando L tende a zero', () => {
    const lognormal: LMSParameters = { L: 0, M: 16.4, S: 0.11 };
    // Con L = 0 la trasformazione è log-normale: Z = ln(X/M) / S
    const value = 18.0;
    expect(calculateLMSZScore(value, lognormal)).toBeCloseTo(Math.log(value / 16.4) / 0.11, 10);
    expect(calculateLMSValueFromZScore(1, lognormal)).toBeCloseTo(16.4 * Math.exp(0.11), 10);
  });

  it('Dovrebbe garantire la reciprocità Z -> valore -> Z su tutto il range clinico', () => {
    const curves: LMSParameters[] = [
      { L: 1.0, M: 110.5, S: 0.039 },
      { L: -1.2, M: 15.6, S: 0.088 },
      { L: -0.6, M: 19.0, S: 0.13 },
      { L: 0, M: 51.4, S: 0.029 },
    ];
    for (const lms of curves) {
      for (const z of [-3, -2.5, -2, -1, -0.5, 0, 0.5, 1, 2, 2.5, 3]) {
        const value = calculateLMSValueFromZScore(z, lms);
        expect(value).toBeGreaterThan(0);
        expect(calculateLMSZScore(value, lms)).toBeCloseTo(z, 9);
      }
    }
  });

  it('Dovrebbe rifiutare valori antropometrici o parametri non positivi', () => {
    const lms: LMSParameters = { L: 1, M: 100, S: 0.04 };
    expect(() => calculateLMSZScore(0, lms)).toThrow();
    expect(() => calculateLMSZScore(-5, lms)).toThrow();
    expect(() => calculateLMSZScore(100, { L: 1, M: 0, S: 0.04 })).toThrow();
    expect(() => calculateLMSZScore(100, { L: 1, M: 100, S: 0 })).toThrow();
  });

  it('Dovrebbe mantenere la monotonia della trasformazione inversa', () => {
    const lms: LMSParameters = { L: -1.5, M: 17.2, S: 0.12 };
    let previous = -Infinity;
    for (let z = -3; z <= 3.001; z += 0.25) {
      const value = calculateLMSValueFromZScore(z, lms);
      expect(value).toBeGreaterThan(previous);
      previous = value;
    }
  });
});

describe('Engine Matematico Auxologico - Distribuzione normale', () => {
  it('Dovrebbe calcolare erfc(0) = 1', () => {
    expect(erfc(0)).toBeCloseTo(1.0, 7);
  });

  it('Dovrebbe rispettare la simmetria erfc(-x) = 2 - erfc(x)', () => {
    for (const x of [0.25, 0.5, 1.0, 1.5, 2.0, 2.5]) {
      expect(erfc(-x)).toBeCloseTo(2 - erfc(x), 7);
    }
  });

  it('Dovrebbe riprodurre i percentili della normale standard alle SD canoniche', () => {
    expect(normalCDF(0) * 100).toBeCloseTo(50, 5);
    expect(normalCDF(-3) * 100).toBeCloseTo(0.135, 3);
    expect(normalCDF(-2) * 100).toBeCloseTo(2.275, 3);
    expect(normalCDF(-1) * 100).toBeCloseTo(15.866, 3);
    expect(normalCDF(1) * 100).toBeCloseTo(84.134, 3);
    expect(normalCDF(2) * 100).toBeCloseTo(97.725, 3);
    expect(normalCDF(3) * 100).toBeCloseTo(99.865, 3);
  });

  it('Dovrebbe collocare le costanti Z dei centili canonici entro 0.02 punti percentuali', () => {
    // Costanti arrotondate a tre decimali usate dal modulo grafico per le linee
    // 3° / 10° / 25° / 50° / 75° / 90° / 97°.
    const constants: Array<[number, number]> = [
      [-1.881, 3], [-1.282, 10], [-0.674, 25], [0, 50],
      [0.674, 75], [1.282, 90], [1.881, 97],
    ];
    for (const [z, percentile] of constants) {
      expect(Math.abs(normalCDF(z) * 100 - percentile)).toBeLessThan(0.02);
    }
  });

  it('Dovrebbe invertire la CDF normale (percentile -> Z)', () => {
    for (const p of [0.5, 3, 10, 25, 50, 75, 90, 97, 99.5]) {
      const z = percentileToZScore(p);
      expect(normalCDF(z) * 100).toBeCloseTo(p, 4);
    }
    expect(percentileToZScore(50)).toBeCloseTo(0, 9);
    expect(() => percentileToZScore(0)).toThrow();
    expect(() => percentileToZScore(100)).toThrow();
  });
});

describe('Engine Matematico Auxologico - Temporalità e Target', () => {
  it("Dovrebbe calcolare l'Età Decimale esatta considerando anni bisestili", () => {
    const birth = new Date('2012-02-29');
    const visit = new Date('2022-02-28');
    expect(calculateDecimalAge(birth, visit)).toBeCloseTo(10.0, 1);
  });

  it("Dovrebbe usare l'anno gregoriano medio di 365.2425 giorni", () => {
    const birth = new Date('2020-01-01T00:00:00Z');
    const visit = new Date('2021-01-01T00:00:00Z');
    // 2020 è bisestile: 366 giorni solari
    expect(calculateDecimalAge(birth, visit)).toBeCloseTo(366 / 365.2425, 10);
  });

  it('Dovrebbe restituire età zero il giorno stesso della nascita', () => {
    const birth = new Date('2019-06-10T00:00:00Z');
    expect(calculateDecimalAge(birth, birth)).toBe(0);
  });

  it('Dovrebbe rifiutare una visita antecedente alla nascita', () => {
    const birth = new Date('2019-06-10');
    const visit = new Date('2019-06-09');
    expect(() => calculateDecimalAge(birth, visit)).toThrow();
  });

  it("Dovrebbe applicare l'Età Corretta ai nati pretermine entro i 2 anni", () => {
    const birth = new Date('2023-01-01');
    const visit = new Date('2023-07-01');
    const age = calculateDecimalAge(birth, visit);
    const corrected = calculateCorrectedAge(age, 32);
    expect(corrected).toBeLessThan(age);
    expect(age - corrected).toBeCloseTo(8 / 52.1775, 3);
  });

  it("Non dovrebbe correggere l'età dei nati a termine (>= 37 settimane)", () => {
    expect(calculateCorrectedAge(1.5, 37)).toBe(1.5);
    expect(calculateCorrectedAge(1.5, 40)).toBe(1.5);
    expect(calculateCorrectedAge(1.5, 42)).toBe(1.5);
  });

  it("Dovrebbe sospendere la correzione oltre i 2 anni di età", () => {
    expect(calculateCorrectedAge(2.01, 30)).toBe(2.01);
    expect(calculateCorrectedAge(2.0, 30)).toBeLessThan(2.0);
  });

  it("Non dovrebbe mai restituire un'Età Corretta negativa", () => {
    // Grande prematuro valutato pochi giorni dopo la nascita
    expect(calculateCorrectedAge(0.02, 24)).toBe(0);
  });

  it('Dovrebbe calcolare il Target Parentale Tanner con range ±8.5 cm', () => {
    const targetMale = calculateTargetParentalHeight(165, 178, 'M');
    expect(targetMale.targetCm).toBe(178);
    expect(targetMale.rangeMinCm).toBe(169.5);
    expect(targetMale.rangeMaxCm).toBe(186.5);
  });

  it('Dovrebbe applicare il dimorfismo sessuale al Target Parentale', () => {
    const female = calculateTargetParentalHeight(165, 178, 'F');
    expect(female.targetCm).toBe(165);
    expect(female.rangeMinCm).toBe(156.5);
    expect(female.rangeMaxCm).toBe(173.5);
    // Lo scarto fra i due sessi a parità di genitori è esattamente 13 cm
    expect(calculateTargetParentalHeight(165, 178, 'M').targetCm - female.targetCm).toBe(13);
  });
});

describe('Engine Matematico Auxologico - Metriche derivate', () => {
  it('Dovrebbe calcolare il BMI in kg/m²', () => {
    expect(calculateBMI(20, 110)).toBeCloseTo(20 / 1.21, 10);
    expect(() => calculateBMI(0, 110)).toThrow();
    expect(() => calculateBMI(20, 0)).toThrow();
  });

  it('Dovrebbe annualizzare la Velocità di Crescita', () => {
    expect(calculateGrowthVelocity(110, 5.0, 116, 6.0)).toBeCloseTo(6.0, 10);
    expect(calculateGrowthVelocity(110, 5.0, 113, 5.5)).toBeCloseTo(6.0, 10);
    expect(calculateGrowthVelocity(110, 5.0, 116, 5.0)).toBeNull();
    expect(calculateGrowthVelocity(110, 6.0, 116, 5.0)).toBeNull();
  });

  it('Dovrebbe interpolare linearmente i tre parametri LMS', () => {
    const lower: LMSParameters = { L: 1.0, M: 100, S: 0.04 };
    const upper: LMSParameters = { L: 0.5, M: 110, S: 0.06 };
    expect(interpolateLMS(lower, upper, 0)).toEqual(lower);
    expect(interpolateLMS(lower, upper, 1)).toEqual(upper);
    const mid = interpolateLMS(lower, upper, 0.5);
    expect(mid.L).toBeCloseTo(0.75, 10);
    expect(mid.M).toBeCloseTo(105, 10);
    expect(mid.S).toBeCloseTo(0.05, 10);
    // Il fattore viene vincolato all'intervallo [0, 1]
    expect(interpolateLMS(lower, upper, -1)).toEqual(lower);
    expect(interpolateLMS(lower, upper, 2)).toEqual(upper);
  });

  it('Dovrebbe classificare la maturazione scheletrica sullo scarto EO - EC', () => {
    expect(classifySkeletalMaturation(10.0, 10.0)).toBe('NORMALE');
    expect(classifySkeletalMaturation(10.9, 10.0)).toBe('NORMALE');
    expect(classifySkeletalMaturation(11.0, 10.0)).toBe('ACCELERATA');
    expect(classifySkeletalMaturation(9.0, 10.0)).toBe('RITARDATA');
    expect(classifySkeletalMaturation(9.1, 10.0)).toBe('NORMALE');
  });
});

describe('Engine Matematico Auxologico - Previsione statura adulta', () => {
  it('Dovrebbe applicare la regressione Khamis-Roche in unità imperiali', () => {
    const coeff = { beta0: 10, beta1: 0.8, beta2: -0.01, beta3: 0.25 };
    const heightCm = 140;
    const weightKg = 35;
    const motherCm = 165;
    const fatherCm = 178;

    const expectedInches =
      coeff.beta0 +
      coeff.beta1 * (heightCm / 2.54) +
      coeff.beta2 * (weightKg * 2.20462) +
      coeff.beta3 * (((motherCm + fatherCm) / 2) / 2.54);

    const result = predictAdultHeightKhamisRoche(heightCm, weightKg, motherCm, fatherCm, coeff);
    expect(result.predictedHeightCm).toBeCloseTo(expectedInches * 2.54, 9);
  });

  it('Dovrebbe proiettare la statura adulta con Bayley-Pinneau', () => {
    // Al 100% di maturazione la statura attuale coincide con quella finale
    expect(predictAdultHeightBayleyPinneau(170, 100).predictedHeightCm).toBeCloseTo(170, 10);
    expect(predictAdultHeightBayleyPinneau(140, 80).predictedHeightCm).toBeCloseTo(175, 10);
    expect(() => predictAdultHeightBayleyPinneau(140, 0)).toThrow();
    expect(() => predictAdultHeightBayleyPinneau(140, 120)).toThrow();
  });
});
