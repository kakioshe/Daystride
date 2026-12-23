import {hasLevels,levelLabel} from "./machine-load";
import type {RecordItem} from "./fitness";
export const formatNumber=(v:number)=>Number(v.toFixed(2)).toLocaleString("en-AU");
export function duration(seconds:number){const s=Math.max(0,Math.round(seconds)),m=Math.floor(s/60);return m?m+"m"+(s%60?" "+s%60+"s":""):s+"s"}
export function noteLines(value:unknown):string[]{return typeof value==="string"?value.split(/\n+|;\s+|\s+·\s+|(?<=[.!?])\s+(?=[A-Z])/).map(x=>x.trim()).filter(Boolean):[]}
export function recordTitle(r:RecordItem){if(r.kind==="steps")return r.details.partial?"Steps so far":"Daily steps";if(r.kind==="workout"&&r.details.floors!=null&&r.details.steps!=null&&/^stairs/i.test(r.title))return "Stairs";if(r.kind==="workout"&&typeof r.details.bagKg==="number")return r.title.replace(new RegExp(" carrying "+String(r.details.bagKg).replace(".","\\.")+" kg bag$","i"),"");if(r.kind==="workout"&&Array.isArray(r.details.durationSeconds)&&/^plank · /i.test(r.title))return "Plank";return typeof r.details.shortTitle==="string"&&r.details.shortTitle.trim()?r.details.shortTitle:r.title}
type Fact={label:string,value:string};
export function recordFacts(r:RecordItem):Fact[]{
 const d=r.details, facts:Fact[]=[];
 const add=(label:string,value:unknown,unit="",approx=false)=>{if(typeof value==="number"&&Number.isFinite(value))facts.push({label,value:(approx?"~":"")+formatNumber(value)+(unit?" "+unit:"")})};
 if(r.kind==="workout"){
  if(typeof d.movingTimeSeconds==="number")facts.push({label:"Duration",value:duration(d.movingTimeSeconds)});
  else if(r.value!=null)facts.push({label:"Duration",value:duration(r.value*60)});
  add("Distance",d.distanceKm,"km");add("Steps",d.steps);add("Floors",d.floors);add("Elevation",d.elevationGainM,"m");add("Speed",d.avgSpeedKmh,"km/h");add("Energy burned",d.activeCalories,"kcal",true);
  if(d.sets!=null&&d.reps!=null)facts.push({label:"Sets × reps",value:d.sets+" × "+d.reps});else add("Sets",d.sets);
  if(hasLevels(d)){
   const level=levelLabel(d);
   if(level)facts.push({label:"Load",value:level});
  }else add("Load",d.kg,"kg");
  add("Carried",d.bagKg,"kg");
  if(Array.isArray(d.durationSeconds)&&d.durationSeconds.length)facts.push({label:"Holds",value:d.durationSeconds.map(duration).join(" + ")});
 }else if(r.kind==="steps"){
  add("Steps",r.value);add("Distance",d.walkingDistanceKm,"km");
 }else if(r.kind==="weight"){add("Weight",r.value,"kg",!!d.estimated)}
 else if(r.kind==="meal"){add("Energy",r.value,"kcal",!!d.estimated);add("Protein",d.proteinG,"g")}
 else if(r.value!=null)add("Value",r.value);
 return facts;
}
export function timelineSummary(r:RecordItem):string[]{
 if(r.kind==="meal")return [];
 if(r.kind==="workout"||r.details.category==="training"){
  const d=r.details;
  const exercises=Array.isArray(d.exercises)?d.exercises:[];
  const count=exercises.filter(x=>[x?.name,x?.exerciseId].some(v=>typeof v==="string"&&v.trim())).length;
  const parts:string[]=[];
  if(count&&count===exercises.length)parts.push(count+(count===1?" exercise":" exercises"));
  if(r.kind==="workout"){
   for(const fact of recordFacts(r)){
    if(parts.length>=2)break;
    parts.push(fact.label==="Sets"?fact.value+" sets":fact.value);
   }
  }
  if(typeof d.durationMinutes==="number"&&Number.isFinite(d.durationMinutes)&&d.durationMinutes>0&&
    (r.kind!=="workout"||(r.value==null&&typeof d.movingTimeSeconds!=="number")))parts.push(duration(d.durationMinutes*60));
  const type=d.trainingType==="mobility"?"Mobility":d.trainingType==="strength"?"Strength":"";
  if(type&&!recordTitle(r).toLowerCase().includes(type.toLowerCase()))parts.push(type);
  return parts.slice(0,2);
 }
 if(r.details.status==="completed"){
  const notes=typeof r.details.notes==="string"?r.details.notes:"";
  const d=notes.match(/\b\d+\s*m(?:\s+\d+\s*s)?\b/i);
  return d?[d[0].replace(/\s+/g," ")]:[];
 }
 return [];
}

// Only suppress structured notes when the entire clause repeats a known fact.
// Preserve qualifiers, differing values and extra context.
export function additionalNotes(r:RecordItem, summary:string[]=[]):string[]{
 const d=r.details;
 const clean=(x:string)=>x.trim().toLowerCase().replace(/,/g,"").replace(/^[~≈]\s*/,"").replace(/[.!]+$/,"").replace(/\s+/g," ");
 const numeric=(x:string|undefined,v:unknown)=>typeof v==="number"&&x!==undefined&&Math.abs(Number(x)-v)<0.00001;
 const num="(\\d+(?:\\.\\d+)?)";
 const match=(s:string,pattern:string)=>s.match(new RegExp("^"+pattern+"$","i"));
 const seconds=typeof d.movingTimeSeconds==="number"?d.movingTimeSeconds:r.kind==="workout"&&r.value!=null?r.value*60:null;
 const already=new Set([r.title,recordTitle(r),...summary].map(clean));
 const seen=new Set<string>();
 return noteLines(d.notes).filter(line=>{
  const x=clean(line);if(!x||seen.has(x)||already.has(x))return false;seen.add(x);
  if(r.kind==="steps"&&d.partial&&/^activity steps only,? not a complete daily device total$/.test(line.toLowerCase().replace(/[.!]+$/,"")))return false;
  if(r.kind==="workout"||r.kind==="steps"){
   let m=match(x,num+" km");if(m&&numeric(m[1],d.distanceKm??d.walkingDistanceKm))return false;
   m=match(x,num+" m");if(m&&numeric(m[1],typeof d.distanceKm==="number"?d.distanceKm*1000:undefined))return false;
   m=match(x,num+" (?:exercise |walking )?steps");if(m&&numeric(m[1],d.steps??(r.kind==="steps"?r.value:null)))return false;
   m=match(x,num+" floors?");if(m&&numeric(m[1],d.floors))return false;
   m=match(x,num+" m (?:elevation|elevation gain|climb)");if(m&&numeric(m[1],d.elevationGainM))return false;
   m=match(x,num+" km\\/h");if(m&&numeric(m[1],d.avgSpeedKmh))return false;
   m=match(x,"(?:strava (?:est\\.? |estimated )?)?"+num+" kcal(?: (?:device estimate|estimated|est\\.?))?");if(m&&numeric(m[1],d.activeCalories))return false;
   m=match(x,"(?:carried |carrying )?"+num+" kg bag");if(m&&numeric(m[1],d.bagKg))return false;
   m=match(x,"(?:(\\d+)\\s*m(?:in)?(?:\\s*(\\d+)\\s*s(?:ec)?)?|(\\d+)\\s*s(?:ec)?)(?: walking)?");
   if(m&&seconds!==null&&Math.abs((Number(m[1]||0)*60+Number(m[2]||m[3]||0))-seconds)<0.5)return false;
  }
  if(r.kind==="plan"){
   if(summary.some(v=>x===clean(v)+" walking"||x===clean(v)))return false;
   if(/^(?:exact start unrecorded|individual exercise times not recorded|previous report)$/.test(x))return false;
  }
  return true;
 });
}
