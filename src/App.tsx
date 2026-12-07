import React, { useCallback, useEffect, useState } from 'react';
import { api, setAuthToken, type WorkspacePayload } from './api/client';
import { AnalysesView } from './components/AnalysesView';
import { AppointmentsView } from './components/AppointmentsView';
import { BillingView } from './components/BillingView';
import { CashRegisterView } from './components/CashRegisterView';
import { ConsultationsView } from './components/ConsultationsView';
import { DashboardView } from './components/DashboardView';
import { LicenseView } from './components/LicenseView';
import { LockScreen } from './components/LockScreen';
import { PatientsView } from './components/PatientsView';
import { PregnanciesView } from './components/PregnanciesView';
import { PrescriptionsView } from './components/PrescriptionsView';
import { Sidebar, type NavSectionId } from './components/Sidebar';
import { TeamView } from './components/TeamView';
import { TopBar } from './components/TopBar';
import { UltrasoundsView } from './components/UltrasoundsView';
import { WaitingRoomView } from './components/WaitingRoomView';
import type { MilestoneStatus, RolePermissions, TeamUser } from './types/clinic';
import { formatDateISO } from './utils/obstetrics';

export default function App() {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [currentUser, setCurrentUser] = useState<TeamUser | null>(null);
  const [permissions, setPermissions] = useState<RolePermissions | null>(null);
  const [locked, setLocked] = useState(false);
  const [workspace, setWorkspace] = useState<WorkspacePayload | null>(null);

  const [activeView, setActiveView] = useState<NavSectionId>('dashboard');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [selectedPatientId, setSelectedPatientId] = useState<string | null>(null);
  const [selectedPregnancyId, setSelectedPregnancyId] = useState<string | null>(null);
  const [ultrasoundPregnancyId, setUltrasoundPregnancyId] = useState<string | null>(null);
  const [consultationPatientId, setConsultationPatientId] = useState<string | null>(null);

  const loadWorkspace = useCallback(async () => {
    const data = await api.getWorkspace();
    setWorkspace(data);
  }, []);

  useEffect(() => {
    let mounted = true;
    async function init() {
      try {
        const boot = await api.bootstrap();
        if (!mounted) return;
        setAuthToken(boot.token);
        setCurrentUser(boot.user);
        setPermissions(boot.permissions);
        setLocked(boot.locked);
        await loadWorkspace();
      } catch (err) {
        if (!mounted) return;
        setError((err as Error).message || 'Impossible de charger GynécoManager.');
      } finally {
        if (mounted) setLoading(false);
      }
    }
    init();
    return () => {
      mounted = false;
    };
  }, [loadWorkspace]);

  const handleLock = async () => {
    await api.lockSession();
    setLocked(true);
  };

  const handleUnlock = async (userId: string, password: string) => {
    const res = await api.unlockSession({ userId, password });
    setCurrentUser(res.user);
    setPermissions(res.permissions);
    setLocked(res.locked);
    await loadWorkspace();
    setActiveView('dashboard');
  };

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#F8FAFC] text-sm text-slate-600">
        Chargement de GynécoManager...
      </div>
    );
  }

  if (error || !workspace || !currentUser || !permissions) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-3 bg-[#F8FAFC] p-6 text-center">
        <p className="text-sm font-semibold text-red-700">
          {error || 'Erreur de chargement du cabinet.'}
        </p>
        <button
          type="button"
          onClick={() => window.location.reload()}
          className="rounded-lg bg-[#1D6FD8] px-4 py-2 text-xs font-semibold text-white"
        >
          Réessayer
        </button>
      </div>
    );
  }

  const todayIso = formatDateISO(new Date());
  const counts = {
    appointmentsToday: workspace.appointments.filter(
      (a) => a.date === todayIso && a.status !== 'annule'
    ).length,
    waitingActive: workspace.waitingRoom.length,
    pregnanciesActive: workspace.pregnancies.filter((g) => g.status === 'En cours').length,
    analysesPending: workspace.analyses.filter((a) => a.status === 'a_valider').length,
    invoicesTotal: workspace.invoices.length,
  };

  return (
    <div className="flex min-h-screen bg-[#F8FAFC] text-slate-900">
      <Sidebar
        activeView={activeView}
        onNavigate={(view) => {
          setActiveView(view);
          if (view !== 'ultrasounds') setUltrasoundPregnancyId(null);
          if (view !== 'consultations') setConsultationPatientId(null);
        }}
        permissions={permissions}
        settings={workspace.settings}
        counts={counts}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
      />

      <div className="flex flex-1 flex-col min-w-0">
        <TopBar
          activeView={activeView}
          currentUser={currentUser}
          onLockSession={handleLock}
          onOpenMobileMenu={() => setMobileMenuOpen(true)}
        />

        <main className="flex-1 overflow-y-auto p-4 sm:p-6 lg:p-7">
          {activeView === 'dashboard' && (
            <DashboardView
              currentUser={currentUser}
              permissions={permissions}
              patients={workspace.patients}
              appointments={workspace.appointments}
              pregnancies={workspace.pregnancies}
              analyses={workspace.analyses}
              onNavigate={setActiveView}
              onOpenPregnancy={(pregId) => {
                setSelectedPregnancyId(pregId);
                setActiveView('pregnancies');
              }}
              onOpenPatient={(patId) => {
                setSelectedPatientId(patId);
                setActiveView('patients');
              }}
            />
          )}

          {activeView === 'patients' && (
            <PatientsView
              patients={workspace.patients}
              pregnancies={workspace.pregnancies}
              consultations={workspace.consultations}
              ultrasounds={workspace.ultrasounds}
              analyses={workspace.analyses}
              prescriptions={workspace.prescriptions}
              invoices={workspace.invoices}
              permissions={permissions}
              selectedPatientId={selectedPatientId}
              onSelectPatient={setSelectedPatientId}
              onCreatePatient={async (payload) => {
                await api.createPatient(payload);
                await loadWorkspace();
              }}
              onUpdatePatient={async (id, payload) => {
                await api.updatePatient(id, payload);
                await loadWorkspace();
              }}
              onOpenPregnancy={(pregId) => {
                setSelectedPregnancyId(pregId);
                setActiveView('pregnancies');
              }}
            />
          )}

          {activeView === 'appointments' && (
            <AppointmentsView
              appointments={workspace.appointments}
              patients={workspace.patients}
              settings={workspace.settings}
              onCreateAppointment={async (payload) => {
                await api.createAppointment(payload);
                await loadWorkspace();
              }}
              onUpdateAppointment={async (id, payload) => {
                await api.updateAppointment(id, payload);
                await loadWorkspace();
              }}
            />
          )}

          {activeView === 'waiting-room' && (
            <WaitingRoomView
              appointments={workspace.appointments}
              waitingRoom={workspace.waitingRoom}
              patients={workspace.patients}
              onArrive={async (payload) => {
                await api.arriveWaitingRoom(payload);
                await loadWorkspace();
              }}
              onChangeStage={async (entryId, stage) => {
                await api.updateWaitingStage(entryId, stage);
                await loadWorkspace();
              }}
              onOpenConsultationForPatient={(patientId) => {
                if (permissions.canViewMedical) {
                  setConsultationPatientId(patientId);
                  setActiveView('consultations');
                } else {
                  setSelectedPatientId(patientId);
                  setActiveView('patients');
                }
              }}
            />
          )}

          {activeView === 'consultations' && (
            <ConsultationsView
              consultations={workspace.consultations}
              patients={workspace.patients}
              pregnancies={workspace.pregnancies}
              preselectedPatientId={consultationPatientId}
              onCreateConsultation={async (payload) => {
                await api.createConsultation(payload);
                await loadWorkspace();
              }}
            />
          )}

          {activeView === 'pregnancies' && (
            <PregnanciesView
              pregnancies={workspace.pregnancies}
              patients={workspace.patients}
              ultrasounds={workspace.ultrasounds}
              selectedPregnancyId={selectedPregnancyId}
              onSelectPregnancy={setSelectedPregnancyId}
              onCreatePregnancy={async (payload) => {
                const created = await api.createPregnancy(payload);
                await loadWorkspace();
                setSelectedPregnancyId(created.id);
              }}
              onUpdateMilestone={async (pregnancyId, milestoneId, status: MilestoneStatus) => {
                await api.updateMilestoneStatus(pregnancyId, milestoneId, status);
                await loadWorkspace();
              }}
              onUpdatePregnancy={async (id, payload) => {
                await api.updatePregnancy(id, payload);
                await loadWorkspace();
              }}
              onOpenUltrasoundForm={(pregId) => {
                setUltrasoundPregnancyId(pregId);
                setActiveView('ultrasounds');
              }}
            />
          )}

          {activeView === 'ultrasounds' && (
            <UltrasoundsView
              ultrasounds={workspace.ultrasounds}
              patients={workspace.patients}
              pregnancies={workspace.pregnancies}
              settings={workspace.settings}
              preselectedPregnancyId={ultrasoundPregnancyId}
              onCreateUltrasound={async (payload) => {
                await api.createUltrasound(payload);
                await loadWorkspace();
              }}
            />
          )}

          {activeView === 'analyses' && (
            <AnalysesView
              analyses={workspace.analyses}
              patients={workspace.patients}
              permissions={permissions}
              onCreateAnalysis={async (payload) => {
                await api.createAnalysis(payload);
                await loadWorkspace();
              }}
              onValidateAnalysis={async (id, summary) => {
                await api.validateAnalysis(id, summary);
                await loadWorkspace();
              }}
              onRecordResult={async (id, summary) => {
                await api.recordAnalysisResult(id, summary);
                await loadWorkspace();
              }}
            />
          )}

          {activeView === 'prescriptions' && (
            <PrescriptionsView
              prescriptions={workspace.prescriptions}
              certificates={workspace.certificates}
              patients={workspace.patients}
              pregnancies={workspace.pregnancies}
              settings={workspace.settings}
              permissions={permissions}
              onCreatePrescription={async (payload) => {
                const created = await api.createPrescription(payload);
                await loadWorkspace();
                return created;
              }}
              onCreateCertificate={async (payload) => {
                const created = await api.createCertificate(payload);
                await loadWorkspace();
                return created;
              }}
            />
          )}

          {activeView === 'billing' && (
            <BillingView
              invoices={workspace.invoices}
              patients={workspace.patients}
              settings={workspace.settings}
              onCreateInvoice={async (payload) => {
                const created = await api.createInvoice(payload);
                await loadWorkspace();
                return created;
              }}
              onPayInvoice={async (id, amount, method) => {
                await api.payInvoice(id, amount, method);
                await loadWorkspace();
              }}
              onCancelInvoice={async (id) => {
                await api.cancelInvoice(id);
                await loadWorkspace();
              }}
            />
          )}

          {activeView === 'cash-register' && (
            <CashRegisterView
              invoices={workspace.invoices}
              patients={workspace.patients}
              monthlyRevenue={workspace.historicalMonthlyRevenue}
            />
          )}

          {activeView === 'team' && (
            <TeamView
              users={workspace.users}
              currentUser={currentUser}
              onUpdateUser={async (id, payload) => {
                await api.updateTeamUser(id, payload);
                await loadWorkspace();
              }}
              onLockSession={handleLock}
            />
          )}

          {activeView === 'license' && (
            <LicenseView
              settings={workspace.settings}
              onUpdateAccount={async (payload) => {
                await api.updateAccountSettings(payload);
                await loadWorkspace();
              }}
              onActivateLicense={async (plan) => {
                await api.activateLicense(plan);
                await loadWorkspace();
              }}
            />
          )}
        </main>
      </div>

      {locked && (
        <LockScreen
          currentUser={currentUser}
          users={workspace.users}
          onUnlock={handleUnlock}
        />
      )}
    </div>
  );
}
