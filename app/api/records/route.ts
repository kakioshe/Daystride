import {listRecords,ensureMigration} from "../../../lib/fitness-store";
export const dynamic="force-dynamic";
export async function GET(r:Request){if(!r.headers.get("oai-authenticated-user-id"))return Response.json({error:"Sign in required"},{status:401});try{await ensureMigration();return Response.json({records:await listRecords()},{headers:{"Cache-Control":"no-store"}})}catch(e){return Response.json({error:String(e)},{status:500})}}
