"use client";
import {useEffect,useState} from "react";
import {supabase} from "../../lib/supabase.js";
import PlayerAvatar from "./player-avatar.js";
export default function FriendRecommendations({enabled,onPreview,relationships,revision}){
 const [items,setItems]=useState([]),[names,setNames]=useState({}),[status,setStatus]=useState("");
 useEffect(()=>{if(!enabled)return;let active=true;const controller=new AbortController();setStatus("Finding players with shared interests…");
 async function run(){try{const {data,error}=await supabase.rpc("aq_recommended_friends");if(error)throw Error(error.message);if(!active)return;setItems(data||[]);setStatus(data?.length?"":"No matches yet. Add games, mark favorites, or vote for titles you like.");
 const ids=[...new Set((data||[]).slice(0,8).flatMap(p=>p.game_ids||[]))].slice(0,24);let index=0;
 async function worker(){while(active&&index<ids.length){const id=ids[index++];try{const r=await fetch("/api/steam?id="+id,{signal:controller.signal});const d=await r.json();if(r.ok&&d.game&&active)setNames(old=>({...old,[id]:d.game.name}))}catch{}}}
 await Promise.all(Array.from({length:2},worker));
 }catch(e){if(active)setStatus("Recommendations unavailable: "+e.message)}}run();return()=>{active=false;controller.abort()}},[enabled,revision]);
 if(!enabled)return null;const shown=items.filter(p=>!relationships[p.id]);
 return <div className="friend-matches"><div className="kicker">DISCOVER / SHARED INTERESTS</div><h3>Find your kind of player.</h3><p>Matches use shared owned or liked games, playtime, favorites and matching genre/playstyle tags. Different libraries can match once both players have loaded game metadata. Only players who share their library publicly are included.</p>{status&&<p role="status">{status}</p>}{!status&&!shown.length&&<p>No new matches right now.</p>}<div className="match-grid">{shown.map(p=><button key={p.id} className="match-card" onClick={()=>onPreview(p)}><div className="match-person"><PlayerAvatar key={p.avatar_url||p.id} name={p.name} url={p.avatar_url}/><span><strong>{p.name}</strong><small>@{p.username}</small></span></div><strong className="match-count">{p.shared_count} shared {p.shared_count===1?"game interest":"game interests"} · {(p.common_tags||[]).length} shared tags</strong>{p.looking&&<small className="presence-status">Looking to play now</small>}{p.common_tags?.length>0&&<small>{p.common_tags.slice(0,5).join(" · ")}</small>}<small>{(p.game_ids||[]).map(id=>names[id]||"Steam app "+id).join(" · ")}</small><span className="match-cta">View profile ↗</span></button>)}</div></div>
}
