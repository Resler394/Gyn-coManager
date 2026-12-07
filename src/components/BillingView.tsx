import React, { useMemo, useState } from 'react';
import { CreditCard, Plus, Printer, X } from 'lucide-react';
import type { ClinicSettings, Invoice, Patient, PaymentMethod } from '../types/clinic';
import { formatDateFR, formatDZD } from '../utils/obstetrics';

interface BillingViewProps {
  invoices: Invoice[];
  patients: Patient[];
  settings: ClinicSettings;
  onCreateInvoice: (payload: Record<string, unknown>) => Promise<Invoice>;
  onPayInvoice: (id: string, amountDzd: number, paymentMethod: string) => Promise<void>;
  onCancelInvoice: (id: string) => Promise<void>;
}

const PRESTATIONS = [
  { label: 'Consultation prénatale', category: 'Consultation', tariff: 2500 },
  { label: 'Consultation gynécologique', category: 'Consultation', tariff: 2000 },
  { label: 'Échographie obstétricale', category: 'Échographie', tariff: 3500 },
  { label: 'Échographie morphologique', category: 'Échographie', tariff: 4500 },
  { label: 'Suivi grossesse + Échographie', category: 'Suivi', tariff: 5000 },
  { label: 'Frottis cervico-utérin', category: 'Acte', tariff: 3000 },
] as const;

export function BillingView({
  invoices,
  patients,
  settings,
  onCreateInvoice,
  onPayInvoice,
  onCancelInvoice,
}: BillingViewProps) {
  const patientMap = new Map(patients.map((p) => [p.id, p]));
  const [filter, setFilter] = useState<'all' | Invoice['status']>('all');
  const [modalOpen, setModalOpen] = useState(false);
  const [receiptInvoice, setReceiptInvoice] = useState<Invoice | null>(null);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const [form, setForm] = useState({
    patientId: patients[0]?.id || '',
    presetIndex: 0,
    label: 'Consultation prénatale',
    category: 'Consultation' as Invoice['category'],
    tariffDzd: 2500,
    discountDzd: 0,
    paidDzd: 2500,
    paymentMethod: 'Espèces' as PaymentMethod,
  });

  const filtered = useMemo(
    () => invoices.filter((inv) => (filter === 'all' ? true : inv.status === filter)),
    [invoices, filter]
  );

  const netToPay = Math.max(0, form.tariffDzd - form.discountDzd);
  const remaining = Math.max(0, netToPay - form.paidDzd);

  const handlePresetChange = (idx: number) => {
    const preset = PRESTATIONS[idx];
    if (!preset) return;
    setForm((prev) => ({
      ...prev,
      presetIndex: idx,
      label: preset.label,
      category: preset.category,
      tariffDzd: preset.tariff,
      paidDzd: Math.max(0, preset.tariff - prev.discountDzd),
    }));
  };

  const handleSubmit = async (andPrint: boolean) => {
    if (!form.patientId || !form.label.trim() || form.tariffDzd <= 0) {
      setFormError('Veuillez vérifier les champs obligatoires et le tarif.');
      return;
    }
    setSaving(true);
    setFormError(null);
    try {
      const created = await onCreateInvoice({
        patientId: form.patientId,
        label: form.label,
        category: form.category,
        tariffDzd: form.tariffDzd,
        discountDzd: form.discountDzd,
        paidDzd: form.paidDzd,
        paymentMethod: form.paymentMethod,
      });
      setModalOpen(false);
      if (andPrint) {
        setReceiptInvoice(created);
      }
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
          <h1 className="text-xl font-bold text-slate-900">Facturation</h1>
          <p className="text-xs text-slate-500">
            Encaissements en dinars algériens (DA), remises et reçus imprimables
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            setFormError(null);
            setModalOpen(true);
          }}
          className="inline-flex items-center justify-center gap-2 rounded-lg bg-[#1D6FD8] px-4 py-2 text-xs font-semibold text-white hover:bg-[#175BB3] whitespace-nowrap"
        >
          <Plus className="h-4 w-4" />
          Encaisser un paiement
        </button>
      </div>

      {/* Filter Tabs */}
      <div className="inline-flex flex-wrap items-center gap-1 rounded-lg bg-slate-100 p-1">
        {(
          [
            { id: 'all', label: 'Toutes' },
            { id: 'soldee', label: 'Soldées' },
            { id: 'partielle', label: 'Partielles' },
            { id: 'impayee', label: 'Impayées' },
            { id: 'annulee', label: 'Annulées' },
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

      {/* Invoices Table */}
      <section className="rounded-xl border border-slate-200 bg-white overflow-hidden">
        {filtered.length === 0 ? (
          <div className="px-5 py-10 text-center text-sm text-slate-500">
            Aucune facture dans cette catégorie.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-[13px]">
              <thead>
                <tr className="border-b border-slate-100 bg-slate-50/60 text-xs font-medium text-slate-500">
                  <th className="px-5 py-2.5">N° Facture</th>
                  <th className="px-4 py-2.5">Date</th>
                  <th className="px-4 py-2.5">Patiente</th>
                  <th className="px-4 py-2.5">Prestation</th>
                  <th className="px-4 py-2.5">Mode</th>
                  <th className="px-4 py-2.5 text-right">Net</th>
                  <th className="px-4 py-2.5 text-right">Payé</th>
                  <th className="px-4 py-2.5">Statut</th>
                  <th className="px-5 py-2.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filtered.map((inv) => {
                  const p = patientMap.get(inv.patientId);
                  const net = Math.max(0, inv.tariffDzd - inv.discountDzd);
                  const balance = Math.max(0, net - inv.paidDzd);
                  return (
                    <tr key={inv.id} className="hover:bg-slate-50/70">
                      <td className="px-5 py-3 font-mono text-xs text-slate-500 tabular-nums whitespace-nowrap">
                        {inv.number}
                      </td>
                      <td className="px-4 py-3 text-slate-600 tabular-nums whitespace-nowrap">
                        {formatDateFR(inv.date)}
                      </td>
                      <td className="px-4 py-3 font-semibold text-slate-900">
                        {p ? `${p.lastName} ${p.firstName}` : 'Patiente'}
                      </td>
                      <td className="px-4 py-3 text-slate-700">{inv.label}</td>
                      <td className="px-4 py-3 text-slate-600 whitespace-nowrap">
                        {inv.paymentMethod}
                      </td>
                      <td className="px-4 py-3 text-right font-medium text-slate-800 tabular-nums whitespace-nowrap">
                        {formatDZD(net)}
                      </td>
                      <td className="px-4 py-3 text-right font-semibold text-slate-900 tabular-nums whitespace-nowrap">
                        {formatDZD(inv.paidDzd)}
                      </td>
                      <td className="px-4 py-3 text-xs whitespace-nowrap">
                        <span
                          className={`rounded-md px-2 py-0.5 font-medium ${
                            inv.status === 'soldee'
                              ? 'bg-emerald-50 text-emerald-700'
                              : inv.status === 'partielle'
                                ? 'bg-amber-50 text-amber-800'
                                : inv.status === 'annulee'
                                  ? 'bg-slate-100 text-slate-500 line-through'
                                  : 'bg-red-50 text-red-700'
                          }`}
                        >
                          {inv.status === 'soldee'
                            ? 'Soldée'
                            : inv.status === 'partielle'
                              ? 'Partielle'
                              : inv.status === 'annulee'
                                ? 'Annulée'
                                : 'Impayée'}
                        </span>
                      </td>
                      <td className="px-5 py-3 text-right whitespace-nowrap">
                        {balance > 0 && inv.status !== 'annulee' && (
                          <button
                            type="button"
                            onClick={() => onPayInvoice(inv.id, balance, inv.paymentMethod)}
                            className="mr-1 rounded-md bg-blue-50 px-2.5 py-1 text-xs font-medium text-[#1D6FD8] hover:bg-blue-100"
                          >
                            Solder
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => setReceiptInvoice(inv)}
                          className="rounded-md px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100"
                        >
                          Reçu
                        </button>
                        {inv.status !== 'annulee' && (
                          <button
                            type="button"
                            onClick={() => onCancelInvoice(inv.id)}
                            className="ml-1 rounded-md px-2 py-1 text-xs font-medium text-red-600 hover:bg-red-50"
                          >
                            Annuler
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Encaisser un paiement Modal (matches 00:53) */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4">
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="payment-modal-title"
            className="w-full max-w-xl rounded-xl border border-slate-200 bg-white p-6 shadow-xl space-y-4"
          >
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2">
                <CreditCard className="h-5 w-5 text-[#1D6FD8]" />
                <h2 id="payment-modal-title" className="text-base font-bold text-slate-900">
                  Encaisser un paiement
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                aria-label="Fermer"
                className="rounded-md p-1 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {formError && (
              <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
                {formError}
              </div>
            )}

            <div className="space-y-3 text-sm">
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
                <span className="text-xs font-medium text-slate-700">Prestation</span>
                <select
                  value={form.presetIndex}
                  onChange={(e) => handlePresetChange(Number(e.target.value))}
                  className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-[#1D6FD8] focus:outline-none"
                >
                  {PRESTATIONS.map((pr, idx) => (
                    <option key={pr.label} value={idx}>
                      {pr.label} — {formatDZD(pr.tariff)}
                    </option>
                  ))}
                </select>
              </label>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <label className="block">
                  <span className="text-xs font-medium text-slate-700">Libellé</span>
                  <input
                    type="text"
                    value={form.label}
                    onChange={(e) => setForm({ ...form, label: e.target.value })}
                    className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
                  />
                </label>
                <label className="block">
                  <span className="text-xs font-medium text-slate-700">Type</span>
                  <select
                    value={form.category}
                    onChange={(e) =>
                      setForm({ ...form, category: e.target.value as Invoice['category'] })
                    }
                    className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
                  >
                    <option value="Consultation">Consultation</option>
                    <option value="Échographie">Échographie</option>
                    <option value="Suivi">Suivi</option>
                    <option value="Acte">Acte</option>
                  </select>
                </label>
                <label className="block">
                  <span className="text-xs font-medium text-slate-700">Tarif (DA) *</span>
                  <input
                    type="number"
                    min={0}
                    value={form.tariffDzd}
                    onChange={(e) => {
                      const val = Number(e.target.value) || 0;
                      setForm((prev) => ({
                        ...prev,
                        tariffDzd: val,
                        paidDzd: Math.max(0, val - prev.discountDzd),
                      }));
                    }}
                    className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm tabular-nums"
                  />
                </label>
                <label className="block">
                  <span className="text-xs font-medium text-slate-700">Remise (DA)</span>
                  <input
                    type="number"
                    min={0}
                    value={form.discountDzd}
                    onChange={(e) => {
                      const disc = Number(e.target.value) || 0;
                      setForm((prev) => ({
                        ...prev,
                        discountDzd: disc,
                        paidDzd: Math.max(0, prev.tariffDzd - disc),
                      }));
                    }}
                    className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm tabular-nums"
                  />
                </label>
                <label className="block">
                  <span className="text-xs font-medium text-slate-700">Montant versé (DA)</span>
                  <input
                    type="number"
                    min={0}
                    value={form.paidDzd}
                    onChange={(e) =>
                      setForm({ ...form, paidDzd: Number(e.target.value) || 0 })
                    }
                    className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm tabular-nums"
                  />
                </label>
                <label className="block">
                  <span className="text-xs font-medium text-slate-700">Mode de paiement</span>
                  <select
                    value={form.paymentMethod}
                    onChange={(e) =>
                      setForm({ ...form, paymentMethod: e.target.value as PaymentMethod })
                    }
                    className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
                  >
                    <option value="Espèces">Espèces</option>
                    <option value="Carte CIB">Carte CIB</option>
                    <option value="Chèque">Chèque</option>
                    <option value="Virement">Virement</option>
                  </select>
                </label>
              </div>

              <div className="rounded-lg bg-slate-50 px-3.5 py-2.5 text-xs font-medium text-slate-700 tabular-nums">
                Net à payer : <span className="font-bold text-slate-900">{formatDZD(netToPay)}</span>{' '}
                ·{' '}
                {remaining === 0 ? (
                  <span className="text-emerald-700 font-semibold">soldé</span>
                ) : (
                  <span className="text-amber-700 font-semibold">
                    reste à payer : {formatDZD(remaining)}
                  </span>
                )}
              </div>
            </div>

            <div className="flex flex-wrap justify-end gap-2 border-t border-slate-100 pt-4">
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="rounded-lg border border-slate-200 px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
              >
                Annuler
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={() => handleSubmit(true)}
                className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50"
              >
                Enregistrer et imprimer le reçu
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={() => handleSubmit(false)}
                className="rounded-lg bg-[#1D6FD8] px-4 py-2 text-xs font-semibold text-white hover:bg-[#175BB3]"
              >
                Enregistrer
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Printable Receipt Modal */}
      {receiptInvoice && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div
            role="dialog"
            aria-modal="true"
            className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-6 shadow-xl space-y-4"
          >
            <div className="border-b border-slate-200 pb-3 text-center">
              <div className="text-sm font-bold text-slate-900">{settings.clinicName}</div>
              <div className="text-xs text-slate-500">
                {settings.address} · Tél. : {settings.phone}
              </div>
              <div className="mt-2 text-xs font-bold tracking-wider text-slate-800 uppercase">
                Reçu de paiement — {receiptInvoice.number}
              </div>
            </div>

            <div className="space-y-2 text-xs">
              <div className="flex justify-between">
                <span className="text-slate-500">Patiente</span>
                <span className="font-semibold text-slate-900">
                  {(() => {
                    const p = patientMap.get(receiptInvoice.patientId);
                    return p ? `${p.lastName} ${p.firstName}` : 'Patiente';
                  })()}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Date</span>
                <span className="tabular-nums text-slate-800">
                  {formatDateFR(receiptInvoice.date)} à {receiptInvoice.time}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Prestation</span>
                <span className="text-slate-800">{receiptInvoice.label}</span>
              </div>
              <div className="flex justify-between border-t border-slate-100 pt-2">
                <span className="text-slate-500">Montant encaissé</span>
                <span className="font-bold text-slate-900 tabular-nums">
                  {formatDZD(receiptInvoice.paidDzd)}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Mode de règlement</span>
                <span className="text-slate-800">{receiptInvoice.paymentMethod}</span>
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2 no-print">
              <button
                type="button"
                onClick={() => setReceiptInvoice(null)}
                className="rounded-lg border border-slate-200 px-3.5 py-2 text-xs font-medium text-slate-700"
              >
                Fermer
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#1D6FD8] px-3.5 py-2 text-xs font-semibold text-white"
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
