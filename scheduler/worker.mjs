// This scheduler stores no personal records and exposes no HTTP endpoint.
// Secrets: DAYSTRIDE_SITE_TOKEN (Sites service credential), DISPATCH_SECRET.
// Variable: DAYSTRIDE_URL (private Daystride HTTPS origin).
export default {
  async fetch(){return new Response("Not found",{status:404})},
  async scheduled(_controller,env,ctx){
    ctx.waitUntil(runDispatch(env));
  },
};
export async function runDispatch(env,fetcher=fetch){
  if(!env.DAYSTRIDE_URL||!env.DAYSTRIDE_SITE_TOKEN||!env.DISPATCH_SECRET)throw Error("Scheduler not configured");
  const url=new URL("/api/push/dispatch",env.DAYSTRIDE_URL);
  if(url.protocol!=="https:")throw Error("HTTPS required");
  const response=await fetcher(url,{method:"POST",headers:{"OAI-Sites-Authorization":"Bearer "+env.DAYSTRIDE_SITE_TOKEN,"X-Daystride-Dispatch":env.DISPATCH_SECRET},redirect:"error"});
  if(!response.ok)throw Error("Dispatch HTTP "+response.status);
  const status=await response.json();
  if(status.ok!==true)throw Error("Dispatch did not acknowledge request");
  if(status.failed>0)throw Error("One or more notification deliveries failed");
  return status;
}
