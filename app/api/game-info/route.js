import {NextResponse} from "next/server";
import {steamAPI} from "../../../lib/steam-api.js";
import {igdbConfigured,lookupSteamGame} from "../../../lib/igdb.js";
export async function GET(req){
 const id=new URL(req.url).searchParams.get("id");
 if(!/^\d{1,10}$/.test(id||""))return NextResponse.json({error:"Invalid Steam App ID"},{status:400});
 const [players,igdb]=await Promise.allSettled([steamAPI("/ISteamUserStats/GetNumberOfCurrentPlayers/v1/",{appid:id},false),igdbConfigured()?lookupSteamGame(id):Promise.resolve(null)]);
 const count=players.status==="fulfilled"&&players.value.response?.result===1?players.value.response.player_count:null;
 return NextResponse.json({players:Number.isFinite(count)?count:null,metadata:igdb.status==="fulfilled"?igdb.value:null,igdbStatus:igdb.status==="rejected"?"unavailable":!igdbConfigured()?"not configured":igdb.value?"matched":"no match",checkedAt:new Date().toISOString()});
}
