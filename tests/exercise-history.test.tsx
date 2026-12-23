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
