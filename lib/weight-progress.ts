import type {RecordItem} from "./fitness";

// Records already carry a Brisbane calendar date. Editing a row must not move it.
export function measuredWeight(records:RecordItem[],date:string):number|null{
 const measured=records.filter(r=>r.date===date&&r.kind==="weight"&&!r.details.estimated&&
  typeof r.value==="number"&&Number.isFinite(r.value)&&r.value>0);
 return (measured.find(r=>r.details.time==="morning")??measured[0])?.value??null;
}

// ISO day keys are already local dates. Step by calendar days without host timezone conversion.
export function weightSeries(records:RecordItem[],end:string,range:number){
 const cursor=new Date(end+"T00:00:00Z");
 cursor.setUTCDate(cursor.getUTCDate()-range-5);
 const days=Array.from({length:range+6},()=>{
  const date=cursor.toISOString().slice(0,10);
  cursor.setUTCDate(cursor.getUTCDate()+1);
  return {date,weight:measuredWeight(records,date)};
 });
 return days.slice(6).map((day,i)=>{
  const values=days.slice(i,i+7).map(d=>d.weight).filter((v):v is number=>v!==null);
  const mean=values.length?values.reduce((sum,v)=>sum+v,0)/values.length:null;
  return {...day,average:mean===null?null:Number(mean.toFixed(2)),measuredDays:values.length};
 });
}
