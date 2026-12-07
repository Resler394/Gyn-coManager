import React, { useState } from 'react';
import { Plus, Stethoscope, X } from 'lucide-react';
import type { Consultation, Patient, Pregnancy } from '../types/clinic';
import { formatDateFR, formatDateISO } from '../utils/obstetrics';

interface ConsultationsViewProps {
  consultations: Consultation[];
  patients: Patient[];
  pregnancies: Pregnancy[];
  preselectedPatientId?: string | null;
  onCreateConsultation: (payload: Record<string, unknown>) => Promise<void>;
}

export function ConsultationsView({
  consultations,
  patients,
  pregnancies,
  preselectedPatientId,
  onCreateConsultation,
}: ConsultationsViewProps) {
  const todayIso = formatDateISO(new Date());
  const patientMap = new Map(patients.map((p) => [p.id, p]));
  const [modalOpen, setModalOpen] = useState(Boolean(preselectedPatientId));
  const [saving, setSaving] = useState(false);

  const [form, setForm] = useState({
    patientId: preselectedPatientId || patients[0]?.id || '',
    date: todayIso,
    motif: 'Consultation prénatale',
    bloodPressure: '120/75',
    weightKg: '',
    temperature: '36.8',
    uterineHeightCm: '',
    fetalHeartRate: '',
    clinicalExam: '',
    diagnosis: '',
    conduct: '',
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.patientId || !form.motif.trim()) return;
    setSaving(true);
    try {
      const linkedPreg = pregnancies.find(
        (g) => g.patientId === form.patientId && g.status === 'En cours'
      );
      await onCreateConsultation({
        ...form,
        pregnancyId: linkedPreg?.id,
        weightKg: form.weightKg ? Number(form.weightKg) : undefined,
        temperature: form.temperature ? Number(form.temperature) : undefined,
        uterineHeightCm: form.uterineHeightCm ? Number(form.uterineHeightCm) : undefined,
        fetalHeartRate: form.fetalHeartRate ? Number(form.fetalHeartRate) : undefined,
      });
      setModalOpen(false);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="mx-auto max-w-[1180px] space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl font-bold text-slate-900">Consultations</h1>
          <p className="text-xs text-slate-500">
            Examens cliniques, constantes obstétricales et conduite à tenir
          </p>
        </div>
        <button
          type="button"
          onClick={() => setModalOpen(true)}
          className="inline-flex items-center justify-center gap-2 rounded-lg bg-[#1D6FD8] px-4 py-2 text-xs font-semibold text-white hover:bg-[#175BB3] whitespace-nowrap"
        >
          <Plus className="h-4 w-4" />
          Nouvelle consultation
        </button>
      </div>

      {consultations.length === 0 ? (
        <div className="rounded-xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500">
          Aucune consultation enregistrée.
        </div>
      ) : (
        <div className="space-y-3">
          {consultations.map((cons) => {
            const p = patientMap.get(cons.patientId);
            return (
              <article
                key={cons.id}
                className="rounded-xl border border-slate-200 bg-white p-5 space-y-3"
              >
                <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 pb-3">
                  <div className="flex items-start gap-3">
                    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-blue-50 text-[#1D6FD8]">
                      <Stethoscope className="h-4 w-4" />
                    </div>
                    <div>
                      <div className="text-sm font-bold text-slate-900">
                        {p ? `${p.lastName} ${p.firstName}` : 'Patiente'} · {cons.motif}
                      </div>
                      <div className="text-xs text-slate-500 tabular-nums">
                        {formatDateFR(cons.date)} à {cons.time} · {cons.practitionerName}
                      </div>
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-2 text-xs text-slate-600 tabular-nums">
                    {cons.bloodPressure && (
                      <span className="rounded-md bg-slate-100 px-2 py-0.5">
                        TA {cons.bloodPressure}
                      </span>
                    )}
                    {cons.weightKg && (
                      <span className="rounded-md bg-slate-100 px-2 py-0.5">
                        {cons.weightKg} kg
                      </span>
                    )}
                    {cons.uterineHeightCm && (
                      <span className="rounded-md bg-slate-100 px-2 py-0.5">
                        HU {cons.uterineHeightCm} cm
                      </span>
                    )}
                    {cons.fetalHeartRate && (
                      <span className="rounded-md bg-[#FDF2F8] px-2 py-0.5 text-[#8E1569]">
                        BCF {cons.fetalHeartRate} bpm
                      </span>
                    )}
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-3 text-xs md:grid-cols-3">
                  <div>
                    <div className="font-semibold text-slate-700">Examen clinique</div>
                    <div className="mt-0.5 text-slate-600">{cons.clinicalExam || '—'}</div>
                  </div>
                  <div>
                    <div className="font-semibold text-slate-700">Diagnostic / Synthèse</div>
                    <div className="mt-0.5 text-slate-600">{cons.diagnosis || '—'}</div>
                  </div>
                  <div>
                    <div className="font-semibold text-slate-700">Conduite à tenir</div>
                    <div className="mt-0.5 text-slate-600">{cons.conduct || '—'}</div>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4">
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="new-cons-title"
            className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-xl border border-slate-200 bg-white p-6 shadow-xl"
          >
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h2 id="new-cons-title" className="text-base font-bold text-slate-900">
                Nouvelle consultation
              </h2>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                aria-label="Fermer"
                className="rounded-md p-1 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="mt-4 space-y-4 text-sm">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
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
                  <span className="text-xs font-medium text-slate-700">Motif *</span>
                  <input
                    type="text"
                    required
                    value={form.motif}
                    onChange={(e) => setForm({ ...form, motif: e.target.value })}
                    className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-[#1D6FD8] focus:outline-none"
                  />
                </label>
              </div>

              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                <label className="block">
                  <span className="text-xs text-slate-600">Tension (TA)</span>
                  <input
                    type="text"
                    value={form.bloodPressure}
                    onChange={(e) => setForm({ ...form, bloodPressure: e.target.value })}
                    className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-1.5 text-sm tabular-nums"
                  />
                </label>
                <label className="block">
                  <span className="text-xs text-slate-600">Poids (kg)</span>
                  <input
                    type="number"
                    step="0.1"
                    value={form.weightKg}
                    onChange={(e) => setForm({ ...form, weightKg: e.target.value })}
                    className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-1.5 text-sm tabular-nums"
                  />
                </label>
                <label className="block">
                  <span className="text-xs text-slate-600">Hauteur utérine (cm)</span>
                  <input
                    type="number"
                    value={form.uterineHeightCm}
                    onChange={(e) => setForm({ ...form, uterineHeightCm: e.target.value })}
                    className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-1.5 text-sm tabular-nums"
                  />
                </label>
                <label className="block">
                  <span className="text-xs text-slate-600">BCF (bpm)</span>
                  <input
                    type="number"
                    value={form.fetalHeartRate}
                    onChange={(e) => setForm({ ...form, fetalHeartRate: e.target.value })}
                    className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-1.5 text-sm tabular-nums"
                  />
                </label>
              </div>

              <label className="block">
                <span className="text-xs font-medium text-slate-700">Examen clinique</span>
                <textarea
                  rows={2}
                  value={form.clinicalExam}
                  onChange={(e) => setForm({ ...form, clinicalExam: e.target.value })}
                  className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
                />
              </label>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <label className="block">
                  <span className="text-xs font-medium text-slate-700">Diagnostic</span>
                  <input
                    type="text"
                    value={form.diagnosis}
                    onChange={(e) => setForm({ ...form, diagnosis: e.target.value })}
                    className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
                  />
                </label>
                <label className="block">
                  <span className="text-xs font-medium text-slate-700">Conduite à tenir</span>
                  <input
                    type="text"
                    value={form.conduct}
                    onChange={(e) => setForm({ ...form, conduct: e.target.value })}
                    className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
                  />
                </label>
              </div>

              <div className="flex justify-end gap-2 pt-3">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="rounded-lg border border-slate-200 px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
                >
                  Annuler
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="rounded-lg bg-[#1D6FD8] px-4 py-2 text-xs font-semibold text-white hover:bg-[#175BB3] disabled:opacity-60"
                >
                  {saving ? 'Enregistrement...' : 'Enregistrer'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
