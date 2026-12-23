import type {RecordItem} from "./fitness";
import {muscleNames} from "./training";
import {planExercise} from "./technique";

type Totals={directSets:number;secondarySets:number;points:number};

// Seven Brisbane calendar dates ending on the selected day. Stored date keys
// are already local. UTC arithmetic here only steps between calendar labels.
// Missing muscles/days have no estimate. A partial sum covers observed sets
// only, with no extrapolation or inference about intensity or recovery.
export function rollingMusclePoints(records:readonly RecordItem[],end:string){
 const cursor=new Date(end+"T00:00:00Z");
 if(!Number.isFinite(cursor.getTime())||cursor.toISOString().slice(0,10)!==end)
  throw new RangeError("Expected a Brisbane YYYY-MM-DD date");
 const dates=new Set<string>();
 for(let i=0;i<7;i++){
  dates.add(cursor.toISOString().slice(0,10));
  cursor.setUTCDate(cursor.getUTCDate()-1);
 }
 const days=new Set<string>();
 const totals=new Map<string,Totals>();
 // Only dated, scored strength work can supply this context. Track both
 // roles when several exercises use the same muscle on the latest day.
 const lastScored=new Map<string,{date:string,direct:boolean,secondary:boolean}>();
 const coverageOnly=new Set<string>();
 let unscoredWorkouts=0;
 let hasUnassignedCoverage=false;
 // Grouping plans only reference actual IDs. Never traverse those references
 // as additional sets. Match Training's last-row-per-ID convention.
 const actual=new Map(records.filter(r=>r.kind==="workout"&&r.id).map(r=>[r.id,r]));
 for(const row of actual.values()){
  const d=row.details;
  if(!dates.has(row.date)||d.superseded||d.completed===false||
    (d.status!=null&&!["completed","logged","done"].includes(d.status))||
    [d.trainingType,d.category,d.workoutType].some(v=>typeof v==="string"&&/^(mobility|cardio)$/i.test(v.trim())))continue;
  const guide=planExercise(row);
  if(guide?.type==="mobility")continue;
  const roles=guide?.muscleRoles;
  // Session totals cannot be assigned to individual movements. Preserve
  // explicit muscle coverage even when a count or role is unavailable.
  if(!roles||!Number.isSafeInteger(d.sets)||d.sets<=0||
    (Array.isArray(d.exercises)&&d.exercises.length)||(Array.isArray(d.workoutIds)&&d.workoutIds.length)){
   unscoredWorkouts++;
   const groups=guide?.muscles??(Array.isArray(d.muscles)?d.muscles:[]);
   if(!groups.length||groups.some((g:unknown)=>typeof g!=="string"||!muscleNames.includes(g)))
    hasUnassignedCoverage=true;
   for(const group of groups)
    if(typeof group==="string"&&group.trim())coverageOnly.add(group);
   continue;
  }
  days.add(row.date);
  for(const group of [...roles.primary,...roles.secondary]){
   const last=lastScored.get(group);
   if(!last||last.date<=row.date){
    const sameDay=last?.date===row.date;
    lastScored.set(group,{date:row.date,
     direct:roles.primary.includes(group)||(sameDay&&last.direct),
     secondary:roles.secondary.includes(group)||(sameDay&&last.secondary)});
   }
   const t=totals.get(group)??{directSets:0,secondarySets:0,points:0};
   if(roles.primary.includes(group))t.directSets+=d.sets;
   else t.secondarySets+=d.sets;
   t.points=t.directSets+t.secondarySets/2;
   totals.set(group,t);
  }
 }
 return {end,lastScored,hasUnassignedCoverage,scoredDays:days.size,unscoredWorkouts,coverageOnly:[...coverageOnly].sort(),
  muscles:Object.fromEntries(totals) as Partial<Record<string,Totals>>};
}
