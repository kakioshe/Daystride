import type {RecordItem} from "./fitness";
const localDate=new Intl.DateTimeFormat("en-CA",{timeZone:"Australia/Brisbane",year:"numeric",month:"2-digit",day:"2-digit"});
const localTime=new Intl.DateTimeFormat("en-GB",{timeZone:"Australia/Brisbane",hour:"2-digit",minute:"2-digit",hourCycle:"h23"});
export function actualTime(r:RecordItem):string|null {
 const t=r.details.startTime;
 return typeof t==="string"&&/^([01]\d|2[0-3]):[0-5]\d$/.test(t)?t:null;
}
export function recordedTime(r:RecordItem):{date:string,time:string}|null {
 const stamp=r.details.loggedAt;
 if(r.kind!=="meal"||typeof stamp!=="string"||!Number.isFinite(Date.parse(stamp))||!/(Z|[+-]\d{2}:\d{2})$/.test(stamp))return null;
 const d=new Date(stamp);
 return {date:localDate.format(d),time:localTime.format(d)};
}
export function mealTimelineTime(r:RecordItem):string|null {
 const recorded=recordedTime(r);
 return actualTime(r)??(recorded?.date===r.date?recorded.time:null);
}
export function mealTimeLabel(r:RecordItem):string {
 const t=actualTime(r),logged=recordedTime(r);
 if(t)return (r.details.timeApproximate?"~":"")+t;
 if(logged?.date===r.date)return logged.time;
 return "No time";
}
export function loggedLabel(r:RecordItem):string|null {
 const logged=recordedTime(r);
 return logged?"Logged "+(logged.date===r.date?"":logged.date+" · ")+logged.time:null;
}
