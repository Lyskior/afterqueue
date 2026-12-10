export const steamConfigured=()=>Boolean(process.env.STEAM_API_KEY);
export async function steamAPI(path,params={},keyed=true){
 if(keyed&&!steamConfigured())throw Error("Steam API key is not configured");
 const url=new URL(path,"https://api.steampowered.com");
 if(keyed)url.searchParams.set("key",process.env.STEAM_API_KEY);
 for(const [k,v] of Object.entries(params))url.searchParams.set(k,String(v));
 // Never log the request URL, which contains the API key.
 let r;try{r=await fetch(url,{cache:"no-store",signal:AbortSignal.timeout(8000)})}catch{throw Error("Steam API unavailable")}
 if(!r.ok)throw Error("Steam API returned "+r.status);
 return r.json();
}
export async function resolveSteamProfile(input){
 const value=String(input||"").trim();
 if(/^7656\d{13}$/.test(value))return value;
 const url=value.match(/^https?:\/\/steamcommunity\.com\/(profiles|id)\/([A-Za-z0-9_-]{1,64})\/?(?:\?.*)?$/i);
 if(!url)throw Error("Enter a SteamID64 or a steamcommunity.com/id/ or /profiles/ URL.");
 if(url[1].toLowerCase()==="profiles"){if(!/^7656\d{13}$/.test(url[2]))throw Error("Invalid SteamID64");return url[2]}
 const result=await steamAPI("/ISteamUser/ResolveVanityURL/v1/",{vanityurl:url[2]});
 if(result.response?.success!==1||!/^7656\d{13}$/.test(result.response.steamid||""))throw Error("Steam profile could not be resolved");
 return result.response.steamid;
}
export async function ownedGames(id){
 const d=await steamAPI("/IPlayerService/GetOwnedGames/v1/",{steamid:id,include_appinfo:1,include_played_free_games:1});
 const r=d.response;
 if(!r||(!Array.isArray(r.games)&&r.game_count!==0))throw Error("Steam did not expose this library. Set Profile and Game details to Public, then try again.");
 return (r.games||[]).filter(g=>Number.isInteger(g.appid)&&g.appid>0&&typeof g.name==="string").map(g=>({id:g.appid,name:g.name,hours:Math.max(0,Number(g.playtime_forever)||0)/60}));
}

export async function steamAvatar(id){
 const d=await steamAPI("/ISteamUser/GetPlayerSummaries/v2/",{steamids:id});
 const url=d.response?.players?.find(p=>p.steamid===id)?.avatarfull;
 return typeof url==="string"&&/^https:\/\/avatars\.(?:(?:akamai|fastly|cloudflare)\.)?steamstatic\.com\/[a-zA-Z0-9_./-]+$/.test(url)?url:null;
}
