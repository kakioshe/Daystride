const text=(v:unknown)=>typeof v==="string"?v.trim():"";
function amount(v:unknown){
 if(typeof v==="number"&&Number.isFinite(v)&&v>=0)return String(v);
 return /^\d+(?:\.\d+)?$/.test(text(v))?text(v):"";
}

export function supplementInfo(d:Record<string,any>){
 const iu=amount(d.doseIU),mcg=amount(d.doseMcg);
 if(!/^supplements?$/i.test(text(d.mealType))&&!iu&&!mcg)return null;
 const unit=text(d.quantityUnit)||text(d.unit);
 const quantity=amount(d.quantity)?[amount(d.quantity),unit].filter(Boolean).join(" "):text(d.quantity);
 // Both units describe the recorded dose. Never multiply by quantity or convert.
 const dose=iu?iu+" IU"+(mcg?" ("+mcg+" mcg)":""):mcg?mcg+" mcg":"";
 const summary=[quantity,dose].filter(Boolean).join(" · ")||"Supplement";
 const nutrients=new Map<string,string>();
 function add(name:string,value:unknown,unit:string){
  const n=amount(value);
  if(!name||!n||!unit)return;
  if(/^vitamin d3?$/i.test(name)&&((unit==="IU"&&n===iu)||(unit==="mcg"&&n===mcg)))return;
  nutrients.set(name,n+" "+unit);
 }
 const micro=d.micronutrients;
 if(Array.isArray(micro)){
  for(const item of micro)add(text(item?.name),item?.amount??item?.value,text(item?.unit));
 }else if(micro&&typeof micro==="object"){
  for(const [name,item] of Object.entries<any>(micro)){
   if(typeof item==="string"&&/^\d+(?:\.\d+)?\s*(mg|mcg|µg|IU|g)$/i.test(item))nutrients.set(name,item);
   else add(name,item?.amount??item?.value,text(item?.unit));
  }
 }
 for(const [key,v] of Object.entries({...micro,...d})){
  const match=/^(vitamin[A-Z]\d*|calcium|iron|magnesium|zinc|potassium|iodine|selenium|folate|copper)(Mg|Mcg|IU)$/.exec(key);
  if(!match)continue;
  const name=match[1].replace(/^vitamin/,"Vitamin ").replace(/^./,c=>c.toUpperCase());
  add(name,v,match[2]==="IU"?"IU":match[2].toLowerCase());
 }
 return {summary,nutrients:[...nutrients]};
}
