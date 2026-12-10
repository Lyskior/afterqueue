"use client";
import {useState,useEffect,useRef} from "react";
import {supabase} from "../../lib/supabase.js";
import GameCover from "./game-cover.js";
import ProfileRadar from "./profile-radar.js";
import PlaystyleFacets from "./playstyle-facets.js";
export default function FriendPreview({target,relationship,onClose,onAction,busy}){
 const dialog=useRef(null),[data,setData]=useState(null),[meta,setMeta]=useState({}),[error,setError]=useState(""),[loading,setLoading]=useState(true),[hydrating,setHydrating]=useState(false);
 useEffect(()=>{const el=dialog.current;if(el&&!el.open)el.showModal();return()=>{if(el?.open)el.close()}},[]);
 useEffect(()=>{let active=true;const c=new AbortController();setData(null);setMeta({});setLoading(true);setError("");setHydrating(false);
 async function load(){try{const {data:d,error:e}=await supabase.rpc("aq_profile_preview",{p_target:target.id});if(e)throw Error(e.message);if(!active)return;setData(d);setLoading(false);
 const games=d.library||[];if(!games.length)return;setHydrating(true);let index=0;
 async function worker(){while(active&&index<games.length){const g=games[index++];const loadJson=async url=>{const r=await fetch(url,{signal:c.signal});return r.ok?r.json():null};
 const [a,b]=await Promise.allSettled([loadJson("/api/steam?id="+g.id),loadJson("/api/game-info?id="+g.id)]);
 if(!active)return;const store=a.status==="fulfilled"?a.value?.game:null,igdb=b.status==="fulfilled"?b.value?.metadata:null;
 if(store||igdb)setMeta(old=>({...old,[g.id]:{id:Number(g.id),name:store?.name||igdb?.igdbName||"Steam app "+g.id,tags:[...new Set([...(store?.tags||[]),...(igdb?.igdbTags||[])])]}}));}}
 await Promise.all(Array.from({length:2},worker));if(active)setHydrating(false);
 }catch(e){if(active){setError(e.message);setLoading(false);setHydrating(false)}}}
 load();return()=>{active=false;c.abort()};
 },[target.id]);
 const name=data?.name||target.name,handle=data?.username||target.username;
 const library=(data?.library||[]).map(g=>({...g,id:Number(g.id),hours:Number(g.hours)||0}));
 const catalog=Object.values(meta);const rel=relationship||data?.relationship||"none";
 return <dialog ref={dialog} className="game-dialog friend-preview" aria-label={"Profile of "+name} onCancel={e=>{e.preventDefault();onClose()}} onClick={e=>{if(e.target===dialog.current)onClose()}}>
 <div className="game-dialog-inner"><button className="dialog-close" autoFocus onClick={onClose}>Close ×</button><div className="friend-preview-header"><div className="player-initial">{(name||handle||"?").slice(0,2).toUpperCase()}</div><div><div className="kicker">PLAYER DOSSIER</div><h2>{name}</h2><small>@{handle}</small></div></div>
 {loading&&<p role="status">Loading profile…</p>}{error&&<p role="alert">{error}</p>}{data?.bio&&<p>{data.bio}</p>}
 <div className="filters">{rel==="none"&&<button className="primary" disabled={busy||loading||!!error} onClick={()=>onAction(target.id,"request")}>Send friend request</button>}{rel==="incoming"&&<button className="primary" disabled={busy} onClick={()=>onAction(target.id,"accept")}>Accept request</button>}{rel==="outgoing"&&<button disabled={busy} onClick={()=>onAction(target.id,"remove")}>Cancel request</button>}{rel==="friends"&&<span className="friend-status">Friends</span>}</div>
 {data&&!data.library_shared&&<p>This player hasn't shared their gaming library with you. You can still send a friend request.</p>}
 {data?.library_shared&&<><div className="kicker">SHARED COLLECTION</div><h3>{data.library_count} games</h3>{library.length>0?<><p>Up to 12 favorites and most-played games. The gaming profile below is estimated from this sample, not the player's complete private profile.</p><div className="preview-games">{library.map(g=><article key={g.id}><GameCover id={g.id} name={meta[g.id]?.name||"Steam app "+g.id}/><strong>{meta[g.id]?.name||"Steam app "+g.id}</strong><small>{Math.round(g.hours)} h {g.favorite?" · Favorite":""}</small></article>)}</div>{hydrating&&<p role="status">Resolving game metadata…</p>}{catalog.some(g=>g.tags.length)>0&&<><ProfileRadar library={library} catalog={catalog} votes={[]}/><PlaystyleFacets library={library} catalog={catalog} votes={[]}/></>}</>:<p>No shared Steam games yet.</p>}</>}
 </div></dialog>
}
