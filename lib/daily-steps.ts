import type {RecordItem} from "./fitness";
type Row=RecordItem & {profileId?:unknown};
const count=(x:unknown):x is number=>typeof x==="number"&&Number.isSafeInteger(x)&&x>=0;
const apple="apple-health-day-total";

// A steps row is a cumulative reading unless explicitly marked as a separate,
// non-overlapping extra. Workouts and notes are never increments.
export function dailySteps(records:readonly Row[],date:string,profile:"primary"|"secondary"="primary"){
 const empty={date,profileId:profile,value:null,source:null,asOf:null,partial:null,extraSteps:null};
 const conflict={...empty,status:"review"};
 const missing={...empty,status:"unknown"};
 if(!/^\d{4}-\d\d-\d\d$/.test(date)||!Number.isFinite(Date.parse(date))||
  new Date(date).toISOString().slice(0,10)!==date)return conflict;
 const seen=new Map<string,{signature:string,role:unknown}>();
 const totals:{source:string|null,asOf:string|null,time:number,value:number,partial:boolean}[]=[];
 let extraSteps=0,hasExtras=false;
 for(const r of records){
  if(r.kind!=="steps"||r.date!==date||(r.profileId===undefined?"primary":r.profileId)!==profile)continue;
  const d=r.details;
  if(d.profileId!=null&&d.profileId!==profile)return conflict;
  if(d.superseded||["cancelled","superseded","planned"].includes(d.status))continue;
  if(!r.id||!count(r.value))return conflict;
  // Validate every supplied alias before either kind of reading can count.
  // Only legacy totals may omit both timestamps.
  let asOf:string|null=null,time=0;
  for(const key of ["observedAt","asOf"]){
   if(!Object.prototype.hasOwnProperty.call(d,key))continue;
   const stamp=d[key];
   if(typeof stamp!=="string"||!/^\d{4}-\d\d-\d\dT(?:[01]\d|2[0-3]):[0-5]\d(?::[0-5]\d(?:\.\d{1,3})?)?(?:Z|[+-](?:(?:0\d|1[0-3]):[0-5]\d|14:00))$/.test(stamp))return conflict;
   const instant=Date.parse(stamp);
   if(!Number.isFinite(instant)||new Date(instant+36000000).toISOString().slice(0,10)!==date||
    new Date(stamp.slice(0,10)).toISOString().slice(0,10)!==stamp.slice(0,10)||
    (asOf!==null&&instant!==time))return conflict;
   asOf??=stamp;
   time=instant;
  }
  const signature=JSON.stringify([r.value,d]);
  const prior=seen.get(r.id);
  if(prior?.signature===signature)continue;
  // Multiple versions of the same cumulative ID still use observation time.
  // An extra can never replace a reading, or be counted twice by revision.
  if(prior&&(prior.role==="extra"||d.stepRole==="extra"))return conflict;
  seen.set(r.id,{signature,role:d.stepRole});
  if(d.stepRole==="extra"){
   if(!asOf||d.nonOverlapping!==true||d.source!=="manual")return conflict;
   extraSteps+=r.value;hasExtras=true;
   if(!count(extraSteps))return conflict;
   continue;
  }
  if(d.stepRole!=null&&d.stepRole!=="total")return conflict;
  const source=typeof d.source==="string"?d.source.trim():null;
  if((d.source!=null&&!source)||(d.partial!=null&&typeof d.partial!=="boolean"))return conflict;
  if(source===apple&&!asOf)return conflict;
  totals.push({value:r.value,source,asOf,time,partial:d.partial??(source===apple)});
 }
 const extras=hasExtras?extraSteps:null;
 if(!totals.length)return {...missing,extraSteps:extras};
 totals.sort((a,b)=>b.time-a.time);
 const latest=totals[0];
 if(totals.length>1&&totals.some(t=>!t.source||t.source!==latest.source||!t.asOf||
  (t.time===latest.time&&(t.value!==latest.value||t.partial!==latest.partial))))return conflict;
 const value=latest.value+extraSteps;
 if(!count(value))return conflict;
 return {...empty,value,source:latest.source,asOf:latest.asOf,partial:latest.partial,
  extraSteps:extras,status:latest.partial?"partial":"complete"};
}
