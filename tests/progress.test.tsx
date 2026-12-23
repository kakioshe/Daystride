import {test} from "node:test";
import assert from "node:assert/strict";
import {renderToStaticMarkup} from "react-dom/server";
import MuscleMap from "../app/muscle-map";

test("only Training opts into plans alongside logged coverage",()=>{
 const date="2099-01-01";
 const workouts=[{id:"a",kind:"workout" as const,date,title:"Lift",value:null,details:{muscles:["back"]}}];
 const day=[...workouts,{id:"b",kind:"plan" as const,date,title:"Press",value:null,
  details:{category:"training",status:"planned",exercises:[{muscles:["chest"]}]}}];
 const progress=renderToStaticMarkup(<MuscleMap date={date} workouts={workouts}/>);
 assert.doesNotMatch(progress,/planned|stroke-dasharray/i);
 assert.match(progress,/#923221/);
 const training=renderToStaticMarkup(<MuscleMap day={day} date={date} workouts={workouts}/>);
 assert.match(training,/Planned/);
 assert.match(training,/stroke-dasharray/);
});
