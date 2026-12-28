import type {RecordItem} from "./fitness";

// Records already carry a Brisbane calendar date. Editing a row must not move it.
export function dailyWeight(records:RecordItem[],date:string){
 let evening:number|null=null;
 for(const {kind,date:day,details:d,value} of records){
  if(kind!=="weight"||day!==date||d.estimated||d.superseded||
   ["cancelled","superseded","planned","estimated"].includes(d.status)||
   typeof value!=="number"||!Number.isFinite(value)||value<=0)continue;
  const tags=[d.timeOfDay,d.measurementType,d.time,d.period].map(v=>typeof v==="string"?v.trim().toLowerCase():"");
  if(tags.some(v=>["night","afternoon","estimated"].includes(v)))continue;
  const am=tags.includes("morning"),pm=tags.includes("evening");
  if(am===pm)continue;
  if(am)return {weight:value,eveningFallback:false};
  evening??=value;
 }
 return {weight:evening,eveningFallback:evening!==null};
}
export function measuredWeight(records:RecordItem[],date:string){
 return dailyWeight(records,date).weight;
}

// ISO day keys are already local dates. Step by calendar days without host timezone conversion.
export function weightSeries(records:RecordItem[],end:string,range:number){
 const cursor=new Date(end+"T00:00:00Z");
 cursor.setUTCDate(cursor.getUTCDate()-range-5);
 const days=Array.from({length:range+6},()=>{
  const date=cursor.toISOString().slice(0,10);
  cursor.setUTCDate(cursor.getUTCDate()+1);
  return {date,...dailyWeight(records,date)};
 });
 return days.slice(6).map((day,i)=>{
  const windowDays=days.slice(i,i+7);
  const values=windowDays.map(d=>d.weight).filter((v):v is number=>v!==null);
  const mean=values.length?values.reduce((sum,v)=>sum+v,0)/values.length:null;
  return {...day,eveningDays:windowDays.filter(d=>d.eveningFallback).length,average:mean===null?null:Number(mean.toFixed(2)),measuredDays:values.length};
 });
}
