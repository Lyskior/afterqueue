"use client";
import {useEffect,useState} from "react";
import {supabase} from "../../lib/supabase.js";
export default function ProfileStyle({user}){
 const [style,setStyle]=useState("denim"),[error,setError]=useState(""),[ready,setReady]=useState(false);
 useEffect(()=>{let active=true;supabase.from("profiles").select("banner_style").eq("id",user.id).maybeSingle().then(({data,error})=>{if(active){setStyle(data?.banner_style||"denim");setError(error?.message||"");setReady(!error)}});return()=>{active=false}},[user.id]);
 async function change(v){const {error}=await supabase.from("profiles").update({banner_style:v}).eq("id",user.id);if(error)setError(error.message);else{setStyle(v);setError("")}}
 return <div className={"profile-banner banner-"+style}><div className="kicker">PLAYER / VISUAL IDENTITY</div><h3>Customize your banner</h3><div className="filters">{["denim","blush","orbit","aurora"].map(v=><button key={v} className={style===v?"primary":""} disabled={!ready} onClick={()=>change(v)}>{v}</button>)}</div>{error&&<small role="status">{error}</small>}</div>
}
