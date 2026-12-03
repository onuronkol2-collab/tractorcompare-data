import test from "node:test";
import assert from "node:assert/strict";
import {readOverview,dailyOverview,monthTasks,calendarCSV} from "../src/lib/farm-overview.mjs";
import {SECTIONS} from "../src/lib/farm-backup.mjs";
const today="2026-12-01",job={id:"a",date:today,kind:"plough",area:2,fuel:10,hours:1};
const task={id:"t",kind:"task",title:"Synthetic task",due:today,done:false};
test("daily summary is independent and missing sections stay unknown",()=>{
 const storage=new Map([[SECTIONS.field.key,JSON.stringify([job])],[SECTIONS.planner.key,JSON.stringify([task,{...task,id:"old",due:"2026-11-30"},{...task,id:"done",done:true}])],[SECTIONS.machines.key,"{"]]);
 const rows=readOverview({getItem:k=>storage.get(k)??null});
 assert.deepEqual(dailyOverview(rows,today),[1,1,null,null,1,2,10,1,0]);
 assert.deepEqual(monthTasks(rows.planner,"2026-12").map(x=>x.id),["done","t"]);
 assert.equal(storage.get(SECTIONS.machines.key),"{");
});
test("empty storage differs from corrupt storage and month validation is strict",()=>{
 const rows=readOverview({getItem:()=>null});
 assert.deepEqual(dailyOverview(rows,today),[0,0,0,0,0,0,0,0,0]);
 assert.equal(monthTasks(null,"2026-12"),null);
 assert.throws(()=>monthTasks([],"2026-13"));
});

test("calendar filters remain scoped to the selected month and status",()=>{
 const rows=[task,{...task,id:"m",kind:"maintenance",done:true},{...task,id:"next",due:"2027-01-01"}];
 assert.deepEqual(monthTasks(rows,"2026-12","task","open"),[task]);
 assert.deepEqual(monthTasks(rows,"2026-12","maintenance","completed"),[rows[1]]);
 assert.deepEqual(monthTasks(rows,"2026-12","maintenance","open"),[]);
 assert.equal(monthTasks(null,"2026-12"),null);
 assert.throws(()=>monthTasks(rows,"2026-12","unknown"));
 assert.throws(()=>monthTasks(rows,"2026-12","","all"));
});
test("calendar CSV is bounded, formula-safe, and omits private machine identifiers",()=>{
 const csv=calendarCSV([{...task,title:"=1+1",machineId:"machine-private"}]);
 assert.match(csv,/"'=1\+1"/);assert.match(csv,/"false"/);assert.doesNotMatch(csv,/machine-private/);
 assert.throws(()=>calendarCSV([task,task]));
});


test("daily task summary preserves zero and unknown separately and excludes completed tasks",()=>{
 const rows={field:[],machines:[],planner:[task,{...task,id:"done",done:true},{...task,id:"old",due:"2026-11-30"},{...task,id:"future",due:"2026-12-02"}],accounts:[]};
 assert.deepEqual(dailyOverview(rows,today),[1,1,0,0,0,0,0,0,0]);
 assert.deepEqual(dailyOverview({...rows,planner:[]},today).slice(0,2),[0,0]);
 assert.deepEqual(dailyOverview({...rows,planner:null},today).slice(0,2),[null,null]);
});
