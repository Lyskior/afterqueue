export const titleKey=s=>String(s||"").normalize("NFKC").toLowerCase().replace(/[™®©]/g,"").replace(/[^\p{L}\p{N}]+/gu," ").trim();
export function uniqueRecommendations(rows,excludeIds=[],excludeNames=[]){
 const ids=new Set(excludeIds.map(Number)),names=new Set(excludeNames.map(titleKey).filter(Boolean)),igdb=new Set();
 return rows.filter(g=>{const name=titleKey(g.name);if(!name||!Number.isSafeInteger(g.id)||g.id<=0||ids.has(g.id)||names.has(name)||(g.igdbId&&igdb.has(g.igdbId)))return false;ids.add(g.id);names.add(name);if(g.igdbId)igdb.add(g.igdbId);return true});
}
