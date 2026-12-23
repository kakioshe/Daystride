import {Fragment,useState} from "react";
import {muscleBaseline} from "../lib/muscle-baseline";
import type {RecordItem} from "../lib/fitness";
import {rollingMusclePoints} from "../lib/muscle-points";
import {muscleNames} from "../lib/training";

const bands=[
 {min:0.5,label:"0.5–2.5",background:"#d7eee7",color:"#123b32"},
 {min:3,label:"3–5.5",background:"#71c4ac",color:"#102d27"},
 {min:6,label:"6+",background:"#145744",color:"#fff"}
];
function shade(value:number){
 const {background,color}=bands[value>=6?2:value>=3?1:0];
 return {background,color};
}
type Score=ReturnType<typeof rollingMusclePoints>;
function cell(score:Score,muscle:string){
 const points=score.muscles[muscle]?.points;
 const partial=score.coverageOnly.includes(muscle);
 return <td>{points!=null?<span style={shade(points)}>{points}{partial?"*":""}</span>:partial?"Coverage":"—"}</td>;
}

export default function SetPoints({workouts,date,today}:{workouts:RecordItem[],date:string,today:string}){
 const {current:week,muscles}=muscleBaseline(workouts,date);
 const [selection,select]=useState<string|null>(null);
 const day=rollingMusclePoints(workouts.filter(r=>r.date===date),date);
 const groups=muscleNames.filter(m=>week.muscles[m]||week.coverageOnly.includes(m));
 const active=selection===null?groups[0]:selection;
 return <section className="set-points">
  <h3>Estimated strength set points</h3>
  <p>{week.scoredDays}/7 days scored · Ending {date}
   {week.unscoredWorkouts>0&&<> · {week.unscoredWorkouts} unscored {week.unscoredWorkouts===1?"workout":"workouts"}</>}
  </p>
  <details>
   <summary>Strength details</summary>
  {groups.length>0&&<table aria-label="Logged strength set points">
   <thead><tr><th scope="col">Muscle</th><th scope="col">{date===today?"Today":"Selected day"}</th><th scope="col">7 days</th></tr></thead>
   <tbody>{groups.map(m=>{
    const {baseline,currentPoints,observedWeeks}=muscles[m];
    const open=active===m;
    const last=week.lastScored.get(m);
    return <Fragment key={m}>
     <tr><th scope="row"><button type="button" aria-expanded={open} onClick={()=>select(open?"":m)}>
      {m} <i aria-hidden="true">{open?"▴":"▾"}</i>
     </button></th>{cell(day,m)}{cell(week,m)}</tr>
     {open&&<tr><td colSpan={3} className="muscle-comparison">
      <div>Last scored strength session · {last&&last.date<=today?
       last.date+" · "+(last.direct?(last.secondary?"Direct and secondary":"Direct"):"Secondary"):
       "Unknown in these 7 days"}</div>
      <div>Logs alone cannot establish readiness.</div>
      {baseline===null?`Building baseline · ${observedWeeks}/4 prior weeks scored`:
       currentPoints===null?"Incomplete set counts · comparison unavailable":
       `${currentPoints>baseline?"Above usual":currentPoints<baseline?"Below usual":"Same as usual"} · Prior 4-week average ${baseline} pts/week`}
     </td></tr>}
    </Fragment>;
   })}</tbody>
  </table>}
  {week.scoredDays>0?<><div className="point-key">{bands.map(b=><span key={b.min} style={shade(b.min)}>{b.label}</span>)}</div>
   <p>Direct set = 1 · Secondary = 0.5 · — No score</p></>:<p>No scored strength sets in this window.</p>}
  {week.unscoredWorkouts>0&&<p>Coverage means no reliable points. * Partial total.</p>}
  </details>
 </section>
}
