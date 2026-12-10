import {NextResponse} from "next/server";
import {authenticatedUser} from "../../../lib/server-auth.js";
import {steamAPI,steamConfigured} from "../../../lib/steam-api.js";
import {igdbConfigured,queryIGDB} from "../../../lib/igdb.js";
export async function GET(req){
 if(!await authenticatedUser(req))return NextResponse.json({error:"Sign in first."},{status:401});
 const check=async(configured,fn)=>{if(!configured)return "not configured";try{await fn();return "connected"}catch{return "request failed"}};
 const [steam,igdb]=await Promise.all([check(steamConfigured(),()=>steamAPI("/ISteamUser/GetPlayerSummaries/v2/",{steamids:"76561197960287930"})),check(igdbConfigured(),()=>queryIGDB("games","fields id,name; limit 1;"))]);
 return NextResponse.json({steam,igdb});
}
