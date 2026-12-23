import {test} from "node:test";
import assert from "node:assert/strict";
import {dashboardRefresh} from "../app/dashboard";

for(const staleFirst of [true,false])test("Dashboard ignores superseded refresh "+(staleFirst?"errors while busy":"results after success"),async t=>{
 const requests:{signal:AbortSignal,finish:(r:Response)=>void}[]=[];
 t.mock.method(globalThis,"fetch",(_url:string,options:RequestInit)=>new Promise<Response>(finish=>{
  requests.push({signal:options.signal!,finish});
 }));
 const seen:string[]=[],busy:boolean[]=[],errors:string[]=[];
 const refresh=dashboardRefresh(rows=>seen.push(rows[0].id),v=>busy.push(v),e=>errors.push(e));
 const first=refresh.load(),second=refresh.load();
 assert.equal(requests[0].signal.aborted,true);
 if(staleFirst){
  requests[0].finish(Response.json({error:"stale"},{status:500}));
  await first;
  assert.equal(busy.at(-1),true);
 }
 requests[1].finish(Response.json({records:[{id:"new"}]}));
 await second;
 if(!staleFirst){
  requests[0].finish(Response.json({records:[{id:"old"}]}));
  await first;
 }
 assert.deepEqual(seen,["new"]);
 assert.deepEqual(errors,[""]);
 assert.deepEqual(busy,[true,true,false]);
 const last=refresh.load();
 refresh.cancel();
 requests[2].finish(Response.json({records:[{id:"late"}]}));
 await last;
 assert.deepEqual(seen,["new"]);
});
