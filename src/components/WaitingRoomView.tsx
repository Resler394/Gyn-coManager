import React, { useState } from 'react';
import { ArrowRight, CheckCircle2, Plus, Stethoscope, UserPlus, X } from 'lucide-react';
import type { Appointment, Patient, WaitingRoomEntry } from '../types/clinic';
import { calculateAge, formatDateISO } from '../utils/obstetrics';

interface WaitingRoomViewProps {
  appointments: Appointment[];
  waitingRoom: WaitingRoomEntry[];
  patients: Patient[];
  onArrive: (payload: { appointmentId?: string; patientId?: string; reason?: string }) => Promise<void>;
  onChangeStage: (entryId: string, stage: string) => Promise<void>;
  onOpenConsultationForPatient: (patientId: string) => void;
}

export function WaitingRoomView({
  appointments,
  waitingRoom,
  patients,
  onArrive,
  onChangeStage,
  onOpenConsultationForPatient,
}: WaitingRoomViewProps) {
  const todayIso = formatDateISO(new Date());
  const patientMap = new Map(patients.map((p) => [p.id, p]));
  const [walkInOpen, setWalkInOpen] = useState(false);
  const [walkInPatientId, setWalkInPatientId] = useState(patients[0]?.id || '');
  const [walkInReason, setWalkInReason] = useState<Appointment['type']>('Consultation');

  const unarrivedToday = appointments
    .filter(
      (a) =>
        a.date === todayIso &&
        (a.status === 'planifie' || a.status === 'confirme') &&
        !waitingRoom.some((w) => w.appointmentId === a.id)
    )
    .sort((a, b) => a.time.localeCompare(b.time));

  const arrivedList = waitingRoom
    .filter((w) => w.stage === 'arrivee')
    .sort((a, b) => a.orderNumber - b.orderNumber);
  const waitingList = waitingRoom
    .filter((w) => w.stage === 'en_attente')
    .sort((a, b) => a.orderNumber - b.orderNumber);
  const consultingList = waitingRoom
    .filter((w) => w.stage === 'en_consultation')
    .sort((a, b) => a.orderNumber - b.orderNumber);

  const nextWaiting = waitingList[0];
  const nextWaitingPatient = nextWaiting ? patientMap.get(nextWaiting.patientId) : undefined;

  const handleWalkIn = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!walkInPatientId) return;
    await onArrive({ patientId: walkInPatientId, reason: walkInReason });
    setWalkInOpen(false);
  };

  const renderCard = (entry: WaitingRoomEntry) => {
    const p = patientMap.get(entry.patientId);
    if (!p) return null;
    const age = calculateAge(p.dateOfBirth, todayIso);
    return (
      <div
        key={entry.id}
        className="rounded-lg border border-slate-200 bg-white p-3.5 space-y-2.5"
      >
        <div>
          <div className="text-[13px] font-bold text-slate-900">
            {entry.orderNumber}. {p.lastName} {p.firstName}
          </div>
          <div className="mt-0.5 text-xs text-slate-500 tabular-nums">
            {age} ans · {p.phone}
          </div>
          <div className="mt-1 text-xs text-slate-600 tabular-nums">
            Arrivée à {entry.arrivedAt}
            {entry.appointmentTime ? ` · RDV ${entry.appointmentTime}` : ' · Sans RDV'}{' '}
            <span className="text-[#8E1569] font-medium">({entry.reason})</span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 pt-1">
          {entry.stage === 'arrivee' && (
            <button
              type="button"
              onClick={() => onChangeStage(entry.id, 'en_attente')}
              className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-medium text-slate-800 hover:bg-slate-100"
            >
              <ArrowRight className="h-3.5 w-3.5" />
              En attente
            </button>
          )}
          {entry.stage === 'en_attente' && (
            <button
              type="button"
              onClick={() => onChangeStage(entry.id, 'en_consultation')}
              className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-800 hover:bg-slate-50"
            >
              <Stethoscope className="h-3.5 w-3.5 text-[#1D6FD8]" />
              Consulter
            </button>
          )}
          {entry.stage === 'en_consultation' && (
            <>
              <button
                type="button"
                onClick={() => onOpenConsultationForPatient(p.id)}
                className="inline-flex items-center gap-1 rounded-md bg-[#1D6FD8] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#175BB3]"
              >
                Ouvrir
              </button>
              <button
                type="button"
                onClick={() => onChangeStage(entry.id, 'termine')}
                className="inline-flex items-center gap-1 rounded-md border border-emerald-200 bg-emerald-50 px-2.5 py-1.5 text-xs font-medium text-emerald-700 hover:bg-emerald-100"
              >
                <CheckCircle2 className="h-3.5 w-3.5" />
                Terminer
              </button>
            </>
          )}
        </div>
      </div>
    );
  };

  return (
    <div className="mx-auto max-w-[1180px] space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl font-bold text-slate-900">Salle d'attente</h1>
          <p className="text-xs text-slate-500">
            Suivi des arrivées en temps réel — enregistrement en un clic
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setWalkInOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap"
          >
            <UserPlus className="h-4 w-4 text-slate-500" />
            Patiente sans RDV
          </button>

          {nextWaiting && nextWaitingPatient ? (
            <button
              type="button"
              onClick={() => onChangeStage(nextWaiting.id, 'en_consultation')}
              className="inline-flex items-center gap-2 rounded-lg bg-[#1D6FD8] px-4 py-2 text-xs font-semibold text-white hover:bg-[#175BB3] whitespace-nowrap"
            >
              Appeler la suivante : {nextWaitingPatient.lastName} {nextWaitingPatient.firstName}
            </button>
          ) : (
            <span className="inline-flex items-center rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs text-slate-500 whitespace-nowrap">
              Aucune patiente en attente
            </span>
          )}
        </div>
      </div>

      {/* Rendez-vous du jour non arrivés */}
      <section className="rounded-xl border border-slate-200 bg-white">
        <div className="border-b border-slate-100 px-5 py-3">
          <h2 className="text-[13px] font-semibold text-slate-800">
            Rendez-vous du jour non arrivés ({unarrivedToday.length})
          </h2>
        </div>

        {unarrivedToday.length === 0 ? (
          <div className="px-5 py-4 text-xs text-slate-500">
            Toutes les patientes attendues aujourd'hui ont été enregistrées.
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {unarrivedToday.map((appt) => {
              const p = patientMap.get(appt.patientId);
              return (
                <div
                  key={appt.id}
                  className="flex items-center justify-between gap-3 px-5 py-2.5 text-[13px]"
                >
                  <div className="flex items-center gap-4 min-w-0">
                    <span className="font-medium text-slate-600 tabular-nums">{appt.time}</span>
                    <span className="font-semibold text-slate-900 truncate">
                      {p ? `${p.lastName} ${p.firstName}` : 'Patiente'}
                    </span>
                    <span className="text-xs font-medium text-[#8E1569]">{appt.type}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => onArrive({ appointmentId: appt.id })}
                    className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap"
                  >
                    Arrivée
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* 3-Column Kanban (matches 00:22-00:27) */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        {/* Arrivée */}
        <section className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 min-h-[240px]">
          <div className="mb-3 flex items-center justify-between">
            <h3 className="text-[13px] font-semibold text-slate-800">Arrivée</h3>
            <span className="inline-flex h-5 min-w-[22px] items-center justify-center rounded-full bg-slate-200 px-1.5 text-xs font-semibold text-slate-700 tabular-nums">
              {arrivedList.length}
            </span>
          </div>
          <div className="space-y-2.5">
            {arrivedList.length === 0 ? (
              <div className="py-10 text-center text-xs text-slate-400">Aucune patiente</div>
            ) : (
              arrivedList.map(renderCard)
            )}
          </div>
        </section>

        {/* En attente */}
        <section className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 min-h-[240px]">
          <div className="mb-3 flex items-center justify-between">
            <h3 className="text-[13px] font-semibold text-slate-800">En attente</h3>
            <span className="inline-flex h-5 min-w-[22px] items-center justify-center rounded-full bg-amber-400 px-1.5 text-xs font-semibold text-slate-900 tabular-nums">
              {waitingList.length}
            </span>
          </div>
          <div className="space-y-2.5">
            {waitingList.length === 0 ? (
              <div className="py-10 text-center text-xs text-slate-400">Aucune patiente</div>
            ) : (
              waitingList.map(renderCard)
            )}
          </div>
        </section>

        {/* En consultation */}
        <section className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 min-h-[240px]">
          <div className="mb-3 flex items-center justify-between">
            <h3 className="text-[13px] font-semibold text-slate-800">En consultation</h3>
            <span className="inline-flex h-5 min-w-[22px] items-center justify-center rounded-full bg-[#1D6FD8] px-1.5 text-xs font-semibold text-white tabular-nums">
              {consultingList.length}
            </span>
          </div>
          <div className="space-y-2.5">
            {consultingList.length === 0 ? (
              <div className="py-10 text-center text-xs text-slate-400">Aucune patiente</div>
            ) : (
              consultingList.map(renderCard)
            )}
          </div>
        </section>
      </div>

      {/* Walk-in Modal */}
      {walkInOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4">
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="walkin-title"
            className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-6 shadow-xl"
          >
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h2 id="walkin-title" className="text-base font-bold text-slate-900">
                Ajouter en salle d'attente (sans RDV)
              </h2>
              <button
                type="button"
                onClick={() => setWalkInOpen(false)}
                aria-label="Fermer"
                className="rounded-md p-1 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <form onSubmit={handleWalkIn} className="mt-4 space-y-3 text-sm">
              <label className="block">
                <span className="text-xs font-medium text-slate-700">Patiente</span>
                <select
                  value={walkInPatientId}
                  onChange={(e) => setWalkInPatientId(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-[#1D6FD8] focus:outline-none"
                >
                  {patients.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.lastName} {p.firstName} ({p.phone})
                    </option>
                  ))}
                </select>
              </label>
              <label className="block">
                <span className="text-xs font-medium text-slate-700">Motif</span>
                <select
                  value={walkInReason}
                  onChange={(e) => setWalkInReason(e.target.value as Appointment['type'])}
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
                  onClick={() => setWalkInOpen(false)}
                  className="rounded-lg border border-slate-200 px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
                >
                  Annuler
                </button>
                <button
                  type="submit"
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#1D6FD8] px-4 py-2 text-xs font-semibold text-white hover:bg-[#175BB3]"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Ajouter
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
