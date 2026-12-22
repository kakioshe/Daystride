import {test} from "node:test";
import assert from "node:assert/strict";
import {reminderFor,DEFAULT_PREFERENCES,validatePreferences} from "../lib/reminder-policy.ts";
import worker, {runDispatch} from "../scheduler/worker.mjs";
const plan={id:"sample-plan",kind:"plan",date:"2026-12-23",title:"Sample walk",value:null,details:{category:"activity",status:"planned",startTime:"00:05"}};
const when=Date.parse("2026-12-22T23:55:00+10:00");
test("10 minutes before a Brisbane midnight-crossing activity",()=>{const item=reminderFor(plan,when,DEFAULT_PREFERENCES);assert.ok(item);assert.equal(item.due,new Date(when).toISOString());assert.equal(item.date,"2026-12-23");assert.equal(item.title,"Upcoming activity");assert.equal(reminderFor(plan,when-1,DEFAULT_PREFERENCES),null);assert.equal(reminderFor(plan,when+180000,DEFAULT_PREFERENCES),null)});
test("edited, completed, cancelled, calendar-linked, untimed or disabled plans don't deliver",()=>{for(const details of [{status:"completed"},{status:"cancelled"},{status:"suggested"},{calendarId:"sample"},{allDay:true},{superseded:true},{startTime:null},{startTime:"00:20"},{notificationDisabled:true}])assert.equal(reminderFor({...plan,details:{...plan.details,...details}},when,DEFAULT_PREFERENCES),null);assert.equal(reminderFor(plan,when,{...DEFAULT_PREFERENCES,enabled:false}),null);assert.equal(reminderFor(plan,when,{...DEFAULT_PREFERENCES,categories:[]}),null)});
test("stable per-occurrence key, rescheduling changes key",()=>{const first=reminderFor(plan,when,DEFAULT_PREFERENCES);assert.equal(first.key,reminderFor({...plan,title:"Renamed"},when,DEFAULT_PREFERENCES).key);assert.notEqual(first.key,reminderFor({...plan,details:{...plan.details,startTime:"00:06"}},when+60000,DEFAULT_PREFERENCES).key)});
test("preferences merge and validate",()=>{assert.equal(validatePreferences({enabled:false}).enabled,false);assert.equal(validatePreferences({showTitle:true},{...DEFAULT_PREFERENCES,enabled:false}).enabled,false);assert.throws(()=>validatePreferences({categories:["unknown"]}))});
test("scheduler dispatches only to HTTPS endpoint with both auth headers and detects failures",async()=>{const env={DAYSTRIDE_URL:"https://example.test",DAYSTRIDE_SITE_TOKEN:"sample-token",DISPATCH_SECRET:"sample-secret"};const result=await runDispatch(env,async(url,init)=>{assert.equal(String(url),"https://example.test/api/push/dispatch");assert.equal(init.method,"POST");assert.equal(init.headers["OAI-Sites-Authorization"],"Bearer sample-token");assert.equal(init.redirect,"error");return Response.json({ok:true,failed:0})});assert.equal(result.ok,true);await assert.rejects(()=>runDispatch(env,async()=>new Response("",{status:401})));await assert.rejects(()=>runDispatch({},async()=>Response.json({ok:true})))});

test("Brisbane leap-day midnight keeps the correct UTC occurrence across retries", () => {
  const next = {...plan, date:"2028-03-01"};
  const due = Date.parse("2028-02-29T13:55:00Z");
  const first = reminderFor(next, due, DEFAULT_PREFERENCES);
  assert.equal(first.date, next.date);
  assert.equal(first.start, Date.parse("2028-02-29T14:05:00Z"));
  assert.equal(reminderFor(next, due + 120000, DEFAULT_PREFERENCES).key, first.key);
  assert.equal(reminderFor(next, due + 180000, DEFAULT_PREFERENCES), null);
});

test("cron registers one dispatch and surfaces rejected authentication", async t => {
  const env = {DAYSTRIDE_URL:"https://example.test", DAYSTRIDE_SITE_TOKEN:"fixture", DISPATCH_SECRET:"fixture"};
  const fetchMock = t.mock.method(globalThis, "fetch", async (url, init) => {
    assert.equal(String(url), "https://example.test/api/push/dispatch");
    assert.equal(init.headers["X-Daystride-Dispatch"], env.DISPATCH_SECRET);
    return new Response(null, {status:401});
  });
  const pending = [];
  await worker.scheduled({}, env, {waitUntil: task => pending.push(task)});
  assert.equal(pending.length, 1);
  await assert.rejects(pending[0], /Dispatch HTTP 401/);
  assert.equal(fetchMock.mock.callCount(), 1);
});
