import {test} from "node:test";
import assert from "node:assert/strict";
import {renderToStaticMarkup} from "react-dom/server";
import {MealRow,FoodDiary} from "../app/dashboard";
const row=(details:Record<string,unknown>)=>({kind:"meal" as const,id:"a",title:"Fixture",date:"2027-01-01",value:420,details:{proteinG:24,...details}});
const open=(details:Record<string,unknown>)=>renderToStaticMarkup(<MealRow r={row(details)} initialOpen/>);
test("Expanded meal separates consumed amounts from the full recipe without scaling nutrition",()=>{
 const details={portionFraction:2/3,portionIngredients:[{name:"Rice",grams:100},{name:"Milk",amount:20,unit:"mL"}],fullRecipeIngredients:{riceG:150,milkMl:30},fullRecipeCalories:630};
 const html=open(details);
 assert.match(html,/Consumed · 2\/3 serving.*Rice 100 g · Milk 20 mL.*<details><summary>Full recipe.*rice 150 g.*milk 30 mL.*420 kcal.*24 g/);
 const meal=row(details);
 const diary=renderToStaticMarkup(<FoodDiary meals={[meal]} plans={[{...meal,id:"p",kind:"plan",value:900}]}/>);
 assert.match(diary,/Energy.*420.*Protein.*24/);
 assert.doesNotMatch(diary,/630|1050|Consumed/);
});
test("Whole serving and exact fractions display without repeating the recipe",()=>{
 const portionIngredients={oatsG:40};
 const html=open({portionFraction:1,portionIngredients,recipeIngredients:portionIngredients});
 assert.match(html,/Whole serving.*oats 40 g/);
 assert.doesNotMatch(html,/Full recipe/);
 assert.match(open({portionFraction:"2/3"}),/2\/3 serving/);
});
test("Invalid or absent portions retain notes and never derive consumed quantities",()=>{
 for(const portionFraction of [undefined,0,-1,1.3,"2/0","bad",{},NaN]){
  const html=open({portionFraction,notes:"Legacy note",portionIngredients:[null,{}]});
  assert.match(html,/Legacy note/);
  assert.doesNotMatch(html,/Consumed|serving|NaN|object Object/);
 }
 assert.doesNotMatch(open({portionFraction:0.5,recipeIngredients:{riceG:120}}),/60 g/);
});
