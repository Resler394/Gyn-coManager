import React, { useMemo, useState } from 'react';
import { FilePlus2, Pencil, Phone, Plus, Search, UserRound, X } from 'lucide-react';
import type {
  Consultation,
  Invoice,
  LabAnalysis,
  Patient,
  Pregnancy,
  Prescription,
  RolePermissions,
  UltrasoundExam,
} from '../types/clinic';
import { calculateAge, formatDateFR, formatDateISO, formatDZD } from '../utils/obstetrics';

interface PatientsViewProps {
  patients: Patient[];
  pregnancies: Pregnancy[];
  consultations: Consultation[];
  ultrasounds: UltrasoundExam[];
  analyses: LabAnalysis[];
  prescriptions: Prescription[];
  invoices: Invoice[];
  permissions: RolePermissions;
  selectedPatientId: string | null;
  onSelectPatient: (id: string | null) => void;
  onCreatePatient: (payload: Partial<Patient>) => Promise<void>;
  onUpdatePatient: (id: string, payload: Partial<Patient>) => Promise<void>;
  onOpenPregnancy: (pregnancyId: string) => void;
}

export function PatientsView({
  patients,
  pregnancies,
  consultations,
  ultrasounds,
  analyses,
  prescriptions,
  invoices,
  permissions,
  selectedPatientId,
  onSelectPatient,
  onCreatePatient,
  onUpdatePatient,
  onOpenPregnancy,
}: PatientsViewProps) {
  const [query, setQuery] = useState('');
  const [bloodFilter, setBloodFilter] = useState('all');
  const [modalOpen, setModalOpen] = useState(false);
  const [editingPatient, setEditingPatient] = useState<Patient | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const [formState, setFormState] = useState({
    lastName: '',
    firstName: '',
    dateOfBirth: '1995-01-01',
    phone: '',
    address: '',
    bloodGroup: 'O+',
    gravidity: 0,
    parity: 0,
    allergies: 'Aucune connue',
    medicalHistory: '',
    surgicalHistory: '',
    obstetricHistory: '',
  });

  const todayIso = formatDateISO(new Date());

  const filteredPatients = useMemo(() => {
    const q = query.trim().toLowerCase();
    return patients.filter((p) => {
      if (bloodFilter !== 'all' && p.bloodGroup !== bloodFilter) return false;
      if (!q) return true;
      return (
        p.lastName.toLowerCase().includes(q) ||
        p.firstName.toLowerCase().includes(q) ||
        p.dossierNumber.toLowerCase().includes(q) ||
        p.phone.toLowerCase().includes(q)
      );
    });
  }, [patients, query, bloodFilter]);

  const selectedPatient = patients.find((p) => p.id === selectedPatientId) || null;

  const openCreateModal = () => {
    setEditingPatient(null);
    setFormState({
      lastName: '',
      firstName: '',
      dateOfBirth: '1995-05-15',
      phone: '',
      address: '',
      bloodGroup: 'O+',
      gravidity: 0,
      parity: 0,
      allergies: 'Aucune connue',
      medicalHistory: '',
      surgicalHistory: '',
      obstetricHistory: '',
    });
    setFormError(null);
    setModalOpen(true);
  };

  const openEditModal = (p: Patient) => {
    setEditingPatient(p);
    setFormState({
      lastName: p.lastName,
      firstName: p.firstName,
      dateOfBirth: p.dateOfBirth,
      phone: p.phone,
      address: p.address || '',
      bloodGroup: p.bloodGroup,
      gravidity: p.gravidity,
      parity: p.parity,
      allergies: p.allergies,
      medicalHistory: p.medicalHistory,
      surgicalHistory: p.surgicalHistory,
      obstetricHistory: p.obstetricHistory,
    });
    setFormError(null);
    setModalOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formState.lastName.trim() || !formState.firstName.trim() || !formState.phone.trim()) {
      setFormError('Veuillez renseigner le nom, le prénom et le numéro de téléphone.');
      return;
    }
    setSaving(true);
    setFormError(null);
    try {
      if (editingPatient) {
        await onUpdatePatient(editingPatient.id, formState);
      } else {
        await onCreatePatient(formState);
      }
      setModalOpen(false);
    } catch (err) {
      setFormError((err as Error).message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="mx-auto max-w-[1180px] space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl font-bold text-slate-900">Patientes</h1>
          <p className="text-xs text-slate-500 tabular-nums">
            {patients.length} dossier(s) enregistré(s) au cabinet
          </p>
        </div>
        <button
          type="button"
          onClick={openCreateModal}
          className="inline-flex items-center justify-center gap-2 rounded-lg bg-[#1D6FD8] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#175BB3] whitespace-nowrap"
        >
          <Plus className="h-4 w-4" />
          Nouvelle patiente
        </button>
      </div>

      {/* Search & Filters */}
      <div className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-4 sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Rechercher par nom, prénom, N° dossier ou téléphone..."
            aria-label="Rechercher une patiente"
            className="w-full rounded-lg border border-slate-200 bg-slate-50 py-2 pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#1D6FD8] focus:bg-white focus:outline-none"
          />
        </div>
        <select
          value={bloodFilter}
          onChange={(e) => setBloodFilter(e.target.value)}
          aria-label="Filtrer par groupe sanguin"
          className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700 focus:border-[#1D6FD8] focus:outline-none"
        >
          <option value="all">Tous groupes sanguins</option>
          {['O+', 'O-', 'A+', 'A-', 'B+', 'B-', 'AB+', 'AB-'].map((g) => (
            <option key={g} value={g}>
              Groupe {g}
            </option>
          ))}
        </select>
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12 items-start">
        {/* Patient Table */}
        <div
          className={`${
            selectedPatient ? 'lg:col-span-7' : 'lg:col-span-12'
          } rounded-xl border border-slate-200 bg-white overflow-hidden`}
        >
          {filteredPatients.length === 0 ? (
            <div className="px-6 py-12 text-center">
              <p className="text-sm font-medium text-slate-700">Aucune patiente trouvée</p>
              <p className="mt-1 text-xs text-slate-500">
                Ajustez votre recherche ou créez un nouveau dossier patiente.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-[13px]">
                <thead>
                  <tr className="border-b border-slate-100 bg-slate-50/60 text-xs font-medium text-slate-500">
                    <th className="px-4 py-3">Dossier</th>
                    <th className="px-4 py-3">Patiente</th>
                    <th className="px-4 py-3">Âge</th>
                    <th className="px-4 py-3">Téléphone</th>
                    {permissions.canViewMedical && <th className="px-4 py-3">Gestité / Parité</th>}
                    <th className="px-4 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredPatients.map((p) => {
                    const isSelected = selectedPatient?.id === p.id;
                    const age = calculateAge(p.dateOfBirth, todayIso);
                    return (
                      <tr
                        key={p.id}
                        className={`transition-colors ${
                          isSelected ? 'bg-[#F5E8F7]/40' : 'hover:bg-slate-50'
                        }`}
                      >
                        <td className="px-4 py-3 font-mono text-xs text-slate-500 tabular-nums whitespace-nowrap">
                          {p.dossierNumber}
                        </td>
                        <td className="px-4 py-3">
                          <button
                            type="button"
                            onClick={() => onSelectPatient(p.id)}
                            className="font-semibold text-slate-900 hover:text-[#B01C82] text-left"
                          >
                            {p.lastName} {p.firstName}
                          </button>
                          <div className="text-[11px] text-slate-500">{p.address || 'Alger'}</div>
                        </td>
                        <td className="px-4 py-3 text-slate-700 tabular-nums whitespace-nowrap">
                          {age} ans
                        </td>
                        <td className="px-4 py-3 text-slate-700 tabular-nums whitespace-nowrap">
                          {p.phone}
                        </td>
                        {permissions.canViewMedical && (
                          <td className="px-4 py-3 text-slate-700 tabular-nums whitespace-nowrap">
                            G{p.gravidity} P{p.parity} · {p.bloodGroup}
                          </td>
                        )}
                        <td className="px-4 py-3 text-right whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => onSelectPatient(p.id)}
                            className="rounded-md px-2.5 py-1 text-xs font-medium text-[#1D6FD8] hover:bg-blue-50"
                          >
                            Dossier
                          </button>
                          <button
                            type="button"
                            onClick={() => openEditModal(p)}
                            aria-label={`Modifier ${p.lastName} ${p.firstName}`}
                            className="ml-1 rounded-md p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Selected Patient Dossier Drawer/Panel */}
        {selectedPatient && (
          <aside className="lg:col-span-5 rounded-xl border border-slate-200 bg-white p-5 space-y-5">
            <div className="flex items-start justify-between gap-3 border-b border-slate-100 pb-4">
              <div className="flex items-start gap-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-[#FDF2F8] text-[#B01C82]">
                  <UserRound className="h-5 w-5" />
                </div>
                <div>
                  <div className="text-[11px] font-mono text-slate-500">
                    Dossier {selectedPatient.dossierNumber}
                  </div>
                  <h2 className="text-base font-bold text-slate-900">
                    {selectedPatient.lastName} {selectedPatient.firstName}
                  </h2>
                  <div className="mt-0.5 flex flex-wrap items-center gap-2 text-xs text-slate-500">
                    <span>
                      Née le {formatDateFR(selectedPatient.dateOfBirth)} (
                      {calculateAge(selectedPatient.dateOfBirth, todayIso)} ans)
                    </span>
                    <span>·</span>
                    <span className="inline-flex items-center gap-1 tabular-nums">
                      <Phone className="h-3 w-3" />
                      {selectedPatient.phone}
                    </span>
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => onSelectPatient(null)}
                aria-label="Fermer la fiche patiente"
                className="rounded-md p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {permissions.canViewMedical ? (
              <>
                <div className="grid grid-cols-2 gap-3 text-xs">
                  <div className="rounded-lg bg-slate-50 p-3">
                    <div className="text-slate-500">Groupe sanguin</div>
                    <div className="mt-0.5 font-semibold text-slate-900">
                      {selectedPatient.bloodGroup}
                    </div>
                  </div>
                  <div className="rounded-lg bg-slate-50 p-3">
                    <div className="text-slate-500">Gestité / Parité</div>
                    <div className="mt-0.5 font-semibold text-slate-900 tabular-nums">
                      G{selectedPatient.gravidity} P{selectedPatient.parity}
                    </div>
                  </div>
                </div>

                <div className="space-y-2.5 text-xs">
                  <div>
                    <div className="font-semibold text-slate-700">Allergies</div>
                    <div className="text-slate-600">
                      {selectedPatient.allergies || 'Aucune connue'}
                    </div>
                  </div>
                  <div>
                    <div className="font-semibold text-slate-700">Antécédents obstétricaux</div>
                    <div className="text-slate-600">
                      {selectedPatient.obstetricHistory || 'Aucun antécédent documenté'}
                    </div>
                  </div>
                  <div>
                    <div className="font-semibold text-slate-700">
                      Antécédents médicaux & chirurgicaux
                    </div>
                    <div className="text-slate-600">
                      {[selectedPatient.medicalHistory, selectedPatient.surgicalHistory]
                        .filter(Boolean)
                        .join(' · ') || 'RAS'}
                    </div>
                  </div>
                </div>

                {/* Pregnancies linked */}
                <div className="border-t border-slate-100 pt-4">
                  <div className="mb-2 text-xs font-semibold text-slate-700">
                    Grossesses (
                    {pregnancies.filter((g) => g.patientId === selectedPatient.id).length})
                  </div>
                  <div className="space-y-2">
                    {pregnancies
                      .filter((g) => g.patientId === selectedPatient.id)
                      .map((g) => (
                        <button
                          key={g.id}
                          type="button"
                          onClick={() => onOpenPregnancy(g.id)}
                          className="flex w-full items-center justify-between rounded-lg border border-slate-200 px-3 py-2 text-left text-xs hover:border-[#B01C82]/50 hover:bg-[#FDF2F8]/40"
                        >
                          <span className="font-semibold text-slate-900">{g.code}</span>
                          <span className="text-slate-600">{g.status}</span>
                        </button>
                      ))}
                    {pregnancies.filter((g) => g.patientId === selectedPatient.id).length === 0 && (
                      <div className="text-xs text-slate-400">Aucune grossesse enregistrée.</div>
                    )}
                  </div>
                </div>

                {/* Clinical Activity Summary */}
                <div className="grid grid-cols-2 gap-2 border-t border-slate-100 pt-4 text-xs text-slate-600">
                  <div>
                    Consultations :{' '}
                    <span className="font-semibold text-slate-900 tabular-nums">
                      {consultations.filter((c) => c.patientId === selectedPatient.id).length}
                    </span>
                  </div>
                  <div>
                    Échographies :{' '}
                    <span className="font-semibold text-slate-900 tabular-nums">
                      {ultrasounds.filter((u) => u.patientId === selectedPatient.id).length}
                    </span>
                  </div>
                  <div>
                    Analyses :{' '}
                    <span className="font-semibold text-slate-900 tabular-nums">
                      {analyses.filter((a) => a.patientId === selectedPatient.id).length}
                    </span>
                  </div>
                  <div>
                    Ordonnances :{' '}
                    <span className="font-semibold text-slate-900 tabular-nums">
                      {prescriptions.filter((r) => r.patientId === selectedPatient.id).length}
                    </span>
                  </div>
                </div>
              </>
            ) : (
              <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs text-slate-600">
                Les données cliniques et antécédents médicaux sont réservés aux praticiens de santé.
              </div>
            )}

            {permissions.canManageBilling && (
              <div className="border-t border-slate-100 pt-4">
                <div className="mb-2 text-xs font-semibold text-slate-700">
                  Derniers paiements
                </div>
                {invoices
                  .filter((inv) => inv.patientId === selectedPatient.id)
                  .slice(0, 3)
                  .map((inv) => (
                    <div
                      key={inv.id}
                      className="flex items-center justify-between py-1 text-xs text-slate-600"
                    >
                      <span>
                        {formatDateFR(inv.date)} · {inv.label}
                      </span>
                      <span className="font-semibold text-slate-900 tabular-nums">
                        {formatDZD(inv.paidDzd)}
                      </span>
                    </div>
                  ))}
              </div>
            )}
          </aside>
        )}
      </div>

      {/* Create / Edit Patient Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4">
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="patient-modal-title"
            className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-xl border border-slate-200 bg-white p-6 shadow-xl"
          >
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2">
                <FilePlus2 className="h-5 w-5 text-[#B01C82]" />
                <h2 id="patient-modal-title" className="text-base font-bold text-slate-900">
                  {editingPatient ? 'Modifier la fiche patiente' : 'Nouvelle patiente'}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                aria-label="Fermer"
                className="rounded-md p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="mt-4 space-y-4 text-sm">
              {formError && (
                <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
                  {formError}
                </div>
              )}

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <label className="block">
                  <span className="text-xs font-medium text-slate-700">Nom *</span>
                  <input
                    type="text"
                    required
                    value={formState.lastName}
                    onChange={(e) => setFormState({ ...formState, lastName: e.target.value })}
                    placeholder="Ex : MANSOURI"
                    className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-[#1D6FD8] focus:outline-none"
                  />
                </label>
                <label className="block">
                  <span className="text-xs font-medium text-slate-700">Prénom *</span>
                  <input
                    type="text"
                    required
                    value={formState.firstName}
                    onChange={(e) => setFormState({ ...formState, firstName: e.target.value })}
                    placeholder="Ex : Lina"
                    className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-[#1D6FD8] focus:outline-none"
                  />
                </label>
                <label className="block">
                  <span className="text-xs font-medium text-slate-700">Date de naissance *</span>
                  <input
                    type="date"
                    required
                    value={formState.dateOfBirth}
                    onChange={(e) => setFormState({ ...formState, dateOfBirth: e.target.value })}
                    className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-[#1D6FD8] focus:outline-none"
                  />
                </label>
                <label className="block">
                  <span className="text-xs font-medium text-slate-700">Téléphone *</span>
                  <input
                    type="text"
                    required
                    value={formState.phone}
                    onChange={(e) => setFormState({ ...formState, phone: e.target.value })}
                    placeholder="0555 00 00 00"
                    className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-[#1D6FD8] focus:outline-none"
                  />
                </label>
                <label className="block sm:col-span-2">
                  <span className="text-xs font-medium text-slate-700">Adresse</span>
                  <input
                    type="text"
                    value={formState.address}
                    onChange={(e) => setFormState({ ...formState, address: e.target.value })}
                    placeholder="Commune, Wilaya"
                    className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-[#1D6FD8] focus:outline-none"
                  />
                </label>
              </div>

              {permissions.canViewMedical && (
                <div className="grid grid-cols-1 gap-3 border-t border-slate-100 pt-4 sm:grid-cols-3">
                  <label className="block">
                    <span className="text-xs font-medium text-slate-700">Groupe sanguin</span>
                    <select
                      value={formState.bloodGroup}
                      onChange={(e) => setFormState({ ...formState, bloodGroup: e.target.value })}
                      className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-[#1D6FD8] focus:outline-none"
                    >
                      {['O+', 'O-', 'A+', 'A-', 'B+', 'B-', 'AB+', 'AB-'].map((g) => (
                        <option key={g} value={g}>
                          {g}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="block">
                    <span className="text-xs font-medium text-slate-700">Gestité (G)</span>
                    <input
                      type="number"
                      min={0}
                      value={formState.gravidity}
                      onChange={(e) =>
                        setFormState({ ...formState, gravidity: Number(e.target.value) })
                      }
                      className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-[#1D6FD8] focus:outline-none"
                    />
                  </label>
                  <label className="block">
                    <span className="text-xs font-medium text-slate-700">Parité (P)</span>
                    <input
                      type="number"
                      min={0}
                      value={formState.parity}
                      onChange={(e) =>
                        setFormState({ ...formState, parity: Number(e.target.value) })
                      }
                      className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-[#1D6FD8] focus:outline-none"
                    />
                  </label>
                  <label className="block sm:col-span-3">
                    <span className="text-xs font-medium text-slate-700">Allergies</span>
                    <input
                      type="text"
                      value={formState.allergies}
                      onChange={(e) => setFormState({ ...formState, allergies: e.target.value })}
                      className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-[#1D6FD8] focus:outline-none"
                    />
                  </label>
                  <label className="block sm:col-span-3">
                    <span className="text-xs font-medium text-slate-700">
                      Antécédents obstétricaux
                    </span>
                    <textarea
                      rows={2}
                      value={formState.obstetricHistory}
                      onChange={(e) =>
                        setFormState({ ...formState, obstetricHistory: e.target.value })
                      }
                      className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-[#1D6FD8] focus:outline-none"
                    />
                  </label>
                </div>
              )}

              <div className="flex justify-end gap-2 border-t border-slate-100 pt-4">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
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
