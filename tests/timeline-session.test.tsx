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
 assert.match(render({status:"completed",movingTimeSeconds:600,distanceKm:1},"workout"),/08:10.*Done.*1 km.*10m/);
});

test("Today sorts original Brisbane workout times and labels step counts",()=>{
 const row=(id:string,details:Record<string,unknown>)=>({id,date,kind:"workout" as const,title:id,value:null,details,updated:"2099-04-30T14:00:00Z"});
 const rows=[row("Sparse",{}),row("Later",{startTime:"09:00"}),row("Steps",{loggedAt:"2099-04-30T22:00:00Z",steps:82}),row("Walk",{loggedAt:"2099-04-30T22:05:00Z",durationSeconds:600})];
 assert.match(renderToStaticMarkup(<Timeline date={date} rows={rows}/>),/≈ 07:55.*Walk.*Logged 08:00.*82 steps.*09:00.*Later.*Time unknown.*Sparse/);
});
