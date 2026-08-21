/**
 * Attivazione della generazione del referto clinico PDF.
 * Il renderer viene importato dinamicamente al primo utilizzo: la libreria di
 * impaginazione pesa quanto il resto dell'applicazione e non serve al caricamento.
 */
import React, { useState } from 'react';
import { FileDown, Loader2 } from 'lucide-react';
import { useAuxologyStore } from '../store/useAuxologyStore';
import { getStandard } from '../data/referenceData';
import { evaluateAifaNote39, type AifaAuxologicalInput } from '../utils/clinicalCriteria';

function fileNameFor(lastName: string, firstName: string): string {
  const base = `${lastName}_${firstName}`.trim().replace(/\s+/g, '_');
  const safe = base.replace(/[^A-Za-z0-9_\-]/g, '') || 'paziente';
  return `referto_auxologico_${safe}.pdf`;
}

export const PrintReportButton: React.FC = () => {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const records = useAuxologyStore((s) => s.records);

  const handleClick = async () => {
    setBusy(true);
    setError(null);
    try {
      const state = useAuxologyStore.getState();
      const latest = state.records[state.records.length - 1] ?? null;
      const deviation = state.getHeightDeviationFromTargetSD();

      const aifaResults = latest
        ? evaluateAifaNote39(
            {
              ageYears: latest.decimalAge,
              heightZScore: latest.height?.zScore ?? NaN,
              heightDeviationFromTargetSD: deviation,
              growthVelocityZScore: latest.growthVelocity?.zScore ?? null,
              growthVelocityPercentile: latest.growthVelocity?.percentile ?? null,
              bmiPercentile: latest.bmiAssessment?.percentile ?? null,
            } satisfies AifaAuxologicalInput,
            state.aifaInput,
          )
        : undefined;

      const [{ pdf }, { ClinicalReportPDF }] = await Promise.all([
        import('@react-pdf/renderer'),
        import('./ClinicalReportPDF'),
      ]);

      const blob = await pdf(
        <ClinicalReportPDF
          patient={state.patient}
          visits={state.records}
          targetParental={state.getTargetParental()}
          standard={getStandard(state.selectedStandard)}
          prediction={state.getAdultHeightPrediction()}
          aifaResults={aifaResults}
          issuedAt={new Date()}
        />,
      ).toBlob();

      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = fileNameFor(state.patient.lastName, state.patient.firstName);
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Generazione del referto non riuscita.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex flex-col items-end">
      <button
        type="button"
        onClick={handleClick}
        disabled={busy || records.length === 0}
        className="inline-flex items-center gap-1.5 rounded-md bg-clinical-700 px-3 py-1.5 text-xs font-semibold text-white shadow-sm transition hover:bg-clinical-800 disabled:cursor-not-allowed disabled:bg-slate-300"
        title={
          records.length === 0
            ? 'Inserire almeno una rilevazione per generare il referto'
            : 'Genera e scarica il referto clinico in PDF'
        }
      >
        {busy ? <Loader2 size={14} className="animate-spin" aria-hidden /> : <FileDown size={14} aria-hidden />}
        {busy ? 'Generazione…' : 'Stampa referto'}
      </button>
      {error && (
        <p role="alert" className="mt-1 max-w-xs text-right text-[10px] text-red-600">
          {error}
        </p>
      )}
    </div>
  );
};

export default PrintReportButton;
