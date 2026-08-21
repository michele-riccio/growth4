/**
 * Commutatore dello standard di riferimento e della metrica tracciata.
 * Il cambio di standard riallinea istantaneamente tutti gli Z-Score della serie.
 */
import React from 'react';
import { useAuxologyStore } from '../store/useAuxologyStore';
import { availableMetrics, listStandardsForSex } from '../data/referenceData';
import { METRIC_LABELS, type MetricKey } from '../data/types';

export const StandardSelector: React.FC = () => {
  const sex = useAuxologyStore((s) => s.patient.sex);
  const selectedStandard = useAuxologyStore((s) => s.selectedStandard);
  const selectedMetric = useAuxologyStore((s) => s.selectedMetric);
  const setSelectedStandard = useAuxologyStore((s) => s.setSelectedStandard);
  const setSelectedMetric = useAuxologyStore((s) => s.setSelectedMetric);

  const standards = listStandardsForSex(sex);
  const metrics = availableMetrics(selectedStandard);

  // Se lo standard corrente non è più applicabile (es. Turner su paziente
  // maschio), la selezione ricade sullo standard di popolazione italiano.
  React.useEffect(() => {
    if (!standards.some((s) => s.id === selectedStandard)) {
      setSelectedStandard('SIEDP_2006');
    }
  }, [standards, selectedStandard, setSelectedStandard]);

  // Analogamente per una metrica non erogata dallo standard selezionato.
  React.useEffect(() => {
    if (!metrics.includes(selectedMetric) && metrics.length > 0) {
      setSelectedMetric(metrics[0]);
    }
  }, [metrics, selectedMetric, setSelectedMetric]);

  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
      <div className="flex items-center gap-1.5">
        <span className="stat-label">Standard</span>
        <div className="flex flex-wrap gap-1 rounded-md bg-slate-100 p-0.5">
          {standards.map((standard) => (
            <button
              key={standard.id}
              type="button"
              onClick={() => setSelectedStandard(standard.id)}
              aria-pressed={selectedStandard === standard.id}
              title={standard.label}
              className={`rounded px-2 py-1 text-[11px] font-semibold transition ${
                selectedStandard === standard.id
                  ? 'bg-white text-clinical-700 shadow-sm'
                  : 'text-slate-500 hover:text-slate-700'
              }`}
            >
              {standard.shortLabel}
            </button>
          ))}
        </div>
      </div>

      <div className="flex items-center gap-1.5">
        <span className="stat-label">Metrica</span>
        <div className="flex flex-wrap gap-1 rounded-md bg-slate-100 p-0.5">
          {metrics.map((metric: MetricKey) => (
            <button
              key={metric}
              type="button"
              onClick={() => setSelectedMetric(metric)}
              aria-pressed={selectedMetric === metric}
              className={`rounded px-2 py-1 text-[11px] font-semibold transition ${
                selectedMetric === metric
                  ? 'bg-white text-clinical-700 shadow-sm'
                  : 'text-slate-500 hover:text-slate-700'
              }`}
            >
              {METRIC_LABELS[metric]}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
};

export default StandardSelector;
