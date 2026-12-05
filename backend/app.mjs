import express from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { z } from 'zod';
import { fail, found, one, email, password, identity, optionalText, text, phone } from './shared.mjs';
import { doctorRoutes } from './doctors.mjs';
import { visitRoutes } from './visits.mjs';
import { pharmacyRoutes } from './pharmacy.mjs';
import { labRoutes, dashboardRoutes } from './operations.mjs';

const userFields = `u.id,u.name,u.email,u.role,u.phone,u.address,u.is_active,
 d.id AS doctor_id,p.id AS patient_id,p.age,p.gender,p.blood_group,p.allergies,p.emergency_contact`;
const userLookup = `FROM users u LEFT JOIN doctors d ON d.user_id=u.id LEFT JOIN patients p ON p.user_id=u.id`;

export function createApp(db, secret) {
  const app = express();
  app.disable('x-powered-by');
  app.use(express.json({ limit: '100kb' }));
  const api = express.Router();
  app.use('/api', api);
  api.get('/health', async (_req, res) => {
    await db.query('SELECT 1');
    res.json({ status: 'ok' });
  });
  const allow = (...roles) => (req, _res, next) => {
    if (!roles.includes(req.user.role)) fail(403, 'This action is unavailable for your role');
    next();
  };
  const getUser = (sql, params) => one(db, `SELECT ${userFields} ${userLookup} WHERE ${sql}`, params);

  api.post('/auth/register', async (req, res) => {
    const body = z.object({ ...identity, password }).parse(req.body);
    const hash = await bcrypt.hash(body.password, 10);
    await db.transaction(async tx => {
      const user = await one(tx, `INSERT INTO users(name,email,phone,password_hash,role)
        VALUES ($1,$2,$3,$4,'PATIENT') RETURNING id`, [body.name, body.email, body.phone, hash]);
      await tx.query('INSERT INTO patients(user_id) VALUES ($1)', [user.id]);
    });
    res.status(201).json({ message: 'Account created. Sign in to continue.' });
  });
  api.post('/auth/login', async (req, res) => {
    const body = z.object({ email, password, role: z.enum(['PATIENT','DOCTOR','PHARMACIST','ADMIN']).optional() }).parse(req.body);
    const record = await one(db, 'SELECT id,password_hash,is_active FROM users WHERE email=$1', [body.email]);
    if (!record || !record.is_active || !await bcrypt.compare(body.password, record.password_hash)) {
      fail(401, 'Email or password is incorrect, or this account is inactive');
    }
    const user = await getUser('u.id=$1', [record.id]);
    if (body.role && body.role !== user.role) fail(403, 'Choose the workspace assigned to this account');
    const token = jwt.sign({ id: user.id, email: user.email, role: user.role }, secret, { expiresIn: '8h', algorithm: 'HS256' });
    res.json({ token, user });
  });
  api.use(async (req, _res, next) => {
    const token = req.get('authorization')?.match(/^Bearer (\S+)$/i)?.[1];
    let claims;
    try { claims = jwt.verify(token, secret, { algorithms: ['HS256'] }); }
    catch { fail(401, 'Sign in to continue'); }
    req.user = await getUser('u.id=$1 AND u.is_active', [claims.id]);
    if (!req.user) fail(401, 'Sign in to continue');
    next();
  });
  api.get('/me', (req, res) => res.json(req.user));
  api.patch('/me', async (req, res) => {
    const body = z.object({ name: text, phone, address: optionalText,
      age: z.coerce.number().int().min(0).max(130).nullable().default(null), gender: optionalText,
      bloodGroup: optionalText, allergies: optionalText, emergencyContact: z.union([phone,z.literal('')]).default('') }).parse(req.body);
    await db.transaction(async tx => {
      await tx.query('UPDATE users SET name=$1,phone=$2,address=$3,updated_at=now() WHERE id=$4',
        [body.name,body.phone,body.address,req.user.id]);
      if (req.user.patient_id) await tx.query(`UPDATE patients SET age=$1,gender=$2,blood_group=$3,allergies=$4,emergency_contact=$5 WHERE id=$6`,
        [body.age,body.gender,body.bloodGroup,body.allergies,body.emergencyContact,req.user.patient_id]);
    });
    res.json(await getUser('u.id=$1', [req.user.id]));
  });
  api.post('/me/password', async (req, res) => {
    const body = z.object({ current: password, next: password }).parse(req.body);
    const user = found(await one(db, 'SELECT password_hash FROM users WHERE id=$1', [req.user.id]));
    if (!await bcrypt.compare(body.current, user.password_hash)) fail(400, 'Current password is incorrect');
    await db.query('UPDATE users SET password_hash=$1,updated_at=now() WHERE id=$2',
      [await bcrypt.hash(body.next,10),req.user.id]);
    res.json({ message: 'Password updated' });
  });

  doctorRoutes(api, db, allow);
  visitRoutes(api, db, allow);
  pharmacyRoutes(api, db, allow);
  labRoutes(api, db, allow);
  dashboardRoutes(api, db, allow);
  api.use((_req,res) => res.status(404).json({ message: 'API route not found' }));

  const dist = fileURLToPath(new URL('../frontend/dist/', import.meta.url));
  if (existsSync(dist + 'index.html')) {
    app.use(express.static(dist));
    app.get('/{*path}', (_req,res) => res.sendFile(dist + 'index.html'));
  }
  app.use((error, _req, res, _next) => {
    if (error instanceof z.ZodError) {
      return res.status(400).json({ message: error.issues.map(issue => [issue.path.join('.'),issue.message].filter(Boolean).join(' — ')).join('; ') });
    }
    if (error.code === '23505') {
      const messages = { doctor_slot: 'Slot already booked', patient_slot: 'Patient already has an appointment at this time',
        users_email_key: 'An account already uses this email' };
      return res.status(409).json({ message: messages[error.constraint] || 'This record already exists' });
    }
    if (['23503','23514','22007','22008','22P02'].includes(error.code)) {
      return res.status(400).json({ message: 'One or more values are invalid' });
    }
    if (!error.status) console.error(error);
    res.status(error.status || 500).json({ message: error.status ? error.message : 'Something went wrong. Please try again.' });
  });
  return app;
}

