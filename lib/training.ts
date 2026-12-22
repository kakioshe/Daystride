import type {RecordItem} from "./fitness";

export function plannedWorkouts(records:RecordItem[], date:string, now=new Date()){
 const today=new Intl.DateTimeFormat("en-CA",{timeZone:"Australia/Brisbane"}).format(now);
 if(date<today)return [];
 return records.filter(({kind,date:day,details})=>day===date&&kind==="plan"&&
  details.category==="training"&&!details.superseded&&
  (details.status==="planned"||details.status==="scheduled"));
}
