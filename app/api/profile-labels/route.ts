import {profileLabels} from "../../../lib/fitness-store";
export const dynamic="force-dynamic";
const headers={"Cache-Control":"private, no-store"};
export async function GET(request:Request){
 if(!request.headers.get("oai-authenticated-user-id"))
  return Response.json({error:"Sign in required"},{status:401,headers});
 try{return Response.json(await profileLabels(),{headers})}
 catch{return Response.json({error:"Labels unavailable"},{status:503,headers})}
}
