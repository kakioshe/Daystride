import assert from "node:assert/strict";
import {test} from "node:test";
import {measuredWeight,weightSeries} from "../lib/weight-progress.ts";

const date="2028-03-01";
const weight=(value,time="morning",day=date)=>({kind:"weight",value,date:day,details:{time}});

test("empty morning records cannot mask measured weight",()=>{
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
 assert.deepEqual(weightSeries(rows,date,1),[{date,weight:null,average:71,measuredDays:2}]);
 assert.deepEqual(weightSeries(rows,date,30).at(-1),weightSeries(rows,date,1)[0]);
});

test("sparse windows expire and never insert zero or estimated readings",()=>{
 const estimate=weight(80,"morning","2028-03-08");
 estimate.details.estimated=true;
 const days=weightSeries([weight(74),estimate],"2028-03-08",7);
 assert.equal(days[5].average,74);
 assert.equal(days[5].measuredDays,1);
 assert.deepEqual(days[6],{date:"2028-03-08",weight:null,average:null,measuredDays:0});
});

test("a complete week crossing New Year counts all seven measured dates",()=>{
 const rows=Array.from({length:7},(_,i)=>weight(70+i,"morning",new Date(Date.UTC(2027,11,29+i)).toISOString().slice(0,10)));
 assert.deepEqual(weightSeries(rows,"2028-01-04",7).at(-1),{date:"2028-01-04",weight:76,average:73,measuredDays:7});
});
