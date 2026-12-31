import {dailySteps} from "../../lib/daily-steps";
import {catalogueMatch} from "../../lib/technique";
import {listRecords,saveRecord,removeRecord,ensureMigration,restoreRecords} from "../../lib/fitness-store";
import {getPushStatus,updatePrefs} from "../../lib/push-store";
export const dynamic="force-dynamic";
const lookup="lookup_exercise_guides";
const profileId={type:"string",enum:["primary","secondary"],description:"Omitted selects the original profile. For writes repeat the selected profile in expectedProfileId."};
const writeScope={profileId,expectedProfileId:{type:"string",enum:["primary","secondary"]}};
const tools=[
 {name:lookup,description:"Check before planning exercises, warm-ups and cooldowns. Supply 1–20 names or canonical exerciseIds in order. Reuse matched exerciseIds. Both fields must agree. Equipment diagrams are not human poses. Never infer a guide for unresolved entries.",
  annotations:{readOnlyHint:true,openWorldHint:false},
  inputSchema:{type:"object",additionalProperties:false,required:["exercises"],properties:{
   exercises:{type:"array",minItems:1,maxItems:20,items:{type:"object",additionalProperties:false,
    properties:{name:{type:"string",minLength:1,maxLength:120},exerciseId:{type:"string",minLength:1,maxLength:120}},
    anyOf:[{required:["name"]},{required:["exerciseId"]}]}}
  }}},
{name:"get_notification_status",description:"Primary profile only. Read Daystride notification preferences, device count and scheduler health. Never returns subscription endpoints or private keys.",inputSchema:{type:"object",properties:{}}},
{name:"set_notification_preferences",description:"Primary profile only. Update only provided notification preferences at the user’s request. Every ten minutes the scheduler checks eligible timed plans starting within the next twenty minutes, excluding calendar-linked events. showTitle defaults to false for lock-screen privacy.",inputSchema:{type:"object",properties:{enabled:{type:"boolean"},showTitle:{type:"boolean"},categories:{type:"array",items:{type:"string",enum:["event","work","activity","training","meal"]}}}}},
{name:"query_fitness_records",description:"Retrieve actual logged fitness data by optional inclusive Brisbane date range and record kind. For daily step totals set dailySteps=true with kind steps. Never sum raw logs. Missing values are unknown.",inputSchema:{type:"object",properties:{dailySteps:{type:"boolean"},profileId,from:{type:"string"},to:{type:"string"},kind:{type:"string",enum:["weight","steps","meal","workout","plan","note","profile"]}}}},
{name:"upsert_fitness_record",description:"Create or edit a user-reported record in the private fitness hub. For training plans check lookup_exercise_guides first and reuse matched exerciseIds. Reuse id for edits. Use null for missing numeric amounts; value is kg for weight, daily total for steps, estimated kcal for meal, minutes for workout. Details can contain proteinG, muscles, sets, reps, kg, status, time, estimated, notes, source. For plans use category (event, work, activity, training, training_goal, meal), startTime/endTime (local HH:mm or null), allDay, status (scheduled, planned, suggested, completed, cancelled), calendarId; workoutIds array for grouped completed training sessions so timeline does not double count. For actual records use startTime and timeApproximate when known. For meals, pass details.loggedAt as the ISO 8601 timestamp (with timezone) of the user report when available; first-save time is automatically recorded otherwise and preserved across edits. Distinguish consumed time from logged time; never infer a meal time from a record update. Never fabricate missing times or claim planned meals eaten.",inputSchema:{type:"object",properties:{...writeScope,id:{type:"string"},date:{type:"string"},kind:{type:"string",enum:["weight","steps","meal","workout","plan","note","profile"]},title:{type:"string"},value:{type:["number","null"]},details:{type:"object",additionalProperties:true}},required:["date","kind","title"]}},
{name:"delete_fitness_record",description:"Remove a record by id only when the user requests deletion.",inputSchema:{type:"object",properties:{...writeScope,id:{type:"string"}},required:["id"]}},
{name:"restore_fitness_backup",description:"Restore a private Daystride JSON backup only when the user explicitly requests restoration. Match the selected profile to the backup and every row. Untagged backups belong to primary only. Matching IDs in that profile are replaced.",inputSchema:{type:"object",properties:{...writeScope,records:{type:"array",items:{type:"object",additionalProperties:true}}},required:["records"]}}
];
function rpcError(id:string|number|null,code:number,message:string){
 return Response.json({jsonrpc:"2.0",id,error:{code,message}},{headers:{"Cache-Control":"no-store"}});
}
function object(value:unknown):value is Record<string,unknown>{
 return value!==null&&typeof value==="object"&&!Array.isArray(value);
}
// Only exact, application-defined validation messages are safe to return.
// Never stringify an unexpected exception or echo arbitrary suffixes.
const publicErrors=new Set([
 "Invalid profile","Profile mismatch","Invalid display name",
 "Calendar occurrence already scheduled. Query and reuse the existing record ID.",
 "Invalid status","Use HH:mm for startTime and endTime","portionFraction must be greater than zero and at most one",
 "workoutIds must contain nonblank IDs","Invalid reps","Invalid load or machine level","Invalid sets","Invalid exercise details",
 "Authenticated owner required","Unknown tool","Invalid record: date, kind and title required",
 "Value must be nonnegative or null","Invalid details","Invalid id","id required",
 "loggedAt must be a valid ISO timestamp with a timezone","Provide up to 5000 records",
 "Duplicate backup IDs","Backup restore could not be confirmed. Check the records before retrying.",
 "Invalid notification preferences","enabled must be boolean","showTitle must be boolean",
 "Invalid notification categories"
]);
function toolError(error:unknown){
 if(error instanceof Error&&typeof error.message==="string"){
  const message=error.message;
  if(publicErrors.has(message)||/^Backup record [1-9][0-9]{0,3} requires a (nonblank ID|valid updated timestamp with timezone)$/.test(message))
   return "Error: "+message;
 }
 return "Tool request failed";
}
export async function POST(r:Request){
 let b:unknown;
 try{b=await r.json()}catch{return rpcError(null,-32700,"Parse error")}
 if(!object(b))return rpcError(null,-32600,"Invalid Request");
 const id=b.id??null;
 if(id!==null&&typeof id!=="string"&&(typeof id!=="number"||!Number.isFinite(id)))
  return rpcError(null,-32600,"Invalid Request");
 // Keep legacy clients that omit the version field compatible.
 if((b.jsonrpc!==undefined&&b.jsonrpc!=="2.0")||typeof b.method!=="string"||!b.method.trim())
  return rpcError(id,-32600,"Invalid Request");
 const params=b.params;
 if(params!==undefined&&!object(params))return rpcError(id,-32602,"Invalid params");
 const ok=(result:any)=>Response.json({jsonrpc:"2.0",id,result},{headers:{"Cache-Control":"no-store"}});
 try{
 // Metadata must work before the records database is available.
 if(b.method==="server/discover")return ok({supportedVersions:["2026-07-28"],capabilities:{tools:{}}});
 if(b.method==="initialize")return ok({protocolVersion:"2026-07-28",capabilities:{tools:{}},serverInfo:{name:"Daystride",version:"2.0.0"}});
 if(b.method==="tools/list")return ok({tools});
 if(b.method==="tools/call"){try{
 if(!r.headers.get("oai-authenticated-user-id"))throw Error("Authenticated owner required");
 if(!params||typeof params.name!=="string"||!params.name.trim()||
    (params.arguments!==undefined&&!object(params.arguments)))
  return rpcError(id,-32602,"Invalid params");
 const a:Record<string,any>=params.arguments??{};
 if(params.name===lookup){
  const rows:unknown=a.exercises;
  if(Object.keys(a).length!==1||!Array.isArray(rows)||!rows.length||rows.length>20||
   !rows.every(row=>object(row)&&Object.keys(row).length>0&&Object.entries(row).every(([key,value])=>
    (key==="name"||key==="exerciseId")&&typeof value==="string"&&value.length<=120&&value.trim())))
   return rpcError(id,-32602,"Invalid params");
  const results=rows.map(row=>catalogueMatch(row));
  const coverage={requested:results.length,matched:results.filter(r=>r.match!=="unresolved").length,
   illustratedWithInstructions:results.filter(r=>r.illustration&&r.instructions).length};
  return ok({content:[{type:"text",text:JSON.stringify({coverage,results})}]});
 }
 const profile=a.profileId;
 if(profile!==undefined&&profile!=="primary"&&profile!=="secondary")throw Error("Invalid profile");
 const mutation=["upsert_fitness_record","delete_fitness_record","restore_fitness_backup"].includes(params.name);
 if(!mutation&&a.expectedProfileId!==undefined)throw Error("Profile mismatch");
 if(mutation&&profile!==a.expectedProfileId)throw Error("Profile mismatch");
 if(!mutation&&params.name!=="query_fitness_records"&&profile!==undefined)throw Error("Invalid profile");
 if(params.name==="restore_fitness_backup"&&Object.keys(a).some(key=>
   !["records","profileId","expectedProfileId","version","exportedAt"].includes(key)))
  throw Error("Invalid profile");
 if(profile!=="secondary")await ensureMigration();
 let data;
 switch(params.name){case "get_notification_status":data=await getPushStatus();break;case "set_notification_preferences":data=await updatePrefs(a);break;case "query_fitness_records":{
  const rows=await listRecords(a.from,a.to,a.kind,profile);
  if(a.dailySteps===true&&a.kind==="steps"){
   const dates=new Set<string>(rows.map(r=>r.date));
   if(a.from&&a.from===a.to)dates.add(a.from);
   data=[...dates].map(date=>dailySteps(rows,date,profile));
  }else data=rows;
  break;
 }case "upsert_fitness_record":data=await saveRecord(a,profile);break;case "delete_fitness_record":data=await removeRecord(a.id,profile);break;case "restore_fitness_backup":data=await restoreRecords(a.records,profile);break;default:throw Error("Unknown tool")}
 return ok({content:[{type:"text",text:JSON.stringify(data)}]});
 }catch(e){return ok({isError:true,content:[{type:"text",text:toolError(e)}]})}}
 return rpcError(id,-32601,"Method not found");
 }catch{return rpcError(id,-32603,"Internal error")}
}
