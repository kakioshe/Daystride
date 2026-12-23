import {listRecords,ensureMigration} from "../../../lib/fitness-store";
export const dynamic="force-dynamic";
const headers={"Cache-Control":"no-store"};
export async function GET(r:Request){
 if(!r.headers.get("oai-authenticated-user-id"))
  return Response.json({error:"Sign in required"},{status:401,headers});
 try{
  await ensureMigration();
  return Response.json({records:await listRecords()},{headers});
 }catch{
  return Response.json({error:"Records unavailable"},{status:500,headers});
 }
}
