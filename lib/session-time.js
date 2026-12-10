// datetime-local inputs are interpreted in the browser's local time zone.
export function localDateTimeValue(date=new Date()){
 const pad=n=>String(n).padStart(2,"0");
 return date.getFullYear()+"-"+pad(date.getMonth()+1)+"-"+pad(date.getDate())+"T"+pad(date.getHours())+":"+pad(date.getMinutes());
}
export function sessionStart(mode,value,now=new Date()){
 if(mode==="now")return now.toISOString();
 if(!value)throw Error("Choose a date and time, or select Start now.");
 const selected=new Date(value);
 if(!Number.isFinite(selected.getTime()))throw Error("Choose a valid date and time.");
 if(selected.getTime()<now.getTime())throw Error("That time has passed. Choose a future time or select Start now.");
 return selected.toISOString();
}
