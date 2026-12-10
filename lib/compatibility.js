// Conservative comparison of explicitly labeled minimum RAM/storage values.
export function minimumRequirements(html){
 const s=String(html||"").replace(/<\/?(?:li|p|br|div)[^>]*>/gi,"\n").replace(/<[^>]*>/g,"").replace(/&nbsp;/gi," ");
 const take=(label)=>{const match=s.match(new RegExp("(?:^|\\n)\\s*(?:"+label+")\\s*:\\s*(\\d+(?:\\.\\d+)?)\\s*(GB|MB|TB)\\b","i"));if(!match)return null;return Number(match[1])*(match[2].toUpperCase()==="TB"?1024:match[2].toUpperCase()==="MB"?1/1024:1)};
 return {ram:take("memory|ram"),storage:take("storage|hard drive|hard disk space|hdd space")};
}
export function deviceFit(game,device){
 const p=String(device.platform||"").toLowerCase();
 const supported=["windows","mac","linux"].includes(p)&&Array.isArray(game.platforms)&&game.platforms.length?game.platforms.includes(p):null;
 const req=p==="windows"?minimumRequirements(game.requirements?.minimum):{ram:null,storage:null};
 const enough=(value,min)=>value==null||min==null?null:Number(value)>=min;
 return {supported,ram:enough(device.ram_gb,req.ram),storage:enough(device.free_storage_gb,req.storage),req};
}
