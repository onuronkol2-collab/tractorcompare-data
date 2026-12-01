/** Explicitly zoned REST/PostgreSQL evidence timestamp, not a publication date. */
export function verifiedTimestamp(value,now=Date.now()){
 if(typeof value!=="string"||!Number.isFinite(now))return null;
 const parts=/^(\d{4}-\d{2}-\d{2})(T| )((?:[01]\d|2[0-3]):[0-5]\d:[0-5]\d(?:\.\d{1,9})?)(Z|[+-](?:[01]\d|2[0-3])(?::[0-5]\d)?)$/.exec(value);
 if(!parts||parts[0]!==value)return null;
 const [,day,separator,clock,zone]=parts;
 if(zone.length===3&&separator!==" ")return null;
 const calendar=Date.parse(day+"T12:00:00Z");
 if(!Number.isFinite(calendar)||day.startsWith("0000-")||new Date(calendar).toISOString().slice(0,10)!==day)return null;
 const utc=Date.parse(day+"T"+clock+(zone.length===3?zone+":00":zone));
 return Number.isFinite(utc)&&utc<=now?utc:null;
}
