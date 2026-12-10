import {profile} from "./recommend.js";
export function memberLibraries(snapshot){
 return snapshot.members.filter(m=>m.accepted).map(m=>{const by=new Map();for(const l of snapshot.library.filter(x=>x.user_id===m.id)){const id=Number(String(l.game_key).split(":")[1]);if(!Number.isSafeInteger(id)||id<=0)continue;const old=by.get(id);by.set(id,{id,hours:Math.max(old?.hours||0,Number(l.hours_played)||0),favorite:!!old?.favorite||!!l.favorite,platforms:[...new Set([...(old?.platforms||[]),l.platform])]})}return {...m,library:[...by.values()].sort((a,b)=>Number(b.favorite)-Number(a.favorite)||b.hours-a.hours||a.id-b.id)}})
}
export function rankParty(games,members,catalog,{budget=null,ownedOnly=false,wishlist=[],votes=[]}={}){
 if(!members.length)return [];
 const profiles=members.map(m=>profile(m.library,catalog,votes.filter(v=>v.user_id===m.id).map(v=>({gameId:Number(v.app_id),choice:v.choice,reason:v.reason}))));
 return games.flatMap(g=>{
 const owned=members.filter(m=>m.library.some(l=>l.id===g.id)).length,missing=members.length-owned;
 if(ownedOnly&&missing)return [];
 if(missing&&budget!==null&&(!Number.isFinite(g.price)||(g.price!==0&&g.currency!=="USD")||g.price>budget))return [];
 const tags=[...new Set(g.tags||[])],matches=profiles.map(p=>tags.length?tags.reduce((a,t)=>a+(p[t]??.5),0)/tags.length:.5);
 const known=profiles.filter(p=>Object.keys(p).length).length;
 const affinity=matches.reduce((a,b)=>a+b,0)/matches.length;
 const support=wishlist.filter(w=>Number(w.app_id)===g.id&&members.some(m=>m.id===w.user_id)).length;
 const modes=(g.multiplayerModes||[]).filter(m=>Number(m.platform)===6); // IGDB Windows PC ID
 const maxima=modes.flatMap(m=>[m.onlineMax,m.onlineCoopMax]).filter(v=>Number.isFinite(v)&&v>0);
 const capacity=maxima.length?Math.max(...maxima):null;
 const multiplayer=(g.tags||[]).some(t=>["Co-op","Competitive","Multiplayer","Massively Multiplayer"].includes(t));
 const platforms=(g.platforms||[]).map(p=>String(p).toLowerCase());
 const crossPlatform=members.map(m=>m.selectedPlatform).filter(Boolean);
 const unsupported=crossPlatform.filter(p=>["windows","mac","linux"].includes(p)&&platforms.length&&!platforms.includes(p));
 const fit=capacity!==null&&capacity<members.length?"Reported PC online limit too small":multiplayer?capacity===null?"Multiplayer listed; capacity unknown":"Reported PC online capacity "+capacity:"Multiplayer unverified";
 const score=100*(.48*affinity+.27*Math.min(...matches)+.20*owned/members.length+.05*Math.min(1,support/members.length));
 const reasons=tags.map(t=>({tag:t,s:profiles.reduce((s,p)=>s+(p[t]??0),0)})).filter(t=>t.s>0).sort((a,b)=>b.s-a.s).slice(0,3).map(x=>x.tag);
 return [{...g,owned,missing,score:known?Math.round(score):null,known,support,fit,capacity,unsupported,reasons,multiplayer}];
 }).sort((a,b)=>(Number(b.multiplayer)-Number(a.multiplayer))||((b.score??0)-(a.score??0))||b.owned-a.owned||a.id-b.id);
}
export function tallySession(games,votes,members){
 const ids=new Set(members.filter(m=>m.accepted).map(m=>m.id));
 return games.map(g=>{const v=votes.filter(v=>Number(v.app_id)===Number(g.app_id)&&ids.has(v.user_id));return {...g,yes:v.filter(x=>x.choice==="yes").length,maybe:v.filter(x=>x.choice==="maybe").length,no:v.filter(x=>x.choice==="no").length,responded:v.length,total:ids.size}}).sort((a,b)=>a.no-b.no||b.yes-a.yes||b.maybe-a.maybe||Number(a.app_id)-Number(b.app_id))
}
