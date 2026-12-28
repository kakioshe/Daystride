"use client";
import {useEffect,useState} from "react";
import {Bell,BellOff} from "lucide-react";
type Status={configured:boolean;publicKey:string|null;devices:number;preferences:{enabled:boolean;showTitle:boolean};health:{lastRun?:string;lastSuccess?:string;lastSent?:string;failed?:number;lastError?:string}};
const decode=(key:string)=>Uint8Array.from(atob(key.replace(/-/g,"+").replace(/_/g,"/").padEnd(Math.ceil(key.length/4)*4,"=")),c=>c.charCodeAt(0));
const displayTime=(v?:string)=>v?new Date(v).toLocaleString("en-AU",{timeZone:"Australia/Brisbane",dateStyle:"medium",timeStyle:"short"}):"Not yet";
async function request(action:string,data:Record<string,unknown>){
 const res=await fetch("/api/push?profileId=primary",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({action,...data,profileId:"primary",expectedProfileId:"primary"})});
 const value=await res.json() as {error?:string;status?:string};if(!res.ok)throw Error(value.error??"Notification request failed");return value;
}
export function PushPanel({apple,installed}:{apple:boolean;installed:boolean}){
 const [status,setStatus]=useState<Status|null>(null),[subscribed,setSubscribed]=useState(false),[busy,setBusy]=useState(false),[message,setMessage]=useState(""),[available,setAvailable]=useState(false);
 const load=async()=>{
  try{
   const r=await fetch("/api/push?profileId=primary",{cache:"no-store"});if(r.ok)setStatus(await r.json());
   if("serviceWorker" in navigator&&"PushManager" in window&&"Notification" in window){
    setAvailable(true);
    const reg=await navigator.serviceWorker.getRegistration("/");
    const current=await reg?.pushManager.getSubscription();
    setSubscribed(Boolean(current));
   }
  }catch{/* UI remains unavailable */}
 };
 useEffect(()=>{void load();const onVisible=()=>{if(document.visibilityState==="visible")void load()};document.addEventListener("visibilitychange",onVisible);return()=>document.removeEventListener("visibilitychange",onVisible)},[]);
 async function act(action:"enable"|"disable"|"test"){
  setBusy(true);setMessage("");
  try{
   if(action==="enable"){
    // Request permission directly from this user gesture (required on iOS).
    if(await Notification.requestPermission()!=="granted")throw Error("Notifications are not permitted on this device.");
   }
   const registration=await navigator.serviceWorker.ready;
   let sub=await registration.pushManager.getSubscription();
   if(action==="enable"){
    if(!status?.publicKey)throw Error("Notification server not configured.");
    const key=decode(status.publicKey);
    if(sub&&sub.options.applicationServerKey&&Array.from(new Uint8Array(sub.options.applicationServerKey)).join(",")!==Array.from(key).join(",")){
      await request("unsubscribe",{endpoint:sub.endpoint});await sub.unsubscribe();sub=null;
    }
    if(!sub)sub=await registration.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:key});
    await request("subscribe",{subscription:sub.toJSON()});setMessage("This device is registered.");
   }else if(action==="disable"){
    if(sub){await request("unsubscribe",{endpoint:sub.endpoint});await sub.unsubscribe()}
    setMessage("Notifications disabled on this device.");
   }else{
    if(!sub)throw Error("Enable notifications on this device first.");
    const result=await request("test",{endpoint:sub.endpoint});
    setMessage(result.status==="accepted"?"Test accepted by the push service. Check your notifications.":"Test failed. Try registering this device again.");
   }
   await load();
  }catch(e){setMessage(e instanceof Error?e.message:"Notification request failed.")}
  finally{setBusy(false)}
 }
 const running=Boolean(status?.health.lastSuccess&&Date.now()-Date.parse(status.health.lastSuccess)<15*60000);
 return <section className="panel notification-panel"><h2>Primary notifications</h2>
  <p className="muted">{!status?"Checking notification service…":!status.configured?"Notification backend not yet configured.":!status.preferences.enabled?"Reminders paused through ChatGPT.":running?"Scheduler active · checks every 10 minutes · up to 20 minutes ahead": "Waiting for scheduler · 20-minute lookahead"}</p>
  {apple&&!installed?<p className="muted">Install Daystride on your home screen, then open it to enable notifications.</p>:!available?<p className="muted">Push notifications are unavailable in this browser.</p>:status?.configured&&<>
   <NotificationActions subscribed={subscribed} busy={busy} act={act}/>
  </>}
  {message&&<p role="status" className="muted">{message}</p>}
  {status&&<dl className="record-facts"><div><dt>Registered devices</dt><dd>{status.devices}</dd></div><div><dt>Last scheduler run</dt><dd>{displayTime(status.health.lastRun)}</dd></div><div><dt>Last accepted reminder</dt><dd>{displayTime(status.health.lastSent)}</dd></div><div><dt>Last run failures</dt><dd>{status.health.failed??0}</dd></div></dl>}
  {status?.health.lastError&&<p role="status" className="notice">Scheduler error. Check connection.</p>}
  <p className="muted">Manage reminder preferences in ChatGPT. Calendar-linked activities are excluded.</p>
 </section>
}

export function NotificationActions({subscribed,busy,act}:{
 subscribed:boolean;busy:boolean;act:(action:"enable"|"disable"|"test")=>void;
}){
 return <div className="notification-actions">
  {subscribed?<>
   <button type="button" className="primary" disabled={busy} onClick={()=>act("test")}><Bell size={18}/> Send test notification</button>
   <button type="button" className="smallbtn" disabled={busy} onClick={()=>act("disable")}><BellOff size={18}/> Disable this device</button>
   <button type="button" className="smallbtn" disabled={busy} onClick={()=>act("enable")}>Reconnect device</button>
  </>:<button type="button" className="primary" disabled={busy} onClick={()=>act("enable")}><Bell size={18}/> Enable notifications</button>}
 </div>
}
