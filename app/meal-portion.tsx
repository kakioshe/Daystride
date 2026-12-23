// Display recorded measurements only. Meal nutrition is already portioned.
function fraction(value:unknown){
 const raw=typeof value==="string"?value.trim():"";
 const pair=raw.match(/^(\d+)\s*\/\s*(\d+)$/);
 const n=typeof value==="number"?value:pair?Number(pair[1])/Number(pair[2]):
  /^(?:\d+|\d*\.\d+)$/.test(raw)?Number(raw):NaN;
 if(!(n>0&&n<=1))return "";
 if(n===1)return "Whole serving";
 if(pair)return pair[1]+"/"+pair[2]+" serving";
 for(let den=2;den<=12;den++){
  const num=Math.round(n*den);
  if(num>0&&num<den&&Math.abs(n-num/den)<0.00005)
   return (n===num/den?"":"≈ ")+num+"/"+den+" serving";
 }
 return n.toLocaleString("en-AU",{style:"percent",maximumSignificantDigits:5})+" of serving";
}
const text=(v:unknown)=>typeof v==="string"?v.trim():"";
function measurement(item:unknown,key=""){
 if(!key&&typeof item==="string")return item.trim();
 const row=item&&typeof item==="object"?item as Record<string,unknown>:{amount:item};
 const suffix=key.match(/(G|Ml|ML|Kg)$/);
 const name=key?key.slice(0,suffix?-suffix[0].length:undefined).replace(/([a-z])([A-Z])/g,"$1 $2").replaceAll("_"," "):
  text(row.name)||text(row.ingredient)||text(row.item);
 if(!name)return "";
 const grams=row.grams??row.weightG??row.amountG??row.g;
 const ml=row.ml??row.volumeMl??row.amountMl;
 const value=grams??ml??row.amount??row.quantity??row.qty;
 const unit=grams!=null?"g":ml!=null?"mL":text(row.unit)||(suffix?({G:"g",Ml:"mL",ML:"mL",Kg:"kg"} as Record<string,string>)[suffix[0]]:"");
 const amount=typeof value==="number"&&Number.isFinite(value)&&value>=0?String(value):text(value);
 if(!amount||amount.startsWith("-"))return "";
 if(/^\d*\.?\d+$/.test(amount)&&!unit)return "";
 return name+" "+amount+(unit&&/^\d*\.?\d+$/.test(amount)?" "+unit:"");
}
function ingredients(input:unknown){
 const list=Array.isArray(input)?input.map(x=>measurement(x)):
  input&&typeof input==="object"?Object.entries(input).map(([k,v])=>measurement(v,k)):[];
 return list.filter(Boolean).join(" · ");
}
export function MealPortion({details:d}:{details:Record<string,any>}){
 const label=fraction(d.portionFraction);
 const eaten=ingredients(d.portionIngredients);
 const recipe=ingredients(d.fullRecipeIngredients??d.recipeIngredients??d.fullRecipe?.ingredients??d.recipe?.ingredients);
 if(!label&&!eaten&&!recipe)return null;
 return <div className="meal-portion">
  {(label||eaten)&&<><h3>Consumed{label&&" · "+label}</h3>{eaten&&<p className="meal-extra">{eaten}</p>}</>}
  {recipe&&recipe!==eaten&&<details><summary>Full recipe</summary><p className="meal-extra">{recipe}</p></details>}
 </div>;
}
