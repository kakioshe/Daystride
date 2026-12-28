import {test} from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {transformSync} from "esbuild";
import {DatabaseSync} from "node:sqlite";

function route(path,store){
 const mod={exports:{}};
 const {code}=transformSync(readFileSync(path,"utf8"),{loader:"ts",format:"cjs"});
 new Function("module","require","fetch",code)(mod,()=>store,()=>assert.fail("network"));
 return mod.exports;
}
test("device operations require signed-in primary and matching selection",async()=>{
 let calls=0;
 const stub=()=>{calls++;return {ok:true}};
 const {GET,POST}=route("app/api/push/route.ts",{subscribe:stub,unsubscribe:stub,testPush:stub,getPushStatus:stub});
 const request=(query,body,owner=true)=>new Request("https://example.test/api/push"+query,{
  headers:{origin:"https://example.test",...(owner?{"oai-authenticated-user-id":"fixture"}:{})},
  ...(body?{method:"POST",body:JSON.stringify(body)}:{})});
 const key="?profileId=primary";
 for(const q of ["","?profileId=secondary",key+"&profileId=secondary","?profileId=invalid"])
  assert.equal((await GET(request(q))).status,400);
 assert.equal((await GET(request(key,null,false))).status,401);
 for(const action of ["subscribe","unsubscribe","test"]){
  const input={action,profileId:"primary",expectedProfileId:"primary"};
  assert.equal((await POST(request(key,input,false))).status,401);
  assert.equal((await POST(request("?profileId=secondary",input))).status,400);
  for(const patch of [{profileId:"secondary"},{expectedProfileId:"secondary"},{profileId:null},{expectedProfileId:undefined}])
   assert.equal((await POST(request(key,{...input,...patch}))).status,400);
 }
 assert.equal(calls,0);
 assert.equal((await GET(request(key))).status,200);
 assert.equal((await POST(request(key,{action:"subscribe",profileId:"primary",expectedProfileId:"primary"}))).status,200);
 assert.equal(calls,2);
});
test("scheduler cannot select a profile",async()=>{
 let calls=0;
 const {POST}=route("app/api/push/dispatch/route.ts",{authorizedDispatch:()=>true,dispatch:()=>{calls++;return {}}});
 const send=(query,body)=>POST(new Request("https://example.test/api/push/dispatch"+query,{method:"POST",body}));
 assert.equal((await send("?profileId=secondary")).status,400);
 assert.equal((await send("",'{"profileId":"secondary"}')).status,400);
 assert.equal(calls,0);
 assert.equal((await send("")).status,200);
 assert.equal(calls,1);
});
test("additive migration leaves original rows and devices readable by previous code",()=>{
 const db=new DatabaseSync(":memory:");
 for(const file of ["0000_loud_the_twelve","0001_silent_mysterio","0002_dizzy_lady_ursula"])
  db.exec(readFileSync("drizzle/"+file+".sql","utf8"));
 db.exec("INSERT INTO records VALUES('same','2028-01-01','note','Original',NULL,'{}','fixture'); INSERT INTO push_subscriptions VALUES('fixture','','','','','')");
 const before=()=>["records","push_settings","push_subscriptions","push_deliveries","site_migration"].map(t=>db.prepare("SELECT * FROM "+t).all());
 const legacy=before();
 db.exec(readFileSync("drizzle/0003_secondary_records.sql","utf8"));
 db.exec("INSERT INTO secondary_records VALUES('same','2028-01-01','note','Other',NULL,'{}','fixture')");
 assert.deepEqual(before(),legacy);
 db.close();
});
