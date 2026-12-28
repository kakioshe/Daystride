import assert from "node:assert/strict";
import {registerHooks} from "node:module";
import {DatabaseSync} from "node:sqlite";
import {test} from "node:test";

// Load the real MCP route and record store without Cloudflare or network access.
let pauseSecondary;
const sql = new DatabaseSync(":memory:");
sql.exec("CREATE TABLE records(id TEXT PRIMARY KEY,date TEXT,kind TEXT,title TEXT,value REAL,details TEXT,updated TEXT)");
globalThis.fixtureDB = {
  prepare: query => ({bind: (...args) => ({
    all: () => ({results:sql.prepare(query).all(...args)}),
    run: () => pauseSecondary&&query.startsWith("INSERT INTO secondary_records ")
     ?pauseSecondary.then(()=>sql.prepare(query).run(...args)):sql.prepare(query).run(...args),
    first: () => sql.prepare(query).get(...args)
  })}),
  batch: statements => {
    sql.exec("BEGIN");
    try {
      const results=statements.map(statement=>statement.run());
      sql.exec("COMMIT");
      return results;
    } catch(error){sql.exec("ROLLBACK");throw error}
  }
};
const hooks = registerHooks({
  resolve(specifier, context, next) {
    const stub = source => ({shortCircuit:true, url:"data:text/javascript," + encodeURIComponent(source)});
    if (specifier === "cloudflare:workers") return stub("export const env = {DB:globalThis.fixtureDB}");
    if (specifier === "../../lib/push-store") return stub("export const getPushStatus=null, updatePrefs=null");
    if (specifier === "../../lib/technique" || specifier.endsWith("/lib/fitness-store") || specifier === "./fitness") return next(specifier + ".ts", context);
    return next(specifier, context);
  }
});
const {POST} = await import("../app/mcp/route.ts");
const {GET}=await import("../app/api/records/route.ts");
const {GET:labels}=await import("../app/api/profile-labels/route.ts");
hooks.deregister();
delete globalThis.fixtureDB;

async function call(name, args) {
  const response = await POST(new Request("https://example.test/mcp", {
    method:"POST", headers:{"oai-authenticated-user-id":"fixture"},
    body:JSON.stringify({jsonrpc:"2.0", id:1, method:"tools/call",
      params:{name, arguments:args}})
  }));
  return (await response.json()).result;
}

const restore = records => call("restore_fitness_backup", {records});

test("restore rejects repeated IDs across batches before writing and allows later corrections", async () => {
  const original = {id:"fixture", date:"2028-02-29", kind:"note", title:"Original"};
  assert.deepEqual(JSON.parse((await restore([original])).content[0].text), {count:1});
  const edit = {...original, title:"Edited"};
  const others = Array.from({length:49}, (_, i) => ({...original, id:"other-" + i}));
  const result = await restore([edit, ...others, {...original, title:"Conflict"}]);
  assert.equal(result.isError, true, result.content[0].text);
  assert.match(result.content[0].text, /Duplicate backup IDs/);
  const titles = () => sql.prepare("SELECT title FROM records").all().map(row => row.title);
  assert.deepEqual(titles(), ["Original"]);
  assert.deepEqual(JSON.parse((await restore([edit])).content[0].text), {count:1});
  assert.deepEqual(titles(), ["Edited"]);
});

test("meal edits cannot replace a known timestamp with an ambiguous or impossible one", async () => {
  const meal = {id:"test-meal", kind:"meal", title:"Fixture", date:"2028-03-01"};
  const save = loggedAt => call("upsert_fitness_record", {...meal, details:{loggedAt}});
  const stamp = () => JSON.parse(sql.prepare("SELECT details FROM records WHERE id=?").get(meal.id).details).loggedAt;
  const original = "2028-02-29T14:05:00.000Z";
  assert.ok(!(await save(original)).isError);
  assert.equal(stamp(), original);
  for (const bad of ["2028-03-01T00:05", "2028-02-30T00:05:00Z", "2028-03-01T25:00Z", 123]) {
    const result = await save(bad);
    assert.equal(result.isError, true, String(bad));
    assert.match(result.content[0].text, /loggedAt/);
    assert.equal(stamp(), original);
  }
  const correction = "2028-03-01T00:06+10:00";
  assert.ok(!(await save(correction)).isError);
  assert.ok(!(await save(undefined)).isError);
  assert.equal(stamp(), correction);
});

test("legacy meal timestamps survive unrelated edits", async () => {
  const legacy = {id:"legacy", kind:"meal", date:"2028-02-29", title:"Fixture", details:{loggedAt:"unknown"}};
  assert.ok(!(await restore([legacy])).isError);
  const edit = await call("upsert_fitness_record", {...legacy, title:"Updated"});
  assert.equal(JSON.parse(edit.content[0].text).details.loggedAt, "unknown");
});

test("restore requires stable IDs before any batch, while new records may omit IDs",async()=>{
 const sample={date:"2028-03-01",kind:"note",title:"Synthetic"};
 const before=()=>sql.prepare("SELECT * FROM records ORDER BY id").all();
 const initial=before();
 for(const id of [undefined,null,"  "]){
  const rows=Array.from({length:50},(_,i)=>({...sample,id:"batch-"+i}));
  const result=await restore([...rows,{...sample,id}]);
  assert.equal(result.isError,true);
  assert.match(result.content[0].text,/backup record 51.*id/i);
  assert.deepEqual(before(),initial);
 }
 const saved=await call("upsert_fitness_record",sample);
 assert.ok(JSON.parse(saved.content[0].text).id);
});

test("failure on row 51 rolls back earlier edits and inserts", async()=>{
 const row={id:"atomic",kind:"note",date:"2028-01-01",title:"Original"};
 await restore([row]);
 const snapshot=()=>sql.prepare("SELECT * FROM records ORDER BY id").all();
 const before=snapshot();
 sql.exec("CREATE TRIGGER fail51 BEFORE INSERT ON records WHEN NEW.id='rollback-50' BEGIN SELECT RAISE(ABORT,'synthetic failure'); END");
 const rows=Array.from({length:51},(_,i)=>({...row,id:i?"rollback-"+i:row.id,title:"Changed"}));
 const result=await restore(rows);
 sql.exec("DROP TRIGGER fail51");
 assert.equal(result.isError,true);
 assert.deepEqual(snapshot(),before);
});

test("restore keeps zoned edit metadata and never creates meal log times",async()=>{
 const updated="2024-02-29T21:45:00+10:00";
 const row={id:"metadata",kind:"meal",date:"2024-02-29",title:"Sample",details:{proteinG:0}};
 const read=()=>sql.prepare("SELECT updated,details FROM records WHERE id=?").get(row.id);
 assert.ok(!(await restore([{...row,updated}])).isError);
 assert.equal(read().updated,updated);
 assert.deepEqual(JSON.parse(read().details),row.details);
 for(const bad of ["2024-02-30T00:00Z","2024-02-29T00:00",123]){
  assert.equal((await restore([{...row,updated:bad}])).isError,true);
  assert.equal(read().updated,updated);
 }
 assert.ok(!(await restore([row])).isError);
 assert.equal(read().updated,updated);
});

test("empty, maximum and over-limit restore sizes",async()=>{
 const rows=Array.from({length:5000},(_,i)=>({id:"size-"+i,kind:"note",date:"2027-01-01",title:"Sample"}));
 assert.deepEqual(JSON.parse((await restore([])).content[0].text),{count:0});
 assert.equal((await restore([...rows,{...rows[0],id:"extra"}])).isError,true);
 assert.deepEqual(JSON.parse((await restore(rows)).content[0].text),{count:5000});
});

const fixture={id:"nested",date:"2028-02-29",kind:"plan",title:"Fixture"};
test("MCP rejects malformed details before any upsert with safe errors",async()=>{
 for(const [kind,details,pattern] of [
  ["plan",{workoutIds:["a"," "]},/workoutIds/],
  ["plan",{exercises:[{name:"SECRET_FIXTURE",sets:-1}]},/sets/],
  ["plan",{exercises:[{name:123}]},/exercise/i],
  ["workout",{sets:[{kg:-3,reps:3}]},/load/i],
  ["workout",{setDetails:[{reps:1.2}]},/reps/],
  ["workout",{machineLevel:1.5},/load/i],
  ["meal",{portionFraction:"2/0"},/portionFraction/],
  ["meal",{portionFraction:1.5},/portionFraction/],
  ["plan",{status:{}},/status/],
  ["plan",{startTime:"25:03"},/HH:mm/]
 ]){
  const result=await call("upsert_fitness_record",{...fixture,kind,details});
  assert.equal(result.isError,true);
  assert.match(result.content[0].text,pattern);
  assert.doesNotMatch(result.content[0].text,/SECRET_FIXTURE/);
  assert.equal(sql.prepare("SELECT id FROM records WHERE id='nested'").get(),undefined);
 }
});
test("MCP saves supported variants and records GET preserves restored legacy details",async()=>{
 const entries=[
  ["plan",{status:"suggested",exercises:["Walk",{exerciseId:"leg-press",sets:2,reps:"8–10",other:true}],workoutIds:["x"]}],
  ["workout",{sets:2,reps:[8,9],kg:[0,2.5],status:"logged"}],
  ["workout",{sets:[{reps:8,kg:null},{reps:9,kg:4}]}],
  ["meal",{portionFraction:"2/3",other:{label:"legacy"}}]
 ];
 for(const [i,[kind,details]] of entries.entries()){
  const result=await call("upsert_fitness_record",{...fixture,id:"supported-"+i,kind,details});
  assert.ok(!result.isError,result.content[0].text);
 }
 const legacy={...fixture,id:"legacy-portion",kind:"meal",details:{portionFraction:"unknown",custom:42}};
 assert.ok(!(await restore([legacy])).isError);
 const response=await GET(new Request("https://example.test/api/records",{headers:{"oai-authenticated-user-id":"fixture"}}));
 const {records}=await response.json();
 assert.deepEqual(records.find(r=>r.id===legacy.id).details,legacy.details);
 assert.deepEqual(records.find(r=>r.id==="supported-0").details,entries[0][1]);
});

test("MCP rejects only a second ID for an explicitly identified scheduled occurrence",async()=>{
 const details={category:"event",status:"scheduled",calendarId:"fixture-calendar",eventId:"fixture-event",startTime:"11:00"};
 const save=(id,changes={},date=fixture.date,title="Test")=>call("upsert_fitness_record",{...fixture,id,date,title,details:{...details,...changes}});
 assert.ok(!(await save("original")).isError);
 assert.ok(!(await save("original",{},fixture.date,"Edited")).isError);
 const copy=await save("copy",{calendarEventId:details.eventId,eventId:null});
 assert.equal(copy.isError,true);
 assert.match(copy.content[0].text,/existing record ID/);
 assert.doesNotMatch(copy.content[0].text,/fixture-event|fixture-calendar/);
 for(const [i,change] of [{eventId:"other"},{calendarId:"other"},{startTime:"12:00"},{occurrenceId:"other"},{status:"cancelled"},{superseded:true},{eventId:null},{eventId:null},{startTime:null}].entries())
  assert.ok(!(await save("distinct-"+i,change)).isError);
 assert.ok(!(await save("tomorrow",{},"2028-03-01")).isError);
 const res=await GET(new Request("https://example.test/api/records",{headers:{"oai-authenticated-user-id":"fixture"}}));
 const {records}=await res.json();
 assert.equal(records.some(r=>r.id==="copy"),false);
 assert.equal(records.find(r=>r.id==="original").title,"Edited");
});
test("same content with different IDs is valid for meals, sets and weights",async()=>{
 for(const kind of ["meal","workout","weight"]){
  const details=kind==="workout"?{sets:1,reps:12,kg:6}:{};
  for(const n of [1,2]){
   const result=await call("upsert_fitness_record",{...fixture,id:kind+"-repeat-"+n,kind,value:10,details});
   assert.ok(!result.isError);
  }
 }
});

import {readFileSync} from "node:fs";
test("owner API and MCP isolate identical IDs, backups and stale selections",async()=>{
 const row={id:"shared-fixture",date:"2028-03-02",kind:"note",title:"First"};
 const scope={profileId:"secondary",expectedProfileId:"secondary"};
 const read=async suffix=>GET(new Request("https://example.test/api/records"+suffix,{headers:{"oai-authenticated-user-id":"fixture"}}));
 const find=async suffix=>(await (await read(suffix)).json()).records.find(r=>r.id===row.id);
 assert.ok(!(await call("upsert_fitness_record",row)).isError);
 const before=await find("");
 sql.exec(readFileSync(new URL("../drizzle/0003_secondary_records.sql",import.meta.url),"utf8"));
 assert.equal(await find("?profileId=secondary"),undefined);
 assert.equal((await read("?profileId=invalid")).status,400);
 assert.equal((await read("?profileId=secondary&profileId=primary")).status,400);
 assert.equal((await GET(new Request("https://example.test/api/records?profileId=secondary"))).status,401);
 for(const profileId of ["other",null,"",false])
  assert.ok((await call("upsert_fitness_record",{...row,profileId,expectedProfileId:profileId})).isError);
 assert.ok((await call("upsert_fitness_record",{...row,...scope,details:{profileId:"primary"}})).isError);
 let release;
 pauseSecondary=new Promise(resolve=>{release=resolve});
 const pending=call("upsert_fitness_record",{...row,...scope,title:"Second"});
 await new Promise(resolve=>setImmediate(resolve));
 assert.deepEqual(await find(""),before);
 assert.equal(await find("?profileId=secondary"),undefined);
 release();
 assert.ok(!(await pending).isError);
 pauseSecondary=undefined;
 const second=await find("?profileId=secondary");
 assert.equal(second.title,"Second");
 assert.equal(second.profileId,"secondary");
 const query=await call("query_fitness_records",{profileId:"secondary"});
 assert.deepEqual(JSON.parse(query.content[0].text),[second]);
 assert.ok((await restore([second])).isError);
 assert.ok((await call("restore_fitness_backup",{...scope,records:[before]})).isError);
 assert.ok(!(await call("restore_fitness_backup",{...scope,records:[{...second,title:"Restored"}]})).isError);
 for(const expectedProfileId of ["primary",undefined])
  assert.ok((await call("delete_fitness_record",{...scope,id:row.id,expectedProfileId})).isError);
 assert.equal((await find("?profileId=secondary")).title,"Restored");
 assert.ok(!(await call("delete_fitness_record",{...scope,id:row.id})).isError);
 assert.equal(await find("?profileId=secondary"),undefined);
 assert.deepEqual(await find(""),before);
});

test("scoped export round trip rejects mixed, shared and stale backups before any write",async()=>{
 const tool="restore_fitness_backup";
 const scope={profileId:"secondary",expectedProfileId:"secondary"};
 const legacy={id:"inventory-fixture",date:"2028-03-02",kind:"profile",title:"Original",details:{category:"equipment_inventory"}};
 assert.ok(!(await restore([legacy])).isError);
 const second={...legacy,profileId:"secondary",title:"Other"};
 assert.ok(!(await call(tool,{...scope,records:[second]})).isError);
 const read=async profileId=>{
  const res=await GET(new Request("https://example.test/api/records?profileId="+profileId,{headers:{"oai-authenticated-user-id":"fixture"}}));
  return res.json();
 };
 const backup={version:1,exportedAt:"2028-03-03T00:00:00Z",...await read("secondary")};
 assert.equal(backup.profileId,"secondary");
 const changed={...second,title:"Changed"};
 for(const invalid of [
  {records:[changed,legacy]}, {records:[changed,{...legacy,id:"foreign",profileId:"primary"}]},
  {records:[{...changed,details:{profileId:"primary"}}]}, {records:[{...changed,profileId:"household"}]},
  {records:[{...changed,expectedProfileId:"primary"}]}, {records:[changed],expectedProfileId:"primary"},
  {records:[changed],shared:[legacy]}, {records:[changed],profileId:["secondary"]}
 ]){
  assert.ok((await call(tool,{...scope,...invalid})).isError);
  assert.deepEqual((await read("secondary")).records,backup.records);
 }
 assert.ok(!(await call(tool,{...scope,records:[changed]})).isError);
 assert.ok(!(await call(tool,{...backup,expectedProfileId:"secondary"})).isError);
 assert.deepEqual((await read("secondary")).records,backup.records);
 assert.equal((await read("primary")).records.find(r=>r.id===legacy.id).title,"Original");
 for(const name of ["get_notification_status","set_notification_preferences"]){
  for(const args of [scope,{profileId:"secondary"},{expectedProfileId:"secondary"}])
   assert.match((await call(name,args)).content[0].text,/Invalid profile|Profile mismatch/);
 }
});

test("owner-only selector labels use the guarded record in each profile",async()=>{
 const read=(owner=true)=>labels(new Request("https://example.test/api/profile-labels",{headers:owner?{"oai-authenticated-user-id":"fixture"}:{}}));
 assert.equal((await read(false)).status,401);
 const fallback={primary:"Primary",secondary:"Secondary"};
 assert.deepEqual(await (await read()).json(),fallback);
 const save=(profileId,displayName,expectedProfileId=profileId)=>call("upsert_fitness_record",{
  profileId,expectedProfileId,id:"profile-display-name",kind:"profile",date:"2028-01-01",
  title:"Label",details:{displayName,notes:"excluded fixture"}});
 for(const value of ["","<tag>","X".repeat(33),"A\nB","A\u202eB",false,"Secondary"])
  assert.ok((await save("primary",value)).isError);
 assert.ok((await save("secondary","Group B","primary")).isError);
 assert.ok(!(await save("primary","Group A")).isError);
 assert.deepEqual(await (await read()).json(),{...fallback,primary:"Group A"});
 assert.ok(!(await save("secondary","Group B")).isError);
 const result=await read();
 assert.match(result.headers.get("cache-control"),/no-store/);
 assert.deepEqual(await result.json(),{primary:"Group A",secondary:"Group B"});
 await save("secondary","group a");
 assert.deepEqual(await (await read()).json(),fallback);
});

test("weight writes keep original timestamps and daily selections isolated across profiles",async()=>{
 const {dailyWeight,weightSeries}=await import("../lib/weight-progress.ts");
 const date="2028-03-01";
 for(const [profileId,period,value] of [["primary"," Morning ",71],["secondary","evening",82]]){
  const stamp=profileId==="primary"?"2028-02-29T21:00:00Z":"2028-03-01T09:00:00Z";
  const save=details=>call("upsert_fitness_record",{profileId,expectedProfileId:profileId,id:"weight-fixture",kind:"weight",title:"Fixture",date,value,details});
  assert.ok(!(await save({period,loggedAt:stamp,loggedAtSource:"reported"})).isError);
  assert.ok(!(await save({period})).isError);
  assert.ok((await save({period,loggedAt:"invalid"})).isError);
  const response=await GET(new Request("https://example.test/api/records?profileId="+profileId,{headers:{"oai-authenticated-user-id":"fixture"}}));
  const rows=(await response.json()).records.filter(r=>r.id==="weight-fixture");
  assert.equal(rows.length,1);
  assert.equal(rows[0].details.loggedAt,stamp);
  assert.equal(rows[0].details.loggedAtSource,"reported");
  const card=dailyWeight(rows,date);
  assert.deepEqual(card,{weight:value,eveningFallback:profileId==="secondary"});
  for(const range of [1,7,30]){
   const point=weightSeries(rows,date,range).at(-1);
   assert.equal(point.weight,card.weight);
   assert.equal(point.average,value);
   assert.equal(point.eveningFallback,card.eveningFallback);
  }
 }
});
