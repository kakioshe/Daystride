import type {RecordItem} from "./fitness";
import type {exerciseCatalogue} from "./technique";

type Exercise=typeof exerciseCatalogue[number];
type Availability="confirmed"|"conditional"|"missing"|"unknown";
const key=(value:unknown)=>typeof value==="string"?value.trim().toLowerCase().replace(/[\s_‐‑–—-]+/g,"-"):"";
const aliases=new Map([
 ["flat-weight-bench","flat-bench"],
 ["pair-of-dumbbells","dumbbell-pair"],["dumbbells","dumbbell-pair"],
 ["adjustable-dumbbells","dumbbell-pair"],["single-dumbbell","dumbbell"],
 ["machine-shoulder-press","shoulder-press-machine"],["shoulder-press","shoulder-press-machine"],
 ["pec-deck","pec-fly-machine"],["pec-deck-machine","pec-fly-machine"],["pec-fly","pec-fly-machine"],
 ["leg-developer","leg-extension-machine"],["seated-leg-extension","leg-extension-machine"],["leg-extension","leg-extension-machine"],
 ["leg-press","leg-press-machine"],["seated-leg-press","leg-press-machine"],
 ["chest-press","chest-press-machine"],["seated-chest-press","chest-press-machine"],
 ["lat-pulldown","lat-pulldown-machine"],["lat-pull-down-machine","lat-pulldown-machine"],
 ["seated-row","seated-row-machine"],["seated-cable-row","seated-row-machine"]
]);
const canonical=(value:unknown)=>aliases.get(key(value))??key(value);

function availability(item:any):Availability{
 const status=key(item?.verification);
 if(["missing","unavailable","absent","not-available"].includes(status)||item?.available===false||item?.quantity===0)return "missing";
 if(item?.attachmentsConfirmed===false||item?.attachmentConfirmed===false||
    /attachment|unconfirmed|conditional|check|uncertain|unknown|not verified/i.test(String(item?.notes??"")))return "conditional";
 return ["confirmed","verified","available","confirmed-available"].includes(status)?"confirmed":"conditional";
}

// Use the same first matching profile as the inventory view. Never pool locations.
export function equipmentMatch(exercise:Exercise,records:RecordItem[],location:string){
 const inventory=records.find(r=>r.kind==="profile"&&r.details.category==="equipment_inventory"&&
  key(location)&&key(r.details.location)===key(location))?.details.equipment;
 const requirements=exercise.requiredEquipmentIds.map(id=>{
  const choices=[id,...exercise.alternatives.filter(a=>a.insteadOf===id).map(a=>a.equipmentId)];
  if(id==="dumbbell")choices.push("dumbbell-pair");
  let status:Availability=Array.isArray(inventory)?"missing":"unknown";
  for(const item of Array.isArray(inventory)?inventory:[]){
   const state=availability(item);
   if(state==="missing")continue;
   const gear=canonical(item?.equipmentId??item?.name??item);
   if(choices.includes(gear)){
    if(id==="dumbbell-pair"&&item?.quantity===1)continue;
    status=state;
    if(state==="confirmed")break;
   }else if(choices.includes("flat-bench")&&["weight-bench","adjustable-bench","bench"].includes(gear)){
    status="conditional";
   }else if(exercise.type==="machine"&&Array.isArray(item?.exercises)&&
    item.exercises.some((name:unknown)=>[exercise.name,...exercise.aliases].some(alias=>key(name)===key(alias)))){
    // An exercise listing alone does not establish that the attachment is present.
    status="conditional";
   }
  }
  return {id,status};
 });
 const status:Availability=requirements.some(r=>r.status==="missing")?"missing":
  requirements.some(r=>r.status==="unknown")?"unknown":
  requirements.some(r=>r.status==="conditional")?"conditional":"confirmed";
 return {status,requirements};
}
