import React from 'react';
import {
  Activity,
  Baby,
  Calendar,
  Clock,
  CreditCard,
  FileText,
  FlaskConical,
  HeartPulse,
  LayoutDashboard,
  ShieldCheck,
  Stethoscope,
  Users,
  Wallet,
  X,
} from 'lucide-react';
import type { ClinicSettings, RolePermissions } from '../types/clinic';
import { diffDaysISO, formatDateISO } from '../utils/obstetrics';

export type NavSectionId =
  | 'dashboard'
  | 'patients'
  | 'appointments'
  | 'waiting-room'
  | 'consultations'
  | 'pregnancies'
  | 'ultrasounds'
  | 'analyses'
  | 'prescriptions'
  | 'billing'
  | 'cash-register'
  | 'team'
  | 'license';

interface SidebarProps {
  activeView: NavSectionId;
  onNavigate: (view: NavSectionId) => void;
  permissions: RolePermissions;
  settings: ClinicSettings;
  counts: {
    appointmentsToday: number;
    waitingActive: number;
    pregnanciesActive: number;
    analysesPending: number;
    invoicesTotal: number;
  };
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

interface NavGroup {
  title: string;
  items: {
    id: NavSectionId;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    badge?: number;
    visible: boolean;
  }[];
}

export function Sidebar({
  activeView,
  onNavigate,
  permissions,
  settings,
  counts,
  mobileOpen,
  onCloseMobile,
}: SidebarProps) {
  const daysUsed = Math.max(0, diffDaysISO(settings.trialStartedAt, formatDateISO(new Date())));
  const daysLeft = Math.max(0, settings.trialDaysTotal - daysUsed);

  const groups: NavGroup[] = [
    {
      title: 'Cabinet',
      items: [
        {
          id: 'dashboard',
          label: 'Tableau de bord',
          icon: LayoutDashboard,
          visible: true,
        },
        {
          id: 'patients',
          label: 'Patientes',
          icon: Users,
          visible: permissions.canViewPatients,
        },
        {
          id: 'appointments',
          label: 'Rendez-vous',
          icon: Calendar,
          badge: counts.appointmentsToday,
          visible: permissions.canManageAppointments || permissions.canViewMedical,
        },
        {
          id: 'waiting-room',
          label: "Salle d'attente",
          icon: Clock,
          badge: counts.waitingActive > 0 ? counts.waitingActive : undefined,
          visible: permissions.canManageAppointments || permissions.canViewMedical,
        },
      ],
    },
    {
      title: 'Dossier médical',
      items: [
        {
          id: 'consultations',
          label: 'Consultations',
          icon: Stethoscope,
          visible: permissions.canViewMedical,
        },
        {
          id: 'pregnancies',
          label: 'Suivi des grossesses',
          icon: Baby,
          badge: counts.pregnanciesActive,
          visible: permissions.canViewMedical,
        },
        {
          id: 'ultrasounds',
          label: 'Échographies',
          icon: Activity,
          visible: permissions.canViewMedical,
        },
        {
          id: 'analyses',
          label: 'Analyses médicales',
          icon: FlaskConical,
          badge: counts.analysesPending > 0 ? counts.analysesPending : undefined,
          visible: permissions.canViewMedical,
        },
        {
          id: 'prescriptions',
          label: 'Ordonnances et documents',
          icon: FileText,
          visible: permissions.canViewMedical,
        },
      ],
    },
    {
      title: 'Gestion',
      items: [
        {
          id: 'billing',
          label: 'Facturation',
          icon: CreditCard,
          badge: counts.invoicesTotal,
          visible: permissions.canManageBilling,
        },
        {
          id: 'cash-register',
          label: 'Caisse journalière',
          icon: Wallet,
          visible: permissions.canManageBilling,
        },
      ],
    },
    {
      title: 'Administration',
      items: [
        {
          id: 'team',
          label: 'Équipe et accès',
          icon: ShieldCheck,
          visible: permissions.canManageAdmin,
        },
        {
          id: 'license',
          label: 'Compte et licence',
          icon: HeartPulse,
          visible: permissions.canManageAdmin,
        },
      ],
    },
  ];

  const handleSelect = (id: NavSectionId) => {
    onNavigate(id);
    onCloseMobile();
  };

  const sidebarContent = (
    <aside className="flex h-full w-[252px] flex-col border-r border-slate-200 bg-white no-print">
      {/* Clinic Brand Header */}
      <div className="flex items-start justify-between gap-2 border-b border-slate-100 px-4 py-4">
        <div className="flex items-center gap-3 min-w-0">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#B01C82] text-white shadow-xs">
            <HeartPulse className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <div className="text-[13px] font-semibold leading-snug text-slate-900">
              {settings.clinicName}
            </div>
            <div className="truncate text-[11px] text-slate-500">{settings.specialty}</div>
          </div>
        </div>
        <button
          type="button"
          onClick={onCloseMobile}
          aria-label="Fermer le menu"
          className="rounded-md p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600 lg:hidden"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* Navigation Sections */}
      <nav aria-label="Navigation principale" className="flex-1 overflow-y-auto px-3 py-3 space-y-5">
        {groups.map((group) => {
          const visibleItems = group.items.filter((i) => i.visible);
          if (visibleItems.length === 0) return null;
          return (
            <div key={group.title}>
              <div className="mb-1.5 px-2.5 text-[11px] font-medium text-slate-400">
                {group.title}
              </div>
              <ul className="space-y-0.5">
                {visibleItems.map((item) => {
                  const Icon = item.icon;
                  const isActive = activeView === item.id;
                  return (
                    <li key={item.id}>
                      <button
                        type="button"
                        onClick={() => handleSelect(item.id)}
                        className={`flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-left text-[13px] transition-colors ${
                          isActive
                            ? 'bg-[#EEF2F7] font-semibold text-slate-900'
                            : 'font-medium text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                        }`}
                      >
                        <span className="flex items-center gap-2.5 min-w-0">
                          <Icon
                            className={`h-4 w-4 shrink-0 ${
                              isActive ? 'text-[#B01C82]' : 'text-slate-400'
                            }`}
                          />
                          <span className="truncate">{item.label}</span>
                        </span>
                        {item.badge !== undefined && (
                          <span
                            className={`shrink-0 rounded-full px-1.5 py-0.5 text-[11px] font-medium tabular-nums ${
                              isActive
                                ? 'bg-white text-slate-700'
                                : 'bg-slate-100 text-slate-600'
                            }`}
                          >
                            {item.badge}
                          </span>
                        )}
                      </button>
                    </li>
                  );
                })}
              </ul>
            </div>
          );
        })}
      </nav>

      {/* Bottom License / Trial Footer */}
      {permissions.canManageAdmin && (
        <div className="border-t border-slate-100 p-3">
          <button
            type="button"
            onClick={() => handleSelect('license')}
            className="w-full rounded-lg border border-slate-200 bg-slate-50/80 px-3 py-2 text-left transition-colors hover:border-slate-300 hover:bg-slate-100"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-semibold text-slate-700">
                {settings.licenseStatus === 'active'
                  ? 'Licence active'
                  : `Essai gratuit · ${daysLeft} j`}
              </span>
              <span
                className={`text-[11px] font-medium ${
                  settings.licenseStatus === 'active' ? 'text-emerald-700' : 'text-[#B01C82]'
                }`}
              >
                {settings.licenseStatus === 'active' ? 'Vérifiée' : 'Activer'}
              </span>
            </div>
            <div className="mt-0.5 truncate text-[11px] text-slate-500">
              Données locales sur votre poste
            </div>
          </button>
        </div>
      )}
    </aside>
  );

  return (
    <>
      <div className="hidden lg:block lg:shrink-0">{sidebarContent}</div>
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-slate-900/40"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <div className="relative z-10 h-full">{sidebarContent}</div>
        </div>
      )}
    </>
  );
}
