import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  FileText,
  Plus,
  Printer,
  Trash2,
  X,
} from 'lucide-react';
import type {
  ClinicSettings,
  MedicalCertificate,
  MedicationCatalogItem,
  Patient,
  Pregnancy,
  Prescription,
  PrescriptionLine,
  RolePermissions,
} from '../types/clinic';
import {
  calculateAge,
  calculatePregnancyDates,
  checkDrugSafety,
  formatDateFR,
  formatDateISO,
  MEDICATION_CATALOG,
} from '../utils/obstetrics';

interface PrescriptionsViewProps {
  prescriptions: Prescription[];
  certificates: MedicalCertificate[];
  patients: Patient[];
  pregnancies: Pregnancy[];
  settings: ClinicSettings;
  permissions: RolePermissions;
  onCreatePrescription: (payload: Record<string, unknown>) => Promise<Prescription>;
  onCreateCertificate: (payload: Record<string, unknown>) => Promise<MedicalCertificate>;
}

export function PrescriptionsView({
  prescriptions,
  certificates,
  patients,
  pregnancies,
  settings,
  permissions,
  onCreatePrescription,
  onCreateCertificate,
}: PrescriptionsViewProps) {
  const todayIso = formatDateISO(new Date());
  const patientMap = new Map(patients.map((p) => [p.id, p]));
  const [tab, setTab] = useState<'ordonnances' | 'certificats'>('ordonnances');

  // New Prescription Modal State (matches 00:46-00:52)
  const [rxModalOpen, setRxModalOpen] = useState(false);
  const [rxPatientId, setRxPatientId] = useState(patients[0]?.id || '');
  const [medSearch, setMedSearch] = useState('');
  const [lines, setLines] = useState<PrescriptionLine[]>([]);
  const [recommendations, setRecommendations] = useState('');
  const [rxError, setRxError] = useState<string | null>(null);
  const [savingRx, setSavingRx] = useState(false);

  // Print Preview State
  const [previewRx, setPreviewRx] = useState<Prescription | null>(null);
  const [previewCert, setPreviewCert] = useState<MedicalCertificate | null>(null);

  // New Certificate Modal State
  const [certModalOpen, setCertModalOpen] = useState(false);
  const [certForm, setCertForm] = useState({
    patientId: patients[0]?.id || '',
    type: 'Certificat de grossesse' as MedicalCertificate['type'],
    title: 'CERTIFICAT MÉDICAL DE GROSSESSE',
    content: '',
  });

  const activePregForRxPatient = useMemo(
    () => pregnancies.find((g) => g.patientId === rxPatientId && g.status === 'En cours'),
    [pregnancies, rxPatientId]
  );

  const rxGestationalWeeks = useMemo(() => {
    if (!activePregForRxPatient) return null;
    return calculatePregnancyDates(
      activePregForRxPatient.ddrCorrected || activePregForRxPatient.ddrDeclared,
      todayIso
    ).gestationalWeeks;
  }, [activePregForRxPatient, todayIso]);

  const matchingMeds = useMemo(() => {
    const q = medSearch.trim().toLowerCase();
    if (!q) return [];
    return MEDICATION_CATALOG.filter(
      (m) => m.name.toLowerCase().includes(q) || m.form.toLowerCase().includes(q)
    );
  }, [medSearch]);

  const addCatalogMedication = (med: MedicationCatalogItem) => {
    const warning = checkDrugSafety(med, rxGestationalWeeks);
    setLines((prev) => [
      ...prev,
      {
        id: `line-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        medicationName: `${med.name} — ${med.form}`,
        form: med.form,
        dosage: med.defaultDosage,
        posology: med.defaultPosology,
        duration: med.defaultDuration,
        quantity: med.defaultQuantity,
        warning,
      },
    ]);
    setMedSearch('');
  };

  const addCustomMedication = () => {
    const name = medSearch.trim() || 'Médicament';
    setLines((prev) => [
      ...prev,
      {
        id: `line-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        medicationName: name,
        form: 'Comprimé',
        dosage: '500 mg',
        posology: '1 prise par jour',
        duration: '7 jours',
        quantity: '1 boîte',
      },
    ]);
    setMedSearch('');
  };

  const handleChangePatient = (newPatId: string) => {
    setRxPatientId(newPatId);
    const preg = pregnancies.find((g) => g.patientId === newPatId && g.status === 'En cours');
    const weeks = preg
      ? calculatePregnancyDates(preg.ddrCorrected || preg.ddrDeclared, todayIso).gestationalWeeks
      : null;
    setLines((prev) =>
      prev.map((line) => {
        const med = MEDICATION_CATALOG.find((m) =>
          line.medicationName.toLowerCase().startsWith(m.name.toLowerCase())
        );
        return {
          ...line,
          warning: med ? checkDrugSafety(med, weeks) : undefined,
        };
      })
    );
  };

  const handleSaveRx = async (andPrint: boolean) => {
    if (!rxPatientId || lines.length === 0) {
      setRxError('Ajoutez au moins un médicament avant d’enregistrer.');
      return;
    }
    setSavingRx(true);
    setRxError(null);
    try {
      const created = await onCreatePrescription({
        patientId: rxPatientId,
        lines,
        recommendations,
      });
      setRxModalOpen(false);
      setLines([]);
      setRecommendations('');
      if (andPrint) {
        setPreviewRx(created);
      }
    } catch (err) {
      setRxError((err as Error).message);
    } finally {
      setSavingRx(false);
    }
  };

  const handleSaveCert = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!certForm.patientId || !certForm.content.trim()) return;
    const created = await onCreateCertificate(certForm);
    setCertModalOpen(false);
    setPreviewCert(created);
  };

  const openCertModalWithTemplate = () => {
    const p = patients[0];
    const preg = p
      ? pregnancies.find((g) => g.patientId === p.id && g.status === 'En cours')
      : undefined;
    const dpa = preg
      ? formatDateFR(
          calculatePregnancyDates(preg.ddrCorrected || preg.ddrDeclared, todayIso).dpaIso
        )
      : '—';
    setCertForm({
      patientId: p?.id || '',
      type: 'Certificat de grossesse',
      title: 'CERTIFICAT MÉDICAL DE GROSSESSE',
      content: p
        ? `Je soussignée, ${settings.doctorName}, spécialiste en ${settings.specialty}, certifie que Mme ${p.lastName} ${p.firstName} présente une grossesse évolutive dont le terme prévu est le ${dpa}.`
        : '',
    });
    setCertModalOpen(true);
  };

  return (
    <div className="mx-auto max-w-[1180px] space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl font-bold text-slate-900">Ordonnances et documents</h1>
          <p className="text-xs text-slate-500">
            Prescriptions avec alerte automatique de contre-indication grossesse et certificats
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {permissions.canPrescribe && (
            <button
              type="button"
              onClick={() => {
                setLines([]);
                setRecommendations('');
                setRxError(null);
                setRxModalOpen(true);
              }}
              className="inline-flex items-center gap-2 rounded-lg bg-[#1D6FD8] px-4 py-2 text-xs font-semibold text-white hover:bg-[#175BB3] whitespace-nowrap"
            >
              <Plus className="h-4 w-4" />
              Nouvelle ordonnance
            </button>
          )}
          <button
            type="button"
            onClick={openCertModalWithTemplate}
            className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap"
          >
            <FileText className="h-4 w-4 text-slate-500" />
            Nouveau certificat
          </button>
        </div>
      </div>

      {/* Tabs */}
      <div className="inline-flex items-center gap-1 rounded-lg bg-slate-100 p-1">
        <button
          type="button"
          onClick={() => setTab('ordonnances')}
          className={`rounded-md px-3.5 py-1.5 text-xs font-medium transition-colors ${
            tab === 'ordonnances'
              ? 'bg-white text-slate-900 shadow-xs'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          Ordonnances ({prescriptions.length})
        </button>
        <button
          type="button"
          onClick={() => setTab('certificats')}
          className={`rounded-md px-3.5 py-1.5 text-xs font-medium transition-colors ${
            tab === 'certificats'
              ? 'bg-white text-slate-900 shadow-xs'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          Certificats médicaux ({certificates.length})
        </button>
      </div>

      {/* Prescriptions List */}
      {tab === 'ordonnances' && (
        <section className="rounded-xl border border-slate-200 bg-white divide-y divide-slate-100">
          {prescriptions.length === 0 ? (
            <div className="px-5 py-10 text-center text-sm text-slate-500">
              Aucune ordonnance enregistrée.
            </div>
          ) : (
            prescriptions.map((rx) => {
              const p = patientMap.get(rx.patientId);
              return (
                <div
                  key={rx.id}
                  className="flex flex-wrap items-center justify-between gap-3 px-5 py-4"
                >
                  <div>
                    <div className="text-sm font-bold text-slate-900">
                      {p ? `Mme ${p.lastName} ${p.firstName}` : 'Patiente'}
                    </div>
                    <div className="text-xs text-slate-500 tabular-nums">
                      {formatDateFR(rx.date)} · {rx.lines.length} médicament(s) ·{' '}
                      {rx.lines.map((l) => l.medicationName.split(' — ')[0]).join(', ')}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setPreviewRx(rx)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                  >
                    <Printer className="h-3.5 w-3.5" />
                    Aperçu / Imprimer
                  </button>
                </div>
              );
            })
          )}
        </section>
      )}

      {/* Certificates List */}
      {tab === 'certificats' && (
        <section className="rounded-xl border border-slate-200 bg-white divide-y divide-slate-100">
          {certificates.length === 0 ? (
            <div className="px-5 py-10 text-center text-sm text-slate-500">
              Aucun certificat enregistré.
            </div>
          ) : (
            certificates.map((cert) => {
              const p = patientMap.get(cert.patientId);
              return (
                <div
                  key={cert.id}
                  className="flex flex-wrap items-center justify-between gap-3 px-5 py-4"
                >
                  <div>
                    <div className="text-sm font-bold text-slate-900">
                      {cert.type} — {p ? `Mme ${p.lastName} ${p.firstName}` : 'Patiente'}
                    </div>
                    <div className="text-xs text-slate-500 tabular-nums">
                      Établi le {formatDateFR(cert.date)}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setPreviewCert(cert)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                  >
                    <Printer className="h-3.5 w-3.5" />
                    Aperçu / Imprimer
                  </button>
                </div>
              );
            })
          )}
        </section>
      )}

      {/* Nouvelle ordonnance Modal (matches 00:46-00:51) */}
      {rxModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4">
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="new-rx-title"
            className="max-h-[92vh] w-full max-w-3xl overflow-y-auto rounded-xl border border-slate-200 bg-white p-6 shadow-xl space-y-4"
          >
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h2 id="new-rx-title" className="text-base font-bold text-slate-900">
                Nouvelle ordonnance
              </h2>
              <button
                type="button"
                onClick={() => setRxModalOpen(false)}
                aria-label="Fermer"
                className="rounded-md p-1 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {rxError && (
              <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
                {rxError}
              </div>
            )}

            <div>
              <label className="block">
                <span className="text-xs font-medium text-slate-700">Patiente *</span>
                <select
                  value={rxPatientId}
                  onChange={(e) => handleChangePatient(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-[#1D6FD8] focus:outline-none"
                >
                  {patients.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.lastName} {p.firstName}
                    </option>
                  ))}
                </select>
              </label>
              {rxGestationalWeeks !== null && (
                <p className="mt-1 text-xs font-medium text-[#B01C82]">
                  Grossesse en cours ({rxGestationalWeeks} SA) — vérification automatique des
                  contre-indications activée
                </p>
              )}
            </div>

            {/* Medication Lines */}
            {lines.length > 0 && (
              <div className="space-y-3">
                {lines.map((line, idx) => (
                  <div
                    key={line.id}
                    className="rounded-lg border border-slate-200 bg-slate-50/50 p-3 space-y-2"
                  >
                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-12 items-end">
                      <div className="sm:col-span-4">
                        <span className="text-[11px] text-slate-500">
                          {idx + 1}. Médicament
                        </span>
                        <input
                          type="text"
                          value={line.medicationName}
                          onChange={(e) =>
                            setLines((prev) =>
                              prev.map((item) =>
                                item.id === line.id
                                  ? { ...item, medicationName: e.target.value }
                                  : item
                              )
                            )
                          }
                          className="mt-0.5 w-full rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-900"
                        />
                      </div>
                      <div className="sm:col-span-2">
                        <span className="text-[11px] text-slate-500">Dosage</span>
                        <input
                          type="text"
                          value={line.dosage}
                          onChange={(e) =>
                            setLines((prev) =>
                              prev.map((item) =>
                                item.id === line.id ? { ...item, dosage: e.target.value } : item
                              )
                            )
                          }
                          className="mt-0.5 w-full rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs"
                        />
                      </div>
                      <div className="sm:col-span-3">
                        <span className="text-[11px] text-slate-500">Posologie</span>
                        <input
                          type="text"
                          value={line.posology}
                          onChange={(e) =>
                            setLines((prev) =>
                              prev.map((item) =>
                                item.id === line.id ? { ...item, posology: e.target.value } : item
                              )
                            )
                          }
                          className="mt-0.5 w-full rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs"
                        />
                      </div>
                      <div className="sm:col-span-1">
                        <span className="text-[11px] text-slate-500">Durée</span>
                        <input
                          type="text"
                          value={line.duration}
                          onChange={(e) =>
                            setLines((prev) =>
                              prev.map((item) =>
                                item.id === line.id ? { ...item, duration: e.target.value } : item
                              )
                            )
                          }
                          className="mt-0.5 w-full rounded-md border border-slate-200 bg-white px-2 py-1.5 text-xs"
                        />
                      </div>
                      <div className="sm:col-span-1">
                        <span className="text-[11px] text-slate-500">Quantité</span>
                        <input
                          type="text"
                          value={line.quantity}
                          onChange={(e) =>
                            setLines((prev) =>
                              prev.map((item) =>
                                item.id === line.id ? { ...item, quantity: e.target.value } : item
                              )
                            )
                          }
                          className="mt-0.5 w-full rounded-md border border-slate-200 bg-white px-2 py-1.5 text-xs"
                        />
                      </div>
                      <div className="sm:col-span-1 flex justify-end">
                        <button
                          type="button"
                          onClick={() =>
                            setLines((prev) => prev.filter((item) => item.id !== line.id))
                          }
                          aria-label={`Retirer ${line.medicationName}`}
                          title="Retirer"
                          className="rounded-md p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-600"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </div>

                    {/* Pregnancy Contraindication Alert (matches 00:48) */}
                    {line.warning && (
                      <div className="flex items-center gap-2 rounded-md border border-red-200 bg-red-50 px-3 py-1.5 text-xs font-medium text-red-700">
                        <AlertTriangle className="h-4 w-4 shrink-0 text-red-600" />
                        <span>{line.warning}</span>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}

            {/* Medication Autocomplete Input */}
            <div className="relative">
              <div className="flex gap-2">
                <input
                  type="text"
                  value={medSearch}
                  onChange={(e) => setMedSearch(e.target.value)}
                  placeholder="Ajouter un médicament (ex : amox, paracé, ibu...)"
                  aria-label="Rechercher un médicament"
                  className="flex-1 rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-[#1D6FD8] focus:outline-none"
                />
                <button
                  type="button"
                  onClick={addCustomMedication}
                  className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap"
                >
                  + Ajouter hors base
                </button>
              </div>

              {matchingMeds.length > 0 && (
                <div className="mt-1 max-h-48 overflow-y-auto rounded-lg border border-slate-200 bg-white shadow-lg divide-y divide-slate-100">
                  {matchingMeds.map((med) => (
                    <button
                      key={med.id}
                      type="button"
                      onClick={() => addCatalogMedication(med)}
                      className="block w-full px-3.5 py-2.5 text-left hover:bg-slate-50"
                    >
                      <div className="text-xs font-semibold text-slate-900">
                        {med.name} — {med.form}
                      </div>
                      <div className="text-[11px] text-slate-500">
                        {med.defaultDosage} · {med.defaultPosology}, {med.defaultDuration}
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </div>

            <label className="block">
              <span className="text-xs font-medium text-slate-700">Recommandations</span>
              <textarea
                rows={2}
                value={recommendations}
                onChange={(e) => setRecommendations(e.target.value)}
                placeholder="Consignes hygiéno-diététiques ou suivi..."
                className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-[#1D6FD8] focus:outline-none"
              />
            </label>

            <div className="flex flex-wrap justify-end gap-2 border-t border-slate-100 pt-4">
              <button
                type="button"
                onClick={() => setRxModalOpen(false)}
                className="rounded-lg border border-slate-200 px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
              >
                Annuler
              </button>
              <button
                type="button"
                disabled={savingRx}
                onClick={() => handleSaveRx(false)}
                className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50"
              >
                Enregistrer
              </button>
              <button
                type="button"
                disabled={savingRx}
                onClick={() => handleSaveRx(true)}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#1D6FD8] px-4 py-2 text-xs font-semibold text-white hover:bg-[#175BB3]"
              >
                <Printer className="h-3.5 w-3.5" />
                Enregistrer et imprimer
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Print-Ready Ordonnance Preview Modal (matches 00:52) */}
      {previewRx && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="rx-print-title"
            className="w-full max-w-2xl rounded-xl border border-slate-200 bg-white p-8 shadow-xl space-y-6"
          >
            <div className="flex items-start justify-between border-b-2 border-[#B01C82]/70 pb-4">
              <div>
                <div className="text-base font-bold text-slate-900">{rxModalHeader(settings, previewRx)}</div>
                <div className="text-xs text-slate-600">{settings.specialty}</div>
                <div className="text-xs text-slate-500">N° Ordre : {settings.orderNumber}</div>
              </div>
              <div className="text-right">
                <div className="text-sm font-bold text-slate-900">{settings.clinicName}</div>
                <div className="text-xs text-slate-600">{settings.address}</div>
                <div className="text-xs text-slate-500 tabular-nums">Tél. : {settings.phone}</div>
              </div>
            </div>

            <div className="text-center">
              <h2
                id="rx-print-title"
                className="text-lg font-semibold tracking-[0.28em] text-slate-900"
              >
                ORDONNANCE
              </h2>
            </div>

            {(() => {
              const pat = patientMap.get(previewRx.patientId);
              return (
                <div className="flex flex-wrap justify-between gap-4 text-xs">
                  <div>
                    <div className="font-bold text-slate-900 text-[13px]">
                      Patiente : {pat ? `Mme ${pat.lastName} ${pat.firstName}` : 'Patiente'}
                    </div>
                    {pat && (
                      <div className="mt-0.5 text-slate-600 tabular-nums">
                        Née le {formatDateFR(pat.dateOfBirth)} (
                        {calculateAge(pat.dateOfBirth, todayIso)} ans)
                      </div>
                    )}
                  </div>
                  <div className="text-right text-slate-600 tabular-nums">
                    <div>
                      {settings.city}, le {formatDateFR(previewRx.date)}
                    </div>
                    {pat && <div>Dossier {pat.dossierNumber}</div>}
                  </div>
                </div>
              );
            })()}

            <ol className="space-y-4 border-t border-b border-slate-100 py-5 text-sm">
              {previewRx.lines.map((l, idx) => (
                <li key={l.id}>
                  <div className="font-bold text-slate-900">
                    {idx + 1}. {l.medicationName.split(' — ')[0]} {l.dosage} ({l.form})
                  </div>
                  <div className="mt-0.5 pl-4 text-xs text-slate-700">
                    {l.posology} — pendant {l.duration}
                  </div>
                  <div className="pl-4 text-xs font-medium text-slate-600">
                    QSP : {l.quantity}
                  </div>
                </li>
              ))}
            </ol>

            {previewRx.recommendations && (
              <div className="text-xs text-slate-700">
                <span className="font-semibold">Recommandations : </span>
                {previewRx.recommendations}
              </div>
            )}

            <div className="flex justify-end gap-2 pt-2 no-print">
              <button
                type="button"
                onClick={() => setPreviewRx(null)}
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

      {/* New Certificate Modal */}
      {certModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4">
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="new-cert-title"
            className="w-full max-w-lg rounded-xl border border-slate-200 bg-white p-6 shadow-xl"
          >
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h2 id="new-cert-title" className="text-base font-bold text-slate-900">
                Établir un certificat médical
              </h2>
              <button
                type="button"
                onClick={() => setCertModalOpen(false)}
                aria-label="Fermer"
                className="rounded-md p-1 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <form onSubmit={handleSaveCert} className="mt-4 space-y-3 text-sm">
              <label className="block">
                <span className="text-xs font-medium text-slate-700">Patiente</span>
                <select
                  value={certForm.patientId}
                  onChange={(e) => setCertForm({ ...certForm, patientId: e.target.value })}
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
                <span className="text-xs font-medium text-slate-700">Type de certificat</span>
                <select
                  value={certForm.type}
                  onChange={(e) =>
                    setCertForm({
                      ...certForm,
                      type: e.target.value as MedicalCertificate['type'],
                      title: e.target.value.toUpperCase(),
                    })
                  }
                  className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
                >
                  <option value="Certificat de grossesse">Certificat de grossesse</option>
                  <option value="Arrêt de travail / Repos prénatal">
                    Arrêt de travail / Repos prénatal
                  </option>
                  <option value="Certificat de consultation">Certificat de consultation</option>
                  <option value="Certificat médical descriptif">
                    Certificat médical descriptif
                  </option>
                </select>
              </label>
              <label className="block">
                <span className="text-xs font-medium text-slate-700">Rédaction</span>
                <textarea
                  rows={4}
                  required
                  value={certForm.content}
                  onChange={(e) => setCertForm({ ...certForm, content: e.target.value })}
                  className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
                />
              </label>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setCertModalOpen(false)}
                  className="rounded-lg border border-slate-200 px-4 py-2 text-xs font-medium text-slate-700"
                >
                  Annuler
                </button>
                <button
                  type="submit"
                  className="rounded-lg bg-[#1D6FD8] px-4 py-2 text-xs font-semibold text-white"
                >
                  Enregistrer et aperçu
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Printable Certificate Preview */}
      {previewCert && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div
            role="dialog"
            aria-modal="true"
            className="w-full max-w-2xl rounded-xl border border-slate-200 bg-white p-8 shadow-xl space-y-6"
          >
            <div className="flex items-start justify-between border-b-2 border-[#B01C82]/70 pb-4">
              <div>
                <div className="text-base font-bold text-slate-900">{previewCert.practitionerName}</div>
                <div className="text-xs text-slate-600">{settings.specialty}</div>
                <div className="text-xs text-slate-500">N° Ordre : {settings.orderNumber}</div>
              </div>
              <div className="text-right">
                <div className="text-sm font-bold text-slate-900">{settings.clinicName}</div>
                <div className="text-xs text-slate-600">{settings.address}</div>
                <div className="text-xs text-slate-500">Tél. : {settings.phone}</div>
              </div>
            </div>
            <h2 className="text-center text-base font-bold tracking-wider text-slate-900">
              {previewCert.title}
            </h2>
            <p className="text-sm leading-relaxed text-slate-800">{previewCert.content}</p>
            <div className="text-right text-xs text-slate-600 tabular-nums">
              {settings.city}, le {formatDateFR(previewCert.date)}
            </div>
            <div className="flex justify-end gap-2 no-print">
              <button
                type="button"
                onClick={() => setPreviewCert(null)}
                className="rounded-lg border border-slate-200 px-4 py-2 text-xs font-medium text-slate-700"
              >
                Fermer
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#1D6FD8] px-4 py-2 text-xs font-semibold text-white"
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

function rxModalHeader(settings: ClinicSettings, rx: Prescription) {
  return rx.practitionerName || settings.doctorName;
}
