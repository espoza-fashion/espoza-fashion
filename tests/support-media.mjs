// Run in an isolated npm folder with file-type@22.4.0 and ffmpeg installed.
import {fileTypeFromBuffer} from 'file-type';
import {stripTypeScriptTypes} from 'node:module';
import {readFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import vm from 'node:vm';
import assert from 'node:assert/strict';
let run,uploads=0,allow=true;
const api={
 auth:{getUser:async()=>({data:{user:{}}})},
 storage:{from:()=>({
  upload:async()=>{uploads++;return {}},
  createSignedUrl:async(key,ttl)=>({data:{signedUrl:'mock-'+ttl}})
 }),getBucket:async()=>({data:{public:false}})},
 rpc:async(_,v)=>_==='espoza_begin_guest'?{data:crypto.randomUUID()}:!allow?{error:true}:{data:v.action==='attach'?{sent:1}:{key:crypto.randomUUID(),type:'image/jpeg'}}
};
const source=readFileSync("supabase/functions/espoza-support-media/index.ts","utf8").replace(/^import .*$/gm,'');
vm.runInNewContext(stripTypeScriptTypes(source),{Deno:{serve:fn=>run=fn,env:{get:()=>'mock'}},Response,Uint8Array,URL,URLSearchParams,AbortSignal,fetch:async(_,args)=>Response.json({success:args.body.get('response')==='accepted',action:'guest_support',hostname:'espoza-fashion.pages.dev'}),fileTypeFromBuffer,createClient:()=>api});
const call=(type,data,headers={})=>run(new Request("https://fixture.test",{method:'POST',headers:{
 Origin:'https://espoza-fashion.pages.dev',Authorization:'Bearer test','X-Ticket':crypto.randomUUID(),
 'X-Thread':crypto.randomUUID(),'Content-Length':String(data.length),'Content-Type':type,...headers},body:data}));
const vid=execFileSync('ffmpeg',['-loglevel','error','-f','lavfi','-i','color=black:s=80x80','-t','1','-movflags','frag_keyframe+empty_moov','-f','mp4','pipe:1']);
const audio=execFileSync('ffmpeg',['-loglevel','error','-f','lavfi','-i','anullsrc','-t','1','-f','webm','pipe:1']);
const pic=execFileSync('ffmpeg',['-loglevel','error','-f','lavfi','-i','color=black:s=80x80','-frames:v','1','-c:v','mjpeg','-f','image2pipe','pipe:1']);
for(const [type,data] of [['video/mp4',vid],['audio/webm',audio],['image/jpeg',pic]]){
 assert.equal((await call(type,data)).status,200,type);
}
assert.equal((await call("image/jpeg",Buffer.from("<html>not an image</html>"))).status,415);
assert.equal((await call("image/png",vid)).status,415);
assert.equal((await call("video/mp4",vid,{"Content-Length":"99999999"})).status,413);
assert.equal((await call("image/png",pic,{Origin:'https://other.invalid'})).status,403);
const download=()=>call('application/json',Buffer.from('{}'),{'X-Message':'1'});
assert.equal((await (await download()).json()).url,'mock-90');
allow=false;
assert.equal((await download()).status,403);
assert.equal((await call("image/jpeg",pic)).status,403);
assert.equal(uploads,3);
console.log('Media validation, limits, origin, access and URL lifetime passed');

for(const [token,status] of [['wrong',403],['accepted',200]]){
 const response=await call('application/json',Buffer.from(JSON.stringify({token,proof:'1'.repeat(64)})),{'X-Guest-Start':'1'});
 assert.equal(response.status,status);
}
console.log('Guest admission challenge checks passed');
