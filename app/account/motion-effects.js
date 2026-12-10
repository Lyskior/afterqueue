"use client";
import {useEffect,useLayoutEffect,useRef,useState} from "react";
const reduce=()=>window.matchMedia("(prefers-reduced-motion: reduce)").matches;
export function MotionNav({items,view,onNavigate}){
 const navRef=useRef(null),[marker,setMarker]=useState(null);
 useLayoutEffect(()=>{
  const root=navRef.current;if(!root)return;
  function measure(){const b=root.querySelector('[aria-current="page"]');if(!b)return;const next={x:b.offsetLeft,y:b.offsetTop,w:b.offsetWidth,h:b.offsetHeight};setMarker(old=>old&&Object.keys(next).every(k=>old[k]===next[k])?old:next)}
  measure();const b=root.querySelector('[aria-current="page"]');if(b&&root.scrollWidth>root.clientWidth){const left=b.offsetLeft,right=left+b.offsetWidth;if(left<root.scrollLeft)root.scrollLeft=Math.max(0,left-8);else if(right>root.scrollLeft+root.clientWidth)root.scrollLeft=right-root.clientWidth+8}
  const observer=typeof ResizeObserver!=="undefined"?new ResizeObserver(measure):null;observer?.observe(root);for(const el of root.querySelectorAll("button"))observer?.observe(el);window.addEventListener("resize",measure);
  return()=>{observer?.disconnect();window.removeEventListener("resize",measure)}
 },[view,items.length]);
 return <nav ref={navRef} className="account-nav motion-nav" aria-label="AfterQueue pages">
 {marker&&<span aria-hidden="true" className="nav-tracker" style={{width:marker.w,height:marker.h,transform:"translate3d("+marker.x+"px,"+marker.y+"px,0)"}}><i/><b/></span>}
 {items.map(([id,label],index)=><button key={id} aria-current={view===id?"page":undefined} className={view===id?"active":""} onClick={()=>onNavigate(id)}><span className="nav-index" aria-hidden="true">{String(index+1).padStart(2,"0")}</span><span>{label}</span></button>)}
 </nav>
}
export function MenuSweep({view,items}){
 const previous=useRef(view),serial=useRef(0),[effect,setEffect]=useState(null);
 useEffect(()=>{const before=previous.current;previous.current=view;if(before===view||reduce())return;const a=items.findIndex(([id])=>id===before),b=items.findIndex(([id])=>id===view);setEffect({id:++serial.current,direction:b<a?"back":"forward",label:items[b]?.[1]||"AfterQueue",index:b+1})},[view]);
 if(!effect)return null;
 return <div key={effect.id} aria-hidden="true" className={"menu-sweep "+effect.direction} onAnimationEnd={e=>{if(e.target===e.currentTarget)setEffect(old=>old?.id===effect.id?null:old)}}><div className="sweep-traces"/><div className="sweep-shutter a"/><div className="sweep-shutter b"/><div className="sweep-line"/><div className="sweep-tag"><small>AFTERQUEUE / {String(effect.index).padStart(2,"0")}</small><strong>{effect.label}</strong><span>CHANNEL SWITCH</span></div></div>
}
export function useClickMotion(){
 const [bursts,setBursts]=useState([]),serial=useRef(0);
 function onClickCapture(event){
  if(reduce())return;
  const button=event.target?.closest?.("button, a.account-brand");if(!button||button.disabled||button.getAttribute("aria-disabled")==="true")return;
  // Animate the clicked control directly, including native-dialog controls.
  if(typeof button.animate==="function"){button.getAnimations?.().filter(a=>a.id==="aq-click").forEach(a=>a.cancel());const a=button.animate([{filter:"brightness(1)",scale:"1"},{filter:"brightness(1.24)",scale:".975",offset:.22},{filter:"brightness(1.06)",scale:"1.015",offset:.65},{filter:"brightness(1)",scale:"1"}],{duration:320,easing:"ease-out"});a.id="aq-click"}
  if(button.closest("dialog"))return;
  const box=button.getBoundingClientRect(),x=event.detail===0?box.left+box.width/2:event.clientX,y=event.detail===0?box.top+box.height/2:event.clientY,id=++serial.current;
  setBursts(old=>[...old.slice(-3),{id,x,y}]);
 }
 function remove(id){setBursts(old=>old.filter(b=>b.id!==id))}
 const layer=<div className="click-fx-layer" aria-hidden="true">{bursts.map(b=><div key={b.id} className="click-fx" style={{left:b.x,top:b.y}} onAnimationEnd={e=>{if(e.target===e.currentTarget)remove(b.id)}}><i className="click-ring"/><i className="click-ring second"/>{Array.from({length:6},(_,i)=><span key={i} style={{"--ray-angle":i*60+"deg","--ray-distance":(26+i%3*7)+"px"}}/>)}</div>)}</div>;
 return {onClickCapture,layer};
}
