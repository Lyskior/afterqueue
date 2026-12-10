"use client";
import {useEffect,useState} from "react";
import {supabase} from "../../lib/supabase.js";
export function useSocialExtras(user,revision){
 const [data,setData]=useState({looking:false,friends:[],blocked:[]}),[error,setError]=useState("");
 useEffect(()=>{let active=true;async function load(){const {data:d,error:e}=await supabase.rpc("aq_social_extras");if(active){if(e)setError(e.message);else{setData(d);setError("")}}}load();const timer=setInterval(load,15000);return()=>{active=false;clearInterval(timer)}},[user.id,revision]);
 async function looking(v){const {error:e}=await supabase.rpc("aq_heartbeat",{p_looking:v});if(e)throw Error(e.message);setData(d=>({...d,looking:v}))}
 return {data,error,looking};
}
export default function PresenceSettings({extras,onChange,onUnblock,busy}){
 return <div className="presence-box"><div className="kicker">AVAILABILITY</div><label><input type="checkbox" checked={extras.data.looking} disabled={busy||!!extras.error} onChange={e=>onChange(e.target.checked)}/> Looking for a group right now</label><small>Friends can see your recent activity; public profile matches may see your LFG status while you are active.</small>{extras.error&&<small role="status">Availability: {extras.error}</small>}{extras.data.blocked.length>0&&<details><summary>Blocked players</summary>{extras.data.blocked.map(p=><div key={p.id} className="account-entry"><b>{p.name} · @{p.username}</b><button disabled={busy} onClick={()=>onUnblock(p.id)}>Unblock</button></div>)}</details>}</div>
}
