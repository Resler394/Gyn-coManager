import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calculatePregnancyDates,
  checkDrugSafety,
  computePregnancyAlerts,
  formatDateFR,
  formatDZD,
  formatWhatsAppReminder,
  generatePregnancyMilestones,
  getRolePermissions,
  MEDICATION_CATALOG,
} from './obstetrics';
import type { Patient, Pregnancy } from '../types/clinic';

test('calculatePregnancyDates computes exact SA + j, conception date, and DPA', () => {
  const result = calculatePregnancyDates('2026-02-22', '2026-11-17');
  assert.equal(result.gestationalWeeks, 38);
  assert.equal(result.gestationalDays, 2);
  assert.equal(result.formattedTerm, '38 SA + 2 j');
  assert.equal(result.conceptionDateIso, '2026-03-08');
  assert.equal(result.dpaIso, '2026-11-29');
  assert.equal(result.daysRemaining, 12);
  assert.equal(result.trimester, 3);
});

test('generatePregnancyMilestones generates 13 structured prenatal stages', () => {
  const milestones = generatePregnancyMilestones('2026-02-22', 'a_faire');
  assert.equal(milestones.length, 13);
  assert.equal(milestones[0].periodLabel, '6–13 SA');
  assert.equal(milestones[7].id, 'm-dg');
  assert.equal(milestones[12].periodLabel, '37–41 SA');
});

test('checkDrugSafety flags NSAIDs from 24 SA onwards and allows Paracetamol', () => {
  const ibu = MEDICATION_CATALOG.find((m) => m.id === 'med-ibuprofene')!;
  const para = MEDICATION_CATALOG.find((m) => m.id === 'med-paracetamol')!;

  const warningAt38 = checkDrugSafety(ibu, 38);
  assert.ok(warningAt38?.includes('AINS contre-indiqué à partir de 24 SA'));

  const warningAt16 = checkDrugSafety(ibu, 16);
  assert.equal(warningAt16, undefined);

  const paraWarning = checkDrugSafety(para, 38);
  assert.equal(paraWarning, undefined);
});

test('computePregnancyAlerts detects approaching term, missing DG screening, and risk factors', () => {
  const patient: Patient = {
    id: 'pat-1',
    dossierNumber: '2026-0004',
    lastName: 'MANSOURI',
    firstName: 'Lina',
    dateOfBirth: '1995-11-20',
    phone: '0770 45 11 22',
    bloodGroup: 'B+',
    gravidity: 2,
    parity: 1,
    allergies: 'Aucune connue',
    medicalHistory: '',
    surgicalHistory: 'Césarienne en 2022',
    obstetricHistory: '2022 : césarienne à 39 SA',
    createdAt: '2026-04-01',
  };
  const milestones = generatePregnancyMilestones('2026-02-22', 'realise');
  const dg = milestones.find((m) => m.id === 'm-dg')!;
  dg.status = 'non_enregistre';

  const pregnancy: Pregnancy = {
    id: 'preg-1',
    code: 'G2026-0004',
    patientId: 'pat-1',
    ddrDeclared: '2026-02-22',
    ddrCorrected: '2026-02-22',
    pregnancyType: 'Unique',
    status: 'En cours',
    riskFactors: ['Utérus cicatriciel (1 césarienne(s))'],
    obstetricNotes: '',
    milestones,
    createdAt: '2026-04-01',
  };

  const alerts = computePregnancyAlerts(pregnancy, patient, '2026-11-17');
  assert.equal(alerts.length, 3);
  assert.ok(alerts.some((a) => a.category === 'terme' && a.message.includes('29/11/2026')));
  assert.ok(alerts.some((a) => a.category === 'depistage'));
  assert.ok(alerts.some((a) => a.category === 'risque'));
});

test('formatDZD, formatDateFR, and WhatsApp reminder produce expected Algerian clinic formatting', () => {
  assert.equal(formatDZD(2500), '2 500 DA');
  assert.equal(formatDateFR('2026-11-18'), '18/11/2026');

  const msg = formatWhatsAppReminder({
    patient: {
      id: 'p1',
      dossierNumber: '2026-0004',
      lastName: 'Mansouri',
      firstName: 'Lina',
      dateOfBirth: '1995-11-20',
      phone: '0770 45 11 22',
      bloodGroup: 'B+',
      gravidity: 2,
      parity: 1,
      allergies: '',
      medicalHistory: '',
      surgicalHistory: '',
      obstetricHistory: '',
      createdAt: '2026-04-01',
    },
    clinicName: 'Cabinet de Gynécologie El Amel',
    clinicPhone: '0555 12 34 56',
    appointmentDateIso: '2026-11-18',
    appointmentTime: '09:00',
  });
  assert.ok(msg.includes('Mme MANSOURI Lina'));
  assert.ok(msg.includes('mercredi 18 novembre 2026 à 09:00'));
  assert.ok(msg.includes('0555 12 34 56'));
});

test('getRolePermissions enforces RBAC boundaries across 5 roles', () => {
  assert.equal(getRolePermissions('gynecologue').canValidateAnalyses, true);
  assert.equal(getRolePermissions('sage_femme').canValidateAnalyses, false);
  assert.equal(getRolePermissions('sage_femme').canViewMedical, true);
  assert.equal(getRolePermissions('secretaire').canViewMedical, false);
  assert.equal(getRolePermissions('secretaire').canManageBilling, true);
  assert.equal(getRolePermissions('comptable').canViewPatients, false);
  assert.equal(getRolePermissions('administrateur').canViewMedical, false);
  assert.equal(getRolePermissions('administrateur').canManageAdmin, true);
});
