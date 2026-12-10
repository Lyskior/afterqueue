// Deterministic coordinates keep server and client markup identical.
export default function AmbientParticles(){
 return <div className="ambient-particles" aria-hidden="true">
  <div className="ambient-orb ambient-orb-blush"/><div className="ambient-orb ambient-orb-denim"/>
  {Array.from({length:44},(_,i)=><i key={i} className={i%7===0?"ambient-spark":""} style={{left:((i*47+13)%100)+"%",top:((i*31+9)%100)+"%",animationDelay:-(i%13)*1.2+"s",animationDuration:7+(i%8)*1.5+"s",width:2+i%4,height:2+i%4,"--drift-x":(i%2?-1:1)*(18+(i%5)*13)+"px","--drift-y":-(35+(i%7)*12)+"px"}}/>)}
 </div>
}
