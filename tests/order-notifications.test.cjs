const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
const { stripTypeScriptTypes } = require("node:module");
const { webcrypto } = require("node:crypto");

const source = stripTypeScriptTypes(fs.readFileSync("supabase/functions/espoza-order-notifications/index.ts", "utf8"));
const dispatchToken = "isolated-test-token-never-used-live";
const database = {
  ESPOZA_NOTIFICATION_DISPATCH_TOKEN: dispatchToken,
  SUPABASE_URL: "https://fixture.supabase.co",
  SUPABASE_SERVICE_ROLE_KEY: "fixture-service-key",
};

function handler(secrets, fetch) {
  let entry;
  vm.runInNewContext(source, {
    URL, Request, Response, TextEncoder, AbortSignal, crypto: webcrypto, fetch,
    Deno: { env: { get: name => secrets[name] }, serve: fn => { entry = fn; } },
  });
  return entry;
}

function dispatch(token = dispatchToken) {
  return new Request("https://fixture.supabase.co/functions/v1/espoza-order-notifications", {
    method: "POST",
    headers: { "X-Espoza-Dispatch-Token": token },
  });
}

test("order notification dispatch requires an authorized token and configured providers", async () => {
  const run = handler(database, () => { throw Error("unexpected remote call"); });
  assert.equal((await run(dispatch("wrong"))).status, 401);
  assert.deepEqual(await (await run(dispatch())).json(), { processed: 0 });
});

test("email uses an idempotency key and Telegram omits the customer's private information", async () => {
  const calls = [];
  const id = "00000000-0000-4000-8000-000000000001";
  const run = handler({
    ...database, ESPOZA_TELEGRAM_BOT_TOKEN: "123:test-bot", ESPOZA_TELEGRAM_CHAT_ID: "123",
    ESPOZA_RESEND_API_KEY: "fixture-mail-key", ESPOZA_ORDER_EMAIL_FROM: "Espoza <orders@fixture.test>",
  }, async (url, options) => {
    calls.push({ url, headers: options.headers, body: JSON.parse(options.body) });
    if (url.endsWith("espoza_claim_order_notifications")) return Response.json([
      { id, channel: "telegram", lease: "telegram-lease", email: null, language: "ar" },
      { id, channel: "email", lease: "email-lease", email: "buyer@fixture.test", tracking_code: "tracking-fixture", language: "en" },
    ]);
    if (url.startsWith("https://api.telegram.org/")) return Response.json({ ok: true });
    if (url.startsWith("https://api.resend.com/")) return Response.json({ error: "rate limit" }, { status: 429 });
    return new Response(null, { status: 204 });
  });
  const result = await run(dispatch());
  assert.deepEqual(await result.json(), { processed: 2 });
  const telegram = calls.find(call => call.url.startsWith("https://api.telegram.org/"));
  assert.match(telegram.body.text, new RegExp(id));
  assert.doesNotMatch(telegram.body.text, /buyer|tracking-fixture|fixture-service-key/);
  const email = calls.find(call => call.url.startsWith("https://api.resend.com/"));
  assert.equal(email.headers["Idempotency-Key"], "espoza-order/" + id);
  assert.deepEqual(email.body.to, ["buyer@fixture.test"]);
  assert.match(email.body.text, /Tracking code: tracking-fixture/);
  const completed = calls.filter(call => call.url.endsWith("espoza_finish_order_notification"));
  assert.equal(completed[0].body.p_sent, true);
  assert.equal(completed[1].body.p_sent, false);
  assert.equal(completed[1].body.p_retry, true);
});
test("provider acknowledgement, retries and localized tracking URLs",async()=>{
 const finished=[];
 const run=handler({...database,ESPOZA_TELEGRAM_BOT_TOKEN:"123:test",ESPOZA_TELEGRAM_CHAT_ID:"123",ESPOZA_RESEND_API_KEY:"fixture",ESPOZA_ORDER_EMAIL_FROM:"shop@example.test"},async(url,options)=>{
  const body=JSON.parse(options.body);
  if(url.endsWith("claim_order_notifications"))return Response.json([
   {channel:"telegram",id:"demo",lease:"fixture"},
   ...["ar","he","en"].map(language=>({channel:"email",language,email:"demo@example.test",tracking_code:"private-code",id:language,lease:"fixture"}))
  ]);
  if(url.endsWith("finish_order_notification")){finished.push(body);return new Response(null,{status:204});}
  if(url.includes("telegram.org")){
   assert.match(body.text,/pages.dev\/admin\/#order=demo/);
   return Response.json({ok:false,error_code:429});
  }
  const link=new URL(body.text.split("\n").at(-1));
  assert.equal(link.pathname,"/track/");
  assert.ok(!link.href.includes("private-code"));
  const lang=link.searchParams.get("lang");
  assert.equal(options.headers["Idempotency-Key"],"espoza-order/"+lang);
  return lang==="he"?Response.json({}):lang==="en"?Response.json({},{status:400}):Response.json({id:"accepted"});
 });
 assert.equal((await run(dispatch())).status,200);
 assert.deepEqual(finished.map(x=>[x.p_sent,x.p_retry]),[[false,true],[true,false],[false,true],[false,false]]);
});
