// Selector positions are ordinal. Never treat a position as mass.
type Details=Record<string,unknown>;
export function levelLoad(d:Details){
 return d.loadUnit==="machine_level"||d.machineLevel!=null;
}
export function levelLabel(d:Details){
 const n=d.machineLevel;
 return typeof n==="number"&&Number.isSafeInteger(n)&&n>=0?"Level "+n:"";
}
export function hasLevels(d:Details){
 const sets=Array.isArray(d.sets)?d.sets:d.setDetails;
 return levelLoad(d)||(Array.isArray(sets)&&sets.some(s=>s&&levelLoad(s)));
}
