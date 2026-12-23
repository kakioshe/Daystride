import {test} from "node:test";
import assert from "node:assert/strict";
import {renderToStaticMarkup} from "react-dom/server";
import {Planner} from "../app/dashboard";
import type {RecordItem} from "../lib/fitness";

const date="2027-01-02";
const event=(id:string,details:Record<string,unknown>={},day=date):RecordItem=>({
 id,date:day,title:"Fixture meeting",kind:"plan",value:null,
 details:{category:"event",status:"scheduled",calendarId:"series",startTime:"23:30",endTime:"00:30",...details}
});
function check(records:RecordItem[],expected:number){
 const before=JSON.stringify(records);
 const html=renderToStaticMarkup(<Planner date={date} records={records} onSelect={()=>{}} onOpenDay={()=>{}}/>);
 assert.equal(html.match(/· Fixture meeting/g)?.length??0,expected);
 assert.ok(html.includes("<strong>"+expected+"</strong><small>Commitments"));
 assert.equal(JSON.stringify(records),before);
}
test("Planner counts one overnight sync but keeps recurring dates and different starts",()=>{
 check([event("original"),event("copy",{category:"work"}),event("later",{startTime:"23:45"}),
  event("tomorrow",{},"2027-01-03"),event("other",{calendarId:"other"})],4);
});
test("Same title and time do not merge distinct events or unlinked records",()=>{
 check([event("a",{eventId:"one"}),event("b",{eventId:"two"}),event("c",{eventId:"one"}),
  event("d",{calendarId:null}),event("e",{calendarId:null})],4);
 check([event("a",{occurrenceId:"first"}),event("b",{occurrenceId:"second"})],2);
});
test("Inactive copies and routine plans never become commitments",()=>{
 check([event("cancel",{status:"cancelled"}),event("old",{superseded:true}),event("meal",{category:"meal"}),
  event("exercise",{category:"training"}),event("goal",{category:"training_goal"})],0);
 check([event("old",{superseded:true}),event("live")],1);
});
test("A series alone cannot identify untimed records, all-day instances use local dates",()=>{
 check([event("a",{startTime:null}),event("b",{startTime:null})],2);
 const allDay={startTime:null,allDay:true};
 check([event("a",allDay),event("copy",allDay),event("b",allDay,"2027-01-03")],2);
});

function warnings(records:RecordItem[],selected=date){
 const html=renderToStaticMarkup(<Planner date={selected} records={records} onSelect={()=>{}} onOpenDay={()=>{}}/>);
 return html.match(/<strong>Commitments overlap<\/strong>/g)?.length??0;
}
test("Week detects an overnight overlap even across the Sunday boundary",()=>{
 const sun=event("sun",{},"2027-01-03");
 const next=(startTime:string)=>event("mon",{category:"work",startTime,endTime:"01:00"},"2027-01-04");
 assert.equal(warnings([sun,next("00:29")],"2027-01-04"),1);
 assert.equal(warnings([sun,next("00:30")],"2027-01-04"),0);
});
test("Week shows one warning for nested commitments and none for copies",()=>{
 const first=event("a",{startTime:"09:00",endTime:"12:00"});
 const copy={...first,id:"copy"};
 assert.equal(warnings([first,copy]),0);
 assert.equal(warnings([event("b",{startTime:"10:00",endTime:"10:15"}),copy,first,event("c",{startTime:"11:00",endTime:"11:30"})]),1);
});
test("Week ignores inactive, incomplete, all-day and routine intervals",()=>{
 for(const details of [{status:"completed"},{status:"cancelled"},{superseded:true},{category:"training_goal",startTime:null},{category:"training"},{category:"meal"},{allDay:true},{endTime:"24:70"},{endTime:null},{endTime:"23:30"}]){
  assert.equal(warnings([event("a"),event("b",{calendarId:"different",...details})]),0);
 }
});
