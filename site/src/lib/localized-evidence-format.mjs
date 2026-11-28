// Presentation only. Preserve the recorded calendar day, never local-zone drift.
export function formatRecordedDate(value,locale){
 if(typeof value!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(value))return null;
 const time=Date.parse(value+'T00:00:00Z');
 if(!Number.isFinite(time)||new Date(time).toISOString().slice(0,10)!==value)return null;
 try{return new Intl.DateTimeFormat(locale,{year:'numeric',month:'short',day:'numeric',timeZone:'UTC',calendar:'gregory'}).format(time);}
 catch{return null;}
}
