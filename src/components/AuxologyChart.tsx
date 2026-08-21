/**
 * Modulo di rendering vettoriale delle carte auxologiche.
 *
 * Traccia in SVG puro, senza dipendenze grafiche esterne:
 *  - le curve dei centili canonici (3° 10° 25° 50° 75° 90° 97°) oppure le linee
 *    di deviazione standard (-3 … +3), commutabili;
 *  - la fascia del Target Parentale in trasparenza sull'asse Y, ancorata all'età
 *    massima del dominio;
 *  - i punti misurati del paziente uniti dalla spezzata di crescita.
 *
 * Il grafico è interamente definito da un viewBox: scala senza perdita di
 * qualità a qualunque risoluzione ed è direttamente stampabile.
 */
import React, { useMemo, useState } from 'react';
import {
  calculateLMSValueFromZScore,
  CANONICAL_PERCENTILES,
  CANONICAL_SD_LINES,
  percentileToZScore,
  type LMSParameters,
} from '../utils/auxologyEngine';
import type { MetricKey, StandardId, Sex } from '../data/types';
import { METRIC_UNITS } from '../data/types';
import { getStandard, lookupLMS, metricAgeDomain } from '../data/referenceData';
import type { VisitRecord } from '../store/useAuxologyStore';

export type CurveMode = 'PERCENTILE' | 'SD';

export interface AuxologyChartProps {
  visits: VisitRecord[];
  standard: StandardId;
  metric: MetricKey;
  sex: Sex;
  /** Target Parentale in cm: tracciato solo sulla carta della statura. */
  targetParentalCm?: number;
  targetRangeMinCm?: number;
  targetRangeMaxCm?: number;
  mode?: CurveMode;
  minAge?: number;
  maxAge?: number;
}

const WIDTH = 900;
const HEIGHT = 620;
const MARGIN = { top: 24, right: 92, bottom: 52, left: 62 };
const INNER_W = WIDTH - MARGIN.left - MARGIN.right;
const INNER_H = HEIGHT - MARGIN.top - MARGIN.bottom;
/** Spaziatura verticale minima fra le etichette di curva sul margine destro. */
const LABEL_MIN_GAP = 12;

/** Z-Score dei centili canonici, calcolati per inversione esatta della CDF. */
const PERCENTILE_Z: Array<{ z: number; label: string; major: boolean }> =
  CANONICAL_PERCENTILES.map((p) => ({
    z: percentileToZScore(p),
    label: `${p}°`,
    major: p === 50,
  }));

const SD_Z: Array<{ z: number; label: string; major: boolean }> = CANONICAL_SD_LINES.map((z) => ({
  z,
  label: z > 0 ? `+${z}` : `${z}`,
  major: z === 0,
}));

/** Colore della curva in funzione della distanza dalla mediana. */
function curveColor(z: number, accent: string): string {
  const distance = Math.abs(z);
  if (distance < 0.01) return accent;
  if (distance <= 1.3) return '#64748b';
  if (distance <= 2.1) return '#94a3b8';
  return '#cbd5e1';
}

function curveWidth(z: number): number {
  const distance = Math.abs(z);
  if (distance < 0.01) return 2.2;
  if (distance >= 1.8) return 1.3;
  return 1;
}

/** Passo di griglia "gradevole" per il dominio dato. */
function niceStep(span: number, targetTicks: number): number {
  const raw = span / targetTicks;
  const magnitude = Math.pow(10, Math.floor(Math.log10(raw)));
  const normalized = raw / magnitude;
  const step = normalized >= 5 ? 10 : normalized >= 2 ? 5 : normalized >= 1 ? 2 : 1;
  return step * magnitude;
}

function formatValue(value: number, metric: MetricKey): string {
  return metric === 'bmi' || metric === 'weight' ? value.toFixed(1) : value.toFixed(0);
}

export const AuxologyChart: React.FC<AuxologyChartProps> = ({
  visits,
  standard,
  metric,
  sex,
  targetParentalCm,
  targetRangeMinCm,
  targetRangeMaxCm,
  mode = 'PERCENTILE',
  minAge,
  maxAge,
}) => {
  const [hovered, setHovered] = useState<string | null>(null);

  const standardDef = getStandard(standard);
  const domain = metricAgeDomain(standard, metric);

  const geometry = useMemo(() => {
    if (!domain) return null;

    // Il dominio richiesto viene sempre ricondotto entro quello coperto dallo
    // standard: la carta non estrapola mai oltre i propri dati di riferimento.
    const ageMin = Math.max(domain.minAge, minAge ?? domain.minAge);
    const ageMax = Math.min(domain.maxAge, maxAge ?? domain.maxAge);
    if (ageMax - ageMin < 0.25) return null;
    const lines = mode === 'PERCENTILE' ? PERCENTILE_Z : SD_Z;

    // Griglia di campionamento: fitta nella prima infanzia, dove le curve
    // hanno la massima curvatura.
    const samples: number[] = [];
    const step = ageMax - ageMin <= 6 ? 1 / 12 : 0.25;
    for (let a = ageMin; a <= ageMax + 1e-9; a += step) samples.push(Math.min(a, ageMax));
    if (samples[samples.length - 1] < ageMax - 1e-9) samples.push(ageMax);

    // Cache delle terne LMS: una sola lettura per ascissa, riusata da ogni curva.
    const lmsByAge = new Map<number, LMSParameters>();
    for (const age of samples) {
      const lookup = lookupLMS(standard, metric, sex, age);
      if (lookup) lmsByAge.set(age, lookup.lms);
    }

    // Dominio verticale: estremi delle curve tracciate, estesi ai dati del
    // paziente e alla fascia del Target Parentale quando presenti.
    let valueMin = Infinity;
    let valueMax = -Infinity;
    for (const lms of lmsByAge.values()) {
      for (const { z } of lines) {
        const value = calculateLMSValueFromZScore(z, lms);
        if (!Number.isFinite(value)) continue;
        if (value < valueMin) valueMin = value;
        if (value > valueMax) valueMax = value;
      }
    }
    if (!Number.isFinite(valueMin) || !Number.isFinite(valueMax)) return null;

    const patientPoints = visits
      .map((visit) => {
        const raw =
          metric === 'height' ? visit.heightCm
          : metric === 'weight' ? visit.weightKg
          : metric === 'bmi' ? visit.bmi
          : metric === 'headCircumference' ? visit.headCircumferenceCm
          : visit.waistCircumferenceCm;
        if (raw === undefined || !Number.isFinite(raw)) return null;
        return { visit, age: visit.evaluationAge, value: raw };
      })
      .filter((p): p is { visit: VisitRecord; age: number; value: number } => p !== null)
      .filter((p) => p.age >= ageMin - 1e-9 && p.age <= ageMax + 1e-9);

    for (const point of patientPoints) {
      valueMin = Math.min(valueMin, point.value);
      valueMax = Math.max(valueMax, point.value);
    }

    // Il Target Parentale è una statura ADULTA: ha senso rappresentarlo solo se
    // l'asse delle età arriva in prossimità della statura definitiva. Su un
    // dominio ristretto all'infanzia la fascia verrebbe collocata a un'età in
    // cui non ha significato e dilaterebbe l'asse verticale.
    const showTarget =
      metric === 'height' &&
      ageMax >= 16 &&
      targetParentalCm !== undefined &&
      targetRangeMinCm !== undefined &&
      targetRangeMaxCm !== undefined;

    if (showTarget) {
      valueMin = Math.min(valueMin, targetRangeMinCm!);
      valueMax = Math.max(valueMax, targetRangeMaxCm!);
    }

    const padding = (valueMax - valueMin) * 0.04;
    valueMin -= padding;
    valueMax += padding;

    const scaleX = (age: number) =>
      MARGIN.left + ((age - ageMin) / (ageMax - ageMin)) * INNER_W;
    const scaleY = (value: number) =>
      MARGIN.top + INNER_H - ((value - valueMin) / (valueMax - valueMin)) * INNER_H;

    const curves = lines.map((line) => {
      const points: string[] = [];
      for (const age of samples) {
        const lms = lmsByAge.get(age);
        if (!lms) continue;
        const value = calculateLMSValueFromZScore(line.z, lms);
        if (!Number.isFinite(value)) continue;
        points.push(`${scaleX(age).toFixed(2)},${scaleY(value).toFixed(2)}`);
      }
      const lastLms = lmsByAge.get(samples[samples.length - 1]);
      const endValue = lastLms ? calculateLMSValueFromZScore(line.z, lastLms) : null;
      return {
        ...line,
        d: points.length > 1 ? `M ${points.join(' L ')}` : '',
        endY: endValue !== null && Number.isFinite(endValue) ? scaleY(endValue) : null,
      };
    });

    // Banda di normalità (-2 … +2 SD) in leggera evidenza cromatica
    const bandTop: string[] = [];
    const bandBottom: string[] = [];
    for (const age of samples) {
      const lms = lmsByAge.get(age);
      if (!lms) continue;
      const upper = calculateLMSValueFromZScore(2, lms);
      const lower = calculateLMSValueFromZScore(-2, lms);
      if (!Number.isFinite(upper) || !Number.isFinite(lower)) continue;
      bandTop.push(`${scaleX(age).toFixed(2)},${scaleY(upper).toFixed(2)}`);
      bandBottom.unshift(`${scaleX(age).toFixed(2)},${scaleY(lower).toFixed(2)}`);
    }
    const normalBand =
      bandTop.length > 1 ? `M ${bandTop.join(' L ')} L ${bandBottom.join(' L ')} Z` : '';

    const xStep = niceStep(ageMax - ageMin, 10);
    const xTicks: number[] = [];
    for (let a = Math.ceil(ageMin / xStep) * xStep; a <= ageMax + 1e-9; a += xStep) {
      xTicks.push(Math.round(a * 1000) / 1000);
    }

    const yStep = niceStep(valueMax - valueMin, 9);
    const yTicks: number[] = [];
    for (let v = Math.ceil(valueMin / yStep) * yStep; v <= valueMax + 1e-9; v += yStep) {
      yTicks.push(Math.round(v * 1000) / 1000);
    }

    // De-collisione delle etichette sul margine destro: dove le curve
    // convergono (tipicamente in prossimità della statura adulta) le ordinate
    // di fine curva si sovrappongono e le etichette diventano illeggibili.
    // Le posizioni vengono distanziate di LABEL_MIN_GAP mantenendo l'ordine.
    const labelled = curves
      .map((curve, index) => ({ index, y: curve.endY }))
      .filter((entry): entry is { index: number; y: number } => entry.y !== null)
      .sort((a, b) => a.y - b.y);

    for (let i = 1; i < labelled.length; i++) {
      const gap = labelled[i].y - labelled[i - 1].y;
      if (gap < LABEL_MIN_GAP) labelled[i].y = labelled[i - 1].y + LABEL_MIN_GAP;
    }
    // Riporta l'intero blocco dentro l'area utile se ha sforato in basso
    const overflow = labelled.length
      ? labelled[labelled.length - 1].y - (MARGIN.top + INNER_H)
      : 0;
    if (overflow > 0) for (const entry of labelled) entry.y -= overflow;

    const labelY = new Map(labelled.map((entry) => [entry.index, entry.y]));
    const curvesWithLabels = curves.map((curve, index) => ({
      ...curve,
      labelY: labelY.get(index) ?? null,
    }));

    return {
      ageMin, ageMax, valueMin, valueMax,
      scaleX, scaleY, curves: curvesWithLabels, normalBand, xTicks, yTicks,
      patientPoints, showTarget,
    };
  }, [
    domain, minAge, maxAge, mode, standard, metric, sex, visits,
    targetParentalCm, targetRangeMinCm, targetRangeMaxCm,
  ]);

  if (!domain || !geometry) {
    return (
      <div className="flex h-72 items-center justify-center rounded-lg border border-dashed border-slate-300 bg-slate-50 px-6 text-center text-sm text-slate-500">
        Lo standard <span className="mx-1 font-semibold">{standardDef.shortLabel}</span> non eroga
        curve di riferimento per questa metrica.
      </div>
    );
  }

  const {
    ageMax, scaleX, scaleY, curves, normalBand, xTicks, yTicks, patientPoints, showTarget,
  } = geometry;

  const unit = METRIC_UNITS[metric];
  const polyline = patientPoints
    .map((p) => `${scaleX(p.age).toFixed(2)},${scaleY(p.value).toFixed(2)}`)
    .join(' L ');

  const hoveredPoint = patientPoints.find((p) => p.visit.id === hovered) ?? null;

  return (
    <svg
      viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
      role="img"
      aria-label={`Carta auxologica ${standardDef.shortLabel}: ${metric}`}
      className="h-auto w-full rounded-lg border border-slate-200 bg-white"
    >
      <rect x={MARGIN.left} y={MARGIN.top} width={INNER_W} height={INNER_H} fill="#fbfcfe" />

      {/* Banda di normalità -2 / +2 SD */}
      {normalBand && <path d={normalBand} fill={standardDef.accent} opacity={0.05} />}

      {/* Griglia */}
      <g>
        {xTicks.map((tick) => (
          <line
            key={`gx-${tick}`}
            x1={scaleX(tick)} y1={MARGIN.top}
            x2={scaleX(tick)} y2={MARGIN.top + INNER_H}
            stroke="#e2e8f0" strokeWidth={1}
          />
        ))}
        {yTicks.map((tick) => (
          <line
            key={`gy-${tick}`}
            x1={MARGIN.left} y1={scaleY(tick)}
            x2={MARGIN.left + INNER_W} y2={scaleY(tick)}
            stroke="#e2e8f0" strokeWidth={1}
          />
        ))}
      </g>

      {/* Curve di riferimento */}
      <g>
        {curves.map((curve) =>
          curve.d ? (
            <path
              key={curve.label}
              d={curve.d}
              fill="none"
              stroke={curveColor(curve.z, standardDef.accent)}
              strokeWidth={curveWidth(curve.z)}
              strokeLinejoin="round"
              strokeLinecap="round"
              strokeDasharray={curve.major ? undefined : Math.abs(curve.z) > 2.1 ? '5 4' : undefined}
            />
          ) : null,
        )}
      </g>

      {/* Etichette delle curve sul margine destro */}
      <g>
        {curves.map((curve) =>
          curve.endY !== null && curve.labelY !== null ? (
            <g key={`lbl-${curve.label}`}>
              {Math.abs(curve.labelY - curve.endY) > 1.5 && (
                <line
                  x1={MARGIN.left + INNER_W}
                  y1={curve.endY}
                  x2={MARGIN.left + INNER_W + 4}
                  y2={curve.labelY}
                  stroke="#cbd5e1"
                  strokeWidth={0.75}
                />
              )}
              <text
                x={MARGIN.left + INNER_W + 6}
                y={curve.labelY + 3.5}
                fontSize={10.5}
                fontWeight={curve.major ? 700 : 500}
                fill={curve.major ? standardDef.accent : '#64748b'}
              >
                {curve.label}
              </text>
            </g>
          ) : null,
        )}
      </g>

      {/* Fascia del Target Parentale, ancorata all'età massima del dominio */}
      {showTarget && (
        <g>
          <rect
            x={scaleX(ageMax) - 16}
            y={scaleY(targetRangeMaxCm!)}
            width={16}
            height={Math.max(2, scaleY(targetRangeMinCm!) - scaleY(targetRangeMaxCm!))}
            fill="#dc2626"
            opacity={0.16}
            rx={2}
          />
          <line
            x1={scaleX(ageMax) - 16} y1={scaleY(targetParentalCm!)}
            x2={scaleX(ageMax)} y2={scaleY(targetParentalCm!)}
            stroke="#dc2626" strokeWidth={2}
          />
          <line
            x1={MARGIN.left} y1={scaleY(targetParentalCm!)}
            x2={scaleX(ageMax) - 16} y2={scaleY(targetParentalCm!)}
            stroke="#dc2626" strokeWidth={1} strokeDasharray="3 5" opacity={0.45}
          />
          <text
            x={scaleX(ageMax) - 20} y={scaleY(targetParentalCm!) - 6}
            fontSize={10} fontWeight={700} fill="#b91c1c" textAnchor="end"
          >
            Target {targetParentalCm!.toFixed(1)} cm
          </text>
        </g>
      )}

      {/* Spezzata di crescita del paziente */}
      {patientPoints.length > 1 && (
        <path
          d={`M ${polyline}`}
          fill="none"
          stroke="#059669"
          strokeWidth={2.4}
          strokeLinejoin="round"
          strokeLinecap="round"
        />
      )}

      {/* Punti misurati */}
      <g>
        {patientPoints.map((point) => (
          <g
            key={point.visit.id}
            onMouseEnter={() => setHovered(point.visit.id)}
            onMouseLeave={() => setHovered(null)}
          >
            <circle
              cx={scaleX(point.age)} cy={scaleY(point.value)} r={11}
              fill="transparent" style={{ cursor: 'pointer' }}
            />
            <circle
              cx={scaleX(point.age)} cy={scaleY(point.value)}
              r={hovered === point.visit.id ? 6 : 4.5}
              fill="#059669" stroke="#ffffff" strokeWidth={1.8}
            />
          </g>
        ))}
      </g>

      {/* Tooltip della misurazione selezionata */}
      {hoveredPoint && (
        <g pointerEvents="none">
          {(() => {
            const x = scaleX(hoveredPoint.age);
            const y = scaleY(hoveredPoint.value);
            const boxW = 150;
            const boxH = 52;
            const boxX = Math.min(Math.max(x - boxW / 2, MARGIN.left + 2), MARGIN.left + INNER_W - boxW - 2);
            const boxY = y - boxH - 14 < MARGIN.top ? y + 14 : y - boxH - 14;
            const assessment =
              metric === 'height' ? hoveredPoint.visit.height
              : metric === 'weight' ? hoveredPoint.visit.weight
              : metric === 'bmi' ? hoveredPoint.visit.bmiAssessment
              : metric === 'headCircumference' ? hoveredPoint.visit.headCircumference
              : hoveredPoint.visit.waistCircumference;
            return (
              <>
                <rect x={boxX} y={boxY} width={boxW} height={boxH} rx={5}
                      fill="#0f172a" opacity={0.94} />
                <text x={boxX + 10} y={boxY + 17} fontSize={10.5} fill="#e2e8f0">
                  {new Date(hoveredPoint.visit.visitDate).toLocaleDateString('it-IT')} ·{' '}
                  {hoveredPoint.age.toFixed(2)} anni
                </text>
                <text x={boxX + 10} y={boxY + 32} fontSize={11.5} fontWeight={700} fill="#ffffff">
                  {formatValue(hoveredPoint.value, metric)} {unit}
                </text>
                {assessment && (
                  <text x={boxX + 10} y={boxY + 45} fontSize={10.5} fill="#5eead4">
                    {assessment.zScore >= 0 ? '+' : ''}
                    {assessment.zScore.toFixed(2)} SD · {assessment.percentile.toFixed(1)}° centile
                  </text>
                )}
              </>
            );
          })()}
        </g>
      )}

      {/* Assi */}
      <line
        x1={MARGIN.left} y1={MARGIN.top + INNER_H}
        x2={MARGIN.left + INNER_W} y2={MARGIN.top + INNER_H}
        stroke="#94a3b8" strokeWidth={1.2}
      />
      <line
        x1={MARGIN.left} y1={MARGIN.top}
        x2={MARGIN.left} y2={MARGIN.top + INNER_H}
        stroke="#94a3b8" strokeWidth={1.2}
      />

      {/* Tacche e valori */}
      <g fontSize={10.5} fill="#64748b">
        {xTicks.map((tick) => (
          <text key={`tx-${tick}`} x={scaleX(tick)} y={MARGIN.top + INNER_H + 16} textAnchor="middle">
            {tick % 1 === 0 ? tick : tick.toFixed(1)}
          </text>
        ))}
        {yTicks.map((tick) => (
          <text
            key={`ty-${tick}`}
            x={MARGIN.left - 8} y={scaleY(tick) + 3.5} textAnchor="end"
          >
            {tick % 1 === 0 ? tick : tick.toFixed(1)}
          </text>
        ))}
      </g>

      {/* Titoli degli assi */}
      <text
        x={MARGIN.left + INNER_W / 2} y={HEIGHT - 12}
        textAnchor="middle" fontSize={11} fontWeight={600} fill="#475569"
      >
        Età {visits.some((v) => v.correctionApplied) ? 'corretta ' : ''}(anni)
      </text>
      <text
        x={-(MARGIN.top + INNER_H / 2)} y={15}
        transform="rotate(-90)"
        textAnchor="middle" fontSize={11} fontWeight={600} fill="#475569"
      >
        {standardDef.metrics[metric]?.label ?? metric} ({unit})
      </text>
    </svg>
  );
};

export default AuxologyChart;
