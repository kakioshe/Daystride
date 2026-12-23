import type {RecordItem} from "../lib/fitness";
import {mealFibre} from "../lib/meal-fibre";

// The chart supplies Brisbane calendar dates. Never regroup by edit or sync time.
export function dailyNutrition(rows:RecordItem[]){
 const meals=[...new Map(rows.filter(r=>r.kind==="meal").map(r=>[r.id,r])).values()];
 function nutrient(read:(r:RecordItem)=>unknown){
  const values=meals.map(read).filter((v):v is number=>typeof v==="number"&&Number.isFinite(v));
  return {sum:values.length?values.reduce((a,b)=>a+b):null,partial:values.length<meals.length};
 }
 return {energy:nutrient(r=>r.value),protein:nutrient(r=>r.details.proteinG),fibre:nutrient(r=>mealFibre(r.details))};
}

export function NutritionCoverage({days}:{days:ReturnType<typeof dailyNutrition>[]}){
 return <><dl className="nutrition-coverage">
  {(["energy","protein","fibre"] as const).map(key=>{
   const known=days.flatMap(day=>day[key].sum===null?[]:[day[key].sum]);
   const partial=known.length<days.length||days.some(day=>day[key].partial);
   const total=known.length?known.reduce((a,b)=>a+b).toLocaleString("en-AU",{maximumFractionDigits:2})+(key==="energy"?" kcal":" g"):"—";
   return <div key={key}><dt>{key==="energy"?"Energy":key==="protein"?"Protein":"Fibre"}</dt>
    <dd><strong>{total}</strong><small>{known.length?((partial?"Partial · ":"")+known.length+"/"+days.length+" days"):"Not logged"}</small></dd></div>;
  })}
 </dl><p className="footnote">Logged estimates only. Days count any recorded amount. Partial means days or entries are missing.</p></>;
}
