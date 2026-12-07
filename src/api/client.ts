import type {
  Appointment,
  ClinicSettings,
  Consultation,
  Invoice,
  LabAnalysis,
  MedicalCertificate,
  MonthlyRevenuePoint,
  Patient,
  Pregnancy,
  Prescription,
  RolePermissions,
  TeamUser,
  UltrasoundExam,
  WaitingRoomEntry,
} from '../types/clinic';

let authToken: string | null = null;

export function setAuthToken(token: string | null) {
  authToken = token;
}

export function getAuthToken(): string | null {
  return authToken;
}

async function apiFetch<T>(url: string, options: RequestInit = {}): Promise<T> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...((options.headers as Record<string, string>) || {}),
  };
  if (authToken) {
    headers.Authorization = `Bearer ${authToken}`;
  }
  const res = await fetch(url, { ...options, headers });
  if (!res.ok) {
    let errMsg = `Erreur serveur (${res.status})`;
    try {
      const data = await res.json();
      if (data?.error) errMsg = data.error;
    } catch {
      // ignore parse error
    }
    const error = new Error(errMsg) as Error & { status?: number };
    error.status = res.status;
    throw error;
  }
  const contentType = res.headers.get('content-type') || '';
  if (contentType.includes('application/json')) {
    return res.json() as Promise<T>;
  }
  return (await res.text()) as unknown as T;
}

export interface BootstrapResponse {
  token: string;
  locked: boolean;
  user: TeamUser;
  permissions: RolePermissions;
}

export interface WorkspacePayload {
  settings: ClinicSettings;
  users: TeamUser[];
  patients: Patient[];
  appointments: Appointment[];
  waitingRoom: WaitingRoomEntry[];
  pregnancies: Pregnancy[];
  ultrasounds: UltrasoundExam[];
  consultations: Consultation[];
  analyses: LabAnalysis[];
  prescriptions: Prescription[];
  certificates: MedicalCertificate[];
  invoices: Invoice[];
  historicalMonthlyRevenue: MonthlyRevenuePoint[];
}

export const api = {
  bootstrap: () => apiFetch<BootstrapResponse>('/api/auth/bootstrap', { method: 'POST' }),
  lockSession: () => apiFetch<{ locked: boolean }>('/api/auth/lock', { method: 'POST' }),
  unlockSession: (payload: { userId?: string; password: string }) =>
    apiFetch<{ locked: boolean; user: TeamUser; permissions: RolePermissions }>('/api/auth/unlock', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  getWorkspace: () => apiFetch<WorkspacePayload>('/api/workspace'),
  updateAccountSettings: (payload: Partial<ClinicSettings>) =>
    apiFetch<ClinicSettings>('/api/license/account', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  activateLicense: (plan?: string) =>
    apiFetch<ClinicSettings>('/api/license/activate', {
      method: 'POST',
      body: JSON.stringify({ plan }),
    }),
  createPatient: (payload: Partial<Patient>) =>
    apiFetch<Patient>('/api/patients', { method: 'POST', body: JSON.stringify(payload) }),
  updatePatient: (id: string, payload: Partial<Patient>) =>
    apiFetch<Patient>(`/api/patients/${id}`, { method: 'PUT', body: JSON.stringify(payload) }),
  createAppointment: (payload: Partial<Appointment>) =>
    apiFetch<Appointment>('/api/appointments', { method: 'POST', body: JSON.stringify(payload) }),
  updateAppointment: (id: string, payload: Partial<Appointment>) =>
    apiFetch<Appointment>(`/api/appointments/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),
  arriveWaitingRoom: (payload: { appointmentId?: string; patientId?: string; reason?: string }) =>
    apiFetch<WaitingRoomEntry>('/api/waiting-room/arrive', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  updateWaitingStage: (id: string, stage: string) =>
    apiFetch<WaitingRoomEntry | { removed: boolean }>(`/api/waiting-room/${id}/stage`, {
      method: 'PATCH',
      body: JSON.stringify({ stage }),
    }),
  createPregnancy: (payload: Record<string, unknown>) =>
    apiFetch<Pregnancy>('/api/pregnancies', { method: 'POST', body: JSON.stringify(payload) }),
  updatePregnancy: (id: string, payload: Record<string, unknown>) =>
    apiFetch<Pregnancy>(`/api/pregnancies/${id}`, { method: 'PATCH', body: JSON.stringify(payload) }),
  updateMilestoneStatus: (pregnancyId: string, milestoneId: string, status: string) =>
    apiFetch<Pregnancy>(`/api/pregnancies/${pregnancyId}/milestones/${milestoneId}`, {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    }),
  createUltrasound: (payload: Record<string, unknown>) =>
    apiFetch<UltrasoundExam>('/api/ultrasounds', { method: 'POST', body: JSON.stringify(payload) }),
  createConsultation: (payload: Record<string, unknown>) =>
    apiFetch<Consultation>('/api/consultations', { method: 'POST', body: JSON.stringify(payload) }),
  createAnalysis: (payload: Record<string, unknown>) =>
    apiFetch<LabAnalysis>('/api/analyses', { method: 'POST', body: JSON.stringify(payload) }),
  validateAnalysis: (id: string, resultSummary?: string) =>
    apiFetch<LabAnalysis>(`/api/analyses/${id}/validate`, {
      method: 'PATCH',
      body: JSON.stringify({ resultSummary }),
    }),
  recordAnalysisResult: (id: string, resultSummary: string) =>
    apiFetch<LabAnalysis>(`/api/analyses/${id}/result`, {
      method: 'PATCH',
      body: JSON.stringify({ resultSummary }),
    }),
  createPrescription: (payload: Record<string, unknown>) =>
    apiFetch<Prescription>('/api/prescriptions', { method: 'POST', body: JSON.stringify(payload) }),
  createCertificate: (payload: Record<string, unknown>) =>
    apiFetch<MedicalCertificate>('/api/certificates', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  createInvoice: (payload: Record<string, unknown>) =>
    apiFetch<Invoice>('/api/invoices', { method: 'POST', body: JSON.stringify(payload) }),
  payInvoice: (id: string, amountDzd: number, paymentMethod: string) =>
    apiFetch<Invoice>(`/api/invoices/${id}/pay`, {
      method: 'PATCH',
      body: JSON.stringify({ amountDzd, paymentMethod }),
    }),
  cancelInvoice: (id: string) =>
    apiFetch<Invoice>(`/api/invoices/${id}/cancel`, { method: 'PATCH' }),
  updateTeamUser: (id: string, payload: { active?: boolean; password?: string }) =>
    apiFetch<TeamUser>(`/api/team/${id}`, { method: 'PATCH', body: JSON.stringify(payload) }),
};
