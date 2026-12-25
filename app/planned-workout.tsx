import {planExercise,resolveExercise} from "../lib/technique";
import MobilityGuide from "./mobility-guide";
import type {RecordItem} from "../lib/fitness";
import {recordTitle} from "../lib/record-display";

const text=(v:unknown)=>typeof v==="string"?v.trim():"";
const amount=(v:unknown)=>typeof v==="number"&&Number.isFinite(v)&&v>=0?String(v):text(v);
type Item=Record<string,unknown>;
function range(item:Item,key:string){
 const min=amount(item[key+"Min"]),max=amount(item[key+"Max"]);
 return amount(item[key])||(min&&max?(min===max?min:min+"–"+max):min?"≥ "+min:max?"≤ "+max:"");
}
function prescription(item:Item){
 const sets=amount(item.sets),reps=range(item,"reps"),hold=range(item,"holdSeconds");
 const work=[reps&&reps+(reps==="1"?" rep":" reps"),hold&&hold+" s hold"].filter(Boolean).join(" · ");
 return [sets?(work?sets+" × "+work:sets+(sets==="1"?" set":" sets")):work,
  item.perSide===true&&"each side",item.perDirection===true&&"each direction"].filter(Boolean).join(" · ");
}
function items(value:unknown):Item[]{
 return (Array.isArray(value)?value:[value]).map(v=>typeof v==="string"?{name:v}:v?.exerciseId&&!text(v.name)?{...v,name:resolveExercise(null,v.exerciseId)?.name}:v).filter(v=>text(v?.name));
}
function labels(v:unknown){return Array.isArray(v)?v.map(text).filter(Boolean).join(", "):text(v)}
function phase(label:string,value:unknown){
 const rows=items(value);
 if(!rows.length)return null;
 return <div style={{background:"#edf5f1",color:"#254c42",borderRadius:10,padding:"8px 10px"}}>
  <strong>{label}</strong>
  {rows.map((r,i)=>{
   const min=amount(r.durationMinutes??r.minutes),sec=amount(r.durationSeconds??r.seconds);
   const duration=min?min+" min":sec?sec+" s":text(r.duration);
   const info=[labels(r.equipment),labels(r.muscles)].filter(Boolean).join(" · ");
   return <div key={i}>{[text(r.name),duration,prescription(r)].filter(Boolean).join(" · ")}
    {info&&<div><small>{info}</small></div>}
    {text(r.cue)&&<div>{text(r.cue)}</div>}
    <MobilityGuide name={text(r.name)} exerciseId={r.exerciseId} cue={text(r.cue)}/>
   </div>;
  })}
 </div>;
}
export default function PlannedWorkout({plan,time}:{plan:RecordItem,time:string}){
 const d=plan.details,rows=items(d.exercises);
 const single=rows.length?undefined:planExercise(plan);
 const type=d.trainingType==="mobility"?"Mobility":d.trainingType==="strength"?"Strength":"";
 const native=Array.isArray(d.sessionNotes)?d.sessionNotes.map(text).filter(Boolean):[];
 const notes:string[]=native.length?native:[text(d.notes)].filter(Boolean);
 return <article style={{display:"grid",gridTemplateColumns:"minmax(0,1fr)",gap:10,paddingBlock:14,borderTop:"1px solid #dbe6df",overflowWrap:"anywhere",fontSize:14,lineHeight:1.45}}>
  <div><div style={{color:"#27624f",fontWeight:600}}>{[type,time].filter(Boolean).join(" · ")}</div>
   <h3 style={{margin:0,fontSize:17}}>{recordTitle(plan)}</h3></div>
  {single&&<MobilityGuide name={single.name} exerciseId={single.id} cue={text(d.cue)}/>}
  {phase("Warm-up",d.warmup)}
  {rows.length>0&&<ol aria-label="Exercises" style={{margin:0,padding:0,listStyle:"none"}}>
   {rows.map((r,i)=>{
    const dose=prescription(r);
    const muscles=Array.isArray(r.muscles)?r.muscles.map(text).filter(Boolean).join(", "):text(r.muscles);
    return <li key={i} style={{display:"grid",gridTemplateColumns:"22px minmax(0,1fr)",gap:6,paddingBlock:9,borderTop:i?"1px solid #e3ebe6":undefined}}>
     <span aria-hidden="true" style={{color:"#537268"}}>{i+1}.</span>
     <div><strong style={{fontSize:15}}>{text(r.name)}</strong>
      {dose&&<div style={{fontWeight:600,color:"#15604c"}}>{dose}</div>}
      {text(r.cue)&&<div>{text(r.cue)}</div>}
      {muscles&&<div style={{fontSize:13,color:"#50655e"}}>{muscles}</div>}
      <MobilityGuide exerciseId={r.exerciseId} name={text(r.name)} cue={text(r.cue)}/>
     </div>
    </li>;
   })}
  </ol>}
  {phase("Cooldown",d.cooldown)}
  {notes.length>0&&<div><strong>Session notes</strong>
   {notes.map((note,i)=><div key={i} style={{whiteSpace:"pre-line",marginTop:4}}>{note}</div>)}
  </div>}
 </article>;
}
