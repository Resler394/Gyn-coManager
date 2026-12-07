import React from 'react';
import { Lock, Menu } from 'lucide-react';
import type { TeamUser } from '../types/clinic';
import type { NavSectionId } from './Sidebar';

interface TopBarProps {
  activeView: NavSectionId;
  currentUser: TeamUser;
  onLockSession: () => void;
  onOpenMobileMenu: () => void;
}

const VIEW_BREADCRUMBS: Record<NavSectionId, { group: string; label: string }> = {
  dashboard: { group: 'Cabinet', label: 'Tableau de bord' },
  patients: { group: 'Cabinet', label: 'Patientes' },
  appointments: { group: 'Cabinet', label: 'Rendez-vous' },
  'waiting-room': { group: 'Cabinet', label: "Salle d'attente" },
  consultations: { group: 'Dossier médical', label: 'Consultations' },
  pregnancies: { group: 'Dossier médical', label: 'Suivi des grossesses' },
  ultrasounds: { group: 'Dossier médical', label: 'Échographies' },
  analyses: { group: 'Dossier médical', label: 'Analyses médicales' },
  prescriptions: { group: 'Dossier médical', label: 'Ordonnances et documents' },
  billing: { group: 'Gestion', label: 'Facturation' },
  'cash-register': { group: 'Gestion', label: 'Caisse journalière' },
  team: { group: 'Administration', label: 'Équipe et accès' },
  license: { group: 'Administration', label: 'Compte et licence' },
};

export function TopBar({
  activeView,
  currentUser,
  onLockSession,
  onOpenMobileMenu,
}: TopBarProps) {
  const crumb = VIEW_BREADCRUMBS[activeView];

  return (
    <header className="flex h-14 shrink-0 items-center justify-between gap-4 border-b border-slate-200 bg-white px-4 sm:px-6 no-print">
      <div className="flex items-center gap-3 min-w-0">
        <button
          type="button"
          onClick={onOpenMobileMenu}
          aria-label="Ouvrir le menu"
          className="rounded-lg p-1.5 text-slate-600 hover:bg-slate-100 lg:hidden"
        >
          <Menu className="h-5 w-5" />
        </button>
        <div className="flex items-center gap-2 text-xs text-slate-500 min-w-0">
          <span className="hidden sm:inline whitespace-nowrap">{crumb.group}</span>
          <span className="hidden sm:inline text-slate-300">/</span>
          <span className="truncate font-semibold text-slate-800 text-[13px]">{crumb.label}</span>
        </div>
      </div>

      <div className="flex items-center gap-3 shrink-0">
        <button
          type="button"
          onClick={onLockSession}
          title="Verrouiller la session"
          aria-label="Verrouiller la session"
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 hover:text-slate-900 whitespace-nowrap"
        >
          <Lock className="h-3.5 w-3.5 text-slate-500" />
          <span className="hidden sm:inline">Verrouiller</span>
        </button>

        <div className="flex items-center gap-2.5 pl-1">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-slate-100 text-xs font-semibold text-slate-700">
            {currentUser.initials}
          </div>
          <div className="hidden sm:block text-left leading-tight">
            <div className="text-xs font-semibold text-slate-900 whitespace-nowrap">
              {currentUser.name}
            </div>
            <div className="text-[11px] text-slate-500 whitespace-nowrap">
              {currentUser.roleLabel}
            </div>
          </div>
        </div>
      </div>
    </header>
  );
}
