import {test} from "node:test";
import assert from "node:assert/strict";
import {renderToStaticMarkup} from "react-dom/server";
import {DateRail,nearestDay} from "../app/dashboard";

function dates(date:string){
 const html=renderToStaticMarkup(<DateRail date={date} onDate={()=>assert.fail("unexpected selection")}/>);
 const days=[...html.matchAll(/data-day="([^"]+)"/g)].map(m=>m[1]);
 assert.equal(days.length,181);
 assert.equal(days[90],date);
 assert.equal(html.match(/aria-pressed="true"/g)?.length,1);
 assert.ok(html.includes('data-day="'+date+'" aria-label='));
 return days;
}
test("DateRail keeps the selected day across year and leap-day boundaries",()=>{
 assert.deepEqual(dates("2027-01-01").slice(89,92),["2026-12-31","2027-01-01","2027-01-02"]);
 assert.deepEqual(dates("2028-02-29").slice(89,92),["2028-02-28","2028-02-29","2028-03-01"]);
});
test("Rapid rail reversals match full scan at edges, fractional offsets and ties",()=>{
 const days=dates("2027-01-01");
 let reads=0;
 const rail={clientWidth:320,scrollLeft:0,children:days.map((day,i)=>({
  dataset:{day},get offsetLeft(){reads++;return 134+58*i},get offsetWidth(){reads++;return 52}
 }))};
 for(const width of [320,375,430]){
  rail.clientWidth=width;
  for(const x of [-100,10490,5220,29,29.01,28.99,...Array.from({length:181},(_,i)=>i*58+29)]){
   rail.scrollLeft=x;
   const center=x+width/2;
   const expected=rail.children.reduce((a,b)=>Math.abs(a.offsetLeft+a.offsetWidth/2-center)<=Math.abs(b.offsetLeft+b.offsetWidth/2-center)?a:b);
   reads=0;
   assert.equal(nearestDay(rail as unknown as HTMLDivElement),expected);
   assert.ok(reads<=16);
  }
 }
});
