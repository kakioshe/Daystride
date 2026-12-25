import assert from "node:assert/strict";
import {registerHooks} from "node:module";
import {DatabaseSync} from "node:sqlite";
import {test} from "node:test";

const sql=new DatabaseSync(":memory:");
sql.exec("CREATE TABLE records(id TEXT PRIMARY KEY,date TEXT,kind TEXT,title TEXT,value REAL,details TEXT,updated TEXT); CREATE TABLE site_migration(id TEXT PRIMARY KEY,completed TEXT,record_count INTEGER)");
let reads=0,batches=0;
const legacy={id:"legacy",date:"2027-01-01",kind:"meal",title:"Fixture",value:0,details:{fiberG:0},updated:"2027-01-01T01:00:00Z"};
globalThis.discoveryEnv={DAYSTRIDE_IMPORT_COUNT:"1",DAYSTRIDE_IMPORT_0:JSON.stringify([legacy]),DB:{
 prepare(query){
  reads++;
  return {bind:(...args)=>({
   first:()=>sql.prepare(query).get(...args),
   all:()=>({results:sql.prepare(query).all(...args)}),
   run:()=>sql.prepare(query).run(...args)
  })};
 },
 batch(statements){batches++;return statements.map(s=>s.run())}
}};
const hooks=registerHooks({resolve(name,context,next){
 if(name==="../../lib/technique")return next(name+".ts",context);
 const stub=source=>({shortCircuit:true,url:"data:text/javascript,"+encodeURIComponent(source)});
 if(name==="cloudflare:workers")return stub("export const env=globalThis.discoveryEnv");
 if(name==="../../lib/push-store")return stub("export const getPushStatus=null,updatePrefs=null");
 if(name==="../../lib/fitness-store"||name==="./fitness")return next(name+".ts",context);
 return next(name,context);
}});
const {POST}=await import("../app/mcp/route.ts");
hooks.deregister();
delete globalThis.discoveryEnv;
async function request(method,owner=false){
 const res=await POST(new Request("https://example.test/mcp",{method:"POST",
  headers:owner?{"oai-authenticated-user-id":"fixture"}:{},
  body:JSON.stringify({method,id:0,params:method==="tools/call"?{name:"query_fitness_records",arguments:{}}:{}})}));
 const body=await res.json();
 assert.equal(body.id,0);
 return body.result;
}
test("MCP metadata never touches D1 and the first owner query imports legacy data once",async()=>{
 for(const owner of [false,true]){
  assert.ok((await request("initialize",owner)).serverInfo);
  assert.ok((await request("server/discover",owner)).supportedVersions);
  assert.ok((await request("tools/list",owner)).tools.some(t=>t.name==="query_fitness_records"));
 }
 assert.equal((await request("tools/call")).isError,true);
 assert.equal(reads,0);
 assert.equal(batches,0);
 for(let i=0;i<2;i++){
  const result=await request("tools/call",true);
  assert.deepEqual(JSON.parse(result.content[0].text),[legacy]);
  assert.equal(batches,1);
 }
 assert.equal(sql.prepare("SELECT COUNT(*) AS n FROM site_migration").get().n,1);
 sql.close();
});
