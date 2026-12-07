import express, { type NextFunction, type Request, type Response } from 'express';
import crypto from 'node:crypto';
import path from 'node:path';
import dotenv from 'dotenv';
import { createServer as createViteServer } from 'vite';
import { ClinicStore, hashPassword, verifyPassword } from './server/store';
import {
  calculatePregnancyDates,
  formatDateISO,
  generatePregnancyMilestones,
  getRolePermissions,
} from './src/utils/obstetrics';
import type {
  Appointment,
  Consultation,
  Invoice,
  LabAnalysis,
  MedicalCertificate,
  Patient,
  Prescription,
  RolePermissions,
  UltrasoundExam,
  UserRole,
  WaitingStage,
} from './src/types/clinic';

dotenv.config();

interface SessionRecord {
  token: string;
  userId: string;
  locked: boolean;
  createdAt: number;
}

interface AuthedRequest extends Request {
  session?: SessionRecord;
  userRole?: UserRole;
  userName?: string;
  permissions?: RolePermissions;
}

const sessions = new Map<string, SessionRecord>();
const store = new ClinicStore();

function createSession(userId: string): SessionRecord {
  const token = crypto.randomBytes(32).toString('hex');
  const record: SessionRecord = {
    token,
    userId,
    locked: false,
    createdAt: Date.now(),
  };
  sessions.set(token, record);
  return record;
}

function getAuthMiddleware(allowLocked = false) {
  return (req: AuthedRequest, res: Response, next: NextFunction): void => {
    const authHeader = req.headers.authorization;
    const token = authHeader?.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
    const session = token ? sessions.get(token) : undefined;
    if (!session) {
      res.status(401).json({ error: 'Session expirée ou non authentifiée.' });
      return;
    }
    if (session.locked && !allowLocked) {
      res.status(423).json({ error: 'Session verrouillée. Déverrouillez votre session.' });
      return;
    }
    const db = store.getDb();
    const user = db.users.find((u) => u.id === session.userId && u.active);
    if (!user) {
      res.status(401).json({ error: 'Utilisateur introuvable ou inactif.' });
      return;
    }
    req.session = session;
    req.userRole = user.role;
    req.userName = user.name;
    req.permissions = getRolePermissions(user.role);
    next();
  };
}

function requirePermission(key: keyof RolePermissions) {
  return (req: AuthedRequest, res: Response, next: NextFunction): void => {
    if (!req.permissions || !req.permissions[key]) {
      res.status(403).json({ error: 'Accès refusé pour ce profil utilisateur.' });
      return;
    }
    next();
  };
}

function assertNonEmptyString(val: unknown, label: string): string {
  if (typeof val !== 'string' || val.trim().length === 0) {
    throw new Error(`Le champ "${label}" est obligatoire.`);
  }
  return val.trim();
}

function isValidIsoDate(val: unknown): val is string {
  return typeof val === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(val.trim());
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '2mb' }));

  // Healthcheck
  app.get('/api/health', (_req, res) => {
    res.json({ ok: true });
  });

  // Initial workstation bootstrap (opens Dr Nadia Belkacem session on local cabinet app)
  app.post('/api/auth/bootstrap', (_req, res) => {
    const db = store.getDb();
    const defaultUser =
      db.users.find((u) => u.role === 'gynecologue' && u.active) ||
      db.users.find((u) => u.active);
    if (!defaultUser) {
      res.status(500).json({ error: 'Aucun utilisateur actif configuré.' });
      return;
    }
    const session = createSession(defaultUser.id);
    const { passwordHash: _ph, ...safeUser } = defaultUser;
    res.json({
      token: session.token,
      locked: session.locked,
      user: safeUser,
      permissions: getRolePermissions(defaultUser.role),
    });
  });

  // Lock current session
  app.post('/api/auth/lock', getAuthMiddleware(true), (req: AuthedRequest, res) => {
    if (req.session) {
      req.session.locked = true;
    }
    res.json({ locked: true });
  });

  // Unlock or switch user
  app.post('/api/auth/unlock', getAuthMiddleware(true), async (req: AuthedRequest, res) => {
    const { userId, password } = req.body as { userId?: string; password?: string };
    const db = store.getDb();
    const targetUserId = userId || req.session?.userId;
    const targetUser = db.users.find((u) => u.id === targetUserId && u.active);
    if (!targetUser) {
      res.status(404).json({ error: 'Utilisateur introuvable ou inactif.' });
      return;
    }

    const envPasscode = process.env.CABINET_PASSCODE?.trim();
    const entered = typeof password === 'string' ? password : '';

    if (envPasscode) {
      if (entered !== envPasscode) {
        res.status(401).json({ error: 'Mot de passe incorrect.' });
        return;
      }
    } else if (targetUser.passwordHash) {
      if (!verifyPassword(entered, targetUser.passwordHash)) {
        res.status(401).json({ error: 'Mot de passe incorrect.' });
        return;
      }
    } else {
      // First-time claim: require a non-empty password chosen by the user and hash it
      if (entered.trim().length < 4) {
        res.status(400).json({
          error:
            'Premier verrouillage : saisissez un mot de passe (min. 4 caractères) pour sécuriser ce compte.',
          requiresSetup: true,
        });
        return;
      }
      await store.mutate((d) => {
        const u = d.users.find((x) => x.id === targetUser.id);
        if (u) {
          u.passwordHash = hashPassword(entered.trim());
          u.hasPassword = true;
        }
      });
    }

    if (req.session) {
      req.session.userId = targetUser.id;
      req.session.locked = false;
    }
    const updatedUser = store.getDb().users.find((u) => u.id === targetUser.id)!;
    const { passwordHash: _ph, ...safeUser } = updatedUser;
    res.json({
      locked: false,
      user: safeUser,
      permissions: getRolePermissions(updatedUser.role),
    });
  });

  // Get full workspace state filtered by RBAC permissions
  app.get('/api/workspace', getAuthMiddleware(false), (req: AuthedRequest, res) => {
    const db = store.getDb();
    const perms = req.permissions!;
    const patients = perms.canViewPatients
      ? perms.canViewMedical
        ? db.patients
        : db.patients.map((p) => ({
            ...p,
            allergies: 'Restreint',
            medicalHistory: 'Restreint',
            surgicalHistory: 'Restreint',
            obstetricHistory: 'Restreint',
          }))
      : [];

    res.json({
      settings: db.settings,
      users: store.sanitizeUsers(),
      patients,
      appointments: perms.canManageAppointments || perms.canViewMedical ? db.appointments : [],
      waitingRoom: perms.canManageAppointments || perms.canViewMedical ? db.waitingRoom : [],
      pregnancies: perms.canViewMedical ? db.pregnancies : [],
      ultrasounds: perms.canViewMedical ? db.ultrasounds : [],
      consultations: perms.canViewMedical ? db.consultations : [],
      analyses: perms.canViewMedical ? db.analyses : [],
      prescriptions: perms.canViewMedical ? db.prescriptions : [],
      certificates: perms.canViewMedical ? db.certificates : [],
      invoices: perms.canManageBilling ? db.invoices : [],
      historicalMonthlyRevenue: perms.canManageBilling ? db.historicalMonthlyRevenue : [],
    });
  });

  // License & account setup / automatic online verification
  app.post('/api/license/account', getAuthMiddleware(false), requirePermission('canManageAdmin'), async (req, res) => {
    try {
      const { clinicName, doctorName, accountEmail, phone, address, orderNumber } = req.body;
      const updated = await store.mutate((db) => {
        if (typeof clinicName === 'string' && clinicName.trim()) db.settings.clinicName = clinicName.trim();
        if (typeof doctorName === 'string' && doctorName.trim()) db.settings.doctorName = doctorName.trim();
        if (typeof accountEmail === 'string' && accountEmail.trim()) db.settings.accountEmail = accountEmail.trim();
        if (typeof phone === 'string' && phone.trim()) db.settings.phone = phone.trim();
        if (typeof address === 'string' && address.trim()) db.settings.address = address.trim();
        if (typeof orderNumber === 'string' && orderNumber.trim()) db.settings.orderNumber = orderNumber.trim();
        return db.settings;
      });
      res.json(updated);
    } catch (err) {
      res.status(400).json({ error: (err as Error).message });
    }
  });

  app.post('/api/license/activate', getAuthMiddleware(false), requirePermission('canManageAdmin'), async (req, res) => {
    const plan = typeof req.body?.plan === 'string' && req.body.plan.trim()
      ? req.body.plan.trim()
      : 'Licence Cabinet Complète (Annuelle)';
    const updated = await store.mutate((db) => {
      db.settings.licenseStatus = 'active';
      db.settings.licensePlan = plan;
      db.settings.licenseActivatedAt = new Date().toISOString();
      db.settings.licenseId = `GM-${crypto.randomBytes(4).toString('hex').toUpperCase()}`;
      return db.settings;
    });
    res.json(updated);
  });

  // Patients CRUD
  app.post('/api/patients', getAuthMiddleware(false), requirePermission('canViewPatients'), async (req, res) => {
    try {
      const lastName = assertNonEmptyString(req.body.lastName, 'Nom').toUpperCase();
      const firstName = assertNonEmptyString(req.body.firstName, 'Prénom');
      const phone = assertNonEmptyString(req.body.phone, 'Téléphone');
      const dateOfBirth = isValidIsoDate(req.body.dateOfBirth) ? req.body.dateOfBirth : '1995-01-01';

      const created = await store.mutate((db) => {
        const nextNum = db.patients.length + 1;
        const dossierNumber = `2026-${String(nextNum).padStart(4, '0')}`;
        const patient: Patient = {
          id: `pat-${crypto.randomUUID().slice(0, 8)}`,
          dossierNumber,
          lastName,
          firstName,
          dateOfBirth,
          phone,
          email: typeof req.body.email === 'string' ? req.body.email.trim() : '',
          address: typeof req.body.address === 'string' ? req.body.address.trim() : '',
          bloodGroup: typeof req.body.bloodGroup === 'string' && req.body.bloodGroup ? req.body.bloodGroup : 'O+',
          gravidity: Number(req.body.gravidity) || 0,
          parity: Number(req.body.parity) || 0,
          allergies: typeof req.body.allergies === 'string' ? req.body.allergies.trim() : 'Aucune connue',
          medicalHistory: typeof req.body.medicalHistory === 'string' ? req.body.medicalHistory.trim() : '',
          surgicalHistory: typeof req.body.surgicalHistory === 'string' ? req.body.surgicalHistory.trim() : '',
          obstetricHistory: typeof req.body.obstetricHistory === 'string' ? req.body.obstetricHistory.trim() : '',
          createdAt: formatDateISO(new Date()),
        };
        db.patients.unshift(patient);
        return patient;
      });
      res.status(201).json(created);
    } catch (err) {
      res.status(400).json({ error: (err as Error).message });
    }
  });

  app.put('/api/patients/:id', getAuthMiddleware(false), requirePermission('canViewPatients'), async (req, res) => {
    try {
      const patientId = req.params.id;
      const updated = await store.mutate((db) => {
        const p = db.patients.find((x) => x.id === patientId);
        if (!p) throw new Error('Patiente introuvable.');
        if (typeof req.body.lastName === 'string' && req.body.lastName.trim()) {
          p.lastName = req.body.lastName.trim().toUpperCase();
        }
        if (typeof req.body.firstName === 'string' && req.body.firstName.trim()) {
          p.firstName = req.body.firstName.trim();
        }
        if (typeof req.body.phone === 'string' && req.body.phone.trim()) {
          p.phone = req.body.phone.trim();
        }
        if (isValidIsoDate(req.body.dateOfBirth)) p.dateOfBirth = req.body.dateOfBirth;
        if (typeof req.body.address === 'string') p.address = req.body.address.trim();
        if (typeof req.body.bloodGroup === 'string') p.bloodGroup = req.body.bloodGroup;
        if (req.body.gravidity !== undefined) p.gravidity = Number(req.body.gravidity) || 0;
        if (req.body.parity !== undefined) p.parity = Number(req.body.parity) || 0;
        if (typeof req.body.allergies === 'string') p.allergies = req.body.allergies.trim();
        if (typeof req.body.medicalHistory === 'string') p.medicalHistory = req.body.medicalHistory.trim();
        if (typeof req.body.surgicalHistory === 'string') p.surgicalHistory = req.body.surgicalHistory.trim();
        if (typeof req.body.obstetricHistory === 'string') p.obstetricHistory = req.body.obstetricHistory.trim();
        return p;
      });
      res.json(updated);
    } catch (err) {
      res.status(400).json({ error: (err as Error).message });
    }
  });

  // Appointments
  app.post('/api/appointments', getAuthMiddleware(false), requirePermission('canManageAppointments'), async (req, res) => {
    try {
      const patientId = assertNonEmptyString(req.body.patientId, 'Patiente');
      const date = isValidIsoDate(req.body.date) ? req.body.date : formatDateISO(new Date());
      const time = assertNonEmptyString(req.body.time, 'Heure');
      const type = (req.body.type || 'Consultation') as Appointment['type'];

      const created = await store.mutate((db) => {
        if (!db.patients.some((p) => p.id === patientId)) {
          throw new Error('Patiente introuvable.');
        }
        const appt: Appointment = {
          id: `rdv-${crypto.randomUUID().slice(0, 8)}`,
          patientId,
          date,
          time,
          type,
          status: 'planifie',
          whatsappSent: false,
          confirmed: false,
          notes: typeof req.body.notes === 'string' ? req.body.notes.trim() : undefined,
        };
        db.appointments.push(appt);
        db.appointments.sort((a, b) => `${a.date}T${a.time}`.localeCompare(`${b.date}T${b.time}`));
        return appt;
      });
      res.status(201).json(created);
    } catch (err) {
      res.status(400).json({ error: (err as Error).message });
    }
  });

  app.patch('/api/appointments/:id', getAuthMiddleware(false), requirePermission('canManageAppointments'), async (req, res) => {
    try {
      const updated = await store.mutate((db) => {
        const appt = db.appointments.find((a) => a.id === req.params.id);
        if (!appt) throw new Error('Rendez-vous introuvable.');
        if (typeof req.body.confirmed === 'boolean') {
          appt.confirmed = req.body.confirmed;
          if (req.body.confirmed && appt.status === 'planifie') appt.status = 'confirme';
          if (!req.body.confirmed && appt.status === 'confirme') appt.status = 'planifie';
        }
        if (typeof req.body.whatsappSent === 'boolean') appt.whatsappSent = req.body.whatsappSent;
        if (typeof req.body.status === 'string') appt.status = req.body.status as Appointment['status'];
        return appt;
      });
      res.json(updated);
    } catch (err) {
      res.status(400).json({ error: (err as Error).message });
    }
  });

  // Waiting room transitions
  app.post('/api/waiting-room/arrive', getAuthMiddleware(false), requirePermission('canManageAppointments'), async (req, res) => {
    try {
      const { appointmentId, patientId, reason } = req.body as {
        appointmentId?: string;
        patientId?: string;
        reason?: Appointment['type'];
      };

      const result = await store.mutate((db) => {
        let resolvedPatientId = patientId;
        let appointmentTime: string | undefined;
        let resolvedReason: Appointment['type'] = reason || 'Consultation';

        if (appointmentId) {
          const appt = db.appointments.find((a) => a.id === appointmentId);
          if (!appt) throw new Error('Rendez-vous introuvable.');
          appt.status = 'arrive';
          resolvedPatientId = appt.patientId;
          appointmentTime = appt.time;
          resolvedReason = appt.type;
        }
        if (!resolvedPatientId || !db.patients.some((p) => p.id === resolvedPatientId)) {
          throw new Error('Patiente introuvable.');
        }

        const existing = db.waitingRoom.find((w) => w.patientId === resolvedPatientId);
        if (existing) return existing;

        const now = new Date();
        const hhmm = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
        const nextOrder =
          db.waitingRoom.reduce((max, item) => Math.max(max, item.orderNumber), 0) + 1;

        const entry = {
          id: `wait-${crypto.randomUUID().slice(0, 8)}`,
          patientId: resolvedPatientId,
          appointmentId,
          orderNumber: nextOrder,
          arrivedAt: hhmm,
          appointmentTime,
          reason: resolvedReason,
          stage: 'arrivee' as WaitingStage,
          stageEnteredAt: now.toISOString(),
        };
        db.waitingRoom.push(entry);
        return entry;
      });
      res.status(201).json(result);
    } catch (err) {
      res.status(400).json({ error: (err as Error).message });
    }
  });

  app.patch('/api/waiting-room/:id/stage', getAuthMiddleware(false), requirePermission('canManageAppointments'), async (req, res) => {
    try {
      const stage = req.body.stage as WaitingStage | 'termine';
      const updated = await store.mutate((db) => {
        const idx = db.waitingRoom.findIndex((w) => w.id === req.params.id);
        if (idx === -1) throw new Error('Entrée introuvable.');
        const entry = db.waitingRoom[idx];
        if (stage === 'termine') {
          if (entry.appointmentId) {
            const appt = db.appointments.find((a) => a.id === entry.appointmentId);
            if (appt) appt.status = 'termine';
          }
          db.waitingRoom.splice(idx, 1);
          return { removed: true };
        }
        entry.stage = stage;
        entry.stageEnteredAt = new Date().toISOString();
        if (entry.appointmentId) {
          const appt = db.appointments.find((a) => a.id === entry.appointmentId);
          if (appt) {
            appt.status =
              stage === 'arrivee'
                ? 'arrive'
                : stage === 'en_attente'
                  ? 'en_attente'
                  : 'en_consultation';
          }
        }
        return entry;
      });
      res.json(updated);
    } catch (err) {
      res.status(400).json({ error: (err as Error).message });
    }
  });

  // Pregnancies & Milestones
  app.post('/api/pregnancies', getAuthMiddleware(false), requirePermission('canEditMedical'), async (req, res) => {
    try {
      const patientId = assertNonEmptyString(req.body.patientId, 'Patiente');
      if (!isValidIsoDate(req.body.ddrDeclared)) {
        throw new Error('Date des dernières règles (DDR) invalide.');
      }
      const ddr = req.body.ddrDeclared;
      const created = await store.mutate((db) => {
        if (!db.patients.some((p) => p.id === patientId)) throw new Error('Patiente introuvable.');
        const code = `G2026-${String(db.pregnancies.length + 10).padStart(4, '0')}`;
        const preg = {
          id: `preg-${crypto.randomUUID().slice(0, 8)}`,
          code,
          patientId,
          ddrDeclared: ddr,
          ddrCorrected: isValidIsoDate(req.body.ddrCorrected) ? req.body.ddrCorrected : ddr,
          ultrasoundDatingNote: typeof req.body.ultrasoundDatingNote === 'string' ? req.body.ultrasoundDatingNote.trim() : undefined,
          pregnancyType: (req.body.pregnancyType === 'Gémellaire' ? 'Gémellaire' : 'Unique') as 'Unique' | 'Gémellaire',
          status: 'En cours' as const,
          riskFactors: Array.isArray(req.body.riskFactors) ? req.body.riskFactors : [],
          obstetricNotes: typeof req.body.obstetricNotes === 'string' ? req.body.obstetricNotes.trim() : '',
          milestones: generatePregnancyMilestones(ddr, 'a_faire'),
          createdAt: formatDateISO(new Date()),
        };
        db.pregnancies.unshift(preg);
        return preg;
      });
      res.status(201).json(created);
    } catch (err) {
      res.status(400).json({ error: (err as Error).message });
    }
  });

  app.patch('/api/pregnancies/:id/milestones/:milestoneId', getAuthMiddleware(false), requirePermission('canEditMedical'), async (req, res) => {
    try {
      const updated = await store.mutate((db) => {
        const preg = db.pregnancies.find((p) => p.id === req.params.id);
        if (!preg) throw new Error('Grossesse introuvable.');
        const ms = preg.milestones.find((m) => m.id === req.params.milestoneId);
        if (!ms) throw new Error('Étape introuvable.');
        ms.status = req.body.status;
        return preg;
      });
      res.json(updated);
    } catch (err) {
      res.status(400).json({ error: (err as Error).message });
    }
  });

  app.patch('/api/pregnancies/:id', getAuthMiddleware(false), requirePermission('canEditMedical'), async (req, res) => {
    try {
      const updated = await store.mutate((db) => {
        const preg = db.pregnancies.find((p) => p.id === req.params.id);
        if (!preg) throw new Error('Grossesse introuvable.');
        if (isValidIsoDate(req.body.ddrCorrected)) preg.ddrCorrected = req.body.ddrCorrected;
        if (typeof req.body.ultrasoundDatingNote === 'string') preg.ultrasoundDatingNote = req.body.ultrasoundDatingNote.trim();
        if (Array.isArray(req.body.riskFactors)) preg.riskFactors = req.body.riskFactors;
        if (typeof req.body.obstetricNotes === 'string') preg.obstetricNotes = req.body.obstetricNotes.trim();
        if (typeof req.body.status === 'string') preg.status = req.body.status;
        return preg;
      });
      res.json(updated);
    } catch (err) {
      res.status(400).json({ error: (err as Error).message });
    }
  });

  // Ultrasounds
  app.post('/api/ultrasounds', getAuthMiddleware(false), requirePermission('canEditMedical'), async (req, res) => {
    try {
      const patientId = assertNonEmptyString(req.body.patientId, 'Patiente');
      const examType = assertNonEmptyString(req.body.examType, "Type d'examen");
      const date = isValidIsoDate(req.body.date) ? req.body.date : formatDateISO(new Date());

      const created = await store.mutate((db) => {
        const pregnancy = req.body.pregnancyId
          ? db.pregnancies.find((p) => p.id === req.body.pregnancyId)
          : undefined;
        let term = req.body.gestationalTermAtExam;
        if (pregnancy && !term) {
          term = calculatePregnancyDates(pregnancy.ddrCorrected || pregnancy.ddrDeclared, date).formattedTerm;
        }
        const exam: UltrasoundExam = {
          id: `echo-${crypto.randomUUID().slice(0, 8)}`,
          patientId,
          pregnancyId: pregnancy?.id,
          date,
          examType,
          gestationalTermAtExam: term,
          lcc: req.body.lcc ? Number(req.body.lcc) : undefined,
          clarteNucale: req.body.clarteNucale ? Number(req.body.clarteNucale) : undefined,
          bip: req.body.bip ? Number(req.body.bip) : undefined,
          perimetreCranien: req.body.perimetreCranien ? Number(req.body.perimetreCranien) : undefined,
          perimetreAbdominal: req.body.perimetreAbdominal ? Number(req.body.perimetreAbdominal) : undefined,
          longueurFemorale: req.body.longueurFemorale ? Number(req.body.longueurFemorale) : undefined,
          estimationPoidsFoetal: req.body.estimationPoidsFoetal ? Number(req.body.estimationPoidsFoetal) : undefined,
          activiteCardiaque: req.body.activiteCardiaque ? Number(req.body.activiteCardiaque) : undefined,
          presentation: typeof req.body.presentation === 'string' ? req.body.presentation.trim() : undefined,
          placenta: typeof req.body.placenta === 'string' ? req.body.placenta.trim() : undefined,
          liquideAmniotique: typeof req.body.liquideAmniotique === 'string' ? req.body.liquideAmniotique.trim() : undefined,
          conclusion: typeof req.body.conclusion === 'string' && req.body.conclusion.trim()
            ? req.body.conclusion.trim()
            : 'Examen échographique réalisé.',
          createdAt: formatDateISO(new Date()),
        };
        db.ultrasounds.unshift(exam);
        return exam;
      });
      res.status(201).json(created);
    } catch (err) {
      res.status(400).json({ error: (err as Error).message });
    }
  });

  // Consultations
  app.post('/api/consultations', getAuthMiddleware(false), requirePermission('canEditMedical'), async (req: AuthedRequest, res) => {
    try {
      const patientId = assertNonEmptyString(req.body.patientId, 'Patiente');
      const motif = assertNonEmptyString(req.body.motif, 'Motif');
      const now = new Date();
      const created = await store.mutate((db) => {
        const cons: Consultation = {
          id: `cons-${crypto.randomUUID().slice(0, 8)}`,
          patientId,
          pregnancyId: typeof req.body.pregnancyId === 'string' && req.body.pregnancyId ? req.body.pregnancyId : undefined,
          date: isValidIsoDate(req.body.date) ? req.body.date : formatDateISO(now),
          time: `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`,
          practitionerName: req.userName || db.settings.doctorName,
          motif,
          bloodPressure: typeof req.body.bloodPressure === 'string' ? req.body.bloodPressure.trim() : undefined,
          weightKg: req.body.weightKg ? Number(req.body.weightKg) : undefined,
          temperature: req.body.temperature ? Number(req.body.temperature) : undefined,
          uterineHeightCm: req.body.uterineHeightCm ? Number(req.body.uterineHeightCm) : undefined,
          fetalHeartRate: req.body.fetalHeartRate ? Number(req.body.fetalHeartRate) : undefined,
          clinicalExam: typeof req.body.clinicalExam === 'string' ? req.body.clinicalExam.trim() : '',
          diagnosis: typeof req.body.diagnosis === 'string' ? req.body.diagnosis.trim() : '',
          conduct: typeof req.body.conduct === 'string' ? req.body.conduct.trim() : '',
        };
        db.consultations.unshift(cons);
        return cons;
      });
      res.status(201).json(created);
    } catch (err) {
      res.status(400).json({ error: (err as Error).message });
    }
  });

  // Lab analyses
  app.post('/api/analyses', getAuthMiddleware(false), requirePermission('canEditMedical'), async (req, res) => {
    try {
      const patientId = assertNonEmptyString(req.body.patientId, 'Patiente');
      const title = assertNonEmptyString(req.body.title, "Intitulé de l'analyse");
      const created = await store.mutate((db) => {
        const analysis: LabAnalysis = {
          id: `ana-${crypto.randomUUID().slice(0, 8)}`,
          patientId,
          pregnancyId: typeof req.body.pregnancyId === 'string' && req.body.pregnancyId ? req.body.pregnancyId : undefined,
          title,
          category: typeof req.body.category === 'string' && req.body.category ? req.body.category : 'Biologie',
          prescribedDate: formatDateISO(new Date()),
          resultSummary: typeof req.body.resultSummary === 'string' && req.body.resultSummary.trim()
            ? req.body.resultSummary.trim()
            : undefined,
          resultDate: req.body.resultSummary ? formatDateISO(new Date()) : undefined,
          status: req.body.resultSummary ? 'a_valider' : 'prescrite',
        };
        db.analyses.unshift(analysis);
        return analysis;
      });
      res.status(201).json(created);
    } catch (err) {
      res.status(400).json({ error: (err as Error).message });
    }
  });

  app.patch('/api/analyses/:id/validate', getAuthMiddleware(false), requirePermission('canValidateAnalyses'), async (req: AuthedRequest, res) => {
    try {
      const updated = await store.mutate((db) => {
        const ana = db.analyses.find((a) => a.id === req.params.id);
        if (!ana) throw new Error('Analyse introuvable.');
        if (typeof req.body.resultSummary === 'string' && req.body.resultSummary.trim()) {
          ana.resultSummary = req.body.resultSummary.trim();
        }
        ana.resultDate = ana.resultDate || formatDateISO(new Date());
        ana.status = 'validee';
        ana.validatedBy = req.userName || db.settings.doctorName;
        return ana;
      });
      res.json(updated);
    } catch (err) {
      res.status(400).json({ error: (err as Error).message });
    }
  });

  app.patch('/api/analyses/:id/result', getAuthMiddleware(false), requirePermission('canEditMedical'), async (req, res) => {
    try {
      const resultSummary = assertNonEmptyString(req.body.resultSummary, 'Résultat');
      const updated = await store.mutate((db) => {
        const ana = db.analyses.find((a) => a.id === req.params.id);
        if (!ana) throw new Error('Analyse introuvable.');
        ana.resultSummary = resultSummary;
        ana.resultDate = formatDateISO(new Date());
        ana.status = 'a_valider';
        return ana;
      });
      res.json(updated);
    } catch (err) {
      res.status(400).json({ error: (err as Error).message });
    }
  });

  // Prescriptions & Certificates
  app.post('/api/prescriptions', getAuthMiddleware(false), requirePermission('canPrescribe'), async (req: AuthedRequest, res) => {
    try {
      const patientId = assertNonEmptyString(req.body.patientId, 'Patiente');
      if (!Array.isArray(req.body.lines) || req.body.lines.length === 0) {
        throw new Error('Ajoutez au moins un médicament à l’ordonnance.');
      }
      const created = await store.mutate((db) => {
        const rx: Prescription = {
          id: `ord-${crypto.randomUUID().slice(0, 8)}`,
          patientId,
          date: formatDateISO(new Date()),
          practitionerName: req.userName || db.settings.doctorName,
          lines: req.body.lines,
          recommendations: typeof req.body.recommendations === 'string' ? req.body.recommendations.trim() : '',
        };
        db.prescriptions.unshift(rx);
        return rx;
      });
      res.status(201).json(created);
    } catch (err) {
      res.status(400).json({ error: (err as Error).message });
    }
  });

  app.post('/api/certificates', getAuthMiddleware(false), requirePermission('canEditMedical'), async (req: AuthedRequest, res) => {
    try {
      const patientId = assertNonEmptyString(req.body.patientId, 'Patiente');
      const title = assertNonEmptyString(req.body.title, 'Titre');
      const content = assertNonEmptyString(req.body.content, 'Contenu');
      const created = await store.mutate((db) => {
        const cert: MedicalCertificate = {
          id: `cert-${crypto.randomUUID().slice(0, 8)}`,
          patientId,
          date: formatDateISO(new Date()),
          type: req.body.type || 'Certificat de consultation',
          title,
          content,
          practitionerName: req.userName || db.settings.doctorName,
        };
        db.certificates.unshift(cert);
        return cert;
      });
      res.status(201).json(created);
    } catch (err) {
      res.status(400).json({ error: (err as Error).message });
    }
  });

  // Billing & Cash register
  app.post('/api/invoices', getAuthMiddleware(false), requirePermission('canManageBilling'), async (req, res) => {
    try {
      const patientId = assertNonEmptyString(req.body.patientId, 'Patiente');
      const label = assertNonEmptyString(req.body.label, 'Libellé');
      const tariffDzd = Number(req.body.tariffDzd);
      const discountDzd = Math.max(0, Number(req.body.discountDzd) || 0);
      const paidDzd = Math.max(0, Number(req.body.paidDzd) || 0);
      if (!Number.isFinite(tariffDzd) || tariffDzd <= 0) {
        throw new Error('Le tarif en DA doit être supérieur à 0.');
      }

      const net = Math.max(0, tariffDzd - discountDzd);
      const status: Invoice['status'] =
        paidDzd >= net ? 'soldee' : paidDzd > 0 ? 'partielle' : 'impayee';

      const created = await store.mutate((db) => {
        const now = new Date();
        const today = formatDateISO(now);
        const inv: Invoice = {
          id: `inv-${crypto.randomUUID().slice(0, 8)}`,
          number: `F2026-${String(db.invoices.length + 1).padStart(4, '0')}`,
          patientId,
          date: today,
          time: `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`,
          label,
          category: req.body.category || 'Consultation',
          tariffDzd,
          discountDzd,
          paidDzd,
          paymentMethod: req.body.paymentMethod || 'Espèces',
          status,
        };
        db.invoices.unshift(inv);

        // Update current month chart point
        const monthKey = today.slice(0, 7);
        const monthPoint = db.historicalMonthlyRevenue.find((m) => m.monthKey === monthKey);
        if (monthPoint && paidDzd > 0) {
          monthPoint.amountDzd += paidDzd;
        }
        return inv;
      });
      res.status(201).json(created);
    } catch (err) {
      res.status(400).json({ error: (err as Error).message });
    }
  });

  app.patch('/api/invoices/:id/pay', getAuthMiddleware(false), requirePermission('canManageBilling'), async (req, res) => {
    try {
      const addAmount = Number(req.body.amountDzd);
      if (!Number.isFinite(addAmount) || addAmount <= 0) {
        throw new Error('Montant invalide.');
      }
      const updated = await store.mutate((db) => {
        const inv = db.invoices.find((i) => i.id === req.params.id);
        if (!inv) throw new Error('Facture introuvable.');
        inv.paidDzd += addAmount;
        if (typeof req.body.paymentMethod === 'string') inv.paymentMethod = req.body.paymentMethod;
        const net = Math.max(0, inv.tariffDzd - inv.discountDzd);
        inv.status = inv.paidDzd >= net ? 'soldee' : 'partielle';

        const monthKey = formatDateISO(new Date()).slice(0, 7);
        const monthPoint = db.historicalMonthlyRevenue.find((m) => m.monthKey === monthKey);
        if (monthPoint) monthPoint.amountDzd += addAmount;
        return inv;
      });
      res.json(updated);
    } catch (err) {
      res.status(400).json({ error: (err as Error).message });
    }
  });

  app.patch('/api/invoices/:id/cancel', getAuthMiddleware(false), requirePermission('canManageBilling'), async (req, res) => {
    try {
      const updated = await store.mutate((db) => {
        const inv = db.invoices.find((i) => i.id === req.params.id);
        if (!inv) throw new Error('Facture introuvable.');
        inv.status = 'annulee';
        return inv;
      });
      res.json(updated);
    } catch (err) {
      res.status(400).json({ error: (err as Error).message });
    }
  });

  // Team management
  app.patch('/api/team/:id', getAuthMiddleware(false), requirePermission('canManageAdmin'), async (req, res) => {
    try {
      const updated = await store.mutate((db) => {
        const user = db.users.find((u) => u.id === req.params.id);
        if (!user) throw new Error('Membre introuvable.');
        if (typeof req.body.active === 'boolean') user.active = req.body.active;
        if (typeof req.body.password === 'string' && req.body.password.trim().length >= 4) {
          user.passwordHash = hashPassword(req.body.password.trim());
          user.hasPassword = true;
        }
        const { passwordHash: _ph, ...safe } = user;
        return safe;
      });
      res.json(updated);
    } catch (err) {
      res.status(400).json({ error: (err as Error).message });
    }
  });

  // Backup export
  app.get('/api/backup', getAuthMiddleware(false), requirePermission('canManageAdmin'), (_req, res) => {
    const db = store.getDb();
    const safeSnapshot = {
      ...db,
      users: store.sanitizeUsers(),
    };
    res.setHeader('Content-Type', 'application/json');
    res.setHeader('Content-Disposition', `attachment; filename="gynecomanager-backup-${formatDateISO(new Date())}.json"`);
    res.send(JSON.stringify(safeSnapshot, null, 2));
  });

  // Vite dev / static production serving
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  const port = Number(process.env.PORT) || 3000;
  app.listen(port, '0.0.0.0', () => {
    console.log(`GynécoManager server listening on http://localhost:${port}`);
  });
}

startServer();
