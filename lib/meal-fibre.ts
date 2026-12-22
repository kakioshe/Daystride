// Older meal logs can use either spelling. A recorded zero takes precedence.
export function mealFibre(details:Record<string,unknown>):number|null{
 const value=details.fibreG??details.fiberG;
 return typeof value==="number"&&Number.isFinite(value)?value:null;
}
