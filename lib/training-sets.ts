import type {RecordItem} from "./fitness";
import {planExercise} from "./technique";
import {exerciseTime} from "./training";
import {levelLoad} from "./machine-load";
import {workoutResult} from "./workout-result";

function key(row:RecordItem,linked:boolean){
 const d=row.details,g=planExercise(row);
 if(!g||g.type==="mobility"||row.kind!=="workout"||!row.id||d.superseded||d.completed===false||
   (d.status!=null&&!["completed","logged","done"].includes(d.status))||
   d.workoutIds?.length||d.exercises?.length||d.setDetails?.length||Array.isArray(d.reps)||
   Array.isArray(d.kg)||Array.isArray(d.durationSeconds))return null;
 if(!linked&&![d.sessionId,d.planId].some(v=>typeof v==="string"&&v.trim()))return null;
 if(d.sets!==1&&!(d.sets==null&&Number.isSafeInteger(d.setNumber)&&d.setNumber>0))return null;
 return JSON.stringify([row.date,g.id,d.sessionId,d.planId,d.machineId,d.stationId,d.station,
  d.equipmentId,d.equipment,d.location,d.variant,d.grip,d.side,d.perSide,d.perHand,d.loadBasis,
  d.loadUnit,d.unit,levelLoad(d),d.holdSeconds!=null]);
}

// Called separately for each linked plan. Standalone rows need an explicit shared ID.
export function setRuns(rows:RecordItem[],linked:boolean){
 const runs:RecordItem[][]=[];
 let previous:string|null=null;
 for(const row of rows){
  const current=key(row,linked);
  if(current&&current===previous)runs[runs.length-1].push(row);
  else runs.push([row]);
  previous=current;
 }
 return runs;
}
function effort(row:RecordItem){
 const d=row.details;
 return workoutResult({...row,value:null,details:{...d,sets:null,durationMinutes:null,
  movingTimeSeconds:null,durationSeconds:null}});
}
export function setSummary(rows:RecordItem[]){
 const d=rows[0].details;
 const same=rows.every(r=>effort(r)===effort(rows[0]));
 const known=Number.isFinite(d.kg)||levelLoad(d)||Number.isFinite(d.holdSeconds);
 return rows.length+" sets"+(same&&known&&(d.reps>0||d.holdSeconds>0)?" × "+effort(rows[0]):"");
}
export function setLine(row:RecordItem,index:number){
 const d=row.details;
 return ["Set "+(index+1),exerciseTime(row).label,workoutResult({...row,details:{...d,sets:null}}),
  d.loggedAt,d.notes,row.id].filter(v=>typeof v==="string"&&v.trim()).join(" · ");
}
