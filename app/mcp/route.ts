import {listRecords,saveRecord,removeRecord,ensureMigration,restoreRecords} from "../../lib/fitness-store";
import {getPushStatus,updatePrefs} from "../../lib/push-store";
export const dynamic="force-dynamic";
const tools=[
{name:"get_notification_status",description:"Read Daystride notification preferences, device count and scheduler health. Never returns subscription endpoints or private keys.",inputSchema:{type:"object",properties:{}}},
{name:"set_notification_preferences",description:"Update only provided notification preferences at the user’s request. Notifications dispatch ten minutes before eligible timed plans, excluding calendar-linked events. showTitle defaults to false for lock-screen privacy.",inputSchema:{type:"object",properties:{enabled:{type:"boolean"},showTitle:{type:"boolean"},categories:{type:"array",items:{type:"string",enum:["event","work","activity","training","meal"]}}}}},
{name:"query_fitness_records",description:"Retrieve actual logged fitness data by optional inclusive Brisbane date range and record kind. Missing values are unknown; do not invent them.",inputSchema:{type:"object",properties:{from:{type:"string"},to:{type:"string"},kind:{type:"string",enum:["weight","steps","meal","workout","plan","note","profile"]}}}},
{name:"upsert_fitness_record",description:"Create or edit a user-reported record in the private fitness hub. Reuse id for edits. Use null for missing numeric amounts; value is kg for weight, daily total for steps, estimated kcal for meal, minutes for workout. Details can contain proteinG, muscles, sets, reps, kg, status, time, estimated, notes, source. For plans use category (event, work, activity, training, training_goal, meal), startTime/endTime (local HH:mm or null), allDay, status (scheduled, planned, suggested, completed, cancelled), calendarId; workoutIds array for grouped completed training sessions so timeline does not double count. For actual records use startTime and timeApproximate when known. For meals, pass details.loggedAt as the ISO 8601 timestamp (with timezone) of the user report when available; first-save time is automatically recorded otherwise and preserved across edits. Distinguish consumed time from logged time; never infer a meal time from a record update. Never fabricate missing times or claim planned meals eaten.",inputSchema:{type:"object",properties:{id:{type:"string"},date:{type:"string"},kind:{type:"string",enum:["weight","steps","meal","workout","plan","note","profile"]},title:{type:"string"},value:{type:["number","null"]},details:{type:"object",additionalProperties:true}},required:["date","kind","title"]}},
{name:"delete_fitness_record",description:"Remove a record by id only when the user requests deletion.",inputSchema:{type:"object",properties:{id:{type:"string"}},required:["id"]}},
{name:"restore_fitness_backup",description:"Restore a private Daystride JSON backup only when the user explicitly requests restoration. Matching record IDs are replaced.",inputSchema:{type:"object",properties:{records:{type:"array",items:{type:"object",additionalProperties:true}}},required:["records"]}}
];
export async function POST(r:Request){
 const b:any=await r.json();const id=b.id??null;
 const ok=(result:any)=>Response.json({jsonrpc:"2.0",id,result});
 if(b.method==="server/discover"){await ensureMigration();return ok({supportedVersions:["2026-07-28"],capabilities:{tools:{}}});}
 if(b.method==="initialize")return ok({protocolVersion:"2026-07-28",capabilities:{tools:{}},serverInfo:{name:"Daystride",version:"2.0.0"}});
 if(b.method==="tools/list"){await ensureMigration();return ok({tools});}
 if(b.method==="tools/call"){try{
 if(!r.headers.get("oai-authenticated-user-id"))throw Error("Authenticated owner required");
 await ensureMigration();const a=b.params?.arguments??{};let data;
 switch(b.params?.name){case "get_notification_status":data=await getPushStatus();break;case "set_notification_preferences":data=await updatePrefs(a);break;case "query_fitness_records":data=await listRecords(a.from,a.to,a.kind);break;case "upsert_fitness_record":data=await saveRecord(a);break;case "delete_fitness_record":data=await removeRecord(a.id);break;case "restore_fitness_backup":data=await restoreRecords(a.records);break;default:throw Error("Unknown tool")}
 return ok({content:[{type:"text",text:JSON.stringify(data)}]});
 }catch(e){return ok({isError:true,content:[{type:"text",text:String(e)}]})}}
 return Response.json({jsonrpc:"2.0",id,error:{code:-32601,message:"Method not found"}});
}
