import {levelLoad,levelLabel,hasLevels} from "./machine-load";
import type {RecordItem} from "./fitness";
import {duration} from "./record-display";

const valid=(v:unknown):v is number=>typeof v==="number"&&Number.isFinite(v)&&v>=0;
const count=(v:unknown)=>valid(v)&&Number.isInteger(v)&&v>0;
const join=(items:string[])=>items.filter(Boolean).join(" · ");
function effort(d:Record<string,any>){
 const sets=count(d.sets)?d.sets+(d.sets===1?" set":" sets"):"";
 const reps=count(d.reps)?d.reps+(d.reps===1?" rep":" reps"):"";
 const hold=valid(d.holdSeconds)?d.holdSeconds+" s":"";
 const target=join([reps,hold]);
 const side=d.perSide===true?" each side":d.perDirection===true?" each direction":"";
 const plate=d.plateLoadKg??d.platesKg??d.plateKg??(d.loadBasis==="plates"?d.kg:null);
 const load=levelLoad(d)?levelLabel(d):valid(plate)?plate+" kg plates"+(d.perSide?" per side":""):valid(d.kg)?d.kg+" kg"+(d.perHand===true||d.loadBasis==="perHand"?" per hand":""):"";
 return join([[sets,target].filter(Boolean).join(" × ")+(target?side:""),load]);
}
export function workoutResult(r:RecordItem){
 const d=r.details;
 let rows=Array.isArray(d.sets)?d.sets:d.setDetails;
 if(!rows&&(Array.isArray(d.reps)||Array.isArray(d.kg))){
  const length=Math.max(Array.isArray(d.reps)?d.reps.length:0,Array.isArray(d.kg)?d.kg.length:0);
  rows=Array.from({length},(_,i)=>({reps:Array.isArray(d.reps)?d.reps[i]:undefined,kg:Array.isArray(d.kg)?d.kg[i]:undefined}));
 }
 const parts:string[]=[];
 if(Array.isArray(rows)&&rows.length){
  rows.forEach((s,i)=>{
   if(!s||s.completed===false||(s.status&&s.status!=="completed"))return;
   const result=effort({perSide:d.perSide,perHand:d.perHand,perDirection:d.perDirection,...s,loadUnit:levelLoad(d)?"machine_level":s.loadUnit});
   if(result)parts.push("Set "+(i+1)+" · "+(s.estimated?"≈ ":"")+result);
  });
  if(count(d.reps)&&!rows.some(s=>count(s?.reps)))parts.push(effort({reps:d.reps,perSide:d.perSide}));
  if(levelLabel(d)&&!rows.some(s=>s?.machineLevel!=null))parts.push(levelLabel(d));
  if(!hasLevels(d)&&valid(d.kg)&&!rows.some(s=>valid(s?.kg)))parts.push(effort({kg:d.kg,perHand:d.perHand}));
 }else if(Array.isArray(d.durationSeconds)&&d.durationSeconds.some(valid)){
  d.durationSeconds.forEach((s:unknown,i:number)=>{if(valid(s))parts.push("Set "+(i+1)+" · "+s+" s"+(d.perSide===true?" each side":""))});
 }else parts.push(effort(d));
 const km=d.distanceKm??d.walkingDistanceKm;
 if(valid(km))parts.push(km+" km");
 const seconds=valid(d.movingTimeSeconds)?d.movingTimeSeconds:valid(d.durationSeconds)?d.durationSeconds:
  valid(d.durationMinutes)?d.durationMinutes*60:valid(r.value)?r.value*60:null;
 if(seconds!==null&&!Array.isArray(d.durationSeconds)&&!valid(d.holdSeconds))
  parts.push((d.durationApproximate&&!d.estimated?"≈ ":"")+duration(seconds));
 for(const unit of ["floors","steps"]){
  const up=d[unit+"Up"],down=d[unit+"Down"];
  if(valid(up)||valid(down)){
   if(valid(up))parts.push(up+" "+unit+" up");
   if(valid(down))parts.push(down+" "+unit+" down");
  }else if(valid(d[unit])){
   const direction=["up","down"].includes(d.direction)?" "+d.direction:"";
   parts.push(d[unit]+" "+unit+direction);
  }
 }
 if(valid(d.bagKg))parts.push(d.bagKg+" kg carried");
 const result=join(parts);
 return result&&d.estimated?"≈ "+result:result;
}
