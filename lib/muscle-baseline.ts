import type {RecordItem} from "./fitness";
import {rollingMusclePoints} from "./muscle-points";
import {muscleNames} from "./training";

type Week=ReturnType<typeof rollingMusclePoints>;

// Missing logs do not prove zero sets. Partial coverage disqualifies that
// muscle, and an unassigned workout makes the whole week uncertain.
function comparable(week:Week,group:string){
 const points=week.muscles[group]?.points;
 if(week.hasUnassignedCoverage||week.coverageOnly.includes(group))return null;
 return points!==undefined&&Number.isFinite(points)&&points>0?points:null;
}

// The selected Brisbane day ends the current week [D-6,D]. Prior windows
// cover D-34 through D-7, newest first. Each must independently contribute
// known sets for this group. No targets, recovery or intensity assumptions.
export function muscleBaseline(records:readonly RecordItem[],end:string){
 const current=rollingMusclePoints(records,end);
 const cursor=new Date(end+"T00:00:00Z");
 const prior=Array.from({length:4},()=>{
  cursor.setUTCDate(cursor.getUTCDate()-7);
  return rollingMusclePoints(records,cursor.toISOString().slice(0,10));
 });
 const muscles=Object.fromEntries(muscleNames.map(group=>{
  const weeklyPoints=prior.map(week=>comparable(week,group));
  const observed=weeklyPoints.filter((p):p is number=>p!==null);
  const sufficient=observed.length===4;
  const baseline=sufficient?observed.reduce((a,b)=>a+b,0)/4:null;
  const currentPoints=comparable(current,group);
  const changePercent=baseline!==null&&baseline>0&&currentPoints!==null
   ?100*(currentPoints-baseline)/baseline:null;
  return [group,{weeklyPoints,observedWeeks:observed.length,sufficient,baseline,currentPoints,changePercent}] as const;
 }));
 return {end,current,priorWeekEnds:prior.map(w=>w.end),muscles};
}
