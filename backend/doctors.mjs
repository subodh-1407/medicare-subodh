import { z } from 'zod';
import bcrypt from 'bcryptjs';
import { date, time, id, text, optionalText, money, one, rows, list, found, fail, paging, identity, password } from './shared.mjs';

export const doctorFields = `d.id,u.name,d.specialization,d.qualifications,d.experience_years,d.consultation_fee,
 d.rating,d.bio,d.start_time,d.end_time,d.weekly_off,d.is_available,d.symptoms`;
export const activeDoctor = 'u.is_active AND d.is_available';
export const slotSeries = `LATERAL generate_series(
  days.day::date + d.start_time, days.day::date + d.end_time - interval '30 minutes', interval '30 minutes'
) AS slots(slot)`;
const nextSlot = `(SELECT to_char(slots.slot,'YYYY-MM-DD"T"HH24:MI') FROM
 generate_series(current_date::timestamp,(current_date+7)::timestamp,interval '1 day') days(day)
 CROSS JOIN ${slotSeries}
 WHERE extract(dow FROM days.day) <> d.weekly_off AND slots.slot > localtimestamp
 AND NOT EXISTS (SELECT 1 FROM appointments a WHERE a.doctor_id=d.id AND a.appointment_date=days.day::date
 AND abs(extract(epoch FROM (a.slot_time-slots.slot::time)))<1800 AND a.status<>'CANCELLED') ORDER BY slots.slot LIMIT 1)`;
const doctorDetails = z.object({ specialization: text, qualifications: text, experience_years: z.coerce.number().int().min(0).max(80),
  consultation_fee: money, bio: optionalText, symptoms: optionalText, start_time: time, end_time: time,
  weekly_off: z.coerce.number().int().min(0).max(6) }).refine(body => {
  const minutes = value => Number(value.slice(0,2))*60 + Number(value.slice(3));
  return minutes(body.end_time) - minutes(body.start_time) >= 30;
}, { path: ['end_time'], message: 'Schedule must allow at least one 30-minute visit' });
const doctorValues = d => [d.specialization,d.qualifications,d.experience_years,d.consultation_fee,d.bio,d.symptoms,d.start_time,d.end_time,d.weekly_off];
const doctorSet = `specialization=$1,qualifications=$2,experience_years=$3,consultation_fee=$4,bio=$5,
 symptoms=$6,start_time=$7,end_time=$8,weekly_off=$9`;

export function doctorRoutes(api, db, allow) {
  const directory = allow('PATIENT','ADMIN');
  api.get('/doctors/specializations', directory, async (_req,res) => {
    res.json(await rows(db,`SELECT DISTINCT d.specialization FROM doctors d JOIN users u ON u.id=d.user_id WHERE ${activeDoctor} ORDER BY 1`));
  });
  api.get('/doctors', directory, async (req,res) => {
    const f = z.object({ specialization: optionalText, experience: z.coerce.number().min(0).default(0),
      rating: z.coerce.number().min(0).max(5).default(0), minFee: money.default(0), maxFee: money.default(999999.99),
      availability: z.enum(['today','tomorrow','']).default(''), sort: z.enum(['rating','fee','experience']).default('rating') }).parse(req.query);
    const sort = { rating: 'rating DESC', fee: 'consultation_fee ASC', experience: 'experience_years DESC' }[f.sort];
    const values = [paging(req).q,f.specialization,f.experience,f.rating,f.minFee,f.maxFee,f.availability];
    res.json(await list(db,req,`SELECT * FROM (SELECT ${doctorFields},${nextSlot} AS next_slot
      FROM doctors d JOIN users u ON u.id=d.user_id WHERE ${activeDoctor}
      AND concat_ws(' ',u.name,d.specialization,d.symptoms) ILIKE $1
      AND ($2='' OR d.specialization=$2) AND d.experience_years >= $3 AND d.rating >= $4
      AND d.consultation_fee BETWEEN $5 AND $6) d
      WHERE $7='' OR substring(next_slot,1,10)=to_char(current_date+CASE WHEN $7='tomorrow' THEN 1 ELSE 0 END,'YYYY-MM-DD')
      OR ($7='tomorrow' AND EXISTS (SELECT 1 FROM (SELECT (current_date+1)::timestamp AS day) days CROSS JOIN ${slotSeries}
      WHERE extract(dow FROM days.day)<>d.weekly_off AND NOT EXISTS (SELECT 1 FROM appointments a
      WHERE a.doctor_id=d.id AND a.appointment_date=days.day::date AND abs(extract(epoch FROM (a.slot_time-slots.slot::time)))<1800 AND a.status<>'CANCELLED')))
      ORDER BY ${sort},id`,values));
  });
  api.get('/doctors/:id', directory, async (req,res) => {
    res.json(found(await one(db,`SELECT ${doctorFields},${nextSlot} AS next_slot,to_char(current_date,'YYYY-MM-DD') AS today
      FROM doctors d JOIN users u ON u.id=d.user_id WHERE d.id=$1 AND ${activeDoctor}`,[id.parse(req.params.id)]),'Doctor is unavailable'));
  });
  api.get('/doctors/:id/slots', directory, async (req,res) => {
    const doctorId = id.parse(req.params.id);
    const day = date.parse(req.query.date);
    found(await one(db,`SELECT d.id FROM doctors d JOIN users u ON u.id=d.user_id WHERE d.id=$1 AND ${activeDoctor}`,[doctorId]),'Doctor is unavailable');
    res.json(await rows(db,`SELECT to_char(slots.slot,'HH24:MI') AS time,
      slots.slot > localtimestamp AND NOT EXISTS (SELECT 1 FROM appointments a WHERE a.doctor_id=d.id
      AND a.appointment_date=$2::date AND abs(extract(epoch FROM (a.slot_time-slots.slot::time)))<1800 AND a.status<>'CANCELLED') AS available
      FROM doctors d JOIN users u ON u.id=d.user_id CROSS JOIN (SELECT $2::date AS day) days
      CROSS JOIN ${slotSeries} WHERE d.id=$1 AND ${activeDoctor} AND $2::date>=current_date
      AND extract(dow FROM days.day)<>d.weekly_off ORDER BY slots.slot`,[doctorId,day]));
  });
  api.get('/me/doctor', allow('DOCTOR'), async (req,res) => {
    res.json(found(await one(db,`SELECT ${doctorFields} FROM doctors d JOIN users u ON u.id=d.user_id WHERE d.id=$1`,[req.user.doctor_id])));
  });
  api.patch('/me/doctor', allow('DOCTOR'), async (req,res) => {
    await db.query(`UPDATE doctors SET ${doctorSet} WHERE id=$10`,[...doctorValues(doctorDetails.parse(req.body)),req.user.doctor_id]);
    res.json({message:'Practice details saved'});
  });

  const admin = allow('ADMIN');
  api.get('/admin/people', admin, async (req,res) => {
    const role = z.enum(['DOCTOR','PATIENT','PHARMACIST']).parse(req.query.role);
    res.json(await list(db,req,`SELECT u.id AS user_id,u.email,u.phone,u.is_active,u.name,u.role,u.created_at,
      d.id AS doctor_id,d.specialization,d.qualifications,d.experience_years,d.consultation_fee,d.bio,d.symptoms,
      d.start_time,d.end_time,d.weekly_off,d.is_available,p.id AS patient_id,p.age,p.blood_group,p.allergies
      FROM users u LEFT JOIN doctors d ON d.user_id=u.id LEFT JOIN patients p ON p.user_id=u.id
      WHERE u.role=$1 AND concat_ws(' ',u.name,u.email,d.specialization) ILIKE $2 ORDER BY u.id`,[role,paging(req).q]));
  });
  const person = z.object({ ...identity, role: z.enum(['DOCTOR','PATIENT','PHARMACIST']), password: password.optional(),
    is_active: z.boolean().default(true), doctor: doctorDetails.optional() });
  const savePerson = async (req,res) => {
    const body = person.parse(req.body);
    const userId = req.params.id ? id.parse(req.params.id) : null;
    if (!userId && !body.password) fail(400,'Password is required');
    if (body.role==='DOCTOR' && !body.doctor) fail(400,'Practice details are required');
    const hash = body.password ? await bcrypt.hash(body.password,10) : null;
    const record = await db.transaction(async tx => {
      if (userId) found(await one(tx,'SELECT id FROM users WHERE id=$1 AND role=$2 FOR UPDATE',[userId,body.role]));
      const user = userId ? await one(tx,`UPDATE users SET name=$1,email=$2,phone=$3,is_active=$4,password_hash=coalesce($5,password_hash),
          updated_at=now() WHERE id=$6 RETURNING id`,[body.name,body.email,body.phone,body.is_active,hash,userId])
        : await one(tx,`INSERT INTO users(name,email,phone,is_active,password_hash,role) VALUES ($1,$2,$3,$4,$5,$6) RETURNING id`,
          [body.name,body.email,body.phone,body.is_active,hash,body.role]);
      if (body.role==='DOCTOR') {
        if (userId) await tx.query(`UPDATE doctors SET ${doctorSet},is_available=$10 WHERE user_id=$11`,
          [...doctorValues(body.doctor),body.is_active,user.id]);
        else await tx.query(`INSERT INTO doctors(specialization,qualifications,experience_years,consultation_fee,bio,symptoms,
          start_time,end_time,weekly_off,is_available,user_id) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)`,
          [...doctorValues(body.doctor),body.is_active,user.id]);
      }
      if (body.role==='PATIENT' && !userId) await tx.query('INSERT INTO patients(user_id) VALUES ($1)',[user.id]);
      return user;
    });
    res.status(userId ? 200 : 201).json(record);
  };
  api.post('/admin/people', admin, savePerson);
  api.patch('/admin/people/:id', admin, savePerson);
}

