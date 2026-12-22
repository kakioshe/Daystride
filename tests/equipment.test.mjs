import assert from "node:assert/strict";
import {test} from "node:test";
import {resolveExercise} from "../lib/technique.ts";
import {equipmentMatch} from "../lib/equipment.ts";

const profile=(location,...equipment)=>({kind:"profile",details:{category:"equipment_inventory",location,equipment}});
const item=(name,verification="confirmed")=>({name,verification});
const status=(name,...rows)=>equipmentMatch(resolveExercise(name),rows,"home").status;
test("every requirement must be available at one location",()=>{
 const weights=profile("home",item("Dumbbells"));
 const bench=item("Flat_weight bench");
 assert.equal(status("Flat DB bench press",weights,profile("work",bench)),"missing");
 assert.equal(status("Flat DB bench press",profile("home",item("Dumbbells"),bench)),"confirmed");
 assert.equal(status("DB RDL",profile("home",item("single dumbbell"))),"missing");
 assert.equal(status("goblet squat",weights),"confirmed");
 assert.equal(status("DB RDL"),"unknown");
 assert.equal(status("Flat DB bench press",profile("home",item("Dumbbells"),item("weight bench"))),"conditional");
 assert.equal(status("DB RDL",profile("home",{...item("Dumbbells"),quantity:0})),"missing");
});
test("only explicit alternatives count and optional gear never blocks",()=>{
 assert.equal(status("seated figure four",profile("home",item("flat bench"))),"confirmed");
 assert.equal(status("flat DB bench press",profile("home",item("chair"),item("dumbbells"))),"missing");
 assert.equal(status("plank"),"confirmed");
 assert.equal(status("shoulder rolls",profile("home")),"confirmed");
});
test("uncertain verification or machine attachments cannot confirm a match",()=>{
 const match=e=>status("lat pull-down",profile("home",e));
 assert.equal(match(item("Lat pulldown","unconfirmed")),"conditional");
 assert.equal(match({...item("Cable station"),exercises:["Lat pulldown"]}),"conditional");
 assert.equal(match({...item("Lat pulldown"),attachmentsConfirmed:false}),"conditional");
 assert.equal(match(item("Lat pulldown","unavailable")),"missing");
 assert.equal(match(item("Lat pulldown machine")),"confirmed");
 assert.equal(match(item("Cable station")),"missing");
});
