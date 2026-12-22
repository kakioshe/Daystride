import {env} from "cloudflare:workers";
import {kinds,type RecordItem} from "./fitness";
const db=()=>{if(!env.DB)throw Error("Database unavailable");return env.DB};
function readRow(r:any):RecordItem{return {...r,details:JSON.parse(r.details||"{}")}}
export async function listRecords(from?:string,to?:string,kind?:string){
 const filters:string[]=[];const vals:string[]=[];
 if(from){filters.push("date >= ?");vals.push(from)}
 if(to){filters.push("date <= ?");vals.push(to)}
 if(kind){filters.push("kind = ?");vals.push(kind)}
 const q="SELECT * FROM records"+(filters.length?" WHERE "+filters.join(" AND "):"")+" ORDER BY date DESC, updated DESC";
 const res=await db().prepare(q).bind(...vals).all();return res.results.map(readRow);
}
export function validate(o:any):RecordItem{
 if(!o||!kinds.includes(o.kind)||typeof o.date!=="string"||!/^\d{4}-\d{2}-\d{2}$/.test(o.date)||!Number.isFinite(Date.parse(o.date))||new Date(o.date).toISOString().slice(0,10)!==o.date||typeof o.title!=="string"||!o.title.trim()||o.title.length>500)throw Error("Invalid record: date, kind and title required");
 if(o.value!=null&&(typeof o.value!=="number"||!Number.isFinite(o.value)||o.value<0))throw Error("Value must be nonnegative or null");
 const details=o.details??{};if(typeof details!=="object"||Array.isArray(details)||JSON.stringify(details).length>10000)throw Error("Invalid details");
 const id=o.id??crypto.randomUUID();if(typeof id!=="string"||!id||id.length>100)throw Error("Invalid id");
 return {id,date:o.date,kind:o.kind,title:o.title.trim(),value:o.value??null,details,updated:new Date().toISOString()};
}
const timestampPattern = /^(\d{4}-\d{2}-\d{2})T(?:[01]\d|2[0-3]):[0-5]\d(?::[0-5]\d(?:\.\d+)?)?(?:Z|[+-](?:[01]\d|2[0-3]):[0-5]\d)$/i;
function validMealStamp(value:unknown){
 if(typeof value!=="string")return false;
 const match=timestampPattern.exec(value);
 return !!match&&Number.isFinite(Date.parse(value))&&new Date(match[1]).toISOString().slice(0,10)===match[1];
}
export async function saveRecord(input:any){const r=validate(input);
 if(r.kind==="meal"){
  const old=await db().prepare("SELECT kind,details FROM records WHERE id=?").bind(r.id).first<{kind:string,details:string}>();
  const previous=old?.kind==="meal"?JSON.parse(old.details||"{}"):null;
  const stamp=r.details.loggedAt;
  if(stamp!=null&&stamp!==previous?.loggedAt&&!validMealStamp(stamp))
   throw Error("loggedAt must be a valid ISO timestamp with a timezone");
  if(previous?.loggedAt&&!r.details.loggedAt){r.details={...r.details,loggedAt:previous.loggedAt,loggedAtSource:previous.loggedAtSource}}
  else if(!old&&!r.details.loggedAt){r.details={...r.details,loggedAt:r.updated,loggedAtSource:"database first save"}}
 }
 await db().prepare("INSERT INTO records (id,date,kind,title,value,details,updated) VALUES (?,?,?,?,?,?,?) ON CONFLICT(id) DO UPDATE SET date=excluded.date,kind=excluded.kind,title=excluded.title,value=excluded.value,details=excluded.details,updated=excluded.updated").bind(r.id,r.date,r.kind,r.title,r.value,JSON.stringify(r.details),r.updated).run();return r}
export async function removeRecord(id:string){if(!id)throw Error("id required");await db().prepare("DELETE FROM records WHERE id=?").bind(id).run();return {deleted:id}}
export async function restoreRecords(items:any[]){
 if(!Array.isArray(items)||items.length>5000)throw Error("Provide up to 5000 records");
 const rows=items.map(validate);
 if(new Set(rows.map(r=>r.id)).size!==rows.length)throw Error("Duplicate backup IDs");
 for(let i=0;i<rows.length;i+=50){await db().batch(rows.slice(i,i+50).map(r=>db().prepare("INSERT INTO records(id,date,kind,title,value,details,updated) VALUES(?,?,?,?,?,?,?) ON CONFLICT(id) DO UPDATE SET date=excluded.date,kind=excluded.kind,title=excluded.title,value=excluded.value,details=excluded.details,updated=excluded.updated").bind(r.id,r.date,r.kind,r.title,r.value,JSON.stringify(r.details),r.updated)))}return {count:rows.length}}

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
