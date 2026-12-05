import { z } from 'zod';
import { labReportPdf } from './report.mjs';
import { id,date,one,rows,found,fail,paging,list } from './shared.mjs';
import { ownedVisit,visitFields,visitJoin } from './visits.mjs';

export function labRoutes(api,db,allow) {
  const clinical=allow('PATIENT','DOCTOR','ADMIN');
  const labJoin=`FROM lab_bookings b JOIN lab_tests t ON t.id=b.lab_test_id JOIN patients p ON p.id=b.patient_id
    JOIN users u ON u.id=p.user_id LEFT JOIN appointments a ON a.id=b.appointment_id`;
  const scope=`($1::text='ADMIN' OR ($1='PATIENT' AND b.patient_id=$2)
    OR ($1='DOCTOR' AND EXISTS (SELECT 1 FROM appointments v WHERE v.patient_id=b.patient_id
      AND v.doctor_id=$2 AND v.status IN ('CONFIRMED','COMPLETED'))))`;
  const context=req=>[req.user.role,req.user.patient_id??req.user.doctor_id??null];
  api.get('/lab/tests',clinical,async(req,res)=>{
    res.json(await list(db,req,'SELECT * FROM lab_tests WHERE name ILIKE $1 ORDER BY name,id',[paging(req).q]));
  });
  api.get('/lab/bookings',clinical,async(req,res)=>{
    const status=z.enum(['all','BOOKED','SAMPLE_COLLECTED','REPORT_READY']).default('all').parse(req.query.status);
    res.json(await list(db,req,`SELECT b.id,b.status,b.booking_date::text AS booking_date,t.name AS test,u.name AS patient
      ${labJoin} WHERE ${scope} AND concat_ws(' ',u.name,t.name) ILIKE $3 AND ($4='all' OR b.status::text=$4)
      ORDER BY b.booking_date DESC,b.id DESC`,[...context(req),paging(req).q,status]));
  });
  api.post('/lab/bookings',clinical,async(req,res)=>{
    const body=z.object({testId:id,bookingDate:date,appointmentId:id.optional(),patientId:id.optional()}).parse(req.body);
    let patient=req.user.patient_id??body.patientId;
    if (req.user.role==='DOCTOR' || body.appointmentId) {
      if (!body.appointmentId) fail(400,'Select a visit to order a lab test');
      const visit=await ownedVisit(db,req.user,body.appointmentId);
      if (!['CONFIRMED','COMPLETED'].includes(visit.status)) fail(400,'Choose a confirmed or completed visit');
      patient=visit.patient_id;
    }
    if (!patient) fail(400,'Select a patient');
    const row=await one(db,`INSERT INTO lab_bookings(patient_id,lab_test_id,booking_date,appointment_id)
      SELECT $1,$2,$3::date,$4 WHERE $3::date>=current_date RETURNING id`,[patient,body.testId,body.bookingDate,body.appointmentId??null]);
    if (!row) fail(400,'Choose today or a future date');
    res.status(201).json(row);
  });
  api.patch('/lab/bookings/:id/status',allow('ADMIN'),async(req,res)=>{
    const status=z.enum(['SAMPLE_COLLECTED','REPORT_READY']).parse(req.body?.status);
    const row=await one(db,`UPDATE lab_bookings SET status=$1 WHERE id=$2 AND booking_date<=current_date
      AND status=$3 RETURNING id,status`,[status,id.parse(req.params.id),status==='REPORT_READY'?'SAMPLE_COLLECTED':'BOOKED']);
    if (!row) fail(400,'That booking cannot move to the requested status');
    res.json(row);
  });
  api.get(['/lab/bookings/:id/report','/lab/bookings/:id/report.pdf'],clinical,async(req,res)=>{
    const report=found(await one(db,`SELECT b.id,b.booking_date::text AS booking_date,u.name AS patient,t.name AS test,b.status
      ${labJoin} WHERE ${scope} AND b.id=$3`,[...context(req),id.parse(req.params.id)]),'Lab booking not found');
    if (report.status!=='REPORT_READY') fail(409,'This report is still being prepared');
    if (req.path.endsWith('.pdf')) return res.attachment('medicare-report-'+report.id+'.pdf').send(labReportPdf(report));
    res.json(report);
  });
}

export function dashboardRoutes(api,db,allow) {
  api.get('/dashboard',async(req,res)=>{
    const {role,patient_id:patient,doctor_id:doctor}=req.user;
    const today=(await one(db,'SELECT current_date::text AS today')).today;
    if (role==='PATIENT') {
      const metrics=await one(db,`SELECT
        (SELECT count(*)::int FROM appointments WHERE patient_id=$1 AND status='CONFIRMED' AND appointment_date+slot_time>localtimestamp) AS upcoming,
        (SELECT count(*)::int FROM prescriptions WHERE patient_id=$1) AS prescriptions,
        (SELECT count(*)::int FROM lab_bookings WHERE patient_id=$1 AND status='REPORT_READY') AS reports,
        (SELECT coalesce(sum(total_amount),0) FROM orders WHERE patient_id=$1 AND status<>'CANCELLED'
          AND created_at>=date_trunc('month',now())) AS spending`,[patient]);
      const next=await one(db,`SELECT ${visitFields} ${visitJoin} WHERE a.patient_id=$1 AND a.status='CONFIRMED'
        AND a.appointment_date+a.slot_time>localtimestamp ORDER BY a.appointment_date,a.slot_time LIMIT 1`,[patient]);
      const recent=await rows(db,`SELECT ${visitFields} ${visitJoin} WHERE a.patient_id=$1 AND
        (a.status<>'CONFIRMED' OR a.appointment_date+a.slot_time<=localtimestamp)
        ORDER BY a.appointment_date DESC,a.slot_time DESC LIMIT 5`,[patient]);
      return res.json({today,metrics,next,recent});
    }
    if (role==='DOCTOR') {
      const metrics=await one(db,`SELECT count(*)::int AS today,count(*) FILTER(WHERE status='CONFIRMED')::int AS waiting,
        count(*) FILTER(WHERE status='COMPLETED')::int AS completed,count(*) FILTER(WHERE status='NO_SHOW')::int AS no_show
        FROM appointments WHERE doctor_id=$1 AND appointment_date=current_date AND status<>'CANCELLED'`,[doctor]);
      const recent=await rows(db,`SELECT ${visitFields} ${visitJoin} WHERE a.doctor_id=$1 AND a.appointment_date=current_date
        ORDER BY a.slot_time LIMIT 8`,[doctor]);
      return res.json({today,metrics,recent});
    }
    const low=await rows(db,`SELECT id,name,stock,expiry_date::text AS expiry_date,expiry_date<current_date AS expired FROM medicines
      WHERE is_active AND (stock<10 OR expiry_date<current_date) ORDER BY stock,id LIMIT 8`);
    if (role==='PHARMACIST') {
      const metrics=await one(db,`SELECT (SELECT count(*)::int FROM medicines WHERE is_active) AS inventory,
        (SELECT count(*)::int FROM medicines WHERE is_active AND stock<10) AS low,
        (SELECT count(*)::int FROM orders WHERE status='PENDING') AS pending,
        (SELECT count(*)::int FROM orders WHERE status='DELIVERED') AS delivered`);
      return res.json({today,metrics,low});
    }
    const metrics=await one(db,`SELECT
      (SELECT count(*)::int FROM patients p JOIN users u ON u.id=p.user_id WHERE u.is_active) AS patients,
      (SELECT count(*)::int FROM doctors d JOIN users u ON u.id=d.user_id WHERE u.is_active AND d.is_available) AS doctors,
      (SELECT count(*)::int FROM appointments WHERE appointment_date=current_date AND status<>'CANCELLED') AS today,
      (SELECT coalesce(sum(consultation_fee),0) FROM appointments WHERE status='COMPLETED')+
      (SELECT coalesce(sum(total_amount),0) FROM orders WHERE status<>'CANCELLED') AS revenue`);
    const days=await rows(db,`SELECT to_char(day,'YYYY-MM-DD') AS date,count(a.id)::int AS count
      FROM generate_series((current_date-6)::timestamp,current_date::timestamp,interval '1 day') day
      LEFT JOIN appointments a ON a.appointment_date=day::date AND a.status<>'CANCELLED' GROUP BY day ORDER BY day`);
    const departments=await rows(db,`SELECT d.specialization AS name,count(DISTINCT a.patient_id)::int AS count
      FROM doctors d LEFT JOIN appointments a ON a.doctor_id=d.id AND a.status<>'CANCELLED' GROUP BY d.specialization ORDER BY 2 DESC,1`);
    const recent=await rows(db,`SELECT ${visitFields} ${visitJoin} ORDER BY a.created_at DESC,a.id DESC LIMIT 6`);
    const registrations=await rows(db,`SELECT id,name,role,created_at FROM users ORDER BY created_at DESC,id DESC LIMIT 5`);
    res.json({today,metrics,days,departments,recent,low,registrations});
  });
  api.get('/admin/appointments.csv',allow('ADMIN'),async(_req,res)=>{
    const data=await rows(db,`SELECT ${visitFields} ${visitJoin} ORDER BY a.appointment_date DESC,a.slot_time DESC`);
    const columns=['id','appointment_date','slot_time','doctor','patient','specialization','reason','status','consultation_fee'];
    const cell=value=>{
      let text=String(value??'');
      if (/^[=+\-@\t\r\n]/.test(text)) text="'"+text;
      return '"'+text.replaceAll('"','""')+'"';
    };
    res.attachment('medicare-appointments.csv').type('text/csv').send([columns.join(','),...data.map(row=>columns.map(key=>cell(row[key])).join(','))].join('\r\n'));
  });
}

