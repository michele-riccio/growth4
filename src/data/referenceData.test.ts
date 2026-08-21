import { describe, it, expect } from 'vitest';
import {
  availableMetrics,
  getLMSTable,
  listStandards,
  listStandardsForSex,
  lookupLMS,
  makeLMSResolver,
  metricAgeDomain,
} from './referenceData';
import { monotoneCubic } from './curveBuilder';
import { calculateLMSValueFromZScore, calculateLMSZScore } from '../utils/auxologyEngine';
import type { MetricKey, Sex, StandardId } from './types';

describe('Curve builder - interpolazione cubica monotona', () => {
  it('Dovrebbe passare esattamente per i nodi di ancoraggio', () => {
    const f = monotoneCubic([[0, 50], [1, 76], [2, 87.5], [5, 110.5]]);
    expect(f(0)).toBeCloseTo(50, 10);
    expect(f(1)).toBeCloseTo(76, 10);
    expect(f(2)).toBeCloseTo(87.5, 10);
    expect(f(5)).toBeCloseTo(110.5, 10);
  });

  it('Dovrebbe preservare la monotonia senza overshoot fra i nodi', () => {
    const knots: Array<[number, number]> = [[0, 50], [0.5, 68], [1, 76], [2, 87.5], [3, 96.5]];
    const f = monotoneCubic(knots);
    let previous = -Infinity;
    for (let x = 0; x <= 3.0001; x += 0.01) {
      const y = f(x);
      expect(y).toBeGreaterThanOrEqual(previous - 1e-9);
      expect(y).toBeGreaterThanOrEqual(50 - 1e-9);
      expect(y).toBeLessThanOrEqual(96.5 + 1e-9);
      previous = y;
    }
  });

  it('Non dovrebbe estrapolare fuori dal dominio dei nodi', () => {
    const f = monotoneCubic([[2, 10], [4, 20]]);
    expect(f(-5)).toBe(10);
    expect(f(99)).toBe(20);
  });

  it('Dovrebbe rifiutare nodi non ordinabili o vuoti', () => {
    expect(() => monotoneCubic([])).toThrow();
    expect(() => monotoneCubic([[1, 2], [1, 3]])).toThrow();
  });
});

describe('Registry degli standard auxologici', () => {
  const sexes: Sex[] = ['M', 'F'];

  it('Dovrebbe esporre i sei standard previsti dalle specifiche', () => {
    const ids = listStandards().map((s) => s.id);
    expect(ids).toEqual([
      'SIEDP_2006',
      'WHO_2006_2007',
      'ACHONDROPLASIA',
      'DOWN',
      'TURNER',
      'PRADER_WILLI',
    ]);
  });

  it('Dovrebbe escludere la sindrome di Turner dagli standard per il sesso maschile', () => {
    expect(listStandardsForSex('M').map((s) => s.id)).not.toContain('TURNER');
    expect(listStandardsForSex('F').map((s) => s.id)).toContain('TURNER');
  });

  it('Dovrebbe produrre tabelle LMS valide per ogni combinazione erogata', () => {
    for (const standard of listStandards()) {
      for (const metric of availableMetrics(standard.id)) {
        for (const sex of sexes) {
          const table = getLMSTable(standard.id, metric, sex);
          expect(table).not.toBeNull();
          expect(table!.rows.length).toBeGreaterThan(10);

          let previousAge = -Infinity;
          for (const row of table!.rows) {
            expect(row.age).toBeGreaterThan(previousAge);
            previousAge = row.age;
            expect(Number.isFinite(row.L)).toBe(true);
            expect(row.M).toBeGreaterThan(0);
            expect(row.S).toBeGreaterThan(0);
            // Vincolo di validità della trasformazione inversa: per L != 0 il
            // termine (1 + L*S*Z) deve restare strettamente positivo su tutto
            // l'intervallo tracciato (±3 SD) più un margine di sicurezza.
            // Equivale a |L*S| < 1/3.5 su ogni riga della tabella.
            if (Math.abs(row.L) >= 0.0001) {
              expect(1 + row.L * row.S * 3.5).toBeGreaterThan(0);
              expect(1 + row.L * row.S * -3.5).toBeGreaterThan(0);
            }
          }
        }
      }
    }
  });

  it('Dovrebbe garantire curve centili strettamente ordinate a ogni età', () => {
    const zs = [-3, -2, -1, 0, 1, 2, 3];
    for (const standard of listStandards()) {
      for (const metric of availableMetrics(standard.id)) {
        for (const sex of sexes) {
          const table = getLMSTable(standard.id, metric, sex)!;
          for (const row of table.rows) {
            const values = zs.map((z) => calculateLMSValueFromZScore(z, row));
            for (let i = 1; i < values.length; i++) {
              expect(values[i]).toBeGreaterThan(values[i - 1]);
            }
            expect(values[0]).toBeGreaterThan(0);
          }
        }
      }
    }
  });

  it('Dovrebbe mantenere plausibile la dispersione delle curve a ±3 SD', () => {
    // Una coda destra che superi 2.3 volte la mediana segnala parametri L/S
    // incoerenti fra loro, non una reale caratteristica della popolazione.
    for (const standard of listStandards()) {
      for (const metric of availableMetrics(standard.id)) {
        for (const sex of sexes) {
          const table = getLMSTable(standard.id, metric, sex)!;
          for (const row of table.rows) {
            const upper = calculateLMSValueFromZScore(3, row);
            const lower = calculateLMSValueFromZScore(-3, row);
            expect(Number.isFinite(upper)).toBe(true);
            expect(upper / row.M).toBeLessThan(2.3);
            expect(lower / row.M).toBeGreaterThan(0.4);
          }
        }
      }
    }
  });

  it('Dovrebbe restituire Z = 0 quando il valore coincide con la mediana', () => {
    for (const standard of listStandards()) {
      for (const metric of availableMetrics(standard.id)) {
        for (const sex of sexes) {
          const domain = metricAgeDomain(standard.id, metric)!;
          const age = (domain.minAge + domain.maxAge) / 2;
          const lookup = lookupLMS(standard.id, metric, sex, age)!;
          expect(calculateLMSZScore(lookup.lms.M, lookup.lms)).toBeCloseTo(0, 10);
        }
      }
    }
  });

  it('Dovrebbe interpolare linearmente fra due nodi tabellari adiacenti', () => {
    const table = getLMSTable('SIEDP_2006', 'height', 'M')!;
    const i = Math.floor(table.rows.length / 2);
    const lower = table.rows[i];
    const upper = table.rows[i + 1];
    const midAge = (lower.age + upper.age) / 2;
    const lookup = lookupLMS('SIEDP_2006', 'height', 'M', midAge)!;
    expect(lookup.lms.M).toBeCloseTo((lower.M + upper.M) / 2, 9);
    expect(lookup.lms.L).toBeCloseTo((lower.L + upper.L) / 2, 9);
    expect(lookup.lms.S).toBeCloseTo((lower.S + upper.S) / 2, 9);
    expect(lookup.outOfRange).toBe(false);
  });

  it("Dovrebbe troncare al dominio e segnalare l'età fuori range senza estrapolare", () => {
    const below = lookupLMS('SIEDP_2006', 'waistCircumference', 'M', 2)!;
    expect(below.outOfRange).toBe(true);
    expect(below.effectiveAge).toBe(5);

    const above = lookupLMS('WHO_2006_2007', 'height', 'F', 25)!;
    expect(above.outOfRange).toBe(true);
    expect(above.effectiveAge).toBe(19);

    const inside = lookupLMS('WHO_2006_2007', 'height', 'F', 10)!;
    expect(inside.outOfRange).toBe(false);
  });

  it('Dovrebbe restituire null per le metriche non erogate da uno standard', () => {
    expect(lookupLMS('WHO_2006_2007', 'waistCircumference', 'M', 10)).toBeNull();
    expect(lookupLMS('TURNER', 'bmi', 'F', 10)).toBeNull();
    expect(getLMSTable('ACHONDROPLASIA', 'weight', 'M')).toBeNull();
  });

  it('Dovrebbe esporre un resolver conforme alla firma getLMS', () => {
    const resolve = makeLMSResolver('SIEDP_2006');
    const lms = resolve('height', 8, 'M');
    expect(lms).not.toBeNull();
    expect(lms!.M).toBeGreaterThan(120);
    expect(lms!.M).toBeLessThan(135);
    expect(resolve('waistCircumference' as MetricKey, 8, 'M')).not.toBeNull();
  });

  it('Dovrebbe riprodurre stature mediane fisiologiche alle età sentinella', () => {
    const checks: Array<[StandardId, Sex, number, number, number]> = [
      // standard, sesso, età, min atteso (cm), max atteso (cm)
      ['SIEDP_2006', 'M', 0, 48, 52],
      ['SIEDP_2006', 'M', 1, 74, 78],
      ['SIEDP_2006', 'M', 10, 136, 140],
      ['SIEDP_2006', 'M', 18, 174, 178],
      ['SIEDP_2006', 'F', 18, 160, 165],
      ['WHO_2006_2007', 'M', 5, 108, 112],
      ['WHO_2006_2007', 'F', 5, 107, 111],
      // Stature adulte attese nelle condizioni sindromiche
      ['TURNER', 'F', 18, 144, 149],
      ['ACHONDROPLASIA', 'M', 18, 127, 134],
      ['DOWN', 'M', 18, 153, 159],
    ];
    for (const [standard, sex, age, min, max] of checks) {
      const lookup = lookupLMS(standard, 'height', sex, age)!;
      expect(lookup.lms.M).toBeGreaterThanOrEqual(min);
      expect(lookup.lms.M).toBeLessThanOrEqual(max);
    }
  });

  it('Dovrebbe mantenere la statura mediana monotona crescente con l’età', () => {
    for (const standard of listStandards()) {
      for (const sex of sexes) {
        const table = getLMSTable(standard.id, 'height', sex);
        if (!table) continue;
        let previous = -Infinity;
        for (const row of table.rows) {
          expect(row.M).toBeGreaterThanOrEqual(previous - 1e-9);
          previous = row.M;
        }
      }
    }
  });
});
