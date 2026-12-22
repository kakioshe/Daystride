import type {RecordItem} from "../lib/fitness";
import {techniqueGuides} from "../lib/technique";

const paths={
 Footplate:"M15 8V40H29V8ZM19 14L25 20M19 23L25 29M19 32L23 36M36 24H62M55 17L62 24L55 31",
 Handles:"M10 10H24V19H10M24 7V22M10 30H24V39H10M24 27V42M33 24H62M55 17L62 24L55 31",
 Bar:"M36 3V10M7 16L18 10H54L65 16M36 18V42M29 35L36 42L43 35",
 "Cable grip":"M68 24H58L44 12V36L58 24M36 24H9M16 17L9 24L16 31"
};
export default function Technique({plans}:{plans:RecordItem[]}){
 const guides=techniqueGuides(plans);
 if(!guides.length)return null;
 return <details style={{marginTop:8}}>
  <summary style={{cursor:"pointer",padding:"12px 0",fontWeight:600}}>Machine technique</summary>
  {guides.map(g=><div key={g.name} style={{display:"grid",gridTemplateColumns:"60px minmax(0,1fr)",gap:12,alignItems:"center",padding:"10px 0",borderTop:"1px solid #d6e2df",fontSize:14,lineHeight:1.45}}>
   <div style={{textAlign:"center",color:"#16594e",fontSize:11}}>
    <svg viewBox="0 0 72 48" aria-hidden="true" style={{width:"100%",display:"block"}}>
     <path d={paths[g.part as keyof typeof paths]} stroke="currentColor" strokeWidth="3" strokeLinejoin="round" strokeLinecap="round" fill="none"/>
    </svg>{g.part}
   </div>
   <div><strong>{g.name}</strong><div>{g.cue}</div>
    <a href={"https://www.mayoclinic.org/healthy-lifestyle/fitness/multimedia/"+g.video} target="_blank" rel="noreferrer" style={{color:"#16594e",textDecoration:"underline",display:"inline-block",paddingBlock:5}} aria-label={g.name+" video from Mayo Clinic"}>Mayo Clinic video</a>
   </div>
  </div>)}
 </details>
}
