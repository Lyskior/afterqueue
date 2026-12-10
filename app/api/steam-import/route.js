import {NextResponse} from "next/server";
import {authenticatedUser} from "../../../lib/server-auth.js";
import {resolveSteamProfile,ownedGames,steamConfigured,steamAvatar} from "../../../lib/steam-api.js";
export async function POST(req){
 if(!await authenticatedUser(req))return NextResponse.json({error:"Sign in first."},{status:401});
 if(!steamConfigured())return NextResponse.json({error:"STEAM_API_KEY is missing from Vercel."},{status:503});
 try{const {profile,avatarOnly}=await req.json();const id=await resolveSteamProfile(profile);if(avatarOnly){const avatar=await steamAvatar(id);if(!avatar)return NextResponse.json({error:"Steam did not return a profile picture."},{status:404});return NextResponse.json({steamId:id,avatar,games:[]})}const [games,avatar]=await Promise.all([ownedGames(id),steamAvatar(id).catch(()=>null)]);return NextResponse.json({steamId:id,games,avatar})}catch(e){return NextResponse.json({error:e instanceof Error?e.message:"Steam import failed"},{status:400})}
}
