import React from 'react';
import { AlertTriangle, Calendar, ChevronRight, UserRound } from 'lucide-react';
import type {
  Appointment,
  LabAnalysis,
  Patient,
  Pregnancy,
  RolePermissions,
  TeamUser,
} from '../types/clinic';
import {
  computeDashboardAlerts,
  formatDateISO,
  formatLongDateFR,
  getGreetingByHour,
} from '../utils/obstetrics';
import type { NavSectionId } from './Sidebar';

interface DashboardViewProps {
  currentUser: TeamUser;
  permissions: RolePermissions;
  patients: Patient[];
  appointments: Appointment[];
  pregnancies: Pregnancy[];
  analyses: LabAnalysis[];
  onNavigate: (view: NavSectionId) => void;
  onOpenPregnancy: (pregnancyId: string) => void;
  onOpenPatient: (patientId: string) => void;
}

function getAppointmentTypeBadgeClass(type: Appointment['type']): string {
  switch (type) {
    case 'Suivi de grossesse':
      return 'bg-[#F5E8F7] text-[#8E1569]';
    case 'Échographie':
      return 'bg-[#E5F4FA] text-[#0E6BA8]';
    case 'Consultation':
      return 'bg-[#E6F6EC] text-[#177844]';
    case 'Contrôle':
      return 'bg-slate-100 text-slate-700';
    case 'Urgence':
      return 'bg-red-50 text-red-700';
  }
}

export function DashboardView({
  currentUser,
  permissions,
  patients,
  appointments,
  pregnancies,
  analyses,
  onNavigate,
  onOpenPregnancy,
  onOpenPatient,
}: DashboardViewProps) {
  const now = new Date();
  const todayIso = formatDateISO(now);
  const greeting = getGreetingByHour(now.getHours());
  const dateLabel = formatLongDateFR(todayIso);

  const patientMap = new Map(patients.map((p) => [p.id, p]));

  const todaysAppointments = appointments
    .filter((a) => a.date === todayIso && a.status !== 'annule')
    .sort((a, b) => a.time.localeCompare(b.time));

  const activePregnancies = pregnancies.filter((p) => p.status === 'En cours');

  const alerts = permissions.canViewMedical
    ? computeDashboardAlerts(pregnancies, patients, analyses, appointments, todayIso)
    : [];

  return (
    <div className="mx-auto max-w-[1180px] space-y-6">
      {/* Greeting Header */}
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-[26px]">
          {greeting}, {currentUser.name}
        </h1>
        <p className="mt-1 text-sm text-slate-500">{dateLabel}</p>
      </div>

      {/* KPI Row */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 items-stretch">
        <button
          type="button"
          onClick={() => onNavigate('appointments')}
          className="flex h-full items-start gap-4 rounded-xl border border-slate-200 bg-white p-5 text-left transition-colors hover:border-slate-300"
        >
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-slate-600">
            <Calendar className="h-5 w-5" />
          </div>
          <div>
            <div className="text-[13px] font-medium text-slate-500">Rendez-vous aujourd'hui</div>
            <div className="mt-1 text-3xl font-bold tracking-tight text-slate-900 tabular-nums">
              {todaysAppointments.length}
            </div>
          </div>
        </button>

        {permissions.canViewMedical ? (
          <button
            type="button"
            onClick={() => onNavigate('pregnancies')}
            className="flex h-full items-start gap-4 rounded-xl border border-slate-200 bg-white p-5 text-left transition-colors hover:border-slate-300"
          >
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-[#FDF2F8] text-[#B01C82]">
              <UserRound className="h-5 w-5" />
            </div>
            <div>
              <div className="text-[13px] font-medium text-slate-500">Grossesses suivies</div>
              <div className="mt-1 text-3xl font-bold tracking-tight text-slate-900 tabular-nums">
                {activePregnancies.length}
              </div>
              <div className="mt-0.5 text-xs text-slate-500 tabular-nums">
                {alerts.length} alerte(s) de suivi
              </div>
            </div>
          </button>
        ) : (
          <button
            type="button"
            onClick={() => onNavigate('waiting-room')}
            className="flex items-start gap-4 rounded-xl border border-slate-200 bg-white p-5 text-left transition-colors hover:border-slate-300"
          >
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-blue-50 text-blue-600">
              <UserRound className="h-5 w-5" />
            </div>
            <div>
              <div className="text-[13px] font-medium text-slate-500">Patientes enregistrées</div>
              <div className="mt-1 text-3xl font-bold tracking-tight text-slate-900 tabular-nums">
                {patients.length}
              </div>
            </div>
          </button>
        )}
      </div>

      {/* Main Two-Column Content */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 items-start">
        {/* Rendez-vous du jour */}
        <section className="lg:col-span-6 rounded-xl border border-slate-200 bg-white">
          <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
            <h2 className="text-[15px] font-semibold text-slate-900">Rendez-vous du jour</h2>
            <button
              type="button"
              onClick={() => onNavigate('appointments')}
              className="text-xs font-medium text-slate-600 hover:text-slate-900"
            >
              Voir l'agenda
            </button>
          </div>

          {todaysAppointments.length === 0 ? (
            <div className="px-5 py-10 text-center text-sm text-slate-500">
              Aucun rendez-vous prévu aujourd'hui.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-[13px]">
                <thead>
                  <tr className="border-b border-slate-100 text-xs font-medium text-slate-500">
                    <th className="px-5 py-2.5">Heure</th>
                    <th className="px-3 py-2.5">Patiente</th>
                    <th className="px-5 py-2.5 text-right">Type</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {todaysAppointments.map((appt) => {
                    const patient = patientMap.get(appt.patientId);
                    return (
                      <tr
                        key={appt.id}
                        className="transition-colors hover:bg-slate-50/80"
                      >
                        <td className="px-5 py-3 font-medium text-slate-700 tabular-nums whitespace-nowrap">
                          {appt.time}
                        </td>
                        <td className="px-3 py-3 font-medium text-slate-900">
                          {patient ? (
                            <button
                              type="button"
                              onClick={() => onOpenPatient(patient.id)}
                              className="text-left hover:text-[#B01C82] hover:underline"
                            >
                              {patient.lastName} {patient.firstName}
                            </button>
                          ) : (
                            'Patiente'
                          )}
                        </td>
                        <td className="px-5 py-3 text-right whitespace-nowrap">
                          <span
                            className={`inline-block rounded-md px-2 py-0.5 text-[11px] font-medium ${getAppointmentTypeBadgeClass(
                              appt.type
                            )}`}
                          >
                            {appt.type}
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>

        {/* Alertes de suivi de grossesse */}
        {permissions.canViewMedical && (
          <section className="lg:col-span-6 rounded-xl border border-slate-200 bg-white">
            <div className="border-b border-slate-100 px-5 py-4">
              <h2 className="text-[15px] font-semibold text-slate-900">
                Alertes de suivi de grossesse
              </h2>
            </div>

            {alerts.length === 0 ? (
              <div className="px-5 py-10 text-center text-sm text-slate-500">
                Aucune alerte de suivi active.
              </div>
            ) : (
              <div className="divide-y divide-slate-100">
                {alerts.map((alert) => (
                  <button
                    key={alert.id}
                    type="button"
                    onClick={() => {
                      if (alert.category === 'analyse') {
                        onNavigate('analyses');
                      } else if (alert.category === 'rdv') {
                        onNavigate('appointments');
                      } else if (alert.pregnancyId) {
                        onOpenPregnancy(alert.pregnancyId);
                      } else {
                        onNavigate('pregnancies');
                      }
                    }}
                    className="flex w-full items-start justify-between gap-3 px-5 py-3.5 text-left transition-colors hover:bg-slate-50"
                  >
                    <div className="flex items-start gap-3 min-w-0">
                      <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
                      <div className="min-w-0">
                        <div className="text-[13px] font-semibold text-slate-900">
                          {alert.patientName}
                        </div>
                        <div className="mt-0.5 text-xs leading-relaxed text-slate-600">
                          {alert.message}
                        </div>
                      </div>
                    </div>
                    <ChevronRight className="mt-1 h-4 w-4 shrink-0 text-slate-400" />
                  </button>
                ))}
              </div>
            )}
          </section>
        )}
      </div>
    </div>
  );
}
