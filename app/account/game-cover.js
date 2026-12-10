"use client";
import {useState} from "react";
export default function GameCover({id,name,cover,wide=false}){
 const urls=[cover,"https://cdn.cloudflare.steamstatic.com/steam/apps/"+id+"/"+(wide?"header.jpg":"library_600x900.jpg"),"https://shared.fastly.steamstatic.com/store_item_assets/steam/apps/"+id+"/header.jpg","https://cdn.cloudflare.steamstatic.com/steam/apps/"+id+"/header.jpg"].filter(Boolean);
 const candidates=[...new Set(urls)];const [index,setIndex]=useState(0);
 if(index>=candidates.length)return <div className={"cover-placeholder"+(wide?" wide":"")} role="img" aria-label={name+" artwork unavailable"}><span>AFTERQUEUE / STEAM</span><b>{name}</b><small>Artwork unavailable</small></div>;
 return <img className={"game-cover"+(wide?" wide":"")} src={candidates[index]} alt={name+" cover"} loading="lazy" onError={()=>setIndex(i=>i+1)}/>;
}
