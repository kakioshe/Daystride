import {test} from "node:test";
import assert from "node:assert/strict";
import {renderToStaticMarkup as render} from "react-dom/server";
import Catalogue,{CatalogueRows} from "../app/catalogue";

const profile=(location:string,equipment:unknown[])=>({kind:"profile" as const,id:location,date:"2020-01-01",title:"Fixture",value:null,
 details:{category:"equipment_inventory",location,equipment}});
const records=[profile("home",[{name:"Dumbbells",verification:"verified"},"chair"]),
 profile("work",[{name:"Pulley",exercises:["Lat pulldown"]}])];
const rows=(location:string)=>render(<CatalogueRows records={records} location={location}/>);
test("home uses saved profiles across dates and handles legacy equipment",()=>{
 const html=render(<Catalogue records={records}/>);
 assert.match(html,/Home.*Office.*No equipment/);
 assert.match(html,/Goblet squat.*Confirmed · dumbbell/);
 assert.match(html,/Conditional · check setup · chair or flat bench/);
 assert.doesNotMatch(html,/Flat dumbbell bench press|Lat pulldown/);
});
test("office shows conditional machine guide without borrowing home equipment",()=>{
 const html=rows("work");
 assert.match(html,/Lat pulldown.*Conditional.*lat pulldown machine.*Mayo Clinic video/);
 assert.doesNotMatch(html,/Goblet squat/);
});
test("no equipment ignores optional gear and missing profiles fail gracefully",()=>{
 const html=rows("none");
 assert.match(html,/Forearm plank/);
 assert.doesNotMatch(html,/Wall calf|Goblet|Lat pulldown|Seated figure/);
 assert.match(render(<Catalogue records={[]}/>),/No inventory.*Shoulder rolls/);
});

import {resolveExercise,techniqueGuides} from "../lib/technique";
test("Machine guides require specific stations and keep cable attachments conditional",()=>{
 const inventory=["Pec deck","Leg developer","Shoulder press machine"].map(name=>({name,verification:"confirmed"}));
 const html=render(<CatalogueRows records={[profile("home",inventory)]} location="home"/>);
 for(const slug of ["machine-shoulder-press","pec-deck","leg-extension"])assert.ok(html.includes("strengthlog.com/"+slug+"/"));
 assert.equal(html.match(/StrengthLog guide/g)?.length,3);
 const cable=render(<CatalogueRows records={[profile("home",[{name:"Cable",verification:"confirmed",exercises:["Pec fly"]}])]} location="home"/>);
 assert.match(cable,/Pec fly.*Conditional/);
 assert.doesNotMatch(cable,/Machine shoulder press|Seated leg extension/);
});
test("Legacy machine aliases have conservative roles and no variant matches",()=>{
 const guides=techniqueGuides([{kind:"plan",id:"a",date:"2027-01-01",value:null,title:"Shoulder press (machine)",details:{exercises:["PEC DECK","leg extensions","seated leg extension"]}}]);
 assert.deepEqual(guides.map(g=>g.muscles),[["shoulders","triceps"],["chest","shoulders"],["quads"]]);
 assert.deepEqual(guides.map(g=>g.muscleRoles?.secondary),[["triceps"],["shoulders"],[]]);
 for(const name of ["shoulder press","dumbbell shoulder press","reverse pec deck","cable fly","leg curl"])assert.equal(resolveExercise(name),undefined);
});
