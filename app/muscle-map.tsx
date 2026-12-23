import type {RecordItem} from "../lib/fitness";
import {useEffect,useState} from "react";
import {muscleNames,plannedCoverage} from "../lib/training";
export {muscleNames};
export function muscleScore(workouts:RecordItem[]){return Object.fromEntries(muscleNames.map(m=>[m,workouts.reduce((n,w)=>n+(Array.isArray(w.details.muscles)&&w.details.muscles.includes(m)?1:0),0)])) as Record<string,number>}
const colors=["#E3E9E5","#f7d8bd","#efab79","#e97743","#c54b29","#923221"];
export default function MuscleMap({workouts,day,date}:{workouts:RecordItem[],day?:RecordItem[],date:string}){
 const [now,setNow]=useState(()=>new Date());
 useEffect(()=>{
  if(!day)return;
  const timer=window.setInterval(()=>setNow(new Date()),30000);
  return ()=>window.clearInterval(timer);
 },[!!day]);
 const {targets,unknown}=day?plannedCoverage(day,date,now):{targets:new Set<string>(),unknown:false};
 const outline=(m:string)=>targets.has(m)?{stroke:"#1249a3",strokeWidth:2.5,strokeDasharray:"5 2"}:{};
 const data=muscleScore(workouts),max=Math.max(...Object.values(data),1);
 const color=(m:string)=>colors[data[m]?Math.max(1,Math.ceil(data[m]/max*5)):0];
 const figure=(back:boolean)=><svg viewBox="0 0 160 310" role="img" aria-label={back?"Back muscle coverage":"Front muscle coverage"} className="bodymap">
 <g fill="#e3e9e5" stroke="#9fb3aa" strokeWidth="1.15" strokeLinejoin="round">
 <ellipse cx="80" cy="23" rx="17" ry="21"/><path d="M70 40 L66 54 48 58 Q32 61 27 83 L15 136 8 173 Q7 180 14 184 L21 185 32 145 47 102 52 133 48 158 54 199 52 232 48 274 43 296 65 296 73 250 78 198 82 198 87 250 95 296 117 296 112 274 108 232 106 199 112 158 108 133 113 102 128 145 139 185 146 184 Q153 180 152 173 L145 136 133 83 Q128 61 112 58 L94 54 90 40 Z"/>
 </g>
 {([false,true] as const).map((flip,i)=><g key={i} transform={flip?"translate(160 0) scale(-1 1)":undefined} stroke="#fff" strokeWidth="1.7" strokeLinejoin="round">
 <path fill={color("shoulders")} {...outline("shoulders")} d="M47 59 Q33 61 28 79 L28 91 45 94 55 75Z"/>
 <path fill={color(back?"triceps":"biceps")} {...outline(back?"triceps":"biceps")} d="M28 92 L44 97 35 124 20 122Z"/>
 <path fill="#e3e9e5" d="M20 124 L34 127 23 163 13 169Z"/>
 {back?<><path fill={color("back")} {...outline("back")} d="M55 59 77 53 77 85 67 97 52 89 48 76Z"/><path fill={color("back")} {...outline("back")} d="M49 91 67 99 77 86 77 131 63 140 52 124Z"/><path fill={color("glutes")} {...outline("glutes")} d="M52 143 Q67 132 77 141 L77 167 Q66 182 52 168Z"/><path fill={color("hamstrings")} {...outline("hamstrings")} d="M55 171 Q65 182 77 171 L72 214 67 230 55 222Z"/></>:<><path fill={color("chest")} {...outline("chest")} d="M55 62 76 59 77 85 Q68 96 50 89 L47 79Z"/><path fill={color("core")} {...outline("core")} d="M55 95 77 90 77 137 68 151 54 134Z"/><path fill={color("quads")} {...outline("quads")} d="M52 150 68 157 77 149 73 191 68 220 56 230 51 191Z"/></>}
 <path fill={color("calves")} {...outline("calves")} d="M56 233 67 232 68 254 60 280 51 279 52 253Z"/>
 </g>)}
 <path fill="none" stroke="#a4b6ad" strokeWidth="1.3" d={back?"M80 54V140":"M80 57V144 M61 105H99 M58 120H102"}/>
 </svg>;
 return <div className="heatmap"><div className="heatfigures"><div>{figure(false)}<small>Front</small></div><div>{figure(true)}<small>Back</small></div></div><div className="heatlegend"><span>None</span>{colors.map(c=><i key={c} style={{background:c}}/>)}<span>More exercises</span></div><div className="heatlabels">{muscleNames.filter(m=>data[m]).sort((a,b)=>data[b]-data[a]).map(m=><span key={m}><i style={{background:color(m)}}/>{m} · {data[m]}</span>)}</div><p className="footnote heatnote">Fill shows logged exercise counts.</p>
 {(targets.size>0||unknown)&&<div style={{border:"2px dashed #1249a3",borderRadius:10,padding:10,color:"#123c80",background:"#f1f6ff"}}>
 <strong>Planned · {date}</strong>
 {targets.size>0&&<div>Dashed outline · {[...targets].join(", ")}</div>}
 {unknown&&<div>Unknown muscle targets on some or all planned exercises</div>}
 </div>}</div>
}
