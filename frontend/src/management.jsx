import React,{useEffect,useState} from 'react';
import {Link,useNavigate,useSearchParams} from 'react-router-dom';
import {Download as DownloadIcon,FlaskConical,Pill,Plus,ShoppingBag,Trash2} from 'lucide-react';
import {api,Avatar,Badge,Card,dateLabel,Download,Empty,Feedback,Field,Heading,Modal,money,Pager,pretty,SearchBox,State,Table,today,useAction,useData,useList} from './ui.jsx';
import {PatientPicker} from './clinical.jsx';

const stockBadge=m=>m.expired?<Badge value="Expired" tone="danger"/>:!m.is_active?<Badge value="Archived"/>:m.stock===0?<Badge value="Out of stock" tone="danger"/>:m.stock<10?<Badge value="Low stock" tone="warning"/>:<Badge value="In stock" tone="success"/>;
const medicineFields=[['name','Medicine name'],['category','Category'],['price','Unit price (₹)','number'],['stock','On hand','number'],['expiry_date','Expiry date','date']];
function MedicineForm({medicine,onClose,onSave}){
  const action=useAction();
  return <Modal title={medicine.id?'Edit medicine':'Add medicine'} onClose={onClose}><Feedback action={action}/>
    <form className="stack" onSubmit={async e=>{
      e.preventDefault();
      const form=new FormData(e.currentTarget);
      const result=await action.run(()=>api('/medicines'+(medicine.id?'/'+medicine.id:''),{
        method:medicine.id?'PATCH':'POST',body:{...Object.fromEntries(form),originalStock:medicine.stock,is_active:form.has('is_active')}
      }));
      if(result)onSave();
    }}><div className="filters">{medicineFields.map(([key,label,type])=><Field label={label} key={key}>
      <input required name={key} type={type||'text'} min={type==='number'?0:undefined} step={key==='price'?'0.01':undefined} defaultValue={medicine[key]??''}/>
    </Field>)}</div><Field label="Description"><textarea name="description" defaultValue={medicine.description} rows={3}/></Field>
      <label className="check"><input type="checkbox" name="is_active" defaultChecked={medicine.is_active!==false}/> Active in the catalog</label>
      <button className="button primary" disabled={action.busy}>Save medicine</button></form></Modal>;
}
export function Pharmacy({user}){
  const staff=user.role!=='PATIENT';
  const [params]=useSearchParams();
  const rxId=staff?null:params.get('rx');
  const rx=useData(rxId?'/prescriptions/'+rxId:null);
  const [cart,setCart]=useState([]);
  const [loadedRx,setLoadedRx]=useState(null);
  const [filter,setFilter]=useState('all');
  const [record,setRecord]=useState(null);
  const [archive,setArchive]=useState(null);
  const list=useList('/medicines',{filter});
  const action=useAction();
  const navigate=useNavigate();
  useEffect(()=>{
    if(rx.data&&loadedRx!==rxId){
      setCart(rx.data.items.map(i=>({...i,id:i.medicineId,name:i.medicine})));
      setLoadedRx(rxId);
    }
  },[rx.data,rxId,loadedRx]);
  const setQuantity=(id,quantity)=>setCart(cart.map(i=>i.id===id?{...i,quantity}:i));
  function add(m){
    const existing=cart.find(i=>i.id===m.id);
    if(existing)setQuantity(m.id,Math.min(m.stock,Number(existing.quantity)+1));
    else setCart([...cart,{...m,quantity:1}]);
  }
  async function checkout(e){
    e.preventDefault();
    const result=await action.run(()=>api('/orders',{method:'POST',body:{prescriptionId:rxId||undefined,items:cart.map(i=>({medicineId:i.id,quantity:i.quantity}))}}));
    if(result)navigate('/orders?placed='+result.id);
    else list.state.reload();
  }
  return <div className="page stack"><Heading title={staff?'Medicine inventory':'Pharmacy'} description={staff?'Manage the medicine catalog, availability and expiry dates.':'Browse available medicines and review your cart before ordering.'}>
    {staff?<button className="button primary" onClick={()=>setRecord({})}><Plus size={18}/> Add medicine</button>:<Link className="button secondary" to="/orders"><ShoppingBag size={17}/> My orders</Link>}</Heading>
    <Feedback action={action}/>{rxId&&<State state={rx}>{data=><div className="alert">Medicines from prescription #{data.id} have been added to your cart.</div>}</State>}
    <div className={staff?'stack':'booking-grid'}><Card title={staff?'Medicine catalog':'Browse medicines'}>
      <div className="toolbar"><SearchBox value={list.q} onChange={list.setQuery} placeholder="Search medicines or categories…"/>
        {staff&&<select aria-label="Stock filter" value={filter} onChange={e=>{setFilter(e.target.value);list.onPage(1);}}><option value="all">All inventory</option><option value="low">Low stock</option><option value="expired">Expired</option><option value="inactive">Archived</option></select>}</div>
      <State state={list.state}>{data=><><Table items={data.items} columns={[[ 'Medicine',m=><span><strong>{m.name}</strong><small className="table-sub">{m.category}</small></span>],['Price',m=>money(m.price)],
        ...(staff?[['Stock',m=>m.stock],['Expiry',m=>dateLabel(m.expiry_date)]]:[]),['Status',stockBadge],
        ['Actions',m=>staff?<div className="actions"><button className="button secondary compact" onClick={()=>setRecord(m)}>Edit</button>
          {m.is_active&&<button className="icon-button danger-text" aria-label={'Archive '+m.name} onClick={()=>setArchive(m)}><Trash2 size={17}/></button>}</div>
          :<button className="button secondary compact" onClick={()=>add(m)} disabled={!m.stock||m.expired}><Plus size={15}/> Add</button>]]}/>
        <Pager {...list} hasMore={data.hasMore}/></>}</State></Card>
      {!staff&&<Card title="Your cart" className="cart-card">{cart.length?<form className="stack" onSubmit={checkout}>{cart.map(i=><div className="cart-row" key={i.id}><div><strong>{i.name}</strong><small>{money(i.price)} each</small></div>
        <input type="number" min="1" max="1000" aria-label={'Quantity for '+i.name} required value={i.quantity} onChange={e=>setQuantity(i.id,e.target.value)}/>
        <button className="icon-button danger-text" type="button" onClick={()=>setCart(cart.filter(m=>m.id!==i.id))} aria-label={'Remove '+i.name}><Trash2 size={17}/></button></div>)}
        <div className="cart-total"><span>Estimated total</span><strong>{money(cart.reduce((sum,i)=>sum+Number(i.price)*Number(i.quantity),0))}</strong></div>
        <button className="button primary" disabled={action.busy}><ShoppingBag size={17}/> {action.busy?'Placing order…':'Place order'}</button></form>:<Empty>Your cart is empty.</Empty>}</Card>}</div>
    {record&&<MedicineForm medicine={record} onClose={()=>setRecord(null)} onSave={()=>{setRecord(null);list.state.reload();}}/>}
    {archive&&<Modal title={'Archive '+archive.name+'?'} onClose={()=>setArchive(null)}><Feedback action={action}/><p>Existing prescriptions and orders will retain this medicine.</p><button className="button destructive" disabled={action.busy} onClick={async()=>{
      const result=await action.run(()=>api('/medicines/'+archive.id,{method:'DELETE'}),'Medicine archived');
      if(result){setArchive(null);list.state.reload();}
    }}>Archive medicine</button></Modal>}
  </div>;
}
export function Orders({user}){
  const [params]=useSearchParams();
  const [status,setStatus]=useState('all');
  const [selected,setSelected]=useState(null);
  const list=useList('/orders',{status});
  const action=useAction();
  const patient=user.role==='PATIENT';
  async function update(order,status){
    const result=await action.run(()=>api('/orders/'+order.id+'/status',{method:'PATCH',body:{status}}),'Order updated');
    if(result){setSelected(null);list.state.reload();}
  }
  return <div className="page stack"><Heading title={patient?'My medicine orders':'Medicine orders'} description="Review order details and track fulfilment.">{patient&&<Link className="button primary" to="/pharmacy"><Pill size={17}/> Browse medicines</Link>}</Heading>
    {params.get('placed')&&<div className="alert success" role="status">Order #{params.get('placed')} placed successfully.</div>}<Feedback action={action}/>
    <Card><div className="toolbar"><SearchBox value={list.q} onChange={list.setQuery} placeholder="Search orders…"/><select aria-label="Order status" value={status} onChange={e=>{list.onPage(1);setStatus(e.target.value);}}>
      <option value="all">All statuses</option>{['PENDING','DELIVERED','CANCELLED'].map(s=><option key={s} value={s}>{pretty(s)}</option>)}</select></div>
      <State state={list.state}>{data=><><Table items={data.items} columns={[[ 'Order',o=><button className="text-button" onClick={()=>setSelected(o)}>Order #{o.id}</button>],
        ...(patient?[]:[['Patient',o=>o.patient]]),['Placed',o=>dateLabel(o.created_at)],['Total',o=>money(o.total_amount)],['Status',o=><Badge value={o.status}/>],
        ['Actions',o=><button className="button secondary compact" onClick={()=>setSelected(o)}>View order</button>]]}/><Pager {...list} hasMore={data.hasMore}/></>}</State></Card>
    {selected&&<Modal title={'Order #'+selected.id} onClose={()=>setSelected(null)}><Feedback action={action}/><Badge value={selected.status}/>
      <ul className="order-items">{selected.items?.map(i=><li key={i.medicine}><span>{i.medicine} × {i.quantity}</span><strong>{money(i.quantity*Number(i.price))}</strong></li>)}</ul>
      <div className="cart-total"><span>Total</span><strong>{money(selected.total_amount)}</strong></div>
      {!patient&&selected.status==='PENDING'&&<div className="actions"><button className="button primary" onClick={()=>update(selected,'DELIVERED')} disabled={action.busy}>Mark delivered</button>
        <button className="button secondary danger-text" onClick={()=>update(selected,'CANCELLED')} disabled={action.busy}>Cancel and restock</button></div>}</Modal>}
  </div>;
}
export function Labs({user}){
  const [params]=useSearchParams();
  const [status,setStatus]=useState(params.get('report')==='ready'?'REPORT_READY':'all');
  const [test,setTest]=useState(null);
  const [tab,setTab]=useState(user.role==='DOCTOR'||params.has('report')?'bookings':'tests');
  const tests=useList('/lab/tests');
  const bookings=useList('/lab/bookings',{status});
  const action=useAction();
  return <div className="page stack"><Heading title="Lab tests" description="Browse the test catalog, book a test or track a report."/><Feedback action={action}/>
    <div className="chips"><button className={tab==='tests'?'active':''} onClick={()=>setTab('tests')}>Test catalog</button><button className={tab==='bookings'?'active':''} onClick={()=>setTab('bookings')}>Bookings & reports</button></div>
    {tab==='tests'?<Card><div className="toolbar"><SearchBox value={tests.q} onChange={tests.setQuery} placeholder="Search lab tests…"/></div>
      <State state={tests.state}>{data=><>{data.items.length?<div className="three-grid">{data.items.map(t=><div key={t.id} className="test-card"><span className="kpi-icon tone-2"><FlaskConical size={19}/></span><h2>{t.name}</h2><p>{t.description}</p>
        <div className="row-heading"><strong>{money(t.price)}</strong><small>Within {t.turnaround_hours}h</small></div>
        {user.role!=='DOCTOR'&&<button className="button secondary" onClick={()=>setTest(t)}>Book test</button>}</div>)}</div>:<Empty>No lab tests match your search.</Empty>}
        <Pager {...tests} hasMore={data.hasMore}/></>}</State></Card>:<Card><div className="toolbar"><SearchBox value={bookings.q} onChange={bookings.setQuery} placeholder="Search lab bookings…"/>
        <select aria-label="Lab booking status" value={status} onChange={e=>{bookings.onPage(1);setStatus(e.target.value);}}><option value="all">All statuses</option>
        {['BOOKED','SAMPLE_COLLECTED','REPORT_READY'].map(s=><option key={s} value={s}>{pretty(s)}</option>)}</select></div>
        <State state={bookings.state}>{data=><><Table items={data.items} columns={[[ 'Test',r=>r.test],...(user.role==='PATIENT'?[]:[['Patient',r=>r.patient]]),
          ['Booked for',r=>dateLabel(r.booking_date)],['Status',r=><Badge value={r.status}/>],['Actions',r=>r.status==='REPORT_READY'?
            <Download label={'medicare-report-'+r.id+'.pdf'} download={()=>action.run(()=>api('/lab/bookings/'+r.id+'/report.pdf',{blob:true}))}><DownloadIcon size={15}/> Report</Download>
            :user.role==='ADMIN'?<button className="button secondary compact" disabled={action.busy||r.booking_date>today()} onClick={async()=>{
              const result=await action.run(()=>api('/lab/bookings/'+r.id+'/status',{method:'PATCH',body:{status:r.status==='BOOKED'?'SAMPLE_COLLECTED':'REPORT_READY'}}),'Lab status updated');
              if(result)bookings.state.reload();
            }}>{r.status==='BOOKED'?'Collect sample':'Mark report ready'}</button>:'—']]}/><Pager {...bookings} hasMore={data.hasMore}/></>}</State></Card>}
    {test&&<Modal title={'Book '+test.name} onClose={()=>setTest(null)}><Feedback action={action}/><form className="stack" onSubmit={async e=>{
      e.preventDefault();const body=Object.fromEntries(new FormData(e.currentTarget));
      const result=await action.run(()=>api('/lab/bookings',{method:'POST',body:{...body,testId:test.id}}),'Lab test booked');
      if(result){setTest(null);setStatus('all');bookings.onPage(1);bookings.state.reload();setTab('bookings');}
    }}>{user.role==='ADMIN'&&<PatientPicker/>}<Field label="Booking date"><input name="bookingDate" type="date" required min={today()} defaultValue={today()}/></Field>
      <button className="button primary" disabled={action.busy}>Confirm booking · {money(test.price)}</button></form></Modal>}
  </div>;
}
const doctorFields=[
  ['specialization','Specialization'],['qualifications','Qualifications'],['experience_years','Years of experience','number'],
  ['consultation_fee','Consultation fee (₹)','number'],['start_time','Start time','time','09:00'],['end_time','End time','time','17:00'],
  ['symptoms','Search symptoms'],
];
function PracticeFields({record={}}){
  return <><div className="filters">{doctorFields.map(([key,label,type,fallback])=><Field label={label} key={key}><input name={key} required={key!=='symptoms'}
    type={type||'text'} min={type==='number'?0:undefined} step={key==='consultation_fee'?'0.01':undefined}
    defaultValue={type==='time'?(record[key]||fallback).slice(0,5):record[key]??fallback??''}/></Field>)}
    <Field label="Weekly day off"><select name="weekly_off" defaultValue={record.weekly_off??0}>{['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'].map((day,i)=><option key={day} value={i}>{day}</option>)}</select></Field></div>
    <Field label="Biography"><textarea name="bio" rows={3} defaultValue={record.bio}/></Field></>;
}
function PersonForm({role,record,onClose,onSave}){
  const action=useAction();
  return <Modal title={(record.user_id?'Edit ':'Add ')+pretty(role).toLowerCase()} onClose={onClose}><Feedback action={action}/><form className="stack" onSubmit={async e=>{
    e.preventDefault();const form=new FormData(e.currentTarget);const all=Object.fromEntries(form);
    const body={...all,role,is_active:form.has('is_active'),password:all.password||undefined,doctor:role==='DOCTOR'?all:undefined};
    const result=await action.run(()=>api('/admin/people'+(record.user_id?'/'+record.user_id:''),{method:record.user_id?'PATCH':'POST',body}));
    if(result)onSave();
  }}><div className="filters">
    <Field label="Full name"><input name="name" required defaultValue={record.name}/></Field><Field label="Email"><input name="email" type="email" required defaultValue={record.email}/></Field>
    <Field label="Phone"><input name="phone" type="tel" required pattern="[0-9]{10}" defaultValue={record.phone}/></Field>
    <Field label={record.user_id?'New password (optional)':'Password'}><input type="password" name="password" minLength="6" required={!record.user_id} autoComplete="new-password"/></Field>
    </div>{role==='DOCTOR'&&<PracticeFields record={record}/>}<label className="check"><input type="checkbox" name="is_active" defaultChecked={record.is_active!==false}/> Active account</label>
    <button className="button primary" disabled={action.busy}>Save account</button></form></Modal>;
}
export function People(){
  const [role,setRole]=useState('DOCTOR');
  const [record,setRecord]=useState(null);
  const list=useList('/admin/people',{role});
  return <div className="page stack"><Heading title="People management" description="Create accounts or update access and doctor practice details."><button className="button primary" onClick={()=>setRecord({})}><Plus size={17}/> Add {pretty(role).toLowerCase()}</button></Heading>
    <div className="chips">{[['DOCTOR','Doctors'],['PATIENT','Patients'],['PHARMACIST','Pharmacists']].map(([key,label])=><button key={key} className={role===key?'active':''} onClick={()=>{setRole(key);list.onPage(1);}}>{label}</button>)}</div>
    <Card><div className="toolbar"><SearchBox value={list.q} onChange={list.setQuery} placeholder="Search people…"/></div><State state={list.state}>{data=><>
      <Table items={data.items} columns={[[ 'Name',r=><div className="person-cell"><Avatar name={r.name} tone={r.user_id}/><strong>{r.name}</strong></div>],
        ['Email',r=>r.email],['Phone',r=>r.phone],...(role==='DOCTOR'?[['Specialization',r=>r.specialization]]:[]),
        ['Status',r=><Badge value={r.is_active?'Active':'Inactive'} tone={r.is_active?'success':'danger'}/>],['Actions',r=><button className="button secondary compact" onClick={()=>setRecord(r)}>Edit account</button>]]}/>
      <Pager {...list} hasMore={data.hasMore}/></>}</State></Card>{record&&<PersonForm role={role} record={record} onClose={()=>setRecord(null)} onSave={()=>{setRecord(null);list.state.reload();}}/>}
  </div>;
}
export function Profile({user,onUser}){
  const profile=useAction();
  const password=useAction();
  const practice=useAction();
  const doctor=useData(user.role==='DOCTOR'?'/me/doctor':null);
  return <div className="page stack"><Heading title="Settings" description="Update your profile, practice details and password."/>
    <Card title="Personal information"><Feedback action={profile}/><form className="stack" onSubmit={async e=>{
      e.preventDefault();const body=Object.fromEntries(new FormData(e.currentTarget));if(!body.age)body.age=null;
      const result=await profile.run(()=>api('/me',{method:'PATCH',body}),'Profile saved');if(result)onUser(result);
    }}><div className="filters"><Field label="Full name"><input name="name" required defaultValue={user.name}/></Field>
      <Field label="Email"><input value={user.email} readOnly/></Field><Field label="Phone"><input name="phone" type="tel" required pattern="[0-9]{10}" defaultValue={user.phone}/></Field>
      <Field label="Address"><input name="address" defaultValue={user.address}/></Field>
      {user.role==='PATIENT'&&<><Field label="Age"><input name="age" type="number" min="0" max="130" defaultValue={user.age??''}/></Field>
        <Field label="Gender"><input name="gender" defaultValue={user.gender??''}/></Field><Field label="Blood group"><input name="bloodGroup" defaultValue={user.blood_group??''}/></Field>
        <Field label="Allergies"><input name="allergies" defaultValue={user.allergies??''}/></Field><Field label="Emergency contact"><input name="emergencyContact" type="tel" pattern="[0-9]{10}" defaultValue={user.emergency_contact??''}/></Field></>}</div>
      <div><button className="button primary" disabled={profile.busy}>Save profile</button></div></form></Card>
    {user.role==='DOCTOR'&&<Card title="Practice details"><Feedback action={practice}/><State state={doctor}>{data=><form className="stack" onSubmit={async e=>{
      e.preventDefault();const body=Object.fromEntries(new FormData(e.currentTarget));await practice.run(()=>api('/me/doctor',{method:'PATCH',body}),'Practice details saved');
    }}><PracticeFields record={data}/><div><button className="button primary" disabled={practice.busy}>Save practice details</button></div></form>}</State></Card>}
    <Card title="Change password"><Feedback action={password}/><form className="stack" onSubmit={async e=>{
      e.preventDefault();const form=e.currentTarget;const body=Object.fromEntries(new FormData(form));
      const result=await password.run(()=>api('/me/password',{method:'POST',body}),'Password changed');if(result)form.reset();
    }}><div className="filters"><Field label="Current password"><input name="current" type="password" minLength="6" required autoComplete="current-password"/></Field>
      <Field label="New password"><input name="next" type="password" minLength="6" required autoComplete="new-password"/></Field></div>
      <div><button className="button primary" disabled={password.busy}>Change password</button></div></form></Card>
  </div>;
}

