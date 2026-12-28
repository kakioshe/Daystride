import {listRecords,ensureMigration} from "../../../lib/fitness-store";
export const dynamic="force-dynamic";
const headers={"Cache-Control":"no-store"};
export async function GET(r:Request){
 if(!r.headers.get("oai-authenticated-user-id"))
  return Response.json({error:"Sign in required"},{status:401,headers});
 try{
  const ids=new URL(r.url).searchParams.getAll("profileId");
  const profile=ids[0];
  if(ids.length>1||(profile!==undefined&&profile!=="primary"&&profile!=="secondary"))
   return Response.json({error:"Invalid profile"},{status:400,headers});
  if(profile!=="secondary")await ensureMigration();
  return Response.json({profileId:profile,records:await listRecords(undefined,undefined,undefined,profile)},{headers});
 }catch{
  return Response.json({error:"Records unavailable"},{status:500,headers});
 }
}
