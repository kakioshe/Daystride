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

import {exerciseCatalogue,resolveExercise,planExercise} from "../lib/technique.ts";
test("all catalogue IDs and aliases resolve to their single canonical guide",()=>{
 assert.equal(new Set(exerciseCatalogue.map(g=>g.id)).size,13);
 for(const g of exerciseCatalogue){
  assert.ok(g.muscles.length);
  assert.equal(resolveExercise(null,g.id),g);
  for(const name of [g.name,...g.aliases])assert.equal(resolveExercise(name.toUpperCase().replaceAll(" ","_")),g);
  for(const alternative of g.alternatives)assert.ok(g.requiredEquipmentIds.includes(alternative.insteadOf));
 }
 assert.deepEqual(resolveExercise("DB RDL").requiredEquipmentIds,["dumbbell-pair"]);
 assert.deepEqual(resolveExercise("plank").optionalEquipmentIds,["mat"]);
 assert.equal(resolveExercise("machine goblet squat"),undefined);
 assert.equal(resolveExercise("plank","unknown"),undefined);
});
test("legacy plans and explicit IDs resolve without changing records",()=>{
 const legacy={title:"Bench-supported dumbbell row",details:{}};
 assert.equal(planExercise(legacy).id,"bench-supported-dumbbell-row");
 const plan={title:"Fixture",details:{exerciseId:"leg-press",exercises:[{exerciseId:"leg-press"}]}};
 const snapshot=JSON.stringify(plan);
 assert.deepEqual(techniqueGuides([plan]).map(g=>g.id),["leg-press"]);
 assert.equal(JSON.stringify(plan),snapshot);
});
