import {test} from "node:test";
import assert from "node:assert/strict";
import {techniqueGuides} from "../lib/technique.ts";

test("machine guides follow plan order and merge aliases",()=>{
 const plans=[{title:"Machine leg press",details:{exercises:["seated leg press",{name:"Chest Press"},"lat pull-down","seated cable row"]}}];
 assert.deepEqual(techniqueGuides([...plans,...plans]).map(g=>g.name),["Leg press","Chest press","Lat pulldown","Seated row"]);
});
test("unknown movements, free weights and incidental notes have no diagram",()=>{
 assert.deepEqual(techniqueGuides([{title:"Dumbbell chest press",details:{notes:"skip leg press",exercises:[null,"row","reverse grip lat pulldown"]}}]),[]);
});
