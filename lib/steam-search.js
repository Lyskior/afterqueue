// Steam search returns apps, packages and bundles. App details validate actual games before insertion.
export function normalizeSteamSearch(data) {
 if(!Array.isArray(data?.items)){
  if(data?.total===0||data?.total==="0")return [];
  throw new Error("Unexpected Steam search response");
 }
 const seen=new Set();
 return data.items.flatMap(x=>{
  if(!x||!["app",0,"0"].includes(x.type)||! /^\d{1,10}$/.test(String(x.id))||Number(x.id)<1||Number(x.id)>4294967295||typeof x.name!=="string"||!x.name.trim())return [];
  const id=Number(x.id);
  if(seen.has(id))return [];
  seen.add(id);
  return [{id,name:x.name,header:"https://cdn.cloudflare.steamstatic.com/steam/apps/"+id+"/header.jpg",tags:[]}];
 });
}
