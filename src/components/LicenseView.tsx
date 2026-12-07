import React, { useState } from 'react';
import { CheckCircle2, Download, ShieldCheck, Sparkles } from 'lucide-react';
import { getAuthToken } from '../api/client';
import type { ClinicSettings } from '../types/clinic';
import { diffDaysISO, formatDateFR, formatDateISO } from '../utils/obstetrics';

interface LicenseViewProps {
  settings: ClinicSettings;
  onUpdateAccount: (payload: Partial<ClinicSettings>) => Promise<void>;
  onActivateLicense: (plan?: string) => Promise<void>;
}

export function LicenseView({
  settings,
  onUpdateAccount,
  onActivateLicense,
}: LicenseViewProps) {
  const [form, setForm] = useState({
    clinicName: settings.clinicName,
    doctorName: settings.doctorName,
    accountEmail: settings.accountEmail,
    phone: settings.phone,
    address: settings.address,
    orderNumber: settings.orderNumber,
  });
  const [savingAccount, setSavingAccount] = useState(false);
  const [activating, setActivating] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);

  const daysUsed = Math.max(0, diffDaysISO(settings.trialStartedAt, formatDateISO(new Date())));
  const daysLeft = Math.max(0, settings.trialDaysTotal - daysUsed);

  const handleSaveAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingAccount(true);
    setSavedNotice(false);
    try {
      await onUpdateAccount(form);
      setSavedNotice(true);
    } finally {
      setSavingAccount(false);
    }
  };

  const handleActivate = async () => {
    setActivating(true);
    try {
      await onActivateLicense('Licence Cabinet Complète (Annuelle)');
    } finally {
      setActivating(false);
    }
  };

  const handleBackupDownload = async () => {
    const token = getAuthToken();
    const res = await fetch('/api/backup', {
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    });
    if (!res.ok) return;
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `gynecomanager-sauvegarde-${formatDateISO(new Date())}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="mx-auto max-w-[1180px] space-y-6">
      <div>
        <h1 className="text-xl font-bold text-slate-900">Compte, licence et sauvegarde</h1>
        <p className="text-xs text-slate-500">
          Vos données médicales restent chez vous ; seule la validité de votre licence est vérifiée
          en ligne, sans clé à recopier.
        </p>
      </div>

      {/* License Verification Card */}
      <section className="rounded-xl border border-slate-200 bg-white p-6">
        <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div className="flex items-start gap-3.5">
            <div
              className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${
                settings.licenseStatus === 'active'
                  ? 'bg-emerald-50 text-emerald-600'
                  : 'bg-[#FDF2F8] text-[#B01C82]'
              }`}
            >
              {settings.licenseStatus === 'active' ? (
                <CheckCircle2 className="h-6 w-6" />
              ) : (
                <Sparkles className="h-6 w-6" />
              )}
            </div>
            <div>
              <div className="text-base font-bold text-slate-900">
                {settings.licenseStatus === 'active'
                  ? 'Licence vérifiée et active'
                  : `Période d'essai gratuit — ${daysLeft} jour(s) restant(s)`}
              </div>
              <p className="mt-0.5 text-xs text-slate-600">
                {settings.licenseStatus === 'active'
                  ? `${settings.licensePlan} · Identifiant ${settings.licenseId || 'Vérifié'} · Débloquée automatiquement pour ${settings.accountEmail}`
                  : `Compte associé : ${settings.accountEmail} · Essai démarré le ${formatDateFR(
                      settings.trialStartedAt
                    )}. Activez votre licence en un clic : le logiciel se débloque tout seul, sans clé à recopier.`}
              </p>
            </div>
          </div>

          {settings.licenseStatus !== 'active' && (
            <button
              type="button"
              disabled={activating}
              onClick={handleActivate}
              className="inline-flex items-center justify-center gap-2 rounded-lg bg-[#B01C82] px-5 py-2.5 text-xs font-semibold text-white transition-colors hover:bg-[#93146B] disabled:opacity-60 whitespace-nowrap"
            >
              <ShieldCheck className="h-4 w-4" />
              {activating ? 'Vérification en ligne...' : 'Activer ma licence'}
            </button>
          )}
        </div>
      </section>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 items-start">
        {/* Account & Clinic Profile Form */}
        <form
          onSubmit={handleSaveAccount}
          className="lg:col-span-8 rounded-xl border border-slate-200 bg-white p-6 space-y-4"
        >
          <h2 className="text-sm font-bold text-slate-900">Compte et identité du cabinet</h2>

          {savedNotice && (
            <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-medium text-emerald-800">
              Informations du cabinet enregistrées.
            </div>
          )}

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 text-sm">
            <label className="block">
              <span className="text-xs font-medium text-slate-700">Nom du cabinet</span>
              <input
                type="text"
                value={form.clinicName}
                onChange={(e) => setForm({ ...form, clinicName: e.target.value })}
                className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-[#1D6FD8] focus:outline-none"
              />
            </label>
            <label className="block">
              <span className="text-xs font-medium text-slate-700">Médecin titulaire</span>
              <input
                type="text"
                value={form.doctorName}
                onChange={(e) => setForm({ ...form, doctorName: e.target.value })}
                className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-[#1D6FD8] focus:outline-none"
              />
            </label>
            <label className="block">
              <span className="text-xs font-medium text-slate-700">
                E-mail du compte GynécoManager
              </span>
              <input
                type="email"
                value={form.accountEmail}
                onChange={(e) => setForm({ ...form, accountEmail: e.target.value })}
                className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-[#1D6FD8] focus:outline-none"
              />
            </label>
            <label className="block">
              <span className="text-xs font-medium text-slate-700">Téléphone du cabinet</span>
              <input
                type="text"
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
                className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-[#1D6FD8] focus:outline-none"
              />
            </label>
            <label className="block">
              <span className="text-xs font-medium text-slate-700">Adresse (en-tête ordonnances)</span>
              <input
                type="text"
                value={form.address}
                onChange={(e) => setForm({ ...form, address: e.target.value })}
                className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-[#1D6FD8] focus:outline-none"
              />
            </label>
            <label className="block">
              <span className="text-xs font-medium text-slate-700">N° Ordre</span>
              <input
                type="text"
                value={form.orderNumber}
                onChange={(e) => setForm({ ...form, orderNumber: e.target.value })}
                className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-[#1D6FD8] focus:outline-none"
              />
            </label>
          </div>

          <div className="flex justify-end pt-2">
            <button
              type="submit"
              disabled={savingAccount}
              className="rounded-lg bg-[#1D6FD8] px-4 py-2 text-xs font-semibold text-white hover:bg-[#175BB3]"
            >
              {savingAccount ? 'Enregistrement...' : 'Enregistrer les paramètres'}
            </button>
          </div>
        </form>

        {/* Local Backup Card */}
        <section className="lg:col-span-4 rounded-xl border border-slate-200 bg-white p-6 space-y-3">
          <h2 className="text-sm font-bold text-slate-900">Sauvegarde locale</h2>
          <p className="text-xs leading-relaxed text-slate-600">
            Exportez l'ensemble des dossiers patientes, grossesses, échographies, ordonnances et
            factures au format JSON pour archivage sur votre poste ou disque externe.
          </p>
          <button
            type="button"
            onClick={handleBackupDownload}
            className="inline-flex w-full items-center justify-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-xs font-semibold text-slate-800 hover:bg-slate-50"
          >
            <Download className="h-4 w-4 text-slate-600" />
            Télécharger une sauvegarde
          </button>
        </section>
      </div>
    </div>
  );
}
