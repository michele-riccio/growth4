/**
 * Modulo di inserimento e revisione delle visite.
 * La tabella è editabile in linea: ogni modifica di una misurazione innesca il
 * ricalcolo immediato di BMI, Z-Score, centili e velocità di crescita.
 */
import React, { useState } from 'react';
import { CalendarPlus, Trash2 } from 'lucide-react';
import { useAuxologyStore, type VisitRecord } from '../store/useAuxologyStore';

interface DraftVisit {
  visitDate: string;
  heightCm: string;
  weightKg: string;
  headCircumferenceCm: string;
  waistCircumferenceCm: string;
  boneAgeYears: string;
}

const EMPTY_DRAFT: DraftVisit = {
  visitDate: '',
  heightCm: '',
  weightKg: '',
  headCircumferenceCm: '',
  waistCircumferenceCm: '',
  boneAgeYears: '',
};

function parseOptional(value: string): number | undefined {
  const trimmed = value.trim();
  if (trimmed === '') return undefined;
  const parsed = Number(trimmed);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : undefined;
}

/** Colora lo Z-Score secondo la distanza dalla mediana. */
function zToneClass(z: number | undefined): string {
  if (z === undefined || !Number.isFinite(z)) return 'text-slate-400';
  const distance = Math.abs(z);
  if (distance > 3) return 'text-red-700 font-bold';
  if (distance > 2) return 'text-orange-600 font-semibold';
  if (distance > 1.5) return 'text-amber-600';
  return 'text-slate-700';
}

function fmt(value: number | undefined | null, digits: number): string {
  return value === undefined || value === null || !Number.isFinite(value)
    ? '—'
    : value.toFixed(digits);
}

function fmtSigned(value: number | undefined | null, digits: number): string {
  return value === undefined || value === null || !Number.isFinite(value)
    ? '—'
    : `${value >= 0 ? '+' : ''}${value.toFixed(digits)}`;
}

const VisitRow: React.FC<{ record: VisitRecord }> = ({ record }) => {
  const updateVisit = useAuxologyStore((s) => s.updateVisit);
  const removeVisit = useAuxologyStore((s) => s.removeVisit);

  return (
    <tr className="border-b border-slate-100 last:border-0 hover:bg-slate-50">
      <td className="px-2 py-1.5 text-xs text-slate-700">
        {new Date(record.visitDate).toLocaleDateString('it-IT')}
      </td>
      <td className="px-2 py-1.5 text-right font-mono text-xs tabular-nums text-slate-700">
        {record.evaluationAge.toFixed(2)}
        {record.correctionApplied && (
          <span className="ml-0.5 text-[9px] text-amber-600" title="Età corretta per prematurità">
            ✻
          </span>
        )}
      </td>
      <td className="px-1 py-1">
        <input
          type="number"
          step={0.1}
          value={record.heightCm}
          onChange={(e) => updateVisit(record.id, { heightCm: Number(e.target.value) })}
          className="w-16 rounded border border-transparent bg-transparent px-1 py-0.5 text-right font-mono text-xs tabular-nums hover:border-slate-300 focus:border-clinical-500 focus:bg-white"
          aria-label="Statura in centimetri"
        />
      </td>
      <td className={`px-2 py-1.5 text-right font-mono text-xs tabular-nums ${zToneClass(record.height?.zScore)}`}>
        {fmtSigned(record.height?.zScore, 2)}
      </td>
      <td className="px-2 py-1.5 text-right font-mono text-xs tabular-nums text-slate-500">
        {fmt(record.height?.percentile, 1)}
      </td>
      <td className="px-1 py-1">
        <input
          type="number"
          step={0.1}
          value={record.weightKg}
          onChange={(e) => updateVisit(record.id, { weightKg: Number(e.target.value) })}
          className="w-16 rounded border border-transparent bg-transparent px-1 py-0.5 text-right font-mono text-xs tabular-nums hover:border-slate-300 focus:border-clinical-500 focus:bg-white"
          aria-label="Peso in chilogrammi"
        />
      </td>
      <td className="px-2 py-1.5 text-right font-mono text-xs tabular-nums text-slate-700">
        {fmt(record.bmi, 1)}
      </td>
      <td className={`px-2 py-1.5 text-right font-mono text-xs tabular-nums ${zToneClass(record.bmiAssessment?.zScore)}`}>
        {fmtSigned(record.bmiAssessment?.zScore, 2)}
      </td>
      <td className="px-2 py-1.5 text-right font-mono text-xs tabular-nums text-slate-600">
        {fmt(record.growthVelocity?.velocityCmPerYear, 1)}
        {record.growthVelocity && !record.growthVelocity.reliable && (
          <span className="ml-0.5 text-[9px] text-amber-600" title="Intervallo inferiore a 6 mesi">
            !
          </span>
        )}
      </td>
      <td className="px-1 py-1 text-right">
        <button
          type="button"
          onClick={() => removeVisit(record.id)}
          className="rounded p-1 text-slate-400 transition hover:bg-red-50 hover:text-red-600"
          aria-label={`Elimina la visita del ${new Date(record.visitDate).toLocaleDateString('it-IT')}`}
        >
          <Trash2 size={13} aria-hidden />
        </button>
      </td>
    </tr>
  );
};

export const VisitTable: React.FC = () => {
  const records = useAuxologyStore((s) => s.records);
  const rawVisits = useAuxologyStore((s) => s.visits);
  const addVisit = useAuxologyStore((s) => s.addVisit);
  const patient = useAuxologyStore((s) => s.patient);
  const [draft, setDraft] = useState<DraftVisit>(EMPTY_DRAFT);
  const [error, setError] = useState<string | null>(null);

  const discarded = rawVisits.length - records.length;

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();

    if (!patient.birthDate) {
      setError('Inserire la data di nascita del paziente prima di registrare una visita.');
      return;
    }
    const height = parseOptional(draft.heightCm);
    const weight = parseOptional(draft.weightKg);
    if (!draft.visitDate || height === undefined || weight === undefined) {
      setError('Data della visita, statura e peso sono obbligatori.');
      return;
    }
    if (new Date(draft.visitDate) < new Date(patient.birthDate)) {
      setError('La data della visita non può precedere la data di nascita.');
      return;
    }

    addVisit({
      visitDate: draft.visitDate,
      heightCm: height,
      weightKg: weight,
      headCircumferenceCm: parseOptional(draft.headCircumferenceCm),
      waistCircumferenceCm: parseOptional(draft.waistCircumferenceCm),
      boneAgeYears: parseOptional(draft.boneAgeYears),
    });
    setDraft(EMPTY_DRAFT);
    setError(null);
  };

  const field = (key: keyof DraftVisit) => ({
    value: draft[key],
    onChange: (e: React.ChangeEvent<HTMLInputElement>) =>
      setDraft((d) => ({ ...d, [key]: e.target.value })),
  });

  return (
    <section className="panel">
      <header className="panel-header justify-between">
        <span className="flex items-center gap-2">
          <CalendarPlus size={15} aria-hidden />
          Storico visite
        </span>
        <span className="text-[11px] font-medium normal-case tracking-normal text-slate-400">
          {records.length} rilevazion{records.length === 1 ? 'e' : 'i'}
        </span>
      </header>

      <form onSubmit={handleSubmit} className="border-b border-slate-200 bg-slate-50 p-3">
        <div className="grid grid-cols-3 gap-2">
          <div className="col-span-3">
            <label className="field-label" htmlFor="visitDate">Data visita *</label>
            <input id="visitDate" type="date" className="field-input" required {...field('visitDate')} />
          </div>
          <div>
            <label className="field-label" htmlFor="draftHeight">Statura (cm) *</label>
            <input
              id="draftHeight" type="number" step={0.1} min={20} max={230}
              className="field-input" placeholder="130.0" required {...field('heightCm')}
            />
          </div>
          <div>
            <label className="field-label" htmlFor="draftWeight">Peso (kg) *</label>
            <input
              id="draftWeight" type="number" step={0.01} min={0.3} max={250}
              className="field-input" placeholder="28.0" required {...field('weightKg')}
            />
          </div>
          <div>
            <label className="field-label" htmlFor="draftBoneAge">Età ossea (anni)</label>
            <input
              id="draftBoneAge" type="number" step={0.1} min={0} max={20}
              className="field-input" placeholder="—" {...field('boneAgeYears')}
            />
          </div>
          <div>
            <label className="field-label" htmlFor="draftHead">Circ. cranica (cm)</label>
            <input
              id="draftHead" type="number" step={0.1} min={20} max={70}
              className="field-input" placeholder="—" {...field('headCircumferenceCm')}
            />
          </div>
          <div>
            <label className="field-label" htmlFor="draftWaist">Circ. vita (cm)</label>
            <input
              id="draftWaist" type="number" step={0.1} min={20} max={200}
              className="field-input" placeholder="—" {...field('waistCircumferenceCm')}
            />
          </div>
          <div className="flex items-end">
            <button
              type="submit"
              className="w-full rounded-md bg-clinical-600 px-3 py-1.5 text-sm font-semibold text-white shadow-sm transition hover:bg-clinical-700 active:bg-clinical-800"
            >
              Aggiungi
            </button>
          </div>
        </div>

        {error && (
          <p role="alert" className="mt-2 text-[11px] font-medium text-red-600">
            {error}
          </p>
        )}
      </form>

      <div className="overflow-x-auto">
        <table className="w-full min-w-[640px] border-collapse">
          <thead>
            <tr className="border-b border-slate-200 bg-white text-[10px] uppercase tracking-wide text-slate-500">
              <th className="px-2 py-2 text-left font-semibold">Data</th>
              <th className="px-2 py-2 text-right font-semibold">Età</th>
              <th className="px-2 py-2 text-right font-semibold">Alt. cm</th>
              <th className="px-2 py-2 text-right font-semibold">H SDS</th>
              <th className="px-2 py-2 text-right font-semibold">H cent.</th>
              <th className="px-2 py-2 text-right font-semibold">Peso kg</th>
              <th className="px-2 py-2 text-right font-semibold">BMI</th>
              <th className="px-2 py-2 text-right font-semibold">BMI SDS</th>
              <th className="px-2 py-2 text-right font-semibold">VC cm/a</th>
              <th className="px-2 py-2" />
            </tr>
          </thead>
          <tbody>
            {records.length === 0 ? (
              <tr>
                <td colSpan={10} className="px-3 py-8 text-center text-xs text-slate-400">
                  Nessuna visita registrata. Inserire la prima rilevazione antropometrica.
                </td>
              </tr>
            ) : (
              records.map((record) => <VisitRow key={record.id} record={record} />)
            )}
          </tbody>
        </table>
      </div>

      {discarded > 0 && (
        <p className="border-t border-slate-200 bg-amber-50 px-3 py-2 text-[11px] text-amber-800">
          {discarded} rilevazion{discarded === 1 ? 'e' : 'i'} esclus{discarded === 1 ? 'a' : 'e'} dal
          calcolo: data non valida o antecedente alla nascita.
        </p>
      )}
    </section>
  );
};

export default VisitTable;
