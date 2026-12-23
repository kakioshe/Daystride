import {test} from "node:test";
import assert from "node:assert/strict";
import {rollingMusclePoints} from "../lib/muscle-points.ts";

const end="2027-01-03";
const row=(id,title,sets,extra={},date=end)=>({id,kind:"workout",title,date,value:30,details:{sets,...extra}});
const score=(...rows)=>rollingMusclePoints(rows,end);
test("primary sets give one point and secondary sets half regardless of kg or reps",()=>{
 const press=kg=>row("a","Flat DB bench press",3,{kg,reps:kg});
 const a=score(press(2));
 assert.deepEqual(a,score(press(120)));
 assert.deepEqual(a.muscles.chest,{directSets:3,secondarySets:0,points:3});
 assert.deepEqual(a.muscles.triceps,{directSets:0,secondarySets:3,points:1.5});
 assert.equal(score(row("b","Custom",{},{exerciseId:"lat-pulldown"})).muscles.back,undefined);
 assert.equal(score(row("b","Custom",3,{exerciseId:"lat-pulldown"})).muscles.biceps.points,1.5);
});
test("completed grouping plans and duplicate workout IDs add no sets",()=>{
 const a=row("a","DB RDL",3),b=row("b","Goblet squat",2);
 const plan={...row("p","Goblet squat",9,{status:"completed",workoutIds:["a","a","b"]}),kind:"plan"};
 assert.deepEqual(score(a,b,a,plan,{...plan,id:"q"}),score(a,b));
 assert.equal(score(a,b).muscles.glutes.points,5);
 assert.equal(score(a,b).scoredDays,1);
});
test("unknown exercises and missing or ambiguous counts preserve coverage without points",()=>{
 const data=score(row("a","Unlisted",4,{muscles:["back"]}),row("b","Plank",null,{durationSeconds:[30,30]}),
  row("c","Leg press","3"),row("d","Chest press",1.5),row("e","Plank",2,{exercises:[{},{}]}));
 assert.deepEqual(data.muscles,{});
 assert.equal(data.unscoredWorkouts,5);
 assert.ok(data.coverageOnly.includes("core")&&data.coverageOnly.includes("back"));
 assert.equal(data.scoredDays,0);
});
test("non-strength and unfinished records are excluded",()=>{
 const a=row("a","Leg press",3);
 assert.deepEqual(score({...a,kind:"plan"},row("b","Shoulder rolls",2),row("c","Plank",2,{trainingType:"cardio"}),
  row("d","Plank",1,{category:"mobility"}),row("e","Leg press",3,{status:"planned"})),score());
});
test("seven Brisbane dates across New Year use the stored day and leave gaps",()=>{
 const on=date=>row(date,"Plank",1,{loggedAt:"2027-01-04T13:00:00Z"},date);
 const data=score(...["2026-12-27","2026-12-28",end,"2027-01-04"].map(on));
 assert.equal(data.scoredDays,2);
 assert.equal(data.muscles.core.points,2);
 assert.throws(()=>rollingMusclePoints([],"2027-02-29"),RangeError);
});
test("Latest scored exposure uses actual Brisbane dates and separates muscle roles",()=>{
 const press=row("press","Chest press",2,{},"2026-12-31");
 const data=score(press,row("older","Chest press",3,{},"2026-12-30"),
  {...row("plan","Chest press",3),kind:"plan"},row("walk","Chest press",2,{trainingType:"cardio"}),
  row("stretch","Chest press",2,{category:"mobility"}),row("legacy","Chest press",undefined),
  row("future","Chest press",3,{},"2027-01-04"),row("cancel","Chest press",2,{status:"cancelled"}));
 assert.deepEqual(data.lastScored.get("chest"),{date:"2026-12-31",direct:true,secondary:false});
 assert.deepEqual(data.lastScored.get("triceps"),{date:"2026-12-31",direct:false,secondary:true});
 assert.equal(score(row("old","Chest press",2,{},"2026-12-27")).lastScored.size,0);
});
