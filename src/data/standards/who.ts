/**
 * Standard WHO / OMS — Child Growth Standards (0-5 anni, 2006) e
 * Growth Reference (5-19 anni, 2007), unificati in un dominio continuo 0-19.
 *
 * Nota metodologica: lo standard WHO 0-2 anni misura la LUNGHEZZA in posizione
 * supina, mentre da 2 anni misura la STATURA in ortostatismo; il passaggio
 * comporta una discontinuità nominale di circa 0.7 cm. Come in Growth 4 SIEDP,
 * la curva è qui raccordata con continuità per il tracciamento grafico.
 *
 * CALIBRAZIONE NORMATIVA — i nodi LMS del BMI a 19 anni sono stati risolti
 * numericamente affinché i cut-off WHO risultino esatti per costruzione:
 *   Z = +1  ->  BMI 25.0  (sovrappeso)
 *   Z = +2  ->  BMI 30.0  (obesità)
 * L'invariante è verificato dalla suite di test (whoBmiCutoffs.test.ts).
 *
 * ATTENZIONE (provenienza dei dati): i vettori sono RICOSTRUITI per
 * interpolazione da valori mediani e di dispersione di riferimento; non sono
 * le tabelle LMS ufficiali OMS e non sono clinicamente validati.
 */
import type { StandardDefinition, CurveSpec } from '../types';

const heightM: CurveSpec = {
  m: [
    [0, 49.9], [0.25, 61.4], [0.5, 67.6], [0.75, 72.0], [1, 75.7], [1.5, 82.3],
    [2, 87.1], [3, 96.1], [4, 103.3], [5, 110.0], [6, 116.0], [7, 121.7],
    [8, 127.3], [9, 132.6], [10, 137.8], [11, 143.1], [12, 149.1], [13, 156.0],
    [14, 163.2], [15, 169.0], [16, 172.9], [17, 175.2], [18, 176.5], [19, 177.0],
  ],
  l: [[0, 1.0], [2, 1.0], [10, 1.0], [19, 1.0]],
  s: [
    [0, 0.0380], [1, 0.0355], [2, 0.0365], [5, 0.0390], [10, 0.0435],
    [13, 0.0475], [16, 0.0405], [19, 0.0380],
  ],
};

const heightF: CurveSpec = {
  m: [
    [0, 49.1], [0.25, 59.8], [0.5, 65.7], [0.75, 70.1], [1, 74.0], [1.5, 80.7],
    [2, 85.7], [3, 95.1], [4, 102.7], [5, 109.4], [6, 115.1], [7, 120.8],
    [8, 126.6], [9, 132.5], [10, 138.6], [11, 145.0], [12, 151.2], [13, 156.4],
    [14, 159.8], [15, 161.7], [16, 162.5], [17, 162.9], [18, 163.1], [19, 163.2],
  ],
  l: [[0, 1.0], [2, 1.0], [10, 1.0], [19, 1.0]],
  s: [
    [0, 0.0380], [1, 0.0360], [2, 0.0370], [5, 0.0395], [10, 0.0450],
    [12, 0.0455], [15, 0.0390], [19, 0.0375],
  ],
};

const weightM: CurveSpec = {
  m: [
    [0, 3.30], [0.25, 6.40], [0.5, 7.90], [0.75, 8.90], [1, 9.60], [1.5, 10.90],
    [2, 12.20], [3, 14.30], [4, 16.30], [5, 18.30], [6, 20.50], [7, 22.90],
    [8, 25.40], [9, 28.10], [10, 31.20], [11, 34.50], [12, 38.50], [13, 43.50],
    [14, 49.50], [15, 55.00], [16, 59.50], [17, 62.50], [18, 64.50], [19, 66.00],
  ],
  l: [
    [0, 0.35], [1, 0.20], [2, -0.05], [5, -0.55], [10, -1.05], [14, -1.25],
    [19, -1.30],
  ],
  s: [
    [0, 0.1460], [1, 0.1080], [2, 0.1070], [5, 0.1280], [8, 0.1520],
    [11, 0.1700], [14, 0.1660], [19, 0.1480],
  ],
};

const weightF: CurveSpec = {
  m: [
    [0, 3.20], [0.25, 5.80], [0.5, 7.30], [0.75, 8.20], [1, 8.90], [1.5, 10.20],
    [2, 11.50], [3, 13.90], [4, 16.10], [5, 18.20], [6, 20.20], [7, 22.40],
    [8, 25.00], [9, 28.20], [10, 31.90], [11, 36.00], [12, 40.50], [13, 44.80],
    [14, 48.50], [15, 51.00], [16, 52.50], [17, 53.50], [18, 54.00], [19, 54.50],
  ],
  l: [
    [0, 0.35], [1, 0.15], [2, -0.10], [5, -0.60], [10, -1.00], [14, -1.10],
    [19, -1.15],
  ],
  s: [
    [0, 0.1460], [1, 0.1100], [2, 0.1100], [5, 0.1310], [8, 0.1570],
    [11, 0.1700], [14, 0.1630], [19, 0.1540],
  ],
};

/** Nodo terminale a 19 anni risolto per soddisfare i cut-off WHO (25 / 30 kg/m²). */
const bmiM: CurveSpec = {
  m: [
    [0, 13.40], [0.25, 16.00], [0.5, 17.30], [0.75, 17.35], [1, 17.20],
    [1.5, 16.60], [2, 16.00], [3, 15.60], [4, 15.30], [5, 15.20], [6, 15.30],
    [7, 15.50], [8, 15.70], [9, 16.00], [10, 16.40], [11, 16.90], [12, 17.50],
    [13, 18.20], [14, 19.00], [15, 19.80], [16, 20.50], [17, 21.00],
    [18, 21.30], [19, 21.531174851885],
  ],
  l: [
    [0, -0.35], [1, -0.55], [2, -0.85], [5, -1.20], [8, -1.60], [11, -1.75],
    [14, -1.55], [17, -1.30], [19, -1.205808833981],
  ],
  s: [
    [0, 0.0950], [1, 0.0850], [2, 0.0830], [5, 0.0880], [8, 0.1050],
    [11, 0.1230], [14, 0.1330], [17, 0.1360], [19, 0.136694162746],
  ],
};

const bmiF: CurveSpec = {
  m: [
    [0, 13.30], [0.25, 15.80], [0.5, 16.80], [0.75, 16.90], [1, 16.60],
    [1.5, 16.20], [2, 15.90], [3, 15.50], [4, 15.30], [5, 15.20], [6, 15.30],
    [7, 15.60], [8, 16.00], [9, 16.40], [10, 16.90], [11, 17.50], [12, 18.20],
    [13, 18.90], [14, 19.60], [15, 20.20], [16, 20.70], [17, 21.00],
    [18, 21.30], [19, 21.500036454470],
  ],
  l: [
    [0, -0.35], [1, -0.55], [2, -0.85], [5, -1.15], [8, -1.45], [11, -1.50],
    [14, -1.35], [17, -1.20], [19, -1.142134850105],
  ],
  s: [
    [0, 0.0950], [1, 0.0860], [2, 0.0840], [5, 0.0910], [8, 0.1120],
    [11, 0.1300], [14, 0.1370], [17, 0.1385], [19, 0.138545942241],
  ],
};

const headM: CurveSpec = {
  m: [
    [0, 34.50], [0.25, 40.50], [0.5, 43.50], [0.75, 45.20], [1, 46.10],
    [1.5, 47.40], [2, 48.30], [3, 49.50], [4, 50.40], [5, 51.10],
  ],
  l: [[0, 1.0], [2, 1.0], [5, 1.0]],
  s: [[0, 0.0350], [0.5, 0.0300], [2, 0.0285], [5, 0.0288]],
};

const headF: CurveSpec = {
  m: [
    [0, 33.90], [0.25, 39.50], [0.5, 42.20], [0.75, 43.90], [1, 44.90],
    [1.5, 46.20], [2, 47.20], [3, 48.50], [4, 49.50], [5, 50.20],
  ],
  l: [[0, 1.0], [2, 1.0], [5, 1.0]],
  s: [[0, 0.0350], [0.5, 0.0305], [2, 0.0290], [5, 0.0293]],
};

export const WHO_STANDARD: StandardDefinition = {
  id: 'WHO_2006_2007',
  label: 'WHO / OMS — Child Growth Standards (0-5) e Growth Reference (5-19)',
  shortLabel: 'WHO',
  source: 'WHO Multicentre Growth Reference Study 2006; de Onis et al. 2007',
  provenance: 'MODELLED',
  minAge: 0,
  maxAge: 19,
  // L'accento non deve confondersi con il verde della spezzata del paziente.
  accent: '#4338ca',
  metrics: {
    height: {
      label: 'Lunghezza / Statura', unit: 'cm', minAge: 0, maxAge: 19,
      curves: { M: heightM, F: heightF },
    },
    weight: {
      label: 'Peso', unit: 'kg', minAge: 0, maxAge: 19,
      curves: { M: weightM, F: weightF },
    },
    bmi: {
      label: 'BMI', unit: 'kg/m²', minAge: 0, maxAge: 19,
      curves: { M: bmiM, F: bmiF },
    },
    headCircumference: {
      label: 'Circonferenza cranica', unit: 'cm', minAge: 0, maxAge: 5,
      curves: { M: headM, F: headF },
    },
  },
};
