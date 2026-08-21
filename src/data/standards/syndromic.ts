/**
 * Carte di crescita sindrome-specifiche.
 *
 * Le curve patologia-specifiche NON sostituiscono lo standard di popolazione:
 * servono a collocare il paziente rispetto alla coorte affetta dalla medesima
 * condizione. Growth 4 SIEDP le espone come overlay commutabile.
 *
 * ATTENZIONE (provenienza dei dati): vettori RICOSTRUITI per interpolazione da
 * valori mediani e di dispersione pubblicati nella letteratura di riferimento
 * per ciascuna condizione. Riproducono la forma delle curve e la statura adulta
 * attesa, ma NON sono tabelle LMS ufficiali e non sono clinicamente validate.
 */
import type { StandardDefinition, CurveSpec } from '../types';

/* ---------------------------------- ACONDROPLASIA ---------------------------------- */
/* Bassa statura disarmonica rizomelica e macrocefalia caratteristica.
   Statura adulta attesa: ~131 cm (M), ~124 cm (F). */

const achondroHeightM: CurveSpec = {
  m: [
    [0, 47.0], [0.5, 55.0], [1, 60.0], [1.5, 65.0], [2, 69.0], [3, 75.0],
    [4, 80.0], [5, 84.5], [6, 88.5], [7, 92.0], [8, 95.0], [9, 98.0],
    [10, 101.0], [11, 104.0], [12, 107.0], [13, 110.5], [14, 115.0],
    [15, 120.0], [16, 125.0], [17, 128.5], [18, 130.5], [19, 131.0], [20, 131.2],
  ],
  l: [[0, 1.0], [10, 1.0], [20, 1.0]],
  s: [[0, 0.0450], [2, 0.0480], [8, 0.0510], [14, 0.0530], [20, 0.0500]],
};

const achondroHeightF: CurveSpec = {
  m: [
    [0, 46.5], [0.5, 54.0], [1, 59.0], [1.5, 63.8], [2, 67.5], [3, 73.5],
    [4, 78.5], [5, 83.0], [6, 87.0], [7, 90.5], [8, 93.5], [9, 96.5],
    [10, 99.5], [11, 103.0], [12, 107.0], [13, 112.0], [14, 116.5],
    [15, 120.0], [16, 122.0], [17, 123.5], [18, 124.0], [19, 124.2], [20, 124.3],
  ],
  l: [[0, 1.0], [10, 1.0], [20, 1.0]],
  s: [[0, 0.0450], [2, 0.0485], [8, 0.0515], [14, 0.0530], [20, 0.0505]],
};

const achondroHeadM: CurveSpec = {
  m: [
    [0, 37.0], [0.5, 46.0], [1, 49.0], [2, 51.0], [3, 52.2], [5, 53.5],
    [8, 54.6], [10, 55.5], [14, 56.8], [18, 58.5],
  ],
  l: [[0, 1.0], [5, 1.0], [18, 1.0]],
  s: [[0, 0.0360], [1, 0.0320], [5, 0.0310], [18, 0.0320]],
};

const achondroHeadF: CurveSpec = {
  m: [
    [0, 36.4], [0.5, 45.0], [1, 48.0], [2, 50.0], [3, 51.2], [5, 52.5],
    [8, 53.6], [10, 54.4], [14, 55.6], [18, 57.0],
  ],
  l: [[0, 1.0], [5, 1.0], [18, 1.0]],
  s: [[0, 0.0360], [1, 0.0325], [5, 0.0315], [18, 0.0325]],
};

export const ACHONDROPLASIA_STANDARD: StandardDefinition = {
  id: 'ACHONDROPLASIA',
  label: 'Acondroplasia — carte di crescita specifiche',
  shortLabel: 'Acondroplasia',
  source: 'Horton W.A. et al., Standard growth curves for achondroplasia, J Pediatr 1978 (agg. successivi)',
  provenance: 'MODELLED',
  minAge: 0,
  maxAge: 20,
  accent: '#b45309',
  metrics: {
    height: {
      label: 'Statura', unit: 'cm', minAge: 0, maxAge: 20,
      curves: { M: achondroHeightM, F: achondroHeightF },
    },
    headCircumference: {
      label: 'Circonferenza cranica', unit: 'cm', minAge: 0, maxAge: 18,
      curves: { M: achondroHeadM, F: achondroHeadF },
    },
  },
};

/* ------------------------------- SINDROME DI DOWN ------------------------------- */
/* Ritardo staturale e tendenza all'incremento ponderale in età scolare.
   Statura adulta attesa: ~157 cm (M), ~145 cm (F). */

const downHeightM: CurveSpec = {
  m: [
    [0, 48.0], [0.5, 64.0], [1, 71.5], [1.5, 77.0], [2, 81.5], [3, 88.5],
    [4, 94.5], [5, 100.0], [6, 105.0], [7, 109.5], [8, 114.0], [9, 118.5],
    [10, 122.5], [11, 127.0], [12, 131.5], [13, 137.0], [14, 143.0],
    [15, 148.5], [16, 152.5], [17, 155.0], [18, 156.0], [19, 156.5], [20, 156.7],
  ],
  l: [[0, 1.0], [10, 1.0], [20, 1.0]],
  s: [[0, 0.0420], [2, 0.0440], [8, 0.0470], [14, 0.0500], [20, 0.0460]],
};

const downHeightF: CurveSpec = {
  m: [
    [0, 47.5], [0.5, 62.5], [1, 69.5], [1.5, 75.0], [2, 79.5], [3, 86.5],
    [4, 92.5], [5, 98.0], [6, 103.0], [7, 107.5], [8, 112.0], [9, 116.5],
    [10, 121.5], [11, 127.0], [12, 132.0], [13, 136.5], [14, 140.0],
    [15, 142.5], [16, 143.5], [17, 144.0], [18, 144.5], [19, 144.7], [20, 144.8],
  ],
  l: [[0, 1.0], [10, 1.0], [20, 1.0]],
  s: [[0, 0.0420], [2, 0.0445], [8, 0.0475], [14, 0.0495], [20, 0.0455]],
};

const downWeightM: CurveSpec = {
  m: [
    [0, 3.00], [0.5, 6.90], [1, 8.90], [2, 11.20], [3, 13.20], [4, 15.30],
    [5, 17.50], [6, 20.00], [7, 22.80], [8, 26.00], [9, 29.50], [10, 33.00],
    [11, 37.50], [12, 42.00], [13, 47.50], [14, 53.50], [15, 58.50],
    [16, 62.00], [17, 64.50], [18, 66.00], [20, 67.50],
  ],
  l: [[0, 0.40], [2, -0.15], [8, -0.90], [14, -1.15], [20, -1.20]],
  s: [[0, 0.1300], [2, 0.1150], [6, 0.1450], [11, 0.1750], [16, 0.1650], [20, 0.1600]],
};

const downWeightF: CurveSpec = {
  m: [
    [0, 2.90], [0.5, 6.40], [1, 8.30], [2, 10.60], [3, 12.60], [4, 14.70],
    [5, 17.00], [6, 19.50], [7, 22.30], [8, 25.50], [9, 29.00], [10, 33.00],
    [11, 37.50], [12, 42.00], [13, 46.00], [14, 49.50], [15, 52.00],
    [16, 53.50], [17, 54.50], [18, 55.00], [20, 56.00],
  ],
  l: [[0, 0.40], [2, -0.15], [8, -0.85], [14, -1.05], [20, -1.10]],
  s: [[0, 0.1300], [2, 0.1170], [6, 0.1480], [11, 0.1780], [16, 0.1700], [20, 0.1670]],
};

const downBmiM: CurveSpec = {
  m: [
    [0, 13.00], [0.5, 16.80], [1, 17.40], [2, 16.90], [3, 16.60], [4, 16.60],
    [5, 16.80], [6, 17.20], [7, 17.80], [8, 18.50], [9, 19.20], [10, 19.90],
    [12, 21.20], [14, 22.50], [16, 23.70], [18, 24.60], [20, 25.10],
  ],
  l: [[0, -0.55], [2, -1.00], [8, -1.60], [14, -1.55], [20, -1.40]],
  s: [[0, 0.0950], [2, 0.0900], [6, 0.1050], [11, 0.1300], [16, 0.1400], [20, 0.1400]],
};

const downBmiF: CurveSpec = {
  m: [
    [0, 12.90], [0.5, 16.50], [1, 17.10], [2, 16.70], [3, 16.40], [4, 16.50],
    [5, 16.80], [6, 17.30], [7, 18.00], [8, 18.80], [9, 19.60], [10, 20.40],
    [12, 21.80], [14, 23.00], [16, 24.00], [18, 24.70], [20, 25.10],
  ],
  l: [[0, -0.55], [2, -1.00], [8, -1.50], [14, -1.40], [20, -1.30]],
  s: [[0, 0.0950], [2, 0.0910], [6, 0.1080], [11, 0.1330], [16, 0.1440], [20, 0.1450]],
};

export const DOWN_STANDARD: StandardDefinition = {
  id: 'DOWN',
  label: 'Sindrome di Down — carte di crescita specifiche',
  shortLabel: 'Down',
  source: 'Zemel B.S. et al., Growth charts for children with Down syndrome, Pediatrics 2015',
  provenance: 'MODELLED',
  minAge: 0,
  maxAge: 20,
  accent: '#7c3aed',
  metrics: {
    height: {
      label: 'Statura', unit: 'cm', minAge: 0, maxAge: 20,
      curves: { M: downHeightM, F: downHeightF },
    },
    weight: {
      label: 'Peso', unit: 'kg', minAge: 0, maxAge: 20,
      curves: { M: downWeightM, F: downWeightF },
    },
    bmi: {
      label: 'BMI', unit: 'kg/m²', minAge: 0, maxAge: 20,
      curves: { M: downBmiM, F: downBmiF },
    },
  },
};

/* ------------------------------ SINDROME DI TURNER ------------------------------ */
/* Condizione esclusiva del sesso femminile (monosomia X e varianti).
   Statura adulta attesa non trattata: ~146-147 cm. */

const turnerHeightF: CurveSpec = {
  m: [
    [0, 47.5], [0.5, 62.5], [1, 70.5], [1.5, 75.5], [2, 79.5], [3, 86.5],
    [4, 92.5], [5, 98.0], [6, 103.0], [7, 107.5], [8, 112.0], [9, 116.0],
    [10, 120.0], [11, 124.0], [12, 128.0], [13, 132.0], [14, 136.0],
    [15, 139.5], [16, 142.5], [17, 144.5], [18, 146.5],
  ],
  l: [[0, 1.0], [10, 1.0], [18, 1.0]],
  s: [[0, 0.0400], [2, 0.0420], [8, 0.0440], [14, 0.0450], [18, 0.0440]],
};

export const TURNER_STANDARD: StandardDefinition = {
  id: 'TURNER',
  label: 'Sindrome di Turner — carte di crescita specifiche',
  shortLabel: 'Turner',
  source: 'Ranke M.B. et al., Turner syndrome spontaneous growth, Eur J Pediatr 1983 (agg. successivi)',
  provenance: 'MODELLED',
  minAge: 0,
  maxAge: 18,
  accent: '#be185d',
  sexRestriction: 'F',
  metrics: {
    height: {
      label: 'Statura', unit: 'cm', minAge: 0, maxAge: 18,
      curves: { M: turnerHeightF, F: turnerHeightF },
    },
  },
};

/* --------------------------- SINDROME DI PRADER-WILLI --------------------------- */
/* Ipotonia e difficoltà alimentari nel primo anno, iperfagia e incremento
   ponderale rapido dall'età prescolare. Statura adulta: ~162 cm (M), ~150 cm (F). */

const pwHeightM: CurveSpec = {
  m: [
    [0, 48.5], [0.5, 64.5], [1, 72.0], [1.5, 77.5], [2, 82.0], [3, 89.5],
    [4, 95.5], [5, 101.5], [6, 107.0], [7, 112.0], [8, 117.0], [9, 121.5],
    [10, 126.0], [11, 130.5], [12, 135.5], [13, 141.0], [14, 147.0],
    [15, 153.0], [16, 157.5], [17, 160.0], [18, 161.5],
  ],
  l: [[0, 1.0], [10, 1.0], [18, 1.0]],
  s: [[0, 0.0430], [2, 0.0450], [8, 0.0480], [14, 0.0510], [18, 0.0480]],
};

const pwHeightF: CurveSpec = {
  m: [
    [0, 48.0], [0.5, 63.0], [1, 70.5], [1.5, 76.0], [2, 80.5], [3, 88.0],
    [4, 94.0], [5, 100.0], [6, 105.5], [7, 110.5], [8, 115.5], [9, 120.5],
    [10, 125.5], [11, 131.0], [12, 136.0], [13, 141.0], [14, 145.0],
    [15, 148.0], [16, 149.5], [17, 150.0], [18, 150.3],
  ],
  l: [[0, 1.0], [10, 1.0], [18, 1.0]],
  s: [[0, 0.0430], [2, 0.0455], [8, 0.0485], [14, 0.0505], [18, 0.0475]],
};

const pwBmiM: CurveSpec = {
  m: [
    [0, 12.50], [0.5, 14.20], [1, 15.50], [2, 16.50], [3, 17.50], [4, 19.00],
    [5, 20.50], [6, 22.00], [7, 23.50], [8, 25.00], [10, 27.50], [12, 30.00],
    [14, 32.00], [16, 33.50], [18, 34.50],
  ],
  l: [[0, -0.70], [2, -1.05], [8, -1.30], [14, -1.25], [18, -1.20]],
  s: [[0, 0.0980], [2, 0.1050], [6, 0.1150], [12, 0.1210], [18, 0.1240]],
};

const pwBmiF: CurveSpec = {
  m: [
    [0, 12.40], [0.5, 14.00], [1, 15.30], [2, 16.40], [3, 17.50], [4, 19.00],
    [5, 20.60], [6, 22.20], [7, 23.80], [8, 25.30], [10, 27.80], [12, 30.20],
    [14, 32.20], [16, 33.60], [18, 34.50],
  ],
  l: [[0, -0.70], [2, -1.05], [8, -1.25], [14, -1.20], [18, -1.15]],
  s: [[0, 0.0980], [2, 0.1060], [6, 0.1160], [12, 0.1230], [18, 0.1260]],
};

const pwWeightM: CurveSpec = {
  m: [
    [0, 2.90], [0.5, 5.90], [1, 8.00], [2, 11.10], [3, 14.00], [4, 17.30],
    [5, 21.10], [6, 25.20], [7, 29.50], [8, 34.20], [10, 43.70], [12, 55.10],
    [14, 69.20], [16, 83.10], [18, 90.10],
  ],
  l: [[0, 0.30], [2, -0.25], [8, -0.75], [14, -0.92], [18, -0.95]],
  s: [[0, 0.1450], [2, 0.1400], [6, 0.1520], [12, 0.1600], [18, 0.1620]],
};

const pwWeightF: CurveSpec = {
  m: [
    [0, 2.80], [0.5, 5.60], [1, 7.60], [2, 10.60], [3, 13.60], [4, 16.80],
    [5, 20.60], [6, 24.70], [7, 29.10], [8, 33.80], [10, 43.80], [12, 55.80],
    [14, 67.70], [16, 75.10], [18, 78.00],
  ],
  l: [[0, 0.30], [2, -0.25], [8, -0.72], [14, -0.88], [18, -0.92]],
  s: [[0, 0.1450], [2, 0.1410], [6, 0.1530], [12, 0.1610], [18, 0.1630]],
};

export const PRADER_WILLI_STANDARD: StandardDefinition = {
  id: 'PRADER_WILLI',
  label: 'Sindrome di Prader-Willi — carte di crescita specifiche',
  shortLabel: 'Prader-Willi',
  source: 'Butler M.G. et al., Growth standards for Prader-Willi syndrome, Pediatrics 2015',
  provenance: 'MODELLED',
  minAge: 0,
  maxAge: 18,
  accent: '#0369a1',
  metrics: {
    height: {
      label: 'Statura', unit: 'cm', minAge: 0, maxAge: 18,
      curves: { M: pwHeightM, F: pwHeightF },
    },
    weight: {
      label: 'Peso', unit: 'kg', minAge: 0, maxAge: 18,
      curves: { M: pwWeightM, F: pwWeightF },
    },
    bmi: {
      label: 'BMI', unit: 'kg/m²', minAge: 0, maxAge: 18,
      curves: { M: pwBmiM, F: pwBmiF },
    },
  },
};
