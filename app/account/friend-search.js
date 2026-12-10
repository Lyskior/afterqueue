"use client";
import {useState,useEffect,useId} from "react";
import {supabase} from "../../lib/supabase.js";
import PlayerAvatar from "./player-avatar.js";
export default function FriendSearch({enabled,onPreview,onRequest,relationships,busy}){
 const [query,setQuery]=useState(""),[results,setResults]=useState([]),[status,setStatus]=useState(""),[expanded,setExpanded]=useState(false),[active,setActive]=useState(-1);
 const uid=useId();
 useEffect(()=>{let valid=true;const q=query.trim().toLowerCase().replace(/^@/,"");setResults([]);setActive(-1);
 if(!enabled||q.length<2){setStatus("");return;}
 if(!/^[a-z0-9_]{2,24}$/.test(q)){setStatus("Use letters, numbers or underscores.");return;}
 setStatus("Searching players…");const timer=setTimeout(async()=>{try{const {data,error}=await supabase.rpc("aq_search_users",{p_query:q});if(error)throw Error(error.message);if(valid){setResults(data||[]);setStatus(data?.length?"":"No matching players.")}}catch(e){if(valid)setStatus(e.message)}},250);return()=>{valid=false;clearTimeout(timer)}},[query,enabled]);
 function open(p){setExpanded(false);onPreview(p)}
 return <div className="friend-search"><label htmlFor={uid+"-input"}>Find players by username</label><input id={uid+"-input"} role="combobox" aria-autocomplete="list" aria-expanded={expanded&&enabled} aria-controls={uid+"-options"} aria-activedescendant={expanded&&active>=0&&results[active]?uid+"-"+active:undefined} autoComplete="off" disabled={!enabled} placeholder="Type at least 2 characters…" value={query} onFocus={()=>setExpanded(true)} onChange={e=>{setQuery(e.target.value);setExpanded(true)}} onKeyDown={e=>{if(e.key==="ArrowDown"){e.preventDefault();setExpanded(true);setActive(i=>Math.min(i+1,results.length-1))}else if(e.key==="ArrowUp"){e.preventDefault();setActive(i=>Math.max(-1,i-1))}else if(e.key==="Enter"&&expanded&&results[active]){e.preventDefault();open(results[active])}else if(e.key==="Escape"){setExpanded(false);setActive(-1)}}}/>
 {!enabled&&<small>Save your username to search.</small>}
 {expanded&&enabled&&<div className="friend-suggestions"><div role="status" className="friend-search-status">{status||(!query.trim()?"Start typing a username.":"")}</div><div id={uid+"-options"} role="listbox" aria-label="Matching players">{results.map((p,i)=>{const rel=relationships[p.id]||p.relationship;return <div role="option" aria-selected={active===i} id={uid+"-"+i} key={p.id} className={"friend-option"+(active===i?" selected":"")} onMouseEnter={()=>setActive(i)} onClick={()=>open(p)}><PlayerAvatar key={p.avatar_url||p.id} name={p.name} url={p.avatar_url}/><div className="friend-option-name"><b>{p.name}</b><small>@{p.username}</small></div><span className="friend-option-action">{rel==="friends"?"Friends":rel==="outgoing"?"Pending":rel==="incoming"?"Incoming":"View profile ↗"}</span></div>})}</div><button className="suggestion-close" type="button" onClick={()=>setExpanded(false)}>Close suggestions</button></div>}
 </div>
}
