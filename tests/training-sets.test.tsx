import {test} from "node:test";
import assert from "node:assert/strict";
import {renderToStaticMarkup} from "react-dom/server";
import {WorkoutTimeline} from "../app/dashboard";
import type {RecordItem} from "../lib/fitness";
const set=(id:string,extra:Record<string,unknown>={}):RecordItem=>({id,date:"2027-01-01",kind:"workout",title:"Flat DB bench press",value:null,details:{sets:1,reps:12,kg:6,perHand:true,...extra}});
const plan=(id:string,...workoutIds:string[]):RecordItem=>({...set(id),kind:"plan",title:"Lift",details:{status:"completed",workoutIds}});
const render=(workouts:RecordItem[],plans:RecordItem[]=[])=>renderToStaticMarkup(<WorkoutTimeline workouts={workouts} plans={plans}/>);
const count=(html:string)=>html.match(/timeline-dot done/g)?.length;
test("linked equal sets retain source IDs and earliest time without changing logs",()=>{
 const rows=[set("one",{startTime:"10:00"}),set("two",{startTime:"09:00",timeApproximate:true}),set("three")];
 const before=JSON.stringify(rows);
 const html=render([...rows,rows[0],set("parent",{workoutIds:["one","two","three"]})],[plan("p","one","two","three","one")]);
 assert.equal(count(html),1);
 assert.match(html,/≈ 09:00.*3 sets × 12 reps · 6 kg per hand.*<details.*two.*10:00.*one.*three/);
 assert.equal(JSON.stringify(rows),before);
});
test("different efforts and plate-only loads stay in details",()=>{
 const html=render([set("a",{sessionId:"s",kg:null,plateLoadKg:4}),set("b",{sessionId:"s",kg:null,reps:8})]);
 assert.match(html,/2 sets<.*<details.*12 reps · 4 kg plates.*8 reps/);
 assert.doesNotMatch(html,/6 kg/);
});
test("distinct plans, sides, apparatus and sparse logs remain separate",()=>{
 const a=set("a"),b=set("b");
 assert.equal(count(render([a,b])),2);
 assert.equal(count(render([a,b],[plan("p","a"),plan("q","b")])),2);
 for(const extra of [{side:"left"},{perSide:true},{stationId:"other"},{sets:null},{sessionId:"other"},{loadUnit:"machine_level"}])
  assert.equal(count(render([a,set("b",extra)],[plan("p","a","b")])),2);
 assert.equal(count(render([a,set("b",{status:"planned"})])),1);
});
test("load changes keep individual results and another movement breaks the run",()=>{
 const a=set("a"),b=set("b",{kg:8});
 const html=render([a,b],[plan("p","a","b")]);
 assert.match(html,/2 sets<.*<details.*6 kg per hand.*8 kg per hand/);
 assert.equal(count(render([a,{...set("x"),title:"Goblet squat"},b],[plan("p","a","x","b")])),3);
});
