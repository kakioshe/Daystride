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
