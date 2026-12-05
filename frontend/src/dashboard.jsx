import React from 'react';
import {Link} from 'react-router-dom';
import {Activity, ArrowDownToLine, ArrowRight, CalendarDays, CalendarPlus, ClipboardList, Clock, FlaskConical, HeartPulse, IndianRupee, Package, Pill, ShoppingBag, Stethoscope, Users} from 'lucide-react';
import {api,Avatar,Badge,Card,dateLabel,Download,Empty,Feedback,Heading,money,State,Table,timeLabel,useAction,useData} from './ui.jsx';

const config={
  PATIENT:[['upcoming','Upcoming visits',CalendarDays],['prescriptions','Prescriptions',ClipboardList],['reports','Reports ready',FlaskConical],['spending','Medicine spend this month',IndianRupee,money]],
  DOCTOR:[['today','Visits today',CalendarDays],['waiting','Confirmed',Clock],['completed','Completed',ClipboardList],['no_show','No-shows',Users]],
  PHARMACIST:[['inventory','Active medicines',Pill],['low','Low stock',Activity],['pending','Pending orders',ShoppingBag],['delivered','Delivered orders',Package]],
  ADMIN:[['patients','Total patients',Users],['doctors','Active doctors',Stethoscope],['today','Appointments today',CalendarDays],['revenue','Total revenue',IndianRupee,money]],
};
export function VisitTable({items,role}) {
  return <Table items={items} empty="No appointments to show." columns={[
    [role==='PATIENT'?'Doctor':'Patient',r=><Link className="person-cell" to={'/appointments/'+r.id}><Avatar name={role==='PATIENT'?r.doctor:r.patient} tone={r.id}/><span><strong>{role==='PATIENT'?r.doctor:r.patient}</strong><small>{role==='PATIENT'?r.specialization:r.doctor}</small></span></Link>],
    ['Date & time',r=><>{dateLabel(r.appointment_date)}<small className="table-sub">{timeLabel(r.slot_time)}</small></>],
    ['Reason',r=>r.reason],['Status',r=><Badge value={r.status}/>],['Details',r=><Link className="icon-button" to={'/appointments/'+r.id} aria-label={'View appointment '+r.id}><ArrowRight size={17}/></Link>],
  ]}/>;
}
function StockTable({items}) {
  return <Table items={items} empty="No inventory alerts." columns={[
    ['Medicine',r=><strong>{r.name}</strong>],['Stock',r=>r.stock],
    ['Status',r=><Badge value={r.expired?'Expired':r.stock===0?'Out of stock':'Low stock'} tone={r.expired||r.stock===0?'danger':'warning'}/>],
  ]}/>;
}
function Charts({data}) {
  const max=Math.max(...data.days.map(day=>day.count),1);
  const shades=['#6e53dc','#9a82eb','#46a5a6','#df9b62','#ca80b9'];
  const total=data.departments.reduce((sum,d)=>sum+d.count,0);
  let position=0;
  const stops=data.departments.filter(d=>d.count>0).map(d=>{
    const start=position;position+=d.count/total*100;
    return shades[data.departments.indexOf(d)%shades.length]+' '+start+'% '+position+'%';
  });
  return <div className="dashboard-grid">
    <Card title="Appointment activity" description="Last 7 days"><div className="bars" aria-label="Appointments in the last seven days">{data.days.map(day=><div className="bar-column" key={day.date}>
      <div className="bar-track"><div className="bar-fill" style={{height:day.count/max*100+'%'}}><span>{day.count}</span></div></div>
      <small>{new Intl.DateTimeFormat('en-IN',{weekday:'short',timeZone:'UTC'}).format(new Date(day.date))}</small></div>)}</div></Card>
    <Card title="Patients by department" description="Unique patients in each specialty"><div className="donut-layout"><div className="donut" style={{background:total?'conic-gradient('+stops.join(',')+')':'#edeaf4'}}><div><strong>{total}</strong><small>Department visits</small></div></div><ul>{data.departments.map((d,i)=><li key={d.name}><span className="legend-dot" style={{background:shades[i%shades.length]}}/>{d.name}<b>{d.count}</b></li>)}</ul></div></Card>
  </div>;
}
function PatientOverview({data}) {
  const actions=[['Book appointment','/doctors',CalendarPlus],['Order medicine','/pharmacy',Pill],['Book a lab test','/labs',FlaskConical],['Download report','/labs?report=ready',ArrowDownToLine]];
  return <>
    <div className="dashboard-grid patient-grid">
      <Card title="Next appointment" action={<Link className="text-link" to="/appointments">All appointments <ArrowRight size={15}/></Link>}>
        {data.next?<div className="next-visit"><div className="next-person"><Avatar name={data.next.doctor} large/><div><strong>{data.next.doctor}</strong><p>{data.next.specialization}</p></div><Badge value={data.next.status}/></div>
          <div className="next-details"><span><CalendarDays size={17}/>{dateLabel(data.next.appointment_date)}</span><span><Clock size={17}/>{timeLabel(data.next.slot_time)}</span></div>
          <div className="actions"><Link className="button secondary compact" to={'/appointments/'+data.next.id}>View details</Link>
            <Link className="button secondary compact" to={'/doctors/'+data.next.doctor_id+'/book?reschedule='+data.next.id}>Reschedule</Link>
            <Link className="text-link danger-text" to={'/appointments/'+data.next.id+'?cancel=1'}>Cancel</Link></div></div>:<Empty>No upcoming appointment.</Empty>}
      </Card>
      <Card title="Quick actions"><div className="quick-grid">{actions.map(([title,path,Icon],i)=><Link className="quick-item" to={path} key={title}><span className={'quick-icon tone-'+i}><Icon size={19}/></span><span>{title}</span><ArrowRight size={15}/></Link>)}</div></Card>
    </div>
    <Card title="Recent visits" action={<Link className="text-link" to="/appointments?period=past">View history <ArrowRight size={15}/></Link>}><VisitTable items={data.recent} role="PATIENT"/></Card>
  </>;
}
export function Dashboard({user}) {
  const state=useData('/dashboard');
  const action=useAction();
  const first=user.name.replace(/^Dr\. /,'').split(' ')[0];
  const configByRole={
    PATIENT:['Your appointment, prescription and lab activity in one place.','Find a doctor','/doctors',CalendarPlus],
    DOCTOR:['Review your schedule and manage today’s patient visits.','Open today’s queue','/appointments',CalendarDays],
    PHARMACIST:['Track medicine availability and fulfil patient orders.','Manage inventory','/pharmacy',Pill],
    ADMIN:['Monitor hospital activity, patient visits and pharmacy operations.','Manage people','/people',Users],
  };
  const [copy,label,path,Icon]=configByRole[user.role];
  return <div className="stack page">
    <Heading title={user.role==='ADMIN'?'Hospital overview':user.role==='PHARMACIST'?'Pharmacy overview':'Welcome, '+(user.role==='DOCTOR'?'Dr. ':'')+first} description={copy}>
      {user.role==='ADMIN'?<Download label="medicare-appointments.csv" download={()=>action.run(()=>api('/admin/appointments.csv',{blob:true}))}><ArrowDownToLine size={17}/> Export visits</Download>:<Link className="button primary" to={path}><Icon size={18}/>{label}</Link>}
    </Heading>
    <Feedback action={action}/>
    <State state={state}>{data=><>
      <section className="welcome-banner"><div><div className="banner-date"><CalendarDays size={16}/>{dateLabel(data.today)}</div><h2>{{PATIENT:'Manage your care',DOCTOR:'Your clinical workspace',PHARMACIST:'Pharmacy operations',ADMIN:'Hospital operations'}[user.role]}</h2>
      <Link to={path}> {label} <ArrowRight size={17}/></Link></div><div className="banner-art" aria-hidden="true"><HeartPulse size={101} strokeWidth={1.1}/></div></section>
      <div className="kpis">{config[user.role].map(([key,title,Metric,format],i)=><div className="card kpi" key={key}><span className={'kpi-icon tone-'+i}><Metric size={20}/></span><span>{title}</span><strong>{format?format(data.metrics[key]):data.metrics[key]}</strong></div>)}</div>
      {user.role==='PATIENT'&&<PatientOverview data={data}/>}
      {user.role==='DOCTOR'&&<Card title="Today’s queue" action={<Link className="text-link" to="/appointments">View queue <ArrowRight size={15}/></Link>}><VisitTable items={data.recent} role={user.role}/></Card>}
      {user.role==='PHARMACIST'&&<Card title="Inventory alerts" action={<Link className="text-link" to="/pharmacy">Open inventory <ArrowRight size={15}/></Link>}><StockTable items={data.low}/></Card>}
      {user.role==='ADMIN'&&<><Charts data={data}/><Card title="Latest appointments" action={<Link className="text-link" to="/appointments">View appointments <ArrowRight size={15}/></Link>}><VisitTable items={data.recent} role={user.role}/></Card><div className="dashboard-grid">
        <Card title="Inventory alerts"><StockTable items={data.low}/></Card><Card title="Recent registrations"><Table items={data.registrations} columns={[[ 'Name',r=><strong>{r.name}</strong>],['Role',r=><Badge value={r.role}/>],['Registered',r=>dateLabel(r.created_at)]]}/></Card></div></>}
    </>}</State>
  </div>;
}

