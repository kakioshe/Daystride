import {test} from "node:test";
import assert from "node:assert/strict";
import {renderToStaticMarkup} from "react-dom/server";
import {Timeline} from "../app/dashboard";
import type {RecordItem} from "../lib/fitness";

const date="2099-05-01";
function render(details:Record<string,unknown>,kind:RecordItem["kind"]="plan"){
 const row={id:"sample",date,kind,title:"Long session",value:null,
  details:{startTime:"08:10",category:"training",status:"planned",...details}};
 return renderToStaticMarkup(<Timeline date={date} rows={[row]}/>);
}
test("timeline shows compact structured session facts without Training instructions",()=>{
 const html=render({shortTitle:"Mobility",durationMinutes:15,exercises:[{name:"Stretch",cue:"Reach"},{exerciseId:"shoulder-rolls"}],
  warmup:{name:"Walk"},cooldown:{name:"Rest"},sessionNotes:["Slowly"],notes:"Reach; Walk; Slowly"});
 assert.match(html,/08:10.*Mobility.*2 exercises.*15m/);
 assert.doesNotMatch(html,/Details|Reach|Walk|Slowly|Rest|Long session/);
});
test("legacy notes remain accessible without inferring duration from distance",()=>{
 const html=render({notes:"Walk 100 m outdoors",trainingType:"strength"});
 assert.match(html,/Notes.*Walk 100 m outdoors/);
 assert.doesNotMatch(html,/100m<|100 m<|Details/);
});
test("logged workouts keep actual time and facts",()=>{
 assert.match(render({status:"completed",movingTimeSeconds:600,distanceKm:1},"workout"),/08:10.*Done.*10m.*1 km/);
});
