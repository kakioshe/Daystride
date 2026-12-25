import type {RecordItem} from "./fitness";

const flexibility="https://www.nhs.uk/live-well/exercise/flexibility-exercises/";
const ace="https://www.acefitness.org/resources/everyone/exercise-library/";
// Direct = primary target, secondary = assisting group. Only classify groups
// already tracked for this movement. A broad group appears once, direct first.
// These are movement roles, never evidence of a completed set.
type Group="quads"|"glutes"|"chest"|"shoulders"|"triceps"|"biceps"|"back"|"hamstrings"|"core";
function roles(primary:Group[],secondary:Group[],reference:string){
 return {muscles:[...primary,...secondary],muscleRoles:{primary,secondary,
  source:"https://www.strengthlog.com/"+reference+"/"}};
}
type Metadata={
 muscleRoles?:ReturnType<typeof roles>["muscleRoles"];
 id:string; name:string; aliases:string[]; muscles:string[];
 requiredEquipmentIds:string[]; optionalEquipmentIds:string[];
 alternatives:{insteadOf:string; equipmentId:string}[];
};
type Exercise=Metadata & (
 {type:"machine"; cue:string; video?:string; part:string} |
 {type:"strength"|"mobility"; pose:number; labels:string[]; cues:string[]; link?:string}
);
export const exerciseCatalogue:readonly Exercise[]=[
 // Unloaded warm-up variants use the non-scoring mobility guides.
 {id:"ankle-circles",name:"Ankle circles",aliases:["ankle circle","seated ankle circles"],type:"mobility",pose:4,
  muscles:["calves"],requiredEquipmentIds:["chair"],optionalEquipmentIds:[],alternatives:[],
  labels:["Lift foot","Circle toes"],cues:["Sit tall on a steady chair and lift one foot clear of the floor.","Keep the knee still. Trace small circles with your toes, reverse, then switch feet."]},
 {id:"standing-calf-raise",name:"Standing calf raise",aliases:["standing calf raises","standing bodyweight calf raises"],type:"mobility",pose:5,
  muscles:["calves"],requiredEquipmentIds:[],optionalEquipmentIds:["wall"],alternatives:[],
  labels:["Heels down","Rise"],cues:["Stand with feet hip-width apart. Use a wall for balance if needed.","Lift both heels evenly, keeping weight over the balls of your feet. Lower slowly."]},
 {id:"standing-hip-circles",name:"Standing hip circles",aliases:["standing hip circle","standing pelvic circles"],type:"mobility",pose:6,
  muscles:["glutes","core"],requiredEquipmentIds:[],optionalEquipmentIds:[],alternatives:[],
  labels:["Centre","Circle hips"],cues:["Stand with feet apart, knees soft and hands on hips.","Keep both feet planted. Move your pelvis in a small smooth circle, then reverse."]},
 {id:"march-in-place",name:"March in place",aliases:["marching in place","march on the spot","marching on the spot"],type:"mobility",pose:7,
  muscles:["quads","calves"],requiredEquipmentIds:[],optionalEquipmentIds:[],alternatives:[],
  labels:["Stand tall","Lift knee"],cues:["Stand tall with elbows bent and shoulders relaxed.","Lift one knee as the opposite arm swings forward. Step down softly and alternate in place."]},
 {id:"easy-walking",name:"Easy walking",aliases:["easy walk","walking at an easy pace"],type:"mobility",pose:8,
  muscles:["calves","glutes"],requiredEquipmentIds:[],optionalEquipmentIds:[],alternatives:[],
  labels:["Step","Roll through"],cues:["Look ahead and take relaxed steps at a comfortable pace.","Roll through the front foot as the back heel lifts. Let your arms swing naturally."]},
 {id:"wall-calf-stretch",type:"mobility",muscles:["calves"],
  requiredEquipmentIds:["wall"],optionalEquipmentIds:[],alternatives:[],
  name:"Wall calf stretch",aliases:["calf stretch against wall", "standing wall calf stretch"],pose:0,link:flexibility,
  cues:["Place both hands on the wall and step one foot back.","Bend the front knee gently. Keep the back leg straight and both heels down."],labels:["Start","Stretch"]},
 {id:"shoulder-rolls",type:"mobility",muscles:["shoulders"],
  requiredEquipmentIds:[],optionalEquipmentIds:[],alternatives:[],
  name:"Shoulder rolls",aliases:["shoulder roll"],pose:1,link:"https://www.nhs.uk/live-well/exercise/how-to-warm-up-before-exercising/",
  cues:["Stand tall with your arms loose and neck relaxed.","Circle both shoulders slowly forward, then reverse the motion."],labels:["Forward","Backward"]},
 {id:"seated-figure-four-stretch",type:"mobility",muscles:["glutes"],
  requiredEquipmentIds:["chair"],optionalEquipmentIds:[],alternatives:[{"insteadOf": "chair", "equipmentId": "flat-bench"}],
  name:"Seated figure four stretch",aliases:["seated figure 4 stretch", "seated figure four", "seated figure 4"],pose:2,link:"https://www.southtees.nhs.uk/resources/gluteal-stretch-in-sitting/",
  cues:["Sit tall and rest one ankle across the opposite thigh, just above the knee.","Keeping your back long, hinge forward gently until you feel a buttock stretch."],labels:["Start","Stretch"]},
 {id:"standing-side-bend",type:"mobility",muscles:["core"],
  requiredEquipmentIds:[],optionalEquipmentIds:[],alternatives:[],
  name:"Standing side bend",aliases:["standing side bends", "standing sideways bend"],pose:3,link:flexibility,
  cues:["Stand with feet hip-width apart and arms by your sides.","Slide one hand down your thigh without twisting. Come back upright."],labels:["Start","Stretch"]},
 {id:"goblet-squat",type:"strength",...roles(["quads", "glutes"],[],"goblet-squat"),
  requiredEquipmentIds:["dumbbell"],optionalEquipmentIds:[],alternatives:[],
  name:"Goblet squat",aliases:["dumbbell goblet squat", "db goblet squat", "goblet squat (dumbbell)"],pose:0,link:ace+"362/goblet-squat/",labels:["Stand","Squat"],
  cues:["Hold one dumbbell upright at your chest, feet shoulder-width apart.","Keep your elbows tucked and back straight as you squat. Press through both feet to stand."]},
 {id:"flat-dumbbell-bench-press",type:"strength",...roles(["chest", "shoulders"],["triceps"],"dumbbell-chest-press"),
  requiredEquipmentIds:["dumbbell-pair", "flat-bench"],optionalEquipmentIds:[],alternatives:[],
  name:"Flat dumbbell bench press",aliases:["dumbbell bench press", "flat db bench press", "dumbbell flat bench press", "dumbbell bench press (flat)"],pose:1,link:ace+"19/chest-press/",labels:["Arms up","Lower"],
  cues:["Lie on a flat bench, feet planted and shoulder blades back and down.","Lower both weights slowly toward mid-chest. Keep wrists straight as you press back up."]},
 {id:"bench-supported-dumbbell-row",type:"strength",...roles(["back"],["biceps"],"dumbbell-row"),
  requiredEquipmentIds:["dumbbell", "flat-bench"],optionalEquipmentIds:[],alternatives:[],
  name:"Bench supported dumbbell row",aliases:["bench supported single arm dumbbell row", "single arm bench supported dumbbell row", "one arm bench supported dumbbell row", "single arm dumbbell row (bench supported)", "one arm dumbbell row (bench supported)"],pose:2,link:ace+"126/single-arm-row/",labels:["Arm down","Pull"],
  cues:["Support one hand and the same-side knee on the bench. Let the other arm hang.","Draw the elbow back close to your ribs without twisting. Lower slowly."]},
 {id:"dumbbell-romanian-deadlift",type:"strength",...roles(["hamstrings", "glutes"],[],"dumbbell-romanian-deadlift"),
  requiredEquipmentIds:["dumbbell-pair"],optionalEquipmentIds:[],alternatives:[],
  name:"Dumbbell romanian deadlift",aliases:["dumbbell romanian deadlifts", "db romanian deadlift", "dumbbell rdl", "db rdl", "romanian deadlift (dumbbells)", "romanian deadlift (dumbbell)", "dumbbell romanian deadlift (rdl)"],pose:3,link:"https://www.acefitness.org/resources/pros/expert-articles/7963/what-is-the-difference-between-romanian-deadlift-vs-deadlift/",labels:["Stand","Hip hinge"],
  cues:["Start upright with soft knees and the dumbbells close to your thighs.","Send your hips back, keeping your spine neutral. Stop at hamstring tension, then drive your hips forward to stand."]},
 {id:"forearm-plank",type:"strength",...roles(["core"],[],"plank"),
  requiredEquipmentIds:[],optionalEquipmentIds:["mat"],alternatives:[],
  name:"Forearm plank",aliases:["forearm planks", "front plank", "elbow plank", "plank (forearms)", "plank (forearm)", "plank"],pose:4,link:ace+"32/front-plank/",labels:["Forearm setup","Hold"],
  cues:["Lie face down with elbows under your shoulders, forearms flat and toes tucked.","Brace and lift onto forearms and toes. Keep hips in line with shoulders and heels, then lower slowly."]},
 {id:"machine-shoulder-press",type:"machine",...roles(["shoulders"],["triceps"],"machine-shoulder-press"),
  requiredEquipmentIds:["shoulder-press-machine"],optionalEquipmentIds:[],alternatives:[],
  name:"Machine shoulder press",aliases:["shoulder press machine","seated machine shoulder press","seated shoulder press machine","shoulder press (machine)"],
  cue:"Adjust the seat so you can grip the handles comfortably with your back supported. Press overhead, then lower slowly.",part:"Press up"},
 {id:"pec-fly",type:"machine",...roles(["chest"],["shoulders"],"pec-deck"),
  requiredEquipmentIds:["pec-fly-machine"],optionalEquipmentIds:[],alternatives:[],
  name:"Pec fly",aliases:["pec deck","pec deck fly","machine chest fly","chest fly machine","seated pec fly"],
  cue:"Adjust the seat so your upper arms are level with your shoulders. Bring your arms together in front of your chest, then slowly open to a comfortable stretch.",part:"Bring in"},
 {id:"seated-leg-extension",type:"machine",...roles(["quads"],[],"leg-extension"),
  requiredEquipmentIds:["leg-extension-machine"],optionalEquipmentIds:[],alternatives:[],
  name:"Seated leg extension",aliases:["leg extension","leg extensions","seated leg extensions","machine knee extension"],
  cue:"Line up your knees with the machine pivot. Straighten your knees smoothly without snapping them back, then lower slowly.",part:"Shin pad"},
 {id:"leg-press",type:"machine",...roles(["quads", "glutes"],[],"leg-press"),
  requiredEquipmentIds:["leg-press-machine"],optionalEquipmentIds:[],alternatives:[],
  name:"Leg press",aliases:["seated leg press"],cue:"Set feet shoulder-width apart. Press the platform away and stop before your knees lock.",video:"leg-press/vid-20084684",part:"Footplate"},
 {id:"chest-press",type:"machine",...roles(["chest", "shoulders"],["triceps"],"machine-chest-press"),
  requiredEquipmentIds:["chest-press-machine"],optionalEquipmentIds:[],alternatives:[],
  name:"Chest press",aliases:["seated chest press"],cue:"Set handles at or just below shoulder height. Press forward with a steady back and soft elbows.",video:"chest-press/vid-20084687",part:"Handles"},
 {id:"lat-pulldown",type:"machine",...roles(["back"],["biceps"],"lat-pulldown-with-pronated-grip"),
  requiredEquipmentIds:["lat-pulldown-machine"],optionalEquipmentIds:[],alternatives:[],
  name:"Lat pulldown",aliases:["lat pull down"],cue:"Grip just outside shoulder width. Slowly draw the bar down toward your chest.",video:"lat-pull-down/vid-20084683",part:"Bar"},
 {id:"seated-row",type:"machine",...roles(["back"],["biceps"],"seated-machine-row"),
  requiredEquipmentIds:["seated-row-machine"],optionalEquipmentIds:[],alternatives:[],
  name:"Seated row",aliases:["seated cable row"],cue:"Start with arms extended. Draw the handle toward your waist, then return slowly.",video:"seated-row/vid-20084688",part:"Cable grip"},
];
const normalize=(name:string)=>name.trim().toLowerCase().replace(/[‐‑–—_\s-]+/g," ");
const byId=new Map(exerciseCatalogue.map(g=>[g.id,g]));
const byName=new Map<string,Exercise>();
for(const guide of exerciseCatalogue){
 for(const name of [guide.name,...guide.aliases])byName.set(normalize(name),guide);
}

export function resolveExercise(name:unknown,id?:unknown){
 if(id!=null)return typeof id==="string"?byId.get(id):undefined;
 if(typeof name!=="string")return;
 const key=normalize(name);
 const direct=byName.get(key);
 if(direct)return direct;
 const machine=byName.get(key.replace(/^machine | machine$/g,""));
 return machine?.type==="machine"?machine:undefined;
}

// Resolve each supplied field independently. A stale ID must never override a different movement.
export function catalogueMatch({name,exerciseId}:{name?:string;exerciseId?:string}){
 const named=name===undefined?undefined:resolveExercise(name);
 const identified=exerciseId===undefined?undefined:resolveExercise(null,exerciseId);
 const guide=identified??named;
 if(!guide||(name!==undefined&&named!==guide)||(exerciseId!==undefined&&identified!==guide))
  return {match:"unresolved",illustration:null,instructions:false};
 const {id,muscles,requiredEquipmentIds,optionalEquipmentIds,alternatives}=guide;
 const paired=guide.type!=="machine"&&Number.isInteger(guide.pose)&&guide.pose>=0&&
  guide.pose<=(guide.type==="mobility"?8:4)&&guide.labels.length===2;
 return {match:name===undefined?"id":normalize(name)===normalize(guide.name)?"exact":"alias",
  exerciseId:id,name:guide.name,muscles,requiredEquipmentIds,optionalEquipmentIds,alternatives,
  illustration:guide.type==="machine"?"equipment-diagram":paired?"paired-poses":null,
  instructions:guide.type==="machine"?!!guide.cue.trim():guide.cues.some(c=>!!c.trim())};
}

export function resolveMuscleRoles(name:unknown,id?:unknown){
 return resolveExercise(name,id)?.muscleRoles;
}

export function planExercise({title,details:d}:RecordItem){
 return resolveExercise(d.exerciseName??d.exercise?.name??d.exercise??title,d.exerciseId??d.exercise?.exerciseId);
}

export function techniqueGuides(plans:RecordItem[]){
 const matches=new Set<Extract<Exercise,{type:"machine"}>>();
 for(const plan of plans){
  const {title,details:d}=plan;
  const exercises=Array.isArray(d.exercises)?d.exercises:[];
  const candidates=d.exerciseId!=null?[planExercise(plan)]:[resolveExercise(title),resolveExercise(d.exercise?.name??d.exercise,d.exercise?.exerciseId),resolveExercise(d.exerciseName)];
  for(const item of exercises)candidates.push(resolveExercise(item?.name??item,item?.exerciseId));
  for(const g of candidates)if(g?.type==="machine")matches.add(g);
 }
 return [...matches];
}
