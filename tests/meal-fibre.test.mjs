import {test} from "node:test";
import assert from "node:assert/strict";
import {mealFibre} from "../lib/meal-fibre.ts";

test("daily fibre includes legacy entries once and preserves zero",()=>{
 const values=[{fiberG:4},{fibreG:3,fiberG:3},{fibreG:0,fiberG:8},{fibreG:null,fiberG:2},{}].map(mealFibre);
 assert.deepEqual(values,[4,3,0,2,null]);
 const known=values.filter(v=>v!==null);
 assert.equal(known.length,4);
 assert.equal(known.reduce((a,b)=>a+b,0),9);
});
test("missing and invalid fibre stay unknown",()=>{
 for(const details of [{},{fiberG:null},{fibreG:""},{fiberG:NaN}])assert.equal(mealFibre(details),null);
});
