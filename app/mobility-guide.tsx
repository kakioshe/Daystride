import {StrengthPose} from "./strength-poses";
import {resolveExercise} from "../lib/technique";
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
  </g>:kind===3?<g>
   <path d="M48 59L37 101H29M48 59L59 101H67"/>
   <circle cx={b?70:48} cy={b?20:14} r="8" fill="#174e48"/>
   <path d={b?"M66 29Q50 42 48 59M49 27L73 39M49 27L31 57":"M48 24V59M34 29H62M34 29L30 65"}/>
   <path stroke={accent} d={b?"M73 39L68 76":"M62 29L66 65"}/>
  </g>:kind===4?<g>
   <path stroke="#91aaa2" d="M10 30V61H42V102M12 61V102"/>
   <circle cx="25" cy="16" r="8" fill="#174e48"/>
   <path d="M25 26V57H49V101H58M25 31L32 49L45 55"/>
   <path d="M49 57L67 78"/>
   <path stroke={accent} d={b?"M67 78L82 85M61 92A16 16 0 1 0 62 65M60 57L61 66L70 64":"M67 78L79 71"}/>
  </g>:kind===5?<g>
   <g transform={b?"translate(0 -9)":undefined}>
    <circle cx="44" cy="21" r="8" fill="#174e48"/>
    <path d="M44 31V63L43 95M44 37L48 63"/>
   </g>
   <path stroke={accent} d={b?"M43 86L41 92L54 101H61M25 94V73M19 79L25 73L31 79":"M43 95L40 101H61"}/>
  </g>:kind===6?<g>
   <circle cx="48" cy="14" r="8" fill="#174e48"/>
   <path d={b?"M48 24L57 61L36 79L26 101H19M57 61L69 80L70 101H78M34 30H62L76 45L61 57M34 30L24 45L49 57":"M48 24V61L26 101H19M48 61L70 101H78M34 30H62L75 45L55 57M34 30L21 45L41 57"}/>
   <path stroke={accent} strokeWidth="3" d={b?"M31 55A31 10 0 1 1 23 65M24 73L22 64L31 64":"M39 60H57"}/>
  </g>:kind===7||kind===8?<g>
   <circle cx="47" cy="14" r="8" fill="#174e48"/>
   <path d="M47 24V58"/>
   {kind===7?<><path d={b?"M47 58V101H57M47 31L64 46L77 32M47 31L31 49L42 60":"M47 58V101H57M47 31L46 51L65 50"}/>
    <path stroke={accent} d={b?"M47 58L69 63V87H79":"M47 58L39 100H48"}/></>:<>
    <path d={b?"M47 58L31 80L19 94L30 101M47 31L31 61M47 31L65 58":"M47 58L39 101H49M47 31L35 61M47 31L60 60"}/>
    <path stroke={accent} d={b?"M47 58L60 78L64 101H76":"M47 58L70 101L80 97"}/>
   </>}
  </g>:null}
 </svg>
}

export default function MobilityGuide({name,cue,exerciseId}:{name:string,cue:string,exerciseId?:unknown}){
 const guide=resolveExercise(name,exerciseId);
 if(!guide||guide.type==="machine"||(exerciseId!=null&&resolveExercise(name)&&resolveExercise(name)!==guide))return null;
 const kind=guide.pose;
 return <details style={{marginTop:2}}>
  <summary aria-label={"How to do it · "+name} style={{cursor:"pointer",paddingBlock:12,minHeight:44,color:"#16594e",fontWeight:600}}>How to do it</summary>
  <div style={{background:"#f1f6f3",borderRadius:10,padding:8}}>
   <div style={{display:"grid",gridTemplateColumns:"repeat(2,minmax(0,1fr))",textAlign:"center",fontSize:12,color:"#174e48"}}>
    {guide.labels.map((label,i)=><div key={label}>{guide.type==="strength"?<StrengthPose kind={kind} second={i===1}/>:<Pose kind={kind} second={i===1}/>}{label}</div>)}
   </div>
   <ol style={{paddingLeft:20,marginBlock:8}}>{guide.cues.map(c=>c===cue?null:<li key={c}>{c}</li>)}</ol>
   {guide.link&&<a style={{color:"#16594e",textDecoration:"underline"}} href={guide.link} target="_blank" rel="noreferrer">{guide.type==="strength"?"ACE":"NHS"} guide</a>}
  </div>
 </details>
}
