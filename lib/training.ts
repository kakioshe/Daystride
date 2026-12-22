import type {RecordItem} from "./fitness";

export function plannedWorkouts(records:RecordItem[], date:string, now=new Date()){
 const today=new Intl.DateTimeFormat("en-CA",{timeZone:"Australia/Brisbane"}).format(now);
 if(date<today)return [];
 return records.filter(({kind,date:day,details})=>day===date&&kind==="plan"&&
  details.category==="training"&&!details.superseded&&
  (details.status==="planned"||details.status==="scheduled"));
}

export const muscleNames=["chest","back","shoulders","biceps","triceps","core","glutes","quads","hamstrings","calves"];
export function plannedCoverage(records:RecordItem[],date:string,now=new Date()){
 const targets=new Set<string>();
 let unknown=false;
 for(const plan of plannedWorkouts(records,date,now)){
  const {muscles,exercises}=plan.details;
  const groups=[...(Array.isArray(muscles)&&muscles.length?[muscles]:[]),
   ...(Array.isArray(exercises)?exercises.map(exercise=>exercise?.muscles):[])];
  if(!groups.length)unknown=true;
  for(const group of groups){
   if(!Array.isArray(group)||!group.length){unknown=true;continue}
   for(const muscle of group){
    if(muscleNames.includes(muscle))targets.add(muscle);
    else unknown=true;
   }
  }
 }
 return {targets,unknown};
}

// Stored workout dates are Brisbane dates. Edits and imports are not activity clocks.
export function exerciseTime(row:RecordItem){
 const d=row.details;
 const unknown={stamp:Infinity,label:"Time unknown"};
 if(typeof d.startTime==="string"&&/^([01]\d|2[0-3]):[0-5]\d$/.test(d.startTime)&&
    !/planned|scheduled|updated|import|database save|logged at/i.test(d.startTimeSource??"")){
  return {stamp:Date.parse(row.date+"T"+d.startTime+":00+10:00"),
   label:(d.timeApproximate||/estimated|inferred/i.test(d.startTimeSource??"")?"≈ ":"")+d.startTime};
 }
 if(typeof d.loggedAt!=="string"||!/^\d{4}-\d\d-\d\dT\d\d:\d\d(?::\d\d(?:\.\d+)?)?(Z|[+-]\d\d:\d\d)$/.test(d.loggedAt)||
    /updated|modified|edit|import|existing database|migration|backfill/i.test(d.loggedAtSource??""))return unknown;
 const logged=Date.parse(d.loggedAt);
 if(!Number.isFinite(logged))return unknown;
 const seconds=d.durationSeconds??d.movingTimeSeconds??(typeof row.value==="number"?row.value*60:null);
 const estimate=Number.isFinite(seconds)&&seconds>0&&seconds<86400&&!d.estimated&&!d.durationApproximate;
 const stamp=estimate?logged-seconds*1000:logged;
 const local=new Date(stamp+10*3600000).toISOString();
 const day=local.slice(0,10);
 return {stamp,label:(estimate?"≈ ":"Logged ")+(day===row.date?"":day+" · ")+local.slice(11,16)};
}

export function exerciseGroups(workouts:RecordItem[],plans:RecordItem[]){
 const remaining=new Map(workouts.filter(r=>r.kind==="workout").map(r=>[r.id,r]));
 const groups:{title:string,rows:RecordItem[],stamp:number}[]=[];
 function add(title:string,ids:string[]){
  const rows:RecordItem[]=[];
  for(const id of ids){
   const row=remaining.get(id);
   if(row){rows.push(row);remaining.delete(id)}
  }
  if(!rows.length)return;
  rows.sort((a,b)=>exerciseTime(a).stamp-exerciseTime(b).stamp);
  groups.push({title,rows,stamp:exerciseTime(rows[0]).stamp});
 }
 for(const plan of plans){
  if(plan.kind==="plan"&&plan.details.status==="completed"&&!plan.details.superseded&&Array.isArray(plan.details.workoutIds))
   add(plan.title,plan.details.workoutIds);
 }
 for(const id of remaining.keys())add("",[id]);
 return groups.sort((a,b)=>a.stamp-b.stamp);
}
