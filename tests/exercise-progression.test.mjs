import {test} from "node:test";
import assert from "node:assert/strict";
import {exerciseProgression as history} from "../lib/exercise-progression.ts";

const row=(id,details={},title="Goblet squat",date="2027-01-02")=>({
 id,kind:"workout",title,date,value:null,details,updated:"2028-12-20T10:00:00Z"
});
const uniform={sets:3,reps:8,kg:10};
const first=row("a",uniform,"DB goblet squat","2027-01-01");
test("canonical legacy names and mixed loads compare by volume once per actual ID",()=>{
 const b=row("b",{sets:[{kg:12,reps:10},{kg:15,reps:9}]});
 const plan={...row("p",{...uniform,status:"completed",workoutIds:["a","b","a"]}),kind:"plan"};
 const result=history([b,plan,first,first]);
 assert.equal(result.length,2);
 assert.deepEqual(result[0].measurement,{metric:"kgReps",value:240});
 assert.deepEqual(result[1].comparison,{previousId:"a",delta:15});
});
test("machines require an identity and never compare across apparatus",()=>{
 const machine=(id,machineId)=>row(id,{...uniform,machineId,startTime:"0"+id+":00"},"Seated leg press");
 const [,b,c,d]=history([machine("1","A"),machine("2","B"),machine("3","A"),machine("4")]);
 assert.equal(b.comparison,null);
 assert.equal(c.comparison.previousId,"1");
 assert.equal(d.reason,"unknown machine");
});
test("ambiguous loads and sides stay separate without doubling",()=>{
 const press=(id,extra)=>row(id,{...uniform,...extra,startTime:"0"+id+":00"},"flat DB bench press");
 const [a,b,c]=history([press("1",{}),press("2",{perHand:true}),press("3",{loadBasis:"total"})]);
 assert.equal(a.measurement,null);
 assert.equal(b.measurement.value,240);
 assert.equal(c.comparison,null);
 const [side]=history([row("s",{...uniform,perSide:true},"bench supported dumbbell row")]);
 assert.equal(side.measurement.value,240);
 assert.equal(side.perSide,true);
});
test("only explicit bodyweight reps and recorded holds use non-load metrics",()=>{
 const [a,b,c]=history([row("a",{bodyweight:true,sets:2,reps:8}),
  row("b",{durationSeconds:[20,25]},"Plank"),row("c",{holdSeconds:30,sets:2},"Elbow plank")]);
 assert.deepEqual(a.measurement,{metric:"bodyweightReps",value:16});
 assert.deepEqual(b.measurement,{metric:"holdSeconds",value:45});
 assert.equal(c.measurement.value,60);
 assert.equal(c.comparison,null);
});
test("legacy gaps, unknown movement and estimates stay unscored",()=>{
 const rows=history([row("a",{reps:8}),row("b",{...uniform,estimated:true}),
  row("c",{sets:[{kg:10,reps:8},{reps:6}]}),row("d",uniform,"Unknown"),
  row("e",{status:"planned"}),row("f",{},"Shoulder rolls")]);
 assert.equal(rows.length,4);
 assert.ok(rows.every(r=>r.reason&&r.measurement===null));
});
test("Brisbane dates and original log times survive later edits",()=>{
 const [a,b,c]=history([row("c",uniform),row("b",{...uniform,loggedAt:"2027-01-01T23:00:00Z"}),
  row("a",{...uniform,startTime:"08:00"})]);
 assert.equal(a.time.label,"08:00");
 assert.equal(b.time.label,"Logged 09:00");
 assert.equal(b.comparison.previousId,"a");
 assert.equal(c.time.label,"Time unknown");
 assert.equal(c.comparison,null);
});
