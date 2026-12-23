import {test} from "node:test";
import assert from "node:assert/strict";
import {renderToStaticMarkup} from "react-dom/server";
import type {RecordItem} from "../lib/fitness";
import {Planner} from "../app/dashboard";

const date="2027-01-02";
const goal=(id:string,status?:string,day=date):RecordItem=>({
 id,title:id,date:day,kind:"plan",value:null,details:{category:"training_goal",status}
});
const render=(records:RecordItem[])=>renderToStaticMarkup(<Planner date={date} records={records} onSelect={()=>{}} onOpenDay={()=>{}}/>);
test("Planner excludes stale goals and counts distinct training dates",t=>{
 t.mock.timers.enable({apis:["Date"],now:Date.parse("2027-01-01T14:00Z")});
 const stale=goal("Replaced","completed");
 stale.details.superseded=true;
 const records=[goal("Dropped","cancelled"),stale,goal("Obsolete","superseded"),goal("Maybe","suggested"),goal("Current","planned"),goal("Current","planned"),
 {...goal("Detailed","planned"),details:{category:"training",status:"planned"}},goal("Later","scheduled","2027-01-03")];
 const html=render(records);
 assert.doesNotMatch(html,/Dropped|Obsolete|Replaced|Maybe|Detailed/);
 assert.match(html,/2\/7.*Current.*Later/);
 assert.equal(html.match(/Current/g)?.length,1);
 assert.equal(render([...records].reverse()),html);
});

import {trainingGoal} from "../app/dashboard";
import {reminderFor,DEFAULT_PREFERENCES} from "../lib/reminder-policy";
test("Completed history and actual-only dates survive Brisbane midnight",t=>{
 t.mock.timers.enable({apis:["Date"],now:Date.parse("2027-01-01T13:59Z")});
 const rows=[goal("Legacy",undefined,"2027-01-01"),goal("Done","completed","2026-12-31"),
 goal("Old intention","planned","2026-12-31"),{...goal("Walk",undefined,"2026-12-30"),kind:"workout" as const}];
 assert.match(render(rows),/3\/7.*Workout recorded.*Done.*Completed.*Legacy/);
 t.mock.timers.tick(60000);
 const html=render(rows);
 assert.match(html,/2\/7.*Workout recorded.*Done.*Completed/);
 assert.doesNotMatch(html,/Legacy|Old intention/);
});
test("Explicit goals beat suggestions and undated status, ties use latest update then ID",()=>{
 const a=goal("A","planned"),b=goal("B","scheduled");
 const rows=[b,goal("Legacy"),goal("Proposed","suggested"),a];
 assert.equal(trainingGoal(rows,date,date),a);
 b.updated="2027-01-01T12:00:00Z";
 assert.equal(trainingGoal(rows,date,date),b);
 assert.equal(trainingGoal([goal("Legacy")],date,date)?.title,"Legacy");
 assert.equal(trainingGoal([goal("Other","planned","2027-01-03")],date,date),undefined);
 assert.equal(reminderFor(a,Date.parse("2027-01-01T14:00Z"),DEFAULT_PREFERENCES),null);
});
