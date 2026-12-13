"use client";
import {useEffect,useState} from "react";
import GamingIdentity from "./gaming-identity.js";
import Recap from "./recap.js";
import ProfileStyle from "./profile-style.js";
import {CommandPalette,WelcomeGuide,useInterfacePrefs,InterfaceSettings} from "./interface-tools.js";
import InstallApp from "./install-app.js";
import SteamImport from "./steam-import.js";
import GameDetails from "./game-details.js";
import {QueueMark,SignalGraphic} from "../graphics.js";
import {supabase} from "../../lib/supabase.js";
import {art} from "../../lib/demo.js";
import Discover from "./discover.js";
import Social from "./social.js";
import GameCover from "./game-cover.js";
import PlayerAvatar from "./player-avatar.js";
import AmbientParticles from "./ambient-particles.js";
import {MotionNav,MenuSweep,useClickMotion} from "./motion-effects.js";
import ChatNotifications from "./chat-notifications.js";
import Chat from "./chat.js";
import Wishlist from "./wishlist.js";
import {detectDevice} from "../../lib/device-detection.js";
import {profile} from "../../lib/recommend.js";
import "./account.css";
export default function Account(){
 const clickMotion=useClickMotion();const ui=useInterfacePrefs();const [command,setCommand]=useState(false),[guide,setGuide]=useState(false);
 const [wishlist,setWishlist]=useState([]),[loadedUser,setLoadedUser]=useState(null);
 const [avatar,setAvatar]=useState(null),[chat,setChat]=useState(null),[chatRevision,setChatRevision]=useState(0);
 const [detailGame,setDetailGame]=useState(null),[view,setView]=useState("discover");
 const nav=[["discover","Discover"],["library","My library"],["wishlist","Wishlist"],["profile","Gaming DNA"],["social","Friends & parties"],["devices","Devices"],["feedback","Feedback"]];
 useEffect(()=>{const readView=()=>{const v=window.location.hash.slice(1);setView(new URL(window.location.href).searchParams.has("invite")?"social":["library","wishlist","profile","social","devices","feedback"].includes(v)?v:"discover")};readView();window.addEventListener("hashchange",readView);return()=>window.removeEventListener("hashchange",readView)},[]);
 function navigate(v){setView(v);window.history.replaceState(null,"",v==="discover"?"/account":"/account#"+v);window.scrollTo({top:0,behavior:"instant"});setDetailGame(null)}
 const [catalog,setCatalog]=useState({}),[results,setResults]=useState([]),[searchState,setSearchState]=useState(""),[searchError,setSearchError]=useState("");
 const [user,setUser]=useState(null),[ready,setReady]=useState(false),[email,setEmail]=useState(""),[password,setPassword]=useState(""),[signup,setSignup]=useState(false),[name,setName]=useState(""),[message,setMessage]=useState(""),[busy,setBusy]=useState(false),[library,setLibrary]=useState([]),[devices,setDevices]=useState([]),[votes,setVotes]=useState([]),[query,setQuery]=useState(""),[deviceName,setDeviceName]=useState(""),[devicePlatform,setDevicePlatform]=useState("Windows"),[detected,setDetected]=useState(null),[platform,setPlatform]=useState("Windows"),[cpu,setCpu]=useState(""),[gpu,setGpu]=useState(""),[ram,setRam]=useState(""),[storage,setStorage]=useState("");
 useEffect(()=>{
  if(!supabase){setReady(true);return;}
  let active=true;
  supabase.auth.getSession().then(({data,error})=>{if(active){setUser(data.session?.user??null);setReady(true);if(error)setMessage(error.message)}});
  const {data:{subscription}}=supabase.auth.onAuthStateChange((_event,session)=>{if(active){setUser(session?.user??null);setReady(true)}});
  return()=>{active=false;subscription.unsubscribe()};
 },[]);
 useEffect(()=>{
  setLoadedUser(null);setWishlist([]);setChat(null);setChatRevision(0);setAvatar(null);setLibrary([]);setDevices([]);setDetected(null);setDeviceName("");setDevicePlatform("Windows");setCpu("");setGpu("");setRam("");setStorage("");setVotes([]);setName("");setCatalog({});setQuery("");setDetailGame(null);
  if(!user?.id||!supabase)return;
  let active=true;const id=user.id;
  Promise.all([supabase.from("profiles").select("display_name").eq("id",id).maybeSingle(),supabase.from("user_library").select("*").eq("user_id",id),supabase.from("devices").select("*").eq("user_id",id),supabase.from("game_votes").select("*").eq("user_id",id)]).then(results=>{
   if(!active)return;
   const err=results.find(r=>r.error)?.error;
   if(err){setMessage("Could not load account data. Check database migration: "+err.message);return;}
   setName(results[0].data?.display_name??"");supabase.from("profiles").select("steam_avatar_url").eq("id",id).maybeSingle().then(({data})=>{if(active)setAvatar(data?.steam_avatar_url||null)});setLibrary(results[1].data??[]);setDevices(results[2].data??[]);setVotes(results[3].data??[]);setLoadedUser(id);supabase.from("aq_wishlist").select("*").eq("user_id",id).then(({data})=>{if(active)setWishlist(data||[])});
  }).catch(e=>{if(active)setMessage(e.message)});
  return()=>{active=false};
 },[user?.id]);
 useEffect(()=>{
  if(!user?.id||query.trim().length<2){setResults([]);setSearchState("");setSearchError("");return;}
  const controller=new AbortController();
  setResults([]);setSearchState("Searching Steam…");setSearchError("");
  const timer=setTimeout(async()=>{try{
   const r=await fetch("/api/steam?q="+encodeURIComponent(query.trim()),{signal:controller.signal});
   const d=await r.json();if(!r.ok)throw new Error(d.error||"Search failed");
   if(!controller.signal.aborted){setResults(d.games||[]);setSearchState(d.games?.length?"":"No matching Steam titles. Try a more specific name or App ID.")}
  }catch(e){if(!controller.signal.aborted){setSearchState("");setSearchError(e.message)}}},350);
  return()=>{clearTimeout(timer);controller.abort()};
 },[query,user?.id]);
 const idsKey=[...new Set([...library,...votes].map(x=>x.game_key).filter(k=>/^steam:\d+$/.test(k)).map(k=>Number(k.split(":")[1])))].sort((a,b)=>a-b).join(",");
 useEffect(()=>{
  if(!user?.id||!idsKey)return;
  const controller=new AbortController();const ids=idsKey.split(",").map(Number);
  let index=0;
  async function worker(){while(index<ids.length&&!controller.signal.aborted){const id=ids[index++];try{
    const r=await fetch("/api/steam?id="+id,{signal:controller.signal});const d=await r.json();
    if(r.ok&&d.game&&!controller.signal.aborted)setCatalog(old=>({...old,[id]:{...old[id],...d.game,tags:[...new Set([...(old[id]?.tags||[]),...d.game.tags])]}}));
   }catch{} }}
  Promise.all(Array.from({length:Math.min(3,ids.length)},worker));
  return()=>controller.abort();
 },[idsKey,user?.id]);
 useEffect(()=>{
  if(!user?.id||!idsKey)return;
  const controller=new AbortController();
  const ids=[...new Set([...library].sort((a,b)=>Number(b.hours_played)-Number(a.hours_played)).map(x=>Number(x.game_key.split(":")[1])).filter(Number.isFinite))].slice(0,12);
  async function enrich(){for(const id of ids){if(controller.signal.aborted)break;try{const r=await fetch("/api/game-info?id="+id,{signal:controller.signal});const d=await r.json();if(r.ok&&d.metadata&&!controller.signal.aborted)setCatalog(old=>{const g=old[id]||{id,name:d.metadata.igdbName,tags:[],header:art(id)};return {...old,[id]:{...g,...d.metadata,tags:[...new Set([...(g.tags||[]),...d.metadata.igdbTags])]}}})}catch{} await new Promise(resolve=>setTimeout(resolve,400))}}
  enrich();return()=>controller.abort();
 },[idsKey,user?.id]);
 async function run(fn){setBusy(true);setMessage("");try{await fn()}catch(e){setMessage(e.message)}finally{setBusy(false)}}
 async function authenticate(e){e.preventDefault();await run(async()=>{
  const result=signup?await supabase.auth.signUp({email,password}):await supabase.auth.signInWithPassword({email,password});
  if(result.error)throw result.error;
  setPassword("");if(signup&&!result.data.session)setMessage("Check your email to confirm your account.");
 })}
 async function saveName(e){e.preventDefault();await run(async()=>{const {error}=await supabase.from("profiles").upsert({id:user.id,display_name:name.trim()});if(error)throw error;setMessage("Profile saved.")})}
 async function addGame(g){await run(async()=>{const r=await fetch("/api/steam?id="+g.id);const details=await r.json();if(!r.ok||!details.game)throw new Error(details.error||"Could not verify this Steam game");const row={user_id:user.id,game_key:"steam:"+g.id,platform,source:"manual",hours_played:0};const {data,error}=await supabase.from("user_library").insert(row).select().single();if(error)throw error;setLibrary(old=>[...old,data]);setCatalog(old=>({...old,[g.id]:details.game}));setQuery("");setMessage(g.name+" added.")})}
 async function editLibrary(row,changes){await run(async()=>{const {data,error}=await supabase.from("user_library").update(changes).eq("user_id",user.id).eq("game_key",row.game_key).eq("platform",row.platform).select().single();if(error)throw error;setLibrary(old=>old.map(x=>x.game_key===row.game_key&&x.platform===row.platform?data:x));setMessage("Library preferences saved.")})}
 async function removeGame(row){await run(async()=>{const {error}=await supabase.from("user_library").delete().eq("user_id",user.id).eq("game_key",row.game_key).eq("platform",row.platform);if(error)throw error;setLibrary(old=>old.filter(x=>x.game_key!==row.game_key||x.platform!==row.platform))})}
 function detectCurrent(){const d=detectDevice();if(!d)return;setDetected(d);setDeviceName(d.platform?d.platform+" device":"Current device");setDevicePlatform(d.platform||"");setCpu("");setGpu(d.gpu||"");setRam("");setStorage("");}
 async function addDevice(e){e.preventDefault();await run(async()=>{const {data,error}=await supabase.from("devices").insert({user_id:user.id,name:deviceName.trim(),platform:devicePlatform,cpu:cpu||null,gpu:gpu||null,ram_gb:ram===""?null:Number(ram),free_storage_gb:storage===""?null:Number(storage)}).select().single();if(error)throw error;setDevices(old=>[...old,data]);setDeviceName("");setDetected(null);setCpu("");setGpu("");setRam("");setStorage("");setMessage("Device saved.")})}
 async function toggleWish(g){await run(async()=>{const existing=wishlist.some(w=>Number(w.app_id)===Number(g.id));const r=existing?await supabase.from("aq_wishlist").delete().eq("user_id",user.id).eq("app_id",g.id):await supabase.from("aq_wishlist").upsert({user_id:user.id,app_id:g.id,name:String(g.name||"Steam app "+g.id).slice(0,150)}).select().single();if(r.error)throw r.error;setWishlist(old=>existing?old.filter(w=>Number(w.app_id)!==Number(g.id)):[...old,r.data]);setMessage(existing?"Removed from wishlist.":"Added to wishlist.")})}
 async function saveVote(g,choice,reason=null){await run(async()=>{const {data,error}=await supabase.from("game_votes").upsert({user_id:user.id,game_key:"steam:"+g.id,choice,reason,updated_at:new Date().toISOString()}).select().single();if(error)throw error;setVotes(old=>[...old.filter(x=>x.game_key!==data.game_key),data]);setCatalog(old=>({...old,[g.id]:old[g.id]||{id:g.id,name:g.name||"Steam app "+g.id,tags:[],header:art(g.id)}}));setMessage("Feedback saved.")})}
 const parsedLibrary=[...library.reduce((m,x)=>{const id=Number(x.game_key.split(":")[1]);if(!Number.isSafeInteger(id))return m;const prev=m.get(id);m.set(id,{id,hours:Math.max(Number(x.hours_played)||0,prev?.hours||0),favorite:!!x.favorite||!!prev?.favorite});return m},new Map()).values()];
 const fullCatalog=Object.values(catalog);
 const prefs=profile(parsedLibrary,fullCatalog,votes.map(v=>({gameId:Number(v.game_key.split(":")[1]),choice:v.choice,reason:v.reason})));
 useEffect(()=>{if(!user?.id){setGuide(false);setCommand(false);return}try{setGuide(!localStorage.getItem("aq-guide-"+user.id))}catch{setGuide(false)}},[user?.id]);
 useEffect(()=>{if(!user?.id)return;function key(e){if((e.metaKey||e.ctrlKey)&&e.key.toLowerCase()==="k"){if(document.querySelector("dialog[open]:not(.command-palette)"))return;e.preventDefault();setCommand(v=>!v)}else if(e.altKey&&!e.ctrlKey&&!e.metaKey&&/^[1-7]$/.test(e.key)&&!e.target?.closest?.("input,textarea,select,[contenteditable=true],dialog")&&!document.querySelector("dialog[open]")){e.preventDefault();navigate(nav[Number(e.key)-1][0])}}window.addEventListener("keydown",key);return()=>window.removeEventListener("keydown",key)},[user?.id]);
 function dismissGuide(){setGuide(false);try{localStorage.setItem("aq-guide-"+user.id,"1")}catch{}}
 const tagKey=JSON.stringify(Object.entries(prefs).filter(([t,v])=>v>.55&&t.length<=60).sort((a,b)=>b[1]-a[1]||a[0].localeCompare(b[0])).slice(0,24).map(([t])=>t.toLowerCase()));
 useEffect(()=>{if(!user?.id||loadedUser!==user.id)return;if(tagKey==="[]"&&parsedLibrary.length>0&&!fullCatalog.some(g=>g.tags?.length))return;const timer=setTimeout(()=>{const tags=JSON.parse(tagKey);supabase.from("aq_player_signals").upsert({user_id:user.id,tags,updated_at:new Date().toISOString()}).then(()=>{})},1500);return()=>clearTimeout(timer)},[user?.id,loadedUser,tagKey,parsedLibrary.length]);
 useEffect(()=>{if(!user?.id)return;const beat=()=>{if(document.visibilityState==="visible")supabase.rpc("aq_heartbeat").then(()=>{})};beat();const timer=setInterval(beat,45000);document.addEventListener("visibilitychange",beat);return()=>{clearInterval(timer);document.removeEventListener("visibilitychange",beat)}},[user?.id]);
 return <main className={"account motion-"+ui.prefs.motion+(!user?" account-signed-out":"")} onClickCapture={e=>{ui.sound(e);if(ui.prefs.motion==="full")clickMotion.onClickCapture(e)}} onPointerMove={e=>{if(ui.prefs.motion!=="full"||window.matchMedia("(prefers-reduced-motion: reduce)").matches||e.pointerType!=="mouse")return;const t=e.target?.closest?.(".tile,.match-card,.deck-art");if(t){const r=t.getBoundingClientRect();const x=(e.clientX-r.left)/Math.max(1,r.width),y=(e.clientY-r.top)/Math.max(1,r.height);t.style.setProperty("--spot-x",x*100+"%");t.style.setProperty("--spot-y",y*100+"%");t.style.setProperty("--tilt-x",(0.5-y)*5+"deg");t.style.setProperty("--tilt-y",(x-0.5)*5+"deg")}}}><AmbientParticles/>{clickMotion.layer}{user&&ui.prefs.motion==="full"&&<MenuSweep view={view} items={nav}/>}<header className="account-topbar"><div className="account-topbar-inner"><a className="account-brand" href="/account" onClick={e=>{e.preventDefault();navigate("discover")}}><QueueMark/>after<b>Q</b>ueue</a>{user&&<button className="command-trigger" onClick={()=>setCommand(true)}>Search <kbd>⌘/Ctrl K</kbd></button>}{user&&<div className="account-topbar-actions"><button className="header-player header-avatar" onClick={()=>navigate("profile")}><PlayerAvatar key={avatar||"initial"} name={name||"Player"} url={avatar}/>{name||"My profile"}</button><ChatNotifications key={user.id} user={user} revision={chatRevision} onOpen={setChat}/><button disabled={busy} onClick={()=>run(async()=>{const {error}=await supabase.auth.signOut();if(error)throw error})}>Sign out</button></div>}</div></header>
 {user&&<MotionNav items={nav} view={view} onNavigate={navigate}/>}<div className="account-body"><div className="kicker">AFTERQUEUE / PLAYER ACCOUNT</div>
 {!ready?<p>Loading account…</p>:!supabase?<section><h1>Connect your world.</h1><p>Supabase environment variables are missing. Configure the project URL and publishable key before using real accounts.</p></section>:!user?<section className="login"><SignalGraphic variant="login"/><h1>{signup?"Create your account.":"Welcome back."}</h1><p>Build your personal game library and discover your gaming DNA.</p><form onSubmit={authenticate}><label>Email<input required type="email" autoComplete="email" value={email} onChange={e=>setEmail(e.target.value)}/></label><label>Password<input required minLength={6} type="password" autoComplete={signup?"new-password":"current-password"} value={password} onChange={e=>setPassword(e.target.value)}/></label><button className="primary" disabled={busy}>{signup?"Create account":"Sign in"}</button></form><button onClick={()=>{setSignup(!signup);setMessage("")}}>{signup?"Already registered? Sign in":"New here? Create an account"}</button></section>:<>
 {guide&&<WelcomeGuide onNavigate={navigate} onClose={dismissGuide}/>}<CommandPalette open={command} onClose={()=>setCommand(false)} items={nav} onNavigate={navigate} onDetails={setDetailGame}/>{view==="discover"&&<Discover library={parsedLibrary} catalog={fullCatalog} name={name} onNavigate={navigate} onDetails={setDetailGame} votes={votes} wishlist={wishlist} onVote={saveVote} onWishlist={toggleWish} busy={busy}/>}
 {view==="social"&&<Social key={user.id} user={user} devices={devices} onDetails={setDetailGame} onOpenChat={setChat}/>}
 {view==="wishlist"&&<Wishlist user={user} items={wishlist} busy={busy} onDetails={setDetailGame} onRemove={id=>toggleWish({id})}/>}
 <div hidden={view!=="profile"}>
 <section><div className="own-profile-heading"><PlayerAvatar key={avatar||"initial"} name={name||"Player"} url={avatar} large/><div><h2>Player profile</h2><button onClick={()=>navigate("library")}>Import Steam profile picture ↗</button></div></div><form onSubmit={saveName}><label>Display name<input required maxLength={60} value={name} onChange={e=>setName(e.target.value)}/></label><button disabled={busy}>Save profile</button></form><ProfileStyle user={user}/><GamingIdentity prefs={prefs} library={parsedLibrary} catalog={fullCatalog} votes={votes} onDetails={setDetailGame} onNavigate={navigate}/><InterfaceSettings prefs={ui.prefs} setPrefs={ui.setPrefs} onGuide={()=>setGuide(true)}/><InstallApp/>{view==="profile"&&<Recap prefs={prefs}/>}</section></div>
 <div hidden={view!=="library"}><section id="library"><SteamImport key={user.id} user={user} library={library} onAvatar={setAvatar} onImported={(rows,imported)=>{setLibrary(old=>[...new Map([...old,...rows].map(x=>[x.game_key+":"+x.platform,x])).values()]);setCatalog(old=>({...Object.fromEntries(imported.map(g=>[g.id,{...g,tags:[],header:art(g.id)}])),...old}));}}/><div className="library-heading"><div><div className="kicker">YOUR COLLECTION / STEAM</div><h2>Your library</h2></div><strong>{library.length} entries</strong></div><p>Search the live Steam storefront by title, Steam App ID, or store link. Choose the platform on which you own the game.</p><div className="library-search"><label>Platform<select value={platform} onChange={e=>setPlatform(e.target.value)}>{["Windows","Mac","Linux","Xbox","PlayStation","Switch"].map(x=><option key={x}>{x}</option>)}</select></label><label>Find a game<input value={query} onChange={e=>setQuery(e.target.value)} placeholder="e.g. Counter-Strike 2, Elden Ring, 730" autoComplete="off"/></label></div><p role="status">{searchState||searchError}</p>{results.map(g=><div className="account-entry" key={g.id}><img src={g.header||art(g.id)} alt=""/><b>{g.name}<small className="game-id">Steam · {g.id}</small></b><button onClick={()=>setDetailGame(g)}>Details</button><button className="primary" disabled={busy||library.some(x=>x.game_key==="steam:"+g.id&&x.platform===platform)} onClick={()=>addGame(g)}>{library.some(x=>x.game_key==="steam:"+g.id&&x.platform===platform)?"Owned":"+ Add game"}</button></div>)}
 <div className="account-covers">{library.map(row=>{const id=Number(row.game_key.split(":")[1]);const g=fullCatalog.find(x=>x.id===id);return <article key={row.game_key+":"+row.platform}><GameCover key={id} id={id} name={g?.name||"Steam app "+id}/><b>{g?.name??"Steam app "+id}</b><small>{row.platform} · {Math.round(Number(row.hours_played)||0)} h</small><button aria-pressed={!!row.favorite} disabled={busy} onClick={()=>editLibrary(row,{favorite:!row.favorite})}>{row.favorite?"★ Favorite":"☆ Favorite"}</button><label className="playtime-edit">Hours played<input type="number" min="0" step="0.1" defaultValue={Math.round((Number(row.hours_played)||0)*10)/10} key={row.hours_played} onBlur={e=>{const val=Number(e.target.value);if(e.target.value!==""&&Number.isFinite(val)&&val>=0&&Math.abs(val-Number(row.hours_played))>.05)editLibrary(row,{hours_played:val})}}/></label><button onClick={()=>setDetailGame({id,name:g?.name??"Steam app "+id})}>Game details</button><button disabled={busy} onClick={()=>removeGame(row)}>Remove</button></article>})}</div></section></div>
 <div hidden={view!=="devices"}><section><div className="kicker">HARDWARE / DEVICE CHECK</div><h2>Devices</h2><div className="detect-device"><div><h3>Use the device you are on</h3><p>Detect the operating system, available processor threads, graphics renderer and approximate memory when your browser exposes them. Nothing is saved until you save a device.</p></div><button type="button" className="primary" disabled={busy} onClick={detectCurrent}>Detect current device</button></div>{detected&&<div className="device-detected"><b>Browser detection results</b><p>Platform: {detected.platform||"Unknown / mobile"} · Processor threads: {detected.threads??"Unknown"} · RAM estimate: {detected.ram_estimate_gb==null?"Unavailable":"~"+detected.ram_estimate_gb+" GB"}</p><p>Graphics renderer: {detected.gpu||"Unavailable"}</p><small>Verify the exact CPU, RAM and disk space below. The memory estimate is not automatically saved as exact RAM. This may be a different device from the one you use to play.</small></div>}<form onSubmit={addDevice}><label>Name<input required maxLength={80} value={deviceName} onChange={e=>setDeviceName(e.target.value)}/></label><label>Platform<select required value={devicePlatform} onChange={e=>setDevicePlatform(e.target.value)}><option value="">Select platform</option>{["Windows","Mac","Linux","Xbox","PlayStation","Switch","Other"].map(x=><option key={x}>{x}</option>)}</select></label><label>CPU<input value={cpu} onChange={e=>setCpu(e.target.value)}/></label><label>GPU<input value={gpu} onChange={e=>setGpu(e.target.value)}/></label><label>RAM (GB)<input type="number" min="0" step="any" placeholder={detected?.ram_estimate_gb?"Browser estimate: "+detected.ram_estimate_gb+" GB":""} value={ram} onChange={e=>setRam(e.target.value)}/></label><label>Free storage (GB)<input type="number" min="0" step="any" placeholder="Enter manually" value={storage} onChange={e=>setStorage(e.target.value)}/></label><button disabled={busy}>Save device</button></form>{devices.map(d=><div key={d.id} className="device-check"><b>{d.name} · {d.platform}</b><small>CPU: {d.cpu||"Unknown"} · GPU: {d.gpu||"Unknown"}</small><small>RAM: {d.ram_gb==null?"Unknown":d.ram_gb+" GB"} · Free storage: {d.free_storage_gb==null?"Unknown":d.free_storage_gb+" GB"}</small></div>)}</section></div>
 <div hidden={view!=="feedback"}><section><h2>Train your recommendations</h2><p>Personal feedback on your imported and added games updates your profile. Budget-related rejection does not change taste.</p>{fullCatalog.map(g=><div className="account-entry" key={g.id}><img src={art(g.id)} alt=""/><b>{g.name}</b><small>{votes.find(v=>v.game_key==="steam:"+g.id)?.choice??"No vote"}</small><button disabled={busy} onClick={()=>saveVote(g,"yes")}>I'm in</button><button disabled={busy} onClick={()=>saveVote(g,"no","taste")}>Not my style</button><button disabled={busy} onClick={()=>saveVote(g,"no","budget")}>Too expensive</button></div>)}</section></div>{detailGame&&<GameDetails key={detailGame.id} game={detailGame} onClose={()=>setDetailGame(null)} onVote={(choice,reason)=>saveVote(detailGame,choice,reason)} currentVote={votes.find(v=>v.game_key==="steam:"+detailGame.id)} onWishlist={g=>toggleWish(g)} wishlisted={wishlist.some(w=>Number(w.app_id)===Number(detailGame.id))} devices={devices} busy={busy}/>}</>}
 {user&&chat&&<Chat key={chat.kind+chat.id} user={user} channel={chat} onClose={()=>{setChat(null);setChatRevision(v=>v+1)}} onRead={()=>setChatRevision(v=>v+1)}/>}<p role="status" className="account-status">{message}</p></div><footer className="account-credit">Made by <span>Jayden Kim</span></footer></main>
}
