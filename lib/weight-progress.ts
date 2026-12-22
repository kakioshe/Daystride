import type {RecordItem} from "./fitness";

// Records already carry a Brisbane calendar date. Editing a row must not move it.
export function measuredWeight(records:RecordItem[],date:string):number|null{
 const measured=records.filter(r=>r.date===date&&r.kind==="weight"&&!r.details.estimated&&
  typeof r.value==="number"&&Number.isFinite(r.value)&&r.value>0);
 return (measured.find(r=>r.details.time==="morning")??measured[0])?.value??null;
}
