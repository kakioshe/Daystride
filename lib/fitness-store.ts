import {env} from "cloudflare:workers";
import {kinds,type RecordItem} from "./fitness";
const db=()=>{if(!env.DB)throw Error("Database unavailable");return env.DB};
// Legacy callers and the one-time historical import stay in the original table.
// Only these literals may be interpolated into SQL.
function tableFor(profile:unknown){
 if(profile===undefined||profile==="primary")return "records";
 if(profile==="secondary")return "secondary_records";
 throw Error("Invalid profile");
}
function checkRow(row:any,profile:unknown){
 if((row?.expectedProfileId!==undefined&&row.expectedProfileId!==profile)||
    tableFor(row?.profileId)!==tableFor(profile)||
    (row?.details?.profileId!==undefined&&tableFor(row.details.profileId)!==tableFor(profile)))
  throw Error("Profile mismatch");
}
function readRow(r:any):RecordItem{return {...r,details:JSON.parse(r.details||"{}")}}
export async function listRecords(from?:string,to?:string,kind?:string,profile?:unknown){
 const filters:string[]=[];const vals:string[]=[];
 if(from){filters.push("date >= ?");vals.push(from)}
 if(to){filters.push("date <= ?");vals.push(to)}
 if(kind){filters.push("kind = ?");vals.push(kind)}
 const q="SELECT * FROM "+tableFor(profile)+(filters.length?" WHERE "+filters.join(" AND "):"")+" ORDER BY date DESC, updated DESC";
 const res=await db().prepare(q).bind(...vals).all();return res.results.map(row=>profile===undefined?readRow(row):{...readRow(row),profileId:profile});
}
const labelId="profile-display-name";
function displayName(value:unknown){
 if(typeof value!=="string"||value.length>32||!/^[\p{L}\p{N}][\p{L}\p{N}\p{M} .’'-]*$/u.test(value))return;
 const name=value.trim();
 if(!/^(primary|secondary)$/i.test(name))return name;
}
export async function profileLabels(){
 // One indexed read per table in one statement. Never return details or other records.
 const select=(table:"records"|"secondary_records")=>
  "(SELECT CASE WHEN json_valid(details) THEN json_extract(details,'$.displayName') END FROM "+table+" WHERE id=? AND kind='profile')";
 const row=await db().prepare("SELECT "+select("records")+" AS firstName,"+select("secondary_records")+" AS secondName")
  .bind(labelId,labelId).first<{firstName:unknown,secondName:unknown}>();
 const primary=displayName(row?.firstName)??"Primary",secondary=displayName(row?.secondName)??"Secondary";
 return primary.localeCompare(secondary,"en",{sensitivity:"base"})===0
  ?{primary:"Primary",secondary:"Secondary"}:{primary,secondary};
}
export function validate(o:any):RecordItem{
 if(!o||!kinds.includes(o.kind)||typeof o.date!=="string"||!/^\d{4}-\d{2}-\d{2}$/.test(o.date)||!Number.isFinite(Date.parse(o.date))||new Date(o.date).toISOString().slice(0,10)!==o.date||typeof o.title!=="string"||!o.title.trim()||o.title.length>500)throw Error("Invalid record: date, kind and title required");
 if(o.value!=null&&(typeof o.value!=="number"||!Number.isFinite(o.value)||o.value<0))throw Error("Value must be nonnegative or null");
 const details=o.details??{};if(typeof details!=="object"||Array.isArray(details)||JSON.stringify(details).length>10000)throw Error("Invalid details");
 const id=o.id??crypto.randomUUID();if(typeof id!=="string"||!id||id.length>100)throw Error("Invalid id");
 if(id===labelId&&(o.kind!=="profile"||!displayName(details.displayName)))throw Error("Invalid display name");
 return {id,date:o.date,kind:o.kind,title:o.title.trim(),value:o.value??null,details,updated:new Date().toISOString()};
}
const timestampPattern = /^(\d{4}-\d{2}-\d{2})T(?:[01]\d|2[0-3]):[0-5]\d(?::[0-5]\d(?:\.\d+)?)?(?:Z|[+-](?:[01]\d|2[0-3]):[0-5]\d)$/i;
function validRecordStamp(value:unknown){
 if(typeof value!=="string")return false;
 const match=timestampPattern.exec(value);
 return !!match&&Number.isFinite(Date.parse(value))&&new Date(match[1]).toISOString().slice(0,10)===match[1];
}
// New writes only. Keep historical imports, backup round trips and reads lossless.
function validateDetails({kind,details:d}:RecordItem){
 if(kind!=="plan"&&kind!=="workout"&&kind!=="meal")return;
 const text=(v:unknown)=>typeof v==="string"&&!!v.trim();
 const object=(v:unknown):v is Record<string,unknown>=>!!v&&typeof v==="object"&&!Array.isArray(v);
 if(d.status!=null&&!text(d.status))throw Error("Invalid status");
 for(const time of [d.startTime,d.endTime])
  if(time!=null&&(typeof time!=="string"||!/^([01]\d|2[0-3]):[0-5]\d$/.test(time)))
   throw Error("Use HH:mm for startTime and endTime");
 if(kind==="meal"||d.category==="meal"){
  const v=d.portionFraction;
  if(v!=null){
   const raw=typeof v==="string"?v.trim():"";
   const pair=raw.match(/^(\d+)\s*\/\s*(\d+)$/);
   const n=typeof v==="number"?v:pair?Number(pair[1])/Number(pair[2]):
    /^(?:\d+|\d*\.\d+)$/.test(raw)?Number(raw):NaN;
   if(!(n>0&&n<=1))throw Error("portionFraction must be greater than zero and at most one");
  }
  return;
 }
 if(d.workoutIds!=null&&(!Array.isArray(d.workoutIds)||!d.workoutIds.every(text)))
  throw Error("workoutIds must contain nonblank IDs");
 const amount=(v:unknown,integer=false)=>v==null||(typeof v==="number"&&Number.isFinite(v)&&v>=0&&(!integer||Number.isSafeInteger(v)));
 // Planned prescriptions also support free text such as "8–10".
 const count=(v:unknown)=>amount(v,true)||(kind==="plan"&&text(v)&&!/^\s*-\d/.test(String(v)));
 function metrics(item:Record<string,unknown>){
  const reps=Array.isArray(item.reps)?item.reps:[item.reps];
  if(!reps.every(count)||![item.repsMin,item.repsMax].every(count))throw Error("Invalid reps");
  const loads=Array.isArray(item.kg)?item.kg:[item.kg];
  if(!loads.every(v=>amount(v))||!amount(item.machineLevel,true))throw Error("Invalid load or machine level");
 }
 function exercise(item:Record<string,unknown>){
  metrics(item);
  if(!Array.isArray(item.sets)&&!count(item.sets))throw Error("Invalid sets");
  for(const list of [Array.isArray(item.sets)?item.sets:null,item.setDetails]){
   if(list==null)continue;
   if(!Array.isArray(list))throw Error("Invalid sets");
   for(const set of list){
    if(!object(set))throw Error("Invalid sets");
    metrics(set);
   }
  }
 }
 exercise(d);
 if(d.exercises!=null){
  for(const item of Array.isArray(d.exercises)?d.exercises:[d.exercises]){
   if(text(item))continue;
   if(!object(item)||(item.name!=null&&!text(item.name))||(item.exerciseId!=null&&!text(item.exerciseId)))
    throw Error("Invalid exercise details");
   exercise(item);
  }
 }
}
export async function saveRecord(input:any,profile?:unknown){
 checkRow(input,profile);
 const table=tableFor(profile);
 const r=validate(input);
 validateDetails(r);
 if(r.kind==="meal"||r.kind==="weight"){
  const old=await db().prepare(`SELECT kind,details FROM ${table} WHERE id=?`).bind(r.id).first<{kind:string,details:string}>();
  const previous=old?.kind===r.kind?JSON.parse(old.details||"{}"):null;
  const stamp=r.details.loggedAt;
  if(stamp!=null&&stamp!==previous?.loggedAt&&!validRecordStamp(stamp))
   throw Error("loggedAt must be a valid ISO timestamp with a timezone");
  if(previous?.loggedAt&&!r.details.loggedAt){r.details={...r.details,loggedAt:previous.loggedAt,loggedAtSource:previous.loggedAtSource}}
  else if(r.kind==="weight"&&previous?.loggedAt&&stamp===previous.loggedAt&&r.details.loggedAtSource==null)
   r.details.loggedAtSource=previous.loggedAtSource;
  else if(r.kind==="meal"&&!old&&!r.details.loggedAt){r.details={...r.details,loggedAt:r.updated,loggedAtSource:"database first save"}}
 }
 const d=r.details,event=d.calendarEventId??d.eventId;
 const identifier=(v:unknown)=>typeof v==="string"&&!!v.trim();
 // The guard and write share a single SQLite statement to avoid a read/write race.
 // Neither a legacy calendarId alone nor a series or title identifies an event.
 const guard=r.kind==="plan"&&d.status==="scheduled"&&!d.superseded&&!d.allDay&&
  ["event","work"].includes(d.category)&&identifier(d.calendarId)&&identifier(event)&&
  d.startTime!=null&&(d.occurrenceId==null||identifier(d.occurrenceId));
 const source=guard?`SELECT ?,?,?,?,?,?,? WHERE NOT EXISTS (
   SELECT 1 FROM ${table} WHERE kind='plan' AND date=? AND id<>?
    AND json_extract(details,'$.status')='scheduled'
    AND json_extract(details,'$.category') IN ('event','work')
    AND COALESCE(json_extract(details,'$.superseded'),0)=0
    AND COALESCE(json_extract(details,'$.allDay'),0)=0
    AND json_extract(details,'$.calendarId')=?
    AND COALESCE(json_extract(details,'$.calendarEventId'),json_extract(details,'$.eventId'))=?
    AND json_extract(details,'$.occurrenceId') IS ?
    AND json_extract(details,'$.startTime')=?
  )`:"VALUES (?,?,?,?,?,?,?)";
 const sql=`INSERT INTO ${table} (id,date,kind,title,value,details,updated) ${source}
  ON CONFLICT(id) DO UPDATE SET date=excluded.date,kind=excluded.kind,title=excluded.title,
  value=excluded.value,details=excluded.details,updated=excluded.updated`;
 const values=[r.id,r.date,r.kind,r.title,r.value,JSON.stringify(d),r.updated];
 if(guard){
  const saved=await db().prepare(sql+" RETURNING id").bind(...values,r.date,r.id,d.calendarId,event,d.occurrenceId??null,d.startTime).first();
  if(!saved)throw Error("Calendar occurrence already scheduled. Query and reuse the existing record ID.");
 }else await db().prepare(sql).bind(...values).run();
 return profile===undefined?r:{...r,profileId:profile};
}
export async function removeRecord(id:string,profile?:unknown){if(!id)throw Error("id required");await db().prepare(`DELETE FROM ${tableFor(profile)} WHERE id=?`).bind(id).run();return {deleted:id}}
export async function restoreRecords(items:any[],profile?:unknown){
 const table=tableFor(profile);
 if(!Array.isArray(items)||items.length>5000)throw Error("Provide up to 5000 records");
 const rows=items.map((item,index)=>{
  if(typeof item?.id!=="string"||!item.id.trim())throw Error("Backup record "+(index+1)+" requires a nonblank ID");
  checkRow(item,profile);
  const row=validate(item);
  if(item.updated!=null&&!validRecordStamp(item.updated))
   throw Error("Backup record "+(index+1)+" requires a valid updated timestamp with timezone");
  return {...row,updated:item.updated??null};
 });
 if(new Set(rows.map(r=>r.id)).size!==rows.length)throw Error("Duplicate backup IDs");
 if(!rows.length)return {count:0};
 // D1 batch is one transaction and one invocation query. Never split it.
 // Legacy inserts require a storage timestamp. Keep prior edits on conflict
 // and never infer loggedAt or other activity timestamps from restore time.
 const database=db(),restoredAt=new Date().toISOString();
 const sql=`INSERT INTO ${table}(id,date,kind,title,value,details,updated)
  VALUES(?,?,?,?,?,?,?) ON CONFLICT(id) DO UPDATE SET
  date=excluded.date,kind=excluded.kind,title=excluded.title,value=excluded.value,
  details=excluded.details,updated=COALESCE(?,${table}.updated)`;
 try{
  await database.batch(rows.map(r=>database.prepare(sql).bind(
   r.id,r.date,r.kind,r.title,r.value,JSON.stringify(r.details),r.updated??restoredAt,r.updated)));
 }catch{
  throw Error("Backup restore could not be confirmed. Check the records before retrying.");
 }
 return {count:rows.length};
}

export async function ensureMigration(){
 const e=env as unknown as Record<string,string|undefined>,n=Number(e.DAYSTRIDE_IMPORT_COUNT||"0");
 if(!Number.isInteger(n)||n<1||n>64)return;
 const d=db(), marker=await d.prepare("SELECT id FROM site_migration WHERE id=?").bind("legacy-daystride").first();
 if(marker)return;
 const all:any[]=[];for(let i=0;i<n;i++){const chunk=e["DAYSTRIDE_IMPORT_"+i];if(!chunk)throw Error("Missing migration chunk");const r=JSON.parse(chunk);if(!Array.isArray(r))throw Error("Invalid migration chunk");all.push(...r)}
 const rows=all.map(x=>({...validate(x),updated:typeof x.updated==="string"?x.updated:new Date().toISOString()}));
 if(new Set(rows.map(r=>r.id)).size!==rows.length)throw Error("Duplicate migration IDs");
 await d.batch([...rows.map(r=>d.prepare("INSERT OR IGNORE INTO records(id,date,kind,title,value,details,updated) VALUES(?,?,?,?,?,?,?)").bind(r.id,r.date,r.kind,r.title,r.value,JSON.stringify(r.details),r.updated)),d.prepare("INSERT OR IGNORE INTO site_migration(id,completed,record_count) VALUES(?,?,?)").bind("legacy-daystride",new Date().toISOString(),rows.length)]);
}
