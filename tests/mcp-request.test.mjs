import {test} from "node:test";
import assert from "node:assert/strict";
import {registerHooks} from "node:module";

const hooks=registerHooks({resolve(name,context,next){
 if(name==="../../lib/technique"||name==="../../lib/daily-steps")return next(name+".ts",context);
 const stub=code=>({shortCircuit:true,url:"data:text/javascript,"+encodeURIComponent(code)});
 if(name==="../../lib/fitness-store")return stub(`
  export const ensureMigration=()=>globalThis.fixtureCalls++,
   listRecords=()=>globalThis.stepFixture??[],saveRecord=null,removeRecord=null,restoreRecords=null;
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

test("owner guide lookup reuses matching warm-ups in order without migration",async()=>{
 globalThis.fixtureCalls=0;
 const name="lookup_exercise_guides";
 const lookup=async(exercises,owner=true)=>(await request(JSON.stringify({...call,params:{name,arguments:{exercises}}}),owner)).json();
 const list=await (await request(JSON.stringify({id:1,method:"tools/list"}))).json();
 assert.equal(list.result.tools.find(t=>t.name===name).annotations.readOnlyHint,true);
 const items=[{name:"Ankle circles"},{name:"Standing calf raises"},{name:"Standing hip circles"},
  {name:"Marching in place"},{exerciseId:"easy-walking"},{name:"Shoulder roll",exerciseId:"shoulder-rolls"}];
 assert.equal((await lookup(items,false)).result.isError,true);
 const {results,coverage}=JSON.parse((await lookup(items)).result.content[0].text);
 assert.deepEqual(coverage,{requested:6,matched:6,illustratedWithInstructions:6});
 assert.deepEqual(results.map(r=>r.exerciseId),["ankle-circles","standing-calf-raise","standing-hip-circles","march-in-place","easy-walking","shoulder-rolls"]);
 assert.deepEqual(results.map(r=>r.match),["exact","alias","exact","alias","id","alias"]);
 assert.ok(results.every(r=>r.illustration==="paired-poses"&&r.instructions));
 assert.deepEqual(results[0].requiredEquipmentIds,["chair"]);
 assert.deepEqual(results[5].muscles,["shoulders"]);
 const machine=JSON.parse((await lookup([{name:"Leg press"}])).result.content[0].text);
 assert.equal(machine.results[0].illustration,"equipment-diagram");
 assert.equal(globalThis.fixtureCalls,0);
});
test("ambiguous variants and conflicts remain unresolved and lookup bounds precede DB access",async()=>{
 globalThis.fixtureCalls=0;
 const lookup=async exercises=>(await request(JSON.stringify({...call,params:{name:"lookup_exercise_guides",arguments:{exercises}}}))).json();
 const rows=[{name:"row"},{name:"Weighted ankle circles"},{name:"Unknown",exerciseId:"shoulder-rolls"},
  {name:"Shoulder rolls",exerciseId:"standing-side-bend"},{name:"Shoulder rolls",exerciseId:"unknown"}];
 const {coverage,results}=JSON.parse((await lookup(rows)).result.content[0].text);
 assert.equal(coverage.matched,0);
 for(const r of results)assert.deepEqual(r,{match:"unresolved",illustration:null,instructions:false});
 for(const bad of [[],[{}],[null],[{name:" "}],[{name:"x".repeat(121)}],Array(21).fill(rows[0])])
  assert.equal((await lookup(bad)).error.code,-32602);
 assert.equal(globalThis.fixtureCalls,0);
});

test("chat daily steps opt-in scopes profiles and leaves raw queries unchanged",async()=>{
 const date="2027-01-01";
 const row={id:"x",date,kind:"steps",value:0,details:{}};
 globalThis.stepFixture=[row,{...row,profileId:"secondary",value:123}];
 try{
  const query=async profileId=>{
   const response=await request(JSON.stringify({...call,params:{...call.params,arguments:{from:date,to:date,kind:"steps",dailySteps:true,profileId}}}));
   return JSON.parse((await response.json()).result.content[0].text);
  };
  assert.equal((await query("secondary"))[0].value,123);
  assert.equal((await query("primary"))[0].value,0);
  globalThis.stepFixture=[row];
  assert.deepEqual(JSON.parse((await (await request(JSON.stringify(call))).json()).result.content[0].text),[row]);
 }finally{delete globalThis.stepFixture}
});
test("daily chat query uses latest cumulative reading plus only separate extras",async()=>{
 const date="2027-01-01";
 const snapshot=(value,time)=>({id:"stable",kind:"steps",date,value,details:{source:"apple-health-day-total",observedAt:date+"T"+time+"+10:00"}});
 const extra={id:"extra",kind:"steps",date,value:3,details:{stepRole:"extra",nonOverlapping:true,observedAt:"2027-01-01T00:10:00+10:00",source:"manual"}};
 globalThis.stepFixture=[snapshot(7,"11:00"),snapshot(9,"10:00"),extra,extra];
 try{
  const query=JSON.stringify({...call,params:{...call.params,arguments:{from:date,to:date,kind:"steps",dailySteps:true}}});
  const [summary]=JSON.parse((await (await request(query)).json()).result.content[0].text);
  assert.equal(summary.value,10);
  assert.equal(summary.partial,true);
  assert.equal((await (await request(query,false)).json()).result.isError,true);
  globalThis.stepFixture=[];
  assert.equal(JSON.parse((await (await request(query)).json()).result.content[0].text)[0].value,null);
 }finally{delete globalThis.stepFixture}
});
