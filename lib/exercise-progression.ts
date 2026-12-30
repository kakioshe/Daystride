import {hasLevels} from "./machine-load";
import type {RecordItem} from "./fitness";
import {planExercise} from "./technique";
import {exerciseTime} from "./training";

const positive=(v:unknown):v is number=>typeof v==="number"&&Number.isFinite(v)&&v>0;
const count=(v:unknown):v is number=>positive(v)&&Number.isSafeInteger(v);
const text=(v:unknown)=>typeof v==="string"?v.trim():"";
type Metric="kgReps"|"bodyweightReps"|"holdSeconds";
type Measurement={metric:Metric;value:number}|null;

function uncertainLoad(d:RecordItem["details"]){
 return /^(lb|lbs|pounds?|level|machine_level)$/i.test(text(d.unit))||
  (d.loadUnit!=null&&text(d.loadUnit).toLowerCase()!=="kg")||
  d.plateLoadKg!=null||d.platesKg!=null||d.plateKg!=null||
  /plate|unknown|unweighed/i.test(text(d.loadBasis))||
  d.handleWeightKnown===false||d.handleWeightUnknown===true;
}

// A scalar describes identical sets. Explicit per-set arrays must agree in
// length. Do not spread a session total over movements or fill partial sets.
function measure(d:RecordItem["details"],plank:boolean):Measurement{
 if(plank){
  if(d.kg!=null&&d.kg!==0)return null;
  const holds=d.durationSeconds;
  if(Array.isArray(holds)){
   if(!holds.length||!holds.every(positive)||(d.sets!=null&&d.sets!==holds.length))return null;
   return {metric:"holdSeconds",value:holds.reduce((a,b)=>a+b,0)};
  }
  const seconds=positive(d.holdSeconds)&&count(d.sets)?d.holdSeconds*d.sets:holds;
  return positive(seconds)?{metric:"holdSeconds",value:seconds}:null;
 }
 const body=d.bodyweight===true;
 if(body&&d.kg!=null&&d.kg!==0)return null;
 const metric=body?"bodyweightReps":"kgReps";
 const sets=Array.isArray(d.sets)?d.sets:d.setDetails;
 if(sets!=null){
  if(!Array.isArray(sets)||!sets.length||(d.setDetails!=null&&Array.isArray(d.sets))||
    (count(d.sets)&&d.sets!==sets.length))return null;
  const ids=sets.map(s=>s?.setId??s?.id).filter(id=>id!=null);
  if(new Set(ids).size!==ids.length)return null;
  let value=0;
  for(const s of sets){
   if(!count(s?.reps)||uncertainLoad(s)||
      ["machineId","stationId","station","equipmentId","equipment","location","variant","grip","loadBasis","side"].some(k=>s[k]!=null&&s[k]!==d[k])||
      s.completed===false||(s.status!=null&&s.status!=="completed")||s.estimated||s.perSide!=null||s.perHand!=null||
      (body?s.kg!=null&&s.kg!==0:!positive(s.kg)))return null;
   value+=s.reps*(body?1:s.kg);
  }
  return {metric,value};
 }
 if(!count(d.sets)||!count(d.reps)||(!body&&!positive(d.kg)))return null;
 return {metric,value:d.reps*d.sets*(body?1:d.kg)};
}

// Same movement, apparatus and recording convention only. Keep per-side
// and per-hand numbers as entered. No maxima, effort or body mass estimates.
export function exerciseProgression(records:readonly RecordItem[]){
 const actual=new Map(records.filter(r=>r.kind==="workout"&&r.id).map(r=>[r.id,r]));
 const rows=[...actual.values()].flatMap(row=>{
  const d=row.details;
  if(d.superseded||d.completed===false||(d.status!=null&&!["completed","done","logged"].includes(d.status))||
    [d.trainingType,d.category,d.workoutType].some(v=>/^(cardio|mobility)$/i.test(text(v)))||
    d.workoutIds?.length)return [];
  const g=planExercise(row);
  if(g?.type==="mobility")return [];
  const time=exerciseTime(row);
  const basis=d.perHand===true?"perHand":text(d.loadBasis);
  const pair=g?.requiredEquipmentIds.includes("dumbbell-pair");
  const machine=text(d.machineId);
  const reason=hasLevels(d)?"machine level · kg unknown":uncertainLoad(d)?"load not comparable":d.perHand===true&&d.loadBasis==="total"?"conflicting load basis":!g?"unknown exercise":d.estimated?"estimated":d.exercises?.length?"session":
   g.type==="machine"&&!machine?"unknown machine":
   pair&&!["total","perHand"].includes(basis)?"unknown load basis":
   g.id==="bench-supported-dumbbell-row"&&typeof d.perSide!=="boolean"?"unknown side basis":null;
  const m=reason?null:measure(d,g?.id==="forearm-plank");
  const valid=m&&positive(m.value)?m:null;
  const series=valid?JSON.stringify([g?.id,valid.metric,machine,text(d.stationId),text(d.station),text(d.equipmentId),text(d.equipment),
   text(d.location),text(d.variant),text(d.grip),basis,d.perSide===true,text(d.side)]):null;
  return [{id:row.id,date:row.date,time,exerciseId:g?.id??null,series,loadBasis:basis||null,perSide:d.perSide===true,measurement:valid,
   reason:reason??(valid?null:"incomplete sets")}];
 }).sort((a,b)=>a.date.localeCompare(b.date)||a.time.stamp-b.time.stamp);
 const previous=new Map<string,typeof rows[number]>();
 return rows.map(row=>{
  const prior=row.series?previous.get(row.series):undefined;
  if(row.series)previous.set(row.series,row);
  const ordered=prior&&(prior.date!==row.date||
   (Number.isFinite(row.time.stamp)&&prior.time.stamp<row.time.stamp));
  const comparison=ordered&&prior.measurement&&row.measurement?
   {previousId:prior.id,delta:row.measurement.value-prior.measurement.value}:null;
  return {...row,comparison};
 });
}
