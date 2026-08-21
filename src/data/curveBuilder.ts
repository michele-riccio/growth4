/**
 * Costruzione delle tabelle LMS dense a partire dai nodi di ancoraggio.
 *
 * La mediana M viene infittita con interpolazione cubica monotona
 * (Fritsch & Carlson, 1980) per preservare la monotonia delle curve di crescita
 * ed evitare le oscillazioni spurie tipiche delle spline cubiche naturali.
 * I parametri L ed S, che variano lentamente e non sono necessariamente monotoni,
 * vengono infittiti con la medesima routine: la monotonia a tratti garantisce
 * comunque l'assenza di overshoot fra nodi adiacenti.
 */
import type { CurveSpec, LMSRow, LMSTable } from './types';

type Knot = [number, number];

/**
 * Interpolatore cubico monotono (Fritsch-Carlson) su nodi non equispaziati.
 * Restituisce una funzione valutabile in qualunque ascissa; fuori dal dominio
 * dei nodi il valore viene mantenuto costante al nodo estremo (no extrapolation).
 */
export function monotoneCubic(knots: Knot[]): (x: number) => number {
  const pts = [...knots].sort((a, b) => a[0] - b[0]);
  const n = pts.length;

  if (n === 0) throw new Error('La curva richiede almeno un nodo di ancoraggio.');
  if (n === 1) return () => pts[0][1];

  const xs = pts.map((p) => p[0]);
  const ys = pts.map((p) => p[1]);

  // Pendenze delle secanti
  const delta: number[] = [];
  for (let i = 0; i < n - 1; i++) {
    const h = xs[i + 1] - xs[i];
    if (h <= 0) throw new Error('I nodi di ancoraggio devono avere ascisse strettamente crescenti.');
    delta.push((ys[i + 1] - ys[i]) / h);
  }

  // Tangenti iniziali (differenze centrate, estremi one-sided)
  const tangents: number[] = new Array(n);
  tangents[0] = delta[0];
  tangents[n - 1] = delta[n - 2];
  for (let i = 1; i < n - 1; i++) {
    tangents[i] = delta[i - 1] * delta[i] <= 0 ? 0 : (delta[i - 1] + delta[i]) / 2;
  }

  // Vincolo di monotonia di Fritsch-Carlson
  for (let i = 0; i < n - 1; i++) {
    if (delta[i] === 0) {
      tangents[i] = 0;
      tangents[i + 1] = 0;
      continue;
    }
    const alpha = tangents[i] / delta[i];
    const beta = tangents[i + 1] / delta[i];
    const norm = Math.hypot(alpha, beta);
    if (norm > 3) {
      const tau = 3 / norm;
      tangents[i] = tau * alpha * delta[i];
      tangents[i + 1] = tau * beta * delta[i];
    }
  }

  return (x: number): number => {
    if (x <= xs[0]) return ys[0];
    if (x >= xs[n - 1]) return ys[n - 1];

    // Ricerca binaria dell'intervallo contenente x
    let lo = 0;
    let hi = n - 1;
    while (hi - lo > 1) {
      const mid = (lo + hi) >> 1;
      if (xs[mid] > x) hi = mid;
      else lo = mid;
    }

    const h = xs[lo + 1] - xs[lo];
    const t = (x - xs[lo]) / h;
    const t2 = t * t;
    const t3 = t2 * t;

    // Base di Hermite
    const h00 = 2 * t3 - 3 * t2 + 1;
    const h10 = t3 - 2 * t2 + t;
    const h01 = -2 * t3 + 3 * t2;
    const h11 = t3 - t2;

    return h00 * ys[lo] + h10 * h * tangents[lo] + h01 * ys[lo + 1] + h11 * h * tangents[lo + 1];
  };
}

/**
 * Passo della griglia densa: mensile fino a 5 anni (dove la crescita è più
 * rapida), trimestrale successivamente. Un passo non uniforme mantiene la
 * tabella compatta senza perdere risoluzione nella prima infanzia.
 */
function gridAges(minAge: number, maxAge: number): number[] {
  const ages: number[] = [];
  const monthly = 1 / 12;
  const quarterly = 0.25;

  const start = Math.round(minAge * 12) / 12;
  for (let a = start; a <= Math.min(maxAge, 5) + 1e-9; a += monthly) {
    ages.push(Math.round(a * 1e6) / 1e6);
  }
  if (maxAge > 5) {
    const from = Math.max(minAge, 5) + quarterly;
    for (let a = from; a <= maxAge + 1e-9; a += quarterly) {
      ages.push(Math.round(a * 1e6) / 1e6);
    }
  }
  // Garantisce la presenza esatta degli estremi del dominio
  if (ages.length === 0 || Math.abs(ages[ages.length - 1] - maxAge) > 1e-9) {
    ages.push(maxAge);
  }
  return ages.filter((a, i, arr) => i === 0 || a > arr[i - 1] + 1e-9);
}

/**
 * Genera la tabella LMS densa per una curva, valutando i tre interpolatori
 * sulla griglia di età. Le tabelle sono immutabili e memoizzate dal registry.
 */
export function buildLMSTable(spec: CurveSpec, minAge: number, maxAge: number): LMSTable {
  const fM = monotoneCubic(spec.m);
  const fL = monotoneCubic(spec.l);
  const fS = monotoneCubic(spec.s);

  const ages = gridAges(minAge, maxAge);
  const rows: LMSRow[] = ages.map((age) => ({
    age,
    L: fL(age),
    M: fM(age),
    S: fS(age),
  }));

  return { minAge, maxAge, step: 1 / 12, rows };
}
