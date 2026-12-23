import {test} from "node:test";
import assert from "node:assert/strict";
import {renderToStaticMarkup} from "react-dom/server";
import {dailyNutrition,NutritionCoverage} from "../app/nutrition-coverage";
import {weightSeries} from "../lib/weight-progress";
import type {RecordItem} from "../lib/fitness";
const meal:RecordItem={id:"m",kind:"meal",date:"2027-01-01",title:"Fixture",value:100,details:{estimated:true,proteinG:0,fiberG:3}};
const supplement={...meal,id:"s",value:12,details:{mealType:"supplement"}};
function render(records:RecordItem[],range:number){
 const days=weightSeries(records,meal.date,range).map(d=>dailyNutrition(records.filter(r=>r.date===d.date)));
 return renderToStaticMarkup(<NutritionCoverage days={days}/>);
}
test("Sparse weekly logs count each actual once and preserve zero and legacy fibre",()=>{
 const html=render([meal,meal,supplement,{...meal,id:"p",kind:"plan",value:800}],7);
 assert.match(html,/112 kcal.*Partial · 1\/7 days.*Protein.*>0 g<.*Fibre.*>3 g</);
});
test("Unknown supplement energy is partial even with every day represented",()=>{
 const unknown={...supplement,value:null};
 assert.match(render([meal,unknown],1),/100 kcal.*Partial · 1\/1/);
 assert.equal(dailyNutrition([unknown]).energy.sum,null);
 assert.equal(render([unknown],7).match(/Not logged/g)?.length,3);
 assert.equal(dailyNutrition([{...meal,value:0}]).energy.sum,0);
});
test("Month uses Brisbane date across New Year and excludes adjacent dates",()=>{
 const html=render([meal,{...meal,id:"edge",date:"2026-12-03",details:{loggedAt:"2026-12-02T14:00:00Z"}},
  {...meal,id:"old",date:"2026-12-02"},{...meal,id:"future",date:"2027-01-02"}],30);
 assert.match(html,/200 kcal.*2\/30 days.*Protein.*1\/30 days/);
});
