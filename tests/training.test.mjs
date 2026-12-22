import {test} from "node:test";
import assert from "node:assert/strict";
import {plannedWorkouts} from "../lib/training.ts";

test("Training separates dated workout plans from logs across Brisbane midnight",()=>{
 const date="2028-02-29";
 const plan={kind:"plan",date,details:{category:"training",status:"planned",startTime:"06:00"}};
 const next={...plan,date:"2028-03-01",details:{...plan.details,status:"scheduled"}};
 const log={kind:"workout",date,details:{sets:3}};
 const records=[plan,next,log,...[{status:"cancelled"},{status:"completed"},{superseded:true},
  {category:"training_goal"},{category:"activity"}].map(change=>({...plan,details:{...plan.details,...change}}))];
 const before=new Date("2028-02-29T13:59:59Z");
 assert.deepEqual(plannedWorkouts(records,date,before),[plan]);
 assert.deepEqual(plannedWorkouts(records,next.date,before),[next]);
 assert.deepEqual(plannedWorkouts(records,date,new Date("2028-02-29T14:00:00Z")),[]);
 assert.deepEqual(records.filter(r=>r.kind==="workout"),[log]);
});

import {plannedCoverage} from "../lib/training.ts";
test("planned outlines use structured targets only and disappear at Brisbane midnight",()=>{
 const date="2028-02-29",now=new Date("2028-02-29T13:59:59Z");
 const plan={date,kind:"plan",title:"Chest",details:{category:"training",status:"planned"}};
 const mapped={...plan,details:{...plan.details,muscles:["back"],exercises:[{muscles:["back","core"]}]}};
 const rows=[mapped,{...mapped,kind:"workout",details:{muscles:["chest"]}}];
 assert.deepEqual(plannedCoverage(rows,date,now),{targets:new Set(["back","core"]),unknown:false});
 assert.deepEqual(plannedCoverage([plan],date,now),{targets:new Set(),unknown:true});
 assert.deepEqual(plannedCoverage(rows,date,new Date("2028-02-29T14:00Z")),{targets:new Set(),unknown:false});
 assert.equal(plannedCoverage(rows,date,new Date("2028-02-28T00:00Z")).targets.size,2);
});

import {exerciseGroups,exerciseTime} from "../lib/training.ts";
const log=(id,details={},value=null)=>({id,kind:"workout",date:"2028-03-01",details,value,updated:"2028-03-01T14:00Z"});
test("Training prefers actual time, estimates across midnight, ignores edit timestamps",()=>{
 const loggedAt="2028-02-29T14:05:00Z";
 assert.equal(exerciseTime(log("a",{loggedAt,startTime:"09:30"},20)).label,"09:30");
 assert.equal(exerciseTime(log("b",{loggedAt},10)).label,"≈ 2028-02-29 · 23:55");
 assert.equal(exerciseTime(log("c",{loggedAt,estimated:true},10)).label,"Logged 00:05");
 for(const details of [{},{loggedAt,loggedAtSource:"Existing database save times"},{loggedAt:"2028-03-01T10:00"},{startTime:"06:00",startTimeSource:"planned"}])
  assert.equal(exerciseTime(log("d",details)).label,"Time unknown");
});
test("linked exercises stay together, ties are stable and duplicates appear once",()=>{
 const session=ids=>({kind:"plan",title:"Session",details:{status:"completed",workoutIds:ids}});
 const rows=[log("x"),log("a",{startTime:"08:00"}),log("b",{startTime:"07:00"}),log("c",{startTime:"07:00"}),log("x"),log("y")];
 const groups=exerciseGroups(rows,[session(["b","a","b"]),session(["a","missing"])]);
 assert.deepEqual(groups.map(g=>g.rows.map(r=>r.id)),[["b","a"],["c"],["x"],["y"]]);
});
