"use client";
import {useEffect,useState} from "react";
import {supabase} from "../../lib/supabase.js";
export default function Recap({prefs}){
 const [data,setData]=useState(null),[error,setError]=useState("");
 useEffect(()=>{let active=true;supabase.rpc("aq_recap").then(({data,error})=>{if(active){setData(data);setError(error?.message||"")}});return()=>{active=false}},[]);
 const top=Object.entries(prefs).sort((a,b)=>b[1]-a[1]).slice(0,5);
 const h=data?.history||[],before=h[0]?.tags||[],after=h.at(-1)?.tags||[],added=after.filter(t=>!before.includes(t)),lost=before.filter(t=>!after.includes(t));
 return <section className="weekly-recap"><div className="kicker">PLAYER / LAST 7 DAYS</div><h2>Your gaming recap</h2>{error&&<p role="status">{error}</p>}{data&&<><div className="identity-metrics">{[[data.added,"Titles added"],[data.new_connections,"Recent accepted requests"],[data.completed,"Completed sessions RSVP'd going"],[data.ratings,"Session ratings"]].map(([v,l])=><div key={l}><strong>{v}</strong><small>{l}</small></div>)}</div><h3>Current top interests</h3>{top.map(([t,v])=><div className="recap-bar" key={t}><b>{t}</b><div><i style={{width:Math.round(v*100)+"%"}}/></div><small>{Math.round(v*100)} index</small></div>)}<h3>Preference changes</h3>{h.length<2?<p>More daily snapshots are needed. History begins after the update.</p>:<p>{h.length} recorded days. Newly represented tags: {added.join(", ")||"None"}. No longer in top tags: {lost.join(", ")||"None"}.</p>}<small>Accepted requests use request creation time; session attendance is not independently verified. These are account records, not live gameplay telemetry.</small></>}</section>
}
