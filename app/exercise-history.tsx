import {levelLabel} from "../lib/machine-load";
import {useState} from "react";
import type {RecordItem} from "../lib/fitness";
import {exerciseProgression} from "../lib/exercise-progression";
import {resolveExercise} from "../lib/technique";

type Point=ReturnType<typeof exerciseProgression>[number];
const units={kgReps:"kg × reps",bodyweightReps:"bodyweight reps",holdSeconds:"s held"};
const number=new Intl.NumberFormat("en-AU",{maximumFractionDigits:3});

function summary(point:Point,d:RecordItem["details"]){
 const m=point.measurement;
 if(!m)return [levelLabel(d),"Unscored",point.reason].filter(Boolean).join(" · ");
 if(m.metric!=="kgReps")return number.format(m.value)+" "+units[m.metric];
 const sets=Array.isArray(d.sets)?d.sets:d.setDetails;
 const volume=number.format(m.value)+" kg × reps";
 if(Array.isArray(sets))return <details><summary>{volume} · {sets.length} sets</summary>
  {sets.map((s,i)=><div key={i}>{s.kg} kg × {s.reps} reps</div>)}</details>;
 return <>{volume}<br/>{d.sets} sets · {d.kg} kg × {d.reps} reps</>;
}

// Only uniform, equally sized entries have a single per-set change.
function uniform(d:RecordItem["details"]){
 const sets=Array.isArray(d.sets)?d.sets:d.setDetails;
 if(!Array.isArray(sets))return {count:d.sets,reps:d.reps,kg:d.kg};
 const first=sets[0];
 if(!first||sets.some(s=>s.reps!==first.reps||s.kg!==first.kg))return null;
 return {count:sets.length,reps:first.reps,kg:first.kg};
}
function setChange(current:RecordItem,prior:RecordItem){
 const a=current.details,b=prior.details;
 if(current.date===prior.date||(a.sessionId&&a.sessionId===b.sessionId))return null;
 const now=uniform(a),before=uniform(b);
 if(!now||!before||now.count!==before.count)return null;
 const delta=(n:number)=>n===0?"unchanged":(n>0?"+":"")+number.format(n);
 const load=now.kg-before.kg,reps=now.reps-before.reps;
 if(load!==0&&number.format(Math.abs(load))==="0")return null;
 return <p>Per set vs previous · Load {delta(load)}{load!==0?" kg":""} · Reps {delta(reps)}</p>;
}

export default function ExerciseHistory({records,end,profile="primary"}:{records:(RecordItem & {profileId?:string})[],end:string,profile?:"primary"|"secondary"}){
 const [choice,setChoice]=useState("");
 const actual=records.filter(r=>r.kind==="workout"&&r.date<=end&&(r.profileId??"primary")===profile);
 const source=new Map(actual.map(r=>[r.id,r]));
 const groups=new Map<string,{label:string,points:Point[]}>();
 for(const point of exerciseProgression(actual).reverse()){
  const row=source.get(point.id)!;
  const d=row.details;
  const name=resolveExercise(null,point.exerciseId)?.name??row.title;
  const scope=[d.machineId,d.stationId,d.station,d.equipmentId,d.equipment,d.location,d.variant,d.grip,d.side,
   point.loadBasis==="perHand"?"per hand":point.loadBasis,point.perSide?"per side":null,
   point.measurement?units[point.measurement.metric]:point.reason];
  const label=[name,...new Set(scope.filter(v=>typeof v==="string"&&v.trim()))].join(" · ");
  const key=point.series??JSON.stringify(["unscored",label]);
  const group=groups.get(key)??{label,points:[]};
  group.points.push(point);
  groups.set(key,group);
 }
 const keys=[...groups.keys()].sort((a,b)=>Number(!!groups.get(a)?.points[0].reason)-Number(!!groups.get(b)?.points[0].reason));
 if(!keys.length)return null;
 const selected=groups.has(choice)?choice:keys[0];
 const {points}=groups.get(selected)!;
 const latest=points[0];
 const previous=points.find(p=>p.id===latest.comparison?.previousId);
 const uncertain=points[1]?.date===latest.date&&!previous;
 return <details className="panel exercise-history">
  <summary>Exercise history</summary>
  <p>Logged through {end}</p>
  <select aria-label="Exercise and equipment" value={keys.indexOf(selected)} onChange={e=>setChoice(keys[e.currentTarget.selectedIndex])}>
   {keys.map((key,i)=><option key={key} value={i}>{groups.get(key)!.label}</option>)}
  </select>
  <div aria-live="polite" key={selected}>
   {previous&&latest.measurement?.metric==="kgReps"&&
    points.filter(p=>p.date===latest.date||p.date===previous.date).length===2&&
    setChange(source.get(latest.id)!,source.get(previous.id)!)}
   {latest.reason&&points.length>1&&<p>{points.length} unscored entries · most recent date shown</p>}
   {(previous?[latest,previous]:[latest]).map((p,i)=><div className="session-result" key={p.id}>
    <small>{i?"Previous":uncertain?"Order unknown":p.reason?"Unscored":"Latest known"} · {p.date} · {p.time.label}</small>
    {summary(p,source.get(p.id)!.details)}
   </div>)}
   {!previous&&!latest.reason&&<p>No comparable earlier session.</p>}
  </div>
 </details>;
}
