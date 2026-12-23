import {test} from "node:test";
import assert from "node:assert/strict";
import {muscleBaseline} from "../lib/muscle-baseline.ts";

const end="2027-01-07";
const press=(date,sets,id=date,title="Flat DB bench press")=>({
 id,date,kind:"workout",title,value:null,details:{sets,loggedAt:"2027-01-08T00:00:00Z"}
});
const history=["2026-12-31","2026-12-24","2026-12-17","2026-12-04"].map((date,i)=>press(date,2*i+2));
const score=(...rows)=>muscleBaseline(rows,end).muscles;

test("Brisbane dates across New Year exclude current seven days and day minus 35",()=>{
 const result=muscleBaseline([...history,press("2026-12-03",90),press("2027-01-01",3),press(end,7),press("2027-01-08",99)],end);
 assert.deepEqual(result.priorWeekEnds,["2026-12-31","2026-12-24","2026-12-17","2026-12-10"]);
 const {chest,triceps}=result.muscles;
 assert.deepEqual(chest.weeklyPoints,[2,4,6,8]);
 assert.equal(chest.baseline,5);
 assert.equal(chest.currentPoints,10);
 assert.equal(chest.changePercent,100);
 assert.equal(triceps.baseline,2.5);
 assert.equal(triceps.currentPoints,5);
 assert.equal(triceps.changePercent,100);
});
test("sparse weeks, duplicate IDs and completed plans cannot fill a missing week",()=>{
 const s=score(...history.slice(1),history[1],{...history[0],kind:"plan",details:{status:"completed",sets:9}},press(end,5)).chest;
 assert.equal(s.observedWeeks,3);
 assert.equal(s.sufficient,false);
 assert.equal(s.baseline,null);
 assert.equal(s.changePercent,null);
});
test("partial weeks block affected muscles and unassigned coverage blocks comparison",()=>{
 const partial=press(history[0].date,null,"extra");
 assert.equal(score(...history,partial).chest.observedWeeks,3);
 assert.equal(score(...history,{...partial,title:"Plank"}).chest.baseline,5);
 assert.equal(score(...history,{...partial,title:"Unknown"}).chest.baseline,null);
 const now=score(...history,press(end,3),press(end,null,"partial")).chest;
 assert.equal(now.baseline,5);
 assert.equal(now.changePercent,null);
});
test("zero and absent counts give no ratio or implicit decline",()=>{
 const s=score(...history,press(end,2,"legs","Leg press"));
 assert.equal(s.quads.observedWeeks,0);
 assert.equal(s.quads.baseline,null);
 assert.equal(s.quads.changePercent,null);
 assert.equal(s.chest.changePercent,null);
 assert.equal(score(...history,press(end,0)).chest.changePercent,null);
});
test("comparison uses points alone and preserves a signed decrease",()=>{
 const current=press(end,2);
 current.details.kg=999;
 assert.equal(score(...history,current).chest.changePercent,-60);
});
