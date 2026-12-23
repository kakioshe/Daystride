import {test} from "node:test";
import assert from "node:assert/strict";
import {renderToStaticMarkup} from "react-dom/server";
import SetPoints from "../app/set-points";
import type {RecordItem} from "../lib/fitness";

const date="2027-01-02";
const press=(id:string,day:string,sets?:number):RecordItem=>({kind:"workout",id,date:day,title:"Chest press",value:null,details:{sets,kg:47}});
const render=(workouts:RecordItem[],today=date)=>renderToStaticMarkup(<SetPoints workouts={workouts} date={date} today={today}/>);
test("Today and seven days use fixed bands and actuals only",()=>{
 const a=press("a",date,2);
 const html=render([a,a,press("b","2026-12-27",4),press("old","2026-12-26",8),
  {...press("p",date,20),kind:"plan"}]);
 assert.match(html,/Today.*2\/7|2\/7 days scored.*Today/);
 assert.match(html,/chest.*#d7eee7[^>]*>2<.*#145744[^>]*>6</);
 assert.match(html,/triceps.*>1<.*#71c4ac[^>]*>3</);
 assert.doesNotMatch(html,/planned|47 kg|>20</i);
});
test("legacy coverage and partial totals are distinct from missing scores",()=>{
 const html=render([press("a",date),press("b","2027-01-01",3)],"2027-01-04");
 assert.match(html,/Selected day.*chest.*>Coverage<.*>3\*/);
 assert.match(html,/1 unscored workout/);
 assert.match(render([]),/No scored strength sets/);
});

const past=["2026-12-26","2026-12-19","2026-12-12","2026-12-05"].map(day=>press(day,day,4));
test("one muscle comparison opens with neutral wording and four prior weeks",()=>{
 for(const [sets,label] of [[2,"Below usual"],[4,"Same as usual"],[5,"Above usual"]] as const){
  const html=render([...past,press("now",date,sets)]);
  assert.equal(html.match(/aria-expanded="true"/g)?.length,1);
  assert.ok(html.includes(label+" · Prior 4-week average 4 pts/week"));
  assert.doesNotMatch(html,/good|bad|recovery|target|%/i);
 }
});
test("partial, zero and sparse history never produce a relative label",()=>{
 const current=press("now",date,3);
 for(const history of [past.slice(1),[...past,press("extra",past[0].date,0)],[...past,press("legacy",past[0].date)]]){
  const html=render([...history,current]);
  assert.match(html,/Building baseline · 3\/4 prior weeks scored/);
  assert.doesNotMatch(html,/usual|pts\/week|%/);
 }
 const incomplete=render([...past,current,press("legacy",date)]);
 assert.match(incomplete,/Incomplete set counts/);
 assert.doesNotMatch(incomplete,/usual|pts\/week|%/);
});

test("Strength details starts closed with the method and comparison inside",()=>{
 const html=render([...past,press("now",date,3)]);
 const [visible,inside]=html.split("<details><summary>Strength details</summary>");
 assert.match(visible,/Estimated strength set points.*1\/7 days scored/);
 assert.doesNotMatch(visible,/table|average|Direct set/);
 assert.match(inside,/<table.*Prior 4-week average.*Direct set = 1.*Secondary = 0.5.*<\/details>/);
 assert.equal(render([press("legacy",date)]).split("<details>")[0].includes("1 unscored workout"),true);
});
test("Strength disclosure shows last scored day with uncertainty, never a readiness score",()=>{
 const html=render([press("a","2026-12-31",2)]);
 assert.match(html,/<details>.*Last scored strength session · 2026-12-31 · Direct.*cannot establish readiness/);
 assert.doesNotMatch(html,/%|recovered|hours left/i);
 assert.match(render([press("legacy",date)]),/Unknown in these 7 days/);
 assert.match(render([press("future",date,2)],"2027-01-01"),/Unknown in these 7 days/);
});
