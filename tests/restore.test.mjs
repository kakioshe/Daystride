import assert from "node:assert/strict";
import {registerHooks} from "node:module";
import {DatabaseSync} from "node:sqlite";
import {test} from "node:test";

// Load the real MCP route and record store without Cloudflare or network access.
const sql = new DatabaseSync(":memory:");
sql.exec("CREATE TABLE records(id TEXT PRIMARY KEY,date TEXT,kind TEXT,title TEXT,value REAL,details TEXT,updated TEXT)");
globalThis.fixtureDB = {
  prepare: query => ({bind: (...args) => () => sql.prepare(query).run(...args)}),
  batch: statements => statements.map(run => run())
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

async function restore(records) {
  const response = await POST(new Request("https://example.test/mcp", {
    method:"POST", headers:{"oai-authenticated-user-id":"fixture"},
    body:JSON.stringify({jsonrpc:"2.0", id:1, method:"tools/call",
      params:{name:"restore_fitness_backup", arguments:{records}}})
  }));
  return (await response.json()).result;
}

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
