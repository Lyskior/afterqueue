"use client";
import {useState} from "react";
export default function PlayerAvatar({name,url,large=false}){
 const [failed,setFailed]=useState(false);
 const safe=typeof url==="string"&&/^https:\/\/avatars\.(?:(?:akamai|fastly|cloudflare)\.)?steamstatic\.com\/[a-zA-Z0-9_./-]+$/.test(url);
 return <div className={"player-initial steam-avatar"+(large?" avatar-large":"")}>{safe&&!failed?<img src={url} alt={name+" Steam avatar"} onError={()=>setFailed(true)}/>:<span>{(name||"?").slice(0,2).toUpperCase()}</span>}</div>
}
