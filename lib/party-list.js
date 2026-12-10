export const partyNameKey=name=>String(name||"").trim().replace(/\s+/g," ").toLowerCase();
export function groupPartyList(parties){
 const seen=new Set(),groups=new Map();
 for(const p of parties||[]){
  if(!p?.id||seen.has(p.id))continue;seen.add(p.id);
  const key=String(p.owner)+":"+partyNameKey(p.name);
  if(!groups.has(key))groups.set(key,{key,items:[]});
  groups.get(key).items.push(p);
 }
 return [...groups.values()];
}
