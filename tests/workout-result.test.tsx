import {test} from "node:test";
import assert from "node:assert/strict";
import {renderToStaticMarkup} from "react-dom/server";
import {RecordList,WorkoutTimeline} from "../app/dashboard";
import {workoutResult} from "../lib/workout-result";
const row=(details:Record<string,unknown>)=>({id:"a",date:"2027-01-01",title:"Lift",kind:"workout" as const,value:null,details});
const result=(d:Record<string,unknown>)=>workoutResult(row(d));
test("Training labels sets and keeps time provenance and notes",()=>{
 const html=renderToStaticMarkup(<RecordList chronology empty="" rows={[row({sets:2,reps:8,kg:12,startTime:"12:00",timeApproximate:true,notes:"Slow finish"})]}/>);
 assert.match(html,/≈ 12:00.*2 sets × 8 reps · 12 kg.*<details.*Slow finish/);
 assert.doesNotMatch(html,/record-facts/);
});
test("mobility and legacy results omit missing values",()=>{
 assert.equal(result({sets:2,holdSeconds:30,perSide:true}),"2 sets × 30 s each side");
 assert.equal(result({sets:2}),"2 sets");
 assert.equal(result({reps:8}),"8 reps");
 assert.equal(result({notes:"gentle hold"}),"");
 assert.equal(result({durationSeconds:[12,18]}),"Set 1 · 12 s · Set 2 · 18 s");
});
test("mixed efforts retain individual loads",()=>{
 assert.equal(result({reps:[10,6],kg:[8,10]}),"Set 1 · 10 reps · 8 kg · Set 2 · 6 reps · 10 kg");
 assert.equal(result({sets:[{kg:8,reps:10},{kg:10,reps:6}]}),"Set 1 · 10 reps · 8 kg · Set 2 · 6 reps · 10 kg");
});
test("walks prefer seconds and stairs retain directions",()=>{
 assert.equal(workoutResult({...row({distanceKm:1.23,movingTimeSeconds:633}),value:11}),"1.23 km · 10m 33s");
 assert.equal(result({floorsUp:4,floorsDown:2,steps:99,bagKg:3}),"4 floors up · 2 floors down · 99 steps · 3 kg carried");
});
test("Training rail keeps sessions together, omits unknown times and deduplicates IDs",()=>{
 const item=(id:string,details:Record<string,unknown>)=>({...row(details),id,title:id});
 const workouts=[
  item("Legacy",{notes:"Easy pace"}),
  item("Walk",{distanceKm:1,movingTimeSeconds:600,loggedAt:"2027-01-01T23:10:00Z"}),
  item("Stretch",{startTime:"07:30",holdSeconds:20,sets:2}),
  item("Press",{startTime:"07:45",sets:3,reps:8}),
  item("Stairs",{steps:80,loggedAt:"2027-01-02T00:00:00Z"})
 ];
 const plan={...item("Session",{status:"completed",workoutIds:["Press","Stretch","Press"]}),kind:"plan" as const};
 const html=renderToStaticMarkup(<WorkoutTimeline workouts={workouts} plans={[plan,{...plan,id:"duplicate"}]}/>);
 assert.equal(html.match(/timeline-dot done/g)?.length,5);
 assert.equal(html.match(/timeline-time workout-clock/g)?.length,4);
 assert.match(html,/Session.*07:30.*Stretch.*2 sets × 20 s.*07:45.*Press.*3 sets × 8 reps.*≈ 09:00.*Walk.*1 km.*10:00.*Logged.*Stairs.*80 steps.*Legacy/);
 assert.match(html,/<details class="record-notes"><summary aria-label="Details for Legacy"/);
 assert.doesNotMatch(html,/Time unknown|No time|00:00/);
});
