import {env} from "cloudflare:workers";
import {buildPushPayload, type PushSubscription} from "@block65/webcrypto-web-push";
import {LOOKAHEAD_MS, DEFAULT_PREFERENCES, validatePreferences, reminderFor, type Preferences} from "./reminder-policy";
import type {RecordItem} from "./fitness";
const db=()=>{if(!env.DB)throw Error("Database unavailable");return env.DB};
const getEnv=()=>env as unknown as Record<string,string|undefined>;
const stamp=()=>new Date().toISOString();
type Sub = {id:string; endpoint:string;p256dh:string;auth:string;owner:string};
type Status = {lastRun?:string; lastSuccess?:string; accepted?:number; failed?:number; skipped?:number; lastError?:string; lastSent?:string};
export async function getPrefs():Promise<Preferences>{
  const row=await db().prepare("SELECT value FROM push_settings WHERE id='preferences'").first<{value:string}>();
  return row ? validatePreferences(JSON.parse(row.value)) : DEFAULT_PREFERENCES;
}
async function putSetting(id:string,value:unknown){await db().prepare("INSERT INTO push_settings(id,value) VALUES(?,?) ON CONFLICT(id) DO UPDATE SET value=excluded.value").bind(id,JSON.stringify(value)).run()}
export async function updatePrefs(input:unknown){const value=validatePreferences(input,await getPrefs());await putSetting("preferences",value);return value}
export async function getHealth():Promise<Status>{const row=await db().prepare("SELECT value FROM push_settings WHERE id='health'").first<{value:string}>(); return row?JSON.parse(row.value):{}}
export async function getPushStatus(){const count=await db().prepare("SELECT COUNT(*) AS n FROM push_subscriptions").first<{n:number}>();const health=await getHealth();return {configured:!!(getEnv().VAPID_PUBLIC_KEY&&getEnv().VAPID_PRIVATE_KEY&&getEnv().PUSH_DISPATCH_SECRET),publicKey:getEnv().VAPID_PUBLIC_KEY??null,preferences:await getPrefs(),devices:count?.n??0,health}}
const base64url=/^[A-Za-z0-9_-]+$/;
function validateSubscription(input:unknown):PushSubscription{
  const s=input as PushSubscription;
  if(!s||typeof s.endpoint!=="string"||s.endpoint.length>2048||typeof s.keys?.p256dh!=="string"||typeof s.keys?.auth!=="string")throw Error("Invalid subscription");
  const u=new URL(s.endpoint);
  // Explicit push-provider hosts, HTTPS, no redirects or arbitrary server-side fetches.
  const host=u.hostname.toLowerCase();
  const allowed=host==="fcm.googleapis.com"||host==="updates.push.services.mozilla.com"||host==="push.services.mozilla.com"||host==="web.push.apple.com"||host.endsWith(".push.apple.com")||host.endsWith(".notify.windows.com");
  if(!allowed||u.protocol!=="https:"||u.port||u.username||u.password||u.hash||!base64url.test(s.keys.p256dh)||s.keys.p256dh.length!==87||!base64url.test(s.keys.auth)||s.keys.auth.length!==22)throw Error("Unsupported subscription");
  return {endpoint:s.endpoint,expirationTime:null,keys:{p256dh:s.keys.p256dh,auth:s.keys.auth}};
}
async function hash(value:string){return Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",new TextEncoder().encode(value))),n=>n.toString(16).padStart(2,"0")).join("")}
export async function subscribe(owner:string,input:unknown){
  const s=validateSubscription(input),id=await hash(s.endpoint);
  await db().prepare("INSERT INTO push_subscriptions(id,endpoint,p256dh,auth,owner,updated) VALUES(?,?,?,?,?,?) ON CONFLICT(id) DO UPDATE SET p256dh=excluded.p256dh,auth=excluded.auth,owner=excluded.owner,updated=excluded.updated").bind(id,s.endpoint,s.keys.p256dh,s.keys.auth,owner,stamp()).run();
  return {registered:true};
}
export async function unsubscribe(owner:string,endpoint:unknown){if(typeof endpoint!=="string"||endpoint.length>2048)throw Error("Invalid endpoint");await db().prepare("DELETE FROM push_subscriptions WHERE id=? AND owner=?").bind(await hash(endpoint),owner).run();return {removed:true}}
export async function authorizedDispatch(request:Request){const expected=getEnv().PUSH_DISPATCH_SECRET;const supplied=request.headers.get("x-daystride-dispatch");if(!expected||!supplied||supplied.length!==expected.length)return false;const [a,b]=await Promise.all([crypto.subtle.digest("SHA-256",new TextEncoder().encode(expected)),crypto.subtle.digest("SHA-256",new TextEncoder().encode(supplied))]);let diff=0;const x=new Uint8Array(a),y=new Uint8Array(b);for(let i=0;i<x.length;i++)diff|=x[i]^y[i];return diff===0}
async function send(s:Sub,payload:{title:string;body:string;date:string;tag:string},ttl:number){
 const e=getEnv();if(!e.VAPID_PUBLIC_KEY||!e.VAPID_PRIVATE_KEY)throw Error("Push keys not configured");
 const subscription=validateSubscription({endpoint:s.endpoint,keys:{p256dh:s.p256dh,auth:s.auth}});
 const request=await buildPushPayload({data:JSON.stringify(payload),options:{ttl,urgency:"normal"}},subscription,{subject:e.VAPID_SUBJECT??"https://daystride.example",publicKey:e.VAPID_PUBLIC_KEY,privateKey:e.VAPID_PRIVATE_KEY});
 const response=await fetch(s.endpoint,{...request,redirect:"error",signal:AbortSignal.timeout(10000)});
 if(response.status===404||response.status===410){await db().prepare("DELETE FROM push_subscriptions WHERE id=?").bind(s.id).run();return "expired"}
 return response.ok ? "accepted" : "failed";
}
function localDate(ms:number){return new Date(ms+10*3600000).toISOString().slice(0,10)}
// Send only after an atomic insert, with terminal outcomes recorded. An uncertain
// network result is not retried: exactly-once delivery cannot be guaranteed and
// an accidental duplicate is worse than a missed reminder.
export async function dispatch(){
 const now=Date.now(), previous=await getHealth(), health:Status={...previous,lastRun:stamp(),accepted:0,failed:0,skipped:0};
 let subs:Sub[]|undefined;
 try{
  const prefs=await getPrefs();
  if(prefs.enabled){
   const rows=await db().prepare("SELECT * FROM records WHERE kind='plan' AND date>=? AND date<=?").bind(localDate(now),localDate(now+LOOKAHEAD_MS)).all<Omit<RecordItem,"details"> & {details:string}>();
   for(const row of rows.results){
    const rec={...row,details:JSON.parse(row.details||"{}")} as RecordItem;
    const item=reminderFor(rec,Date.now(),prefs);if(!item)continue;
    if(!subs){
     await putSetting("health",health);
     subs=(await db().prepare("SELECT * FROM push_subscriptions").all<Sub>()).results;
    }
    for(const sub of subs){
      // Re-read immediately before claim to handle edits/completion/cancellation.
      const fresh=await db().prepare("SELECT * FROM records WHERE id=?").bind(rec.id).first<Omit<RecordItem,"details"> & {details:string}>();
      const due=fresh&&reminderFor({...fresh,details:JSON.parse(fresh.details||"{}")} as RecordItem,Date.now(),await getPrefs());
      if(!due||due.key!==item.key){health.skipped!++;continue}
      const id=await hash(due.key+":"+sub.id);
      const claim=await db().prepare("INSERT OR IGNORE INTO push_deliveries(id,subscription_id,scheduled_at,status,updated) VALUES(?,?,?,?,?)").bind(id,sub.id,due.due,"claimed",stamp()).run();
      if(!claim.meta.changes){health.skipped!++;continue}
      let result="failed";
      try{result=await send(sub,{title:due.title,body:due.body,date:due.date,tag:id},Math.max(0,Math.floor((due.start-Date.now())/1000)))}catch{/* do not log endpoints or private data */}
      await db().prepare("UPDATE push_deliveries SET status=?,updated=? WHERE id=?").bind(result,stamp(),id).run();
      if(result==="accepted"){health.accepted!++;health.lastSent=stamp()}else health.failed!++;
    }
   }
  }
  await db().prepare("DELETE FROM push_deliveries WHERE updated < ?").bind(new Date(now-30*86400000).toISOString()).run();
  health.lastSuccess=stamp();delete health.lastError;
 }catch{health.lastError="Dispatch failed";await putSetting("health",health);throw Error("Dispatch failed")}
 await putSetting("health",health);return health;
}
export async function testPush(owner:string,endpoint:unknown){
 if(typeof endpoint!=="string"||endpoint.length>2048)throw Error("Invalid endpoint");
 const sub=await db().prepare("SELECT * FROM push_subscriptions WHERE id=? AND owner=?").bind(await hash(endpoint),owner).first<Sub>();
 if(!sub)throw Error("This device is not registered");
 const result=await send(sub,{title:"Daystride test",body:"Your notification connection is working.",date:localDate(Date.now()),tag:"test-"+crypto.randomUUID()},60);
 return {status:result};
}
