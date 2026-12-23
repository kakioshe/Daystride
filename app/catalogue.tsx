import {useState} from "react";
import type {RecordItem} from "../lib/fitness";
import {exerciseCatalogue} from "../lib/technique";
import {equipmentMatch} from "../lib/equipment";
import MobilityGuide from "./mobility-guide";
import {MachineGuide} from "./technique";

export default function Catalogue({records}:{records:RecordItem[]}){
 const [location,setLocation]=useState("home");
 return <details className="panel" style={{overflowWrap:"anywhere"}}>
  <summary style={{cursor:"pointer",fontWeight:700}}>Exercise catalogue</summary>
  <select aria-label="Exercise location" value={location} onChange={e=>setLocation(e.target.value)}
   style={{width:"100%",minWidth:0,minHeight:44,marginBlock:12,fontSize:16}}>
   <option value="home">Home</option><option value="work">Office</option>
   <option value="none">No equipment</option>
  </select>
  <CatalogueRows key={location} records={records} location={location}/>
 </details>
}

export function CatalogueRows({records,location}:{records:RecordItem[],location:string}){
 const rows=exerciseCatalogue.map(g=>({g,...equipmentMatch(g,records,location)}));
 return <>
  {location!=="none"&&rows.some(r=>r.status==="unknown")&&
   <p className="muted">No inventory here yet. Showing exercises without equipment.</p>}
  {rows.map(({g,status,requirements})=>{
   if(location==="none"&&requirements.length)return null;
   if(status!=="confirmed"&&status!=="conditional")return null;
   const gear=requirements.map(({id})=>[id,...g.alternatives.filter(a=>a.insteadOf===id).map(a=>a.equipmentId)]
    .map(s=>s.replaceAll("-"," ")).join(" or ")).join(" + ");
   return <div key={g.id} style={{paddingBlock:10,borderTop:"1px solid #d6e2df"}}>
    <strong>{g.name}</strong>
    <div style={{fontSize:14,color:status==="conditional"?"#834409":"#16594e"}}>
     {status==="conditional"?"Conditional · check setup":"Confirmed"} · {gear||"No equipment"}
    </div>
    {g.type==="machine"?<details><summary style={{cursor:"pointer",paddingBlock:10}}>How to do it</summary>
     <MachineGuide g={g} showName={false}/></details>:<MobilityGuide name={g.name} exerciseId={g.id} cue=""/>}
   </div>
  })}
 </>
}
