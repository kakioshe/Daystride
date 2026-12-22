import type {RecordItem} from "./fitness";
import {actualTime} from "./meal-time";

const brisbaneDate=new Intl.DateTimeFormat("en-CA",{timeZone:"Australia/Brisbane",year:"numeric",month:"2-digit",day:"2-digit"});
const brisbaneTime=new Intl.DateTimeFormat("en-GB",{timeZone:"Australia/Brisbane",hour:"2-digit",minute:"2-digit",hourCycle:"h23"});
export function brisbaneClock(now=new Date()){
 return {date:brisbaneDate.format(now),time:brisbaneTime.format(now)};
}
export function timelineVisible(r:RecordItem,date:string,clock:ReturnType<typeof brisbaneClock>){
 if(r.kind!=="plan"||r.details.status==="completed")return true;
 if(date<clock.date)return false;
 if(r.details.status==="scheduled"&&r.details.calendarId&&!r.details.superseded)return true;
 if(date>clock.date||r.details.allDay)return true;
 const end=r.details.endTime;
 const start=actualTime(r);
 const cutoff=typeof end==="string"&&/^([01]\d|2[0-3]):[0-5]\d$/.test(end)?end:start;
 // Untimed plans cannot reliably be classified as elapsed until midnight.
 return cutoff===null||cutoff>clock.time;
}

// A synced occurrence can have both a scheduled copy and a completed plan.
export function visibleTimelineRows(rows:RecordItem[],date:string,clock:ReturnType<typeof brisbaneClock>){
 const visible:RecordItem[]=[];
 const occurrences=new Map<string,number>();
 for(const row of rows){
  if(!timelineVisible(row,date,clock))continue;
  const {calendarId,status,startTime}=row.details;
  if(row.kind==="plan"&&calendarId&&(status==="scheduled"||status==="completed")){
   const key=JSON.stringify([calendarId,row.date,startTime]);
   const index=occurrences.get(key);
   if(index!==undefined){
    if(status==="completed"&&visible[index].details.status!=="completed")visible[index]=row;
    continue;
   }
   occurrences.set(key,visible.length);
  }
  visible.push(row);
 }
 return visible;
}
