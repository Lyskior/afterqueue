// Server-side only. Never expose credentials or bearer tokens in responses.
let token=null,expires=0,pending=null;
export const igdbConfigured=()=>Boolean(process.env.IGDB_CLIENT_ID&&process.env.IGDB_CLIENT_SECRET);
async function accessToken(){
 if(!igdbConfigured())throw Error("IGDB not configured");
 if(token&&Date.now()<expires)return token;
 if(!pending)pending=(async()=>{
  const r=await fetch("https://id.twitch.tv/oauth2/token",{method:"POST",body:new URLSearchParams({client_id:process.env.IGDB_CLIENT_ID,client_secret:process.env.IGDB_CLIENT_SECRET,grant_type:"client_credentials"}),cache:"no-store",signal:AbortSignal.timeout(8000)});
  if(!r.ok)throw Error("Twitch authentication failed ("+r.status+")");
  const d=await r.json();if(!d.access_token)throw Error("Twitch returned no token");token=d.access_token;expires=Date.now()+Math.max(0,(Number(d.expires_in)-60)*1000);return token;
 })().finally(()=>{pending=null});
 return pending;
}
export async function queryIGDB(endpoint,body){
 const access=await accessToken();
 const r=await fetch("https://api.igdb.com/v4/"+endpoint,{method:"POST",headers:{"Client-ID":process.env.IGDB_CLIENT_ID,Authorization:"Bearer "+access,"Content-Type":"text/plain",Accept:"application/json"},body,signal:AbortSignal.timeout(8000),next:{revalidate:86400}});
 if(!r.ok){if(r.status===401){token=null;expires=0}throw Error("IGDB returned "+r.status)}
 const data=await r.json();if(!Array.isArray(data))throw Error("Unexpected IGDB response");return data;
}
const names=arr=>(arr||[]).map(x=>x?.name).filter(x=>typeof x==="string");
export async function lookupSteamGame(id){
 if(!/^\d{1,10}$/.test(String(id)))throw Error("Invalid app ID");
 const rows=await queryIGDB("external_games",'fields game.id,game.name,game.summary,game.genres.name,game.themes.name,game.game_modes.name,game.player_perspectives.name,game.keywords.name,game.platforms.name,game.multiplayer_modes.platform,game.multiplayer_modes.onlinemax,game.multiplayer_modes.onlinecoopmax,game.multiplayer_modes.offlinemax,game.multiplayer_modes.offlinecoopmax,game.videos.name,game.videos.video_id,game.url; where external_game_source = 1 & uid = "'+id+'"; limit 10;');
 const row=rows.find(r=>r.game?.name);if(!row)return null;
 const g=row.game;
 const normalizedModes=names(g.game_modes).map(n=>({"Co-operative":"Co-op","Single player":"Single-player","Multiplayer":"Multiplayer","Massively Multiplayer Online (MMO)":"Massively Multiplayer"}[n]||n));
 return {igdbId:g.id,igdbName:g.name,igdbUrl:g.url||null,igdbTags:[...new Set([...names(g.genres),...names(g.themes),...normalizedModes,...names(g.player_perspectives),...names(g.keywords).slice(0,12)])],igdbPlatforms:names(g.platforms),multiplayerModes:(g.multiplayer_modes||[]).map(m=>({platform:m.platform??null,onlineMax:m.onlinemax??null,onlineCoopMax:m.onlinecoopmax??null,offlineMax:m.offlinemax??null,offlineCoopMax:m.offlinecoopmax??null})),videos:(g.videos||[]).filter(v=>/^[A-Za-z0-9_-]{11}$/.test(v.video_id||"")).slice(0,5).map(v=>({name:v.name||"Game video",id:v.video_id})),summary:g.summary||""};
}
export async function searchSteamViaIGDB(query){
 const escaped=JSON.stringify(query);
 const rows=await queryIGDB("games","search "+escaped+"; fields name,external_games.uid,external_games.external_game_source; limit 25;");
 const seen=new Set();
 return rows.flatMap(g=>(g.external_games||[]).filter(e=>Number(e.external_game_source)===1&&/^\d{1,10}$/.test(e.uid||"")).flatMap(e=>{const id=Number(e.uid);if(seen.has(id)||!g.name)return [];seen.add(id);return [{id,name:g.name,header:"https://cdn.cloudflare.steamstatic.com/steam/apps/"+id+"/header.jpg",tags:[]}]})).slice(0,20);
}
