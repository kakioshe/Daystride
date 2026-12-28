import {test} from "node:test";
import assert from "node:assert/strict";
import {dashboardRefresh} from "../app/dashboard";

for(const staleFirst of [true,false])test("Dashboard ignores superseded refresh "+(staleFirst?"errors while busy":"results after success"),async t=>{
 const requests:{signal:AbortSignal,finish:(r:Response)=>void}[]=[];
 t.mock.method(globalThis,"fetch",(_url:string,options:RequestInit)=>new Promise<Response>(finish=>{
  requests.push({signal:options.signal!,finish});
 }));
 const seen:string[]=[],busy:boolean[]=[],errors:string[]=[];
 const refresh=dashboardRefresh("primary",rows=>seen.push(rows[0].id),v=>busy.push(v),e=>errors.push(e));
 const first=refresh.load(),second=refresh.load();
 assert.equal(requests[0].signal.aborted,true);
 if(staleFirst){
  requests[0].finish(Response.json({error:"stale"},{status:500}));
  await first;
  assert.equal(busy.at(-1),true);
 }
 requests[1].finish(Response.json({profileId:"primary",records:[{profileId:"primary",id:"new"}]}));
 await second;
 if(!staleFirst){
  requests[0].finish(Response.json({profileId:"primary",records:[{profileId:"primary",id:"old"}]}));
  await first;
 }
 assert.deepEqual(seen,["new"]);
 assert.deepEqual(errors,[""]);
 assert.deepEqual(busy,[true,true,false]);
 const last=refresh.load();
 refresh.cancel();
 requests[2].finish(Response.json({profileId:"primary",records:[{profileId:"primary",id:"late"}]}));
 await last;
 assert.deepEqual(seen,["new"]);
});

test("profile switches cancel pending data and reject wrong envelopes and rows",async t=>{
 const pending:((r:Response)=>void)[]=[],seen:string[]=[],errors:string[]=[];
 t.mock.method(globalThis,"fetch",(url:string,opts:RequestInit)=>{
  assert.equal(opts.cache,"no-store");
  assert.equal(url,"/api/records?profileId="+(pending.length?"secondary":"primary"));
  return new Promise<Response>(resolve=>pending.push(resolve));
 });
 const make=(id:"primary"|"secondary")=>dashboardRefresh(id,rows=>seen.push(rows[0].title),()=>{},e=>errors.push(e));
 const a=make("primary"),b=make("secondary");
 const old=a.load();
 a.cancel();
 const data=(profileId:string,row=profileId)=>Response.json({profileId,records:[{id:"shared",title:row,profileId:row}]});
 const fresh=b.load();pending[1](data("secondary"));await fresh;
 pending[0](data("primary"));await old;
 for(const response of [data("primary"),data("secondary","primary")]){
  const load=b.load();pending.at(-1)!(response);await load;
 }
 assert.deepEqual(seen,["secondary"]);
 assert.equal(errors.filter(Boolean).length,2);
});

test("focus and tab bursts share one stale refresh per profile",async t=>{
 let now=1000,calls=0;
 t.mock.method(Date,"now",()=>now);
 t.mock.method(globalThis,"fetch",async()=>{
  calls++;
  return Response.json({profileId:"primary",records:[]});
 });
 const r=dashboardRefresh("primary",()=>{},()=>{},()=>{});
 await r.load();
 now+=29999;
 await r.refreshIfStale();
 assert.equal(calls,1);
 now++;
 const pending=r.refreshIfStale();
 now+=31000;
 await r.refreshIfStale();
 await pending;
 assert.equal(calls,2);
});
