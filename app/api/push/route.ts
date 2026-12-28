import {getPushStatus,subscribe,unsubscribe,testPush} from "../../../lib/push-store";
export const dynamic="force-dynamic";
const reply=(value:unknown,status=200)=>Response.json(value,{status,headers:{"Cache-Control":"no-store"}});
// The original subscription and delivery tables belong exclusively to primary.
function primary(r:Request){
 const ids=new URL(r.url).searchParams.getAll("profileId");
 return ids.length===1&&ids[0]==="primary";
}
export async function GET(r:Request){
 if(!r.headers.get("oai-authenticated-user-id"))return reply({error:"Sign in required"},401);
 if(!primary(r))return reply({error:"Select primary for notifications"},400);
 try{return reply(await getPushStatus())}catch{return reply({error:"Notification status unavailable"},500)}
}
export async function POST(r:Request){
 const owner=r.headers.get("oai-authenticated-user-id");
 if(!owner)return reply({error:"Sign in required"},401);
 const origin=r.headers.get("origin");
 if(!origin||origin!==new URL(r.url).origin)return reply({error:"Invalid origin"},403);
 try{
  const b=await r.json() as Record<string,unknown>;
  if(!primary(r)||b.profileId!=="primary"||b.expectedProfileId!=="primary")
   return reply({error:"Select primary for notifications"},400);
  if(b.action==="subscribe")return reply(await subscribe(owner,b.subscription));
  if(b.action==="unsubscribe")return reply(await unsubscribe(owner,b.endpoint));
  if(b.action==="test")return reply(await testPush(owner,b.endpoint));
  return reply({error:"Invalid action"},400);
 }catch{return reply({error:"Notification request failed"},400)}
}
