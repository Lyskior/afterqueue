"use client";
import GameCover from "./game-cover.js";
export default function Wishlist({items,onDetails,onRemove,busy}){
 return <section><div className="kicker">COLLECTION / WISHLIST</div><h2>Games you want to play</h2><p>Add games from any game details dialog. Your accepted party members can see wishlist games in their decision rooms.</p>{!items.length?<p>No games saved yet.</p>:<div className="account-covers">{items.map(g=><article key={g.app_id}><GameCover id={g.app_id} name={g.name}/><b>{g.name}</b><button onClick={()=>onDetails({id:Number(g.app_id),name:g.name})}>Details</button><button disabled={busy} onClick={()=>onRemove(Number(g.app_id))}>Remove</button></article>)}</div>}</section>
}
