import type {RecordItem} from "./fitness";

const guides=[
 {name:"Leg press",aliases:["seated leg press"],cue:"Set feet shoulder-width apart. Press the platform away and stop before your knees lock.",video:"leg-press/vid-20084684",part:"Footplate"},
 {name:"Chest press",aliases:["seated chest press"],cue:"Set handles at or just below shoulder height. Press forward with a steady back and soft elbows.",video:"chest-press/vid-20084687",part:"Handles"},
 {name:"Lat pulldown",aliases:["lat pull down"],cue:"Grip just outside shoulder width. Slowly draw the bar down toward your chest.",video:"lat-pull-down/vid-20084683",part:"Bar"},
 {name:"Seated row",aliases:["seated cable row"],cue:"Start with arms extended. Draw the handle toward your waist, then return slowly.",video:"seated-row/vid-20084688",part:"Cable grip"}
];

export function techniqueGuides(plans:RecordItem[]){
 const matches=new Set<typeof guides[number]>();
 for(const {title,details} of plans){
  const exercises=Array.isArray(details.exercises)?details.exercises:[];
  for(const raw of [title,details.exercise,details.exerciseName,...exercises]){
   const name=typeof raw==="string"?raw:raw?.name;
   if(typeof name!=="string")continue;
   const key=name.toLowerCase().trim().replace(/[-_\s]+/g," ").replace(/^machine | machine$/g,"");
   const guide=guides.find(g=>g.name.toLowerCase()===key||g.aliases.includes(key));
   if(guide)matches.add(guide);
  }
 }
 return [...matches];
}
