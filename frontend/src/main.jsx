import React,{useEffect,useState} from 'react';
import {createRoot} from 'react-dom/client';
import {BrowserRouter,Link,NavLink,Navigate,Route,Routes,useLocation,useNavigate} from 'react-router-dom';
import {Activity, ArrowRight, Bell, CalendarDays, ChevronDown, ClipboardList, FlaskConical, HeartPulse, LayoutDashboard,
  LogOut, Menu, Package, Pill, Settings, ShieldCheck, ShoppingBag, Stethoscope, Users, X} from 'lucide-react';
import {api,Avatar,Feedback,Field,useAction} from './ui.jsx';
import {Dashboard} from './dashboard.jsx';
import {Directory,DoctorProfile,Booking,Appointments,Prescriptions,Prescription,PrescriptionEditor} from './clinical.jsx';
import {Pharmacy,Orders,Labs,People,Profile} from './management.jsx';
import './style.css';

const roles=[
  ['PATIENT','Patient','Find doctors and manage your care',HeartPulse,'priya@medicare.in','patient123'],
  ['DOCTOR','Doctor','See your schedule and patient visits',Stethoscope,'dr.rao@medicare.in','doctor123'],
  ['PHARMACIST','Pharmacist','Manage inventory and medicine orders',Pill,'pharma@medicare.in','pharma123'],
  ['ADMIN','Administrator','Oversee hospital operations',ShieldCheck,'admin@medicare.in','admin123'],
];
const navigation=[
  ['/', 'Overview',LayoutDashboard,['PATIENT','DOCTOR','PHARMACIST','ADMIN']],
  ['/doctors','Find a doctor',Stethoscope,['PATIENT','ADMIN']],
  ['/appointments','Appointments',CalendarDays,['PATIENT','DOCTOR','ADMIN']],
  ['/prescriptions','Prescriptions',ClipboardList,['PATIENT','DOCTOR','ADMIN']],
  ['/pharmacy','Pharmacy',Pill,['PATIENT','PHARMACIST','ADMIN']],
  ['/orders','Medicine orders',Package,['PATIENT','PHARMACIST','ADMIN']],
  ['/labs','Lab tests',FlaskConical,['PATIENT','DOCTOR','ADMIN']],
  ['/people','People management',Users,['ADMIN']],
  ['/profile','Settings',Settings,['PATIENT','DOCTOR','PHARMACIST','ADMIN']],
];
function Brand(){return <div className="brand"><span className="brand-mark"><Activity size={23}/></span><span>Medi<span className="brand-accent">Care</span><small>Hospital &amp; pharmacy</small></span></div>;}
function Auth({onLogin}) {
  const [role,setRole]=useState(roles[0]);
  const [mode,setMode]=useState('login');
  const [credentials,setCredentials]=useState({email:'',password:''});
  const action=useAction();
  async function submit(e){
    e.preventDefault();
    const body=Object.fromEntries(new FormData(e.currentTarget));
    if(mode==='login')body.role=role[0];
    const result=await action.run(()=>api('/auth/'+mode,{method:'POST',body}),mode==='register'?'Account created. Sign in to continue.':'');
    if(!result)return;
    if(mode==='register'){setMode('login');setCredentials({email:body.email,password:''});return;}
    onLogin(result);
  }
  return <main className="auth-layout">
    <aside className="auth-aside"><Brand/><div className="auth-copy"><span className="auth-tag"><HeartPulse size={16}/> MediCare workspace</span><h1>Care starts<br/>here.</h1><p>Book a visit, review prescriptions, and manage hospital operations from one shared workspace.</p>
      <div className="auth-art" aria-hidden="true"><div className="art-ring ring-one"/><div className="art-ring ring-two"/><div className="art-ring ring-three"/><div className="art-center"><HeartPulse size={79} strokeWidth={1.15}/></div><span className="art-chip chip-one"><CalendarDays size={23}/></span><span className="art-chip chip-two"><Pill size={23}/></span><span className="art-chip chip-three"><ShieldCheck size={23}/></span></div>
    </div><div className="auth-footer">MediCare Hospital &amp; Pharmacy</div></aside>
    <section className="auth-main"><div className="login-content"><div className="login-top"><span className="login-icon"><ShieldCheck size={23}/></span><h2>{mode==='login'?'Welcome back':'Create a patient account'}</h2><p>{mode==='login'?'Choose a workspace and sign in to continue.':'Enter your details to start booking appointments.'}</p></div>
    {mode==='login'&&<div className="role-grid">{roles.map(entry=>{const Icon=entry[3];return <button key={entry[0]} type="button" className={'role-button '+(role[0]===entry[0]?'selected':'')} onClick={()=>setRole(entry)}><Icon size={21}/><span>{entry[1]}</span><span className="radio-dot"/></button>;})}</div>}
    <Feedback action={action}/><form onSubmit={submit} className="stack">
    {mode==='register'&&<><Field label="Full name"><input name="name" required autoComplete="name"/></Field><Field label="Phone"><input name="phone" type="tel" pattern="[0-9]{10}" required autoComplete="tel" placeholder="10 digits"/></Field></>}
    <Field label="Email address"><input name="email" type="email" autoComplete="email" required placeholder="name@example.com" value={credentials.email} onChange={e=>setCredentials({...credentials,email:e.target.value})}/></Field>
    <Field label="Password"><input name="password" type="password" autoComplete={mode==='login'?'current-password':'new-password'} minLength={6} required placeholder="Enter password" value={credentials.password} onChange={e=>setCredentials({...credentials,password:e.target.value})}/></Field>
    <button className="button primary auth-submit" disabled={action.busy}>{action.busy?'Please wait…':mode==='login'?'Sign in':'Create account'}<ArrowRight size={18}/></button></form>
    {mode==='login'&&<button className="button secondary demo-button" onClick={()=>setCredentials({email:role[4],password:role[5]})}>Use {role[1].toLowerCase()} demo account</button>}
    <p className="auth-switch">{mode==='login'?'New to MediCare?':'Already have an account?'} <button className="text-button" onClick={()=>{action.clear();setMode(mode==='login'?'register':'login');setCredentials({email:'',password:''});}}>{mode==='login'?'Register as a patient':'Sign in'}</button></p>
    </div></section></main>;
}
function Workbench({user,onLogout,onUser}) {
  const location=useLocation();
  const [menu,setMenu]=useState(false);
  const [account,setAccount]=useState(false);
  const role=roles.find(r=>r[0]===user.role);
  const items=navigation.filter(row=>row[3].includes(user.role));
  const current=items.find(row=>row[0]!=='/'&&location.pathname.startsWith(row[0]))?.[1]||'Overview';
  const route=(roles,Element)=>roles.includes(user.role)?Element:<Navigate to="/" replace/>;
  const RoleIcon=role[3];
  return <div className="shell">
    {menu&&<button className="scrim" onClick={()=>setMenu(false)} aria-label="Close navigation"/>}
    <aside className={'sidebar '+(menu?'open':'')}><Link to="/" className="brand-link" onClick={()=>setMenu(false)}><Brand/></Link>
      <button className="icon-button sidebar-close" aria-label="Close navigation" onClick={()=>setMenu(false)}><X size={20}/></button>
      <div className="workspace"><span className="workspace-icon"><RoleIcon size={19}/></span><div>{role[1]} workspace<small>MediCare Portal</small></div></div>
      <nav aria-label="Workspace">{items.map(([path,label,Icon])=><NavLink key={path} end={path==='/'} to={path} onClick={()=>setMenu(false)}><Icon size={19}/>{user.role==='DOCTOR'&&path==='/appointments'?'Today’s queue':label}</NavLink>)}</nav>
      <div className="sidebar-foot"><button onClick={onLogout}><LogOut size={18}/> Sign out</button></div>
    </aside>
    <div className="shell-body"><header className="topbar"><div className="breadcrumb"><button className="icon-button mobile-menu" aria-label="Open navigation" onClick={()=>setMenu(true)}><Menu size={22}/></button><span>Workspace</span><span className="breadcrumb-divider">/</span><strong>{current}</strong></div>
      <div className="topbar-actions"><Link className="icon-button" to={user.role==='PHARMACIST'?'/orders':user.role==='ADMIN'?'/':'/appointments'} aria-label="Recent activity"><Bell size={19}/></Link><span className="topbar-divider"/><div className="account"><button className="account-trigger" onClick={()=>setAccount(!account)} aria-expanded={account}><Avatar name={user.name}/><span>{user.name}<small>{role[1]}</small></span><ChevronDown size={15}/></button>
      {account&&<div className="account-menu"><Link to="/profile" onClick={()=>setAccount(false)}><Settings size={16}/> Settings</Link><button onClick={onLogout}><LogOut size={16}/> Sign out</button></div>}</div></div></header>
      <main className="content"><Routes>
        <Route path="/" element={<Dashboard user={user}/>}/>
        <Route path="/doctors" element={route(['PATIENT','ADMIN'],<Directory/>)}/>
        <Route path="/doctors/:id" element={route(['PATIENT','ADMIN'],<DoctorProfile/>)}/>
        <Route path="/doctors/:id/book" element={route(['PATIENT','ADMIN'],<Booking user={user}/>)}/>
        <Route path="/appointments" element={route(['PATIENT','DOCTOR','ADMIN'],<Appointments user={user}/>)}/>
        <Route path="/appointments/:id" element={route(['PATIENT','DOCTOR','ADMIN'],<Appointments user={user}/>)}/>
        <Route path="/appointments/:visitId/prescription" element={route(['DOCTOR','ADMIN'],<PrescriptionEditor user={user}/>)}/>
        <Route path="/prescriptions" element={route(['PATIENT','DOCTOR','ADMIN'],<Prescriptions user={user}/>)}/>
        <Route path="/prescriptions/:id" element={route(['PATIENT','DOCTOR','ADMIN'],<Prescription user={user}/>)}/>
        <Route path="/pharmacy" element={route(['PATIENT','PHARMACIST','ADMIN'],<Pharmacy user={user}/>)}/>
        <Route path="/orders" element={route(['PATIENT','PHARMACIST','ADMIN'],<Orders user={user}/>)}/>
        <Route path="/labs" element={route(['PATIENT','DOCTOR','ADMIN'],<Labs user={user}/>)}/>
        <Route path="/people" element={route(['ADMIN'],<People/>)}/>
        <Route path="/profile" element={<Profile user={user} onUser={onUser}/>}/>
        <Route path="*" element={<div className="state"><h1>Page not found</h1><Link className="button primary" to="/">Back to overview</Link></div>}/>
      </Routes></main>
    </div>
  </div>;
}
function App(){
  const navigate=useNavigate();
  const [user,setUser]=useState(null);
  const [checking,setChecking]=useState(!!localStorage.getItem('medicare-token'));
  const logout=()=>{localStorage.removeItem('medicare-token');setUser(null);navigate('/',{replace:true});};
  useEffect(()=>{
    window.addEventListener('medicare-session-expired',logout);
    if(localStorage.getItem('medicare-token'))api('/me').then(setUser).catch(logout).finally(()=>setChecking(false));
    return ()=>window.removeEventListener('medicare-session-expired',logout);
  },[]);
  if(checking)return <div className="state">Opening MediCare…</div>;
  return user?<Workbench user={user} onLogout={logout} onUser={setUser}/>:<Auth onLogin={result=>{
    localStorage.setItem('medicare-token',result.token);navigate('/',{replace:true});setUser(result.user);
  }}/>;
}
createRoot(document.getElementById('root')).render(<BrowserRouter><App/></BrowserRouter>);

