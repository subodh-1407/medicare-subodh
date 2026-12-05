import React,{useState} from 'react';
import {Link,useNavigate,useParams,useSearchParams} from 'react-router-dom';
import {ArrowLeft,ArrowRight,CalendarDays,CheckCircle2,Clock,FlaskConical,Plus,Printer,ShoppingBag,Star,Stethoscope,Trash2} from 'lucide-react';
import {api,Avatar,Badge,Card,dateLabel,Empty,Feedback,Field,Heading,Modal,money,Pager,pretty,query,SearchBox,State,Table,timeLabel,today,useAction,useData,useList} from './ui.jsx';
import {VisitTable} from './dashboard.jsx';

const weekdays=['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'];
const monthFormat=new Intl.DateTimeFormat('en-IN',{month:'long',year:'numeric',timeZone:'UTC'});
function BookingCalendar({day,firstDay,weeklyOff,onChange}) {
  const [visibleMonth,setVisibleMonth]=useState(()=>new Date((day||firstDay).slice(0,7)+'-01T00:00:00Z'));
  const year=visibleMonth.getUTCFullYear();
  const month=visibleMonth.getUTCMonth();
  const length=new Date(Date.UTC(year,month+1,0)).getUTCDate();
  const move=direction=>setVisibleMonth(new Date(Date.UTC(year,month+direction,1)));
  const start=visibleMonth.getUTCDay();
  return <section className="booking-calendar" aria-label="Appointment calendar">
    <div className="row-heading">
      <button type="button" className="icon-button" aria-label="Previous month" disabled={visibleMonth.toISOString().slice(0,7)<=firstDay.slice(0,7)} onClick={()=>move(-1)}><ArrowLeft size={16}/></button>
      <strong aria-live="polite">{monthFormat.format(visibleMonth)}</strong>
      <button type="button" className="icon-button" aria-label="Next month" onClick={()=>move(1)}><ArrowRight size={16}/></button>
    </div>
    <div className="calendar-grid">
      {weekdays.map(name=><small key={name} title={name}>{name.slice(0,3)}</small>)}
      {Array.from({length:start},(_,index)=><span key={'blank-'+index}/>)}
      {Array.from({length},(_,index)=>{
        const date=new Date(Date.UTC(year,month,index+1));
        const value=date.toISOString().slice(0,10);
        return <button type="button" key={value} aria-label={dateLabel(value)} aria-pressed={value===day}
          disabled={value<firstDay||date.getUTCDay()===weeklyOff} onClick={()=>onChange(value)}>{index+1}</button>;
      })}
    </div>
  </section>;
}
function DoctorCard({doctor:d}) {
  return <Card className="doctor-card"><div className="doctor-info"><Avatar name={d.name} tone={d.id} large/><div><h2>{d.name}</h2><p>{d.specialization}</p></div><span className="rating"><Star size={14} fill="currentColor"/>{d.rating}</span></div>
    <div className="doctor-meta"><span><Stethoscope size={16}/>{d.experience_years} years</span><strong>{money(d.consultation_fee)}</strong></div>
    <p className="next-slot"><Clock size={16}/>{d.next_slot?'Next slot '+dateLabel(d.next_slot.slice(0,10))+' · '+timeLabel(d.next_slot.slice(11)):'No slots this week'}</p>
    <div className="actions"><Link className="button secondary" to={'/doctors/'+d.id}>View profile</Link><Link className="button primary" to={'/doctors/'+d.id+'/book'}>Book now <ArrowRight size={15}/></Link></div></Card>;
}
export function Directory(){
  const [filters,setFilters]=useState({});
  const specs=useData('/doctors/specializations');
  const list=useList('/doctors',filters);
  const set=(key,value)=>{setFilters({...filters,[key]:value});list.onPage(1);};
  return <div className="page stack"><Heading title="Find a doctor" description="Search by name, specialty or symptom and choose an available appointment."/>
    <Card><div className="toolbar"><SearchBox value={list.q} onChange={list.setQuery} placeholder="Search doctors, specialties or symptoms…"/>
      <select aria-label="Sort doctors" value={filters.sort||'rating'} onChange={e=>set('sort',e.target.value)}><option value="rating">Highest rated</option><option value="fee">Lowest fee</option><option value="experience">Most experienced</option></select>
      <select aria-label="Availability" value={filters.availability||''} onChange={e=>set('availability',e.target.value)}><option value="">Any availability</option><option value="today">Today</option><option value="tomorrow">Tomorrow</option></select>
    </div><div className="filters"><Field label="Minimum experience"><input type="number" min="0" placeholder="Years" value={filters.experience??''} onChange={e=>set('experience',e.target.value)}/></Field><Field label="Minimum rating"><select value={filters.rating||''} onChange={e=>set('rating',e.target.value)}><option value="">Any rating</option><option value="4">4+ stars</option><option value="4.5">4.5+ stars</option><option value="4.8">4.8+ stars</option></select></Field><Field label="Minimum fee"><input type="number" min="0" placeholder="₹" value={filters.minFee??''} onChange={e=>set('minFee',e.target.value)}/></Field><Field label="Maximum fee"><input type="number" min="0" placeholder="₹" value={filters.maxFee??''} onChange={e=>set('maxFee',e.target.value)}/></Field></div>
      <State state={specs}>{data=><div className="chips"><button className={!filters.specialization?'active':''} onClick={()=>set('specialization','')}>All specialties</button>{data.map(s=><button className={filters.specialization===s.specialization?'active':''} key={s.specialization} onClick={()=>set('specialization',s.specialization)}>{s.specialization}</button>)}</div>}</State></Card>
    <State state={list.state}>{data=><>{data.items.length?<div className="three-grid">{data.items.map(d=><DoctorCard key={d.id} doctor={d}/>)}</div>:<Empty>No doctors match your search.</Empty>}<Pager {...list} hasMore={data.hasMore}/></>}</State>
  </div>;
}
export function DoctorProfile(){
  const {id}=useParams();
  const state=useData('/doctors/'+id);
  return <div className="page stack"><Link className="text-link" to="/doctors"><ArrowLeft size={16}/> Find a doctor</Link><State state={state}>{d=><>
    <Heading title={d.name} description={d.specialization}><Link className="button primary" to={'/doctors/'+id+'/book'}><CalendarDays size={18}/> Book appointment</Link></Heading>
    <div className="dashboard-grid"><DoctorCard doctor={d}/><Card title="Practice details"><dl className="detail-grid"><div><dt>Qualifications</dt><dd>{d.qualifications}</dd></div><div><dt>Hours</dt><dd>{timeLabel(d.start_time)} – {timeLabel(d.end_time)}</dd></div><div><dt>Weekly day off</dt><dd>{weekdays[d.weekly_off]}</dd></div><div><dt>Consultation</dt><dd>{money(d.consultation_fee)}</dd></div></dl></Card></div>
    <Card title="About the doctor"><p>{d.bio||'No biography available.'}</p></Card><Card title="Reviews"><Empty>No reviews yet.</Empty></Card>
  </>}</State></div>;
}
export function PatientPicker({name='patientId'}) {
  const [search,setSearch]=useState('');
  const state=useData(query('/admin/people',{role:'PATIENT',q:search,limit:20}));
  return <div className="stack tight"><SearchBox value={search} onChange={setSearch} placeholder="Search patients by name or email…"/><Field label="Patient"><select name={name} required defaultValue=""><option value="">Select a patient</option>{state.data?.items.filter(p=>p.is_active).map(p=><option key={p.user_id} value={p.patient_id}>{p.name} · {p.email}</option>)}</select></Field>
    {state.loading&&<small>Loading patients…</small>}{state.error&&<small role="alert">{state.error}</small>}</div>;
}
export function Booking({user}){
  const {id}=useParams();
  const [params]=useSearchParams();
  const reschedule=params.get('reschedule');
  const [day,setDay]=useState('');
  const [slot,setSlot]=useState('');
  const [confirmed,setConfirmed]=useState(null);
  const doctor=useData('/doctors/'+id);
  const appointment=useData(reschedule?'/appointments/'+reschedule:null);
  const action=useAction();
  const selectedDay=day||doctor.data?.next_slot?.slice(0,10)||'';
  const slots=useData(selectedDay?query('/doctors/'+id+'/slots',{date:selectedDay}):null);
  async function submit(e){
    e.preventDefault();
    const fields=Object.fromEntries(new FormData(e.currentTarget));
    const path=reschedule?'/appointments/'+reschedule+'/reschedule':'/appointments';
    const body={...fields,doctorId:id,appointmentDate:selectedDay,slotTime:slot};
    const result=await action.run(()=>api(path,{method:reschedule?'PATCH':'POST',body}));
    if(result)setConfirmed(result.id);
    else{setSlot('');slots.reload();}
  }
  if(confirmed)return <Card className="confirmation"><CheckCircle2 size={46}/><h1>{reschedule?'Appointment rescheduled':'Appointment confirmed'}</h1><p>Appointment #{confirmed} · {dateLabel(selectedDay)} at {timeLabel(slot)}</p>
    <Link className="button primary" to={'/appointments/'+confirmed}>View appointment <ArrowRight size={16}/></Link></Card>;
  return <div className="page stack"><Link className="text-link" to={'/doctors/'+id}><ArrowLeft size={16}/> Doctor profile</Link>
    <Heading title={reschedule?'Reschedule appointment':'Book an appointment'} description="Choose an available date and time for your visit."/>
    {reschedule&&<State state={appointment}>{record=>record.doctor_id!==Number(id)?<p className="alert error">Choose the doctor assigned to this visit.</p>:null}</State>}
    <Feedback action={action}/><State state={doctor}>{d=><div className="booking-grid">
      <Card title="Select a date and time"><form className="stack" onSubmit={submit}>
        <BookingCalendar day={selectedDay} firstDay={d.today} weeklyOff={d.weekly_off} onChange={value=>{setDay(value);setSlot('');}}/>
        <small className="muted">Appointments are shown in India Standard Time. The practice is closed on {weekdays[d.weekly_off]}.</small>
        <State state={slots}>{data=>data.length?<div className="slot-grid">{data.map(s=><button key={s.time} type="button" className={'slot '+(s.time===slot?'active':'')} aria-pressed={s.time===slot} disabled={!s.available} onClick={()=>setSlot(s.time)}>{timeLabel(s.time)}</button>)}</div>:<Empty>No slots on this date. Pick another day.</Empty>}</State>
        {!reschedule&&<>{user.role==='ADMIN'&&<PatientPicker/>}<Field label="Reason for visit"><textarea name="reason" required maxLength={1000} placeholder="Tell us what you'd like to discuss." rows={3}/></Field></>}
        <button className="button primary" disabled={!slot||action.busy||(reschedule&&appointment.data?.doctor_id!==Number(id))}>{action.busy?'Saving…':reschedule?'Confirm new time':'Confirm appointment'}<ArrowRight size={16}/></button>
      </form></Card><DoctorCard doctor={d}/></div>}</State>
  </div>;
}
export function Appointments({user}){
  const {id}=useParams();
  const [params]=useSearchParams();
  const [period,setPeriod]=useState(params.get('period')||(user.role==='DOCTOR'?'today':'all'));
  const [cancel,setCancel]=useState(params.get('cancel')==='1');
  const visits=useList('/appointments',{period});
  const detail=useData(id?'/appointments/'+id:null);
  const action=useAction();
  async function setStatus(visit,status){
    const result=await action.run(()=>api('/appointments/'+visit.id+'/status',{method:'PATCH',body:{status}}),'Appointment updated');
    if(result){setCancel(false);detail.reload();visits.state.reload();}
  }
  const doctor=user.role==='DOCTOR';
  return <div className="page stack">{id?<><Link className="text-link" to="/appointments"><ArrowLeft size={16}/> Appointments</Link><Feedback action={action}/><State state={detail}>{visit=><>
    <Heading title={'Appointment #'+visit.id} description={visit.specialization}><Badge value={visit.status}/></Heading>
    <Card title="Visit details"><dl className="detail-grid"><div><dt>Doctor</dt><dd>{visit.doctor}</dd></div><div><dt>Patient</dt><dd>{visit.patient}</dd></div><div><dt>Date and time</dt><dd>{dateLabel(visit.appointment_date)} · {timeLabel(visit.slot_time)}</dd></div><div><dt>Consultation fee</dt><dd>{money(visit.consultation_fee)}</dd></div><div><dt>Reason for visit</dt><dd>{visit.reason}</dd></div></dl>
      <div className="actions">
        {visit.status==='CONFIRMED'&&(doctor||user.role==='ADMIN')&&<><button className="button primary" onClick={()=>setStatus(visit,'COMPLETED')} disabled={action.busy}>Mark complete</button><button className="button secondary" onClick={()=>setStatus(visit,'NO_SHOW')} disabled={action.busy}>Mark no-show</button></>}
        {visit.status==='CONFIRMED'&&!doctor&&<>{visit.is_future&&<Link className="button secondary" to={'/doctors/'+visit.doctor_id+'/book?reschedule='+visit.id}>Reschedule</Link>}
          {(visit.is_future||user.role==='ADMIN')&&<button className="button secondary danger-text" onClick={()=>setCancel(true)}>Cancel appointment</button>}</>}
        {visit.status==='COMPLETED'&&user.role!=='PATIENT'&&<Link className="button primary" to={'/appointments/'+visit.id+'/prescription'}>{visit.prescription_id?'Edit prescription':'Write prescription'}</Link>}
        {visit.prescription_id&&<Link className="button secondary" to={'/prescriptions/'+visit.prescription_id}>View prescription</Link>}
      </div>
    </Card>
    {cancel&&visit.status==='CONFIRMED'&&<Modal title="Cancel this appointment?" onClose={()=>setCancel(false)}><p>The time will become available for another patient.</p><Feedback action={action}/><div className="actions"><button className="button secondary" onClick={()=>setCancel(false)}>Keep appointment</button><button className="button destructive" onClick={()=>setStatus(visit,'CANCELLED')} disabled={action.busy}>Confirm cancellation</button></div></Modal>}
  </>}</State></>:<>
    <Heading title={doctor?'Today’s queue':user.role==='ADMIN'?'Hospital appointments':'My appointments'} description={doctor?'Review appointments in scheduled order.':'View appointment details and manage confirmed visits.'}>
      {!doctor&&<Link className="button primary" to="/doctors"><Plus size={18}/> Book appointment</Link>}</Heading>
    <Card><div className="toolbar"><SearchBox value={visits.q} onChange={visits.setQuery} placeholder="Search appointments…"/><select aria-label="Appointment period" value={period} onChange={e=>{visits.onPage(1);setPeriod(e.target.value);}}>
      <option value="all">All appointments</option><option value="today">Today</option><option value="upcoming">Upcoming</option><option value="past">Past</option></select></div>
      <State state={visits.state}>{data=><><VisitTable items={data.items} role={user.role}/><Pager {...visits} hasMore={data.hasMore}/></>}</State>
    </Card>
  </>}</div>;
}
export function Prescriptions({user}){
  const list=useList('/prescriptions');
  return <div className="page stack"><Heading title={user.role==='PATIENT'?'My prescriptions':'Prescriptions'} description="Review prescriptions linked to completed visits."/><Card><div className="toolbar"><SearchBox value={list.q} onChange={list.setQuery}/></div><State state={list.state}>{data=><>
    <Table items={data.items} columns={[[ 'Prescription',r=><Link className="text-link" to={'/prescriptions/'+r.id}>Prescription #{r.id}</Link>],['Doctor',r=>r.doctor],
      ...(user.role==='PATIENT'?[]:[['Patient',r=>r.patient]]),['Visit date',r=>dateLabel(r.appointment_date)],['Advice',r=>r.notes||'—']]}/>
    <Pager {...list} hasMore={data.hasMore}/></>}</State></Card></div>;
}
export function Prescription({user}){
  const {id}=useParams();
  const state=useData('/prescriptions/'+id);
  return <div className="page stack"><Link className="text-link no-print" to="/prescriptions"><ArrowLeft size={16}/> Prescriptions</Link><State state={state}>{rx=><>
    <Heading title={'Prescription #'+rx.id} description={rx.doctor+' · '+dateLabel(rx.appointment_date)}><div className="actions no-print"><button className="button secondary" onClick={()=>window.print()}><Printer size={17}/> Print / Save PDF</button>
      {user.role==='PATIENT'&&<Link className="button primary" to={'/pharmacy?rx='+id}><ShoppingBag size={17}/> Order medicines</Link>}</div></Heading>
    <Card title="Prescription details"><dl className="detail-grid"><div><dt>Patient</dt><dd>{rx.patient}</dd></div><div><dt>Doctor</dt><dd>{rx.doctor}</dd></div><div><dt>Advice</dt><dd>{rx.notes||'No additional advice recorded.'}</dd></div></dl>
      <Table items={rx.items.map(m=>({...m,id:m.medicineId}))} columns={[[ 'Medicine',m=>m.medicine],['Dose',m=>m.dose],['Frequency',m=>m.frequency],['Duration',m=>m.duration],['Quantity',m=>m.quantity]]}/></Card>
  </>}</State></div>;
}
const blankMedicine=()=>({key:crypto.randomUUID(),medicineId:'',dose:'',frequency:'',duration:'',quantity:1});
function MedicineRow({item,setItem,remove}){
  const [search,setSearch]=useState('');
  const state=useData(query('/medicines',{q:search,limit:25}));
  const options=state.data?.items||[];
  return <div className="rx-row"><div className="row-heading"><strong>Medicine</strong><button type="button" className="icon-button danger-text" onClick={remove} aria-label="Remove medicine"><Trash2 size={17}/></button></div>
    <SearchBox value={search} onChange={setSearch} placeholder="Search medicine master…"/>
    <Field label="Medicine"><select required value={item.medicineId} onChange={e=>setItem({...item,medicineId:e.target.value,medicine:options.find(m=>String(m.id)===e.target.value)?.name})}>
      <option value="">Select medicine</option>{item.medicineId&&!options.some(m=>m.id===Number(item.medicineId))&&<option value={item.medicineId}>{item.medicine||'Selected medicine'}</option>}
      {options.map(m=><option key={m.id} value={m.id}>{m.name}</option>)}</select></Field>
    {state.error&&<small role="alert">{state.error}</small>}
    <div className="filters">{[['dose','Dose'],['frequency','Frequency'],['duration','Duration'],['quantity','Quantity']].map(([key,label])=><Field label={label} key={key}><input required value={item[key]} type={key==='quantity'?'number':'text'} min={key==='quantity'?1:undefined} max={key==='quantity'?1000:undefined} onChange={e=>setItem({...item,[key]:e.target.value})}/></Field>)}</div>
  </div>;
}
function RxForm({visit,rx}){
  const [items,setItems]=useState(()=>rx?rx.items.map(i=>({...i,key:crypto.randomUUID()})):[blankMedicine()]);
  const [notes,setNotes]=useState(rx?.notes||'');
  const [lab,setLab]=useState(false);
  const tests=useData(lab?'/lab/tests?limit=50':null);
  const action=useAction();
  const labAction=useAction();
  const navigate=useNavigate();
  async function submit(e){
    e.preventDefault();
    const result=await action.run(()=>api('/appointments/'+visit.id+'/prescription',{method:'PUT',body:{notes,items}}));
    if(result)navigate('/prescriptions/'+result.id);
  }
  async function orderLab(e){
    e.preventDefault();
    const data=Object.fromEntries(new FormData(e.currentTarget));
    const result=await labAction.run(()=>api('/lab/bookings',{method:'POST',body:{...data,appointmentId:visit.id}}),'Lab test booked');
    if(result)setLab(false);
  }
  return <><Feedback action={action}/><Feedback action={labAction}/>
    <Card title="Medicines and instructions"><form className="stack" onSubmit={submit}>
      {items.map(item=><MedicineRow key={item.key} item={item} setItem={value=>setItems(items.map(i=>i.key===item.key?value:i))} remove={()=>setItems(items.filter(i=>i.key!==item.key))}/>)}
      <div><button type="button" className="button secondary" disabled={items.length>=30} onClick={()=>setItems([...items,blankMedicine()])}><Plus size={16}/> Add medicine</button></div>
      <Field label="Advice"><textarea rows={3} maxLength={1000} value={notes} onChange={e=>setNotes(e.target.value)}/></Field>
      <div className="actions"><button className="button primary" disabled={action.busy||!items.length}>Save prescription</button><button className="button secondary" type="button" onClick={()=>setLab(true)}><FlaskConical size={16}/> Order a lab test</button></div></form></Card>
    {lab&&<Modal title="Order lab test" onClose={()=>setLab(false)}><State state={tests}>{data=><form className="stack" onSubmit={orderLab}>
      <Field label="Lab test"><select name="testId" required defaultValue=""><option value="">Select a test</option>{data.items.map(t=><option key={t.id} value={t.id}>{t.name}</option>)}</select></Field>
      <Field label="Booking date"><input name="bookingDate" required type="date" min={today()} defaultValue={today()}/></Field><button className="button primary" disabled={labAction.busy}>Confirm lab booking</button>
    </form>}</State></Modal>}</>;
}
function EditorContent({visit}){
  const rx=useData(visit.prescription_id?'/prescriptions/'+visit.prescription_id:null);
  if(visit.status!=='COMPLETED')return <Empty>Complete this visit before writing a prescription.</Empty>;
  return visit.prescription_id?<State state={rx}>{data=><RxForm visit={visit} rx={data}/>}</State>:<RxForm visit={visit}/>;
}
export function PrescriptionEditor(){
  const {visitId}=useParams();
  const state=useData('/appointments/'+visitId);
  return <div className="page stack"><Link className="text-link" to={'/appointments/'+visitId}><ArrowLeft size={16}/> Appointment details</Link><State state={state}>{visit=><>
    <Heading title={visit.prescription_id?'Edit prescription':'Write prescription'} description={visit.patient+' · Appointment #'+visit.id}/><EditorContent visit={visit}/>
  </>}</State></div>;
}

