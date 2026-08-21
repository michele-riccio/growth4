/**
 * Scheda anagrafica del paziente.
 * Ogni variazione propaga immediatamente il ricalcolo dell'intera serie storica:
 * il sesso e l'età gestazionale cambiano lo standard di lettura, le stature
 * parentali ricalcolano il Target Parentale.
 */
import React from 'react';
import { Ruler, UserRound } from 'lucide-react';
import { useAuxologyStore } from '../store/useAuxologyStore';
import type { Sex } from '../data/types';

const SEX_OPTIONS: Array<{ value: Sex; label: string }> = [
  { value: 'M', label: 'Maschile' },
  { value: 'F', label: 'Femminile' },
];

export const PatientForm: React.FC = () => {
  const patient = useAuxologyStore((s) => s.patient);
  const setPatient = useAuxologyStore((s) => s.setPatient);
  const target = useAuxologyStore((s) => s.getTargetParental)();

  const preterm = patient.gestationalWeeks < 37;

  return (
    <section className="panel">
      <header className="panel-header">
        <UserRound size={15} aria-hidden />
        Anagrafica paziente
      </header>

      <div className="space-y-3 p-4">
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="field-label" htmlFor="lastName">Cognome</label>
            <input
              id="lastName"
              className="field-input"
              value={patient.lastName}
              onChange={(e) => setPatient({ lastName: e.target.value })}
              placeholder="Rossi"
              autoComplete="off"
            />
          </div>
          <div>
            <label className="field-label" htmlFor="firstName">Nome</label>
            <input
              id="firstName"
              className="field-input"
              value={patient.firstName}
              onChange={(e) => setPatient({ firstName: e.target.value })}
              placeholder="Mario"
              autoComplete="off"
            />
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="field-label" htmlFor="birthDate">Data di nascita</label>
            <input
              id="birthDate"
              type="date"
              className="field-input"
              value={patient.birthDate}
              onChange={(e) => setPatient({ birthDate: e.target.value })}
            />
          </div>
          <div>
            <label className="field-label" htmlFor="recordId">Identificativo cartella</label>
            <input
              id="recordId"
              className="field-input"
              value={patient.recordId ?? ''}
              onChange={(e) => setPatient({ recordId: e.target.value })}
              placeholder="Facoltativo"
              autoComplete="off"
            />
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <span className="field-label">Sesso</span>
            <div className="mt-1 grid grid-cols-2 gap-1 rounded-md bg-slate-100 p-0.5">
              {SEX_OPTIONS.map((option) => (
                <button
                  key={option.value}
                  type="button"
                  onClick={() => setPatient({ sex: option.value })}
                  aria-pressed={patient.sex === option.value}
                  className={`rounded px-2 py-1.5 text-xs font-semibold transition ${
                    patient.sex === option.value
                      ? 'bg-white text-clinical-700 shadow-sm'
                      : 'text-slate-500 hover:text-slate-700'
                  }`}
                >
                  {option.label}
                </button>
              ))}
            </div>
          </div>
          <div>
            <label className="field-label" htmlFor="gestationalWeeks">
              Settimane di gestazione
            </label>
            <input
              id="gestationalWeeks"
              type="number"
              min={22}
              max={44}
              step={1}
              className="field-input"
              value={patient.gestationalWeeks}
              onChange={(e) => setPatient({ gestationalWeeks: Number(e.target.value) })}
            />
          </div>
        </div>

        {preterm && (
          <p className="rounded-md border border-amber-200 bg-amber-50 px-2.5 py-1.5 text-[11px] leading-snug text-amber-800">
            Nato pretermine ({patient.gestationalWeeks} settimane): l&apos;età di valutazione è
            corretta di {(40 - patient.gestationalWeeks).toFixed(0)} settimane fino ai 2 anni.
          </p>
        )}

        <div className="border-t border-slate-200 pt-3">
          <div className="mb-2 flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide text-slate-500">
            <Ruler size={13} aria-hidden />
            Stature parentali
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="field-label" htmlFor="motherHeight">Madre (cm)</label>
              <input
                id="motherHeight"
                type="number"
                min={100}
                max={220}
                step={0.5}
                className="field-input"
                value={patient.motherHeightCm}
                onChange={(e) => setPatient({ motherHeightCm: Number(e.target.value) })}
              />
            </div>
            <div>
              <label className="field-label" htmlFor="fatherHeight">Padre (cm)</label>
              <input
                id="fatherHeight"
                type="number"
                min={100}
                max={230}
                step={0.5}
                className="field-input"
                value={patient.fatherHeightCm}
                onChange={(e) => setPatient({ fatherHeightCm: Number(e.target.value) })}
              />
            </div>
          </div>

          <div className="mt-3 rounded-md border border-clinical-200 bg-clinical-50 px-3 py-2.5">
            <div className="stat-label text-clinical-700">Target Parentale (Tanner)</div>
            <div className="mt-0.5 font-mono text-xl font-bold tabular-nums text-clinical-800">
              {target.targetCm.toFixed(1)} <span className="text-sm font-semibold">cm</span>
            </div>
            <div className="mt-0.5 text-[11px] text-clinical-700">
              Range ±2 SD (±8.5 cm): {target.rangeMinCm.toFixed(1)} – {target.rangeMaxCm.toFixed(1)} cm
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};

export default PatientForm;
