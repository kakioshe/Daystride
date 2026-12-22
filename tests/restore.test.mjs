import assert from "node:assert/strict";
import {registerHooks} from "node:module";
import {DatabaseSync} from "node:sqlite";
import {test} from "node:test";

// Load the real MCP route and record store without Cloudflare or network access.
const sql = new DatabaseSync(":memory:");
sql.exec("CREATE TABLE records(id TEXT PRIMARY KEY,date TEXT,kind TEXT,title TEXT,value REAL,details TEXT,updated TEXT)");
globalThis.fixtureDB = {
  prepare: query => ({bind: (...args) => ({
    run: () => sql.prepare(query).run(...args),
    first: () => sql.prepare(query).get(...args)
  })}),
  batch: statements => statements.map(statement => statement.run())
};
const hooks = registerHooks({
  resolve(specifier, context, next) {
    const stub = source => ({shortCircuit:true, url:"data:text/javascript," + encodeURIComponent(source)});
    if (specifier === "cloudflare:workers") return stub("export const env = {DB:globalThis.fixtureDB}");
    if (specifier === "../../lib/push-store") return stub("export const getPushStatus=null, updatePrefs=null");
    if (specifier === "../../lib/fitness-store" || specifier === "./fitness") return next(specifier + ".ts", context);
    return next(specifier, context);
  }
});
const {POST} = await import("../app/mcp/route.ts");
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
