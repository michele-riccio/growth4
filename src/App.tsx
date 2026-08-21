/**
 * Growth 4 SIEDP — shell applicativa.
 *
 * Layout a due colonne, come nella scheda clinica di riferimento:
 *  - colonna sinistra: anagrafica, target parentale, tabella delle visite;
 *  - colonna destra: carta auxologica SVG, alert clinici, scheda Nota 39 AIFA.
 */
import React, { useState } from 'react';
import { Activity, BookOpen, LineChart, RotateCcw, ZoomIn } from 'lucide-react';
import PatientForm from './components/PatientForm';
import VisitTable from './components/VisitTable';
import ClinicalAlerts from './components/ClinicalAlerts';
import AifaNote39Panel from './components/AifaNote39Panel';
import StandardSelector from './components/StandardSelector';
import PrintReportButton from './components/PrintReportButton';
import AuxologyChart, { type CurveMode } from './components/AuxologyChart';
import { useAuxologyStore } from './store/useAuxologyStore';
import { getStandard } from './data/referenceData';
import { DEMO_PATIENT, DEMO_VISITS } from './demoCase';

const CURVE_MODES: Array<{ value: CurveMode; label: string }> = [
  { value: 'PERCENTILE', label: 'Centili' },
  { value: 'SD', label: 'Deviazioni standard' },
];

const App: React.FC = () => {
  const patient = useAuxologyStore((s) => s.patient);
  const records = useAuxologyStore((s) => s.records);
  const selectedStandard = useAuxologyStore((s) => s.selectedStandard);
  const selectedMetric = useAuxologyStore((s) => s.selectedMetric);
  const target = useAuxologyStore((s) => s.getTargetParental)();
  const [mode, setMode] = useState<CurveMode>('PERCENTILE');
  const [zoomToPatient, setZoomToPatient] = useState(false);

  // Restringe il dominio di età all'intervallo effettivamente coperto dalle
  // rilevazioni, con un margine di un anno per lato: sulle carte 0-20 anni una
  // serie concentrata in poche annate risulta altrimenti illeggibile.
  const zoomDomain = React.useMemo(() => {
    if (!zoomToPatient || records.length === 0) return null;
    const ages = records.map((r) => r.evaluationAge);
    return {
      minAge: Math.max(0, Math.min(...ages) - 1),
      maxAge: Math.max(...ages) + 1,
    };
  }, [zoomToPatient, records]);

  const standard = getStandard(selectedStandard);
  const latest = records.length > 0 ? records[records.length - 1] : null;

  const loadDemo = () => {
    const store = useAuxologyStore.getState();
    store.setPatient(DEMO_PATIENT);
    store.clearVisits();
    for (const visit of DEMO_VISITS) store.addVisit(visit);
  };

  return (
    <div className="min-h-screen bg-slate-100">
      {/* Intestazione applicativa */}
      <header className="sticky top-0 z-20 border-b border-clinical-800 bg-clinical-700 text-white shadow-sm">
        <div className="mx-auto flex max-w-[1600px] flex-wrap items-center justify-between gap-3 px-4 py-2.5">
          <div className="flex items-center gap-2.5">
            <Activity size={20} aria-hidden />
            <div>
              <h1 className="text-sm font-bold leading-tight">Growth 4 SIEDP</h1>
              <p className="text-[10px] leading-tight text-clinical-200">
                Valutazione auxologica pediatrica · LMS Cole &amp; Green
              </p>
            </div>
          </div>

          {/* Riepilogo anagrafico rapido */}
          <div className="flex flex-wrap items-center gap-x-5 gap-y-1 text-[11px]">
            <div>
              <span className="text-clinical-300">Paziente </span>
              <span className="font-semibold">
                {`${patient.lastName} ${patient.firstName}`.trim() || '—'}
              </span>
            </div>
            <div>
              <span className="text-clinical-300">Sesso </span>
              <span className="font-semibold">{patient.sex === 'M' ? 'M' : 'F'}</span>
            </div>
            <div>
              <span className="text-clinical-300">Età </span>
              <span className="font-mono font-semibold tabular-nums">
                {latest ? `${latest.decimalAge.toFixed(2)} a` : '—'}
              </span>
            </div>
            <div>
              <span className="text-clinical-300">Target </span>
              <span className="font-mono font-semibold tabular-nums">
                {target.targetCm.toFixed(1)} cm
              </span>
              <span className="ml-1 text-clinical-300">
                ({target.rangeMinCm.toFixed(1)}–{target.rangeMaxCm.toFixed(1)})
              </span>
            </div>
            {latest?.height && (
              <div>
                <span className="text-clinical-300">Statura </span>
                <span className="font-mono font-semibold tabular-nums">
                  {latest.heightCm.toFixed(1)} cm
                </span>
                <span className="ml-1 font-mono tabular-nums text-clinical-200">
                  ({latest.height.zScore >= 0 ? '+' : ''}
                  {latest.height.zScore.toFixed(2)} SD)
                </span>
              </div>
            )}
          </div>

          <div className="flex items-center gap-2 no-print">
            <button
              type="button"
              onClick={loadDemo}
              className="inline-flex items-center gap-1.5 rounded-md border border-clinical-500 px-2.5 py-1.5 text-[11px] font-semibold text-clinical-100 transition hover:bg-clinical-600"
            >
              <RotateCcw size={13} aria-hidden />
              Caso dimostrativo
            </button>
            <PrintReportButton />
          </div>
        </div>
      </header>

      {/* Avviso sulla provenienza dei dati di riferimento */}
      {standard.provenance === 'MODELLED' && (
        <div className="border-b border-amber-300 bg-amber-100 px-4 py-1.5 text-center text-[11px] text-amber-900">
          <BookOpen size={12} className="mr-1 inline align-text-top" aria-hidden />
          <strong>Prototipo dimostrativo.</strong> I parametri LMS dello standard{' '}
          {standard.shortLabel} sono ricostruiti per interpolazione e non sono la tabella ufficiale
          validata: gli Z-Score prodotti non sono utilizzabili per decisioni cliniche.
        </div>
      )}

      <main className="mx-auto grid max-w-[1600px] grid-cols-1 gap-4 p-4 xl:grid-cols-[minmax(380px,460px)_1fr]">
        {/* Colonna sinistra */}
        <div className="space-y-4">
          <PatientForm />
          <VisitTable />
        </div>

        {/* Colonna destra */}
        <div className="space-y-4">
          <section className="panel">
            <header className="panel-header justify-between gap-3">
              <span className="flex items-center gap-2">
                <LineChart size={15} aria-hidden />
                Carta auxologica
              </span>
              <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setZoomToPatient((v) => !v)}
                aria-pressed={zoomToPatient}
                disabled={records.length === 0}
                title="Restringe l'asse delle età all'intervallo delle rilevazioni"
                className={`inline-flex items-center gap-1 rounded px-2 py-1 text-[11px] font-semibold normal-case tracking-normal transition disabled:cursor-not-allowed disabled:opacity-40 ${
                  zoomToPatient
                    ? 'bg-clinical-600 text-white'
                    : 'bg-slate-100 text-slate-500 hover:text-slate-700'
                }`}
              >
                <ZoomIn size={12} aria-hidden />
                Zoom paziente
              </button>
              <div className="flex gap-0.5 rounded-md bg-slate-100 p-0.5">
                {CURVE_MODES.map((option) => (
                  <button
                    key={option.value}
                    type="button"
                    onClick={() => setMode(option.value)}
                    aria-pressed={mode === option.value}
                    className={`rounded px-2 py-1 text-[11px] font-semibold normal-case tracking-normal transition ${
                      mode === option.value
                        ? 'bg-white text-clinical-700 shadow-sm'
                        : 'text-slate-500 hover:text-slate-700'
                    }`}
                  >
                    {option.label}
                  </button>
                ))}
              </div>
              </div>
            </header>

            <div className="space-y-3 p-3">
              <StandardSelector />

              <AuxologyChart
                visits={records}
                standard={selectedStandard}
                metric={selectedMetric}
                sex={patient.sex}
                mode={mode}
                targetParentalCm={target.targetCm}
                targetRangeMinCm={target.rangeMinCm}
                targetRangeMaxCm={target.rangeMaxCm}
                minAge={zoomDomain?.minAge}
                maxAge={zoomDomain?.maxAge}
              />

              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[10px] text-slate-500">
                <span className="flex items-center gap-1.5">
                  <span className="h-0.5 w-4 rounded" style={{ backgroundColor: standard.accent }} />
                  Mediana (50° centile)
                </span>
                <span className="flex items-center gap-1.5">
                  <span className="h-0.5 w-4 rounded bg-slate-400" />
                  Curve di riferimento
                </span>
                <span className="flex items-center gap-1.5">
                  <span className="h-2 w-2 rounded-full bg-emerald-600" />
                  Misurazioni del paziente
                </span>
                {selectedMetric === 'height' && (
                  <span className="flex items-center gap-1.5">
                    <span className="h-3 w-2 rounded-sm bg-red-500/25" />
                    Target Parentale ±2 SD
                  </span>
                )}
                <span className="ml-auto">{standard.source}</span>
              </div>
            </div>
          </section>

          <ClinicalAlerts />
          <AifaNote39Panel />
        </div>
      </main>

      <footer className="mx-auto max-w-[1600px] px-4 pb-6 text-center text-[10px] leading-relaxed text-slate-400">
        Growth 4 SIEDP — prototipo di replicazione full-stack. Motore LMS di Cole &amp; Green, età
        decimale sull&apos;anno gregoriano medio, età corretta per prematurità, target parentale di
        Tanner, criteri WHO dell&apos;adiposità e Nota 39 AIFA.
        <br />
        Strumento di supporto alla decisione clinica: non sostituisce la valutazione dello
        specialista.
      </footer>
    </div>
  );
};

export default App;
