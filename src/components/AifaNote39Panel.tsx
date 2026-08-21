/**
 * Scheda di notifica Nota 39 AIFA.
 * Raccoglie i dati clinici e di laboratorio necessari alla verifica dei criteri
 * di rimborsabilità dell'ormone della crescita e mostra l'esito per ciascuna
 * indicazione, distinguendo i criteri soddisfatti, non soddisfatti e non
 * ancora valutabili.
 */
import React, { useState } from 'react';
import { Check, ChevronDown, FileCheck2, HelpCircle, X } from 'lucide-react';
import { useAuxologyStore } from '../store/useAuxologyStore';
import {
  evaluateAifaNote39,
  type AifaAuxologicalInput,
  type AifaCriterion,
} from '../utils/clinicalCriteria';

const CriterionRow: React.FC<{ criterion: AifaCriterion }> = ({ criterion }) => {
  const tone =
    criterion.met === true
      ? 'text-emerald-700'
      : criterion.met === false
        ? 'text-slate-400'
        : 'text-amber-600';
  const Icon = criterion.met === true ? Check : criterion.met === false ? X : HelpCircle;

  return (
    <li className="flex gap-2 py-1">
      <span className={`mt-0.5 shrink-0 ${tone}`}>
        <Icon size={13} aria-hidden />
      </span>
      <div className="min-w-0">
        <p className={`text-[11px] leading-snug ${criterion.met === true ? 'font-semibold text-slate-800' : 'text-slate-600'}`}>
          {criterion.label}
        </p>
        <p className="text-[10px] leading-snug text-slate-400">{criterion.detail}</p>
      </div>
    </li>
  );
};

export const AifaNote39Panel: React.FC = () => {
  const records = useAuxologyStore((s) => s.records);
  const aifaInput = useAuxologyStore((s) => s.aifaInput);
  const setAifaInput = useAuxologyStore((s) => s.setAifaInput);
  const deviation = useAuxologyStore((s) => s.getHeightDeviationFromTargetSD)();
  const [expanded, setExpanded] = useState(true);

  const latest = records.length > 0 ? records[records.length - 1] : null;

  if (!latest) {
    return (
      <section className="panel">
        <header className="panel-header">
          <FileCheck2 size={15} aria-hidden />
          Nota 39 AIFA
        </header>
        <p className="px-4 py-6 text-center text-xs text-slate-400">
          La verifica dei criteri richiede almeno una rilevazione antropometrica.
        </p>
      </section>
    );
  }

  const aux: AifaAuxologicalInput = {
    ageYears: latest.decimalAge,
    heightZScore: latest.height?.zScore ?? NaN,
    heightDeviationFromTargetSD: deviation,
    growthVelocityZScore: latest.growthVelocity?.zScore ?? null,
    growthVelocityPercentile: latest.growthVelocity?.percentile ?? null,
    bmiPercentile: latest.bmiAssessment?.percentile ?? null,
  };

  const results = evaluateAifaNote39(aux, aifaInput);
  const eligible = results.filter((r) => r.eligible);

  const numberField = (
    key: 'ghPeakTest1' | 'ghPeakTest2' | 'birthWeightZScore' | 'birthLengthZScore',
    label: string,
    placeholder: string,
  ) => (
    <div>
      <label className="field-label" htmlFor={key}>{label}</label>
      <input
        id={key}
        type="number"
        step={0.1}
        className="field-input"
        placeholder={placeholder}
        value={aifaInput[key] ?? ''}
        onChange={(e) =>
          setAifaInput({ [key]: e.target.value === '' ? undefined : Number(e.target.value) })
        }
      />
    </div>
  );

  const checkbox = (
    key: 'usesGhrhArginine' | 'karyotypeConfirmed' | 'geneticDiagnosisConfirmed' | 'severeSleepApnea',
    label: string,
  ) => (
    <label className="flex cursor-pointer items-start gap-2 py-1 text-[11px] leading-snug text-slate-600">
      <input
        type="checkbox"
        className="mt-0.5 h-3.5 w-3.5 rounded border-slate-300 text-clinical-600 focus:ring-clinical-500"
        checked={aifaInput[key] ?? false}
        onChange={(e) => setAifaInput({ [key]: e.target.checked })}
      />
      {label}
    </label>
  );

  return (
    <section className="panel">
      <header className="panel-header justify-between">
        <span className="flex items-center gap-2">
          <FileCheck2 size={15} aria-hidden />
          Nota 39 AIFA — rimborsabilità rGH
        </span>
        <button
          type="button"
          onClick={() => setExpanded((v) => !v)}
          className="rounded p-0.5 text-slate-400 transition hover:text-slate-600"
          aria-expanded={expanded}
          aria-label={expanded ? 'Comprimi la scheda' : 'Espandi la scheda'}
        >
          <ChevronDown
            size={15}
            className={`transition-transform ${expanded ? '' : '-rotate-90'}`}
            aria-hidden
          />
        </button>
      </header>

      {/* Esito complessivo */}
      <div
        className={`px-4 py-2.5 text-xs font-semibold ${
          eligible.length > 0
            ? 'bg-emerald-50 text-emerald-800'
            : 'bg-slate-50 text-slate-500'
        }`}
      >
        {eligible.length > 0
          ? `Criteri compatibili: ${eligible.map((r) => r.label).join(' · ')}`
          : 'Nessuna indicazione risulta al momento compatibile'}
      </div>

      {expanded && (
        <>
          {/* Dati clinici e di laboratorio */}
          <div className="space-y-3 border-b border-slate-200 bg-slate-50 p-3">
            <div>
              <p className="mb-1.5 stat-label">Test farmacologici di stimolo del GH</p>
              <div className="grid grid-cols-2 gap-2">
                {numberField('ghPeakTest1', 'Picco test 1 (µg/L)', '—')}
                {numberField('ghPeakTest2', 'Picco test 2 (µg/L)', '—')}
              </div>
              {checkbox('usesGhrhArginine', 'Test GHRH + Arginina impiegato (soglia 20 µg/L)')}
            </div>

            <div>
              <p className="mb-1.5 stat-label">Dati neonatali (indicazione SGA)</p>
              <div className="grid grid-cols-2 gap-2">
                {numberField('birthWeightZScore', 'Peso nascita (SD)', '—')}
                {numberField('birthLengthZScore', 'Lunghezza nascita (SD)', '—')}
              </div>
            </div>

            <div>
              <p className="mb-1 stat-label">Conferme diagnostiche</p>
              {checkbox('karyotypeConfirmed', 'Cariotipo confermato (sindrome di Turner)')}
              {checkbox('geneticDiagnosisConfirmed', 'Diagnosi genetica confermata (Prader-Willi)')}
              {checkbox('severeSleepApnea', 'Apnee notturne gravemente ostruttive documentate')}
            </div>
          </div>

          {/* Esito per indicazione */}
          <div className="divide-y divide-slate-100">
            {results.map((result) => (
              <div key={result.indication} className="px-4 py-3">
                <div className="mb-1.5 flex items-baseline justify-between gap-2">
                  <h3 className="text-xs font-bold text-slate-800">{result.label}</h3>
                  <span
                    className={`shrink-0 rounded px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wide ${
                      result.eligible
                        ? 'bg-emerald-100 text-emerald-700'
                        : result.incomplete
                          ? 'bg-amber-100 text-amber-700'
                          : 'bg-slate-100 text-slate-500'
                    }`}
                  >
                    {result.eligible
                      ? 'Compatibile'
                      : result.incomplete
                        ? 'Dati incompleti'
                        : 'Non compatibile'}
                  </span>
                </div>

                <p className="mb-1 text-[10px] font-semibold uppercase tracking-wide text-slate-400">
                  Criteri auxologici
                  {result.indication === 'GHD' && ' (alternativi)'}
                </p>
                <ul>
                  {result.auxological.map((criterion) => (
                    <CriterionRow key={criterion.id} criterion={criterion} />
                  ))}
                </ul>

                <p className="mb-1 mt-2 text-[10px] font-semibold uppercase tracking-wide text-slate-400">
                  Requisiti diagnostici
                </p>
                <ul>
                  {result.diagnostic.map((criterion) => (
                    <CriterionRow key={criterion.id} criterion={criterion} />
                  ))}
                </ul>
              </div>
            ))}
          </div>

          <p className="border-t border-slate-200 bg-amber-50 px-4 py-2 text-[10px] leading-snug text-amber-800">
            Strumento di supporto alla decisione clinica. La verifica dei criteri di
            rimborsabilità e la prescrizione restano di competenza del centro prescrittore
            autorizzato.
          </p>
        </>
      )}
    </section>
  );
};

export default AifaNote39Panel;
