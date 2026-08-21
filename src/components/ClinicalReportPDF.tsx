/**
 * Generatore del referto clinico auxologico in formato A4.
 *
 * Il documento riproduce la struttura della scheda cartacea: intestazione
 * formale, anagrafica, Target Parentale con intervallo ±2 SD, griglia dello
 * storico antropometrico con Z-Score, previsione della statura adulta, esito
 * dei criteri della Nota 39 AIFA e nota metodologica sulle fonti dei dati.
 */
import React from 'react';
import { Document, Page, Text, View, StyleSheet } from '@react-pdf/renderer';
import type { PatientProfile, VisitRecord, AdultHeightPrediction } from '../store/useAuxologyStore';
import type { AifaIndicationResult } from '../utils/clinicalCriteria';
import type { StandardDefinition } from '../data/types';

const styles = StyleSheet.create({
  page: { padding: 30, fontSize: 10, fontFamily: 'Helvetica', color: '#111827' },

  header: {
    marginBottom: 14,
    borderBottomWidth: 1.5,
    borderBottomColor: '#1e3a8a',
    paddingBottom: 6,
  },
  title: { fontSize: 15, color: '#1e3a8a', fontFamily: 'Helvetica-Bold' },
  subtitle: { fontSize: 8.5, color: '#4b5563', marginTop: 2 },
  headerMeta: { fontSize: 8, color: '#6b7280', marginTop: 4 },

  section: { marginBottom: 12 },
  sectionTitle: {
    fontSize: 10.5,
    color: '#1e3a8a',
    fontFamily: 'Helvetica-Bold',
    marginBottom: 5,
    borderBottomWidth: 0.5,
    borderBottomColor: '#d1d5db',
    paddingBottom: 2,
  },

  row: { flexDirection: 'row', marginBottom: 4 },
  col: { flex: 1, paddingRight: 8 },
  label: { color: '#6b7280', fontSize: 7.5, textTransform: 'uppercase' },
  value: { fontSize: 9.5, fontFamily: 'Helvetica-Bold', marginTop: 1 },

  callout: {
    marginTop: 4,
    padding: 7,
    backgroundColor: '#eff6ff',
    borderLeftWidth: 2.5,
    borderLeftColor: '#1e3a8a',
  },
  calloutText: { fontSize: 9, color: '#1e3a8a' },

  table: { width: '100%', marginTop: 6 },
  tableHeader: {
    flexDirection: 'row',
    backgroundColor: '#f3f4f6',
    borderBottomWidth: 1,
    borderBottomColor: '#9ca3af',
    paddingVertical: 4,
    paddingHorizontal: 2,
  },
  tableRow: {
    flexDirection: 'row',
    borderBottomWidth: 0.5,
    borderBottomColor: '#e5e7eb',
    paddingVertical: 3.5,
    paddingHorizontal: 2,
  },
  cell: { flex: 1, textAlign: 'center', fontSize: 7.5 },
  cellWide: { flex: 1.35, textAlign: 'center', fontSize: 7.5 },
  cellHeader: { fontFamily: 'Helvetica-Bold', color: '#374151' },

  criterion: { flexDirection: 'row', marginBottom: 2.5, alignItems: 'flex-start' },
  criterionMark: { width: 14, fontSize: 8.5, fontFamily: 'Helvetica-Bold' },
  criterionBody: { flex: 1 },
  criterionLabel: { fontSize: 8.5 },
  criterionDetail: { fontSize: 7.5, color: '#6b7280', marginTop: 0.5 },

  indicationHeader: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 6, marginBottom: 3 },
  indicationName: { fontSize: 9, fontFamily: 'Helvetica-Bold' },
  indicationVerdict: { fontSize: 8.5, fontFamily: 'Helvetica-Bold' },

  disclaimer: {
    marginTop: 10,
    padding: 7,
    backgroundColor: '#fffbeb',
    borderWidth: 0.5,
    borderColor: '#fcd34d',
  },
  disclaimerText: { fontSize: 7.5, color: '#92400e', lineHeight: 1.4 },

  signatureRow: { flexDirection: 'row', marginTop: 22 },
  signatureBox: { flex: 1, paddingRight: 18 },
  signatureLine: { borderTopWidth: 0.5, borderTopColor: '#9ca3af', marginTop: 26, paddingTop: 3 },
  signatureLabel: { fontSize: 7.5, color: '#6b7280' },

  footer: {
    position: 'absolute',
    bottom: 18,
    left: 30,
    right: 30,
    flexDirection: 'row',
    justifyContent: 'space-between',
    borderTopWidth: 0.5,
    borderTopColor: '#d1d5db',
    paddingTop: 5,
  },
  footerText: { fontSize: 7, color: '#9ca3af' },
});

export interface ClinicalReportPDFProps {
  patient: PatientProfile;
  visits: VisitRecord[];
  targetParental: { targetCm: number; rangeMinCm: number; rangeMaxCm: number };
  standard: StandardDefinition;
  prediction?: AdultHeightPrediction;
  aifaResults?: AifaIndicationResult[];
  /** Data di emissione del referto; iniettata dal chiamante per determinismo. */
  issuedAt?: Date;
}

function fmtDate(value: string | undefined): string {
  if (!value) return '—';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? '—' : date.toLocaleDateString('it-IT');
}

function fmtNumber(value: number | undefined | null, digits: number, suffix = ''): string {
  if (value === undefined || value === null || !Number.isFinite(value)) return '—';
  return `${value.toFixed(digits)}${suffix}`;
}

function fmtSigned(value: number | undefined | null, digits: number): string {
  if (value === undefined || value === null || !Number.isFinite(value)) return '—';
  return `${value >= 0 ? '+' : ''}${value.toFixed(digits)}`;
}

const MARK = { met: '[x]', unmet: '[ ]', unknown: '[?]' };

/**
 * I font standard PDF (Helvetica e famiglia) usano la codifica WinAnsi, che non
 * comprende i simboli di disuguaglianza debole: senza sostituzione '≤' verrebbe
 * reso come 'd' e '≥' come 'e'. La conversione è applicata a tutto il testo
 * dinamico del referto — le etichette dei criteri normativi ne fanno largo uso.
 */
const PDF_GLYPH_FALLBACKS: Array<[RegExp, string]> = [
  [/≤/g, '<='],
  [/≥/g, '>='],
  [/≠/g, '!='],
  [/×/g, 'x'],
  [/→/g, '->'],
  [/…/g, '...'],
];

export function toPdfSafeText(text: string): string {
  return PDF_GLYPH_FALLBACKS.reduce((acc, [pattern, replacement]) =>
    acc.replace(pattern, replacement), text);
}

export const ClinicalReportPDF: React.FC<ClinicalReportPDFProps> = ({
  patient,
  visits,
  targetParental,
  standard,
  prediction,
  aifaResults,
  issuedAt,
}) => {
  const latest = visits.length > 0 ? visits[visits.length - 1] : null;
  const issueDate = issuedAt ? issuedAt.toLocaleDateString('it-IT') : '—';
  const patientName =
    `${patient.lastName} ${patient.firstName}`.trim() || 'Paziente non identificato';
  const eligible = (aifaResults ?? []).filter((r) => r.eligible);

  return (
    <Document
      title={`Scheda auxologica — ${patientName}`}
      author="Growth 4 SIEDP"
      subject="Valutazione auxologica pediatrica"
    >
      <Page size="A4" style={styles.page}>
        {/* Intestazione clinica */}
        <View style={styles.header} fixed>
          <Text style={styles.title}>SCHEDA AUXOLOGICA E VALUTAZIONE CLINICA</Text>
          <Text style={styles.subtitle}>
            Growth 4 SIEDP — Società Italiana di Endocrinologia e Diabetologia Pediatrica
          </Text>
          <Text style={styles.headerMeta}>
            Standard di riferimento: {toPdfSafeText(standard.label)} · Emissione: {issueDate}
          </Text>
        </View>

        {/* Anagrafica e target genetico */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Anagrafica paziente e target genetico</Text>

          <View style={styles.row}>
            <View style={styles.col}>
              <Text style={styles.label}>Paziente</Text>
              <Text style={styles.value}>{patientName}</Text>
            </View>
            <View style={styles.col}>
              <Text style={styles.label}>Data di nascita</Text>
              <Text style={styles.value}>{fmtDate(patient.birthDate)}</Text>
            </View>
            <View style={styles.col}>
              <Text style={styles.label}>Sesso / Età gestazionale</Text>
              <Text style={styles.value}>
                {patient.sex === 'M' ? 'Maschile' : 'Femminile'} · {patient.gestationalWeeks} sett.
              </Text>
            </View>
            <View style={styles.col}>
              <Text style={styles.label}>Identificativo</Text>
              <Text style={styles.value}>{patient.recordId || '—'}</Text>
            </View>
          </View>

          <View style={styles.row}>
            <View style={styles.col}>
              <Text style={styles.label}>Statura materna</Text>
              <Text style={styles.value}>{fmtNumber(patient.motherHeightCm, 1, ' cm')}</Text>
            </View>
            <View style={styles.col}>
              <Text style={styles.label}>Statura paterna</Text>
              <Text style={styles.value}>{fmtNumber(patient.fatherHeightCm, 1, ' cm')}</Text>
            </View>
            <View style={styles.col}>
              <Text style={styles.label}>Età alla visita più recente</Text>
              <Text style={styles.value}>
                {latest ? `${latest.decimalAge.toFixed(2)} anni` : '—'}
              </Text>
            </View>
            <View style={styles.col}>
              <Text style={styles.label}>Rilevazioni in archivio</Text>
              <Text style={styles.value}>{visits.length}</Text>
            </View>
          </View>

          <View style={styles.callout}>
            <Text style={styles.calloutText}>
              Target Parentale (Tanner):{' '}
              <Text style={{ fontFamily: 'Helvetica-Bold' }}>
                {targetParental.targetCm.toFixed(1)} cm
              </Text>
              {'  —  '}
              Intervallo di confidenza ±2 SD (±8.5 cm):{' '}
              {targetParental.rangeMinCm.toFixed(1)} – {targetParental.rangeMaxCm.toFixed(1)} cm
            </Text>
          </View>
        </View>

        {/* Storico antropometrico */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Storico delle misurazioni antropometriche</Text>

          <View style={styles.table}>
            <View style={styles.tableHeader}>
              <Text style={[styles.cellWide, styles.cellHeader]}>Data</Text>
              <Text style={[styles.cell, styles.cellHeader]}>Età dec.</Text>
              <Text style={[styles.cell, styles.cellHeader]}>Altezza</Text>
              <Text style={[styles.cell, styles.cellHeader]}>H SDS</Text>
              <Text style={[styles.cell, styles.cellHeader]}>H cent.</Text>
              <Text style={[styles.cell, styles.cellHeader]}>Peso</Text>
              <Text style={[styles.cell, styles.cellHeader]}>P SDS</Text>
              <Text style={[styles.cell, styles.cellHeader]}>BMI</Text>
              <Text style={[styles.cell, styles.cellHeader]}>BMI SDS</Text>
              <Text style={[styles.cell, styles.cellHeader]}>VC cm/a</Text>
            </View>

            {visits.length === 0 ? (
              <View style={styles.tableRow}>
                <Text style={[styles.cell, { flex: 10, color: '#9ca3af' }]}>
                  Nessuna misurazione registrata
                </Text>
              </View>
            ) : (
              visits.map((visit) => (
                <View key={visit.id} style={styles.tableRow} wrap={false}>
                  <Text style={styles.cellWide}>{fmtDate(visit.visitDate)}</Text>
                  <Text style={styles.cell}>
                    {visit.evaluationAge.toFixed(2)}
                    {visit.correctionApplied ? '*' : ''}
                  </Text>
                  <Text style={styles.cell}>{fmtNumber(visit.heightCm, 1)}</Text>
                  <Text style={styles.cell}>{fmtSigned(visit.height?.zScore, 2)}</Text>
                  <Text style={styles.cell}>{fmtNumber(visit.height?.percentile, 1)}</Text>
                  <Text style={styles.cell}>{fmtNumber(visit.weightKg, 1)}</Text>
                  <Text style={styles.cell}>{fmtSigned(visit.weight?.zScore, 2)}</Text>
                  <Text style={styles.cell}>{fmtNumber(visit.bmi, 1)}</Text>
                  <Text style={styles.cell}>{fmtSigned(visit.bmiAssessment?.zScore, 2)}</Text>
                  <Text style={styles.cell}>
                    {fmtNumber(visit.growthVelocity?.velocityCmPerYear, 1)}
                  </Text>
                </View>
              ))
            )}
          </View>

          {visits.some((v) => v.correctionApplied) && (
            <Text style={{ fontSize: 7, color: '#6b7280', marginTop: 4 }}>
              * Età corretta per prematurità (nato a {patient.gestationalWeeks} settimane di
              gestazione); la correzione si applica fino ai 2 anni di età.
            </Text>
          )}
        </View>

        {/* Valutazione corrente */}
        {latest && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Valutazione alla rilevazione più recente</Text>
            <View style={styles.row}>
              <View style={styles.col}>
                <Text style={styles.label}>Statura</Text>
                <Text style={styles.value}>
                  {fmtNumber(latest.heightCm, 1, ' cm')} ({fmtSigned(latest.height?.zScore, 2)} SD)
                </Text>
              </View>
              <View style={styles.col}>
                <Text style={styles.label}>BMI</Text>
                <Text style={styles.value}>
                  {fmtNumber(latest.bmi, 1)} kg/m² ({fmtSigned(latest.bmiAssessment?.zScore, 2)} SD)
                </Text>
              </View>
              <View style={styles.col}>
                <Text style={styles.label}>Classificazione WHO</Text>
                <Text style={styles.value}>{toPdfSafeText(latest.adiposity?.label ?? '—')}</Text>
              </View>
              <View style={styles.col}>
                <Text style={styles.label}>Velocità di crescita</Text>
                <Text style={styles.value}>
                  {fmtNumber(latest.growthVelocity?.velocityCmPerYear, 1, ' cm/anno')}
                  {latest.growthVelocity
                    ? ` (${fmtSigned(latest.growthVelocity.zScore, 2)} SD)`
                    : ''}
                </Text>
              </View>
            </View>

            {prediction && (prediction.khamisRoche || prediction.bayleyPinneau) && (
              <View style={styles.row}>
                {prediction.khamisRoche && (
                  <View style={styles.col}>
                    <Text style={styles.label}>Statura adulta — Khamis-Roche</Text>
                    <Text style={styles.value}>
                      {prediction.khamisRoche.predictedHeightCm.toFixed(1)} cm (±
                      {prediction.khamisRoche.marginOfErrorCm.toFixed(1)} cm)
                    </Text>
                  </View>
                )}
                {prediction.bayleyPinneau && (
                  <View style={styles.col}>
                    <Text style={styles.label}>Statura adulta — Bayley-Pinneau</Text>
                    <Text style={styles.value}>
                      {prediction.bayleyPinneau.predictedHeightCm.toFixed(1)} cm (
                      {prediction.bayleyPinneau.percentOfMatureHeight.toFixed(1)}% ·{' '}
                      {prediction.bayleyPinneau.maturation.toLowerCase()})
                    </Text>
                  </View>
                )}
                <View style={styles.col} />
              </View>
            )}
          </View>
        )}

        {/* Nota 39 AIFA */}
        {aifaResults && aifaResults.length > 0 && (
          <View style={styles.section} break={visits.length > 12}>
            <Text style={styles.sectionTitle}>
              Nota 39 AIFA — verifica dei criteri di rimborsabilità dell&apos;ormone della crescita
            </Text>

            <Text style={{ fontSize: 8.5, marginBottom: 4 }}>
              Esito complessivo:{' '}
              <Text style={{ fontFamily: 'Helvetica-Bold' }}>
                {eligible.length > 0
                  ? toPdfSafeText(`criteri compatibili per ${eligible.map((r) => r.label).join(', ')}`)
                  : 'nessuna indicazione risulta al momento compatibile'}
              </Text>
            </Text>

            {aifaResults.map((result) => (
              <View key={result.indication} wrap={false}>
                <View style={styles.indicationHeader}>
                  <Text style={styles.indicationName}>{toPdfSafeText(result.label)}</Text>
                  <Text
                    style={[
                      styles.indicationVerdict,
                      { color: result.eligible ? '#047857' : result.incomplete ? '#b45309' : '#b91c1c' },
                    ]}
                  >
                    {result.eligible
                      ? 'COMPATIBILE'
                      : result.incomplete
                        ? 'DATI INCOMPLETI'
                        : 'NON COMPATIBILE'}
                  </Text>
                </View>

                {[...result.auxological, ...result.diagnostic].map((criterion) => (
                  <View key={criterion.id} style={styles.criterion}>
                    <Text
                      style={[
                        styles.criterionMark,
                        {
                          color:
                            criterion.met === true
                              ? '#047857'
                              : criterion.met === false
                                ? '#b91c1c'
                                : '#b45309',
                        },
                      ]}
                    >
                      {criterion.met === true
                        ? MARK.met
                        : criterion.met === false
                          ? MARK.unmet
                          : MARK.unknown}
                    </Text>
                    <View style={styles.criterionBody}>
                      <Text style={styles.criterionLabel}>{toPdfSafeText(criterion.label)}</Text>
                      <Text style={styles.criterionDetail}>{toPdfSafeText(criterion.detail)}</Text>
                    </View>
                  </View>
                ))}
              </View>
            ))}
          </View>
        )}

        {/* Nota metodologica */}
        <View style={styles.disclaimer} wrap={false}>
          <Text style={styles.disclaimerText}>
            NOTA METODOLOGICA — Z-Score e centili sono calcolati con il metodo LMS di Cole &amp;
            Green sui parametri dello standard {standard.shortLabel}. L&apos;età decimale adotta
            l&apos;anno gregoriano medio (365.2425 giorni); per i nati prima della 37ª settimana
            l&apos;età è corretta fino ai 2 anni.
            {standard.provenance === 'MODELLED'
              ? ` I parametri LMS dello standard ${standard.shortLabel} presenti in questa installazione sono RICOSTRUITI per interpolazione e NON sono la tabella ufficiale validata: il documento ha valore dimostrativo e non è utilizzabile per decisioni cliniche.`
              : ''}{' '}
            Gli esiti dei criteri della Nota 39 AIFA sono uno strumento di supporto e non
            sostituiscono la valutazione dello specialista prescrittore.
          </Text>
        </View>

        {/* Firma */}
        <View style={styles.signatureRow} wrap={false}>
          <View style={styles.signatureBox}>
            <View style={styles.signatureLine}>
              <Text style={styles.signatureLabel}>Medico refertante (timbro e firma)</Text>
            </View>
          </View>
          <View style={styles.signatureBox}>
            <View style={styles.signatureLine}>
              <Text style={styles.signatureLabel}>Struttura / Centro prescrittore</Text>
            </View>
          </View>
        </View>

        <View style={styles.footer} fixed>
          <Text style={styles.footerText}>
            Growth 4 SIEDP · {patientName} · {fmtDate(patient.birthDate)}
          </Text>
          <Text
            style={styles.footerText}
            render={({ pageNumber, totalPages }) => `Pagina ${pageNumber} di ${totalPages}`}
          />
        </View>
      </Page>
    </Document>
  );
};

export default ClinicalReportPDF;
