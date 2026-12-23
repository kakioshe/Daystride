import {test} from "node:test";
import assert from "node:assert/strict";
import {registerHooks} from "node:module";

const hooks=registerHooks({resolve(name,context,next){
 const stub=code=>({shortCircuit:true,url:"data:text/javascript,"+encodeURIComponent(code)});
 if(name==="../../lib/fitness-store")return stub(`
  export const ensureMigration=()=>globalThis.fixtureCalls++,
   listRecords=()=>[],saveRecord=null,removeRecord=null,restoreRecords=null;
 `);
 if(name==="../../lib/push-store")return stub("export const getPushStatus=null,updatePrefs=null");
 return next(name,context);
}});
const {POST}=await import("../app/mcp/route.ts");
hooks.deregister();
const request=(body,owner=true)=>POST(new Request("https://example.test/mcp",{
 method:"POST",body,headers:owner?{"oai-authenticated-user-id":"fixture"}:{}
}));
const call={jsonrpc:"2.0",method:"tools/call",id:0,params:{name:"query_fitness_records",arguments:{}}};
async function expectError(body,id,code,message){
 const response=await request(body);
 assert.deepEqual(await response.json(),{jsonrpc:"2.0",id,error:{code,message}});
 assert.equal(response.headers.get("Cache-Control"),"no-store");
}
test("malformed input yields a generic parse error without echoing the body",async()=>{
 for(const raw of ["",'{ "id":1,"private":"fixture",'])await expectError(raw,null,-32700,"Parse error");
});
test("invalid envelopes never reach the store and preserve usable IDs",async()=>{
 globalThis.fixtureCalls=0;
 for(const bad of [null,[],true,{}, {...call,id:{}},{...call,id:false}])
  await expectError(JSON.stringify(bad),null,-32600,"Invalid Request");
 for(const method of [null," ",{},1])
  await expectError(JSON.stringify({...call,method}),0,-32600,"Invalid Request");
 await expectError(JSON.stringify({...call,jsonrpc:"1.0",id:"item"}),"item",-32600,"Invalid Request");
 assert.equal(globalThis.fixtureCalls,0);
});
test("invalid tool parameters never trigger migration or dispatch",async()=>{
 globalThis.fixtureCalls=0;
 for(const params of [null,[],false,{}, {name:" "},{...call.params,arguments:["fixture"]}])
  await expectError(JSON.stringify({...call,params}),0,-32602,"Invalid params");
 assert.equal(globalThis.fixtureCalls,0);
});
test("normal calls preserve IDs and still require the authenticated owner",async()=>{
 globalThis.fixtureCalls=0;
 const denied=await (await request(JSON.stringify(call),false)).json();
 assert.equal(denied.result.isError,true);
 assert.equal(globalThis.fixtureCalls,0);
 for(const id of [0,"", "task-1"]){
  const response=await request(JSON.stringify({...call,id}));
  assert.deepEqual(await response.json(),{jsonrpc:"2.0",id,result:{content:[{type:"text",text:"[]"}]}});
 }
 assert.equal(globalThis.fixtureCalls,3);
});
