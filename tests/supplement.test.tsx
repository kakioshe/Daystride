import {test} from "node:test";
import assert from "node:assert/strict";
import React from "react";
import {renderToStaticMarkup} from "react-dom/server";
import {FoodDiary,MealRow} from "../app/dashboard";

const meal=(details:Record<string,unknown>,value:number|null=null,id="a")=>({
 kind:"meal" as const,id,title:"Fixture",date:"2027-01-01",value,details
});
const render=(...meals:ReturnType<typeof meal>[])=>renderToStaticMarkup(<FoodDiary meals={meals} plans={[]}/>);
const vitamin=meal({mealType:"supplement",quantity:"1 tablet",doseIU:1000,doseMcg:25,vitaminDMcg:25});
test("Food Diary shows one recorded dose and no invented energy",()=>{
 const html=render(vitamin);
 assert.match(html,/1 tablet · 1000 IU \(25 mcg\)/);
 assert.doesNotMatch(html,/Nutrition not logged|>0 kcal/);
 assert.match(render(meal({doseMcg:2.5})),/2.5 mcg/);
 assert.match(render(meal({})),/Nutrition not logged/);
});
test("unknown supplement energy is partial and known energy contributes",()=>{
 const food=meal({},300,"food");
 assert.match(render(food,vitamin),/300.*Partial/);
 assert.match(render(food,meal({mealType:"Supplement"},35)),/335.*Estimate/);
});
test("expanded supplement keeps known nutrients only and regular meals retain placeholders",()=>{
 const render=(r:ReturnType<typeof meal>)=>renderToStaticMarkup(<MealRow r={r} initialOpen/>);
 const html=render(vitamin);
 assert.match(html,/aria-expanded="true"/);
 assert.equal(html.match(/25 mcg/g)?.length,1);
 assert.doesNotMatch(html,/nutrient-list|Nutrition not logged/);
 const mixed=render(meal({mealType:"supplement",quantity:2,quantityUnit:"capsules",proteinG:0,magnesiumMg:50,micronutrients:{Zinc:{amount:2,unit:"mg"}}},12));
 assert.match(mixed,/2 capsules/);
 assert.match(mixed,/Zinc.*2 mg.*Magnesium.*50 mg.*Energy.*12 kcal.*Protein.*0 g/);
 assert.doesNotMatch(mixed,/Carbohydrates|<dd>Not logged/);
 assert.match(render(meal({})),/Carbohydrates.*Not logged/);
});
