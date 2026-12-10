// Decorative vector artwork. No images, dependencies, or external requests.
export function QueueMark(){return <svg className="queue-mark" viewBox="0 0 40 40" fill="none" aria-hidden="true"><path d="M4 9H27L36 18V27H13L4 18Z" stroke="currentColor" strokeWidth="2"/><path d="M11 13H23L29 19V23H17L11 17Z" stroke="currentColor" strokeWidth="2"/><path d="M23 28L33 37H39L28 27" fill="#ff9b50"/><path d="M4 30H11M4 34H17" stroke="#6aafff" strokeWidth="1.5"/></svg>}
export function SignalGraphic({variant="hero"}){
 const profile=variant==="profile";
 return <svg className={"signal-graphic signal-"+variant} viewBox="0 0 440 320" fill="none" aria-hidden="true" focusable="false" preserveAspectRatio="xMidYMid meet">
 <g stroke="#76b2f9" strokeWidth=".7" opacity=".26">
 {Array.from({length:7},(_,i)=><path key={"h"+i} d={"M"+(80+i*19)+" 300L"+(295+i*19)+" 16"}/>)}
 {Array.from({length:6},(_,i)=><path key={"v"+i} d={"M"+(38+i*42)+" 40L"+(225+i*42)+" 300"}/>)}
 </g>
 <g className="signal-orbit" transform="translate(262 153)">
 <circle r="112" stroke="#7ab7ff" strokeWidth=".8" strokeDasharray="2 8" opacity=".55"/><circle r="95" stroke="#79b8ff" strokeWidth="1" opacity=".55"/>
 <path d="M-85 -42A95 95 0 0 1 54 -78M91 28A95 95 0 0 1 -62 72" stroke="#ff9b50" strokeWidth="2"/>
 <circle r="70" stroke="#7ab7ff" strokeWidth=".6" strokeDasharray="22 5 2 5" opacity=".65"/>
 {Array.from({length:36},(_,i)=><path key={i} d="M0 -100V-105" transform={"rotate("+i*10+")"} stroke={i%6===0?"#ff9b50":"#7ab7ff"} opacity={i%6===0?".9":".35"}/>)}
 </g>
 <path d="M17 72H91L116 97H161M38 244H105L135 214H172M346 64L373 37H424M356 235L384 263H424" stroke="#6aafff" strokeWidth="1" opacity=".7"/>
 <path d="M17 72H48M397 37H424M38 244H64" stroke="#ff9b50" strokeWidth="2"/>
 <g transform="translate(262 153)" strokeLinejoin="bevel">
 {profile?<><path d="M0 -49L47 -16L29 42H-29L-47 -16Z" stroke="#6aafff" strokeWidth="1.5"/><path d="M0 -34L32 -10L20 29H-20L-32 -10Z" stroke="#ff9b50" strokeWidth="1.5"/><path d="M0 -49V0L47 -16M0 0L29 42M0 0L-29 42M0 0L-47 -16" stroke="#6aafff" opacity=".55"/><circle r="4" fill="#ff9b50"/></>:<><path d="M-48 -28H24L48 -4V29H-25L-48 5Z" stroke="#6aafff" strokeWidth="1.5"/><path d="M-32 -17H14L31 0V16H-16L-32 0Z" stroke="#ff9b50" strokeWidth="2"/><path d="M15 28L44 54H57L28 28" fill="#ff9b50" opacity=".9"/></>}
 </g>
 <g fill="#ff9b50"><circle cx="116" cy="97" r="2"/><circle cx="135" cy="214" r="2"/><circle cx="373" cy="37" r="2"/></g>
 <g fontFamily="monospace" fontSize="9" letterSpacing="1.5" fill="#90baf0" opacity=".8"><text x="18" y="62">AQ / {profile?"DNA":"SIGNAL"}</text><text x="345" y="284">AFTERQUEUE</text></g>
 <g stroke="#ff9b50" strokeWidth="1.5"><path d="M12 14H35M12 14V37M429 306H406M429 306V283"/></g>
 </svg>
}
