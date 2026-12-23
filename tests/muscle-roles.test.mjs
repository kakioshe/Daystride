import {test} from "node:test";
import assert from "node:assert/strict";
import {exerciseCatalogue,resolveMuscleRoles as roles} from "../lib/technique.ts";

test("all strength guides resolve one disjoint role per tracked group",()=>{
 const strength=exerciseCatalogue.filter(g=>g.type!=="mobility");
 assert.equal(strength.length,12);
 for(const g of strength){
  const r=roles(null,g.id);
  assert.ok(r.primary.length);
  assert.deepEqual([...new Set([...r.primary,...r.secondary])],g.muscles);
  assert.equal(r.primary.length+r.secondary.length,g.muscles.length);
  for(const name of [g.name,...g.aliases])assert.equal(roles(name),r);
 }
});
test("legacy names retain direct targets and assisting groups",()=>{
 for(const [name,primary,secondary] of [
  ["DB RDL",["hamstrings","glutes"],[]],["plank",["core"],[]],
  ["seated leg press",["quads","glutes"],[]],["DB goblet squat",["quads","glutes"],[]],
  ["Flat DB bench press",["chest","shoulders"],["triceps"]],
  ["Chest press machine",["chest","shoulders"],["triceps"]],
  ...["seated cable row","lat pull down","bench supported dumbbell row"].map(n=>[n,["back"],["biceps"]])
 ]){
  assert.deepEqual(roles(name)?.primary,primary,name);
  assert.deepEqual(roles(name)?.secondary,secondary,name);
 }
});
test("no strength roles for mobility, cardio, unknown variants or unsupported IDs",()=>{
 for(const name of ["shoulder rolls","walking","rowing ergometer","deadlift","incline DB bench press",null])
  assert.equal(roles(name),undefined);
 assert.equal(roles("Leg press","unknown"),undefined);
});
