import {test} from "node:test";
import assert from "node:assert/strict";
import {registerHooks} from "node:module";

const hooks=registerHooks({resolve(name,context,next){
 if(name==="../../lib/technique")return next(name+".ts",context);
 const stub=code=>({shortCircuit:true,url:"data:text/javascript,"+encodeURIComponent(code)});
 if(name.endsWith("/lib/fitness-store"))return stub(`
  export function ensureMigration(){if(globalThis.discoveryFailure)throw globalThis.discoveryFailure}
  export function listRecords(){throw Error("Invalid details: FAKE_SECRET SELECT * FROM fixture")}
  export function saveRecord(){throw Error("Invalid details")}
  export function removeRecord(){throw "FAKE_SECRET"}
  export function restoreRecords(){throw Error("Backup record 2 requires a nonblank ID: FAKE_SECRET")}
 `);
 if(name==="../../lib/push-store")return stub("export const getPushStatus=null,updatePrefs=null");
 return next(name,context);
}});
const {POST}=await import("../app/mcp/route.ts");
const {GET}=await import("../app/api/records/route.ts");
hooks.deregister();
const headers={"oai-authenticated-user-id":"fixture"};
const call=(name,method="tools/call")=>POST(new Request("https://example.test/mcp",{method:"POST",headers,
 body:JSON.stringify({jsonrpc:"2.0",id:12,method,params:{name,arguments:{}}})}));
test("records API keeps auth failures distinct from redacted server errors",async()=>{
 const url="https://example.test/api/records";
 const denied=await GET(new Request(url));
 assert.equal(denied.status,401);
 assert.deepEqual(await denied.json(),{error:"Sign in required"});
 const response=await GET(new Request(url,{headers}));
 assert.equal(response.status,500);
 assert.deepEqual(await response.json(),{error:"Records unavailable"});
 assert.equal(response.headers.get("cache-control"),"no-store");
});
test("MCP preserves specific safe validation and redacts arbitrary thrown data",async()=>{
 for(const name of ["query_fitness_records","delete_fitness_record","restore_fitness_backup","upsert_fitness_record"]){
  const body=await (await call(name)).json();
  assert.equal(body.id,12);
  assert.equal(body.result.isError,true);
  assert.doesNotMatch(JSON.stringify(body),/FAKE_SECRET|SELECT|stack/);
  assert.equal(body.result.content[0].text,name==="upsert_fitness_record"?"Error: Invalid details":"Tool request failed");
 }
});
test("MCP metadata survives migration failure and data calls redact it",async()=>{
 globalThis.discoveryFailure=Error("FAKE_SECRET");
 try{
  for(const method of ["tools/list","server/discover","initialize"]){
   const response=await call("unused",method);
   const body=await response.json();
   assert.equal(body.id,12);
   assert.ok(body.result);
   assert.doesNotMatch(JSON.stringify(body),/FAKE_SECRET/);
  }
  const body=await (await call("query_fitness_records")).json();
  assert.equal(body.result.isError,true);
  assert.equal(body.result.content[0].text,"Tool request failed");
 }finally{delete globalThis.discoveryFailure}
});
