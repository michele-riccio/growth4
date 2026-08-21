/**
 * Pannello degli alert clinici sulla rilevazione più recente.
 * Segnala: classificazione WHO dell'adiposità, statura fuori dai limiti di
 * normalità, scarto dal Target Parentale, velocità di crescita deficitaria e
 * letture effettuate fuori dal dominio di età dello standard selezionato.
 */
import React from 'react';
import { AlertTriangle, CheckCircle2, Info, TrendingDown, type LucideIcon } from 'lucide-react';
import { useAuxologyStore } from '../store/useAuxologyStore';
import { getStandard } from '../data/referenceData';

type Severity = 'info' | 'warning' | 'critical' | 'ok';

interface Alert {
  id: string;
  severity: Severity;
  title: string;
  detail: string;
}

const SEVERITY_STYLES: Record<Severity, string> = {
  ok: 'border-emerald-200 bg-emerald-50 text-emerald-900',
  info: 'border-slate-200 bg-slate-50 text-slate-700',
  warning: 'border-amber-200 bg-amber-50 text-amber-900',
  critical: 'border-red-200 bg-red-50 text-red-900',
};

const SEVERITY_ICON: Record<Severity, LucideIcon> = {
  ok: CheckCircle2,
  info: Info,
  warning: AlertTriangle,
  critical: AlertTriangle,
};

export const ClinicalAlerts: React.FC = () => {
  const records = useAuxologyStore((s) => s.records);
  const standardId = useAuxologyStore((s) => s.selectedStandard);
  const deviation = useAuxologyStore((s) => s.getHeightDeviationFromTargetSD)();
  const prediction = useAuxologyStore((s) => s.getAdultHeightPrediction)();

  const latest = records.length > 0 ? records[records.length - 1] : null;
  const standard = getStandard(standardId);

  if (!latest) {
    return (
      <section className="panel">
        <header className="panel-header">Valutazione clinica</header>
        <p className="px-4 py-6 text-center text-xs text-slate-400">
          Inserire almeno una rilevazione per ottenere la valutazione clinica.
        </p>
      </section>
    );
  }

  const alerts: Alert[] = [];

  // Adiposità secondo i criteri WHO
  if (latest.adiposity) {
    const { adiposity } = latest;
    if (adiposity.severity === 'none') {
      alerts.push({
        id: 'adiposity',
        severity: 'ok',
        title: `BMI nella norma — ${adiposity.label}`,
        detail: `BMI ${latest.bmi.toFixed(1)} kg/m² · ${adiposity.bmiZScore >= 0 ? '+' : ''}${adiposity.bmiZScore.toFixed(2)} SD (criteri WHO fascia ${adiposity.band} anni)`,
      });
    } else {
      alerts.push({
        id: 'adiposity',
        severity: adiposity.severity,
        title: `Alert WHO — ${adiposity.label}`,
        detail: `BMI ${latest.bmi.toFixed(1)} kg/m² · ${adiposity.bmiZScore >= 0 ? '+' : ''}${adiposity.bmiZScore.toFixed(2)} SD, oltre la soglia di ${adiposity.thresholdCrossed! >= 0 ? '+' : ''}${adiposity.thresholdCrossed} SD prevista per la fascia ${adiposity.band} anni`,
      });
    }
  }

  // Statura
  if (latest.height) {
    const z = latest.height.zScore;
    if (z <= -3 || z >= 3) {
      alerts.push({
        id: 'height',
        severity: 'critical',
        title: z <= -3 ? 'Bassa statura severa' : 'Alta statura severa',
        detail: `Statura ${latest.heightCm.toFixed(1)} cm · ${z >= 0 ? '+' : ''}${z.toFixed(2)} SD (${latest.height.percentile.toFixed(1)}° centile)`,
      });
    } else if (z <= -2 || z >= 2) {
      alerts.push({
        id: 'height',
        severity: 'warning',
        title: z <= -2 ? 'Statura sotto i limiti di normalità' : 'Statura sopra i limiti di normalità',
        detail: `Statura ${latest.heightCm.toFixed(1)} cm · ${z >= 0 ? '+' : ''}${z.toFixed(2)} SD (${latest.height.percentile.toFixed(1)}° centile)`,
      });
    }
  }

  // Scarto dal Target Parentale
  if (deviation !== null && deviation <= -1.5) {
    alerts.push({
      id: 'target',
      severity: deviation <= -2 ? 'critical' : 'warning',
      title: 'Statura discordante dal Target Parentale',
      detail: `Il canale auxologico attuale è ${Math.abs(deviation).toFixed(2)} SD sotto il target genetico atteso`,
    });
  }

  // Velocità di crescita
  if (latest.growthVelocity) {
    const velocity = latest.growthVelocity;
    if (velocity.zScore <= -2) {
      alerts.push({
        id: 'velocity',
        severity: 'critical',
        title: 'Velocità di crescita gravemente ridotta',
        detail: `${velocity.velocityCmPerYear.toFixed(1)} cm/anno contro ${velocity.expectedCmPerYear.toFixed(1)} cm/anno attesi · ${velocity.zScore.toFixed(2)} SD (${velocity.percentile.toFixed(1)}° centile)`,
      });
    } else if (velocity.zScore <= -1) {
      alerts.push({
        id: 'velocity',
        severity: 'warning',
        title: 'Velocità di crescita ridotta',
        detail: `${velocity.velocityCmPerYear.toFixed(1)} cm/anno contro ${velocity.expectedCmPerYear.toFixed(1)} cm/anno attesi · ${velocity.zScore.toFixed(2)} SD (${velocity.percentile.toFixed(1)}° centile)`,
      });
    }
    if (!velocity.reliable) {
      alerts.push({
        id: 'velocity-interval',
        severity: 'info',
        title: 'Intervallo di misura ravvicinato',
        detail: `La velocità di crescita è stimata su ${(velocity.intervalYears * 12).toFixed(0)} mesi: sotto i 6 mesi l'errore di misura staturale è amplificato`,
      });
    }
  }

  // Letture fuori dal dominio dello standard
  const outOfRange = [
    latest.height?.outOfRange && 'statura',
    latest.weight?.outOfRange && 'peso',
    latest.bmiAssessment?.outOfRange && 'BMI',
    latest.headCircumference?.outOfRange && 'circonferenza cranica',
    latest.waistCircumference?.outOfRange && 'circonferenza vita',
  ].filter((v): v is string => Boolean(v));

  if (outOfRange.length > 0) {
    alerts.push({
      id: 'out-of-range',
      severity: 'info',
      title: 'Età fuori dal dominio dello standard',
      detail: `Lo standard ${standard.shortLabel} non copre l'età del paziente per: ${outOfRange.join(', ')}. I valori sono letti al limite del dominio, senza estrapolazione.`,
    });
  }

  return (
    <section className="panel">
      <header className="panel-header justify-between">
        <span>Valutazione clinica</span>
        <span className="text-[11px] font-medium normal-case tracking-normal text-slate-400">
          {new Date(latest.visitDate).toLocaleDateString('it-IT')} · {latest.evaluationAge.toFixed(2)} anni
        </span>
      </header>

      <div className="space-y-2 p-3">
        {alerts.map((alert) => {
          const Icon = SEVERITY_ICON[alert.severity];
          return (
            <div
              key={alert.id}
              className={`flex gap-2.5 rounded-md border px-3 py-2 ${SEVERITY_STYLES[alert.severity]}`}
            >
              <span className="mt-0.5 shrink-0">
                <Icon size={15} />
              </span>
              <div className="min-w-0">
                <p className="text-xs font-semibold">{alert.title}</p>
                <p className="mt-0.5 text-[11px] leading-snug opacity-90">{alert.detail}</p>
              </div>
            </div>
          );
        })}

        {/* Previsione della statura adulta */}
        {(prediction.khamisRoche || prediction.bayleyPinneau) && (
          <div className="rounded-md border border-slate-200 bg-white px-3 py-2.5">
            <div className="mb-1.5 flex items-center gap-1.5 stat-label">
              <TrendingDown size={12} aria-hidden />
              Previsione statura adulta
            </div>
            <div className="grid grid-cols-2 gap-3">
              {prediction.khamisRoche && (
                <div>
                  <div className="text-[10px] text-slate-500">Khamis-Roche</div>
                  <div className="stat-value">
                    {prediction.khamisRoche.predictedHeightCm.toFixed(1)} cm
                    <span className="ml-1 text-[10px] font-normal text-slate-400">
                      ±{prediction.khamisRoche.marginOfErrorCm.toFixed(1)}
                    </span>
                  </div>
                </div>
              )}
              {prediction.bayleyPinneau && (
                <div>
                  <div className="text-[10px] text-slate-500">
                    Bayley-Pinneau · EO {prediction.bayleyPinneau.maturation.toLowerCase()}
                  </div>
                  <div className="stat-value">
                    {prediction.bayleyPinneau.predictedHeightCm.toFixed(1)} cm
                    <span className="ml-1 text-[10px] font-normal text-slate-400">
                      {prediction.bayleyPinneau.percentOfMatureHeight.toFixed(1)}%
                    </span>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </section>
  );
};

export default ClinicalAlerts;
