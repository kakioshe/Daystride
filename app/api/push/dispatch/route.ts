import {authorizedDispatch,dispatch} from "../../../../lib/push-store";
export const dynamic="force-dynamic";
export async function POST(r:Request){
 if(!await authorizedDispatch(r))return Response.json({error:"Unauthorized"},{status:401,headers:{"Cache-Control":"no-store"}});
 try{const result=await dispatch();return Response.json({ok:true,accepted:result.accepted,failed:result.failed,skipped:result.skipped},{headers:{"Cache-Control":"no-store"}})}
 catch{return Response.json({error:"Dispatch failed"},{status:500,headers:{"Cache-Control":"no-store"}})}
}
