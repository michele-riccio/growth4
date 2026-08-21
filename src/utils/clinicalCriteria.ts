/**
 * Criteri diagnostici e normativi applicati da Growth 4 SIEDP.
 *
 *  - Classificazione WHO dell'adiposità pediatrica (fasce 0-5 e 5-19 anni)
 *  - Verifica dei criteri di rimborsabilità dell'ormone della crescita (rGH)
 *    secondo la Nota 39 AIFA
 *
 * Tutte le funzioni sono pure: ricevono i valori già calcolati dal motore
 * auxologico e restituiscono l'esito della valutazione, senza effetti collaterali.
 * Gli esiti sono strumenti di SUPPORTO alla decisione clinica e non sostituiscono
 * la valutazione dello specialista.
 */

/* ------------------------------------------------------------------ *
 * CLASSIFICAZIONE WHO DELL'ADIPOSITÀ PEDIATRICA
 * ------------------------------------------------------------------ */

export type AdiposityCategory =
  | 'SEVERAMENTE_SOTTOPESO'
  | 'SOTTOPESO'
  | 'NORMOPESO'
  | 'SOVRAPPESO'
  | 'OBESITA'
  | 'OBESITA_SEVERA';

export type WhoAgeBand = '0-5' | '5-19';

export interface AdiposityAssessment {
  category: AdiposityCategory;
  label: string;
  /** Fascia normativa WHO applicata (i cut-off differiscono fra le due fasce). */
  band: WhoAgeBand;
  bmiZScore: number;
  /** Soglia superata, espressa in SD; null per il normopeso. */
  thresholdCrossed: number | null;
  severity: 'none' | 'info' | 'warning' | 'critical';
}

const ADIPOSITY_LABELS: Record<AdiposityCategory, string> = {
  SEVERAMENTE_SOTTOPESO: 'Magrezza severa',
  SOTTOPESO: 'Magrezza',
  NORMOPESO: 'Normopeso',
  SOVRAPPESO: 'Sovrappeso',
  OBESITA: 'Obesità',
  OBESITA_SEVERA: 'Obesità severa',
};

/**
 * Classificazione WHO dell'adiposità dal solo Z-Score del BMI.
 *
 * Fascia 0-5 anni:  Sovrappeso > +2 SD ; Obesità > +3 SD
 * Fascia 5-19 anni: Sovrappeso > +1 SD ; Obesità > +2 SD ; Obesità severa > +3 SD
 *
 * Le soglie inferiori (magrezza) seguono i medesimi riferimenti WHO:
 * < -2 SD magrezza, < -3 SD magrezza severa in entrambe le fasce.
 */
export function classifyAdiposity(bmiZScore: number, ageYears: number): AdiposityAssessment {
  const band: WhoAgeBand = ageYears < 5 ? '0-5' : '5-19';

  const build = (
    category: AdiposityCategory,
    thresholdCrossed: number | null,
    severity: AdiposityAssessment['severity'],
  ): AdiposityAssessment => ({
    category,
    label: ADIPOSITY_LABELS[category],
    band,
    bmiZScore,
    thresholdCrossed,
    severity,
  });

  if (bmiZScore < -3) return build('SEVERAMENTE_SOTTOPESO', -3, 'critical');
  if (bmiZScore < -2) return build('SOTTOPESO', -2, 'warning');

  if (band === '0-5') {
    if (bmiZScore > 3) return build('OBESITA', 3, 'critical');
    if (bmiZScore > 2) return build('SOVRAPPESO', 2, 'warning');
    return build('NORMOPESO', null, 'none');
  }

  if (bmiZScore > 3) return build('OBESITA_SEVERA', 3, 'critical');
  if (bmiZScore > 2) return build('OBESITA', 2, 'critical');
  if (bmiZScore > 1) return build('SOVRAPPESO', 1, 'warning');
  return build('NORMOPESO', null, 'none');
}

/* ------------------------------------------------------------------ *
 * NOTA 39 AIFA — RIMBORSABILITÀ DELL'ORMONE DELLA CRESCITA
 * ------------------------------------------------------------------ */

export type AifaIndication = 'GHD' | 'TURNER' | 'SGA' | 'PRADER_WILLI';

/** Dati clinici e di laboratorio inseriti dall'operatore nella scheda Nota 39. */
export interface AifaClinicalInput {
  /** Picco di GH sierico ai test farmacologici di stimolo (µg/L). */
  ghPeakTest1?: number;
  ghPeakTest2?: number;
  /** true se almeno uno dei test impiegati è GHRH + Arginina (soglia 20 µg/L). */
  usesGhrhArginine?: boolean;
  /** Diagnosi citogenetica di sindrome di Turner confermata (cariotipo). */
  karyotypeConfirmed?: boolean;
  /** Diagnosi genetica di sindrome di Prader-Willi confermata. */
  geneticDiagnosisConfirmed?: boolean;
  /** Z-Score del peso alla nascita per età gestazionale. */
  birthWeightZScore?: number;
  /** Z-Score della lunghezza alla nascita per età gestazionale. */
  birthLengthZScore?: number;
  /** Apnee notturne gravemente ostruttive documentate (controindicazione PWS). */
  severeSleepApnea?: boolean;
}

/** Stato auxologico corrente del paziente, prodotto dal motore. */
export interface AifaAuxologicalInput {
  ageYears: number;
  heightZScore: number;
  /** Scarto fra statura attuale e Target Parentale, espresso in SD. */
  heightDeviationFromTargetSD: number | null;
  /** Z-Score della Velocità di Crescita (SD/anno). */
  growthVelocityZScore: number | null;
  /** Percentile della Velocità di Crescita. */
  growthVelocityPercentile: number | null;
  /** Percentile del BMI, usato per la controindicazione PWS (obesità severa). */
  bmiPercentile: number | null;
}

export interface AifaCriterion {
  id: string;
  label: string;
  /** true soddisfatto, false non soddisfatto, null non valutabile (dato mancante). */
  met: boolean | null;
  detail: string;
}

export interface AifaIndicationResult {
  indication: AifaIndication;
  label: string;
  /** Criteri auxologici: almeno uno dei percorsi alternativi deve essere soddisfatto. */
  auxological: AifaCriterion[];
  auxologicalMet: boolean;
  /** Requisiti diagnostici / di laboratorio: devono essere tutti soddisfatti. */
  diagnostic: AifaCriterion[];
  diagnosticMet: boolean;
  /** Esito complessivo: compatibile solo se entrambi i blocchi sono soddisfatti. */
  eligible: boolean;
  /** true quando l'esito dipende da dati non ancora inseriti. */
  incomplete: boolean;
}

const INDICATION_LABELS: Record<AifaIndication, string> = {
  GHD: 'Deficit selettivo di GH (GHD)',
  TURNER: 'Sindrome di Turner',
  SGA: 'Small for Gestational Age (SGA)',
  PRADER_WILLI: 'Sindrome di Prader-Willi',
};

function fmtSD(value: number | null | undefined): string {
  return value === null || value === undefined ? 'n.d.' : `${value.toFixed(2)} SD`;
}

function allMet(criteria: AifaCriterion[]): boolean {
  return criteria.length > 0 && criteria.every((c) => c.met === true);
}

function anyMet(criteria: AifaCriterion[]): boolean {
  return criteria.some((c) => c.met === true);
}

function hasUnknown(criteria: AifaCriterion[]): boolean {
  return criteria.some((c) => c.met === null);
}

/** Deficit selettivo di GH: tre percorsi auxologici alternativi. */
function evaluateGHD(
  aux: AifaAuxologicalInput,
  clinical: AifaClinicalInput,
): AifaIndicationResult {
  const { heightZScore, heightDeviationFromTargetSD, growthVelocityZScore } = aux;

  const auxological: AifaCriterion[] = [
    {
      id: 'ghd-a',
      label: 'Statura ≤ -3 SD',
      met: heightZScore <= -3,
      detail: `Statura attuale ${fmtSD(heightZScore)}`,
    },
    {
      id: 'ghd-b',
      label: 'Statura ≤ -2 SD e Velocità di Crescita ≤ -1 SD/anno',
      met:
        growthVelocityZScore === null
          ? null
          : heightZScore <= -2 && growthVelocityZScore <= -1,
      detail: `Statura ${fmtSD(heightZScore)} · VC ${fmtSD(growthVelocityZScore)}/anno`,
    },
    {
      id: 'ghd-c',
      label: 'Statura ≤ -1.5 SD rispetto al Target Parentale e VC ≤ -2 SD/anno',
      met:
        heightDeviationFromTargetSD === null || growthVelocityZScore === null
          ? null
          : heightDeviationFromTargetSD <= -1.5 && growthVelocityZScore <= -2,
      detail: `Scarto dal target ${fmtSD(heightDeviationFromTargetSD)} · VC ${fmtSD(growthVelocityZScore)}/anno`,
    },
  ];

  const threshold = clinical.usesGhrhArginine ? 20 : 8;
  const peaks = [clinical.ghPeakTest1, clinical.ghPeakTest2].filter(
    (p): p is number => typeof p === 'number' && Number.isFinite(p),
  );

  const diagnostic: AifaCriterion[] = [
    {
      id: 'ghd-lab',
      label: `Risposta di GH < ${threshold} µg/L a due test farmacologici distinti`,
      met: peaks.length < 2 ? null : peaks.every((p) => p < threshold),
      detail:
        peaks.length < 2
          ? 'Inserire il picco di GH di entrambi i test di stimolo'
          : `Picchi rilevati: ${peaks.map((p) => `${p.toFixed(1)} µg/L`).join(' · ')}` +
            (clinical.usesGhrhArginine ? ' (soglia GHRH + Arginina)' : ''),
    },
  ];

  const auxologicalMet = anyMet(auxological);
  const diagnosticMet = allMet(diagnostic);

  return {
    indication: 'GHD',
    label: INDICATION_LABELS.GHD,
    auxological,
    auxologicalMet,
    diagnostic,
    diagnosticMet,
    eligible: auxologicalMet && diagnosticMet,
    incomplete:
      (!auxologicalMet && hasUnknown(auxological)) || (!diagnosticMet && hasUnknown(diagnostic)),
  };
}

/** Sindrome di Turner: deficit staturale documentato + cariotipo. */
function evaluateTurner(
  aux: AifaAuxologicalInput,
  clinical: AifaClinicalInput,
): AifaIndicationResult {
  const auxological: AifaCriterion[] = [
    {
      id: 'turner-height',
      label: 'Deficit staturale documentato (statura ≤ -2 SD)',
      met: aux.heightZScore <= -2,
      detail: `Statura attuale ${fmtSD(aux.heightZScore)}`,
    },
  ];

  const diagnostic: AifaCriterion[] = [
    {
      id: 'turner-karyotype',
      label: 'Diagnosi citogenetica confermata (cariotipo)',
      met: clinical.karyotypeConfirmed === undefined ? null : clinical.karyotypeConfirmed,
      detail:
        clinical.karyotypeConfirmed === undefined
          ? 'Confermare l’esito del cariotipo nella scheda'
          : clinical.karyotypeConfirmed
            ? 'Cariotipo confermato'
            : 'Cariotipo non confermato',
    },
  ];

  const auxologicalMet = allMet(auxological);
  const diagnosticMet = allMet(diagnostic);

  return {
    indication: 'TURNER',
    label: INDICATION_LABELS.TURNER,
    auxological,
    auxologicalMet,
    diagnostic,
    diagnosticMet,
    eligible: auxologicalMet && diagnosticMet,
    incomplete: !diagnosticMet && hasUnknown(diagnostic),
  };
}

/** SGA: criteri neonatali e auxologici; nessun test di stimolo richiesto. */
function evaluateSGA(
  aux: AifaAuxologicalInput,
  clinical: AifaClinicalInput,
): AifaIndicationResult {
  const { birthWeightZScore, birthLengthZScore } = clinical;
  const birthKnown =
    typeof birthWeightZScore === 'number' || typeof birthLengthZScore === 'number';

  const auxological: AifaCriterion[] = [
    {
      id: 'sga-birth',
      label: 'Peso e/o lunghezza alla nascita ≤ -2 SD per età gestazionale',
      met: !birthKnown
        ? null
        : (birthWeightZScore ?? Infinity) <= -2 || (birthLengthZScore ?? Infinity) <= -2,
      detail: `Peso nascita ${fmtSD(birthWeightZScore ?? null)} · Lunghezza nascita ${fmtSD(birthLengthZScore ?? null)}`,
    },
    {
      id: 'sga-age',
      label: 'Età ≥ 4 anni',
      met: aux.ageYears >= 4,
      detail: `Età attuale ${aux.ageYears.toFixed(2)} anni`,
    },
    {
      id: 'sga-height',
      label: 'Statura ≤ -2.5 SD',
      met: aux.heightZScore <= -2.5,
      detail: `Statura attuale ${fmtSD(aux.heightZScore)}`,
    },
    {
      id: 'sga-velocity',
      label: 'Velocità di Crescita < 50° percentile',
      met: aux.growthVelocityPercentile === null ? null : aux.growthVelocityPercentile < 50,
      detail:
        aux.growthVelocityPercentile === null
          ? 'Sono necessarie almeno due rilevazioni staturali'
          : `VC al ${aux.growthVelocityPercentile.toFixed(1)}° percentile`,
    },
  ];

  // Per l'indicazione SGA i criteri auxologici sono cumulativi, non alternativi.
  const auxologicalMet = allMet(auxological);

  const diagnostic: AifaCriterion[] = [
    {
      id: 'sga-no-test',
      label: 'Test farmacologici di stimolo del GH non richiesti',
      met: true,
      detail: 'La Nota 39 non subordina l’indicazione SGA ai test di stimolo',
    },
  ];

  return {
    indication: 'SGA',
    label: INDICATION_LABELS.SGA,
    auxological,
    auxologicalMet,
    diagnostic,
    diagnosticMet: true,
    eligible: auxologicalMet,
    incomplete: !auxologicalMet && hasUnknown(auxological),
  };
}

/** Prader-Willi: diagnosi genetica e assenza delle controindicazioni previste. */
function evaluatePraderWilli(
  aux: AifaAuxologicalInput,
  clinical: AifaClinicalInput,
): AifaIndicationResult {
  const auxological: AifaCriterion[] = [
    {
      id: 'pws-growth',
      label: 'Ritardo di crescita caratteristico (statura ≤ -2 SD)',
      met: aux.heightZScore <= -2,
      detail: `Statura attuale ${fmtSD(aux.heightZScore)}`,
    },
  ];

  const diagnostic: AifaCriterion[] = [
    {
      id: 'pws-genetic',
      label: 'Diagnosi genetica confermata',
      met:
        clinical.geneticDiagnosisConfirmed === undefined
          ? null
          : clinical.geneticDiagnosisConfirmed,
      detail:
        clinical.geneticDiagnosisConfirmed === undefined
          ? 'Confermare la diagnosi genetica nella scheda'
          : clinical.geneticDiagnosisConfirmed
            ? 'Diagnosi genetica confermata'
            : 'Diagnosi genetica non confermata',
    },
    {
      id: 'pws-obesity',
      label: 'Assenza di obesità severa (BMI < 95° percentile)',
      met: aux.bmiPercentile === null ? null : aux.bmiPercentile < 95,
      detail:
        aux.bmiPercentile === null
          ? 'BMI non disponibile sullo standard selezionato'
          : `BMI al ${aux.bmiPercentile.toFixed(1)}° percentile`,
    },
    {
      id: 'pws-apnea',
      label: 'Assenza di apnee notturne gravemente ostruttive',
      met: clinical.severeSleepApnea === undefined ? null : !clinical.severeSleepApnea,
      detail:
        clinical.severeSleepApnea === undefined
          ? 'Documentare l’esito della valutazione respiratoria notturna'
          : clinical.severeSleepApnea
            ? 'Apnee ostruttive gravi documentate: controindicazione'
            : 'Nessuna apnea ostruttiva grave documentata',
    },
  ];

  const auxologicalMet = allMet(auxological);
  const diagnosticMet = allMet(diagnostic);

  return {
    indication: 'PRADER_WILLI',
    label: INDICATION_LABELS.PRADER_WILLI,
    auxological,
    auxologicalMet,
    diagnostic,
    diagnosticMet,
    eligible: auxologicalMet && diagnosticMet,
    incomplete: !diagnosticMet && hasUnknown(diagnostic),
  };
}

/** Valuta tutte le indicazioni previste dalla Nota 39 AIFA. */
export function evaluateAifaNote39(
  aux: AifaAuxologicalInput,
  clinical: AifaClinicalInput,
): AifaIndicationResult[] {
  return [
    evaluateGHD(aux, clinical),
    evaluateTurner(aux, clinical),
    evaluateSGA(aux, clinical),
    evaluatePraderWilli(aux, clinical),
  ];
}

/**
 * Scarto fra la statura attuale e il Target Parentale, espresso in SD.
 * Adotta la SD staturale adulta come unità di misura, coerentemente con
 * l'intervallo di confidenza ±2 SD = ±8.5 cm del target: 1 SD = 4.25 cm.
 */
export const TARGET_SD_CM = 4.25;

export function heightDeviationFromTargetSD(
  currentHeightSDS: number,
  targetHeightCm: number,
  adultMedianHeightCm: number,
  adultHeightSdCm: number,
): number {
  const targetSDS = (targetHeightCm - adultMedianHeightCm) / adultHeightSdCm;
  return currentHeightSDS - targetSDS;
}
