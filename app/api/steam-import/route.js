import {NextResponse} from "next/server";
import {authenticatedUser} from "../../../lib/server-auth.js";
import {resolveSteamProfile,ownedGames,steamConfigured} from "../../../lib/steam-api.js";
export async function POST(req){
 if(!await authenticatedUser(req))return NextResponse.json({error:"Sign in first."},{status:401});
 if(!steamConfigured())return NextResponse.json({error:"STEAM_API_KEY is missing from Vercel."},{status:503});
 try{const {profile}=await req.json();const id=await resolveSteamProfile(profile);const games=await ownedGames(id);return NextResponse.json({steamId:id,games})}catch(e){return NextResponse.json({error:e instanceof Error?e.message:"Steam import failed"},{status:400})}
}
