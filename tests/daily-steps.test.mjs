import {test} from "node:test";
import assert from "node:assert/strict";
import {dailySteps} from "../lib/daily-steps.ts";
const date="2027-01-01";
const row=(id,value,details={})=>({date,kind:"steps",id,value,details});
const snapshot=(id,value,time)=>row(id,value,{source:"apple-health-day-total",observedAt:"2026-12-31T"+time+"Z",partial:true});
const early=snapshot("a",120,"14:00"),late=snapshot("b",110,"14:30");
const extra=row("c",5,{source:"manual",stepRole:"extra",nonOverlapping:true,observedAt:"2027-01-01T00:10:00+10:00"});
const read=(...rows)=>dailySteps(rows,date);
test("Brisbane midnight, replay, later correction and explicit extras",()=>{
 const records=[late,early,late,extra,extra,{...extra,kind:"workout"}];
 const copy=structuredClone(records);
 assert.deepEqual(read(...records),{value:115,extraSteps:5,source:"apple-health-day-total",asOf:late.details.observedAt,date,partial:true,status:"partial",profileId:"primary"});
 assert.deepEqual(copy,records);
 assert.equal(read(snapshot("x",1,"13:59")).status,"review");
 assert.equal(read(early,snapshot("x",2,"14:00")).status,"review");
});
test("legacy zero, missing, competing sources, plans and separate profiles",()=>{
 assert.equal(read().value,null);
 assert.equal(read({...early,profileId:null}).value,null);
 assert.equal(read(extra).value,null);
 assert.equal(read(row("x",0)).value,0);
 assert.equal(read(early,row("x",120)).status,"review");
 assert.equal(read(early,{...late,profileId:"secondary"},{...late,kind:"plan"}).value,120);
 for(const n of [-1,1.1,"4",NaN,Infinity])assert.equal(read(row("x",n)).value,null);
});

test("stable source ID revisions ignore stale replay even after a decrease",()=>{
 const correction={...late,id:early.id};
 for(const rows of [[early,correction,early],[correction,early,correction]]){
  assert.equal(read(...rows).value,110);
  assert.equal(read(...rows).asOf,late.details.observedAt);
 }
 assert.equal(read(early,{...early,value:0}).status,"review");
 assert.equal(read(early,{...correction,details:{...correction.details,source:"other"}}).status,"review");
});
test("manual extras need explicit separation and a unique stable identity",()=>{
 const zero=row("legacy",0);
 assert.equal(read(zero,extra,extra).value,5);
 assert.equal(read(zero,extra,{...extra,value:4}).status,"review");
 assert.equal(read(zero,{...extra,details:{...extra.details,nonOverlapping:false}}).status,"review");
 assert.equal(read(zero,{...extra,profileId:"secondary"}).value,0);
 assert.equal(read(zero,{...extra,details:{...extra.details,profileId:"secondary"}}).status,"review");
 assert.equal(read(zero,{...extra,kind:"workout"}).value,0);
});
test("legacy partial and asOf retain Brisbane day and zero without inventing a timestamp",()=>{
 assert.equal(read(row("old",0,{partial:true})).status,"partial");
 assert.equal(read(row("old",0)).asOf,null);
 const legacy=asOf=>row("old",0,{source:"manual",asOf});
 assert.equal(read(legacy(date+"T23:59:59+10:00")).value,0);
 assert.equal(read(legacy(date+"T14:00:00Z")).status,"review");
 assert.equal(read({...early,date:"2026-12-31"}).status,"unknown");
 assert.equal(dailySteps([],"2027-02-29").status,"review");
});

test("extras require a zoned observation inside the selected Brisbane day",()=>{
 const manual=fields=>row("extra",5,{stepRole:"extra",source:"manual",nonOverlapping:true,...fields});
 for(const fields of [{},{observedAt:null},{asOf:"invalid"},{observedAt:date+"T12:00"},
  {asOf:"2026-12-31T13:59:59.999Z"},{observedAt:date+"T14:00Z"},
  {observedAt:date+"T04:00+15:00"},{observedAt:date+"T10:00Z",asOf:"bad"}]){
  const result=read(early,manual(fields));
  assert.equal(result.status,"review");assert.equal(result.value,null);
 }
 for(const fields of [{asOf:"2026-12-31T14:00Z"},{observedAt:date+"T13:59:59.999Z"},
  {observedAt:date+"T00:00+10:00",asOf:"2026-12-31T14:00Z"}])
  assert.equal(read(early,manual(fields)).value,125);
});
test("aliases must identify one instant for both extras and corrected totals",()=>{
 const midnight="2026-12-31T14:00:00Z";
 for(const original of [late,extra]){
  for(const asOf of [midnight,null,"bad"]){
   const invalid={...original,details:{...original.details,asOf}};
   assert.equal(read(early,invalid).status,"review");
  }
 }
 const corrected={...late,id:early.id,details:{...late.details,asOf:date+"T00:30:00+10:00"}};
 assert.equal(read(corrected,early,extra).value,115);
 const legacy=row("old",0,{});
 assert.equal(read(legacy).value,0);assert.equal(read(legacy).asOf,null);
 assert.deepEqual(legacy.details,{});
});
