// Rank actual party library candidates. No fabricated capacity, ownership or crossplay.
export function groupCandidates(snapshot){
 const members=snapshot.members.filter(m=>m.accepted),by=new Map();
 for(const l of snapshot.library){const id=Number(String(l.game_key).split(":")[1]);if(!members.some(m=>m.id===l.user_id)||!Number.isSafeInteger(id)||id<=0)continue;let g=by.get(id);if(!g){g={id,owners:new Map()};by.set(id,g)}const old=g.owners.get(l.user_id);if(!old||Number(l.hours_played)>Number(old.hours_played))g.owners.set(l.user_id,l)}
 return [...by.values()].map(g=>{const votes=snapshot.votes.filter(v=>Number(v.app_id)===g.id),yes=votes.filter(v=>v.choice==="yes").length,no=votes.filter(v=>v.choice==="no").length;const ownership=g.owners.size/Math.max(1,members.length);const experience=[...g.owners.values()].reduce((s,l)=>s+Math.log1p(Number(l.hours_played)||0)+(l.favorite?2:0),0)/Math.max(1,members.length);return {id:g.id,owned:g.owners.size,total:members.length,yes,no,score:ownership*5+experience*.35+(yes-no)*1.5,owners:[...g.owners.keys()]}}).sort((a,b)=>b.score-a.score||a.id-b.id);
}
