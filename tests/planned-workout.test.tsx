import {test} from "node:test";
import assert from "node:assert/strict";
import {renderToStaticMarkup} from "react-dom/server";
import PlannedWorkout from "../app/planned-workout";
const render=(details:Record<string,unknown>)=>renderToStaticMarkup(<PlannedWorkout time="07:00" plan={{kind:"plan",title:"Fixture",id:"fixture",date:"2028-01-01",value:null,details}}/>);
test("planned session shows exercise rows and separate phases without repeated notes",()=>{
 const html=render({trainingType:"mobility",warmup:{name:"Walk",durationMinutes:4},
  exercises:[{name:"Reach",sets:2,repsMin:6,repsMax:8,perSide:true,cue:"Slow",muscles:["back"]},
   {name:"Stretch",holdSecondsMin:15,holdSecondsMax:30,perDirection:true}],
  cooldown:[{name:"Rest",durationSeconds:45}],notes:"Legacy duplicate",sessionNotes:["First note","Second note"]});
 assert.equal(html.match(/<li /g)?.length,2);
 assert.match(html,/Mobility · 07:00.*Walk · 4 min.*Reach.*2 × 6–8 reps · each side.*Slow.*back.*Stretch.*15–30 s hold · each direction.*Rest · 45 s.*Session notes.*First note.*Second note/);
 assert.doesNotMatch(html,/Legacy duplicate|<details/);
});
test("legacy notes remain visible and incomplete prescriptions stay incomplete",()=>{
 const html=render({notes:"Free text only"});
 assert.match(html,/Free text only/);
 assert.doesNotMatch(html,/reps|hold|<ol|Strength|Mobility/);
 assert.match(render({trainingType:"strength",exercises:[{name:"Press",sets:3,reps:10},{name:"Pause",holdSeconds:20}]}),/Strength.*3 × 10 reps.*20 s hold/);
});
test("each supported movement has its own collapsed guide and unknown rows retain their cues",()=>{
 const exercises=["Wall calf stretch","Shoulder rolls","Seated figure-four stretch","Standing side bend"].map(name=>({name}));
 const html=render({exercises:[...exercises,{name:"Other movement",cue:"Stored cue"}],sessionNotes:["Fixture note"]});
 assert.equal(html.match(/<details/g)?.length,4);
 assert.equal(html.match(/<svg/g)?.length,8);
 assert.doesNotMatch(html,/<details[^>]* open|How to do it · Other movement/);
 assert.match(html,/Stored cue.*Fixture note/);
 for(const {name} of exercises)assert.ok(html.includes("How to do it · "+name));
});
test("strength aliases map to exact movements and skip mismatched variants",()=>{
 const exercises=["DB goblet squat","Flat dumbbell bench press","Bench-supported dumbbell row","Incline dumbbell bench press","Barbell row","Chest-supported row","Squat jump"].map(name=>({name}));
 const html=render({exercises});
 assert.equal(html.match(/<details/g)?.length,3);
 assert.equal(html.match(/<svg/g)?.length,6);
 for(const slug of ["362/goblet-squat/","19/chest-press/","126/single-arm-row/"])assert.ok(html.includes(slug));
 assert.doesNotMatch(html,/How to do it · (Incline|Barbell|Chest-supported|Squat jump)/);
});
test("hinge and forearm guides exclude incompatible variants",()=>{
 for(const name of ["Dumbbell Romanian deadlift","DB RDL","Romanian deadlift (dumbbells)"]){
  assert.match(render({exercises:[{name}]}),/Hip hinge.*7963/);
 }
 for(const name of ["Forearm plank","Elbow plank","Plank"]){
  assert.match(render({exercises:[{name}]}),/Forearm setup.*Hold.*32\/front-plank/);
 }
 const exercises=["Single-leg dumbbell RDL","Dumbbell deadlift","Sumo deadlift","Side plank","High plank","Plank jacks"].map(name=>({name}));
 assert.doesNotMatch(render({exercises}),/<details|<svg/);
});
test("direct plan IDs and ID-only rows reuse stored guides",()=>{
 assert.match(render({exerciseId:"forearm-plank"}),/Forearm setup/);
 assert.match(render({exercises:[{exerciseId:"wall-calf-stretch"}]}),/Wall calf stretch.*NHS guide/);
 assert.doesNotMatch(render({exerciseId:"unknown"}),/<details/);
});

import {TrainingPlans} from "../app/dashboard";
test("Training renders five warm-up movements and a cooldown with paired poses",()=>{
 const date="2099-01-01";
 const details={category:"training",status:"planned",warmup:[
  {name:"Ankle circles",reps:6,perDirection:true,equipment:"Chair",muscles:["calves"]},
  {name:"Standing calf raises"},{name:"Standing hip circles"},{name:"Marching in place"},{name:"Shoulder rolls"}],
  cooldown:{exerciseId:"easy-walking",minutes:3}};
 const html=renderToStaticMarkup(<TrainingPlans date={date} records={[{date,kind:"plan",id:"fixture",title:"Practice",details,value:null}]}/>);
 assert.match(html,/6 reps · each direction.*Chair · calves.*Cooldown.*Easy walking · 3 min/);
 const guides=html.match(/<details.*?<\/details>/g)??[];
 assert.equal(guides.length,6);
 for(const guide of guides){
  const poses=guide.match(/<svg.*?<\/svg>/g)??[];
  assert.equal(poses.length,2);
  assert.notEqual(poses[0],poses[1]);
 }
 assert.doesNotMatch(render({warmup:["Weighted ankle circles",{name:"Shoulder rolls",exerciseId:"standing-side-bend"}]}),/<svg/);
});
