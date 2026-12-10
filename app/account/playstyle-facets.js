import {playstyleFacets} from "../../lib/gaming-dimensions.js";
export default function PlaystyleFacets({library,catalog,votes}){
 const facets=playstyleFacets(library,catalog,votes);
 return <div className="profile-intelligence"><div className="kicker">02 / PLAYSTYLE DECODED</div><h4>How you like to play</h4><div className="facet-grid">{facets.map((f,i)=><div className="facet-card" key={f.name}><span className="facet-index">0{i+1} /</span><small>{f.name}</small><strong>{f.options[0]?.label||"Not enough evidence"}</strong>{f.options.length>0&&<><p>Signals from {f.options[0].evidence.join(", ")}</p>{f.options.slice(1,3).map(o=><small key={o.label}>{o.label} · {o.evidence.join(", ")}</small>)}</>}</div>)}</div><small>Heuristics based on matching game tags, recorded playtime and favorites. A missing tag is not proof you dislike a style.</small></div>
}
