import {test} from "node:test";
import assert from "node:assert/strict";
import {renderToStaticMarkup} from "react-dom/server";
import type {RecordItem} from "../lib/fitness";
import ExerciseHistory from "../app/exercise-history";
const row=(id:string,title:string,details:Record<string,unknown>):RecordItem=>({
 id,date:"2027-01-0"+id,kind:"workout",title,value:null,details
});
const render=(...records:RecordItem[])=>renderToStaticMarkup(<ExerciseHistory end="2027-01-05" records={records}/>);
const sets={sets:2,reps:8,kg:10};
test("history compares two known sessions on one machine and respects selected date",()=>{
 const machine=(id:string,machineId:string,kg:number)=>row(id,"seated leg press",{...sets,machineId,kg});
 const a=machine("1","A",10);
 const html=render(a,a,machine("2","B",80),machine("3","A",15),machine("7","A",99),
  {...machine("4","A",65),kind:"plan"},row("5","Leg press",{...sets,machineId:"A",estimated:true}));
 assert.match(html,/aria-label="Exercise and equipment"/);
 assert.match(html,/Leg press · A.*Leg press · B.*estimated/);
 assert.match(html,/Latest known.*240 kg × reps.*15 kg × 8 reps.*Previous.*160 kg × reps/);
 assert.doesNotMatch(html,/80 kg|99 kg|65 kg|planned|personal best/i);
});
test("holds, bodyweight and mixed sets have separate units",()=>{
 assert.match(render(row("1","plank",{durationSeconds:[20,25]})),/45 s held/);
 assert.match(render(row("2","Goblet squat",{bodyweight:true,sets:2,reps:8})),/16 bodyweight reps/);
 assert.match(render(row("3","DB goblet squat",{sets:[{kg:10,reps:5},{kg:12,reps:3}]})),/86 kg × reps.*10 kg × 5 reps.*12 kg × 3 reps/);
});
test("unscored and ambiguous entries cannot create comparisons",()=>{
 assert.match(render(row("1","Leg press",sets)),/Unscored · unknown machine/);
 assert.match(render(row("2","Goblet squat",{...sets,estimated:true})),/Unscored · estimated/);
 assert.match(render(row("3","Legacy",{})),/unknown exercise/);
 assert.equal(render({...row("1","Plank",{}),kind:"plan"}),"");
});

test("matched completed sets show independent changes within the active profile",()=>{
 const a=row("1","DB goblet squat",sets);
 const b=row("2","Goblet squat",{sets:[{kg:12,reps:6},{kg:12,reps:6}]});
 const secondary={...b,profileId:"secondary",details:{...sets,kg:40}};
 const records=[a,b,b,secondary,{...row("3","Goblet squat",sets),kind:"plan" as const}];
 const html=render(...records);
 assert.match(html,/Per set vs previous · Load \+2 kg · Reps -2/);
 assert.doesNotMatch(html,/40 kg/);
 const other=renderToStaticMarkup(<ExerciseHistory records={records} profile="secondary" end={b.date}/>);
 assert.match(other,/40 kg/);
 assert.doesNotMatch(other,/Per set vs previous|12 kg/);
});
test("station, load uncertainty and ambiguous sets suppress per-set changes",()=>{
 const press=(id:string,d:object)=>row(id,"Leg press",{...sets,machineId:"A",stationId:"left",...d});
 const a=press("1",{});
 for(const patch of [{stationId:"right"},{grip:"wide"},{unit:"lb"},{loadUnit:"lb"},{machineLevel:3},{loadBasis:"plates"},
  {handleWeightKnown:false},{kg:null},{sets:3},{sets:[{kg:10,reps:8},{kg:12,reps:6}]},
  {sets:[{setId:"a",kg:10,reps:8},{setId:"a",kg:10,reps:8}]}])
  assert.doesNotMatch(render(a,press("2",patch)),/Per set vs previous/);
 assert.match(render(a,press("2",{reps:10})),/Load unchanged · Reps \+2/);
});
