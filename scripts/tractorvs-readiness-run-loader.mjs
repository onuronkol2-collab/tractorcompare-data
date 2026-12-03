// Only independent read-only GETs are batched. Keep the same evidence order,
 // completed-run cache, limits and fail-closed caller; never parallelize writes.
export async function loadAdvisoryRuns(ids,cache,fetchRun){
 if(!Array.isArray(ids)||ids.length>80||new Set(ids).size!==ids.length||
   ids.some(id=>!Number.isSafeInteger(id)||id<1)||!(cache instanceof Map)||typeof fetchRun!=="function")throw Error("Invalid advisory run inventory");
 const pending=ids.filter(id=>cache.get(id)?.status!=="completed");
 for(let i=0;i<pending.length;i+=4){
  const batch=pending.slice(i,i+4);
  const rows=await Promise.all(batch.map(async id=>{
   const row=await fetchRun(id);
   if(!row||row.id!==id)throw Error("Advisory run ID mismatch");
   return row;
  }));
  for(let j=0;j<batch.length;j++)cache.set(batch[j],rows[j]);
 }
 return ids.map(id=>cache.get(id));
}
