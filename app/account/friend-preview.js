"use client";
import {useState,useEffect,useRef} from "react";
import {supabase} from "../../lib/supabase.js";
import GameCover from "./game-cover.js";
import PlayerAvatar from "./player-avatar.js";
import ProfileRadar from "./profile-radar.js";
import PlaystyleFacets from "./playstyle-facets.js";
export default function FriendPreview({target,relationship,onClose,onAction,busy,onSafety}){
 const dialog=useRef(null),[data,setData]=useState(null),[meta,setMeta]=useState({}),[error,setError]=useState(""),[loading,setLoading]=useState(true),[hydrating,setHydrating]=useState(false),[page,setPage]=useState(0),[banner,setBanner]=useState(null);
 useEffect(()=>{const el=dialog.current;if(el&&!el.open)el.showModal();return()=>{if(el?.open)el.close()}},[]);
 useEffect(()=>{let active=true;const c=new AbortController();setData(null);setMeta({});setLoading(true);setError("");setHydrating(false);
 async function load(){try{const {data:d,error:e}=await supabase.rpc("aq_profile_preview",{p_target:target.id});if(e)throw Error(e.message);if(!active)return;setData(d);setLoading(false);
 const games=(d.library||[]).slice(0,12);if(!games.length)return;setHydrating(true);let index=0;
 async function worker(){while(active&&index<games.length){const g=games[index++];const loadJson=async url=>{const r=await fetch(url,{signal:c.signal});return r.ok?r.json():null};
 const [a,b]=await Promise.allSettled([loadJson("/api/steam?id="+g.id),loadJson("/api/game-info?id="+g.id)]);
 if(!active)return;const store=a.status==="fulfilled"?a.value?.game:null,igdb=b.status==="fulfilled"?b.value?.metadata:null;
 if(store||igdb)setMeta(old=>({...old,[g.id]:{id:Number(g.id),name:store?.name||igdb?.igdbName||"Steam app "+g.id,tags:[...new Set([...(store?.tags||[]),...(igdb?.igdbTags||[])])]}}));}}
 await Promise.all(Array.from({length:2},worker));if(active)setHydrating(false);
 }catch(e){if(active){setError(e.message);setLoading(false);setHydrating(false)}}}
 load();return()=>{active=false;c.abort()};
 },[target.id]);
 useEffect(()=>{if(!data?.library?.length)return;const c=new AbortController();const games=data.library.slice(page*24,(page+1)*24);let index=0;async function worker(){while(index<games.length&&!c.signal.aborted){const g=games[index++];try{const r=await fetch("/api/steam?id="+g.id,{signal:c.signal});const d=await r.json();if(r.ok&&d.game&&!c.signal.aborted)setMeta(old=>({...old,[g.id]:{...d.game,...old[g.id]}}))}catch{}}}Promise.all(Array.from({length:2},worker));return()=>c.abort()},[data,page]);
 useEffect(()=>{let active=true;setBanner(null);supabase.rpc("aq_profile_banner",{p_target:target.id}).then(({data})=>{if(active)setBanner(data)});return()=>{active=false}},[target.id]);
 const name=data?.name||target.name,handle=data?.username||target.username;
 const library=(data?.library||[]).map(g=>({...g,id:Number(g.id),hours:Number(g.hours)||0}));
 const catalog=Object.values(meta).filter(g=>library.slice(0,12).some(x=>x.id===g.id));const pageSize=24;const shown=library.slice(page*pageSize,(page+1)*pageSize);const rel=relationship||data?.relationship||"none";
 return <dialog ref={dialog} className="game-dialog friend-preview" aria-label={"Profile of "+name} onCancel={e=>{e.preventDefault();onClose()}} onClick={e=>{if(e.target===dialog.current)onClose()}}>
 <div className="game-dialog-inner"><button className="dialog-close" autoFocus onClick={onClose}>Close ×</button><div className={"friend-preview-header"+(banner?" profile-banner banner-"+banner:"")}><PlayerAvatar key={data?.avatar_url||target.avatar_url||target.id} name={name||handle} url={data?.avatar_url||target.avatar_url} large/><div><div className="kicker">PLAYER DOSSIER</div><h2>{name}</h2><small>@{handle}</small></div></div>
 {loading&&<p role="status">Loading profile…</p>}{error&&<p role="alert">{error}</p>}{data?.bio&&<p>{data.bio}</p>}
 <div className="filters">{rel==="none"&&<button className="primary" disabled={busy||loading||!!error} onClick={()=>onAction(target.id,"request")}>Send friend request</button>}{rel==="incoming"&&<button className="primary" disabled={busy} onClick={()=>onAction(target.id,"accept")}>Accept request</button>}{rel==="outgoing"&&<button disabled={busy} onClick={()=>onAction(target.id,"remove")}>Cancel request</button>}{rel==="friends"&&<span className="friend-status">Friends</span>}</div>
 {data&&<div className="filters"><button disabled={busy} onClick={()=>{if(window.confirm("Block this player? This removes the friendship and disables direct contact."))onSafety?.(target.id,"block")}}>Block player</button><button disabled={busy} onClick={()=>{const reason=window.prompt("Why are you reporting this player?");if(reason?.trim().length>=3)onSafety?.(target.id,"report",reason.trim().slice(0,1000))}}>Report player</button></div>}{data&&!data.library_shared&&<p>This player hasn't shared their gaming library with you. You can still send a friend request.</p>}
 {data?.library_shared&&<><div className="kicker">SHARED COLLECTION</div><h3>{data.library_count} games</h3>{library.length>0?<><p>Full shared library, sorted by favorites and playtime. Gaming DNA uses up to 12 leading games.</p><div className="preview-games">{shown.map(g=><article key={g.id}><GameCover id={g.id} name={meta[g.id]?.name||"Steam app "+g.id}/><strong>{meta[g.id]?.name||"Steam app "+g.id}</strong><a href={"https://store.steampowered.com/app/"+g.id+"/"} target="_blank" rel="noreferrer">Steam ↗</a><small>{Math.round(g.hours)} h {g.favorite?" · Favorite":""}</small></article>)}</div>{library.length>pageSize&&<div className="filters"><button disabled={page===0} onClick={()=>setPage(p=>p-1)}>Previous</button><small>Page {page+1} of {Math.ceil(library.length/pageSize)}</small><button disabled={(page+1)*pageSize>=library.length} onClick={()=>setPage(p=>p+1)}>Next</button></div>}{hydrating&&<p role="status">Resolving game metadata…</p>}{catalog.some(g=>g.tags.length)>0&&<><ProfileRadar library={library} catalog={catalog} votes={[]}/><PlaystyleFacets library={library} catalog={catalog} votes={[]}/></>}</>:<p>No shared Steam games yet.</p>}</>}
 </div></dialog>
}
