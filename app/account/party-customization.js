"use client";
import {useEffect,useState} from "react";
import {supabase} from "../../lib/supabase.js";
export function PartyCustomization({party,user}){
 const [icon,setIcon]=useState("signal"),[url,setUrl]=useState(""),[status,setStatus]=useState("");
 useEffect(()=>{let active=true;supabase.rpc("aq_party_icon",{p_party:party.id}).then(({data})=>{if(active&&data)setIcon(data)});return()=>{active=false}},[party.id]);
 async function style(v){const {error}=await supabase.rpc("aq_party_custom",{p_party:party.id,p_icon:v});if(error)setStatus(error.message);else{setIcon(v);setStatus("Party icon saved.")}}
 async function link(revoke){const {data,error}=await supabase.rpc("aq_party_invite_link",{p_party:party.id,p_revoke:revoke});if(error){setStatus(error.message);return}if(revoke){setUrl("");setStatus("Invite revoked.");return}const u=new URL("/account",window.location.origin);u.searchParams.set("invite",data.token);u.hash="social";setUrl(u.href);setStatus("Link valid for 24 hours. Generating another link invalidates the old one.")}
 const symbols={signal:"◈",orbit:"◎",bolt:"ϟ",shield:"⬡",star:"✦"};
 return <div className="party-custom"><strong className={"party-emblem "+icon}>{symbols[icon]||symbols.signal}</strong>{party.owner===user.id&&<><label>Party emblem<select value={icon} onChange={e=>style(e.target.value)}>{Object.keys(symbols).map(k=><option key={k}>{k}</option>)}</select></label><button onClick={()=>link(false)}>Create 24-hour invite link</button><button onClick={()=>link(true)}>Revoke link</button>{url&&<><input readOnly value={url} aria-label="Party invite link" onFocus={e=>e.target.select()}/><button onClick={async()=>{try{await navigator.clipboard.writeText(url);setStatus("Link copied.")}catch{setStatus("Select and copy the link manually.")}}}>Copy</button></>}</>}{status&&<small role="status">{status}</small>}</div>
}
export function IncomingInvite({onJoin,enabled}){
 const [token,setToken]=useState(""),[info,setInfo]=useState(null),[status,setStatus]=useState(""),[busy,setBusy]=useState(false);
 useEffect(()=>{const t=new URL(window.location.href).searchParams.get("invite");if(t&&/^[0-9a-f-]{36}$/i.test(t))setToken(t)},[]);
 useEffect(()=>{if(!token)return;let active=true;supabase.rpc("aq_invite_preview",{p_token:token}).then(({data,error})=>{if(active){setInfo(data);if(error)setStatus(error.message)}});return()=>{active=false}},[token]);
 function close(){const u=new URL(window.location.href);u.searchParams.delete("invite");window.history.replaceState(null,"",u);setToken("");setInfo(null)}
 if(!token)return null;return <div className="incoming-invite"><h3>Party invitation</h3>{info&&<p>{info.owner} invited you to {info.name} ({info.members} joined). Accepting shares your game library with accepted members.</p>}{status&&<p role="status">{status}</p>}<button className="primary" disabled={!info||!enabled||busy} onClick={async()=>{setBusy(true);try{const {data,error}=await supabase.rpc("aq_invite_join",{p_token:token});if(error)throw Error(error.message);close();await onJoin(data)}catch(e){setStatus(e.message)}finally{setBusy(false)}}}>Accept & share library</button><button onClick={close}>Dismiss</button>{!enabled&&<small>Save your username before joining.</small>}</div>
}
