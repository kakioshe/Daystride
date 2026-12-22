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
