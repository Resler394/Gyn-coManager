export type UserRole =
  | 'gynecologue'
  | 'sage_femme'
  | 'secretaire'
  | 'comptable'
  | 'administrateur';

export interface TeamUser {
  id: string;
  initials: string;
  name: string;
  role: UserRole;
  roleLabel: string;
  permissionsSummary: string;
  active: boolean;
  hasPassword: boolean;
}

export interface Patient {
  id: string;
  dossierNumber: string;
  lastName: string;
  firstName: string;
  dateOfBirth: string; // YYYY-MM-DD
  phone: string;
  email?: string;
  address?: string;
  bloodGroup: string;
  gravidity: number; // G
  parity: number; // P
  allergies: string;
  medicalHistory: string;
  surgicalHistory: string;
  obstetricHistory: string;
  createdAt: string;
}

export type AppointmentType =
  | 'Suivi de grossesse'
  | 'Échographie'
  | 'Consultation'
  | 'Contrôle'
  | 'Urgence';

export type AppointmentStatus =
  | 'planifie'
  | 'confirme'
  | 'arrive'
  | 'en_attente'
  | 'en_consultation'
  | 'termine'
  | 'annule'
  | 'non_honore';

export interface Appointment {
  id: string;
  patientId: string;
  date: string; // YYYY-MM-DD
  time: string; // HH:MM
  type: AppointmentType;
  status: AppointmentStatus;
  whatsappSent: boolean;
  confirmed: boolean;
  notes?: string;
}

export type WaitingStage = 'arrivee' | 'en_attente' | 'en_consultation';

export interface WaitingRoomEntry {
  id: string;
  patientId: string;
  appointmentId?: string;
  orderNumber: number;
  arrivedAt: string; // HH:MM
  appointmentTime?: string; // HH:MM
  reason: AppointmentType;
  stage: WaitingStage;
  stageEnteredAt: string; // ISO
}

export type MilestoneStatus = 'realise' | 'prescrit' | 'a_faire' | 'non_enregistre';

export interface PregnancyMilestone {
  id: string;
  title: string;
  periodLabel: string;
  startWeek: number;
  endWeek: number;
  startDate: string; // YYYY-MM-DD
  endDate: string; // YYYY-MM-DD
  status: MilestoneStatus;
}

export interface Pregnancy {
  id: string;
  code: string; // e.g. G2026-0004
  patientId: string;
  ddrDeclared: string; // YYYY-MM-DD
  ddrCorrected: string; // YYYY-MM-DD
  ultrasoundDatingNote?: string;
  pregnancyType: 'Unique' | 'Gémellaire';
  status: 'En cours' | 'Accouchée' | 'Interrompue';
  riskFactors: string[];
  obstetricNotes: string;
  milestones: PregnancyMilestone[];
  createdAt: string;
}

export interface UltrasoundExam {
  id: string;
  patientId: string;
  pregnancyId?: string;
  date: string; // YYYY-MM-DD
  examType: string;
  gestationalTermAtExam?: string;
  lcc?: number;
  clarteNucale?: number;
  bip?: number;
  perimetreCranien?: number;
  perimetreAbdominal?: number;
  longueurFemorale?: number;
  estimationPoidsFoetal?: number;
  activiteCardiaque?: number;
  presentation?: string;
  placenta?: string;
  liquideAmniotique?: string;
  conclusion: string;
  createdAt: string;
}

export interface Consultation {
  id: string;
  patientId: string;
  pregnancyId?: string;
  date: string; // YYYY-MM-DD
  time: string; // HH:MM
  practitionerName: string;
  motif: string;
  bloodPressure?: string;
  weightKg?: number;
  temperature?: number;
  uterineHeightCm?: number;
  fetalHeartRate?: number;
  clinicalExam: string;
  diagnosis: string;
  conduct: string;
}

export type AnalysisStatus = 'prescrite' | 'a_valider' | 'validee';

export interface LabAnalysis {
  id: string;
  patientId: string;
  pregnancyId?: string;
  title: string;
  category: string;
  prescribedDate: string; // YYYY-MM-DD
  resultDate?: string; // YYYY-MM-DD
  resultSummary?: string;
  abnormalFlag?: boolean;
  status: AnalysisStatus;
  validatedBy?: string;
}

export interface MedicationCatalogItem {
  id: string;
  name: string;
  form: string;
  defaultDosage: string;
  defaultPosology: string;
  defaultDuration: string;
  defaultQuantity: string;
  pregnancyWarning?: string;
  contraindicatedFromWeek?: number;
  contraindicatedAllPregnancy?: boolean;
}

export interface PrescriptionLine {
  id: string;
  medicationName: string;
  form: string;
  dosage: string;
  posology: string;
  duration: string;
  quantity: string;
  warning?: string;
}

export interface Prescription {
  id: string;
  patientId: string;
  date: string; // YYYY-MM-DD
  practitionerName: string;
  lines: PrescriptionLine[];
  recommendations: string;
}

export interface MedicalCertificate {
  id: string;
  patientId: string;
  date: string; // YYYY-MM-DD
  type:
    | 'Certificat de grossesse'
    | 'Arrêt de travail / Repos prénatal'
    | 'Certificat de consultation'
    | 'Certificat médical descriptif';
  title: string;
  content: string;
  practitionerName: string;
}

export type PaymentMethod = 'Espèces' | 'Carte CIB' | 'Chèque' | 'Virement';

export interface Invoice {
  id: string;
  number: string;
  patientId: string;
  date: string; // YYYY-MM-DD
  time: string; // HH:MM
  label: string;
  category: 'Consultation' | 'Échographie' | 'Acte' | 'Suivi';
  tariffDzd: number;
  discountDzd: number;
  paidDzd: number;
  paymentMethod: PaymentMethod;
  status: 'soldee' | 'partielle' | 'impayee' | 'annulee';
}

export interface MonthlyRevenuePoint {
  monthKey: string; // YYYY-MM
  label: string; // Déc. 25
  amountDzd: number;
}

export interface ClinicSettings {
  clinicName: string;
  specialty: string;
  address: string;
  city: string;
  phone: string;
  doctorName: string;
  orderNumber: string;
  accountEmail: string;
  trialStartedAt: string; // ISO
  trialDaysTotal: number;
  licenseStatus: 'trial' | 'active' | 'expired';
  licensePlan?: string;
  licenseActivatedAt?: string;
  licenseId?: string;
}

export interface ClinicDatabase {
  settings: ClinicSettings;
  users: (TeamUser & { passwordHash: string | null })[];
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

export interface RolePermissions {
  canViewMedical: boolean;
  canEditMedical: boolean;
  canValidateAnalyses: boolean;
  canPrescribe: boolean;
  canViewPatients: boolean;
  canManageAppointments: boolean;
  canManageBilling: boolean;
  canManageAdmin: boolean;
}
