/**
 * Registry degli standard auxologici.
 *
 * Espone un unico punto di accesso ai parametri LMS: dato (standard, metrica,
 * sesso, età decimale) restituisce la terna L/M/S interpolata linearmente fra i
 * due nodi tabellari adiacenti, esattamente come previsto dalle specifiche di
 * Growth 4 SIEDP. Le tabelle dense vengono costruite una sola volta e memoizzate.
 */
import type { LMSParameters } from '../utils/auxologyEngine';
import { interpolateLMS } from '../utils/auxologyEngine';
import { buildLMSTable } from './curveBuilder';
import type { LMSTable, MetricKey, Sex, StandardDefinition, StandardId } from './types';
import { SIEDP_STANDARD } from './standards/siedp';
import { WHO_STANDARD } from './standards/who';
import {
  ACHONDROPLASIA_STANDARD,
  DOWN_STANDARD,
  PRADER_WILLI_STANDARD,
  TURNER_STANDARD,
} from './standards/syndromic';

const REGISTRY: Record<StandardId, StandardDefinition> = {
  SIEDP_2006: SIEDP_STANDARD,
  WHO_2006_2007: WHO_STANDARD,
  ACHONDROPLASIA: ACHONDROPLASIA_STANDARD,
  DOWN: DOWN_STANDARD,
  TURNER: TURNER_STANDARD,
  PRADER_WILLI: PRADER_WILLI_STANDARD,
};

/** Ordine di presentazione nella UI: standard di popolazione, poi sindromici. */
export const STANDARD_ORDER: StandardId[] = [
  'SIEDP_2006',
  'WHO_2006_2007',
  'ACHONDROPLASIA',
  'DOWN',
  'TURNER',
  'PRADER_WILLI',
];

export function getStandard(id: StandardId): StandardDefinition {
  const std = REGISTRY[id];
  if (!std) throw new Error(`Standard di riferimento sconosciuto: ${id}`);
  return std;
}

export function listStandards(): StandardDefinition[] {
  return STANDARD_ORDER.map(getStandard);
}

/** Standard applicabili a un paziente, filtrati per eventuale vincolo di sesso. */
export function listStandardsForSex(sex: Sex): StandardDefinition[] {
  return listStandards().filter((s) => !s.sexRestriction || s.sexRestriction === sex);
}

const tableCache = new Map<string, LMSTable>();

function cacheKey(id: StandardId, metric: MetricKey, sex: Sex): string {
  return `${id}|${metric}|${sex}`;
}

/**
 * Tabella LMS densa per la combinazione richiesta; null se lo standard non
 * copre quella metrica (es. WHO non eroga la circonferenza vita).
 */
export function getLMSTable(id: StandardId, metric: MetricKey, sex: Sex): LMSTable | null {
  const key = cacheKey(id, metric, sex);
  const cached = tableCache.get(key);
  if (cached) return cached;

  const definition = getStandard(id).metrics[metric];
  if (!definition) return null;

  const table = buildLMSTable(definition.curves[sex], definition.minAge, definition.maxAge);
  tableCache.set(key, table);
  return table;
}

export interface LMSLookupResult {
  lms: LMSParameters;
  /** Età effettivamente usata per la lettura (troncata al dominio della tabella). */
  effectiveAge: number;
  /** true quando l'età richiesta cade fuori dal dominio dello standard. */
  outOfRange: boolean;
}

/**
 * Lettura dei parametri LMS a un'età decimale arbitraria.
 * Fuori dal dominio della tabella l'età viene troncata all'estremo più vicino e
 * il risultato è marcato outOfRange: nessuna estrapolazione viene effettuata,
 * coerentemente con la prassi auxologica.
 */
export function lookupLMS(
  id: StandardId,
  metric: MetricKey,
  sex: Sex,
  ageYears: number,
): LMSLookupResult | null {
  const table = getLMSTable(id, metric, sex);
  if (!table) return null;

  const { rows } = table;
  const outOfRange = ageYears < table.minAge - 1e-9 || ageYears > table.maxAge + 1e-9;
  const effectiveAge = Math.min(Math.max(ageYears, table.minAge), table.maxAge);

  if (effectiveAge <= rows[0].age) {
    const { L, M, S } = rows[0];
    return { lms: { L, M, S }, effectiveAge, outOfRange };
  }
  const last = rows[rows.length - 1];
  if (effectiveAge >= last.age) {
    const { L, M, S } = last;
    return { lms: { L, M, S }, effectiveAge, outOfRange };
  }

  // Ricerca binaria del nodo inferiore
  let lo = 0;
  let hi = rows.length - 1;
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if (rows[mid].age > effectiveAge) hi = mid;
    else lo = mid;
  }

  const lower = rows[lo];
  const upper = rows[lo + 1];
  const t = (effectiveAge - lower.age) / (upper.age - lower.age);

  return {
    lms: interpolateLMS(
      { L: lower.L, M: lower.M, S: lower.S },
      { L: upper.L, M: upper.M, S: upper.S },
      t,
    ),
    effectiveAge,
    outOfRange,
  };
}

/**
 * Adapter conforme alla firma getLMS richiesta dallo store e dal modulo grafico.
 * Restituisce null quando la metrica non è erogata dallo standard selezionato.
 */
export function makeLMSResolver(id: StandardId) {
  return (metric: MetricKey, ageYears: number, sex: Sex): LMSParameters | null => {
    const result = lookupLMS(id, metric, sex, ageYears);
    return result ? result.lms : null;
  };
}

/** Metriche effettivamente disponibili per uno standard. */
export function availableMetrics(id: StandardId): MetricKey[] {
  const std = getStandard(id);
  return (Object.keys(std.metrics) as MetricKey[]).filter((m) => Boolean(std.metrics[m]));
}

/** Dominio di età coperto dallo standard per una metrica. */
export function metricAgeDomain(
  id: StandardId,
  metric: MetricKey,
): { minAge: number; maxAge: number } | null {
  const def = getStandard(id).metrics[metric];
  return def ? { minAge: def.minAge, maxAge: def.maxAge } : null;
}
