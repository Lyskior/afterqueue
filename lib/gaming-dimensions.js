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
