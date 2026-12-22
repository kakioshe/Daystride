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
 if(date>clock.date||r.details.allDay)return true;
 const end=r.details.endTime;
 const start=actualTime(r);
 const cutoff=typeof end==="string"&&/^([01]\d|2[0-3]):[0-5]\d$/.test(end)?end:start;
 // Untimed plans cannot reliably be classified as elapsed until midnight.
 return cutoff===null||cutoff>clock.time;
}
