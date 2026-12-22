import assert from "node:assert/strict";
import {test} from "node:test";
import {measuredWeight} from "../lib/weight-progress.ts";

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
