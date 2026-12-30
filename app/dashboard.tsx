"use client";
import ExerciseHistory from "./exercise-history";
import SetPoints from "./set-points";
import Catalogue from "./catalogue";
import {useEffect,useState,useMemo,useRef} from "react";
import {CalendarDays,ChartNoAxesCombined,Dumbbell,Footprints,Utensils,Scale,Download,ChevronLeft,ChevronRight,RefreshCw,HeartPulse,Database,House,ClipboardList,CheckCircle2,Clock3,LayoutGrid,CalendarCheck,CalendarRange,ChevronDown,Briefcase} from "lucide-react";
import {LineChart,Line,ResponsiveContainer,XAxis,YAxis,Tooltip,BarChart,Bar,CartesianGrid} from "recharts";
import type {RecordItem} from "../lib/fitness";
import {actualTime,mealTimelineTime,mealTimeLabel,loggedLabel,recordedTime} from "../lib/meal-time";
import {MealPortion} from "./meal-portion";
import {dailyNutrition,NutritionCoverage} from "./nutrition-coverage";
import {setRuns,setSummary,setLine} from "../lib/training-sets";
import {workoutResult} from "../lib/workout-result";
import {recordFacts,recordTitle,noteLines,timelineSummary,additionalNotes} from "../lib/record-display";
import {dailyWeight,weightSeries} from "../lib/weight-progress";
import {supplementInfo} from "../lib/supplement";
import {mealFibre} from "../lib/meal-fibre";
import MuscleMap from "./muscle-map";
import Technique from "./technique";
import PlannedWorkout from "./planned-workout";
import {InstallPanel,useDaystridePwa} from "./pwa";
import {exerciseTime,exerciseGroups,plannedWorkouts} from "../lib/training";
import {plannerDate} from "../lib/planner-link";
import {visibleTimelineRows,brisbaneClock,uniqueOccurrences} from "../lib/timeline";
const today=()=>new Intl.DateTimeFormat("en-CA",{timeZone:"Australia/Brisbane",year:"numeric",month:"2-digit",day:"2-digit"}).format(new Date());
const shift=(d:string,n:number)=>{let x=new Date(d+"T12:00:00Z");x.setUTCDate(x.getUTCDate()+n);return x.toISOString().slice(0,10)};
const fmt=(d:string)=>new Date(d+"T12:00:00Z").toLocaleDateString("en-AU",{day:"numeric",month:"short",weekday:"short",timeZone:"UTC"});
const monthfmt=(d:string)=>new Date(d+"T12:00:00Z").toLocaleDateString("en-AU",{month:"long",year:"numeric",timeZone:"UTC"});
const weekstart=(d:string)=>shift(d,-((new Date(d+"T12:00:00Z").getUTCDay()+6)%7));
const icons:any={weight:Scale,steps:Footprints,meal:Utensils,workout:Dumbbell,plan:CalendarDays,note:ClipboardList,profile:HeartPulse};
const labels:any={weight:"Weight",steps:"Steps",meal:"Meal",workout:"Exercise",plan:"Plan",note:"Note",profile:"Profile"};
const units:any={weight:"kg",steps:"steps",meal:"kcal",workout:"min"};
const isMeal=(r:RecordItem)=>r.kind==="plan"&&(r.details.category==="meal"||/meal plan/i.test(r.title));
const isGoal=(r:RecordItem)=>r.kind==="plan"&&r.details.category==="training_goal";
// Keep category detection separate so rejected goals never become timeline plans.
export function trainingGoal(rows:RecordItem[],date:string,current=today()){
 function priority(r:RecordItem){
  if(!isGoal(r)||r.date!==date||r.details.superseded)return 0;
  const status=r.details.status;
  if(status==="completed")return 4;
  if(date<current)return 0;
  if(status==="planned"||status==="scheduled"||status==="active")return 3;
  if(status==null||status==="")return 2;
  return status==="suggested"?1:0;
 }
 const updated=(r:RecordItem)=>Date.parse(r.updated??"")||0;
 return rows.filter(r=>priority(r)>0).sort((a,b)=>
  priority(b)-priority(a)||updated(b)-updated(a)||a.id.localeCompare(b.id))[0];
}
function hasTraining(rows:RecordItem[],date:string){
 return rows.some(r=>r.kind==="workout"&&r.date===date)||!!trainingGoal(rows,date);
}
const visiblePlan=(r:RecordItem)=>r.kind==="plan"&&!isMeal(r)&&!isGoal(r)&&!r.details.superseded&&!["cancelled","superseded"].includes(r.details.status);
const timeOf=(r:RecordItem)=>r.kind==="meal"?mealTimelineTime(r):actualTime(r);
const sortByTime=(a:RecordItem,b:RecordItem)=>(a.details.allDay?"00:00":timeOf(a)??(a.kind!=="meal"&&/morning/i.test(a.details.notes??"")?"06:59":"99:99")).localeCompare(b.details.allDay?"00:00":timeOf(b)??(b.kind!=="meal"&&/morning/i.test(b.details.notes??"")?"06:59":"99:99"));
function timelineStamp(r:RecordItem){
 if(r.kind==="workout")return exerciseTime(r).stamp;
 const time=r.details.allDay?"00:00":timeOf(r);
 return time?Date.parse(r.date+"T"+time+":00+10:00"):Infinity;
}
const timeLabel=(r:RecordItem)=>r.kind==="workout"?exerciseTime(r).label:r.kind==="meal"?mealTimeLabel(r):r.details.allDay?"All day":timeOf(r)?(r.details.timeApproximate?"~":"")+timeOf(r):/morning/i.test(r.details.notes??"")?"Morning":"No time";
function Notes({value,label="Details"}:{value:unknown,label?:string}){
 const lines=noteLines(value);return lines.length?<details className="record-notes"><summary>{label}<ChevronDown size={15}/></summary><ul>{lines.map((x,i)=><li key={i}>{x}</li>)}</ul></details>:null
}
function WorkoutClock({row}:{row:RecordItem}){
 const {stamp,label}=exerciseTime(row);
 if(!Number.isFinite(stamp))return <span aria-hidden="true"/>;
 const logged=label.startsWith("Logged ");
 const approximate=label.startsWith("≈ ");
 const clock=label.slice(-5);
 const day=label.match(/\d{4}-\d{2}-\d{2}/)?.[0];
 return <span className="timeline-time workout-clock">
  <strong>{approximate?"≈ ":""}{clock}</strong>
  {logged&&<small>Logged</small>}
  {day&&<small>{day}</small>}
 </span>;
}

export function WorkoutTimeline({workouts,plans}:{workouts:RecordItem[],plans:RecordItem[]}){
 // Keep adjacent standalone rows on one rail, breaking at named sessions.
 const sections:ReturnType<typeof exerciseGroups>=[];
 const actual=workouts.filter(r=>r.kind==="workout"&&!r.details.superseded&&r.details.completed!==false&&
  (r.details.status==null||["logged","completed","done"].includes(r.details.status)));
 const ids=new Set(actual.map(r=>r.id));
 const leaves=actual.filter(r=>{
  const children=r.details.workoutIds;
  return !Array.isArray(children)||!children.length||!children.every(id=>id!==r.id&&ids.has(id));
 });
 for(const group of exerciseGroups(leaves,plans)){
  const last=sections[sections.length-1];
  if(last&&!last.title&&!group.title)last.rows.push(...group.rows);
  else sections.push(group);
 }
 return <>{sections.map(group=>
  <div key={group.rows[0].id}>{group.title&&<h3>{group.title}</h3>}
   <RecordList chronology linked={!!group.title} rows={group.rows} empty=""/>
  </div>)}</>;
}

export function RecordList({rows,empty,full=false,chronology=false,linked=false}:{linked?:boolean,rows:RecordItem[],empty:string,full?:boolean,chronology?:boolean}){
 const runs=chronology?setRuns(rows,linked):rows.map(r=>[r]);
 return rows.length?<div className="record-list">{runs.map(run=>{
 const r=run[0],grouped=run.length>1;
 const I=icons[r.kind],result=grouped?setSummary(run):chronology?workoutResult(r):"",d=r.details,title=recordTitle(r),
 facts=chronology?[]:recordFacts(r),
 extra=grouped?run.map(setLine):additionalNotes(r,result?[result,...result.split(" · ")]:[]);
 if(chronology){
  if(Number.isFinite(d.elevationGainM))extra.push("Elevation gain "+d.elevationGainM+" m");
  if(Number.isFinite(d.avgSpeedKmh))extra.push("Speed "+d.avgSpeedKmh+" km/h");
  if(Number.isFinite(d.activeCalories))extra.push("Energy burned ≈ "+d.activeCalories+" kcal");
 }
 const tag=r.kind==="steps"&&d.partial?"Partial":r.kind==="weight"&&d.time&&d.time!=="unspecified"&&!title.toLowerCase().includes(d.time)?d.time:null;return <article className={chronology?"timeline-row workout-row":"record-row"} key={r.id}>
 {chronology?<><WorkoutClock row={r}/><span className="timeline-dot done" aria-hidden="true"/></>:<div className={"logicon "+r.kind}><I size={19}/></div>}
 <div className="record-content"><div className="record-heading"><strong>{title}</strong>{tag&&<span className="record-tag">{tag}</span>}</div>{chronology?result&&<div className="workout-result">{result}</div>:timeOf(r)&&<span className="record-time">{timeLabel(r)}{r.kind==="meal"&&!actualTime(r)?" · logged":""}</span>}{facts.length>0&&<dl className={"record-facts "+(facts.length===1?"single":"")}>{facts.map(f=><div key={f.label}><dt>{f.label}</dt><dd>{f.value}</dd></div>)}</dl>}{(extra.length>0||(full&&d.source))&&<details className="record-notes"><summary aria-label={chronology?"Details for "+title:undefined}>Details<ChevronDown size={15}/></summary>{extra.length>0&&<ul>{extra.map((x,i)=><li key={i}>{x}</li>)}</ul>}{full&&d.source&&<p className="source-note">{d.source}</p>}</details>}</div></article>})}</div>:<p className="empty">{empty}</p>
}
function useBrisbaneClock(){
 const [clock,setClock]=useState(brisbaneClock);
 useEffect(()=>{const update=()=>{const current=brisbaneClock();setClock(old=>old.date===current.date&&old.time===current.time?old:current)};const timer=window.setInterval(update,1000);document.addEventListener("visibilitychange",update);return()=>{window.clearInterval(timer);document.removeEventListener("visibilitychange",update)}},[]);
 return clock;
}
export function Timeline({rows,date}:{rows:RecordItem[],date:string}){
 const clock=useBrisbaneClock();
 const {date:now,time:minutes}=clock;
 const ordered=visibleTimelineRows(rows,date,clock).sort((a,b)=>timelineStamp(a)-timelineStamp(b)||sortByTime(a,b));const next=date===now?ordered.find(r=>r.kind==="plan"&&timeOf(r)&&timeOf(r)!>=minutes&&r.details.status!=="completed"):null;
 return ordered.length?<div className="timeline">{ordered.map(r=>{
 const meal=r.kind==="meal",done=meal||r.kind==="workout"||r.details.status==="completed",past=date<now,up=next?.id===r.id,recorded=loggedLabel(r),known=actualTime(r);
 const status=meal?"Consumed":done?"Done":r.details.status==="suggested"?"Suggested":past?"Unconfirmed":r.details.status==="scheduled"?"Scheduled":"Planned";
 const training=r.kind==="workout"||r.details.category==="training";
 const structured=training&&[r.details.exercises,r.details.sessionNotes].some(list=>Array.isArray(list)&&list.length);
 const result=r.kind==="workout"&&!structured?workoutResult(r):"";
 const summary=result?[result]:meal?[r.value!=null?(r.details.estimated?"~":"")+r.value+" kcal":null,known?recorded:!timeOf(r)?recorded:null].filter(Boolean):timelineSummary(r);
 return <div className={"timeline-row "+(up?"next ":"")+(meal?"timeline-meal":"")} key={r.id}>
 <div className="timeline-time"><strong>{timeLabel(r)}</strong>{meal&&!known&&timeOf(r)&&<small>Logged</small>}{r.details.endTime&&<small>– {r.details.endTime}</small>}</div>
 <div className={"timeline-dot "+(meal?"meal-dot ":"")+(done?"done":"")}/>
 <div className="timeline-info"><div className="timeline-label"><strong className={training?"timeline-session":undefined}>{recordTitle(r)}</strong></div><div className="timeline-meta"><span className={"status "+(done?"done":"")}>{meal?<Utensils size={12}/>:done?<CheckCircle2 size={12}/>:null} {status}</span>{up&&<span className="status nextflag">Up next</span>}</div>
 {summary.length>0&&<div className="timeline-facts">{summary.map((v,i)=><span key={i}>{v}</span>)}</div>}
 {!meal&&!structured&&<Notes label={training?"Notes":"Details"} value={additionalNotes(r,summary.filter((v):v is string=>typeof v==="string")).join("\n")}/>}</div></div>
 })}</div>:<p className="empty">No activities recorded.</p>
}
function MonthCalendar({date,records,onDate}:{date:string,records:RecordItem[],onDate:(d:string)=>void}){
 const [month,setMonth]=useState(date.slice(0,7)+"-01");useEffect(()=>setMonth(date.slice(0,7)+"-01"),[date]);
 const start=weekstart(month);const count=Math.ceil((Number(month.slice(-2))-1+((new Date(month+"T12:00:00Z").getUTCDay()+6)%7)+new Date(Number(month.slice(0,4)),Number(month.slice(5,7)),0).getDate())/7)*7;
 const move=(n:number)=>{const x=new Date(month+"T12:00:00Z");x.setUTCMonth(x.getUTCMonth()+n);setMonth(x.toISOString().slice(0,10))};
 return <section className="panel monthpanel"><div className="panelhead"><h2>{monthfmt(month)}</h2><div className="monthnav"><button className="iconbtn" aria-label="Previous month" onClick={()=>move(-1)}><ChevronLeft size={23}/></button><button className="iconbtn" aria-label="Next month" onClick={()=>move(1)}><ChevronRight size={23}/></button></div></div><div className="calendargrid">{["M","T","W","T","F","S","S"].map((x,i)=><small key={i}>{x}</small>)}{Array.from({length:count},(_,i)=>{let d=shift(start,i),rs=records.filter(r=>r.date===d),event=rs.some(isCommitment),training=hasTraining(rs,d);return <button key={d} aria-label={fmt(d)} className={"calday "+(d===date?"chosen ":"")+(d.slice(0,7)!==month.slice(0,7)?"outside":"")} onClick={()=>onDate(d)}><strong>{Number(d.slice(-2))}</strong><span>{event&&<i className="eventdot"/>}{training&&<i className="trainingdot"/>}</span></button>})}</div><div className="calendarlegend"><span><i className="eventdot"/> Schedule</span><span><i className="trainingdot"/> Training</span></div></section>
}
const isCommitment=(r:RecordItem)=>visiblePlan(r)&&["event","work"].includes(r.details.category)&&r.details.status==="scheduled";
const plannerCommitments=(rows:RecordItem[])=>uniqueOccurrences(rows.filter(isCommitment));
// Compare Brisbane wall times within each day, including overnight carry-in.
function commitmentsOverlap(records:RecordItem[],day:string){
 const previous=shift(day,-1);
 const intervals:[string,string][]=[];
 for(const row of records){
  if(row.date!==day&&row.date!==previous)continue;
  const start=actualTime(row);
  const {endTime:end,allDay}=row.details;
  if(allDay||!start||typeof end!=="string"||!/^([01]\d|2[0-3]):[0-5]\d$/.test(end)||start===end)continue;
  if(row.date===day)intervals.push([start,end<start?"24:00":end]);
  else if(end<start&&end>"00:00")intervals.push(["00:00",end]);
 }
 intervals.sort(([a],[b])=>a.localeCompare(b));
 return intervals.some(([start],i)=>i>0&&start<intervals[i-1][1]);
}
function Week({start,records,onDate,selected,title}:{start:string,records:RecordItem[],onDate:(d:string)=>void,selected:string,title:string}){
 const from=shift(start,-1),through=shift(start,6);
 const commitments=plannerCommitments(records.filter(r=>r.date>=from&&r.date<=through));
 return <section className="panel week-plan"><div className="panelhead"><div><h2>{title}</h2><p className="subtle">{fmt(start)} — {fmt(shift(start,6))}</p></div></div>{Array.from({length:7},(_,i)=>{let d=shift(start,i),rows=records.filter(r=>r.date===d),goal=trainingGoal(rows,d),overlap=commitmentsOverlap(commitments,d),events=commitments.filter(r=>r.date===d).sort(sortByTime),actual=rows.filter(r=>r.kind==="workout");return <button className={"weekrow "+(selected===d?"current":"")} key={d} onClick={()=>onDate(d)} aria-label={"Open daily timeline for "+fmt(d)+(overlap?", commitments overlap":"")}><div className="weekday">{fmt(d).split(",")[0]}<b>{Number(d.slice(-2))}</b></div><div className="weekinfo"><div className="weekgoal"><Dumbbell size={16}/><strong>{goal?.title??(actual.length?"Workout recorded":"No goal")}</strong></div>{goal&&<span className={"status "+(goal.details.status==="completed"?"done":"")}>{goal.details.status==="completed"?"Completed":goal.details.status==="suggested"?"Suggested":goal.details.status||"Planned"}</span>}{overlap&&<div className="subtle"><strong>Commitments overlap</strong></div>}{events.length>0&&<div className="week-commitments">{events.map(e=><div key={e.id}><CalendarDays size={13}/><span>{timeLabel(e)} · {e.title}</span></div>)}</div>}</div><ChevronRight size={18}/></button>})}</section>
}
export function Planner({date,records,onSelect,onOpenDay}:{date:string,records:RecordItem[],onSelect:(d:string)=>void,onOpenDay:(d:string)=>void}){
 const [view,setView]=useState("Week");
 const start=weekstart(date),end=shift(start,6);
 const week=records.filter(r=>r.date>=start&&r.date<=end),trainingDays=Array.from(new Set(week.map(r=>r.date))).filter(d=>hasTraining(week,d)),commitments=plannerCommitments(week);
 return <><div className="seg planner-view" aria-label="Planner view">{["Week","Month"].map(v=><button key={v} className={view===v?"active":""} aria-pressed={view===v} onClick={()=>setView(v)}>{v}</button>)}</div>{view==="Week"?<><section className="panel week-controls"><button className="iconbtn" title="Previous week" aria-label="Previous week" onClick={()=>onSelect(shift(date,-7))}><ChevronLeft size={24}/></button><strong>{fmt(start)} – {fmt(end)}</strong><button className="iconbtn" title="Following week" aria-label="Following week" onClick={()=>onSelect(shift(date,7))}><ChevronRight size={24}/></button></section><div className="planner-summary"><div><Dumbbell size={19}/><strong>{trainingDays.length}/7</strong><small>Training days</small></div><div><CalendarDays size={19}/><strong>{commitments.length}</strong><small>Commitments</small></div></div><Week start={start} records={records} selected={date} title={start===weekstart(today())?"This week's intentions":"Weekly intentions"} onDate={onOpenDay}/></>:<><MonthCalendar date={date} records={records} onDate={onOpenDay}/><p className="footnote">Select a date to open its timeline.</p></>}</>
}
const numberOrNull=(v:any)=>typeof v==="number"&&Number.isFinite(v)?v:null;
const displayNumber=(v:number)=>Number(v.toFixed(1)).toLocaleString("en-AU");
export function MealRow({r,initialOpen=false}:{r:RecordItem,initialOpen?:boolean}){
 const [open,setOpen]=useState(initialOpen);
 const d=r.details;const planned=r.kind==="plan";
 const nutrition=[["Energy",r.value,"kcal"],["Protein",numberOrNull(d.proteinG),"g"],["Fibre",mealFibre(d),"g"],["Carbohydrates",numberOrNull(d.carbsG??d.carbohydratesG),"g"],["Fat",numberOrNull(d.fatG),"g"],["Sugar",numberOrNull(d.sugarG),"g"],["Sodium",numberOrNull(d.sodiumMg),"mg"]];
 const supplement=planned?null:supplementInfo(d);
 const visibleNutrition=supplement?nutrition.filter(x=>x[1]!=null):nutrition.slice(0,5).concat(nutrition.slice(5).filter(x=>x[1]!==null));
 const notes=noteLines(d.notes);
 const stamp=recordedTime(r), mealClock=stamp?.time??actualTime(r), eaten=actualTime(r);
 const name=typeof d.shortTitle==="string"&&d.shortTitle.trim()?d.shortTitle:r.title;
 return <article className={"meal-entry "+(!planned?"meal-chronological ":"")+(open?"expanded":"")}><button className="meal-toggle" aria-expanded={open} onClick={()=>setOpen(v=>!v)}><>{planned?<span className="logicon plan"><CalendarDays size={19}/></span>:<><span className="timeline-time meal-clock" aria-label={stamp?"Recorded at "+stamp.time:mealClock?"Eaten at "+mealClock:"Time unknown"}><strong>{mealClock?(stamp?"":d.timeApproximate?"~":"")+mealClock:"—"}</strong>{stamp&&stamp.date!==r.date&&<small>{fmt(stamp.date)}</small>}{!mealClock&&<small>No time</small>}</span><span className="timeline-dot meal-dot" aria-hidden="true"/></>}</><span className="meal-summary"><strong className={open?"full":"short"}>{name}</strong><span className="meal-meta">{planned&&timeOf(r)&&<span>{timeLabel(r)}</span>}{!open&&!planned&&r.value!=null&&<span>{d.estimated?"~":""}{displayNumber(r.value)} kcal</span>}{!open&&!planned&&numberOrNull(d.proteinG)!=null&&<span>{displayNumber(d.proteinG)} g protein</span>}{planned&&<span>{d.status==="completed"?"Completed":d.status==="suggested"?"Suggested":"Planned"}</span>}{supplement?<span>{supplement.summary}</span>:!planned&&r.value==null&&<span>Nutrition not logged</span>}</span>{!open&&planned&&notes.length>0&&<span className="meal-plan-preview">{notes[0]}</span>}</span><ChevronDown className="meal-chevron" size={20}/></button>{open&&<div className="meal-detail">{name!==r.title&&<p className="meal-fullname">{r.title}</p>}{!planned&&<>{stamp&&eaten&&(stamp.time!==eaten||stamp.date!==r.date)&&<p className="meal-eaten-time">Eaten {timeLabel(r)}</p>}{!supplement&&<MealPortion details={d}/>}{(visibleNutrition.length>0||!!supplement?.nutrients.length)&&<><div className="meal-detail-head"><h3>Nutrition</h3>{d.estimated&&<span className="status">Estimated</span>}</div><dl className="nutrient-list">{supplement?.nutrients.map(([label,value])=><div key={"micro-"+label}><dt>{label}</dt><dd>{value}</dd></div>)}{visibleNutrition.map(([label,value,unit])=><div key={String(label)}><dt>{label}</dt><dd>{value===null?"Not logged":displayNumber(value as number)+" "+unit}</dd></div>)}</dl></>}</>}{notes.length>0&&<><h3>{planned?"Meal details":supplement?"Notes":"Ingredients & notes"}</h3><ul className="meal-notes">{notes.map((note:string,i:number)=><li key={i}>{note}</li>)}</ul></>}{d.coffeeGroundsG!=null&&<div className="meal-extra">Coffee grounds: {d.coffeeGroundsG} g</div>}{d.containerCapacityMl!=null&&<div className="meal-extra">Container capacity: {d.containerCapacityMl} mL (not necessarily consumed)</div>}</div>}</article>
}
export function FoodDiary({meals,plans,date=plans[0]?.date??meals[0]?.date??today()}:{date?:string,meals:RecordItem[],plans:RecordItem[]}){
 const amount=(r:RecordItem,key:string)=>key==="energy"?r.value:key==="fibreG"?mealFibre(r.details):numberOrNull(r.details[key]);
 const sum=(key:string)=>meals.reduce((n,r)=>n+(amount(r,key)??0),0);
 const count=(key:string)=>meals.filter(r=>amount(r,key)!=null).length;
 const clock=useBrisbaneClock();
 const pending=plans.filter(p=>{
  const {status,superseded,endTime}=p.details;
  if(p.kind!=="plan"||p.date!==date||date<clock.date||superseded)return false;
  // Legacy plans may not specify a status. A linked meal alone never implies completion.
  if(status!=null&&status!=="planned"&&status!=="scheduled")return false;
  if(date>clock.date)return true;
  const start=actualTime(p);
  const cutoff=typeof endTime==="string"&&/^([01]\d|2[0-3]):[0-5]\d$/.test(endTime)&&(!start||endTime>=start)?endTime:start;
  return cutoff===null||cutoff>clock.time;
 });
 return <><section className="panel food-summary-panel"><h2>Food diary</h2><div className="food-totals">{[["energy","Energy","kcal"],["proteinG","Protein","g"],["fibreG","Fibre","g"]].map(([k,label,unit])=><div key={k}><small>{label}</small><strong>{count(k)?displayNumber(sum(k)):"—"} <span>{unit}</span></strong><small>{count(k)?count(k)<meals.length?"Partial":"Estimate":"Not logged"}</small></div>)}</div></section><section className="panel meal-panel"><div className="panelhead"><h2>Meals eaten</h2><span className="subtle">{meals.length} entries</span></div>{meals.length?meals.map(r=><MealRow key={r.id} r={r}/>):<p className="empty">No meals logged.</p>}</section>{date>=clock.date&&<section className="panel meal-panel"><h2>Meal plan</h2>{pending.length?pending.map(r=><MealRow key={r.id} r={r}/>):<p className="empty">No meals planned.</p>}</section>}</>
}
function EquipmentInventory({records}:{records:RecordItem[]}){
 const inventories=records.filter(r=>r.kind==="profile"&&r.details.category==="equipment_inventory");
 return <section className="panel equipment-panel" id="equipment-inventory"><h2>Equipment inventory</h2>{["home","work"].map(location=>{const rec=inventories.find(r=>r.details.location===location),equipment=Array.isArray(rec?.details.equipment)?rec.details.equipment:[];return <div key={location} className="equipment-location"><div className="equipment-head">{location==="home"?<House size={19}/>:<Briefcase size={19}/>}<h3>{location==="home"?"Home · apartment":"Work · office"}</h3><span className="subtle">{equipment.length} items</span></div>{equipment.length?equipment.map((e:any,i:number)=><details key={e.name??i} className="equipment-item"><summary><span><strong>{e.name}</strong><small>{e.verification??"Availability not recorded"}</small></span><ChevronDown size={18}/></summary>{Array.isArray(e.exercises)&&e.exercises.length>0&&<ul>{e.exercises.map((x:string,j:number)=><li key={j}>{x}</li>)}</ul>}{e.notes&&<p className="muted">{e.notes}</p>}</details>):<p className="empty">No equipment inventory logged.</p>}</div>})}</section>
}

// DateRail has one chronologically ordered row of day buttons. Read live
// centres so rotation and changes in button width need no cached geometry.
export function nearestDay(rail:HTMLDivElement){
 const buttons=rail.children;
 const center=rail.scrollLeft+rail.clientWidth/2;
 let low=0,high=buttons.length-1,best:HTMLButtonElement|null=null,distance=Infinity;
 while(low<=high){
  const mid=Math.floor((low+high)/2);
  const button=buttons[mid] as HTMLButtonElement;
  const delta=button.offsetLeft+button.offsetWidth/2-center;
  // Match the original scan's earlier-day tie break.
  if(Math.abs(delta)<distance||(delta<0&&-delta===distance)){
   best=button;
   distance=Math.abs(delta);
  }
  if(delta===0)break;
  if(delta<0)low=mid+1;
  else high=mid-1;
 }
 return best;
}
export function DateRail({date,onDate}:{date:string,onDate:(d:string)=>void}){
 const rail=useRef<HTMLDivElement>(null);
 const active=useRef<HTMLButtonElement>(null);
 const timer=useRef<ReturnType<typeof setTimeout>|null>(null);
 const frame=useRef<number|null>(null);
 const touching=useRef(false);
 const liveDate=useRef(date);
 const [anchor,setAnchor]=useState(date);
 const [focusDate,setFocusDate]=useState(date);
 const days=useMemo(()=>Array.from({length:181},(_,i)=>shift(anchor,i-90)),[anchor]);
 const dayLabels=useMemo(()=>days.map(d=>{const dt=new Date(d+"T12:00:00Z");return {d,weekday:dt.toLocaleDateString("en-AU",{weekday:"short",timeZone:"UTC"}),number:dt.getUTCDate(),month:dt.toLocaleDateString("en-AU",{month:"short",timeZone:"UTC"}),label:fmt(d)+" "+d.slice(0,4)}}),[days]);
 const currentDay=today();
 const clear=()=>{if(timer.current!==null){clearTimeout(timer.current);timer.current=null}};
 const nearest=()=>rail.current?nearestDay(rail.current):null;
 const preview=()=>{
  if(frame.current!==null)return;
  frame.current=requestAnimationFrame(()=>{
   frame.current=null;const d=nearest()?.dataset.day;
   if(d)setFocusDate(d);
  })
 };
 const centerButton=(btn:HTMLButtonElement|null)=>{
  const el=rail.current;if(!el||!btn)return;
  const target=btn.offsetLeft-(el.clientWidth-btn.offsetWidth)/2;
  if(Math.abs(el.scrollLeft-target)>1)el.scrollLeft=target
 };
 const pick=(d:string)=>{
  clear();setFocusDate(d);
  if(d!==liveDate.current){liveDate.current=d;onDate(d)}
  else centerButton(active.current)
 };
 const settle=()=>{
  clear();preview();
  if(touching.current)return;
  timer.current=setTimeout(()=>{
   timer.current=null;if(touching.current)return;
   const d=nearest()?.dataset.day;if(d)pick(d);
  },300)
 };
 useEffect(()=>{
  liveDate.current=date;clear();setFocusDate(date);
  if(frame.current!==null){cancelAnimationFrame(frame.current);frame.current=null}
  if(!days.includes(date)){setAnchor(date);return}
  centerButton(active.current)
 },[date,days]);
 useEffect(()=>()=>{clear();if(frame.current!==null){cancelAnimationFrame(frame.current);frame.current=null}},[]);
 return <section className="top-calendar" aria-label="Date navigation"><div className="date-calendar-head"><p className="selected-date"><CalendarDays size={17}/>{fmt(date)} · {date.slice(0,4)}</p><div className="date-actions"><button className="iconbtn date-action" title="Go to today" aria-label="Go to today" onClick={()=>pick(today())}><CalendarCheck size={21}/></button><label className="date-jump date-action" title="Jump to another date"><CalendarRange size={21}/><input type="date" aria-label="Jump to another date" value={date} onChange={e=>e.target.value&&pick(e.target.value)}/></label></div></div><div className="date-rail" ref={rail} aria-label="Swipe to select date" onScroll={settle} onTouchStart={()=>{touching.current=true;clear();preview()}} onTouchEnd={()=>{touching.current=false;settle()}} onTouchCancel={()=>{touching.current=false;settle()}}>{dayLabels.map(({d,weekday,number,month,label})=>{const selected=d===date,focused=d===focusDate,isToday=d===currentDay;return <button type="button" className={"rail-day "+(selected?"selected ":"")+(focused?"focused ":"")+(isToday?"is-today":"")} key={d} data-day={d} ref={selected?active:undefined} aria-label={label+(isToday?", today":"")} aria-pressed={selected} onClick={()=>pick(d)}><small>{weekday}</small><strong>{number}</strong><small>{month}</small></button>})}</div></section>
}
export function TrainingPlans({records,date}:{records:RecordItem[],date:string}){
 const [now,setNow]=useState(()=>new Date());
 useEffect(()=>{
  const timer=window.setInterval(()=>setNow(new Date()),30000);
  return ()=>window.clearInterval(timer);
 },[]);
 const planned=plannedWorkouts(records,date,now).sort(sortByTime);
 return planned.length?<section className="panel"><h2>Planned workouts</h2>{planned.map(plan=><PlannedWorkout key={plan.id} plan={plan} time={timeOf(plan)?timeLabel(plan):""}/>)}<Technique plans={planned}/></section>:null;
}

type ProfileId="primary"|"secondary";
export function dashboardRefresh(profile:ProfileId,setRecords:(rows:RecordItem[])=>void,setBusy:(busy:boolean)=>void,setError:(error:string)=>void){
 let current:AbortController|undefined;
 let lastAttempt=-Infinity;
 async function load(){
  current?.abort();
  const request=new AbortController();
  current=request;
  lastAttempt=Date.now();
  setBusy(true);
  try{
   const response=await fetch("/api/records?profileId="+profile,{cache:"no-store",signal:request.signal});
   const body=await response.json() as {profileId?:string,records:(RecordItem & {profileId:string})[],error?:string};
   if(!response.ok)throw Error(body.error);
   if(body.profileId!==profile||!Array.isArray(body.records)||body.records.some(row=>row?.profileId!==profile))
    throw Error("Profile mismatch. Refresh to try again.");
   if(!request.signal.aborted){setRecords(body.records);setError("")}
  }catch(e){
   if(!request.signal.aborted)setError(String(e));
  }finally{
   if(!request.signal.aborted){current=undefined;setBusy(false)}
  }
 }
 function refreshIfStale(){
  if(!current&&Date.now()-lastAttempt>=30000)return load();
 }
 return {load,refreshIfStale,cancel:()=>current?.abort()};
}

export default function Dashboard(){
 const pwa=useDaystridePwa();
 const [labels,setLabels]=useState({primary:"Primary",secondary:"Secondary"});
 useEffect(()=>{
  const request=new AbortController();
  void fetch("/api/profile-labels",{cache:"no-store",signal:request.signal})
   .then(async response=>{
    if(!response.ok)return;
    const data=await response.json() as Partial<Record<ProfileId,unknown>>;
    if(!request.signal.aborted&&typeof data?.primary==="string"&&typeof data.secondary==="string")
     setLabels({primary:data.primary,secondary:data.secondary});
   }).catch(()=>{/* Keep generic labels offline. */});
  return ()=>request.abort();
 },[]);
 const [profile,setProfile]=useState<ProfileId>("primary");
 // Remount the entire record consumer tree, including charts and open details.
 return <ProfileDashboard labels={labels} key={profile} profile={profile} pwa={pwa} select={setProfile}/>;
}

function ProfileDashboard({profile,select,pwa,labels}:{labels:Record<ProfileId,string>,profile:ProfileId,select:(id:ProfileId)=>void,pwa:ReturnType<typeof useDaystridePwa>}){
 const [todayTab,setTodayTab]=useState("Overview");
 const selectTodayTab=(t:string)=>{setTodayTab(t);window.scrollTo({top:0,behavior:"instant"})};
 const selectTab=(t:string)=>{setTab(t);window.scrollTo({top:0,behavior:"instant"})};
 const [records,setRecords]=useState<RecordItem[]>([]),[date,setDate]=useState(today),[tab,setTab]=useState("Today"),[range,setRange]=useState(7),[busy,setBusy]=useState(true),[error,setError]=useState("");
 const {load,cancel,refreshIfStale}=useMemo(()=>dashboardRefresh(profile,setRecords,setBusy,setError),[profile]);
 useEffect(()=>{
  load();
  const listener=()=>{if(document.visibilityState==="visible")refreshIfStale()};
  document.addEventListener("visibilitychange",listener);
  window.addEventListener("focus",listener);
  return ()=>{window.removeEventListener("focus",listener);document.removeEventListener("visibilitychange",listener);cancel()};
 },[load,cancel,refreshIfStale]);
 useEffect(()=>{void refreshIfStale()},[tab,todayTab,refreshIfStale]);
 useEffect(()=>{const d=plannerDate(window.location.search);if(d){setDate(d);setTab("Today");setTodayTab("Timeline")}},[]);
 const day=records.filter(r=>r.date===date),meals=day.filter(r=>r.kind==="meal").sort(sortByTime),workouts=day.filter(r=>r.kind==="workout"),plans=day.filter(visiblePlan),mealPlans=day.filter(r=>isMeal(r)&&!r.details.superseded&&r.details.status!=="cancelled").sort(sortByTime),weights=day.filter(r=>r.kind==="weight"),steps=day.filter(r=>r.kind==="steps");
 const openDay=(d:string)=>{setDate(d);setTodayTab("Timeline");selectTab("Today")};
 const {weight:latestWeight,eveningFallback}=dailyWeight(weights,date),mealTotal=meals.reduce((a,r)=>a+(r.value??0),0),protein=meals.reduce((a,r)=>a+Number(r.details.proteinG??0),0),step=steps.find(r=>!r.details.partial)??steps[0],goal=trainingGoal(day,date);
 const period=records.filter(r=>r.date>=shift(date,-range+1)&&r.date<=date);
 const chart=useMemo(()=>weightSeries(records,date,range).map(({date:d,...weights})=>{const rs=records.filter(r=>r.date===d),nutrition=dailyNutrition(rs),s=rs.find(r=>r.kind==="steps"&&!r.details.partial)??rs.find(r=>r.kind==="steps");return {day:d.slice(5),...weights,steps:s?.value??null,nutrition,calories:nutrition.energy.sum,workouts:rs.filter(r=>r.kind==="workout").length}}),[records,date,range]);
 const exportData=()=>{const blob=new Blob([JSON.stringify({version:1,profileId:profile,exportedAt:new Date().toISOString(),records},null,2)],{type:"application/json"}),url=URL.createObjectURL(blob),a=document.createElement("a");a.href=url;a.download="daystride-"+profile+"-backup.json";a.click();URL.revokeObjectURL(url)};
 const list=(rows:RecordItem[],empty:string)=><RecordList rows={rows} empty={empty} full={tab==="Data"}/>;
 const chartBox=(title:string,key:string,color:string,kind:"line"|"bar")=><section className="panel"><h3>{title}</h3><div className="chart">{chart.some((x:any)=>x[key]!==null||(key==="weight"&&x.average!==null))?<ResponsiveContainer width="100%" height={190}>{kind==="line"?<LineChart data={chart}><CartesianGrid vertical={false} stroke="#e7ece8"/><XAxis dataKey="day" tick={{fontSize:12}} minTickGap={20}/><YAxis domain={["auto","auto"]} width={43} tick={{fontSize:12}}/><Tooltip formatter={(value,name,item)=>[value+" kg",name==="7-day avg"?"Avg · "+item.payload.measuredDays+"/7 days · "+item.payload.eveningDays+" evening":item.payload.eveningFallback?"Evening fallback":"Morning"]}/>
 <Line dataKey="average" name="7-day avg" stroke="#79449b" strokeDasharray="5 4" strokeWidth={2} dot={{r:2}} connectNulls={false}/>
 <Line dataKey={key} name="Measured" stroke={color} strokeWidth={3} dot={{r:4}} connectNulls={false}/></LineChart>:<BarChart data={chart}><CartesianGrid vertical={false} stroke="#e7ece8"/><XAxis dataKey="day" tick={{fontSize:12}} minTickGap={20}/><YAxis width={42} tick={{fontSize:12}}/>{key==="calories"?<Tooltip formatter={(value,_name,item)=>[value+" kcal",item.payload.nutrition.energy.partial?"Partial estimate":"Logged estimate"]}/>:<Tooltip/>}<Bar dataKey={key} fill={color} radius={[4,4,0,0]}/></BarChart>}</ResponsiveContainer>:<p className="empty">{key==="calories"?"No energy logged.":"No records for this period."}</p>}</div>{key==="calories"&&<NutritionCoverage days={chart.map(d=>d.nutrition)}/>}</section>;
 const coveredIds=new Set(plans.filter(r=>r.details.status==="completed").flatMap(r=>Array.isArray(r.details.workoutIds)?r.details.workoutIds:[]));const timelineRows=[...plans,...meals,...workouts.filter(r=>!coveredIds.has(r.id)).map(r=>({...r,details:{...r.details,status:"completed",category:"training"}}))];const scheduleTitle=date===today()?"Today's timeline":date<today()?"Daily timeline · past":"Daily plan";
 return <main><header className="top"><div className="brand"><img className="brandmark" src="/favicon.svg" alt="Daystride logo"/><span>Day<span className="accent">stride</span></span></div>
 <select aria-label="Active profile" value={profile} style={{minHeight:44,fontSize:16,maxWidth:"40%",borderRadius:10,background:"#edf5ef",color:"#174e48",border:"1px solid #bdd4c8",paddingInline:6}}
  onChange={e=>{
   const next=e.currentTarget.value;
   if((next==="primary"||next==="secondary")&&next!==profile){
    cancel();select(next);window.scrollTo({top:0,behavior:"instant"});
   }
  }}>
  <option value="primary">{labels.primary}</option><option value="secondary">{labels.secondary}</option>
 </select><button className="iconbtn" aria-label="Refresh" onClick={load}><RefreshCw size={20}/></button></header>
 <section className="intro"><h1>{tab==="Today"?(date===today()?"Your day.":"Your daily overview."):tab==="Progress"?"Your progress.":tab==="Plan"?"Your planner.":"Your data."}</h1></section><DateRail date={date} onDate={setDate}/>
 {error&&<div className="notice">{error}</div>}{busy&&<section className="panel">Refreshing records…</section>}
 {tab==="Today"&&<><div className="today-tabs" role="tablist" aria-label="Daily sections">{[["Overview",LayoutGrid],["Timeline",Clock3],["Training",Dumbbell],["Food",Utensils]].map(([t,I]:any)=><button type="button" role="tab" title={t} aria-label={t} aria-selected={todayTab===t} aria-controls="today-section" id={"daily-tab-"+t} className={todayTab===t?"active":""} key={t} onClick={()=>selectTodayTab(t)}><I size={23} aria-hidden="true"/></button>)}</div><div id="today-section" role="tabpanel" aria-labelledby={"daily-tab-"+todayTab}>
 {todayTab==="Overview"&&<><div className="metricgrid">{[[Scale,"Weight",latestWeight!=null?latestWeight+"":"—","kg",eveningFallback?"Evening fallback":latestWeight?"Morning":"No reading","weight"],[Footprints,"Steps",step?.value!=null?step.value.toLocaleString():"—","steps",step?(step.details.partial?"Partial":"Daily total"):"Not logged","steps"],[Utensils,"Food intake",meals.some(r=>r.value!=null)?Math.round(mealTotal):"—","kcal",meals.length?`${meals.length} entries · est.`:"Not logged","meal"],[Dumbbell,"Exercise",workouts.length,"activities",workouts.length?"":"Not logged","workout"]].map(([I,label,val,unit,sub,kind]:any)=><button type="button" key={kind} className={"metric "+kind} onClick={()=>kind==="meal"?selectTodayTab("Food"):kind==="workout"?selectTodayTab("Training"):document.getElementById("daily-measurements")?.scrollIntoView({behavior:"smooth",block:"start"})}><div className="metrichead"><I size={20}/><span>{label}</span></div><div className="numeric">{val}<span>{unit}</span></div>{sub&&<small>{sub}</small>}</button>)}</div>
 {goal&&<button className="overview-focus" onClick={()=>selectTodayTab("Timeline")}><div className="logicon"><Dumbbell size={20}/></div><div><small>Training focus</small><strong>{goal.title}</strong></div><ChevronRight size={20}/></button>}
 <section id="daily-measurements" className="panel"><h2>Daily measurements</h2>{list(day.filter(r=>["weight","steps","note"].includes(r.kind)),"No measurements logged.")}</section></>}
 {todayTab==="Timeline"&&<section className="panel"><div className="panelhead"><h2>{scheduleTitle}</h2><button className="smallbtn icon-only" aria-label="Open planner" title="Open planner" onClick={()=>selectTab("Plan")}><ClipboardList size={22}/></button></div>{goal&&<div className="focus"><Dumbbell size={17}/><span>{goal.title}</span></div>}<Timeline rows={timelineRows} date={date}/></section>}
 {todayTab==="Training"&&<><TrainingPlans records={day} date={date}/><Catalogue records={records}/><section className="panel"><div className="panelhead"><h2>Logged workouts & muscles</h2><span className="subtle">{workouts.length} activities</span></div><MuscleMap day={day} date={date} workouts={workouts}/><SetPoints workouts={records.filter(r=>r.kind==="workout")} date={date} today={today()}/>{workouts.length?<WorkoutTimeline workouts={workouts} plans={plans}/>:<p className="empty">No workouts logged.</p>}</section></>}
 {todayTab==="Food"&&<FoodDiary date={date} meals={meals} plans={mealPlans}/>}</div></>}
 {tab==="Progress"&&<><div className="seg">{[1,7,30].map(n=><button className={range===n?"active":""} key={n} onClick={()=>setRange(n)}>{n===1?"Day":n===7?"Week":"Month"}</button>)}</div><div className="summary"><div><strong>{period.filter(r=>r.kind==="workout").length}</strong><small>Activities</small></div><div><strong>{chart.filter(d=>d.steps!=null).length}</strong><small>Step logs</small></div><div><strong>{chart.filter(d=>d.weight!=null).length}</strong><small>Days weighed</small></div></div>{chartBox("Weight (kg)","weight","#236a56","line")}<p className="footnote">Morning preferred, evening if missing. Dashed line shows the 7-day average.
 {chart[range-1].average!==null&&<strong> {chart[range-1].average} kg · {chart[range-1].measuredDays}/7 days measured · {chart[range-1].eveningDays} evening</strong>}</p>{chartBox("Recorded steps","steps","#479e83","bar")}<p className="footnote">May include partial days.</p>{chartBox("Logged calorie estimates (kcal)","calories","#d8a15f","bar")}<ExerciseHistory records={records} end={date} profile={profile}/><section className="panel"><h2>Muscle coverage</h2><MuscleMap date={date} workouts={period.filter(r=>r.kind==="workout")}/><SetPoints workouts={records.filter(r=>r.kind==="workout")} date={date} today={today()}/></section></>}
 {tab==="Plan"&&<Planner date={date} records={records} onSelect={setDate} onOpenDay={openDay}/>}
 {tab==="Data"&&<><InstallPanel pwa={pwa} showPush={profile==="primary"}/><section className="panel"><h2>Chat-managed records</h2><p className="muted">Updated through chat.</p><button className="primary" disabled={busy||!!error} onClick={exportData}><Download size={18}/> Export this profile</button></section><EquipmentInventory records={records}/><section className="panel"><h2>Profile & notes</h2>{list(records.filter(r=>["profile","note"].includes(r.kind)&&r.details.category!=="equipment_inventory"),"No notes.")}</section><section className="panel"><h2>All records</h2><p className="muted">{records.length} records</p>{list(records,"No records.")}</section></>}
 <div className="bottomdock"><nav className="bottomnav" aria-label="Main navigation">{[[House,"Today"],[ChartNoAxesCombined,"Progress"],[ClipboardList,"Plan"],[Database,"Data"]].map(([I,t]:any)=><button className={tab===t?"selected":""} key={t} title={t} aria-label={t} aria-current={tab===t?"page":undefined} onClick={()=>selectTab(t)}><I size={25} aria-hidden="true"/></button>)}</nav></div>
 </main>
}
