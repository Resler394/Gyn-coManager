import React, { useMemo, useState } from 'react';
import { AlertTriangle, Baby, Calculator, Eye, Plus, X } from 'lucide-react';
import type {
  MilestoneStatus,
  Patient,
  Pregnancy,
  UltrasoundExam,
} from '../types/clinic';
import {
  calculateAge,
  calculatePregnancyDates,
  computePregnancyAlerts,
  formatDateFR,
  formatDateISO,
} from '../utils/obstetrics';

interface PregnanciesViewProps {
  pregnancies: Pregnancy[];
  patients: Patient[];
  ultrasounds: UltrasoundExam[];
  selectedPregnancyId: string | null;
  onSelectPregnancy: (id: string | null) => void;
  onCreatePregnancy: (payload: Record<string, unknown>) => Promise<void>;
  onUpdateMilestone: (
    pregnancyId: string,
    milestoneId: string,
    status: MilestoneStatus
  ) => Promise<void>;
  onUpdatePregnancy: (id: string, payload: Record<string, unknown>) => Promise<void>;
  onOpenUltrasoundForm: (pregnancyId: string) => void;
}

const MILESTONE_STATUS_STYLES: Record<MilestoneStatus, { label: string; className: string }> = {
  realise: { label: 'Réalisé', className: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
  prescrit: { label: 'Prescrit', className: 'bg-blue-50 text-blue-700 border-blue-200' },
  non_enregistre: {
    label: 'Non enregistré',
    className: 'bg-amber-50 text-amber-800 border-amber-200',
  },
  a_faire: { label: 'À faire', className: 'bg-slate-100 text-slate-600 border-slate-200' },
};

export function PregnanciesView({
  pregnancies,
  patients,
  ultrasounds,
  selectedPregnancyId,
  onSelectPregnancy,
  onCreatePregnancy,
  onUpdateMilestone,
  onOpenUltrasoundForm,
}: PregnanciesViewProps) {
  const todayIso = formatDateISO(new Date());
  const patientMap = new Map(patients.map((p) => [p.id, p]));

  // Live Gestational Calculator (matches 00:28-00:30)
  const [calcDdr, setCalcDdr] = useState('2026-02-22');
  const [calcRefDate, setCalcRefDate] = useState('2026-11-17');

  const calcResult = useMemo(() => {
    try {
      return calculatePregnancyDates(calcDdr, calcRefDate);
    } catch {
      return null;
    }
  }, [calcDdr, calcRefDate]);

  const [newModalOpen, setNewModalOpen] = useState(false);
  const [newForm, setNewForm] = useState({
    patientId: patients[0]?.id || '',
    ddrDeclared: todayIso,
    pregnancyType: 'Unique',
    riskFactorsText: '',
    obstetricNotes: '',
  });

  const activePreg =
    pregnancies.find((p) => p.id === selectedPregnancyId) || pregnancies[0] || null;
  const activePatient = activePreg ? patientMap.get(activePreg.patientId) : undefined;
  const activeCalc = activePreg
    ? calculatePregnancyDates(activePreg.ddrCorrected || activePreg.ddrDeclared, todayIso)
    : null;
  const activeAlerts =
    activePreg && activePatient ? computePregnancyAlerts(activePreg, activePatient, todayIso) : [];
  const activeUltrasounds = activePreg
    ? ultrasounds
        .filter((u) => u.pregnancyId === activePreg.id)
        .sort((a, b) => a.date.localeCompare(b.date))
    : [];

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newForm.patientId || !newForm.ddrDeclared) return;
    await onCreatePregnancy({
      patientId: newForm.patientId,
      ddrDeclared: newForm.ddrDeclared,
      pregnancyType: newForm.pregnancyType,
      riskFactors: newForm.riskFactorsText
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean),
      obstetricNotes: newForm.obstetricNotes,
    });
    setNewModalOpen(false);
  };

  return (
    <div className="mx-auto max-w-[1180px] space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl font-bold text-slate-900">Suivi des grossesses</h1>
          <p className="text-xs text-slate-500">
            Calcul automatique du terme, DPA, calendrier prénatal et courbe échographique
          </p>
        </div>
        <button
          type="button"
          onClick={() => setNewModalOpen(true)}
          className="inline-flex items-center justify-center gap-2 rounded-lg bg-[#1D6FD8] px-4 py-2 text-xs font-semibold text-white hover:bg-[#175BB3] whitespace-nowrap"
        >
          <Plus className="h-4 w-4" />
          Nouveau suivi de grossesse
        </button>
      </div>

      {/* Calculateur de grossesse (matches 00:29) */}
      <section className="rounded-xl border border-slate-200 bg-white p-5">
        <div className="mb-3 flex items-center gap-2">
          <Calculator className="h-4 w-4 text-[#B01C82]" />
          <h2 className="text-sm font-semibold text-slate-900">Calculateur de grossesse</h2>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5 items-end">
          <label className="block">
            <span className="text-xs font-medium text-slate-600">
              Date des dernières règles (DDR)
            </span>
            <input
              type="date"
              value={calcDdr}
              onChange={(e) => setCalcDdr(e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm tabular-nums focus:border-[#1D6FD8] focus:outline-none"
            />
          </label>
          <label className="block">
            <span className="text-xs font-medium text-slate-600">Âge gestationnel au</span>
            <input
              type="date"
              value={calcRefDate}
              onChange={(e) => setCalcRefDate(e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm tabular-nums focus:border-[#1D6FD8] focus:outline-none"
            />
          </label>
          <div className="rounded-lg bg-slate-50 px-3.5 py-2">
            <div className="text-[11px] text-slate-500">Âge gestationnel</div>
            <div className="text-base font-bold text-slate-900 tabular-nums">
              {calcResult ? calcResult.formattedTerm : '—'}
            </div>
          </div>
          <div className="rounded-lg bg-slate-50 px-3.5 py-2">
            <div className="text-[11px] text-slate-500">Début de grossesse</div>
            <div className="text-base font-bold text-slate-900 tabular-nums">
              {calcResult ? formatDateFR(calcResult.conceptionDateIso) : '—'}
            </div>
          </div>
          <div className="rounded-lg bg-[#FDF2F8] px-3.5 py-2">
            <div className="text-[11px] text-[#8E1569]">DPA théorique</div>
            <div className="text-base font-bold text-[#8E1569] tabular-nums">
              {calcResult ? formatDateFR(calcResult.dpaIso) : '—'}
            </div>
          </div>
        </div>
        <p className="mt-3 text-[11px] text-slate-500">
          Calcul sur 280 jours après la DDR. Une datation échographique validée par le médecin peut
          modifier la DPA.
        </p>
      </section>

      {/* Pregnancy Selector Pills */}
      <div className="flex flex-wrap gap-2">
        {pregnancies.map((preg) => {
          const pat = patientMap.get(preg.patientId);
          const calc = calculatePregnancyDates(preg.ddrCorrected || preg.ddrDeclared, todayIso);
          const isSelected = activePreg?.id === preg.id;
          return (
            <button
              key={preg.id}
              type="button"
              onClick={() => onSelectPregnancy(preg.id)}
              className={`flex items-center gap-2.5 rounded-lg border px-3.5 py-2 text-left text-xs transition-colors ${
                isSelected
                  ? 'border-[#B01C82] bg-[#FDF2F8] text-slate-900 font-semibold'
                  : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
              }`}
            >
              <Baby className={`h-4 w-4 ${isSelected ? 'text-[#B01C82]' : 'text-slate-400'}`} />
              <span>
                {pat ? `${pat.lastName} ${pat.firstName}` : preg.code} ·{' '}
                <span className="tabular-nums text-slate-500">{calc.formattedTerm}</span>
              </span>
            </button>
          );
        })}
      </div>

      {/* Selected Pregnancy Dossier (matches 00:31-00:44) */}
      {activePreg && activePatient && activeCalc && (
        <div className="space-y-5">
          {/* Header Banner + Progress Bar */}
          <section className="rounded-xl border border-slate-200 bg-white p-5 space-y-4">
            <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
              <div>
                <div className="text-xs font-medium text-slate-500">
                  Grossesse {activePreg.code}
                </div>
                <h2 className="text-2xl font-bold text-slate-900">
                  {activePatient.lastName} {activePatient.firstName}
                </h2>
                <div className="mt-1.5 flex flex-wrap items-center gap-2 text-xs">
                  <span className="rounded-md bg-[#1D6FD8] px-2 py-0.5 font-medium text-white">
                    {activePreg.status} — {activeCalc.trimesterLabel}
                  </span>
                  <span className="rounded-md bg-slate-100 px-2 py-0.5 font-medium text-slate-700 tabular-nums">
                    G{activePatient.gravidity} P{activePatient.parity}
                  </span>
                  <span className="rounded-md bg-slate-100 px-2 py-0.5 font-medium text-slate-700 tabular-nums">
                    {calculateAge(activePatient.dateOfBirth, todayIso)} ans
                  </span>
                  <span className="rounded-md bg-slate-100 px-2 py-0.5 font-medium text-slate-700">
                    {activePatient.bloodGroup}
                  </span>
                </div>
              </div>

              <div className="flex flex-wrap gap-8">
                <div>
                  <div className="text-xs text-slate-500">Âge gestationnel</div>
                  <div className="text-2xl font-bold text-slate-900 tabular-nums">
                    {activeCalc.formattedTerm}
                  </div>
                </div>
                <div>
                  <div className="text-xs text-slate-500">Date prévue d'accouchement</div>
                  <div className="text-2xl font-bold text-slate-900 tabular-nums">
                    {formatDateFR(activeCalc.dpaIso)}
                  </div>
                </div>
              </div>
            </div>

            {/* Smooth Gestational Progress Bar */}
            <div>
              <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-[#C02696] via-[#8B5CF6] to-[#1D6FD8] transition-all"
                  style={{ width: `${activeCalc.progressPercent}%` }}
                />
              </div>
            </div>

            {/* Clinical Follow-up Alerts */}
            {activeAlerts.length > 0 && (
              <div className="space-y-2 pt-1">
                {activeAlerts.map((al) => (
                  <div
                    key={al.id}
                    className={`flex items-start gap-2.5 rounded-lg border px-3.5 py-2.5 text-xs ${
                      al.category === 'risque'
                        ? 'border-slate-200 bg-slate-50 text-slate-700'
                        : 'border-amber-200 bg-amber-50/70 text-amber-900'
                    }`}
                  >
                    <AlertTriangle
                      className={`mt-0.5 h-4 w-4 shrink-0 ${
                        al.category === 'risque' ? 'text-slate-500' : 'text-amber-600'
                      }`}
                    />
                    <span>{al.message}</span>
                  </div>
                ))}
                <p className="text-[11px] text-slate-400">
                  Alertes d'aide au suivi, établies selon le protocole configuré ; elles ne
                  constituent pas un diagnostic.
                </p>
              </div>
            )}
          </section>

          {/* Terme et datation + Facteurs de risque */}
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
            <section className="rounded-xl border border-slate-200 bg-white p-5">
              <h3 className="mb-3 text-[15px] font-semibold text-slate-900">Terme et datation</h3>
              <dl className="space-y-2.5 text-[13px]">
                <div className="flex justify-between gap-4 border-b border-slate-100 pb-2">
                  <dt className="text-slate-500">DDR déclarée</dt>
                  <dd className="font-medium text-slate-900 tabular-nums">
                    {formatDateFR(activePreg.ddrDeclared)}
                  </dd>
                </div>
                <div className="flex justify-between gap-4 border-b border-slate-100 pb-2">
                  <dt className="text-slate-500">Datation échographique</dt>
                  <dd className="text-right font-medium text-slate-900">
                    {activePreg.ultrasoundDatingNote || 'Selon DDR'}
                  </dd>
                </div>
                <div className="flex justify-between gap-4 border-b border-slate-100 pb-2">
                  <dt className="text-slate-500">Début de grossesse estimé</dt>
                  <dd className="font-medium text-slate-900 tabular-nums">
                    {formatDateFR(activeCalc.conceptionDateIso)}
                  </dd>
                </div>
                <div className="flex justify-between gap-4 border-b border-slate-100 pb-2">
                  <dt className="text-slate-500">DPA (280 j)</dt>
                  <dd className="font-semibold text-slate-900 tabular-nums">
                    {formatDateFR(activeCalc.dpaIso)}
                  </dd>
                </div>
                <div className="flex justify-between gap-4">
                  <dt className="text-slate-500">Grossesse</dt>
                  <dd className="font-medium text-slate-900">{activePreg.pregnancyType}</dd>
                </div>
              </dl>
            </section>

            <section className="rounded-xl border border-slate-200 bg-white p-5">
              <h3 className="mb-3 text-[15px] font-semibold text-slate-900">
                Facteurs de risque et antécédents
              </h3>
              {activePreg.riskFactors.length > 0 ? (
                <ul className="mb-3 space-y-1.5 text-[13px] font-medium text-slate-800">
                  {activePreg.riskFactors.map((rf, idx) => (
                    <li key={idx}>• {rf}</li>
                  ))}
                </ul>
              ) : (
                <p className="mb-3 text-xs text-slate-500">Aucun facteur de risque majeur signalé.</p>
              )}
              <div className="rounded-lg bg-slate-50 p-3 text-xs leading-relaxed text-slate-700">
                {activePreg.obstetricNotes || activePatient.obstetricHistory || 'Aucune note.'}
              </div>
            </section>
          </div>

          {/* Calendrier de suivi (13 stages) */}
          <section className="rounded-xl border border-slate-200 bg-white">
            <div className="border-b border-slate-100 px-5 py-4">
              <h3 className="text-[15px] font-semibold text-slate-900">Calendrier de suivi</h3>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-[13px]">
                <thead>
                  <tr className="border-b border-slate-100 bg-slate-50/60 text-xs font-medium text-slate-500">
                    <th className="px-5 py-2.5">Étape</th>
                    <th className="px-4 py-2.5">Période</th>
                    <th className="px-4 py-2.5">Dates indicatives</th>
                    <th className="px-5 py-2.5 text-right">Statut</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {activePreg.milestones.map((ms) => {
                    const st = MILESTONE_STATUS_STYLES[ms.status];
                    return (
                      <tr key={ms.id} className="hover:bg-slate-50/70">
                        <td className="px-5 py-2.5 font-medium text-slate-900">{ms.title}</td>
                        <td className="px-4 py-2.5 text-slate-600 tabular-nums whitespace-nowrap">
                          {ms.periodLabel}
                        </td>
                        <td className="px-4 py-2.5 text-slate-600 tabular-nums whitespace-nowrap">
                          {formatDateFR(ms.startDate)} → {formatDateFR(ms.endDate)}
                        </td>
                        <td className="px-5 py-2.5 text-right whitespace-nowrap">
                          <select
                            aria-label={`Statut ${ms.title}`}
                            value={ms.status}
                            onChange={(e) =>
                              onUpdateMilestone(
                                activePreg.id,
                                ms.id,
                                e.target.value as MilestoneStatus
                              )
                            }
                            className={`rounded-md border px-2 py-1 text-xs font-medium focus:outline-none ${st.className}`}
                          >
                            <option value="realise">Réalisé</option>
                            <option value="prescrit">Prescrit</option>
                            <option value="a_faire">À faire</option>
                            <option value="non_enregistre">Non enregistré</option>
                          </select>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>

          {/* Échographies & Évolution des mesures (matches 00:43) */}
          <section className="rounded-xl border border-slate-200 bg-white p-5 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h3 className="text-[15px] font-semibold text-slate-900">
                Échographies ({activeUltrasounds.length})
              </h3>
              <button
                type="button"
                onClick={() => onOpenUltrasoundForm(activePreg.id)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
              >
                <Plus className="h-3.5 w-3.5" />
                Ajouter une échographie
              </button>
            </div>

            {activeUltrasounds.length === 0 ? (
              <div className="py-6 text-center text-xs text-slate-500">
                Aucune échographie rattachée à cette grossesse.
              </div>
            ) : (
              <>
                <div className="divide-y divide-slate-100 border-t border-b border-slate-100">
                  {activeUltrasounds.map((u) => (
                    <div
                      key={u.id}
                      className="flex flex-wrap items-center justify-between gap-3 py-2.5 text-[13px]"
                    >
                      <div className="flex flex-wrap items-center gap-4">
                        <span className="font-medium text-slate-700 tabular-nums">
                          {formatDateFR(u.date)}
                        </span>
                        <span className="text-slate-600 tabular-nums">
                          {u.gestationalTermAtExam || '—'}
                        </span>
                        <span className="font-semibold text-slate-900">{u.examType}</span>
                        <span className="text-slate-600">{u.conclusion}</span>
                      </div>
                      <Eye className="h-4 w-4 text-slate-400" />
                    </div>
                  ))}
                </div>

                <div>
                  <h4 className="mb-2.5 text-xs font-semibold text-slate-700">
                    Évolution des mesures
                  </h4>
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead>
                        <tr className="border-b border-slate-200 text-slate-500">
                          <th className="py-2 pr-3">Date</th>
                          <th className="py-2 px-3">Terme</th>
                          <th className="py-2 px-3">Examen</th>
                          <th className="py-2 px-2 text-right">LCC (mm)</th>
                          <th className="py-2 px-2 text-right">Clarté nucale (mm)</th>
                          <th className="py-2 px-2 text-right">BIP (mm)</th>
                          <th className="py-2 px-2 text-right">Périmètre crânien (mm)</th>
                          <th className="py-2 px-2 text-right">Périmètre abdominal (mm)</th>
                          <th className="py-2 px-2 text-right">Longueur fémorale (mm)</th>
                          <th className="py-2 pl-2 text-right">EPF (g)</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 tabular-nums">
                        {activeUltrasounds.map((u) => (
                          <tr key={u.id}>
                            <td className="py-2 pr-3 text-slate-700 whitespace-nowrap">
                              {formatDateFR(u.date)}
                            </td>
                            <td className="py-2 px-3 text-slate-600 whitespace-nowrap">
                              {u.gestationalTermAtExam || '—'}
                            </td>
                            <td className="py-2 px-3 font-medium text-slate-800">{u.examType}</td>
                            <td className="py-2 px-2 text-right text-slate-700">
                              {u.lcc ?? '—'}
                            </td>
                            <td className="py-2 px-2 text-right text-slate-700">
                              {u.clarteNucale !== undefined
                                ? String(u.clarteNucale).replace('.', ',')
                                : '—'}
                            </td>
                            <td className="py-2 px-2 text-right font-semibold text-[#B01C82]">
                              {u.bip ?? '—'}
                            </td>
                            <td className="py-2 px-2 text-right text-slate-700">
                              {u.perimetreCranien ?? '—'}
                            </td>
                            <td className="py-2 px-2 text-right text-slate-700">
                              {u.perimetreAbdominal ?? '—'}
                            </td>
                            <td className="py-2 px-2 text-right text-slate-700">
                              {u.longueurFemorale ?? '—'}
                            </td>
                            <td className="py-2 pl-2 text-right font-semibold text-slate-900">
                              {u.estimationPoidsFoetal
                                ? new Intl.NumberFormat('fr-FR')
                                    .format(u.estimationPoidsFoetal)
                                    .replace(/\u202f|\u00a0/g, ' ')
                                : '—'}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              </>
            )}
          </section>
        </div>
      )}

      {/* New Pregnancy Modal */}
      {newModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4">
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="new-preg-title"
            className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-6 shadow-xl"
          >
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h2 id="new-preg-title" className="text-base font-bold text-slate-900">
                Ouvrir un suivi de grossesse
              </h2>
              <button
                type="button"
                onClick={() => setNewModalOpen(false)}
                aria-label="Fermer"
                className="rounded-md p-1 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleCreate} className="mt-4 space-y-3 text-sm">
              <label className="block">
                <span className="text-xs font-medium text-slate-700">Patiente *</span>
                <select
                  value={newForm.patientId}
                  onChange={(e) => setNewForm({ ...newForm, patientId: e.target.value })}
                  className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-[#1D6FD8] focus:outline-none"
                >
                  {patients.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.lastName} {p.firstName}
                    </option>
                  ))}
                </select>
              </label>

              <div className="grid grid-cols-2 gap-3">
                <label className="block">
                  <span className="text-xs font-medium text-slate-700">DDR déclarée *</span>
                  <input
                    type="date"
                    required
                    value={newForm.ddrDeclared}
                    onChange={(e) => setNewForm({ ...newForm, ddrDeclared: e.target.value })}
                    className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-[#1D6FD8] focus:outline-none"
                  />
                </label>
                <label className="block">
                  <span className="text-xs font-medium text-slate-700">Type</span>
                  <select
                    value={newForm.pregnancyType}
                    onChange={(e) => setNewForm({ ...newForm, pregnancyType: e.target.value })}
                    className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-[#1D6FD8] focus:outline-none"
                  >
                    <option value="Unique">Unique</option>
                    <option value="Gémellaire">Gémellaire</option>
                  </select>
                </label>
              </div>

              <label className="block">
                <span className="text-xs font-medium text-slate-700">
                  Facteurs de risque (séparés par des virgules)
                </span>
                <input
                  type="text"
                  value={newForm.riskFactorsText}
                  onChange={(e) => setNewForm({ ...newForm, riskFactorsText: e.target.value })}
                  placeholder="Ex : Utérus cicatriciel, HTA"
                  className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-[#1D6FD8] focus:outline-none"
                />
              </label>

              <label className="block">
                <span className="text-xs font-medium text-slate-700">Notes obstétricales</span>
                <textarea
                  rows={2}
                  value={newForm.obstetricNotes}
                  onChange={(e) => setNewForm({ ...newForm, obstetricNotes: e.target.value })}
                  className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-[#1D6FD8] focus:outline-none"
                />
              </label>

              <div className="flex justify-end gap-2 pt-3">
                <button
                  type="button"
                  onClick={() => setNewModalOpen(false)}
                  className="rounded-lg border border-slate-200 px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
                >
                  Annuler
                </button>
                <button
                  type="submit"
                  className="rounded-lg bg-[#1D6FD8] px-4 py-2 text-xs font-semibold text-white hover:bg-[#175BB3]"
                >
                  Créer le suivi
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
