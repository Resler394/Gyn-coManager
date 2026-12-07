import React, { useMemo, useState } from 'react';
import { Activity, Eye, Plus, Printer, X } from 'lucide-react';
import type { ClinicSettings, Patient, Pregnancy, UltrasoundExam } from '../types/clinic';
import { calculatePregnancyDates, formatDateFR, formatDateISO } from '../utils/obstetrics';

interface UltrasoundsViewProps {
  ultrasounds: UltrasoundExam[];
  patients: Patient[];
  pregnancies: Pregnancy[];
  settings: ClinicSettings;
  preselectedPregnancyId?: string | null;
  onCreateUltrasound: (payload: Record<string, unknown>) => Promise<void>;
}

export function UltrasoundsView({
  ultrasounds,
  patients,
  pregnancies,
  settings,
  preselectedPregnancyId,
  onCreateUltrasound,
}: UltrasoundsViewProps) {
  const todayIso = formatDateISO(new Date());
  const patientMap = new Map(patients.map((p) => [p.id, p]));
  const prePreg = preselectedPregnancyId
    ? pregnancies.find((p) => p.id === preselectedPregnancyId)
    : undefined;

  const [formOpen, setFormOpen] = useState(Boolean(preselectedPregnancyId));
  const [previewExam, setPreviewExam] = useState<UltrasoundExam | null>(null);
  const [saving, setSaving] = useState(false);

  const [form, setForm] = useState({
    patientId: prePreg?.patientId || patients[0]?.id || '',
    attachPregnancy: true as boolean,
    date: todayIso,
    examType: 'Échographie du 3e trimestre',
    lcc: '',
    clarteNucale: '',
    bip: '',
    perimetreCranien: '',
    perimetreAbdominal: '',
    longueurFemorale: '',
    estimationPoidsFoetal: '',
    activiteCardiaque: '',
    presentation: 'Céphalique',
    placenta: 'Postérieur, non prævia',
    liquideAmniotique: 'Normal',
    conclusion: '',
  });

  const activePregnancyForPatient = useMemo(
    () => pregnancies.find((g) => g.patientId === form.patientId && g.status === 'En cours'),
    [pregnancies, form.patientId]
  );

  const termAtExam = useMemo(() => {
    if (!activePregnancyForPatient || !form.date) return null;
    try {
      return calculatePregnancyDates(
        activePregnancyForPatient.ddrCorrected || activePregnancyForPatient.ddrDeclared,
        form.date
      ).formattedTerm;
    } catch {
      return null;
    }
  }, [activePregnancyForPatient, form.date]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.patientId) return;
    setSaving(true);
    try {
      await onCreateUltrasound({
        patientId: form.patientId,
        pregnancyId:
          form.attachPregnancy && activePregnancyForPatient
            ? activePregnancyForPatient.id
            : undefined,
        date: form.date,
        examType: form.examType,
        gestationalTermAtExam:
          form.attachPregnancy && termAtExam ? termAtExam : undefined,
        lcc: form.lcc ? Number(form.lcc) : undefined,
        clarteNucale: form.clarteNucale ? Number(form.clarteNucale) : undefined,
        bip: form.bip ? Number(form.bip) : undefined,
        perimetreCranien: form.perimetreCranien ? Number(form.perimetreCranien) : undefined,
        perimetreAbdominal: form.perimetreAbdominal ? Number(form.perimetreAbdominal) : undefined,
        longueurFemorale: form.longueurFemorale ? Number(form.longueurFemorale) : undefined,
        estimationPoidsFoetal: form.estimationPoidsFoetal
          ? Number(form.estimationPoidsFoetal)
          : undefined,
        activiteCardiaque: form.activiteCardiaque ? Number(form.activiteCardiaque) : undefined,
        presentation: form.presentation,
        placenta: form.placenta,
        liquideAmniotique: form.liquideAmniotique,
        conclusion: form.conclusion || 'Croissance harmonieuse, examen satisfaisant.',
      });
      setFormOpen(false);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="mx-auto max-w-[1180px] space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl font-bold text-slate-900">Échographies</h1>
          <p className="text-xs text-slate-500">
            Biométrie fœtale, rattachement au dossier de grossesse et comptes rendus imprimables
          </p>
        </div>
        <button
          type="button"
          onClick={() => setFormOpen((v) => !v)}
          className="inline-flex items-center justify-center gap-2 rounded-lg bg-[#1D6FD8] px-4 py-2 text-xs font-semibold text-white hover:bg-[#175BB3] whitespace-nowrap"
        >
          <Plus className="h-4 w-4" />
          {formOpen ? 'Fermer le formulaire' : 'Nouvelle échographie'}
        </button>
      </div>

      {/* Ultrasound Creation Form (matches 00:40-00:42) */}
      {formOpen && (
        <form
          onSubmit={handleSubmit}
          className="rounded-xl border border-slate-200 bg-white p-5 space-y-4"
        >
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <h2 className="text-sm font-bold text-slate-900">Enregistrer une échographie</h2>
            <button
              type="button"
              onClick={() => setFormOpen(false)}
              aria-label="Fermer"
              className="rounded-md p-1 text-slate-400 hover:bg-slate-100"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <label className="block">
              <span className="text-xs font-medium text-slate-700">Patiente *</span>
              <select
                value={form.patientId}
                onChange={(e) => setForm({ ...form, patientId: e.target.value })}
                className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-[#1D6FD8] focus:outline-none"
              >
                {patients.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.lastName} {p.firstName}
                  </option>
                ))}
              </select>
            </label>
            <label className="block">
              <span className="text-xs font-medium text-slate-700">Type d'examen</span>
              <select
                value={form.examType}
                onChange={(e) => setForm({ ...form, examType: e.target.value })}
                className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-[#1D6FD8] focus:outline-none"
              >
                <option value="Échographie du 1er trimestre">Échographie du 1er trimestre</option>
                <option value="Échographie morphologique">Échographie morphologique</option>
                <option value="Échographie du 3e trimestre">Échographie du 3e trimestre</option>
                <option value="Échographie pelvienne">Échographie pelvienne</option>
              </select>
            </label>
            <label className="block">
              <span className="text-xs font-medium text-slate-700">Date de l'examen</span>
              <input
                type="date"
                value={form.date}
                onChange={(e) => setForm({ ...form, date: e.target.value })}
                className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-[#1D6FD8] focus:outline-none"
              />
            </label>
          </div>

          {activePregnancyForPatient && (
            <label className="flex items-center gap-2.5 rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs font-medium text-slate-800 cursor-pointer">
              <input
                type="checkbox"
                checked={form.attachPregnancy}
                onChange={(e) => setForm({ ...form, attachPregnancy: e.target.checked })}
                className="h-4 w-4 rounded border-slate-300 text-[#1D6FD8]"
              />
              <span>
                Rattacher au dossier de grossesse {activePregnancyForPatient.code} (
                {termAtExam || '—'} à la date de l'examen)
              </span>
            </label>
          )}

          {/* Mesures Grid */}
          <div className="rounded-lg border border-slate-200 p-4 space-y-3">
            <h3 className="text-xs font-semibold text-slate-700">Mesures</h3>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <label className="block">
                <span className="text-xs text-slate-600">BIP (mm)</span>
                <input
                  type="number"
                  step="0.1"
                  value={form.bip}
                  onChange={(e) => setForm({ ...form, bip: e.target.value })}
                  placeholder="82"
                  className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-1.5 text-sm tabular-nums focus:border-[#1D6FD8] focus:outline-none"
                />
              </label>
              <label className="block">
                <span className="text-xs text-slate-600">Périmètre crânien (mm)</span>
                <input
                  type="number"
                  step="0.1"
                  value={form.perimetreCranien}
                  onChange={(e) => setForm({ ...form, perimetreCranien: e.target.value })}
                  placeholder="298"
                  className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-1.5 text-sm tabular-nums focus:border-[#1D6FD8] focus:outline-none"
                />
              </label>
              <label className="block">
                <span className="text-xs text-slate-600">Périmètre abdominal (mm)</span>
                <input
                  type="number"
                  step="0.1"
                  value={form.perimetreAbdominal}
                  onChange={(e) => setForm({ ...form, perimetreAbdominal: e.target.value })}
                  placeholder="281"
                  className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-1.5 text-sm tabular-nums focus:border-[#1D6FD8] focus:outline-none"
                />
              </label>
              <label className="block">
                <span className="text-xs text-slate-600">Longueur fémorale (mm)</span>
                <input
                  type="number"
                  step="0.1"
                  value={form.longueurFemorale}
                  onChange={(e) => setForm({ ...form, longueurFemorale: e.target.value })}
                  placeholder="62"
                  className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-1.5 text-sm tabular-nums focus:border-[#1D6FD8] focus:outline-none"
                />
              </label>
              <label className="block">
                <span className="text-xs text-slate-600">Estimation du poids fœtal (g)</span>
                <input
                  type="number"
                  value={form.estimationPoidsFoetal}
                  onChange={(e) => setForm({ ...form, estimationPoidsFoetal: e.target.value })}
                  placeholder="1880"
                  className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-1.5 text-sm tabular-nums focus:border-[#1D6FD8] focus:outline-none"
                />
              </label>
              <label className="block">
                <span className="text-xs text-slate-600">Activité cardiaque (bpm)</span>
                <input
                  type="number"
                  value={form.activiteCardiaque}
                  onChange={(e) => setForm({ ...form, activiteCardiaque: e.target.value })}
                  placeholder="142"
                  className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-1.5 text-sm tabular-nums focus:border-[#1D6FD8] focus:outline-none"
                />
              </label>
              <label className="block">
                <span className="text-xs text-slate-600">Présentation</span>
                <input
                  type="text"
                  value={form.presentation}
                  onChange={(e) => setForm({ ...form, presentation: e.target.value })}
                  className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-1.5 text-sm focus:border-[#1D6FD8] focus:outline-none"
                />
              </label>
              <label className="block">
                <span className="text-xs text-slate-600">Placenta</span>
                <input
                  type="text"
                  value={form.placenta}
                  onChange={(e) => setForm({ ...form, placenta: e.target.value })}
                  className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-1.5 text-sm focus:border-[#1D6FD8] focus:outline-none"
                />
              </label>
              <label className="block">
                <span className="text-xs text-slate-600">Liquide amniotique</span>
                <input
                  type="text"
                  value={form.liquideAmniotique}
                  onChange={(e) => setForm({ ...form, liquideAmniotique: e.target.value })}
                  className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-1.5 text-sm focus:border-[#1D6FD8] focus:outline-none"
                />
              </label>
            </div>
          </div>

          <label className="block">
            <span className="text-xs font-medium text-slate-700">Conclusion / Compte rendu</span>
            <textarea
              rows={2}
              value={form.conclusion}
              onChange={(e) => setForm({ ...form, conclusion: e.target.value })}
              placeholder="Croissance harmonieuse, présentation céphalique..."
              className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-[#1D6FD8] focus:outline-none"
            />
          </label>

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setFormOpen(false)}
              className="rounded-lg border border-slate-200 px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              Annuler
            </button>
            <button
              type="submit"
              disabled={saving}
              className="rounded-lg bg-[#1D6FD8] px-4 py-2 text-xs font-semibold text-white hover:bg-[#175BB3] disabled:opacity-60"
            >
              {saving ? 'Enregistrement...' : "Enregistrer l'échographie"}
            </button>
          </div>
        </form>
      )}

      {/* Ultrasound History Table */}
      <section className="rounded-xl border border-slate-200 bg-white overflow-hidden">
        <div className="border-b border-slate-100 px-5 py-3.5">
          <h2 className="text-sm font-semibold text-slate-900">
            Historique des échographies ({ultrasounds.length})
          </h2>
        </div>

        {ultrasounds.length === 0 ? (
          <div className="px-5 py-10 text-center text-sm text-slate-500">
            Aucune échographie enregistrée.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-[13px]">
              <thead>
                <tr className="border-b border-slate-100 bg-slate-50/60 text-xs font-medium text-slate-500">
                  <th className="px-5 py-2.5">Date</th>
                  <th className="px-4 py-2.5">Patiente</th>
                  <th className="px-4 py-2.5">Examen</th>
                  <th className="px-4 py-2.5">Terme</th>
                  <th className="px-4 py-2.5">Biométrie clé</th>
                  <th className="px-5 py-2.5 text-right">Compte rendu</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {ultrasounds.map((exam) => {
                  const p = patientMap.get(exam.patientId);
                  return (
                    <tr key={exam.id} className="hover:bg-slate-50/70">
                      <td className="px-5 py-3 text-slate-700 tabular-nums whitespace-nowrap">
                        {formatDateFR(exam.date)}
                      </td>
                      <td className="px-4 py-3 font-semibold text-slate-900">
                        {p ? `${p.lastName} ${p.firstName}` : 'Patiente'}
                      </td>
                      <td className="px-4 py-3 text-slate-700">{exam.examType}</td>
                      <td className="px-4 py-3 text-slate-600 tabular-nums whitespace-nowrap">
                        {exam.gestationalTermAtExam || '—'}
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-600 tabular-nums">
                        {exam.estimationPoidsFoetal
                          ? `BIP ${exam.bip ?? '—'} mm · EPF ${exam.estimationPoidsFoetal} g`
                          : exam.lcc
                            ? `LCC ${exam.lcc} mm · CN ${exam.clarteNucale ?? '—'} mm`
                            : '—'}
                      </td>
                      <td className="px-5 py-3 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => setPreviewExam(exam)}
                          className="inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-medium text-[#1D6FD8] hover:bg-blue-50"
                        >
                          <Eye className="h-3.5 w-3.5" />
                          Voir CR
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Printable Ultrasound Report Modal */}
      {previewExam && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="echo-report-title"
            className="w-full max-w-2xl rounded-xl border border-slate-200 bg-white p-7 shadow-xl space-y-5"
          >
            <div className="flex items-start justify-between border-b border-slate-200 pb-4">
              <div>
                <div className="text-sm font-bold text-slate-900">{settings.doctorName}</div>
                <div className="text-xs text-slate-600">{settings.specialty}</div>
              </div>
              <div className="text-right">
                <div className="text-sm font-bold text-slate-900">{settings.clinicName}</div>
                <div className="text-xs text-slate-600">{settings.address}</div>
              </div>
            </div>

            <div className="text-center">
              <div className="inline-flex items-center gap-2 text-base font-bold tracking-wide text-slate-900 uppercase">
                <Activity className="h-4 w-4 text-[#B01C82]" />
                <span id="echo-report-title">Compte rendu d'échographie</span>
              </div>
              <div className="text-xs text-slate-500 mt-1">
                {previewExam.examType} · {formatDateFR(previewExam.date)}{' '}
                {previewExam.gestationalTermAtExam ? `(${previewExam.gestationalTermAtExam})` : ''}
              </div>
            </div>

            <div className="rounded-lg bg-slate-50 p-3 text-xs">
              <span className="font-semibold text-slate-700">Patiente : </span>
              <span className="text-slate-900 font-semibold">
                {(() => {
                  const pat = patientMap.get(previewExam.patientId);
                  return pat ? `Mme ${pat.lastName} ${pat.firstName}` : 'Patiente';
                })()}
              </span>
            </div>

            <div className="grid grid-cols-2 gap-3 text-xs sm:grid-cols-3">
              {previewExam.bip && <div>BIP : {previewExam.bip} mm</div>}
              {previewExam.perimetreCranien && <div>PC : {previewExam.perimetreCranien} mm</div>}
              {previewExam.perimetreAbdominal && (
                <div>PA : {previewExam.perimetreAbdominal} mm</div>
              )}
              {previewExam.longueurFemorale && <div>LF : {previewExam.longueurFemorale} mm</div>}
              {previewExam.estimationPoidsFoetal && (
                <div>EPF : {previewExam.estimationPoidsFoetal} g</div>
              )}
              {previewExam.activiteCardiaque && (
                <div>Activité cardiaque : {previewExam.activiteCardiaque} bpm</div>
              )}
              {previewExam.presentation && <div>Présentation : {previewExam.presentation}</div>}
              {previewExam.placenta && <div>Placenta : {previewExam.placenta}</div>}
              {previewExam.liquideAmniotique && (
                <div>Liquide amniotique : {previewExam.liquideAmniotique}</div>
              )}
            </div>

            <div className="border-t border-slate-100 pt-3 text-sm text-slate-800">
              <div className="text-xs font-semibold text-slate-500 mb-1">Conclusion</div>
              <p>{previewExam.conclusion}</p>
            </div>

            <div className="flex justify-end gap-2 border-t border-slate-100 pt-4 no-print">
              <button
                type="button"
                onClick={() => setPreviewExam(null)}
                className="rounded-lg border border-slate-200 px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
              >
                Fermer
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#1D6FD8] px-4 py-2 text-xs font-semibold text-white hover:bg-[#175BB3]"
              >
                <Printer className="h-3.5 w-3.5" />
                Imprimer
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
