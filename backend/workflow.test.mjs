import assert from 'node:assert/strict';
import { test } from 'node:test';
import { once } from 'node:events';
import { createApp } from './app.mjs';
import { openDatabase } from './db.mjs';

test('restored database supports the patient, doctor, pharmacy and admin workflows', async t => {
  const db=await openDatabase({url:null});
  const server=createApp(db,'integration-test-secret-only').listen(0,'127.0.0.1');
  await once(server,'listening');
  t.after(async()=>{
    await new Promise(resolve=>server.close(resolve));
    await db.close();
  });
  const url='http://127.0.0.1:'+server.address().port+'/api';
  async function request(path,{token,method='GET',body,status=200,raw=false}={}){
    const response=await fetch(url+path,{method,headers:{
      ...(token?{Authorization:'Bearer '+token}:{}),...(body?{'Content-Type':'application/json'}:{})
    },body:body?JSON.stringify(body):undefined});
    const data=raw?await response.text():await response.json();
    assert.equal(response.status,status,path+' '+JSON.stringify(data));
    return data;
  }
  const login=async(email,password)=>(await request('/auth/login',{method:'POST',body:{email,password}})).token;
  const patient=await login('priya@medicare.in','patient123');
  const other=await login('aditi@medicare.in','patient123');
  const doctor=await login('dr.rao@medicare.in','doctor123');
  const pharmacist=await login('pharma@medicare.in','pharma123');
  const admin=await login('admin@medicare.in','admin123');

  await request('/dashboard',{status:401});
  await request('/dashboard',{token:doctor});
  await request('/dashboard',{token:pharmacist});
  await request('/admin/people?role=PATIENT',{token:patient,status:403});
  await request('/auth/register',{method:'POST',body:{name:'New Patient',email:'new@example.com',phone:'9000000013',password:'example123'},status:201});
  await request('/auth/register',{method:'POST',body:{name:'New Patient',email:'NEW@example.com',phone:'9000000013',password:'example123'},status:409});
  const baseline=await request('/dashboard',{token:admin});
  assert.equal(baseline.days.length,7);
  assert.equal(baseline.metrics.patients,6);
  const directory=await request('/doctors?q=chest%20pain&sort=fee&limit=1',{token:patient});
  assert.equal(directory.items[0].name,'Dr. Arjun Rao');
  const d=directory.items[0];
  await request('/doctors?availability=today',{token:patient});
  await request('/doctors?availability=tomorrow',{token:patient});
  const [appointmentDate,slotTime]=d.next_slot.split('T');
  const slots=await request('/doctors/'+d.id+'/slots?date='+appointmentDate,{token:patient});
  assert.ok(slots.some(slot=>slot.time===slotTime&&slot.available));
  const payload={doctorId:d.id,appointmentDate,slotTime,reason:'Integration test visit'};
  const parallel=await Promise.all([patient,other].map(token=>fetch(url+'/appointments',{method:'POST',
    headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},body:JSON.stringify(payload)})));
  assert.deepEqual(parallel.map(r=>r.status).sort(),[201,409]);
  const winner=parallel.findIndex(r=>r.status===201);
  const owner=[patient,other][winner];
  const stranger=[other,patient][winner];
  const visit=await parallel[winner].json();
  await request('/appointments/'+visit.id,{token:stranger,status:404});
  await request('/appointments/'+visit.id+'/status',{token:owner,method:'PATCH',body:{status:'COMPLETED'},status:403});
  const update=await request('/appointments/'+visit.id+'/status',{token:doctor,method:'PATCH',body:{status:'COMPLETED'}});
  assert.equal(update.status,'COMPLETED');
  const secondSlot=(await request('/doctors/'+d.id+'/slots?date='+appointmentDate,{token:patient})).find(slot=>slot.available);
  await request('/appointments/'+visit.id+'/reschedule',{token:owner,method:'PATCH',
    body:{appointmentDate,slotTime:secondSlot.time},status:400});
  const rx=await request('/appointments/'+visit.id+'/prescription',{token:doctor,method:'PUT',
    body:{notes:'Demo record',items:[{medicineId:1,dose:'As directed',frequency:'As directed',duration:'As directed',quantity:2}]}});
  assert.equal((await request('/prescriptions/'+rx.id,{token:owner})).items[0].quantity,2);
  await request('/prescriptions/'+rx.id,{token:stranger,status:404});

  const stock=async()=>(await request('/medicines?q=Paracetamol',{token:pharmacist})).items[0].stock;
  const initialStock=await stock();
  await request('/orders',{token:owner,method:'POST',body:{items:[{medicineId:1,quantity:1},{medicineId:8,quantity:1}]},status:400});
  assert.equal(await stock(),initialStock);
  await request('/orders',{token:owner,method:'POST',body:{items:[{medicineId:15,quantity:1}]},status:400});
  const order=await request('/orders',{token:owner,method:'POST',body:{prescriptionId:rx.id,items:[{medicineId:1,quantity:2}]},status:201});
  assert.equal(await stock(),initialStock-2);
  assert.ok((await request('/orders',{token:owner})).items.some(item=>item.id===order.id));
  assert.ok(!(await request('/orders',{token:stranger})).items.some(item=>item.id===order.id));
  await request('/orders/'+order.id+'/status',{token:pharmacist,method:'PATCH',body:{status:'DELIVERED'}});
  const updated=await request('/dashboard',{token:admin});
  assert.equal(Number(updated.metrics.revenue),Number(baseline.metrics.revenue)+Number(d.consultation_fee)+Number(order.total_amount));

  const date=(await request('/dashboard',{token:owner})).today;
  const lab=await request('/lab/bookings',{token:owner,method:'POST',body:{testId:1,bookingDate:date},status:201});
  await request('/lab/bookings/'+lab.id+'/report.pdf',{token:owner,status:409});
  await request('/lab/bookings/'+lab.id+'/status',{token:admin,method:'PATCH',body:{status:'SAMPLE_COLLECTED'}});
  await request('/lab/bookings/'+lab.id+'/status',{token:admin,method:'PATCH',body:{status:'REPORT_READY'}});
  await request('/lab/bookings/'+lab.id+'/report.pdf',{token:stranger,status:404});
  assert.match(await request('/lab/bookings/'+lab.id+'/report.pdf',{token:owner,raw:true}),/^%PDF-1.4/);
  assert.match(await request('/admin/appointments.csv',{token:admin,raw:true}),/^id,appointment_date,slot_time/);
});

