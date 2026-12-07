import React, { useMemo, useState } from 'react';
import { Download, Wallet } from 'lucide-react';
import type { Invoice, MonthlyRevenuePoint, Patient, PaymentMethod } from '../types/clinic';
import { formatDateFR, formatDateISO, formatDZD } from '../utils/obstetrics';

interface CashRegisterViewProps {
  invoices: Invoice[];
  patients: Patient[];
  monthlyRevenue: MonthlyRevenuePoint[];
}

export function CashRegisterView({
  invoices,
  patients,
  monthlyRevenue,
}: CashRegisterViewProps) {
  const todayIso = formatDateISO(new Date());
  const [selectedDate, setSelectedDate] = useState(todayIso);
  const patientMap = new Map(patients.map((p) => [p.id, p]));

  const dayInvoices = useMemo(
    () =>
      invoices.filter(
        (inv) => inv.date === selectedDate && inv.status !== 'annulee' && inv.paidDzd > 0
      ),
    [invoices, selectedDate]
  );

  const totalDayReceipts = useMemo(
    () => dayInvoices.reduce((sum, inv) => sum + inv.paidDzd, 0),
    [dayInvoices]
  );

  const byPaymentMethod = useMemo(() => {
    const map = new Map<PaymentMethod, number>();
    for (const inv of dayInvoices) {
      map.set(inv.paymentMethod, (map.get(inv.paymentMethod) || 0) + inv.paidDzd);
    }
    return Array.from(map.entries());
  }, [dayInvoices]);

  const maxChartAmount = Math.max(
    200000,
    ...monthlyRevenue.map((m) => m.amountDzd)
  );

  const handleExportCsv = () => {
    const header = 'Numero,Date,Heure,Patiente,Prestation,Mode,Montant_DA';
    const rows = dayInvoices.map((inv) => {
      const p = patientMap.get(inv.patientId);
      const patName = p ? `${p.lastName} ${p.firstName}` : 'Patiente';
      return `"${inv.number}","${inv.date}","${inv.time}","${patName}","${inv.label}","${inv.paymentMethod}",${inv.paidDzd}`;
    });
    const csv = [header, ...rows].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `caisse-${selectedDate}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="mx-auto max-w-[1180px] space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl font-bold text-slate-900">Caisse journalière</h1>
          <p className="text-xs text-slate-500">
            Suivi des encaissements du jour au dinar près et recettes des 12 derniers mois
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <input
            type="date"
            value={selectedDate}
            onChange={(e) => setSelectedDate(e.target.value)}
            aria-label="Date de caisse"
            className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-700 focus:border-[#1D6FD8] focus:outline-none"
          />
          <button
            type="button"
            onClick={handleExportCsv}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap"
          >
            <Download className="h-3.5 w-3.5" />
            Exporter CSV
          </button>
        </div>
      </div>

      {/* KPI Row (matches 00:55-00:56) */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div className="flex items-start gap-4 rounded-xl border border-slate-200 bg-white p-5">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-amber-50 text-amber-600">
            <Wallet className="h-5 w-5" />
          </div>
          <div>
            <div className="text-xs font-medium text-slate-500">
              Recette encaissée ({formatDateFR(selectedDate)})
            </div>
            <div className="mt-1 text-2xl font-bold text-slate-900 tabular-nums">
              {formatDZD(totalDayReceipts)}
            </div>
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="text-xs font-medium text-slate-500 mb-2">Par mode de paiement</div>
          {byPaymentMethod.length === 0 ? (
            <div className="text-sm text-slate-400">—</div>
          ) : (
            <div className="space-y-1.5">
              {byPaymentMethod.map(([method, amount]) => (
                <div key={method} className="flex items-center justify-between text-sm">
                  <span className="text-slate-700">{method}</span>
                  <span className="font-bold text-slate-900 tabular-nums">
                    {formatDZD(amount)}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Recettes — 12 derniers mois Bar Chart (matches 00:58) */}
      <section className="rounded-xl border border-slate-200 bg-white p-5">
        <h2 className="mb-4 text-sm font-semibold text-slate-900">
          Recettes — 12 derniers mois
        </h2>
        <div className="relative flex gap-3 pt-4">
          {/* Y-Axis Labels */}
          <div className="flex h-52 flex-col justify-between text-right text-[11px] text-slate-400 tabular-nums pr-1">
            <span>{Math.round(maxChartAmount / 1000)}k</span>
            <span>{Math.round((maxChartAmount * 0.75) / 1000)}k</span>
            <span>{Math.round((maxChartAmount * 0.5) / 1000)}k</span>
            <span>{Math.round((maxChartAmount * 0.25) / 1000)}k</span>
            <span>0</span>
          </div>

          {/* Bars */}
          <div className="relative flex-1">
            <div className="pointer-events-none absolute inset-0 flex flex-col justify-between">
              {[0, 1, 2, 3, 4].map((line) => (
                <div
                  key={line}
                  className="border-b border-dashed border-slate-100 w-full h-0"
                />
              ))}
            </div>

            <div className="relative flex h-52 items-end justify-between gap-2 px-1">
              {monthlyRevenue.map((pt) => {
                const heightPct = Math.max(
                  2,
                  Math.round((pt.amountDzd / maxChartAmount) * 100)
                );
                return (
                  <div
                    key={pt.monthKey}
                    className="group flex flex-1 flex-col items-center h-full justify-end"
                  >
                    <div className="relative w-full max-w-[38px] flex-1 flex items-end justify-center">
                      <div
                        title={`${pt.label} : ${formatDZD(pt.amountDzd)}`}
                        className="w-full rounded-t-sm bg-[#1D6FD8] transition-colors group-hover:bg-[#175BB3]"
                        style={{ height: `${heightPct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="mt-2 flex items-center justify-between gap-2 px-1">
              {monthlyRevenue.map((pt) => (
                <div
                  key={pt.monthKey}
                  className="flex-1 text-center text-[10px] sm:text-[11px] text-slate-500 truncate"
                >
                  {pt.label}
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Journal du jour */}
      <section className="rounded-xl border border-slate-200 bg-white overflow-hidden">
        <div className="border-b border-slate-100 px-5 py-3.5">
          <h2 className="text-sm font-semibold text-slate-900">
            Journal des encaissements ({dayInvoices.length})
          </h2>
        </div>

        {dayInvoices.length === 0 ? (
          <div className="px-5 py-8 text-center text-sm text-slate-500">
            Aucun encaissement enregistré à cette date.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-[13px]">
              <thead>
                <tr className="border-b border-slate-100 bg-slate-50/60 text-xs font-medium text-slate-500">
                  <th className="px-5 py-2.5">Heure</th>
                  <th className="px-4 py-2.5">N° Facture</th>
                  <th className="px-4 py-2.5">Patiente</th>
                  <th className="px-4 py-2.5">Prestation</th>
                  <th className="px-4 py-2.5">Mode</th>
                  <th className="px-5 py-2.5 text-right">Encaissé</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {dayInvoices.map((inv) => {
                  const p = patientMap.get(inv.patientId);
                  return (
                    <tr key={inv.id}>
                      <td className="px-5 py-3 text-slate-600 tabular-nums">{inv.time}</td>
                      <td className="px-4 py-3 font-mono text-xs text-slate-500 tabular-nums">
                        {inv.number}
                      </td>
                      <td className="px-4 py-3 font-semibold text-slate-900">
                        {p ? `${p.lastName} ${p.firstName}` : 'Patiente'}
                      </td>
                      <td className="px-4 py-3 text-slate-700">{inv.label}</td>
                      <td className="px-4 py-3 text-slate-600">{inv.paymentMethod}</td>
                      <td className="px-5 py-3 text-right font-bold text-slate-900 tabular-nums">
                        {formatDZD(inv.paidDzd)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
