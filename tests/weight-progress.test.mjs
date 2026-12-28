import assert from "node:assert/strict";
import {test} from "node:test";
import {measuredWeight,weightSeries} from "../lib/weight-progress.ts";

const date="2028-03-01";
const weight=(value,time="morning",day=date)=>({kind:"weight",value,date:day,details:{time}});

test("missing morning uses measured evening",()=>{
 const rows=[weight(null),weight(72,"evening")];
 assert.equal(measuredWeight(rows,date),72);
 assert.equal(measuredWeight([...rows,weight(71)],date),71);
 assert.equal(measuredWeight([weight(71),weight(72),weight(73,"evening")],date),71);
});

test("unknown, invalid, estimated and missing measurements leave gaps",()=>{
 const estimate=weight(73);
 estimate.details.estimated=true;
 assert.equal(measuredWeight([estimate,weight(null),weight(0),weight(Infinity),{...weight(88),kind:"meal"}],date),null);
 assert.equal(measuredWeight([],date),null);
});

test("Brisbane midnight uses the recorded day even after later edits",()=>{
 const rows=[{...weight(70,"evening","2028-02-29"),updated:"2028-03-03T00:00:00Z"},
  {...weight(71),updated:"2028-02-29T14:00:00Z"}];
 assert.deepEqual(["2028-02-29",date,"2028-03-02"].map(day=>measuredWeight(rows,day)),[70,71,null]);
});

test("a single-day filter uses the previous six Brisbane dates and excludes future and older data",()=>{
 const rows=[weight(99,"morning","2028-02-23"),weight(70,"morning","2028-02-24"),
  weight(76,"evening","2028-02-29"),weight(72,"morning","2028-02-29"),
  weight(null),weight(90,"morning","2028-03-02")];
 assert.deepEqual(weightSeries(rows,date,1),[{date,weight:null,average:71,eveningFallback:false,eveningDays:0,measuredDays:2}]);
 assert.deepEqual(weightSeries(rows,date,30).at(-1),weightSeries(rows,date,1)[0]);
});

test("sparse windows expire and never insert zero or estimated readings",()=>{
 const estimate=weight(80,"morning","2028-03-08");
 estimate.details.estimated=true;
 const days=weightSeries([weight(74),estimate],"2028-03-08",7);
 assert.equal(days[5].average,74);
 assert.equal(days[5].measuredDays,1);
 assert.deepEqual(days[6],{date:"2028-03-08",weight:null,average:null,eveningFallback:false,eveningDays:0,measuredDays:0});
});

test("a complete week crossing New Year counts all seven measured dates",()=>{
 const rows=Array.from({length:7},(_,i)=>weight(70+i,"morning",new Date(Date.UTC(2027,11,29+i)).toISOString().slice(0,10)));
 assert.deepEqual(weightSeries(rows,"2028-01-04",7).at(-1),{date:"2028-01-04",weight:76,average:73,eveningFallback:false,eveningDays:0,measuredDays:7});
});

test("modern morning fields share the legacy morning preference",()=>{
 for(const field of ["timeOfDay","measurementType"]){
  const rows=[weight(80,"evening"),{...weight(70),details:{[field]:"morning"}}];
  assert.equal(weightSeries(rows,date,1)[0].average,70);
  assert.equal(measuredWeight([weight(80,"unspecified")],date),null);
 }
});

test("day, week and month label measured evening fallback once per date",()=>{
 for(const field of ["time","timeOfDay","measurementType"]){
  const evening={...weight(74),details:{[field]:"evening"}};
  const estimate=weight(99);
  estimate.details.estimated=true;
  const rows=[estimate,weight(90,"unspecified"),evening,weight(70,"morning","2028-02-29")];
  for(const range of [1,7,30]){
   assert.deepEqual(weightSeries(rows,date,range).at(-1),{date,weight:74,average:72,measuredDays:2,eveningDays:1,eveningFallback:true});
   assert.equal(weightSeries([...rows,weight(72)],date,range).at(-1).eveningDays,0);
  }
  assert.equal(measuredWeight([{...evening,details:{...evening.details,estimated:true}},weight(80,"unspecified")],date),null);
 }
});

test("period-only readings respect morning priority and conflicting tags are skipped",()=>{
 const am={...weight(70),details:{period:"morning"}};
 const pm={...weight(72),details:{period:"evening"}};
 assert.equal(measuredWeight([pm,am],date),70);
 for(const field of ["time","measurementType","timeOfDay"]){
  const conflict={...am,details:{period:"morning",[field]:"evening"}};
  assert.equal(measuredWeight([conflict],date),null);
  assert.equal(measuredWeight([conflict,pm],date),72);
 }
 assert.equal(measuredWeight([{...am,details:{period:"AM"}}],date),null);
});
