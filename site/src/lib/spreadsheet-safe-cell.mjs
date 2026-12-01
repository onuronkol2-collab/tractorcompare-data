// Quote all cells, preserve UTF-8 text, neutralize spreadsheet formulas including leading whitespace/control chars.
export const spreadsheetSafeCell=value=>{
 let s=String(value??'');
 if(/^[\s\p{Cc}\p{Cf}]*[=+\-@＝＋－＠]/u.test(s)||/^[\t\r\n]/.test(s))s="'"+s;
 return '"'+s.replaceAll('"','""')+'"';
};
