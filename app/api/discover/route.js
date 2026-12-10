import {NextResponse} from "next/server";
import {queryIGDB,igdbConfigured} from "../../../lib/igdb.js";
import {uniqueRecommendations} from "../../../lib/discovery.js";
export async function GET(req){
 const ids=[...new Set((new URL(req.url).searchParams.get("ids")||"").split(",").filter(x=>/^\d{1,10}$/.test(x)))].slice(0,3);
 if(!ids.length)return NextResponse.json({games:[]});
 if(!igdbConfigured())return NextResponse.json({error:"IGDB is not configured."},{status:503});
 try{
 const refs=await queryIGDB("external_games","fields game.similar_games; where external_game_source = 1 & uid = ("+ids.map(x=>'"'+x+'"').join(",")+"); limit 20;");
 const related=[...new Set(refs.flatMap(x=>x.game?.similar_games||[]).filter(Number.isSafeInteger))].slice(0,50);
 if(!related.length)return NextResponse.json({games:[]});
 const rows=await queryIGDB("external_games","fields uid,game.name,game.id,game.cover.image_id; where external_game_source = 1 & game = ("+related.join(",")+"); limit 100;");
 const seen=new Set(ids.map(Number));
 const games=rows.flatMap(x=>{const id=Number(x.uid);if(!/^\d{1,10}$/.test(x.uid||"")||!Number.isSafeInteger(id)||id<=0||seen.has(id)||!x.game?.name)return [];seen.add(id);return [{id,name:x.game.name,igdbId:x.game.id,cover:/^[a-zA-Z0-9_]+$/.test(x.game.cover?.image_id||"")?"https://images.igdb.com/igdb/image/upload/t_cover_big/"+x.game.cover.image_id+".jpg":null}]});
 return NextResponse.json({games:uniqueRecommendations(games,ids).slice(0,24)});
 }catch{return NextResponse.json({error:"IGDB discovery is currently unavailable. Check your integration status in My library."},{status:502})}
}
