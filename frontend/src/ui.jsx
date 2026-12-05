import React, {useEffect,useId,useState} from 'react';
import { AlertCircle, ArrowLeft, ArrowRight, Check, Inbox, LoaderCircle, Search, X } from 'lucide-react';

export const money=value=>new Intl.NumberFormat('en-IN',{style:'currency',currency:'INR',maximumFractionDigits:2}).format(value??0);
export const pretty=value=>String(value??'').toLowerCase().replaceAll('_',' ').replace(/^./,c=>c.toUpperCase());
export const dateLabel=value=>value?new Intl.DateTimeFormat('en-IN',{day:'numeric',month:'short',year:'numeric',timeZone:'Asia/Kolkata'}).format(new Date(value)):'—';
export const timeLabel=value=>value?new Intl.DateTimeFormat('en-IN',{hour:'numeric',minute:'2-digit',hour12:true,timeZone:'UTC'}).format(new Date('2000-01-01T'+value.slice(0,5)+':00Z')):'—';
export const today=()=>new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Kolkata',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
export const initials=name=>name?.replace(/^Dr\. /,'').split(' ').slice(0,2).map(n=>n[0]).join('')||'MC';
export const query=(path,params)=>path+'?'+new URLSearchParams(Object.entries(params).filter(([,v])=>v!==''&&v!==undefined&&v!==null));
export async function api(path,options={}) {
  const token=localStorage.getItem('medicare-token');
  const response=await fetch('/api'+path,{method:options.method||'GET',signal:options.signal,headers:{
    ...(token?{Authorization:'Bearer '+token}:{}),...(options.body?{'Content-Type':'application/json'}:{})
  },body:options.body?JSON.stringify(options.body):undefined});
  if (!response.ok) {
    const error=await response.json().catch(()=>({}));
    if(response.status===401&&!path.startsWith('/auth/')){
      localStorage.removeItem('medicare-token');
      window.dispatchEvent(new Event('medicare-session-expired'));
    }
    throw new Error(error.message||'Request failed. Please try again.');
  }
  return options.blob?response.blob():response.json();
}
export function useData(path) {
  const [state,setState]=useState({loading:!!path});
  const [revision,setRevision]=useState(0);
  useEffect(()=>{
    if(!path){setState({});return;}
    const controller=new AbortController();
    setState({loading:true});
    api(path,{signal:controller.signal}).then(data=>setState({data})).catch(error=>{
      if(!controller.signal.aborted)setState({error:error.message});
    });
    return ()=>controller.abort();
  },[path,revision]);
  return {...state,reload:()=>setRevision(n=>n+1)};
}
export function useAction() {
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState('');
  const [notice,setNotice]=useState('');
  async function run(work,message) {
    setBusy(true);setError('');setNotice('');
    try{const result=await work(); if(message)setNotice(message); return result;}
    catch(error){setError(error.message);return null;}
    finally{setBusy(false);}
  }
  return {busy,error,notice,run,clear:()=>{setNotice('');setError('');}};
}
export function Feedback({action}) {
  useEffect(()=>{
    if(!action.notice)return;
    const timer=setTimeout(action.clear,4500);
    return ()=>clearTimeout(timer);
  },[action.notice]);
  return <>{action.error&&<div className="alert error" role="alert"><AlertCircle size={17}/>{action.error}</div>}
    {action.notice&&<div className="toast" role="status"><Check size={17}/>{action.notice}<button className="icon-button" onClick={action.clear} aria-label="Dismiss"><X size={16}/></button></div>}</>;
}
export function State({state,children}) {
  if(state.loading)return <div className="state" role="status"><LoaderCircle className="spin" size={22}/> Loading…</div>;
  if(state.error)return <div className="state error" role="alert"><AlertCircle size={21}/>{state.error}<button className="button secondary compact" onClick={state.reload}>Retry</button></div>;
  return state.data?children(state.data):null;
}
export function Empty({children='No records found.'}) {return <div className="state"><Inbox size={27}/>{children}</div>;}
export function Heading({title,description,children}) {
  return <div className="page-heading"><div><h1>{title}</h1>{description&&<p>{description}</p>}</div>{children}</div>;
}
export function Card({title,description,action,children,className=''}) {
  return <section className={'card '+className}>{title&&<header className="card-heading"><div><h2>{title}</h2>{description&&<p>{description}</p>}</div>{action}</header>}{children}</section>;
}
export function Avatar({name,large=false,tone=0}) {return <span className={'avatar tone-'+tone%5+(large?' large':'')}>{initials(name)}</span>;}
export function Badge({value,tone}) {return <span className={'badge '+(tone||String(value).toLowerCase())}>{pretty(value)}</span>;}
export function SearchBox({value,onChange,placeholder='Search records…'}) {
  return <label className="search"><Search size={17}/><input aria-label={placeholder} placeholder={placeholder} value={value} onChange={e=>onChange(e.target.value)}/></label>;
}
export function Pager({page,hasMore,onPage}) {
  if(page===1&&!hasMore)return null;
  return <div className="pager"><button className="button secondary compact" disabled={page===1} onClick={()=>onPage(page-1)}><ArrowLeft size={16}/> Previous</button><span>Page {page}</span><button className="button secondary compact" disabled={!hasMore} onClick={()=>onPage(page+1)}>Next <ArrowRight size={16}/></button></div>;
}
export function useList(path,params={}) {
  const [page,onPage]=useState(1);
  const [q,setQuery]=useState('');
  return {page,onPage,q,setQuery:value=>{setQuery(value);onPage(1);},state:useData(query(path,{...params,q,page}))};
}
export function Table({columns,items,empty}) {
  if(!items?.length)return <Empty>{empty}</Empty>;
  return <div className="table-wrap"><table><thead><tr>{columns.map(([name])=><th key={name}>{name}</th>)}</tr></thead>
    <tbody>{items.map(row=><tr key={row.id??row.user_id}>{columns.map(([name,render])=><td key={name}>{render(row)}</td>)}</tr>)}</tbody>
  </table></div>;
}
export function Field({label,children}) {
  const id=useId();
  return <div className="field"><label htmlFor={id}>{label}</label>{React.cloneElement(children,{id})}</div>;
}
export function Modal({title,onClose,children}) {
  useEffect(()=>{
    const close=e=>{if(e.key==='Escape')onClose();};
    window.addEventListener('keydown',close);
    return ()=>window.removeEventListener('keydown',close);
  },[onClose]);
  return <div className="modal-backdrop" onClick={e=>{if(e.target===e.currentTarget)onClose();}}>
    <section className="modal" role="dialog" aria-modal="true" aria-label={title}>
      <header className="card-heading"><h2>{title}</h2><button className="icon-button" onClick={onClose} aria-label="Close"><X size={21}/></button></header>{children}
    </section></div>;
}
export function Download({download,label,children}) {
  return <button className="button secondary" onClick={async()=>{const blob=await download();if(!blob)return;const url=URL.createObjectURL(blob);
    const link=document.createElement('a');link.href=url;link.download=label;link.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}}>{children}</button>;
}

