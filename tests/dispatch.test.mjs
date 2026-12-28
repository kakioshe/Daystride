import {test} from "node:test";
import assert from "node:assert/strict";
import {DatabaseSync} from "node:sqlite";
import {readFileSync} from "node:fs";
import {transformSync} from "esbuild";
import * as policy from "../lib/reminder-policy.ts";

test("dispatch claims once across Brisbane midnight, retries and late creation",async()=>{
 const db=new DatabaseSync(":memory:");
 db.exec(readFileSync("drizzle/0002_dizzy_lady_ursula.sql","utf8"));
 db.exec("CREATE TABLE records(id TEXT PRIMARY KEY,kind TEXT,date TEXT,details TEXT); INSERT INTO push_subscriptions VALUES('device','','','','','')");
 const DB={prepare(sql){
  const stmt=db.prepare(sql);
  let args=[];
  return {bind(...a){args=a;return this},first:()=>stmt.get(...args),all:()=>({results:stmt.all(...args)}),run:()=>({meta:stmt.run(...args)})};
 }};
 // Isolate Workers bindings and replace the entire transport before evaluation.
 const input=readFileSync("lib/push-store.ts","utf8").replace(/async function send\([\s\S]*?\n\}/,"async function send(){return 'accepted'}");
 assert.ok(!input.includes("await fetch("));
 const {code}=transformSync(input,{loader:"ts",format:"cjs"});
 const mod={exports:{}};
 let now=Date.parse("2026-12-22T23:50:00+10:00");
 class Clock extends Date {static now(){return now}}
 new Function("module","require","Date","fetch",code)(mod,id=>id==="cloudflare:workers"?{env:{DB}}:id==="./reminder-policy"?policy:{},Clock,()=>assert.fail("network"));
 const {dispatch}=mod.exports;
 const insert=(id,startTime)=>db.prepare("INSERT INTO records VALUES(?,'plan','2026-12-23',?)").run(id,JSON.stringify({startTime,category:"meal",status:"planned"}));
 db.exec(readFileSync("drizzle/0003_secondary_records.sql","utf8"));
 const payload=JSON.stringify({startTime:"00:05",category:"meal",status:"planned"});
 for(const id of ["edge","secondary-only"])
  db.prepare("INSERT INTO secondary_records(id,kind,date,title,updated,details) VALUES(?,'plan','2026-12-23','Fixture','fixture',?)").run(id,payload);
 db.prepare("INSERT INTO records VALUES('wrong','plan','2026-12-23',?)").run(JSON.stringify({...JSON.parse(payload),profileId:"secondary"}));
 insert("early","00:11");
 assert.equal((await dispatch()).accepted,0);
 assert.ok((await mod.exports.getHealth()).lastSuccess);
 insert("edge","00:10");
 assert.equal((await dispatch()).accepted,1);
 assert.equal((await dispatch()).accepted,0);
 now+=600000;
 insert("new","00:01");
 insert("started","00:00");
 assert.equal((await dispatch()).accepted,2);
 assert.equal((await dispatch()).accepted,0);
 assert.equal(db.prepare("SELECT count(*) n FROM push_deliveries").get().n,3);
 db.close();
});
