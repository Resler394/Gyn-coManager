import React, { useMemo, useState } from 'react';
import { Check, ChevronLeft, MessageCircle, Plus, Send, X } from 'lucide-react';
import type { Appointment, ClinicSettings, Patient } from '../types/clinic';
import {
  addDaysISO,
  formatDateFR,
  formatDateISO,
  formatWhatsAppReminder,
} from '../utils/obstetrics';

interface AppointmentsViewProps {
  appointments: Appointment[];
  patients: Patient[];
  settings: ClinicSettings;
  onCreateAppointment: (payload: Partial<Appointment>) => Promise<void>;
  onUpdateAppointment: (id: string, payload: Partial<Appointment>) => Promise<void>;
}

export function AppointmentsView({
  appointments,
  patients,
  settings,
  onCreateAppointment,
  onUpdateAppointment,
}: AppointmentsViewProps) {
  const todayIso = formatDateISO(new Date());
  const tomorrowIso = addDaysISO(todayIso, 1);

  const [selectedDate, setSelectedDate] = useState(todayIso);
  const [newModalOpen, setNewModalOpen] = useState(false);
  const [whatsAppAppt, setWhatsAppAppt] = useState<Appointment | null>(null);
  const [whatsAppSentConfirm, setWhatsAppSentConfirm] = useState(false);

  const [newForm, setNewForm] = useState({
    patientId: patients[0]?.id || '',
    date: todayIso,
    time: '14:00',
    type: 'Consultation' as Appointment['type'],
    notes: '',
  });
  const [saving, setSaving] = useState(false);

  const patientMap = new Map(patients.map((p) => [p.id, p]));

  const dayAppointments = useMemo(
    () =>
      appointments
        .filter((a) => a.date === selectedDate && a.status !== 'annule')
        .sort((a, b) => a.time.localeCompare(b.time)),
    [appointments, selectedDate]
  );

  const reminderAppointments = useMemo(
    () =>
      appointments
        .filter((a) => a.date === tomorrowIso && a.status !== 'annule')
        .sort((a, b) => a.time.localeCompare(b.time)),
    [appointments, tomorrowIso]
  );

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newForm.patientId) return;
    setSaving(true);
    try {
      await onCreateAppointment(newForm);
      setSelectedDate(newForm.date);
      setNewModalOpen(false);
    } finally {
      setSaving(false);
    }
  };

  const handleSendWhatsApp = async () => {
    if (!whatsAppAppt) return;
    await onUpdateAppointment(whatsAppAppt.id, { whatsappSent: true });
    setWhatsAppSentConfirm(true);
  };

  const whatsAppPatient = whatsAppAppt ? patientMap.get(whatsAppAppt.patientId) : undefined;
  const whatsAppText =
    whatsAppAppt && whatsAppPatient
      ? formatWhatsAppReminder({
          patient: whatsAppPatient,
          clinicName: settings.clinicName,
          clinicPhone: settings.phone,
          appointmentDateIso: whatsAppAppt.date,
          appointmentTime: whatsAppAppt.time,
        })
      : '';

  return (
    <div className="mx-auto max-w-[1180px] space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl font-bold text-slate-900">Rendez-vous</h1>
          <p className="text-xs text-slate-500">
            Agenda du cabinet et rappels WhatsApp du lendemain
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            setNewForm({
              patientId: patients[0]?.id || '',
              date: selectedDate,
              time: '14:00',
              type: 'Consultation',
              notes: '',
            });
            setNewModalOpen(true);
          }}
          className="inline-flex items-center justify-center gap-2 rounded-lg bg-[#1D6FD8] px-4 py-2 text-xs font-semibold text-white hover:bg-[#175BB3] whitespace-nowrap"
        >
          <Plus className="h-4 w-4" />
          Nouveau rendez-vous
        </button>
      </div>

      {/* Rappels — rendez-vous du lendemain (matches 00:15) */}
      <section className="rounded-xl border border-slate-200 bg-white">
        <div className="flex items-center justify-between border-b border-slate-100 px-5 py-3.5">
          <h2 className="text-[14px] font-semibold text-slate-900">
            Rappels — rendez-vous du {formatDateFR(tomorrowIso)} ({reminderAppointments.length})
          </h2>
        </div>

        {reminderAppointments.length === 0 ? (
          <div className="px-5 py-6 text-xs text-slate-500">
            Aucun rendez-vous prévu demain ({formatDateFR(tomorrowIso)}).
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {reminderAppointments.map((appt) => {
              const p = patientMap.get(appt.patientId);
              return (
                <div
                  key={appt.id}
                  className="flex flex-wrap items-center justify-between gap-3 px-5 py-3 text-[13px]"
                >
                  <div className="flex items-center gap-6 min-w-0">
                    <span className="font-medium text-slate-600 tabular-nums">{appt.time}</span>
                    <span className="font-semibold text-slate-900 truncate">
                      {p ? `${p.lastName} ${p.firstName}` : 'Patiente'}
                    </span>
                    <span className="hidden sm:inline text-xs text-slate-500">{appt.type}</span>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => {
                        setWhatsAppAppt(appt);
                        setWhatsAppSentConfirm(appt.whatsappSent);
                      }}
                      className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors ${
                        appt.whatsappSent
                          ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                          : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      <MessageCircle className="h-3.5 w-3.5" />
                      {appt.whatsappSent ? 'Rappel envoyé' : 'WhatsApp'}
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        onUpdateAppointment(appt.id, { confirmed: !appt.confirmed })
                      }
                      className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors ${
                        appt.confirmed
                          ? 'border-slate-200 bg-slate-50 text-slate-800'
                          : 'border-slate-200 bg-white text-slate-500 hover:bg-slate-50'
                      }`}
                    >
                      <Check className="h-3.5 w-3.5" />
                      {appt.confirmed ? 'Confirmé' : 'À confirmer'}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Day Agenda */}
      <section className="rounded-xl border border-slate-200 bg-white">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-5 py-3.5">
          <div className="flex items-center gap-3">
            <h2 className="text-[14px] font-semibold text-slate-900">
              Agenda du {formatDateFR(selectedDate)}
            </h2>
            <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-1">
              <button
                type="button"
                onClick={() => setSelectedDate(todayIso)}
                className={`rounded-md px-2.5 py-1 text-xs font-medium ${
                  selectedDate === todayIso
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Aujourd'hui
              </button>
              <button
                type="button"
                onClick={() => setSelectedDate(tomorrowIso)}
                className={`rounded-md px-2.5 py-1 text-xs font-medium ${
                  selectedDate === tomorrowIso
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Demain
              </button>
            </div>
          </div>
          <input
            type="date"
            value={selectedDate}
            onChange={(e) => setSelectedDate(e.target.value)}
            aria-label="Choisir une date"
            className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs text-slate-700 focus:border-[#1D6FD8] focus:outline-none"
          />
        </div>

        {dayAppointments.length === 0 ? (
          <div className="px-5 py-10 text-center text-sm text-slate-500">
            Aucun rendez-vous programmé pour cette date.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-[13px]">
              <thead>
                <tr className="border-b border-slate-100 bg-slate-50/60 text-xs font-medium text-slate-500">
                  <th className="px-5 py-2.5">Heure</th>
                  <th className="px-4 py-2.5">Patiente</th>
                  <th className="px-4 py-2.5">Téléphone</th>
                  <th className="px-4 py-2.5">Type</th>
                  <th className="px-4 py-2.5">Statut</th>
                  <th className="px-5 py-2.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {dayAppointments.map((appt) => {
                  const p = patientMap.get(appt.patientId);
                  return (
                    <tr key={appt.id} className="hover:bg-slate-50/70">
                      <td className="px-5 py-3 font-medium text-slate-800 tabular-nums whitespace-nowrap">
                        {appt.time}
                      </td>
                      <td className="px-4 py-3 font-semibold text-slate-900">
                        {p ? `${p.lastName} ${p.firstName}` : 'Patiente'}
                      </td>
                      <td className="px-4 py-3 text-slate-600 tabular-nums whitespace-nowrap">
                        {p?.phone || '—'}
                      </td>
                      <td className="px-4 py-3 text-slate-700">{appt.type}</td>
                      <td className="px-4 py-3 text-xs">
                        <span
                          className={`inline-block rounded-md px-2 py-0.5 font-medium ${
                            appt.confirmed
                              ? 'bg-emerald-50 text-emerald-700'
                              : 'bg-slate-100 text-slate-600'
                          }`}
                        >
                          {appt.status === 'termine'
                            ? 'Terminé'
                            : appt.status === 'en_consultation'
                              ? 'En consultation'
                              : appt.status === 'en_attente'
                                ? 'En attente'
                                : appt.confirmed
                                  ? 'Confirmé'
                                  : 'Planifié'}
                        </span>
                      </td>
                      <td className="px-5 py-3 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => {
                            setWhatsAppAppt(appt);
                            setWhatsAppSentConfirm(appt.whatsappSent);
                          }}
                          className="rounded-md px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100"
                        >
                          WhatsApp
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            onUpdateAppointment(appt.id, { status: 'annule' })
                          }
                          className="ml-1 rounded-md px-2.5 py-1 text-xs font-medium text-red-600 hover:bg-red-50"
                        >
                          Annuler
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

      {/* WhatsApp Preview Modal (matches 00:18) */}
      {whatsAppAppt && whatsAppPatient && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="whatsapp-modal-title"
            className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-5 shadow-xl"
          >
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2">
                <ChevronLeft className="h-4 w-4 text-slate-500" />
                <div className="flex h-7 w-7 items-center justify-center rounded-full bg-[#F5E8F7] text-[11px] font-bold text-[#8E1569]">
                  CE
                </div>
                <div>
                  <h3 id="whatsapp-modal-title" className="text-sm font-bold text-slate-900">
                    Rappel WhatsApp — {whatsAppPatient.lastName} {whatsAppPatient.firstName}
                  </h3>
                  <div className="text-[11px] text-slate-500 tabular-nums">
                    {whatsAppPatient.phone}
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setWhatsAppAppt(null)}
                aria-label="Fermer l'aperçu WhatsApp"
                className="rounded-md p-1 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="my-4 rounded-xl bg-slate-100 p-4">
              <div className="mb-2 text-center text-[11px] font-medium text-slate-500">
                Aperçu du message
              </div>
              <div className="rounded-xl border border-slate-200 bg-white p-3.5 text-[13px] leading-relaxed text-slate-800 shadow-2xs">
                {whatsAppText}
              </div>
            </div>

            {whatsAppSentConfirm && (
              <div className="mb-3 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-medium text-emerald-800">
                Rappel enregistré comme envoyé pour {whatsAppPatient.lastName}{' '}
                {whatsAppPatient.firstName}.
              </div>
            )}

            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setWhatsAppAppt(null)}
                className="rounded-lg border border-slate-200 px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
              >
                Fermer
              </button>
              <button
                type="button"
                onClick={handleSendWhatsApp}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#1D6FD8] px-4 py-2 text-xs font-semibold text-white hover:bg-[#175BB3]"
              >
                <Send className="h-3.5 w-3.5" />
                {whatsAppSentConfirm ? 'Renvoyer le rappel' : 'Envoyer sur WhatsApp'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* New Appointment Modal */}
      {newModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4">
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="new-rdv-title"
            className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-6 shadow-xl"
          >
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h2 id="new-rdv-title" className="text-base font-bold text-slate-900">
                Nouveau rendez-vous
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
                  required
                  value={newForm.patientId}
                  onChange={(e) => setNewForm({ ...newForm, patientId: e.target.value })}
                  className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-[#1D6FD8] focus:outline-none"
                >
                  {patients.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.lastName} {p.firstName} ({p.phone})
                    </option>
                  ))}
                </select>
              </label>

              <div className="grid grid-cols-2 gap-3">
                <label className="block">
                  <span className="text-xs font-medium text-slate-700">Date *</span>
                  <input
                    type="date"
                    required
                    value={newForm.date}
                    onChange={(e) => setNewForm({ ...newForm, date: e.target.value })}
                    className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-[#1D6FD8] focus:outline-none"
                  />
                </label>
                <label className="block">
                  <span className="text-xs font-medium text-slate-700">Heure *</span>
                  <input
                    type="time"
                    required
                    value={newForm.time}
                    onChange={(e) => setNewForm({ ...newForm, time: e.target.value })}
                    className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-[#1D6FD8] focus:outline-none"
                  />
                </label>
              </div>

              <label className="block">
                <span className="text-xs font-medium text-slate-700">Type de rendez-vous</span>
                <select
                  value={newForm.type}
                  onChange={(e) =>
                    setNewForm({ ...newForm, type: e.target.value as Appointment['type'] })
                  }
                  className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-[#1D6FD8] focus:outline-none"
                >
                  <option value="Consultation">Consultation</option>
                  <option value="Suivi de grossesse">Suivi de grossesse</option>
                  <option value="Échographie">Échographie</option>
                  <option value="Contrôle">Contrôle</option>
                  <option value="Urgence">Urgence</option>
                </select>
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
