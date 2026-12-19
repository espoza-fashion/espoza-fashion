import {createClient} from "https://esm.sh/@supabase/supabase-js@2.50.0";
import {fileTypeFromBuffer} from "npm:file-type@22.4.0";

const bucket = "espoza-private-support";
const types = ["image/jpeg","image/png","image/webp","video/mp4","video/webm","audio/webm","audio/mp4","audio/ogg"];
const uuid = /^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i;
const url = Deno.env.get("SUPABASE_URL")!;
const options = {persistSession:false,autoRefreshToken:false};
const server = createClient(url,Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,{auth:options});
const maxBytes=5*1024*1024;

Deno.serve(async (request:Request)=>{
 const origin=request.headers.get("origin")||"";
 const headers = {"Access-Control-Allow-Origin":origin,"Access-Control-Allow-Headers":"authorization,apikey,content-type,x-client-info,x-thread,x-ticket,x-message,x-guest-start,x-guest-thread,x-guest-key",
 "Access-Control-Allow-Methods":"POST,OPTIONS","Cache-Control":"private,no-store","Vary":"Origin"};
 const reply=(status:number,data:object={error:"Attachment unavailable"})=>Response.json(data,{status,headers});
 if(!["https://espoza-fashion.pages.dev","https://espoza-fashion.github.io"].includes(origin))return new Response(null,{status:403});
 if(request.method==="OPTIONS")return new Response(null,{headers});
 if(request.method!=="POST")return reply(405);
 const auth=request.headers.get("Authorization")||"";
 const target=request.headers.get("X-Thread")||"";
 const ticket=request.headers.get("X-Ticket")||"";
 const mid=request.headers.get("X-Message");
 if(request.headers.get("X-Guest-Start")==="1"){
  try{
   if(Number(request.headers.get("content-length"))>4096)return reply(413);
   const {proof,token}=await request.json();
   const secret=Deno.env.get("TURNSTILE_SECRET_KEY");
   if(!secret||typeof proof!=="string"||!/^[a-f0-9]{64}$/.test(proof)||typeof token!=="string"||token.length>2048)return reply(400);
   const check=await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify",{
    method:"POST",body:new URLSearchParams({secret,response:token}),signal:AbortSignal.timeout(9000)
   });
   const verified=await check.json();
   if(!check.ok||verified.success!==true||verified.action!=="guest_support"||verified.hostname!==new URL(origin).hostname)return reply(403);
   const r=await server.rpc("espoza_begin_guest",{proof_hex:proof});
   if(r.error||!uuid.test(r.data))return reply(503);
   return reply(200,{id:r.data});
  }catch{return reply(503)}
 }
 const guest=request.headers.get("X-Guest-Thread")==="1";
 const secret=request.headers.get("X-Guest-Key");
 if(!uuid.test(target)||(!secret&&!auth.startsWith("Bearer ")))return reply(400);
 if(secret&&(!guest||!/^[a-f0-9]{64}$/.test(secret)))return reply(403);
 try{
  const user=createClient(url,Deno.env.get("SUPABASE_ANON_KEY")!,{auth:options,global:{headers:secret?{}:{Authorization:auth}}});
  if(!secret){
  const verified=await user.auth.getUser(auth.slice(7));
  if(!verified.data.user||verified.data.user.is_anonymous)return reply(401);
  }
  const media=(args:Record<string,unknown>)=>guest
    ?user.rpc("espoza_guest_desk",{target,action:args.action,secret,request_id:args.ticket,mime:args.mime,cursor_id:args.mid})
    :user.rpc("espoza_support_media",args);
  const files=server.storage.from(bucket);
  if(mid){
   if(!/^[1-9][0-9]{0,17}$/.test(mid))return reply(400);
   const access=await media({target,action:"download",mid});
   if(access.error||!uuid.test(access.data?.key))return reply(403);
   const signed=await files.createSignedUrl(access.data.key,90);
   if(signed.error||!signed.data?.signedUrl)return reply(503);
   return reply(200,{url:signed.data.signedUrl,type:access.data.type});
  }
  const mime=(request.headers.get("content-type")||"").split(";")[0];
  const size=Number(request.headers.get("content-length"));
  const limit=mime.startsWith("video/")?maxBytes:2*1024*1024;
  if(!uuid.test(ticket)||!types.includes(mime))return reply(415);
  if(!Number.isInteger(size)||size<0||size>limit||!request.body)return reply(413);
  const reader=request.body.getReader();
  const buffer=new Uint8Array(size||limit);
  let offset=0;
  while(true){
   const chunk=await reader.read();
   if(chunk.done)break;
   if(offset+chunk.value.length>buffer.length){await reader.cancel();return reply(413)}
   buffer.set(chunk.value,offset);
   offset+=chunk.value.length;
  }
  if(offset<16||(size&&size!==offset))return reply(400);
  const data=buffer.subarray(0,offset);
  const actual=await fileTypeFromBuffer(data).catch(()=>undefined);
  if(!actual||!(actual.mime===mime ||
    (mime==="audio/webm"&&actual.mime==="video/webm")||
    (mime==="audio/mp4"&&["video/mp4","audio/x-m4a"].includes(actual.mime))))return reply(415);
  const params={target,ticket,mime};
  const reservation=await media({...params,action:"reserve"});
  if(reservation.error)return reply(403);
  if(reservation.data?.sent)return reply(200,{ok:true});
  const key=reservation.data?.key;
  if(!uuid.test(key))return reply(403);
  let info=await server.storage.getBucket(bucket);
  if(info.error){
   await server.storage.createBucket(bucket,{public:false,fileSizeLimit:maxBytes,allowedMimeTypes:types});
   info=await server.storage.getBucket(bucket);
  }
  if(info.error||info.data?.public!==false)return reply(503);
  const upload=await files.upload(key,data,{contentType:mime,upsert:false,cacheControl:"0"});
  if(upload.error&&String(upload.error.statusCode)!=="409")return reply(503);
  const posted=await media({...params,action:"attach"});
  if(posted.error||!posted.data?.sent)return reply(409);
  return reply(200,{ok:true});
 }catch{return reply(503)}
});
