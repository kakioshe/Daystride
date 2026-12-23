import {test} from "node:test";
import assert from "node:assert/strict";
import {renderToStaticMarkup} from "react-dom/server";
import {FoodDiary} from "../app/dashboard";
const meal={kind:"meal" as const,id:"meal-1",date:"2027-01-01",title:"Breakfast",value:100,details:{startTime:"08:00"}};
function render(details:Record<string,unknown>){
 const plan={...meal,kind:"plan" as const,id:"p",title:"Fixture plan",value:900,details:{status:"completed",...details}};
 const meals=[meal,{...meal,id:"late",title:"Lunch",details:{startTime:"12:00"}}];
 const before=JSON.stringify([plan,meals]);
 const html=renderToStaticMarkup(<FoodDiary meals={meals} plans={[plan]}/>);
 assert.equal(JSON.stringify([plan,meals]),before);
 assert.match(html,/200.*Breakfast.*Lunch/);
 return html;
}
test("FoodDiary hides completed plans even without matching links",()=>{
 for(const details of [{notes:"Logged meal-10."},{notes:"Logged xmeal-1."},{mealId:"meal-10",notes:"Logged meal-1."},{actualMealId:"meal-10"}])
  assert.doesNotMatch(render(details),/Fixture plan/);
});
test("FoodDiary hides completed plans linked by exact or legacy IDs",()=>{
 for(const details of [{mealId:"meal-1"},{actualMealId:"meal-1"},{notes:"Logged meal-1."}]){
  const html=render(details);
  assert.doesNotMatch(html,/Fixture plan/);
  assert.equal(html.match(/Breakfast/g)?.length,1);
 }
});
test("FoodDiary filters meal plans at Brisbane cutoffs while keeping actuals",t=>{
 t.mock.timers.enable({apis:["Date"],now:Date.parse("2026-12-31T23:00:00Z")});
 const show=(date:string,details:Record<string,unknown>={})=>renderToStaticMarkup(
  <FoodDiary date={date} meals={[{...meal,date}]} plans={[{...meal,date,kind:"plan",id:"p",title:"Fixture plan",details:{status:"planned",...details}}]}/>);
 const past=show("2026-12-31");
 assert.match(past,/Breakfast/);
 assert.doesNotMatch(past,/Meal plan|Fixture plan/);
 for(const d of [{startTime:"08:59"},{startTime:"09:00"},{endTime:"09:00"},{startTime:"08:00",endTime:"25:00"},{status:"scheduled",calendarId:"x",endTime:"08:00"}])
  assert.doesNotMatch(show(meal.date,d),/Fixture plan/);
 for(const d of [{},{startTime:"09:01",mealId:"meal-1"},{startTime:"08:00",endTime:"09:01"}])
  assert.match(show(meal.date,d),/Fixture plan/);
 for(const date of [meal.date,"2027-01-02"]){
  for(const d of [{status:"cancelled"},{status:"completed"},{status:"superseded"},{superseded:true}])
   assert.doesNotMatch(show(date,d),/Fixture plan/);
 }
 assert.match(show("2027-01-02",{startTime:"01:00"}),/Fixture plan/);
 t.mock.timers.tick(15*3600000);
 assert.doesNotMatch(show(meal.date),/Meal plan/);
});
