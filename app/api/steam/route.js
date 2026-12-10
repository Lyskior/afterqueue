import {NextResponse} from "next/server";
const store="https://store.steampowered.com";
const art=id=>"https://cdn.cloudflare.steamstatic.com/steam/apps/"+id+"/header.jpg";
const valid=id=>/^\d{1,10}$/.test(String(id))&&Number(id)>0&&Number(id)<=4294967295;
async function request(path,params,revalidate){
 const url=new URL(path,store);
 for(const [k,v] of Object.entries(params))url.searchParams.set(k,v);
 const r=await fetch(url,{next:{revalidate},signal:AbortSignal.timeout(9000),headers:{Accept:"application/json"}});
 if(!r.ok)throw new Error("Steam returned "+r.status);
 return r.json();
}
function tags(d){
 const categoryMap={"Online Co-op":"Co-op","Shared/Split Screen Co-op":"Co-op","LAN Co-op":"Co-op","Co-op":"Co-op","Online PvP":"Competitive","LAN PvP":"Competitive","Shared/Split Screen PvP":"Competitive","Single-player":"Single-player","MMO":"Massively Multiplayer"};
 return [...new Set([...(d.genres||[]).map(x=>x.description),...(d.categories||[]).map(x=>categoryMap[x.description]).filter(Boolean)])].filter(x=>typeof x==="string"&&!["Indie","Early Access","Free To Play"].includes(x));
}
async function detail(id){
 const result=await request("/api/appdetails",{appids:String(id),cc:"US",l:"english"},86400);
 const d=result[String(id)]?.data;
 if(!result[String(id)]?.success||!d||d.type!=="game")return null;
 return {id:Number(id),name:d.name,header:d.header_image||art(id),tags:tags(d),description:d.short_description||"",platforms:Object.entries(d.platforms||{}).filter(([,v])=>v).map(([k])=>k),price:d.is_free?0:d.price_overview?.final!=null?d.price_overview.final/100:null,currency:d.price_overview?.currency||null};
}
export async function GET(req){
 const params=new URL(req.url).searchParams;
 const q=(params.get("q")||"").trim();
 const id=params.get("id");
 try{
  if(id!==null){
   if(!valid(id))return NextResponse.json({error:"Invalid Steam App ID"},{status:400});
   const g=await detail(id);
   return g?NextResponse.json({game:g}):NextResponse.json({error:"Steam could not find a game for this App ID."},{status:404});
  }
  if(q.length<2||q.length>120)return NextResponse.json({games:[]});
  const match=q.match(/^(?:https?:\/\/store\.steampowered\.com\/app\/)?(\d{1,10})(?:\/.*)?$/);
  if(match&&valid(match[1])){
   const g=await detail(match[1]);return NextResponse.json({games:g?[g]:[]});
  }
  const data=await request("/api/storesearch/",{term:q,cc:"US",l:"english"},300);
  if(!Array.isArray(data.items))throw new Error("Unexpected Steam search response");
  const games=data.items.filter(x=>Number(x.type)===0&&valid(x.id)&&typeof x.name==="string").map(x=>({id:Number(x.id),name:x.name,header:art(x.id),tags:[]}));
  return NextResponse.json({games});
 }catch(e){return NextResponse.json({error:"Steam is temporarily unavailable. Try again shortly."},{status:502});}
}
