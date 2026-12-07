import React, { useState } from 'react';
import { CheckCircle2, FlaskConical, Plus, X } from 'lucide-react';
import type { AnalysisStatus, LabAnalysis, Patient, RolePermissions } from '../types/clinic';
import { formatDateFR } from '../utils/obstetrics';

interface AnalysesViewProps {
  analyses: LabAnalysis[];
  patients: Patient[];
  permissions: RolePermissions;
  onCreateAnalysis: (payload: Record<string, unknown>) => Promise<void>;
  onValidateAnalysis: (id: string, resultSummary?: string) => Promise<void>;
  onRecordResult: (id: string, resultSummary: string) => Promise<void>;
}

const STATUS_LABELS: Record<AnalysisStatus, { label: string; className: string }> = {
  prescrite: { label: 'Prescrite', className: 'bg-slate-100 text-slate-700' },
  a_valider: { label: 'À valider', className: 'bg-amber-50 text-amber-800' },
  validee: { label: 'Validée', className: 'bg-emerald-50 text-emerald-700' },
};

export function AnalysesView({
  analyses,
  patients,
  permissions,
  onCreateAnalysis,
  onValidateAnalysis,
  onRecordResult,
}: AnalysesViewProps) {
  const patientMap = new Map(patients.map((p) => [p.id, p]));
  const [filter, setFilter] = useState<'all' | AnalysisStatus>('all');
  const [newOpen, setNewOpen] = useState(false);
  const [resultModal, setResultModal] = useState<LabAnalysis | null>(null);
  const [resultText, setResultText] = useState('');

  const [newForm, setNewForm] = useState({
    patientId: patients[0]?.id || '',
    title: 'NFS + Ferritine + Glycémie à jeun',
    category: 'Biochimie / Hématologie',
    resultSummary: '',
  });

  const filtered = analyses.filter((a) => (filter === 'all' ? true : a.status === filter));

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newForm.patientId || !newForm.title.trim()) return;
    await onCreateAnalysis(newForm);
    setNewOpen(false);
  };

  const handleSaveResult = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!resultModal || !resultText.trim()) return;
    await onRecordResult(resultModal.id, resultText.trim());
    setResultModal(null);
    setResultText('');
  };

  return (
    <div className="mx-auto max-w-[1180px] space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl font-bold text-slate-900">Analyses médicales</h1>
          <p className="text-xs text-slate-500">
            Prescriptions de bilans, réception des résultats et validation médicale
          </p>
        </div>
        <button
          type="button"
          onClick={() => setNewOpen(true)}
          className="inline-flex items-center justify-center gap-2 rounded-lg bg-[#1D6FD8] px-4 py-2 text-xs font-semibold text-white hover:bg-[#175BB3] whitespace-nowrap"
        >
          <Plus className="h-4 w-4" />
          Prescrire une analyse
        </button>
      </div>

      {/* Filter Tabs */}
      <div className="inline-flex items-center gap-1 rounded-lg bg-slate-100 p-1">
        {(
          [
            { id: 'all', label: 'Toutes' },
            { id: 'a_valider', label: 'À valider' },
            { id: 'prescrite', label: 'Prescrites' },
            { id: 'validee', label: 'Validées' },
          ] as const
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setFilter(tab.id)}
            className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
              filter === tab.id
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      <section className="rounded-xl border border-slate-200 bg-white overflow-hidden">
        {filtered.length === 0 ? (
          <div className="px-5 py-10 text-center text-sm text-slate-500">
            Aucune analyse dans cette catégorie.
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {filtered.map((ana) => {
              const p = patientMap.get(ana.patientId);
              const badge = STATUS_LABELS[ana.status];
              return (
                <div
                  key={ana.id}
                  className="flex flex-col gap-3 p-5 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="flex items-start gap-3 min-w-0">
                    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-slate-600">
                      <FlaskConical className="h-4 w-4" />
                    </div>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-bold text-slate-900">
                          {p ? `${p.lastName} ${p.firstName}` : 'Patiente'}
                        </span>
                        <span
                          className={`rounded-md px-2 py-0.5 text-[11px] font-medium ${badge.className}`}
                        >
                          {badge.label}
                        </span>
                      </div>
                      <div className="mt-0.5 text-[13px] font-medium text-slate-800">
                        {ana.title}
                      </div>
                      <div className="mt-0.5 text-xs text-slate-500 tabular-nums">
                        Prescrit le {formatDateFR(ana.prescribedDate)}
                        {ana.resultDate ? ` · Résultat le ${formatDateFR(ana.resultDate)}` : ''}
                      </div>
                      {ana.resultSummary && (
                        <div className="mt-2 rounded-lg bg-slate-50 px-3 py-2 text-xs text-slate-700">
                          {ana.resultSummary}
                        </div>
                      )}
                      {ana.validatedBy && (
                        <div className="mt-1 text-[11px] text-emerald-700">
                          Validé par {ana.validatedBy}
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    {ana.status === 'prescrite' && (
                      <button
                        type="button"
                        onClick={() => {
                          setResultModal(ana);
                          setResultText('');
                        }}
                        className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                      >
                        Saisir résultat
                      </button>
                    )}
                    {ana.status === 'a_valider' && permissions.canValidateAnalyses && (
                      <button
                        type="button"
                        onClick={() => onValidateAnalysis(ana.id)}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-[#1D6FD8] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#175BB3]"
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        Valider le résultat
                      </button>
                    )}
                    {ana.status === 'a_valider' && !permissions.canValidateAnalyses && (
                      <span className="text-[11px] text-slate-500">Validation médecin requise</span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* New Analysis Modal */}
      {newOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4">
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="new-ana-title"
            className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-6 shadow-xl"
          >
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h2 id="new-ana-title" className="text-base font-bold text-slate-900">
                Prescrire une analyse
              </h2>
              <button
                type="button"
                onClick={() => setNewOpen(false)}
                aria-label="Fermer"
                className="rounded-md p-1 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <form onSubmit={handleCreate} className="mt-4 space-y-3 text-sm">
              <label className="block">
                <span className="text-xs font-medium text-slate-700">Patiente</span>
                <select
                  value={newForm.patientId}
                  onChange={(e) => setNewForm({ ...newForm, patientId: e.target.value })}
                  className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
                >
                  {patients.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.lastName} {p.firstName}
                    </option>
                  ))}
                </select>
              </label>
              <label className="block">
                <span className="text-xs font-medium text-slate-700">Intitulé *</span>
                <input
                  type="text"
                  required
                  value={newForm.title}
                  onChange={(e) => setNewForm({ ...newForm, title: e.target.value })}
                  className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
                />
              </label>
              <label className="block">
                <span className="text-xs font-medium text-slate-700">
                  Résultat (optionnel si déjà reçu)
                </span>
                <textarea
                  rows={2}
                  value={newForm.resultSummary}
                  onChange={(e) => setNewForm({ ...newForm, resultSummary: e.target.value })}
                  className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
                />
              </label>
              <div className="flex justify-end gap-2 pt-3">
                <button
                  type="button"
                  onClick={() => setNewOpen(false)}
                  className="rounded-lg border border-slate-200 px-4 py-2 text-xs font-medium text-slate-700"
                >
                  Annuler
                </button>
                <button
                  type="submit"
                  className="rounded-lg bg-[#1D6FD8] px-4 py-2 text-xs font-semibold text-white"
                >
                  Enregistrer
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Record Result Modal */}
      {resultModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4">
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="res-ana-title"
            className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-6 shadow-xl"
          >
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h2 id="res-ana-title" className="text-base font-bold text-slate-900">
                Saisir le résultat — {resultModal.title}
              </h2>
              <button
                type="button"
                onClick={() => setResultModal(null)}
                aria-label="Fermer"
                className="rounded-md p-1 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <form onSubmit={handleSaveResult} className="mt-4 space-y-3 text-sm">
              <textarea
                rows={3}
                required
                value={resultText}
                onChange={(e) => setResultText(e.target.value)}
                placeholder="Saisissez les valeurs biologiques..."
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
              />
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setResultModal(null)}
                  className="rounded-lg border border-slate-200 px-4 py-2 text-xs font-medium text-slate-700"
                >
                  Annuler
                </button>
                <button
                  type="submit"
                  className="rounded-lg bg-[#1D6FD8] px-4 py-2 text-xs font-semibold text-white"
                >
                  Enregistrer
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
