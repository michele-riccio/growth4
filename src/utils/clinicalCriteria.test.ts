import { describe, it, expect } from 'vitest';
import {
  classifyAdiposity,
  evaluateAifaNote39,
  heightDeviationFromTargetSD,
  type AifaAuxologicalInput,
  type AifaClinicalInput,
} from './clinicalCriteria';

describe('Classificazione WHO dell’adiposità - fascia 0-5 anni', () => {
  const age = 3;

  it('Dovrebbe applicare i cut-off +2 / +3 SD', () => {
    expect(classifyAdiposity(1.5, age).category).toBe('NORMOPESO');
    expect(classifyAdiposity(2.0, age).category).toBe('NORMOPESO');
    expect(classifyAdiposity(2.01, age).category).toBe('SOVRAPPESO');
    expect(classifyAdiposity(3.0, age).category).toBe('SOVRAPPESO');
    expect(classifyAdiposity(3.01, age).category).toBe('OBESITA');
  });

  it('Non dovrebbe applicare la soglia +1 SD sotto i 5 anni', () => {
    // Sotto i 5 anni un BMI a +1.5 SD resta normopeso: è la differenza
    // sostanziale fra le due fasce normative WHO.
    const under = classifyAdiposity(1.5, 4.99);
    const over = classifyAdiposity(1.5, 5.0);
    expect(under.band).toBe('0-5');
    expect(under.category).toBe('NORMOPESO');
    expect(over.band).toBe('5-19');
    expect(over.category).toBe('SOVRAPPESO');
  });
});

describe('Classificazione WHO dell’adiposità - fascia 5-19 anni', () => {
  const age = 12;

  it('Dovrebbe applicare i cut-off +1 / +2 / +3 SD', () => {
    expect(classifyAdiposity(0.9, age).category).toBe('NORMOPESO');
    expect(classifyAdiposity(1.0, age).category).toBe('NORMOPESO');
    expect(classifyAdiposity(1.01, age).category).toBe('SOVRAPPESO');
    expect(classifyAdiposity(2.01, age).category).toBe('OBESITA');
    expect(classifyAdiposity(3.01, age).category).toBe('OBESITA_SEVERA');
  });

  it('Dovrebbe classificare la magrezza sotto -2 e -3 SD in entrambe le fasce', () => {
    for (const a of [3, 12]) {
      expect(classifyAdiposity(-1.99, a).category).toBe('NORMOPESO');
      expect(classifyAdiposity(-2.01, a).category).toBe('SOTTOPESO');
      expect(classifyAdiposity(-3.01, a).category).toBe('SEVERAMENTE_SOTTOPESO');
    }
  });

  it('Dovrebbe riportare la soglia superata e la gravità', () => {
    const obese = classifyAdiposity(2.5, age);
    expect(obese.thresholdCrossed).toBe(2);
    expect(obese.severity).toBe('critical');
    expect(classifyAdiposity(0, age).thresholdCrossed).toBeNull();
    expect(classifyAdiposity(0, age).severity).toBe('none');
  });
});

describe('Nota 39 AIFA - Deficit selettivo di GH', () => {
  const baseAux: AifaAuxologicalInput = {
    ageYears: 9,
    heightZScore: -1.0,
    heightDeviationFromTargetSD: -0.5,
    growthVelocityZScore: 0,
    growthVelocityPercentile: 50,
    bmiPercentile: 50,
  };
  const labOk: AifaClinicalInput = { ghPeakTest1: 5.2, ghPeakTest2: 6.1 };

  const ghd = (aux: Partial<AifaAuxologicalInput>, clinical: AifaClinicalInput = labOk) =>
    evaluateAifaNote39({ ...baseAux, ...aux }, clinical).find((r) => r.indication === 'GHD')!;

  it('Dovrebbe soddisfare il primo criterio con statura ≤ -3 SD', () => {
    expect(ghd({ heightZScore: -3.0 }).auxologicalMet).toBe(true);
    expect(ghd({ heightZScore: -2.99 }).auxologicalMet).toBe(false);
  });

  it('Dovrebbe soddisfare il secondo criterio con statura ≤ -2 SD e VC ≤ -1 SD', () => {
    expect(ghd({ heightZScore: -2.2, growthVelocityZScore: -1.4 }).auxologicalMet).toBe(true);
    expect(ghd({ heightZScore: -2.2, growthVelocityZScore: -0.5 }).auxologicalMet).toBe(false);
    expect(ghd({ heightZScore: -1.8, growthVelocityZScore: -1.4 }).auxologicalMet).toBe(false);
  });

  it('Dovrebbe soddisfare il terzo criterio sullo scarto dal Target Parentale', () => {
    expect(
      ghd({ heightDeviationFromTargetSD: -1.8, growthVelocityZScore: -2.3 }).auxologicalMet,
    ).toBe(true);
    expect(
      ghd({ heightDeviationFromTargetSD: -1.2, growthVelocityZScore: -2.3 }).auxologicalMet,
    ).toBe(false);
  });

  it('Dovrebbe richiedere due test di stimolo sotto soglia', () => {
    expect(ghd({ heightZScore: -3.5 }, { ghPeakTest1: 5, ghPeakTest2: 6 }).eligible).toBe(true);
    expect(ghd({ heightZScore: -3.5 }, { ghPeakTest1: 5, ghPeakTest2: 9 }).eligible).toBe(false);
    // Un solo test non è sufficiente: esito non valutabile
    const single = ghd({ heightZScore: -3.5 }, { ghPeakTest1: 5 });
    expect(single.eligible).toBe(false);
    expect(single.incomplete).toBe(true);
  });

  it('Dovrebbe elevare la soglia a 20 µg/L per il test GHRH + Arginina', () => {
    const clinical: AifaClinicalInput = {
      ghPeakTest1: 12,
      ghPeakTest2: 15,
      usesGhrhArginine: true,
    };
    expect(ghd({ heightZScore: -3.5 }, clinical).diagnosticMet).toBe(true);
    expect(ghd({ heightZScore: -3.5 }, { ghPeakTest1: 12, ghPeakTest2: 15 }).diagnosticMet).toBe(
      false,
    );
  });

  it('Non dovrebbe dichiarare eleggibile un paziente auxologicamente normale', () => {
    expect(ghd({}).eligible).toBe(false);
  });
});

describe('Nota 39 AIFA - Turner, SGA e Prader-Willi', () => {
  const aux: AifaAuxologicalInput = {
    ageYears: 8,
    heightZScore: -2.8,
    heightDeviationFromTargetSD: -2.0,
    growthVelocityZScore: -1.5,
    growthVelocityPercentile: 20,
    bmiPercentile: 60,
  };

  const find = (clinical: AifaClinicalInput, indication: string) =>
    evaluateAifaNote39(aux, clinical).find((r) => r.indication === indication)!;

  it('Dovrebbe richiedere il cariotipo per la sindrome di Turner', () => {
    expect(find({ karyotypeConfirmed: true }, 'TURNER').eligible).toBe(true);
    expect(find({ karyotypeConfirmed: false }, 'TURNER').eligible).toBe(false);
    const unknown = find({}, 'TURNER');
    expect(unknown.eligible).toBe(false);
    expect(unknown.incomplete).toBe(true);
  });

  it('Dovrebbe applicare i criteri cumulativi dell’indicazione SGA', () => {
    const eligible = find({ birthWeightZScore: -2.4 }, 'SGA');
    expect(eligible.eligible).toBe(true);
    // Statura a -2.4 SD: sopra la soglia SGA di -2.5 SD
    const tooTall = evaluateAifaNote39(
      { ...aux, heightZScore: -2.4 },
      { birthWeightZScore: -2.4 },
    ).find((r) => r.indication === 'SGA')!;
    expect(tooTall.eligible).toBe(false);
    // Sotto i 4 anni l'indicazione non si applica
    const tooYoung = evaluateAifaNote39(
      { ...aux, ageYears: 3.5 },
      { birthWeightZScore: -2.4 },
    ).find((r) => r.indication === 'SGA')!;
    expect(tooYoung.eligible).toBe(false);
  });

  it('Dovrebbe accettare la lunghezza alla nascita in alternativa al peso', () => {
    expect(find({ birthLengthZScore: -2.5 }, 'SGA').eligible).toBe(true);
    expect(find({ birthWeightZScore: -1.0, birthLengthZScore: -1.0 }, 'SGA').eligible).toBe(false);
  });

  it('Non dovrebbe richiedere test di stimolo per l’indicazione SGA', () => {
    expect(find({ birthWeightZScore: -2.4 }, 'SGA').diagnosticMet).toBe(true);
  });

  it('Dovrebbe escludere Prader-Willi in presenza di controindicazioni', () => {
    const ok: AifaClinicalInput = {
      geneticDiagnosisConfirmed: true,
      severeSleepApnea: false,
    };
    expect(find(ok, 'PRADER_WILLI').eligible).toBe(true);
    expect(find({ ...ok, severeSleepApnea: true }, 'PRADER_WILLI').eligible).toBe(false);

    // Obesità severa (BMI > 95° percentile) come controindicazione
    const obese = evaluateAifaNote39({ ...aux, bmiPercentile: 97 }, ok).find(
      (r) => r.indication === 'PRADER_WILLI',
    )!;
    expect(obese.eligible).toBe(false);
  });

  it('Dovrebbe valutare tutte e quattro le indicazioni previste dalla Nota', () => {
    const results = evaluateAifaNote39(aux, {});
    expect(results.map((r) => r.indication)).toEqual(['GHD', 'TURNER', 'SGA', 'PRADER_WILLI']);
  });
});

describe('Scarto staturale dal Target Parentale', () => {
  it('Dovrebbe azzerarsi quando il canale attuale coincide con il target', () => {
    // Paziente a -1 SD, target parentale a -1 SD della statura adulta mediana
    const adultMedian = 176.6;
    const adultSd = 6.6;
    const target = adultMedian - adultSd;
    expect(heightDeviationFromTargetSD(-1, target, adultMedian, adultSd)).toBeCloseTo(0, 10);
  });

  it('Dovrebbe risultare negativo per un paziente sotto il proprio target', () => {
    const adultMedian = 176.6;
    const adultSd = 6.6;
    expect(heightDeviationFromTargetSD(-2.5, adultMedian, adultMedian, adultSd)).toBeCloseTo(-2.5, 10);
    expect(heightDeviationFromTargetSD(-1, adultMedian + adultSd, adultMedian, adultSd)).toBeCloseTo(-2, 10);
  });
});
