export type Kind = "weight"|"steps"|"meal"|"workout"|"plan"|"note"|"profile";
export type RecordItem={id:string,date:string,kind:Kind,title:string,value:number|null,details:Record<string,any>,updated?:string};
export const kinds=["weight","steps","meal","workout","plan","note","profile"];
