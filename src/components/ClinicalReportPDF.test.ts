/**
 * Verifica della sanitizzazione dei glifi nel referto PDF.
 * I font standard PDF adottano la codifica WinAnsi: i simboli di disuguaglianza
 * debole usati dai criteri della Nota 39 AIFA non vi sono rappresentati e senza
 * sostituzione verrebbero resi con lettere errate.
 */
import { describe, it, expect } from 'vitest';
import { toPdfSafeText } from './ClinicalReportPDF';
import { evaluateAifaNote39 } from '../utils/clinicalCriteria';

/** Caratteri effettivamente rappresentabili nella codifica WinAnsi. */
const WIN_ANSI_SAFE = /^[\x20-\x7E -ÿ‘’“”–—•…€™]*$/;

describe('Sanitizzazione del testo per il referto PDF', () => {
  it('Dovrebbe sostituire i simboli di disuguaglianza debole', () => {
    expect(toPdfSafeText('Statura ≤ -3 SD')).toBe('Statura <= -3 SD');
    expect(toPdfSafeText('BMI ≥ 30')).toBe('BMI >= 30');
  });

  it('Dovrebbe preservare i simboli già rappresentabili in WinAnsi', () => {
    expect(toPdfSafeText('BMI 17.5 kg/m² · 50° centile · 8 µg/L')).toBe(
      'BMI 17.5 kg/m² · 50° centile · 8 µg/L',
    );
    expect(toPdfSafeText('Statura — Target Parentale')).toBe('Statura — Target Parentale');
  });

  it('Dovrebbe rendere stampabile ogni etichetta dei criteri Nota 39', () => {
    const results = evaluateAifaNote39(
      {
        ageYears: 9,
        heightZScore: -2.6,
        heightDeviationFromTargetSD: -1.9,
        growthVelocityZScore: -1.4,
        growthVelocityPercentile: 8,
        bmiPercentile: 45,
      },
      { ghPeakTest1: 5, ghPeakTest2: 6, birthWeightZScore: -2.3 },
    );

    const texts = results.flatMap((result) => [
      result.label,
      ...[...result.auxological, ...result.diagnostic].flatMap((c) => [c.label, c.detail]),
    ]);

    expect(texts.length).toBeGreaterThan(20);
    for (const text of texts) {
      expect(WIN_ANSI_SAFE.test(toPdfSafeText(text))).toBe(true);
    }
  });

  it('Dovrebbe essere idempotente', () => {
    const once = toPdfSafeText('Statura ≤ -3 SD e VC ≥ -1 SD');
    expect(toPdfSafeText(once)).toBe(once);
  });
});
