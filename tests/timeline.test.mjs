import {test} from "node:test";
import assert from "node:assert/strict";
import {registerHooks} from "node:module";

const hooks = registerHooks({
  resolve(name, context, next) {
    return next(name === "./meal-time" ? "./meal-time.ts" : name, context);
  }
});
const {brisbaneClock, timelineVisible, visibleTimelineRows} = await import("../lib/timeline.ts");
hooks.deregister();

const date = "2028-02-29";
const clock = brisbaneClock(new Date("2028-02-29T12:00:00+10:00"));
const plan = (id, details = {}) => ({id, date, kind:"plan", title:"Fixture", value:null,
  details:{category:"activity", status:"scheduled", startTime:"08:00", endTime:"09:00", ...details}});
const event = plan("event", {calendarId:"fixture-event"});

test("Today retains elapsed scheduled calendar events without confirming attendance", () => {
  assert.equal(timelineVisible(event, date, clock), true);
  assert.equal(event.details.status, "scheduled");
  assert.equal(timelineVisible(event, date, {...clock, date:"2028-03-01"}), false);
});

test("Today hides elapsed routines and preserves actuals and future plans", () => {
  const rows = [plan("routine"), plan("planned", {status:"planned"}),
    plan("done", {status:"completed"}), {...plan("meal"), kind:"meal"},
    {...plan("activity"), kind:"workout"}, plan("later", {startTime:"14:00", endTime:"15:00"}),
    plan("future-event", {calendarId:"later", startTime:"16:00", endTime:"17:00"})];
  assert.deepEqual(visibleTimelineRows(rows, date, clock).map(r => r.id),
    ["done","meal","activity","later","future-event"]);
});

test("one row per synced occurrence, preferring completion and preserving distinct events", () => {
  const done = plan("done", {calendarId:"fixture-event", status:"completed"});
  const other = plan("other", {calendarId:"other-event"});
  for (const rows of [[event, done], [done, event], [done, {...event, id:"copy"}]]) {
    assert.deepEqual(visibleTimelineRows([...rows, other], date, clock), [done, other]);
  }
});

test("inactive recurring copies cannot displace an active routine before deduplication",()=>{
 const slot={seriesId:"fixture",startTime:"15:00",endTime:"16:00"};
 const active=plan("active",slot),later=plan("later",{...slot,startTime:"17:00",endTime:"18:00"});
 const stale=[plan("old",{...slot,status:"superseded"}),plan("removed",{...slot,status:"cancelled"}),plan("flag",{...slot,superseded:true})];
 for(const rows of [[...stale,active,later],[active,...stale,later]])
  assert.deepEqual(visibleTimelineRows(rows,date,clock).map(r=>r.id),["active","later"]);
});
