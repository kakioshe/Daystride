const ace="https://www.acefitness.org/resources/everyone/exercise-library/";
export const strengthGuides=[
 {names:["goblet squat","dumbbell goblet squat","db goblet squat","goblet squat (dumbbell)"],link:ace+"362/goblet-squat/",labels:["Stand","Squat"],
  cues:["Hold one dumbbell upright at your chest, feet shoulder-width apart.","Keep your elbows tucked and back straight as you squat. Press through both feet to stand."]},
 {names:["flat dumbbell bench press","dumbbell bench press","flat db bench press","dumbbell flat bench press","dumbbell bench press (flat)"],link:ace+"19/chest-press/",labels:["Arms up","Lower"],
  cues:["Lie on a flat bench, feet planted and shoulder blades back and down.","Lower both weights slowly toward mid-chest. Keep wrists straight as you press back up."]},
 {names:["bench supported dumbbell row","bench supported single arm dumbbell row","single arm bench supported dumbbell row","one arm bench supported dumbbell row","single arm dumbbell row (bench supported)","one arm dumbbell row (bench supported)"],link:ace+"126/single-arm-row/",labels:["Arm down","Pull"],
  cues:["Support one hand and the same-side knee on the bench. Let the other arm hang.","Draw the elbow back close to your ribs without twisting. Lower slowly."]}
];

function Weight({x,y,vertical=false}:{x:number,y:number,vertical?:boolean}){
 return <path transform={`translate(${x} ${y}) rotate(${vertical?90:0})`} stroke="#b44819" strokeWidth="3.5" d="M-7 0H7M-7 -4V4M7 -4V4"/>;
}
export function StrengthPose({kind,second:b}:{kind:number,second:boolean}){
 return <svg viewBox="0 0 112 112" width="100%" style={{display:"block",maxHeight:120}} aria-hidden="true"
  fill="none" stroke="#174e48" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round">
  <path stroke="#91aaa2" strokeWidth="2" d="M5 104H107"/>
  {kind===0?<g>
   <circle cx={b?53:47} cy={b?36:13} r="7" fill="#174e48"/>
   <path d={b?"M50 44L35 73L64 71L54 101H68M50 45L51 63L62 47":"M47 21L47 57L49 80L48 101H62M47 24L51 42L61 24"}/>
   <Weight x={b?63:62} y={b?51:28} vertical/>
  </g>:kind===1?<g>
   {/* Foot-end view of a flat bench. */}
   <path stroke="#91aaa2" strokeWidth="7" d="M39 71H73M56 73V100M42 100H70"/>
   <circle cx="56" cy="52" r="7" fill="#174e48"/>
   <path d="M37 60H75M48 66L29 72L25 101H15M64 66L83 72L87 101H97"/>
   <path d={b?"M37 60L17 65V40M75 60L95 65V40":"M37 60L40 36L42 13M75 60L72 36L70 13"}/>
   <Weight x={b?17:42} y={b?40:13}/><Weight x={b?95:70} y={b?40:13}/>
  </g>:<g>
   <path stroke="#91aaa2" strokeWidth="6" d="M9 71H86M17 72V100M80 72V100"/>
   <path d="M40 38L41 67H17M40 38L76 36L79 67H87" stroke="#517d75"/>
   <path d="M40 38L28 70L24 101H35M40 38L84 35"/>
   <circle cx="94" cy="34" r="7" fill="#174e48"/>
   <path d={b?"M72 37L52 23L54 47":"M72 37L69 59L67 82"} stroke="#f1f6f3" strokeWidth="8"/>
   <path d={b?"M72 37L52 23L54 47":"M72 37L69 59L67 82"}/>
   <Weight x={b?54:67} y={b?47:82}/>
  </g>}
 </svg>
}
