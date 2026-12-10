// Read only browser-exposed capabilities after a user clicks Detect.
export function browserPlatform(nav){
 const ua=String(nav.userAgent||""),p=String(nav.userAgentData?.platform||nav.platform||"");
 if(/iPhone|iPad|iPod|Android|CrOS/i.test(ua+" "+p)||(/Mac/i.test(p)&&nav.maxTouchPoints>1))return null;
 if(/Win/i.test(p))return "Windows";
 if(/Mac/i.test(p))return "Mac";
 if(/Linux/i.test(p))return "Linux";
 return null;
}
export function detectDevice(nav=globalThis.navigator,doc=globalThis.document){
 if(!nav)return null;
 const platform=browserPlatform(nav);
 const threads=Number.isInteger(nav.hardwareConcurrency)&&nav.hardwareConcurrency>0?nav.hardwareConcurrency:null;
 const approx=typeof nav.deviceMemory==="number"&&Number.isFinite(nav.deviceMemory)&&nav.deviceMemory>0?nav.deviceMemory:null;
 let gpu=null;
 try{const canvas=doc?.createElement("canvas");const gl=canvas?.getContext("webgl")||canvas?.getContext("experimental-webgl");if(gl){const ext=gl.getExtension("WEBGL_debug_renderer_info");if(ext){const value=gl.getParameter(ext.UNMASKED_RENDERER_WEBGL);if(typeof value==="string"&&value.trim())gpu=value.slice(0,240)}gl.getExtension("WEBGL_lose_context")?.loseContext()}}catch{}
 return {id:"current-browser",name:"Current device",platform,threads,ram_estimate_gb:approx,gpu,cpu:null,ram_gb:null,free_storage_gb:null};
}
