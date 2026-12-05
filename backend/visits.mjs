import { z } from 'zod';
import { id,date,time,text,optionalText,fail,found,one,list,paging,duplicateItems } from './shared.mjs';
import { activeDoctor } from './doctors.mjs';

export const visitJoin = `FROM appointments a JOIN doctors d ON d.id=a.doctor_id JOIN users du ON du.id=d.user_id
 JOIN patients p ON p.id=a.patient_id JOIN users pu ON pu.id=p.user_id
 LEFT JOIN prescriptions rx ON rx.appointment_id=a.id`;
export const visitFields = `a.id,a.doctor_id,a.patient_id,a.appointment_date::text AS appointment_date,
 to_char(a.slot_time,'HH24:MI') AS slot_time,a.reason,a.status,a.consultation_fee,
 du.name AS doctor,pu.name AS patient,d.specialization,rx.id AS prescription_id,
 (a.appointment_date+a.slot_time)>localtimestamp AS is_future`;
export function visitScope(user) {
  if (user.role==='PATIENT') return user.patient_id;
  if (user.role==='DOCTOR') return user.doctor_id;
  return null;
}
const scope = `($1::text='ADMIN' OR ($1='PATIENT' AND a.patient_id=$2) OR ($1='DOCTOR' AND a.doctor_id=$2))`;
export async function ownedVisit(db,user,visitId,lock=false) {
  return found(await one(db,`SELECT ${visitFields} ${visitJoin} WHERE ${scope} AND a.id=$3 ${lock?'FOR UPDATE OF a':''}`,
    [user.role,visitScope(user),visitId]),'Appointment not found');
}
const slotFields = { appointmentDate: date, slotTime: time };
async function validateSlot(tx, doctorId, patientId, slot, excludeId=0) {
  const params = [doctorId,slot.appointmentDate,slot.slotTime,patientId,excludeId];
  const doctor = found(await one(tx,`SELECT d.consultation_fee,
    ($2::date+$3::time>localtimestamp AND extract(dow FROM $2::date)<>d.weekly_off
    AND $3::time>=d.start_time AND $3::time<=d.end_time - interval '30 minutes'
    AND mod(extract(epoch FROM ($3::time-d.start_time)),1800)=0) AS valid
    FROM doctors d JOIN users u ON u.id=d.user_id WHERE d.id=$1 AND ${activeDoctor} FOR UPDATE OF d`,params.slice(0,3)),'Doctor is unavailable');
  if (!doctor.valid) fail(400,'Invalid date or slot for this doctor');
  found(await one(tx,`SELECT p.id FROM patients p JOIN users u ON u.id=p.user_id
    WHERE p.id=$1 AND u.is_active FOR UPDATE OF p`,[patientId]),'Patient is unavailable');
  const clash = await one(tx,`SELECT doctor_id=$1 AS same_doctor FROM appointments
    WHERE appointment_date=$2::date AND abs(extract(epoch FROM (slot_time-$3::time)))<1800
    AND id<>$5 AND ((doctor_id=$1 AND status<>'CANCELLED') OR (patient_id=$4 AND status='CONFIRMED'))
    ORDER BY same_doctor DESC LIMIT 1`,params);
  if (clash) fail(409,clash.same_doctor?'Slot already booked':'Patient already has an appointment at this time');
  return doctor;
}

export function visitRoutes(api,db,allow) {
  const clinical = allow('PATIENT','DOCTOR','ADMIN');
  const booking = allow('PATIENT','ADMIN');
  const treatment = allow('DOCTOR','ADMIN');
  api.get('/appointments',clinical,async(req,res)=>{
    const period = z.enum(['all','upcoming','past','today']).default('all').parse(req.query.period);
    res.json(await list(db,req,`SELECT ${visitFields} ${visitJoin} WHERE ${scope}
      AND concat_ws(' ',du.name,pu.name,a.reason,a.status) ILIKE $3
      AND ($4='all' OR ($4='today' AND a.appointment_date=current_date)
      OR ($4='upcoming' AND a.status='CONFIRMED' AND a.appointment_date+a.slot_time>localtimestamp)
      OR ($4='past' AND (a.status<>'CONFIRMED' OR a.appointment_date+a.slot_time<=localtimestamp)))
      ORDER BY CASE WHEN $4 IN ('today','upcoming') THEN a.appointment_date+a.slot_time END,
      a.appointment_date DESC,a.slot_time DESC,a.id DESC`,[req.user.role,visitScope(req.user),paging(req).q,period]));
  });
  api.get('/appointments/:id',clinical,async(req,res)=>res.json(await ownedVisit(db,req.user,id.parse(req.params.id))));
  api.post('/appointments',booking,async(req,res)=>{
    const body=z.object({...slotFields,doctorId:id,patientId:id.optional(),reason:text}).parse(req.body);
    const patientId=req.user.role==='PATIENT'?req.user.patient_id:body.patientId;
    if (!patientId) fail(400,'Select a patient');
    const record=await db.transaction(async tx=>{
      const doctor=await validateSlot(tx,body.doctorId,patientId,body);
      return one(tx,`INSERT INTO appointments(doctor_id,patient_id,appointment_date,slot_time,reason,consultation_fee)
        VALUES ($1,$2,$3,$4,$5,$6) RETURNING id`,[body.doctorId,patientId,body.appointmentDate,body.slotTime,body.reason,doctor.consultation_fee]);
    });
    res.status(201).json(record);
  });
  api.patch('/appointments/:id/reschedule',booking,async(req,res)=>{
    const visitId=id.parse(req.params.id);
    const body=z.object(slotFields).parse(req.body);
    const record=await db.transaction(async tx=>{
      const visit=await ownedVisit(tx,req.user,visitId,true);
      if (visit.status!=='CONFIRMED' || !visit.is_future) fail(400,'Only upcoming confirmed visits can be rescheduled');
      await validateSlot(tx,visit.doctor_id,visit.patient_id,body,visitId);
      return one(tx,`UPDATE appointments SET appointment_date=$1,slot_time=$2 WHERE id=$3 RETURNING id`,
        [body.appointmentDate,body.slotTime,visitId]);
    });
    res.json(record);
  });
  api.patch('/appointments/:id/status',clinical,async(req,res)=>{
    const status=z.enum(['COMPLETED','NO_SHOW','CANCELLED']).parse(req.body?.status);
    if ((req.user.role==='PATIENT' && status!=='CANCELLED') || (req.user.role==='DOCTOR' && status==='CANCELLED')) fail(403,'This action is unavailable for your role');
    const record=await db.transaction(async tx=>{
      const visit=await ownedVisit(tx,req.user,id.parse(req.params.id),true);
      if (visit.status!=='CONFIRMED') fail(400,'Only confirmed visits can change status');
      if (status==='CANCELLED' && !visit.is_future && req.user.role==='PATIENT') fail(400,'Only upcoming visits can be cancelled');
      return one(tx,'UPDATE appointments SET status=$1 WHERE id=$2 RETURNING id,status',[status,visit.id]);
    });
    res.json(record);
  });
  api.get('/prescriptions',clinical,async(req,res)=>{
    res.json(await list(db,req,`SELECT rx.id,rx.appointment_id,rx.notes,rx.created_at,du.name AS doctor,pu.name AS patient,
      a.appointment_date::text AS appointment_date ${visitJoin} WHERE rx.id IS NOT NULL AND ${scope}
      AND concat_ws(' ',du.name,pu.name,rx.notes) ILIKE $3 ORDER BY rx.created_at DESC,rx.id DESC`,
      [req.user.role,visitScope(req.user),paging(req).q]));
  });
  api.get('/prescriptions/:id',clinical,async(req,res)=>{
    const prescription=found(await one(db,`SELECT rx.id,rx.appointment_id,rx.notes,rx.created_at,du.name AS doctor,pu.name AS patient,
      a.appointment_date::text AS appointment_date,
      (SELECT coalesce(json_agg(json_build_object('medicineId',m.id,'medicine',m.name,'dose',i.dose,'frequency',i.frequency,
        'duration',i.duration,'quantity',i.quantity,'price',m.price) ORDER BY i.id),'[]') FROM prescription_items i
        JOIN medicines m ON m.id=i.medicine_id WHERE i.prescription_id=rx.id) AS items
      ${visitJoin} WHERE rx.id=$3 AND ${scope}`,[req.user.role,visitScope(req.user),id.parse(req.params.id)]),'Prescription not found');
    res.json(prescription);
  });
  api.put('/appointments/:id/prescription',treatment,async(req,res)=>{
    const body=z.object({notes:optionalText,items:z.array(z.object({medicineId:id,dose:text,frequency:text,duration:text,
      quantity:id.max(1000)})).min(1).max(30).refine(duplicateItems,'Use each medicine once')}).parse(req.body);
    const record=await db.transaction(async tx=>{
      const visit=await ownedVisit(tx,req.user,id.parse(req.params.id),true);
      if (visit.status!=='COMPLETED') fail(400,'Complete the appointment before writing a prescription');
      const rx=await one(tx,`INSERT INTO prescriptions(appointment_id,doctor_id,patient_id,notes) VALUES ($1,$2,$3,$4)
        ON CONFLICT(appointment_id) DO UPDATE SET notes=excluded.notes RETURNING id`,[visit.id,visit.doctor_id,visit.patient_id,body.notes]);
      await tx.query('DELETE FROM prescription_items WHERE prescription_id=$1',[rx.id]);
      for (const item of body.items) {
        await tx.query(`INSERT INTO prescription_items(prescription_id,medicine_id,dose,frequency,duration,quantity) VALUES ($1,$2,$3,$4,$5,$6)`,
          [rx.id,item.medicineId,item.dose,item.frequency,item.duration,item.quantity]);
      }
      return rx;
    });
    res.json(record);
  });
}

