import {test} from "node:test";
import assert from "node:assert/strict";
import {renderToStaticMarkup} from "react-dom/server";
import {WorkoutTimeline} from "../app/dashboard";
import ExerciseHistory from "../app/exercise-history";
import {exerciseProgression} from "../lib/exercise-progression";
import {timelineSummary} from "../lib/record-display";
import {workoutResult} from "../lib/workout-result";
const date="2027-01-01";
const row=(id:string,extra:Record<string,unknown>)=>({kind:"workout" as const,id,title:"Chest press",date,value:null,
 details:{sets:2,reps:12,machineId:"fixture",...extra}});
const level={machineLevel:3,loadUnit:"machine_level",stationId:"Alpha"};
test("Training and Timeline show selector levels without converting or mutating loads",()=>{
 const a=row("a",level);
 const before=JSON.stringify(a);
 const html=renderToStaticMarkup(<WorkoutTimeline workouts={[a]} plans={[]}/>);
 assert.match(html,/2 sets × 12 reps · Level 3/);
 assert.doesNotMatch(html,/3 kg/);
 assert.deepEqual(timelineSummary(a),["2 × 12","Level 3"]);
 assert.equal(JSON.stringify(a),before);
 assert.equal(workoutResult(row("b",{kg:12})),"2 sets × 12 reps · 12 kg");
 assert.equal(workoutResult(row("c",{})),"2 sets × 12 reps");
});
test("Progress leaves selector stations unscored and separate from kg",()=>{
 const levels=[row("a",level),row("b",{...level,stationId:"Beta",kg:3})];
 const html=renderToStaticMarkup(<ExerciseHistory records={levels} end={date}/>);
 assert.match(html,/Alpha/);assert.match(html,/Beta/);
 assert.match(html,/Level 3 · Unscored · machine level · kg unknown/);
 const points=exerciseProgression([...levels,row("c",{kg:10})]);
 assert.equal(points.find(p=>p.id==="c")?.measurement?.value,240);
 for(const p of points.filter(p=>p.id!=="c")){
  assert.equal(p.measurement,null);assert.equal(p.comparison,null);assert.equal(p.series,null);
 }
});
test("Mixed selector sets keep exact levels, malformed levels never fall back to kg",()=>{
 const a=row("a",{sets:[{machineLevel:3,reps:10},{machineLevel:4,reps:8}],reps:null});
 assert.match(workoutResult(a),/10 reps · Level 3.*8 reps · Level 4/);
 assert.equal(exerciseProgression([a])[0].measurement,null);
 assert.equal(workoutResult(row("b",{...level,machineLevel:"bad",kg:3})),"2 sets × 12 reps");
});
