import {test} from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {renderToStaticMarkup} from "react-dom/server";
import {NotificationActions} from "../app/push-panel";

const render=(subscribed:boolean,busy=false)=>renderToStaticMarkup(
 <NotificationActions subscribed={subscribed} busy={busy} act={()=>assert.fail("Unexpected device action")}/>
);
test("registered and new devices keep their controls and busy state",()=>{
 const html=render(true);
 assert.match(html,/notification-actions.*Send test notification.*Disable this device.*Reconnect device/);
 assert.equal(render(true,true).match(/disabled=/g)?.length,3);
 assert.equal(render(false).match(/<button/g)?.length,1);
 assert.match(render(false),/Enable notifications/);
});

test("phone actions stack with space for touch and the fixed dock",()=>{
 const css=readFileSync(new URL("../app/globals.css",import.meta.url),"utf8");
 const rules=css.slice(css.indexOf(".notification-actions {"));
 const breakpoint=Number(rules.match(/@media \(min-width:(\d+)px\)/)?.[1]);
 const base=rules.split("@media")[0];
 for(const width of [320,375,430])assert.ok(width<breakpoint);
 assert.match(base,/display:grid;\s*grid-template-columns:minmax\(0,1fr\);\s*gap:12px/);
 assert.match(base,/min-height:48px/);
 assert.match(base,/scroll-margin-bottom:calc\(80px \+ var\(--dock-safe\)\)/);
 assert.match(base,/safe-area-inset-top/);
});

test("dock and content share a bounded bottom inset even after standalone resize",()=>{
 const css=readFileSync(new URL("../app/globals.css",import.meta.url),"utf8");
 assert.match(css,/\.bottomdock\{position:fixed;bottom:0;left:0;right:0/);
 assert.ok(css.includes("--dock-safe:clamp(6px,env(safe-area-inset-bottom,0px),40px)"));
 assert.ok(css.includes("@media (display-mode:standalone){:root{--dock-safe:clamp(28px,env(safe-area-inset-bottom,0px),40px)"));
 assert.ok(css.includes(".bottomdock{padding-bottom:var(--dock-safe)}"));
 assert.ok(css.includes("padding-bottom:calc(72px + var(--dock-safe))"));
});
