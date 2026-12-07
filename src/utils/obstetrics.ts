import type {
  Appointment,
  LabAnalysis,
  MedicationCatalogItem,
  Patient,
  Pregnancy,
  PregnancyMilestone,
  RolePermissions,
  UserRole,
} from '../types/clinic';

const MS_PER_DAY = 86_400_000;

export function parseIsoDateUTC(iso: string): Date {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso.trim());
  if (!match) {
    throw new Error(`Invalid ISO date: ${iso}`);
  }
  const year = Number(match[1]);
  const month = Number(match[2]) - 1;
  const day = Number(match[3]);
  return new Date(Date.UTC(year, month, day));
}

export function formatDateISO(date: Date): string {
  const y = date.getUTCFullYear();
  const m = String(date.getUTCMonth() + 1).padStart(2, '0');
  const d = String(date.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function addDaysISO(iso: string, days: number): string {
  const dt = parseIsoDateUTC(iso);
  dt.setUTCDate(dt.getUTCDate() + days);
  return formatDateISO(dt);
}

export function diffDaysISO(fromIso: string, toIso: string): number {
  const from = parseIsoDateUTC(fromIso).getTime();
  const to = parseIsoDateUTC(toIso).getTime();
  return Math.round((to - from) / MS_PER_DAY);
}

export function formatDateFR(iso: string): string {
  if (!iso) return '—';
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso.trim());
  if (!match) return iso;
  return `${match[3]}/${match[2]}/${match[1]}`;
}

export function formatLongDateFR(iso: string): string {
  const date = parseIsoDateUTC(iso);
  const formatted = new Intl.DateTimeFormat('fr-FR', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(date);
  return formatted.charAt(0).toUpperCase() + formatted.slice(1);
}

export function formatDZD(amount: number): string {
  const rounded = Math.round(amount);
  const formatted = new Intl.NumberFormat('fr-FR').format(rounded).replace(/\u202f|\u00a0/g, ' ');
  return `${formatted} DA`;
}

export function calculateAge(dobIso: string, refIso: string): number {
  const dob = parseIsoDateUTC(dobIso);
  const ref = parseIsoDateUTC(refIso);
  let age = ref.getUTCFullYear() - dob.getUTCFullYear();
  const mDiff = ref.getUTCMonth() - dob.getUTCMonth();
  if (mDiff < 0 || (mDiff === 0 && ref.getUTCDate() < dob.getUTCDate())) {
    age--;
  }
  return Math.max(0, age);
}

export interface PregnancyCalculation {
  totalDays: number;
  gestationalWeeks: number;
  gestationalDays: number;
  formattedTerm: string;
  conceptionDateIso: string;
  dpaIso: string;
  trimester: 1 | 2 | 3;
  trimesterLabel: string;
  progressPercent: number;
  daysRemaining: number;
}

/**
 * Standard obstetric calculation on 280 days (40 SA) from DDR,
 * matching reference: DDR 2026-02-22 at 2026-11-17 -> 38 SA + 2 j,
 * conception 2026-03-08 (+14d), DPA 2026-11-29 (+280d).
 */
export function calculatePregnancyDates(
  ddrIso: string,
  referenceDateIso: string
): PregnancyCalculation {
  const totalDays = Math.max(0, diffDaysISO(ddrIso, referenceDateIso));
  const gestationalWeeks = Math.floor(totalDays / 7);
  const gestationalDays = totalDays % 7;
  const formattedTerm = `${gestationalWeeks} SA + ${gestationalDays} j`;
  const conceptionDateIso = addDaysISO(ddrIso, 14);
  const dpaIso = addDaysISO(ddrIso, 280);
  const daysRemaining = diffDaysISO(referenceDateIso, dpaIso);

  let trimester: 1 | 2 | 3 = 1;
  let trimesterLabel = '1er trimestre';
  if (gestationalWeeks >= 28) {
    trimester = 3;
    trimesterLabel = '3e trimestre';
  } else if (gestationalWeeks >= 15) {
    trimester = 2;
    trimesterLabel = '2e trimestre';
  }

  const progressPercent = Math.min(100, Math.max(0, Math.round((totalDays / 280) * 100)));

  return {
    totalDays,
    gestationalWeeks,
    gestationalDays,
    formattedTerm,
    conceptionDateIso,
    dpaIso,
    trimester,
    trimesterLabel,
    progressPercent,
    daysRemaining,
  };
}

const MILESTONE_TEMPLATES: Omit<PregnancyMilestone, 'startDate' | 'endDate' | 'status'>[] = [
  {
    id: 'm-cpn1',
    title: 'Première consultation prénatale (déclaration de grossesse)',
    periodLabel: '6–13 SA',
    startWeek: 6,
    endWeek: 13,
  },
  {
    id: 'm-bilan1',
    title: 'Bilan prénatal initial',
    periodLabel: '6–13 SA',
    startWeek: 6,
    endWeek: 13,
  },
  {
    id: 'm-echo1',
    title: 'Échographie du 1er trimestre (datation, clarté nucale)',
    periodLabel: '11–13 SA',
    startWeek: 11,
    endWeek: 13,
  },
  {
    id: 'm-cpn4',
    title: 'Consultation prénatale du 4e mois',
    periodLabel: '15–19 SA',
    startWeek: 15,
    endWeek: 19,
  },
  {
    id: 'm-cpn5',
    title: 'Consultation prénatale du 5e mois',
    periodLabel: '20–23 SA',
    startWeek: 20,
    endWeek: 23,
  },
  {
    id: 'm-echo2',
    title: 'Échographie morphologique (2e trimestre)',
    periodLabel: '20–25 SA',
    startWeek: 20,
    endWeek: 25,
  },
  {
    id: 'm-cpn6',
    title: 'Consultation prénatale du 6e mois',
    periodLabel: '24–27 SA',
    startWeek: 24,
    endWeek: 27,
  },
  {
    id: 'm-dg',
    title: 'Dépistage du diabète gestationnel',
    periodLabel: '24–28 SA',
    startWeek: 24,
    endWeek: 28,
  },
  {
    id: 'm-cpn7',
    title: 'Consultation prénatale du 7e mois',
    periodLabel: '28–32 SA',
    startWeek: 28,
    endWeek: 32,
  },
  {
    id: 'm-echo3',
    title: 'Échographie du 3e trimestre',
    periodLabel: '30–35 SA',
    startWeek: 30,
    endWeek: 35,
  },
  {
    id: 'm-cpn8',
    title: 'Consultation prénatale du 8e mois',
    periodLabel: '33–36 SA',
    startWeek: 33,
    endWeek: 36,
  },
  {
    id: 'm-strepto',
    title: 'Prélèvement vaginal (streptocoque B)',
    periodLabel: '34–37 SA',
    startWeek: 34,
    endWeek: 37,
  },
  {
    id: 'm-cpn9',
    title: 'Consultation prénatale du 9e mois',
    periodLabel: '37–41 SA',
    startWeek: 37,
    endWeek: 41,
  },
];

export function generatePregnancyMilestones(
  ddrIso: string,
  defaultStatus: PregnancyMilestone['status'] = 'a_faire'
): PregnancyMilestone[] {
  return MILESTONE_TEMPLATES.map((tpl) => ({
    ...tpl,
    startDate: addDaysISO(ddrIso, tpl.startWeek * 7),
    endDate: addDaysISO(ddrIso, tpl.endWeek * 7 + 6),
    status: defaultStatus,
  }));
}

export interface ClinicalAlert {
  id: string;
  severity: 'warning' | 'info' | 'danger';
  patientId: string;
  patientName: string;
  pregnancyId?: string;
  message: string;
  category: 'terme' | 'depistage' | 'risque' | 'analyse' | 'rdv';
}

export function computePregnancyAlerts(
  pregnancy: Pregnancy,
  patient: Patient,
  referenceDateIso: string
): ClinicalAlert[] {
  const alerts: ClinicalAlert[] = [];
  if (pregnancy.status !== 'En cours') return alerts;

  const calc = calculatePregnancyDates(pregnancy.ddrCorrected || pregnancy.ddrDeclared, referenceDateIso);
  const fullName = `${patient.lastName.toUpperCase()} ${patient.firstName}`;

  if (calc.daysRemaining <= 21 && calc.daysRemaining >= -14) {
    const label =
      calc.daysRemaining >= 0
        ? `Terme approchant : DPA le ${formatDateFR(calc.dpaIso)} (dans ${calc.daysRemaining} j)`
        : `Terme dépassé : DPA le ${formatDateFR(calc.dpaIso)} (+${Math.abs(calc.daysRemaining)} j)`;
    alerts.push({
      id: `al-terme-${pregnancy.id}`,
      severity: 'warning',
      patientId: patient.id,
      patientName: fullName,
      pregnancyId: pregnancy.id,
      message: label,
      category: 'terme',
    });
  }

  const dgMilestone = pregnancy.milestones.find((m) => m.id === 'm-dg');
  if (
    dgMilestone &&
    calc.gestationalWeeks >= 24 &&
    (dgMilestone.status === 'non_enregistre' || dgMilestone.status === 'a_faire')
  ) {
    alerts.push({
      id: `al-dg-${pregnancy.id}`,
      severity: 'warning',
      patientId: patient.id,
      patientName: fullName,
      pregnancyId: pregnancy.id,
      message:
        'Dépistage du diabète gestationnel (selon facteurs de risque) : aucun enregistrement (24–28 SA)',
      category: 'depistage',
    });
  }

  if (pregnancy.riskFactors.length > 0) {
    alerts.push({
      id: `al-risk-${pregnancy.id}`,
      severity: 'info',
      patientId: patient.id,
      patientName: fullName,
      pregnancyId: pregnancy.id,
      message: `Facteurs de risque documentés : ${pregnancy.riskFactors.join(', ')}`,
      category: 'risque',
    });
  }

  return alerts;
}

export function computeDashboardAlerts(
  pregnancies: Pregnancy[],
  patients: Patient[],
  analyses: LabAnalysis[],
  appointments: Appointment[],
  referenceDateIso: string
): ClinicalAlert[] {
  const patientMap = new Map(patients.map((p) => [p.id, p]));
  const alerts: ClinicalAlert[] = [];

  for (const appt of appointments) {
    if (appt.status === 'non_honore') {
      const p = patientMap.get(appt.patientId);
      if (p) {
        alerts.push({
          id: `al-rdv-${appt.id}`,
          severity: 'warning',
          patientId: p.id,
          patientName: `${p.lastName.toUpperCase()} ${p.firstName}`,
          message: `Rendez-vous non honoré(s) : ${formatDateFR(appt.date)}`,
          category: 'rdv',
        });
      }
    }
  }

  const pendingByPatient = new Map<string, number>();
  for (const analysis of analyses) {
    if (analysis.status === 'a_valider') {
      pendingByPatient.set(analysis.patientId, (pendingByPatient.get(analysis.patientId) || 0) + 1);
    }
  }
  for (const [patientId, count] of pendingByPatient.entries()) {
    const p = patientMap.get(patientId);
    if (p) {
      alerts.push({
        id: `al-ana-${patientId}`,
        severity: 'warning',
        patientId: p.id,
        patientName: `${p.lastName.toUpperCase()} ${p.firstName}`,
        message: `${count} résultat(s) d'analyses à valider`,
        category: 'analyse',
      });
    }
  }

  for (const preg of pregnancies) {
    const p = patientMap.get(preg.patientId);
    if (!p) continue;
    const pregAlerts = computePregnancyAlerts(preg, p, referenceDateIso);
    for (const a of pregAlerts) {
      if (a.category === 'terme' || a.category === 'depistage') {
        alerts.push(a);
      }
    }
  }

  return alerts;
}

export const MEDICATION_CATALOG: MedicationCatalogItem[] = [
  {
    id: 'med-paracetamol',
    name: 'Paracétamol',
    form: 'Comprimé',
    defaultDosage: '500 mg',
    defaultPosology: '1 comprimé toutes les 6 h si douleur ou fièvre',
    defaultDuration: '5 jours',
    defaultQuantity: '1 boîte',
  },
  {
    id: 'med-ibuprofene',
    name: 'Ibuprofène',
    form: 'Comprimé',
    defaultDosage: '200 mg',
    defaultPosology: '1 comprimé 3 fois/jour après les repas',
    defaultDuration: '5 jours',
    defaultQuantity: '1 boîte',
    contraindicatedFromWeek: 24,
    pregnancyWarning: 'AINS contre-indiqué à partir de 24 SA.',
  },
  {
    id: 'med-diclofenac',
    name: 'Diclofénac',
    form: 'Comprimé',
    defaultDosage: '50 mg',
    defaultPosology: '1 comprimé matin et soir',
    defaultDuration: '5 jours',
    defaultQuantity: '1 boîte',
    contraindicatedFromWeek: 24,
    pregnancyWarning: 'AINS contre-indiqué à partir de 24 SA.',
  },
  {
    id: 'med-amox',
    name: 'Amoxicilline',
    form: 'Gélule',
    defaultDosage: '1 g',
    defaultPosology: '1 gélule matin et soir',
    defaultDuration: '7 jours',
    defaultQuantity: '2 boîtes',
  },
  {
    id: 'med-fer',
    name: 'Fumarate ferreux + Acide folique',
    form: 'Comprimé',
    defaultDosage: '200 mg / 0,4 mg',
    defaultPosology: '1 comprimé par jour le matin à jeun',
    defaultDuration: '30 jours',
    defaultQuantity: '1 boîte',
  },
  {
    id: 'med-acide-folique',
    name: 'Acide folique',
    form: 'Comprimé',
    defaultDosage: '5 mg',
    defaultPosology: '1 comprimé par jour',
    defaultDuration: '30 jours',
    defaultQuantity: '1 boîte',
  },
  {
    id: 'med-spasfon',
    name: 'Phloroglucinol',
    form: 'Comprimé orodispersible',
    defaultDosage: '80 mg',
    defaultPosology: '2 comprimés en cas de contractions ou spasmes',
    defaultDuration: '7 jours',
    defaultQuantity: '1 boîte',
  },
  {
    id: 'med-progesterone',
    name: 'Progestérone micronisée',
    form: 'Capsule molle vaginale',
    defaultDosage: '200 mg',
    defaultPosology: '1 capsule le soir au coucher par voie vaginale',
    defaultDuration: '30 jours',
    defaultQuantity: '2 boîtes',
  },
  {
    id: 'med-cipro',
    name: 'Ciprofloxacine',
    form: 'Comprimé',
    defaultDosage: '500 mg',
    defaultPosology: '1 comprimé matin et soir',
    defaultDuration: '7 jours',
    defaultQuantity: '1 boîte',
    contraindicatedAllPregnancy: true,
    pregnancyWarning: 'Fluoroquinolone déconseillée pendant toute la grossesse.',
  },
  {
    id: 'med-isotret',
    name: 'Isotrétinoïne',
    form: 'Capsule',
    defaultDosage: '20 mg',
    defaultPosology: '1 capsule par jour',
    defaultDuration: '30 jours',
    defaultQuantity: '1 boîte',
    contraindicatedAllPregnancy: true,
    pregnancyWarning: 'Tératogène majeur — contre-indication absolue pendant la grossesse.',
  },
];

export function checkDrugSafety(
  medication: MedicationCatalogItem,
  gestationalWeeks: number | null
): string | undefined {
  if (gestationalWeeks === null) return undefined;
  if (medication.contraindicatedAllPregnancy) {
    return `Grossesse en cours (${gestationalWeeks} SA) : ${medication.pregnancyWarning}`;
  }
  if (
    typeof medication.contraindicatedFromWeek === 'number' &&
    gestationalWeeks >= medication.contraindicatedFromWeek
  ) {
    return `Grossesse en cours (${gestationalWeeks} SA) : ${medication.pregnancyWarning}`;
  }
  return undefined;
}

export function formatWhatsAppReminder(params: {
  patient: Patient;
  clinicName: string;
  clinicPhone: string;
  appointmentDateIso: string;
  appointmentTime: string;
}): string {
  const dateObj = parseIsoDateUTC(params.appointmentDateIso);
  const longDate = new Intl.DateTimeFormat('fr-FR', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(dateObj);
  return `Bonjour Mme ${params.patient.lastName.toUpperCase()} ${params.patient.firstName}, nous vous rappelons votre rendez-vous au ${params.clinicName} le ${longDate} à ${params.appointmentTime}. Merci de nous prévenir en cas d'empêchement au ${params.clinicPhone}.`;
}

export function getRolePermissions(role: UserRole): RolePermissions {
  switch (role) {
    case 'gynecologue':
      return {
        canViewMedical: true,
        canEditMedical: true,
        canValidateAnalyses: true,
        canPrescribe: true,
        canViewPatients: true,
        canManageAppointments: true,
        canManageBilling: true,
        canManageAdmin: true,
      };
    case 'sage_femme':
      return {
        canViewMedical: true,
        canEditMedical: true,
        canValidateAnalyses: false,
        canPrescribe: false,
        canViewPatients: true,
        canManageAppointments: true,
        canManageBilling: false,
        canManageAdmin: false,
      };
    case 'secretaire':
      return {
        canViewMedical: false,
        canEditMedical: false,
        canValidateAnalyses: false,
        canPrescribe: false,
        canViewPatients: true,
        canManageAppointments: true,
        canManageBilling: true,
        canManageAdmin: false,
      };
    case 'comptable':
      return {
        canViewMedical: false,
        canEditMedical: false,
        canValidateAnalyses: false,
        canPrescribe: false,
        canViewPatients: false,
        canManageAppointments: false,
        canManageBilling: true,
        canManageAdmin: false,
      };
    case 'administrateur':
      return {
        canViewMedical: false,
        canEditMedical: false,
        canValidateAnalyses: false,
        canPrescribe: false,
        canViewPatients: false,
        canManageAppointments: false,
        canManageBilling: false,
        canManageAdmin: true,
      };
  }
}

export function getGreetingByHour(hour: number): string {
  if (hour < 12) return 'Bonjour';
  if (hour < 18) return 'Bon après-midi';
  return 'Bonsoir';
}
