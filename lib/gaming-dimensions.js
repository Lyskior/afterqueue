// Evidence-weighted dimensions. Values are observed affinity indices, not psychometric scores.
export const DIMENSIONS=[
 {name:"Exploration",tags:["adventure","exploration","open world","open-world","sandbox","metroidvania"]},
 {name:"Competition",tags:["competitive","pvp","esports","battle royale","fighting","sport"]},
 {name:"Creativity",tags:["crafting","building","sandbox","city builder","level editor","simulation"]},
 {name:"Strategy",tags:["strategy","tactical","turn-based strategy (tbs)","real time strategy (rts)","turn-based","management","deck building","grand strategy"]},
 {name:"Immersion",tags:["rpg","role-playing (rpg)","story rich","narrative","atmospheric","visual novel","horror"]},
 {name:"Cooperation",tags:["co-op","co-operative","cooperative","online co-op","team-based","teamwork"]}
];
const norm=t=>String(t).toLowerCase().trim();
export function gamingDimensions(library,catalog,votes=[]){
 const byId=new Map(catalog.map(g=>[g.id,g]));
 const unique=new Map(library.map(x=>[x.id,x]));
 const latest=new Map(votes.map(v=>[Number(v.gameId??String(v.game_key).split(":")[1]),v]));
 return DIMENSIONS.map(dim=>{
  let total=0,positive=0,support=0,feedback=0;const evidence=[];
  for(const item of unique.values()){const g=byId.get(item.id);if(!g?.tags?.length)continue;const tags=new Set(g.tags.map(norm));const w=1+Math.log1p(Math.max(0,Number(item.hours)||0))+(item.favorite?2:0);total+=w;if(dim.tags.some(t=>tags.has(t))){positive+=w;support++;evidence.push(g.name)}}
  for(const [id,v] of latest){const g=byId.get(id);if(!g?.tags?.some(t=>dim.tags.includes(norm(t))))continue;if(v.choice==="yes"){positive+=1;total+=1;feedback++}else if(v.choice==="no"&&v.reason==="taste"){total+=1;feedback++}}
  return {name:dim.name,value:total?Math.round(100*positive/total):null,support,feedback,evidence:evidence.slice(0,5)};
 });
}

export const FACETS=[
 {name:"Pacing",options:[["Fast / reflex-driven",["fast-paced","arena shooter","rhythm","bullet hell","hack and slash/beat 'em up"]],["Deliberate / tactical",["turn-based","turn-based strategy (tbs)","tactical","stealth","grand strategy"]],["Relaxed",["relaxing","cozy","casual","life simulation","farming"]]]},
 {name:"Progression",options:[["Story-driven",["story rich","narrative","visual novel","interactive fiction"]],["Open-ended",["sandbox","open world","open-world","building","crafting"]],["Mastery / repeated runs",["roguelike","roguelite","soulslike","precision platformer","competitive","speedrun"]]]},
 {name:"Social style",options:[["Cooperative",["co-op","cooperative","co-operative","teamwork"]],["Competitive",["competitive","pvp","esports","battle royale"]],["Solo",["single-player","single player"]]]},
 {name:"Atmosphere",options:[["Dark / tense",["horror","psychological horror","survival horror","dark fantasy"]],["Immersive / atmospheric",["atmospheric","role-playing (rpg)","story rich","exploration"]],["Lighthearted",["comedy","humor","family friendly","cozy"]]]},
 {name:"Mechanics",options:[["Combat",["shooter","action","fighting","hack and slash/beat 'em up"]],["Building / crafting",["crafting","building","city builder","sandbox"]],["Puzzles / planning",["puzzle","strategy","tactical","management"]],["Exploration",["exploration","adventure","open world","open-world"]]]}
];
export function playstyleFacets(library,catalog,votes=[]){
 const byId=new Map(catalog.map(g=>[g.id,g]));
 const unique=new Map(library.map(x=>[x.id,x]));
 const latest=new Map(votes.map(v=>[Number(v.gameId??String(v.game_key).split(":")[1]),v]));
 return FACETS.map(f=>({name:f.name,options:f.options.map(([label,match])=>{
 const evidence=[];let weight=0;
 for(const item of unique.values()){const g=byId.get(item.id);if(!g?.tags?.some(t=>match.includes(norm(t))))continue;const v=latest.get(item.id);const w=1+Math.log1p(Math.max(0,Number(item.hours)||0))+(item.favorite?2:0);const factor=v?.choice==="no"&&v.reason==="taste" ? 0.5 : 1;weight+=w*factor;evidence.push(g.name)}
 return {label,weight:Math.round(weight*10)/10,evidence:evidence.slice(0,4)};
 }).filter(x=>x.weight>0).sort((a,b)=>b.weight-a.weight)}));
}
