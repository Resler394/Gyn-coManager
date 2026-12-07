import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import type { ClinicDatabase, MonthlyRevenuePoint, TeamUser } from '../src/types/clinic';
import { addDaysISO, formatDateISO, generatePregnancyMilestones } from '../src/utils/obstetrics';

const DATA_DIR = path.resolve(process.cwd(), 'data');
const DB_PATH = path.join(DATA_DIR, 'cabinet-db.json');

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  const parts = storedHash.split(':');
  if (parts.length !== 2) return false;
  const [salt, keyHex] = parts;
  if (!salt || !keyHex) return false;
  const derived = crypto.scryptSync(password, salt, 64);
  const keyBuf = Buffer.from(keyHex, 'hex');
  if (derived.length !== keyBuf.length) return false;
  return crypto.timingSafeEqual(derived, keyBuf);
}

function buildMonthlyHistory(todayIso: string): MonthlyRevenuePoint[] {
  const monthNames = [
    'Jan.',
    'Fév.',
    'Mar.',
    'Avr.',
    'Mai',
    'Jui.',
    'Jul.',
    'Aoû.',
    'Sep.',
    'Oct.',
    'Nov.',
    'Déc.',
  ];
  const sampleHeights = [
    2500, 3000, 4500, 4000, 5500, 6000, 9500, 62000, 144000, 146000, 154000, 81500,
  ];
  const [yearStr, monthStr] = todayIso.split('-');
  const curYear = Number(yearStr);
  const curMonth = Number(monthStr) - 1; // 0-indexed

  const points: MonthlyRevenuePoint[] = [];
  for (let i = 11; i >= 0; i--) {
    const d = new Date(Date.UTC(curYear, curMonth - i, 1));
    const y = d.getUTCFullYear();
    const m = d.getUTCMonth();
    const monthKey = `${y}-${String(m + 1).padStart(2, '0')}`;
    const label = `${monthNames[m]} ${String(y).slice(-2)}`;
    points.push({
      monthKey,
      label,
      amountDzd: sampleHeights[11 - i],
    });
  }
  return points;
}

export function createSeedDatabase(todayIso: string = formatDateISO(new Date())): ClinicDatabase {
  const ddrLina = addDaysISO(todayIso, -(38 * 7 + 2));
  const ddrFatima = addDaysISO(todayIso, -(24 * 7 + 3));
  const ddrNadiaC = addDaysISO(todayIso, -(18 * 7 + 1));
  const ddrSamira = addDaysISO(todayIso, -(30 * 7 + 4));
  const tomorrowIso = addDaysISO(todayIso, 1);

  const linaMilestones = generatePregnancyMilestones(ddrLina, 'realise');
  const dgLina = linaMilestones.find((m) => m.id === 'm-dg');
  if (dgLina) dgLina.status = 'non_enregistre';
  const streptoLina = linaMilestones.find((m) => m.id === 'm-strepto');
  if (streptoLina) streptoLina.status = 'prescrit';

  const fatimaMilestones = generatePregnancyMilestones(ddrFatima, 'realise').map((m, idx) =>
    idx > 6 ? { ...m, status: 'a_faire' as const } : m
  );

  const nadiaMilestones = generatePregnancyMilestones(ddrNadiaC, 'realise').map((m, idx) =>
    idx > 3 ? { ...m, status: 'a_faire' as const } : m
  );

  const samiraMilestones = generatePregnancyMilestones(ddrSamira, 'realise').map((m, idx) =>
    idx > 8 ? { ...m, status: 'a_faire' as const } : m
  );

  return {
    settings: {
      clinicName: 'Cabinet de Gynécologie El Amel',
      specialty: 'Gynécologie-Obstétrique',
      address: '12, rue Didouche Mourad, Alger Centre',
      city: 'Alger Centre',
      phone: '0555 12 34 56',
      doctorName: 'Dr Nadia Belkacem',
      orderNumber: '16/1234',
      accountEmail: 'dr.belkacem@cabinet-elamel.dz',
      trialStartedAt: todayIso,
      trialDaysTotal: 10,
      licenseStatus: 'trial',
      licensePlan: 'Essai gratuit 10 jours',
    },
    users: [
      {
        id: 'usr-nadia',
        initials: 'DB',
        name: 'Dr Nadia Belkacem',
        role: 'gynecologue',
        roleLabel: 'Gynécologue',
        permissionsSummary:
          'Accès complet : dossiers médicaux, consultations, grossesses, échographies, prescriptions, validation des résultats, finances, administration',
        active: true,
        hasPassword: false,
        passwordHash: null,
      },
      {
        id: 'usr-samia',
        initials: 'SR',
        name: 'Samia Rahmani (sage-femme)',
        role: 'sage_femme',
        roleLabel: 'Sage-femme',
        permissionsSummary:
          'Dossiers médicaux, consultations prénatales, suivi des grossesses, échographies, analyses (sans validation), documents',
        active: true,
        hasPassword: false,
        passwordHash: null,
      },
      {
        id: 'usr-amel',
        initials: 'A',
        name: 'Amel (secrétariat)',
        role: 'secretaire',
        roleLabel: 'Secrétaire',
        permissionsSummary:
          "Patientes (sans données médicales), rendez-vous, salle d'attente, encaissements, caisse",
        active: true,
        hasPassword: false,
        passwordHash: null,
      },
      {
        id: 'usr-rachid',
        initials: 'R',
        name: 'Rachid (comptabilité)',
        role: 'comptable',
        roleLabel: 'Comptable',
        permissionsSummary:
          'Factures, paiements, corrections et annulations, caisse, rapports financiers',
        active: true,
        hasPassword: false,
        passwordHash: null,
      },
      {
        id: 'usr-admin',
        initials: 'A',
        name: 'Administrateur',
        role: 'administrateur',
        roleLabel: 'Administrateur',
        permissionsSummary:
          "Paramètres, utilisateurs, sauvegarde, journal d'audit — sans accès aux dossiers médicaux",
        active: true,
        hasPassword: false,
        passwordHash: null,
      },
    ],
    patients: [
      {
        id: 'pat-lina',
        dossierNumber: '2026-0004',
        lastName: 'MANSOURI',
        firstName: 'Lina',
        dateOfBirth: '1995-11-20',
        phone: '0770 45 11 22',
        email: 'lina.mansouri@mail.dz',
        address: 'Hydra, Alger',
        bloodGroup: 'B+',
        gravidity: 2,
        parity: 1,
        allergies: 'Aucune allergie connue',
        medicalHistory: 'Aucun antécédent médical particulier',
        surgicalHistory: 'Utérus cicatriciel (1 césarienne)',
        obstetricHistory: '2022 : césarienne à 39 SA pour présentation du siège, fille 3 100 g.',
        createdAt: addDaysISO(todayIso, -220),
      },
      {
        id: 'pat-fatima',
        dossierNumber: '2026-0001',
        lastName: 'BOUDIAF',
        firstName: 'Fatima Zohra',
        dateOfBirth: '1992-04-12',
        phone: '0551 23 44 10',
        address: 'Kouba, Alger',
        bloodGroup: 'O+',
        gravidity: 1,
        parity: 0,
        allergies: 'Pénicilline',
        medicalHistory: 'Hypothyroïdie substituée (Lévothyrox 50 µg)',
        surgicalHistory: 'Appendicectomie (2014)',
        obstetricHistory: 'Primigeste',
        createdAt: addDaysISO(todayIso, -180),
      },
      {
        id: 'pat-cherif',
        dossierNumber: '2026-0002',
        lastName: 'CHERIF',
        firstName: 'Nadia',
        dateOfBirth: '1990-08-03',
        phone: '0661 88 90 12',
        address: 'Bab El Oued, Alger',
        bloodGroup: 'A+',
        gravidity: 3,
        parity: 2,
        allergies: 'Aucune connue',
        medicalHistory: 'Anémie ferriprive traitée',
        surgicalHistory: 'RAS',
        obstetricHistory: '2018 AVB 3 400 g · 2021 AVB 3 250 g',
        createdAt: addDaysISO(todayIso, -140),
      },
      {
        id: 'pat-sonia',
        dossierNumber: '2026-0003',
        lastName: 'AIT AHMED',
        firstName: 'Sonia',
        dateOfBirth: '1997-01-19',
        phone: '0550 77 18 33',
        address: 'Ben Aknoun, Alger',
        bloodGroup: 'A-',
        gravidity: 1,
        parity: 0,
        allergies: 'Aucune connue',
        medicalHistory: 'SOPK suivi',
        surgicalHistory: 'RAS',
        obstetricHistory: 'Nulligeste',
        createdAt: addDaysISO(todayIso, -110),
      },
      {
        id: 'pat-imane',
        dossierNumber: '2026-0005',
        lastName: 'ZERROUKI',
        firstName: 'Imane',
        dateOfBirth: '1988-06-25',
        phone: '0771 34 56 78',
        address: 'El Biar, Alger',
        bloodGroup: 'O-',
        gravidity: 2,
        parity: 2,
        allergies: 'Latex',
        medicalHistory: 'RAS',
        surgicalHistory: 'RAS',
        obstetricHistory: '2 accouchements par voie basse sans complication',
        createdAt: addDaysISO(todayIso, -90),
      },
      {
        id: 'pat-meriem',
        dossierNumber: '2026-0006',
        lastName: 'KACI',
        firstName: 'Meriem',
        dateOfBirth: '1994-12-09',
        phone: '0662 15 62 49',
        address: 'Bir Mourad Raïs, Alger',
        bloodGroup: 'B-',
        gravidity: 1,
        parity: 0,
        allergies: 'Aucune connue',
        medicalHistory: 'Dysménorrhée primaire',
        surgicalHistory: 'RAS',
        obstetricHistory: 'Nulligeste',
        createdAt: addDaysISO(todayIso, -75),
      },
      {
        id: 'pat-yasmine',
        dossierNumber: '2026-0007',
        lastName: 'SAADI',
        firstName: 'Yasmine',
        dateOfBirth: '1998-03-14',
        phone: '0554 91 20 84',
        address: 'Sidi M’Hamed, Alger',
        bloodGroup: 'AB+',
        gravidity: 0,
        parity: 0,
        allergies: 'Aucune connue',
        medicalHistory: 'Bilan préconceptionnel',
        surgicalHistory: 'RAS',
        obstetricHistory: 'Nulligeste',
        createdAt: addDaysISO(todayIso, -50),
      },
      {
        id: 'pat-samira',
        dossierNumber: '2026-0008',
        lastName: 'HADDAD',
        firstName: 'Samira',
        dateOfBirth: '1993-09-28',
        phone: '0775 60 32 11',
        address: 'Dely Ibrahim, Alger',
        bloodGroup: 'O+',
        gravidity: 2,
        parity: 1,
        allergies: 'Aucune connue',
        medicalHistory: 'RAS',
        surgicalHistory: 'RAS',
        obstetricHistory: '2023 : AVB à terme 3 300 g',
        createdAt: addDaysISO(todayIso, -195),
      },
      {
        id: 'pat-amina',
        dossierNumber: '2026-0009',
        lastName: 'BENALI',
        firstName: 'Amina',
        dateOfBirth: '1996-05-07',
        phone: '0664 42 78 95',
        address: 'Birkhadem, Alger',
        bloodGroup: 'A+',
        gravidity: 1,
        parity: 1,
        allergies: 'Aucune connue',
        medicalHistory: 'Contrôle post-partum',
        surgicalHistory: 'RAS',
        obstetricHistory: '2026 : AVB sans complication',
        createdAt: addDaysISO(todayIso, -40),
      },
    ],
    appointments: [
      {
        id: 'rdv-1',
        patientId: 'pat-fatima',
        date: todayIso,
        time: '09:00',
        type: 'Suivi de grossesse',
        status: 'confirme',
        whatsappSent: true,
        confirmed: true,
      },
      {
        id: 'rdv-2',
        patientId: 'pat-cherif',
        date: todayIso,
        time: '09:30',
        type: 'Échographie',
        status: 'confirme',
        whatsappSent: true,
        confirmed: true,
      },
      {
        id: 'rdv-3',
        patientId: 'pat-sonia',
        date: todayIso,
        time: '10:00',
        type: 'Consultation',
        status: 'confirme',
        whatsappSent: true,
        confirmed: true,
      },
      {
        id: 'rdv-4',
        patientId: 'pat-imane',
        date: todayIso,
        time: '10:30',
        type: 'Contrôle',
        status: 'planifie',
        whatsappSent: false,
        confirmed: false,
      },
      {
        id: 'rdv-5',
        patientId: 'pat-meriem',
        date: todayIso,
        time: '11:00',
        type: 'Consultation',
        status: 'confirme',
        whatsappSent: true,
        confirmed: true,
      },
      {
        id: 'rdv-6',
        patientId: 'pat-yasmine',
        date: todayIso,
        time: '11:30',
        type: 'Consultation',
        status: 'planifie',
        whatsappSent: false,
        confirmed: false,
      },
      {
        id: 'rdv-7',
        patientId: 'pat-lina',
        date: tomorrowIso,
        time: '09:00',
        type: 'Suivi de grossesse',
        status: 'confirme',
        whatsappSent: false,
        confirmed: true,
      },
      {
        id: 'rdv-8',
        patientId: 'pat-samira',
        date: tomorrowIso,
        time: '10:30',
        type: 'Échographie',
        status: 'confirme',
        whatsappSent: false,
        confirmed: true,
      },
      {
        id: 'rdv-9',
        patientId: 'pat-amina',
        date: tomorrowIso,
        time: '11:00',
        type: 'Contrôle',
        status: 'confirme',
        whatsappSent: false,
        confirmed: true,
      },
      {
        id: 'rdv-missed',
        patientId: 'pat-cherif',
        date: addDaysISO(todayIso, -10),
        time: '14:00',
        type: 'Suivi de grossesse',
        status: 'non_honore',
        whatsappSent: true,
        confirmed: false,
      },
    ],
    waitingRoom: [],
    pregnancies: [
      {
        id: 'preg-lina',
        code: 'G2026-0004',
        patientId: 'pat-lina',
        ddrDeclared: ddrLina,
        ddrCorrected: ddrLina,
        ultrasoundDatingNote: `12 SA + 4 j le ${formatDateFRShort(addDaysISO(ddrLina, 12 * 7 + 4))} → DDR corrigée ${formatDateFRShort(ddrLina)}`,
        pregnancyType: 'Unique',
        status: 'En cours',
        riskFactors: ['Utérus cicatriciel (1 césarienne(s))'],
        obstetricNotes:
          '2022 : césarienne à 39 SA pour présentation du siège, fille 3 100 g.',
        milestones: linaMilestones,
        createdAt: addDaysISO(ddrLina, 50),
      },
      {
        id: 'preg-fatima',
        code: 'G2026-0001',
        patientId: 'pat-fatima',
        ddrDeclared: ddrFatima,
        ddrCorrected: ddrFatima,
        ultrasoundDatingNote: '12 SA + 1 j — datation concordante avec DDR',
        pregnancyType: 'Unique',
        status: 'En cours',
        riskFactors: ['Hypothyroïdie maternelle substituée'],
        obstetricNotes: 'Surveillance TSH chaque trimestre.',
        milestones: fatimaMilestones,
        createdAt: addDaysISO(ddrFatima, 45),
      },
      {
        id: 'preg-cherif',
        code: 'G2026-0002',
        patientId: 'pat-cherif',
        ddrDeclared: ddrNadiaC,
        ddrCorrected: ddrNadiaC,
        pregnancyType: 'Unique',
        status: 'En cours',
        riskFactors: [],
        obstetricNotes: 'Grossesse évolutive sans particularité.',
        milestones: nadiaMilestones,
        createdAt: addDaysISO(ddrNadiaC, 48),
      },
      {
        id: 'preg-samira',
        code: 'G2026-0008',
        patientId: 'pat-samira',
        ddrDeclared: ddrSamira,
        ddrCorrected: ddrSamira,
        pregnancyType: 'Unique',
        status: 'En cours',
        riskFactors: [],
        obstetricNotes: 'Bon développement fœtal au 2e trimestre.',
        milestones: samiraMilestones,
        createdAt: addDaysISO(ddrSamira, 46),
      },
    ],
    ultrasounds: [
      {
        id: 'echo-1',
        patientId: 'pat-lina',
        pregnancyId: 'preg-lina',
        date: addDaysISO(ddrLina, 12 * 7 + 4),
        examType: 'Échographie du 1er trimestre',
        gestationalTermAtExam: '12 SA + 4 j',
        lcc: 64,
        clarteNucale: 1.6,
        activiteCardiaque: 158,
        conclusion: 'Grossesse monofœtale évolutive.',
        createdAt: addDaysISO(ddrLina, 12 * 7 + 4),
      },
      {
        id: 'echo-2',
        patientId: 'pat-lina',
        pregnancyId: 'preg-lina',
        date: addDaysISO(ddrLina, 22 * 7),
        examType: 'Échographie morphologique',
        gestationalTermAtExam: '22 SA + 0 j',
        bip: 55,
        perimetreCranien: 203,
        perimetreAbdominal: 178,
        longueurFemorale: 39,
        estimationPoidsFoetal: 500,
        activiteCardiaque: 146,
        presentation: 'Céphalique',
        placenta: 'Postérieur, non prævia',
        liquideAmniotique: 'Normal',
        conclusion: 'Échographie morphologique sans anomalie décelée.',
        createdAt: addDaysISO(ddrLina, 22 * 7),
      },
      {
        id: 'echo-3',
        patientId: 'pat-lina',
        pregnancyId: 'preg-lina',
        date: addDaysISO(ddrLina, 32 * 7 + 2),
        examType: 'Échographie du 3e trimestre',
        gestationalTermAtExam: '32 SA + 2 j',
        bip: 82,
        perimetreCranien: 298,
        perimetreAbdominal: 281,
        longueurFemorale: 62,
        estimationPoidsFoetal: 1880,
        activiteCardiaque: 142,
        presentation: 'Céphalique',
        placenta: 'Postérieur, non prævia',
        liquideAmniotique: 'Normal',
        conclusion: 'Croissance harmonieuse, présentation céphalique.',
        createdAt: addDaysISO(ddrLina, 32 * 7 + 2),
      },
      {
        id: 'echo-4',
        patientId: 'pat-fatima',
        pregnancyId: 'preg-fatima',
        date: addDaysISO(ddrFatima, 22 * 7 + 1),
        examType: 'Échographie morphologique',
        gestationalTermAtExam: '22 SA + 1 j',
        bip: 54,
        perimetreCranien: 199,
        perimetreAbdominal: 175,
        longueurFemorale: 38,
        estimationPoidsFoetal: 485,
        activiteCardiaque: 148,
        presentation: 'Céphalique',
        placenta: 'Antérieur haut inséré',
        liquideAmniotique: 'Normal',
        conclusion: 'Morphologie fœtale normale pour le terme.',
        createdAt: addDaysISO(ddrFatima, 22 * 7 + 1),
      },
    ],
    consultations: [
      {
        id: 'cons-1',
        patientId: 'pat-lina',
        pregnancyId: 'preg-lina',
        date: addDaysISO(todayIso, -14),
        time: '09:30',
        practitionerName: 'Dr Nadia Belkacem',
        motif: 'Consultation prénatale du 9e mois',
        bloodPressure: '115/75',
        weightKg: 68.5,
        temperature: 36.8,
        uterineHeightCm: 32,
        fetalHeartRate: 142,
        clinicalExam: 'Col postérieur fermé, présentation céphalique haute, mouvements actifs perçus.',
        diagnosis: 'Grossesse monofœtale évolutive à 36 SA + 2 j sur utérus cicatriciel',
        conduct: 'Prélèvement vaginal Streptocoque B prescrit. Surveillance tensionnelle et mouvements fœtaux.',
      },
      {
        id: 'cons-2',
        patientId: 'pat-sonia',
        date: addDaysISO(todayIso, -21),
        time: '10:15',
        practitionerName: 'Dr Nadia Belkacem',
        motif: 'Bilan hormonal et échographie pelvienne',
        bloodPressure: '110/70',
        weightKg: 61.0,
        temperature: 36.7,
        clinicalExam: 'Examen gynécologique sans anomalie. Utérus antéversé de taille normale.',
        diagnosis: 'SOPK modéré, bilan biologique en cours',
        conduct: 'Contrôle à J3 du prochain cycle.',
      },
    ],
    analyses: [
      {
        id: 'ana-1',
        patientId: 'pat-fatima',
        pregnancyId: 'preg-fatima',
        title: 'Bilan prénatal T2 (HGPO 75g + NFS + TSH)',
        category: 'Biochimie / Hématologie',
        prescribedDate: addDaysISO(todayIso, -5),
        resultDate: addDaysISO(todayIso, -1),
        resultSummary: 'Glycémie à jeun 0,88 g/L · 1h 1,42 g/L · 2h 1,21 g/L · Hb 11,4 g/dL · TSH 2,1 mUI/L',
        abnormalFlag: false,
        status: 'a_valider',
      },
      {
        id: 'ana-2',
        patientId: 'pat-cherif',
        pregnancyId: 'preg-cherif',
        title: 'Sérologie Toxoplasmose + ECBU',
        category: 'Sérologie / Bactériologie',
        prescribedDate: addDaysISO(todayIso, -4),
        resultDate: addDaysISO(todayIso, -1),
        resultSummary: 'Toxoplasmose IgG négative, IgM négative · ECBU stérile',
        abnormalFlag: false,
        status: 'a_valider',
      },
      {
        id: 'ana-3',
        patientId: 'pat-lina',
        pregnancyId: 'preg-lina',
        title: 'Prélèvement vaginal (Streptocoque B)',
        category: 'Bactériologie',
        prescribedDate: addDaysISO(todayIso, -14),
        status: 'prescrite',
      },
    ],
    prescriptions: [
      {
        id: 'ord-1',
        patientId: 'pat-lina',
        date: addDaysISO(todayIso, -14),
        practitionerName: 'Dr Nadia Belkacem',
        lines: [
          {
            id: 'ol-1',
            medicationName: 'Fumarate ferreux + Acide folique',
            form: 'Comprimé',
            dosage: '200 mg / 0,4 mg',
            posology: '1 comprimé par jour le matin à jeun',
            duration: '30 jours',
            quantity: '1 boîte',
          },
        ],
        recommendations: 'Repos relatif et hydratation suffisante.',
      },
    ],
    certificates: [
      {
        id: 'cert-1',
        patientId: 'pat-lina',
        date: addDaysISO(todayIso, -30),
        type: 'Certificat de grossesse',
        title: 'CERTIFICAT MÉDICAL DE GROSSESSE',
        content:
          "Je soussignée, Dr Nadia Belkacem, spécialiste en gynécologie-obstétrique, certifie que Mme MANSOURI Lina est enceinte et que son terme est estimé au 29 novembre.",
        practitionerName: 'Dr Nadia Belkacem',
      },
    ],
    invoices: [
      {
        id: 'inv-1',
        number: 'F2026-0014',
        patientId: 'pat-lina',
        date: todayIso,
        time: '09:15',
        label: 'Consultation prénatale',
        category: 'Consultation',
        tariffDzd: 2500,
        discountDzd: 0,
        paidDzd: 2500,
        paymentMethod: 'Espèces',
        status: 'soldee',
      },
      {
        id: 'inv-2',
        number: 'F2026-0013',
        patientId: 'pat-fatima',
        date: addDaysISO(todayIso, -1),
        time: '15:20',
        label: 'Échographie morphologique',
        category: 'Échographie',
        tariffDzd: 4500,
        discountDzd: 0,
        paidDzd: 4500,
        paymentMethod: 'Carte CIB',
        status: 'soldee',
      },
      ...Array.from({ length: 12 }).map((_, i) => ({
        id: `inv-hist-${i + 1}`,
        number: `F2026-00${String(12 - i).padStart(2, '0')}`,
        patientId: i % 2 === 0 ? 'pat-samira' : 'pat-cherif',
        date: addDaysISO(todayIso, -(i + 2)),
        time: '10:30',
        label: i % 3 === 0 ? 'Échographie obstétricale' : 'Consultation prénatale',
        category: (i % 3 === 0 ? 'Échographie' : 'Consultation') as 'Échographie' | 'Consultation',
        tariffDzd: i % 3 === 0 ? 3500 : 2500,
        discountDzd: 0,
        paidDzd: i % 3 === 0 ? 3500 : 2500,
        paymentMethod: (i % 4 === 0 ? 'Carte CIB' : 'Espèces') as 'Carte CIB' | 'Espèces',
        status: 'soldee' as const,
      })),
    ],
    historicalMonthlyRevenue: buildMonthlyHistory(todayIso),
  };
}

function formatDateFRShort(iso: string): string {
  const [y, m, d] = iso.split('-');
  return `${d}/${m}/${y}`;
}

export class ClinicStore {
  private db: ClinicDatabase;
  private writeQueue: Promise<void> = Promise.resolve();

  constructor() {
    this.db = this.loadOrSeed();
  }

  private loadOrSeed(): ClinicDatabase {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    if (fs.existsSync(DB_PATH)) {
      try {
        const raw = fs.readFileSync(DB_PATH, 'utf8');
        const parsed = JSON.parse(raw) as ClinicDatabase;
        if (parsed && parsed.settings && Array.isArray(parsed.patients)) {
          return parsed;
        }
      } catch {
        // Corrupted file fallback to fresh seed
      }
    }
    const seed = createSeedDatabase();
    this.persistSync(seed);
    return seed;
  }

  private persistSync(data: ClinicDatabase): void {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    const tmpPath = `${DB_PATH}.tmp`;
    fs.writeFileSync(tmpPath, JSON.stringify(data, null, 2), 'utf8');
    fs.renameSync(tmpPath, DB_PATH);
  }

  public getDb(): ClinicDatabase {
    return this.db;
  }

  public async mutate<T>(fn: (db: ClinicDatabase) => T): Promise<T> {
    let result!: T;
    this.writeQueue = this.writeQueue.then(() => {
      result = fn(this.db);
      this.persistSync(this.db);
    });
    await this.writeQueue;
    return result;
  }

  public sanitizeUsers(): TeamUser[] {
    return this.db.users.map(({ passwordHash: _ph, ...u }) => u);
  }
}
