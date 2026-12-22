import {strengthGuides,StrengthPose} from "./strength-poses";
const flexibility="https://www.nhs.uk/live-well/exercise/flexibility-exercises/";
const guides=[
 {names:["wall calf stretch","calf stretch against wall","standing wall calf stretch"],link:flexibility,
  cues:["Place both hands on the wall and step one foot back.","Bend the front knee gently. Keep the back leg straight and both heels down."]},
 {names:["shoulder rolls","shoulder roll"],link:"https://www.nhs.uk/live-well/exercise/how-to-warm-up-before-exercising/",
  cues:["Stand tall with your arms loose and neck relaxed.","Circle both shoulders slowly forward, then reverse the motion."]},
 {names:["seated figure four stretch","seated figure 4 stretch","seated figure four","seated figure 4"],link:"https://www.southtees.nhs.uk/resources/gluteal-stretch-in-sitting/",
  cues:["Sit tall and rest one ankle across the opposite thigh, just above the knee.","Keeping your back long, hinge forward gently until you feel a buttock stretch."]},
 {names:["standing side bend","standing side bends","standing sideways bend"],link:flexibility,
  cues:["Stand with feet hip-width apart and arms by your sides.","Slide one hand down your thigh without twisting. Come back upright."]}
];

function Pose({kind,second:b}:{kind:number,second:boolean}){
 const accent="#b44819";
 return <svg viewBox="0 0 96 112" width="100%" style={{display:"block",maxHeight:120}} aria-hidden="true"
  fill="none" stroke="#174e48" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round">
  <path stroke="#91aaa2" strokeWidth="2" d="M6 104H90"/>
  {kind===0?<g>
   <path stroke="#91aaa2" d="M84 8V103"/>
   <circle cx={b?62:49} cy={b?20:16} r="8" fill="#174e48"/>
   <path d={b?"M59 29L44 59L66 76L62 101H72M59 30L73 43L81 29":"M48 26L40 59L58 77L62 101H72M48 28L81 29"}/>
   <path stroke={accent} d={b?"M44 59L12 101H23":"M40 59L12 101H23"}/>
  </g>:kind===1?<g>
   <circle cx="47" cy="19" r="11" fill="#174e48"/>
   <path d="M56 18L61 22H56" strokeWidth="2" fill="#174e48"/>
   <path d="M47 31L47 83M47 83L38 102M47 83L56 102"/>
   <path d={b?"M47 39L37 51L41 75L42 90":"M47 39L52 39L54 65L54 87"}/>
   <path stroke={accent} strokeWidth="3" d={b?"M58 56A20 20 0 1 1 67 38M60 33L67 39L71 30":"M34 55A20 20 0 1 0 27 38M22 30L27 39L34 33"}/>
  </g>:kind===2?<g>
   <path stroke="#91aaa2" d="M20 69H74M22 70V101M72 70V101"/>
   <circle cx={b?54:47} cy={b?26:15} r="8" fill="#174e48"/>
   <path d={b?"M52 35L46 65L61 61L62 101H71M37 37L22 59M64 40L60 58M37 37L64 40":"M47 25V65L61 61L62 101H71M33 30L22 59M61 30L60 58M33 30H61"}/>
   <path stroke={accent} d={b?"M46 65L16 54L60 58L70 53":"M46 65L33 61L32 101H23"}/>
   {b&&<path stroke={accent} strokeWidth="2.5" d="M68 13Q81 19 79 34M73 28L79 35L85 28"/>}
  </g>:<g>
   <path d="M48 59L37 101H29M48 59L59 101H67"/>
   <circle cx={b?70:48} cy={b?20:14} r="8" fill="#174e48"/>
   <path d={b?"M66 29Q50 42 48 59M49 27L73 39M49 27L31 57":"M48 24V59M34 29H62M34 29L30 65"}/>
   <path stroke={accent} d={b?"M73 39L68 76":"M62 29L66 65"}/>
  </g>}
 </svg>
}

export default function MobilityGuide({name,cue}:{name:string,cue:string}){
 const key=name.trim().toLowerCase().replace(/[‐‑–—_ -]+/g," ");
 const kind=guides.findIndex(g=>g.names.includes(key));
 const strength=strengthGuides.findIndex(g=>g.names.includes(key));
 if(kind<0&&strength<0)return null;
 const guide=strength>=0?strengthGuides[strength]:guides[kind];
 return <details style={{marginTop:2}}>
  <summary aria-label={"How to do it · "+name} style={{cursor:"pointer",paddingBlock:12,minHeight:44,color:"#16594e",fontWeight:600}}>How to do it</summary>
  <div style={{background:"#f1f6f3",borderRadius:10,padding:8}}>
   <div style={{display:"grid",gridTemplateColumns:"repeat(2,minmax(0,1fr))",textAlign:"center",fontSize:12,color:"#174e48"}}>
    {(strength>=0?strengthGuides[strength].labels:kind===1?["Forward","Backward"]:["Start","Stretch"]).map((label,i)=><div key={label}>{strength>=0?<StrengthPose kind={strength} second={i===1}/>:<Pose kind={kind} second={i===1}/>}{label}</div>)}
   </div>
   <ol style={{paddingLeft:20,marginBlock:8}}>{guide.cues.map(c=>c===cue?null:<li key={c}>{c}</li>)}</ol>
   <a style={{color:"#16594e",textDecoration:"underline"}} href={guide.link} target="_blank" rel="noreferrer">{strength>=0?"ACE":"NHS"} guide</a>
  </div>
 </details>
}
