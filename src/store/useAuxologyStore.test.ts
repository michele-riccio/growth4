import { describe, it, expect, beforeEach } from 'vitest';
import { computeRecords, useAuxologyStore, type PatientProfile, type VisitInput } from './useAuxologyStore';
import { calculateBMI, calculateDecimalAge } from '../utils/auxologyEngine';

const TERM_PATIENT: PatientProfile = {
  firstName: 'Mario',
  lastName: 'Rossi',
  birthDate: '2015-05-15',
  sex: 'M',
  gestationalWeeks: 40,
  motherHeightCm: 165,
  fatherHeightCm: 178,
};

const initialState = useAuxologyStore.getState();

beforeEach(() => {
  useAuxologyStore.setState({
    patient: { ...TERM_PATIENT },
    visits: [],
    records: [],
    selectedStandard: 'SIEDP_2006',
    selectedMetric: 'height',
    aifaInput: {},
  });
});

describe('Store - inserimento visite e calcolo reattivo', () => {
  it('Dovrebbe calcolare BMI, età decimale e Z-Score all’inserimento', () => {
    useAuxologyStore.getState().addVisit({
      visitDate: '2023-05-15',
      heightCm: 130,
      weightKg: 28,
    });

    const record = useAuxologyStore.getState().records[0];
    expect(record).toBeDefined();
    expect(record.decimalAge).toBeCloseTo(
      calculateDecimalAge(new Date('2015-05-15'), new Date('2023-05-15')),
      10,
    );
    expect(record.bmi).toBeCloseTo(calculateBMI(28, 130), 10);
    expect(Number.isFinite(record.heightZScore)).toBe(true);
    expect(Number.isFinite(record.bmiZScore)).toBe(true);
    expect(record.height!.percentile).toBeGreaterThan(0);
    expect(record.height!.percentile).toBeLessThan(100);
    expect(record.adiposity).not.toBeNull();
  });

  it('Dovrebbe ordinare le visite per età crescente indipendentemente dall’inserimento', () => {
    const store = useAuxologyStore.getState();
    store.addVisit({ visitDate: '2023-05-15', heightCm: 130, weightKg: 28 });
    store.addVisit({ visitDate: '2021-05-15', heightCm: 116, weightKg: 21 });
    store.addVisit({ visitDate: '2022-05-15', heightCm: 123, weightKg: 24 });

    const ages = useAuxologyStore.getState().records.map((r) => r.decimalAge);
    expect(ages).toEqual([...ages].sort((a, b) => a - b));
    expect(ages).toHaveLength(3);
  });

  it('Dovrebbe calcolare la Velocità di Crescita dalla seconda visita in poi', () => {
    const store = useAuxologyStore.getState();
    store.addVisit({ visitDate: '2022-05-15', heightCm: 123, weightKg: 24 });
    store.addVisit({ visitDate: '2023-05-15', heightCm: 129, weightKg: 27 });

    const records = useAuxologyStore.getState().records;
    expect(records[0].growthVelocity).toBeNull();
    expect(records[1].growthVelocity).not.toBeNull();
    expect(records[1].growthVelocity!.velocityCmPerYear).toBeCloseTo(6.0, 1);
    expect(records[1].growthVelocity!.reliable).toBe(true);
  });

  it('Dovrebbe rimuovere e aggiornare le visite ricalcolando la serie', () => {
    const store = useAuxologyStore.getState();
    store.addVisit({ visitDate: '2023-05-15', heightCm: 130, weightKg: 28 });
    const id = useAuxologyStore.getState().records[0].id;

    useAuxologyStore.getState().updateVisit(id, { heightCm: 140 });
    const updated = useAuxologyStore.getState().records[0];
    expect(updated.heightCm).toBe(140);
    expect(updated.heightZScore).toBeGreaterThan(0);

    useAuxologyStore.getState().removeVisit(id);
    expect(useAuxologyStore.getState().records).toHaveLength(0);
  });

  it('Dovrebbe scartare le visite antecedenti alla nascita senza interrompere il calcolo', () => {
    const store = useAuxologyStore.getState();
    store.addVisit({ visitDate: '2010-01-01', heightCm: 50, weightKg: 3.4 });
    store.addVisit({ visitDate: '2023-05-15', heightCm: 130, weightKg: 28 });
    // La visita non valida è esclusa dalla serie derivata ma resta nel dato grezzo
    expect(useAuxologyStore.getState().visits).toHaveLength(2);
    expect(useAuxologyStore.getState().records).toHaveLength(1);
  });
});

describe('Store - Età Corretta per prematurità', () => {
  it('Dovrebbe valutare il pretermine sull’Età Corretta entro i 2 anni', () => {
    useAuxologyStore.setState({
      patient: { ...TERM_PATIENT, birthDate: '2023-01-01', gestationalWeeks: 30 },
    });
    useAuxologyStore.getState().addVisit({
      visitDate: '2023-07-01',
      heightCm: 62,
      weightKg: 6.5,
    });

    const record = useAuxologyStore.getState().records[0];
    expect(record.correctionApplied).toBe(true);
    expect(record.correctedAge).toBeLessThan(record.decimalAge);
    expect(record.evaluationAge).toBe(record.correctedAge);
    expect(record.decimalAge - record.correctedAge!).toBeCloseTo(10 / 52.1775, 6);
  });

  it('Dovrebbe sospendere la correzione oltre i 2 anni', () => {
    useAuxologyStore.setState({
      patient: { ...TERM_PATIENT, birthDate: '2020-01-01', gestationalWeeks: 30 },
    });
    useAuxologyStore.getState().addVisit({
      visitDate: '2023-01-01',
      heightCm: 95,
      weightKg: 14,
    });

    const record = useAuxologyStore.getState().records[0];
    expect(record.correctionApplied).toBe(false);
    expect(record.evaluationAge).toBe(record.decimalAge);
  });

  it('Non dovrebbe correggere l’età dei nati a termine', () => {
    useAuxologyStore.getState().addVisit({
      visitDate: '2016-05-15',
      heightCm: 76,
      weightKg: 10,
    });
    const record = useAuxologyStore.getState().records[0];
    expect(record.correctionApplied).toBe(false);
    expect(record.correctedAge).toBeUndefined();
  });
});

describe('Store - commutazione dello standard di riferimento', () => {
  it('Dovrebbe riallineare tutti gli Z-Score al cambio di standard', () => {
    const store = useAuxologyStore.getState();
    store.addVisit({ visitDate: '2021-05-15', heightCm: 116, weightKg: 21 });
    store.addVisit({ visitDate: '2023-05-15', heightCm: 130, weightKg: 28 });

    const siedp = useAuxologyStore.getState().records.map((r) => r.heightZScore);
    useAuxologyStore.getState().setSelectedStandard('WHO_2006_2007');
    const who = useAuxologyStore.getState().records.map((r) => r.heightZScore);

    expect(who).toHaveLength(siedp.length);
    // Standard diversi -> Z-Score diversi, ma tutti finiti e su scala confrontabile
    for (let i = 0; i < who.length; i++) {
      expect(Number.isFinite(who[i])).toBe(true);
      expect(Math.abs(who[i] - siedp[i])).toBeLessThan(1);
    }
    expect(who).not.toEqual(siedp);
  });

  it('Dovrebbe annullare gli Z-Score delle metriche non erogate dallo standard', () => {
    useAuxologyStore.getState().addVisit({
      visitDate: '2023-05-15',
      heightCm: 130,
      weightKg: 28,
      waistCircumferenceCm: 62,
    });
    expect(useAuxologyStore.getState().records[0].waistCircumference).not.toBeNull();

    // WHO non eroga la circonferenza vita
    useAuxologyStore.getState().setSelectedStandard('WHO_2006_2007');
    expect(useAuxologyStore.getState().records[0].waistCircumference).toBeNull();
    // Le altre metriche restano valutate
    expect(useAuxologyStore.getState().records[0].height).not.toBeNull();
  });

  it('Dovrebbe ricalcolare la serie al variare dell’anagrafica', () => {
    useAuxologyStore.getState().addVisit({ visitDate: '2023-05-15', heightCm: 130, weightKg: 28 });
    const asMale = useAuxologyStore.getState().records[0].heightZScore;
    useAuxologyStore.getState().setPatient({ sex: 'F' });
    const asFemale = useAuxologyStore.getState().records[0].heightZScore;
    expect(asFemale).not.toBe(asMale);
  });
});

describe('Store - Target Parentale e previsioni', () => {
  it('Dovrebbe esporre il Target Parentale con range ±8.5 cm', () => {
    const target = useAuxologyStore.getState().getTargetParental();
    expect(target.targetCm).toBe(178);
    expect(target.rangeMaxCm - target.rangeMinCm).toBe(17);
  });

  it('Dovrebbe esprimere in SD lo scarto dal Target Parentale', () => {
    expect(useAuxologyStore.getState().getHeightDeviationFromTargetSD()).toBeNull();
    useAuxologyStore.getState().addVisit({ visitDate: '2023-05-15', heightCm: 130, weightKg: 28 });
    const deviation = useAuxologyStore.getState().getHeightDeviationFromTargetSD();
    expect(deviation).not.toBeNull();
    expect(Number.isFinite(deviation!)).toBe(true);
  });

  it('Dovrebbe applicare Khamis-Roche solo nel dominio 4 - 17.5 anni', () => {
    // Visita a 8 anni: il metodo si applica
    useAuxologyStore.getState().addVisit({ visitDate: '2023-05-15', heightCm: 130, weightKg: 28 });
    const inRange = useAuxologyStore.getState().getAdultHeightPrediction();
    expect(inRange.khamisRoche).not.toBeNull();
    expect(inRange.khamisRoche!.predictedHeightCm).toBeGreaterThan(150);
    expect(inRange.khamisRoche!.predictedHeightCm).toBeLessThan(210);
    expect(inRange.bayleyPinneau).toBeNull();

    // Visita a 2 anni: fuori dominio
    useAuxologyStore.getState().clearVisits();
    useAuxologyStore.getState().addVisit({ visitDate: '2017-05-15', heightCm: 88, weightKg: 12.5 });
    expect(useAuxologyStore.getState().getAdultHeightPrediction().khamisRoche).toBeNull();
  });

  it('Dovrebbe applicare Bayley-Pinneau quando è disponibile l’Età Ossea', () => {
    useAuxologyStore.getState().addVisit({
      visitDate: '2023-05-15',
      heightCm: 130,
      weightKg: 28,
      boneAgeYears: 8,
    });
    const prediction = useAuxologyStore.getState().getAdultHeightPrediction();
    expect(prediction.bayleyPinneau).not.toBeNull();
    expect(prediction.bayleyPinneau!.maturation).toBe('NORMALE');
    expect(prediction.bayleyPinneau!.percentOfMatureHeight).toBeGreaterThan(60);
    expect(prediction.bayleyPinneau!.percentOfMatureHeight).toBeLessThanOrEqual(100);
    // Proiezione = statura attuale / (% maturità / 100)
    expect(prediction.bayleyPinneau!.predictedHeightCm).toBeCloseTo(
      130 / (prediction.bayleyPinneau!.percentOfMatureHeight / 100),
      9,
    );
  });

  it('Dovrebbe classificare l’Età Ossea accelerata e ritardata', () => {
    useAuxologyStore.getState().addVisit({
      visitDate: '2023-05-15', heightCm: 130, weightKg: 28, boneAgeYears: 10,
    });
    expect(useAuxologyStore.getState().getAdultHeightPrediction().bayleyPinneau!.maturation).toBe(
      'ACCELERATA',
    );
  });
});

describe('Store - purezza di computeRecords', () => {
  it('Dovrebbe essere deterministica e priva di effetti collaterali', () => {
    const visits: VisitInput[] = [
      { id: 'a', visitDate: '2022-05-15', heightCm: 123, weightKg: 24 },
      { id: 'b', visitDate: '2023-05-15', heightCm: 130, weightKg: 28 },
    ];
    const first = computeRecords(TERM_PATIENT, visits, 'SIEDP_2006');
    const second = computeRecords(TERM_PATIENT, visits, 'SIEDP_2006');
    expect(first.map((r) => r.heightZScore)).toEqual(second.map((r) => r.heightZScore));
    // L'array di input non viene mutato
    expect(visits.map((v) => v.id)).toEqual(['a', 'b']);
  });

  it('Dovrebbe restituire una serie vuota per una data di nascita non valida', () => {
    expect(computeRecords({ ...TERM_PATIENT, birthDate: '' }, [], 'SIEDP_2006')).toEqual([]);
  });

  it('Dovrebbe accettare un resolver LMS esplicito, come da specifica', () => {
    const fixed = { L: 1, M: 130, S: 0.04 };
    const records = computeRecords(
      TERM_PATIENT,
      [{ id: 'a', visitDate: '2023-05-15', heightCm: 130, weightKg: 28 }],
      'SIEDP_2006',
      () => fixed,
    );
    // Il valore coincide con la mediana fornita dal resolver: Z = 0
    expect(records[0].heightZScore).toBeCloseTo(0, 10);
  });
});

describe('Store - stato iniziale', () => {
  it('Dovrebbe partire da uno stato clinico vuoto', () => {
    expect(initialState.visits).toEqual([]);
    expect(initialState.records).toEqual([]);
    expect(initialState.selectedStandard).toBe('SIEDP_2006');
    expect(initialState.patient.gestationalWeeks).toBe(40);
  });
});
