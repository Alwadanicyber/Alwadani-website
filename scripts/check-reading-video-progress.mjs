import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {readFileSync,readdirSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {videoQuestions} from '../lib/reading-video.ts';
import {hashToken} from '../lib/student-session.ts';

const require=createRequire(import.meta.url);
const {Miniflare}=createRequire(require.resolve('wrangler/package.json'))('miniflare');
const root=new URL('../dist/server/',import.meta.url);
const files=readdirSync(root,{recursive:true}).filter(path=>/\.m?js$/.test(path));
const worker=new Miniflare({
 modules:['index.js',...files.filter(path=>path!=='index.js')].map(path=>({type:'ESModule',path:fileURLToPath(new URL(path,root))})),
 modulesRoot:fileURLToPath(root),compatibilityDate:'2026-05-15',compatibilityFlags:['nodejs_compat'],cf:false,
 d1Databases:{DB:'reading-video-progress-test'},
});
const origin='https://reading.test',api='/api/reading-videos';
const [first,second,third]=Array.from({length:3},()=>crypto.randomUUID());

function device(ip){
 const cookies=new Map();
 return {
  async request(id,body,expected=200,requestOrigin=origin){
   const headers={cookie:[...cookies].map(([name,value])=>`${name}=${value}`).join('; '),'cf-connecting-ip':ip};
   const result=await worker.dispatchFetch(`${origin}${api}?id=${id}`,body?{
    method:'POST',headers:{...headers,'Content-Type':'application/json',origin:requestOrigin},body:JSON.stringify({id,...body}),
   }:{headers});
   const data=await result.json();
   assert.equal(result.status,expected,JSON.stringify({action:body?.action,status:result.status,error:data.error}));
   const cookie=result.headers.get('Set-Cookie');
   if(cookie){
    assert.match(cookie,/HttpOnly; SameSite=Lax/);
    assert.match(cookie,/; Secure/);
    const [name,value]=cookie.split(';')[0].split('=');
    if(value) cookies.set(name,value);
    else cookies.delete(name);
   }
   return data;
  },
  guestCookies(){return [...cookies].filter(([name])=>name.startsWith('grammar_student_video_')).map(pair=>pair.join('=')).join('; ');},
 };
}

const watch=(start,end)=>({action:'watch',ranges:[[start,end]],report:crypto.randomUUID(),activeMs:end-start,skips:0});
const answers=letters=>Object.fromEntries(videoQuestions(letters).map(question=>[question.id,question.answer]));

try {
 const db=await worker.getD1Database('DB');
 const migrations=new URL('../drizzle/',import.meta.url);
 for(const file of readdirSync(migrations).filter(name=>name.endsWith('.sql')).sort()){
  for(const sql of readFileSync(new URL(file,migrations),'utf8').split('--> statement-breakpoint')){
   if(sql.trim()) await db.prepare(sql.trim()).run();
  }
 }
 for(const [index,id] of [first,second,third].entries()){
  await db.prepare(`INSERT INTO reading_video_lessons(id,title,letters,duration_ms,source_url,ready,published,created_at)
   VALUES(?,?,?,?,?,1,1,?)`).bind(id,`Lesson ${index+1}`,index===1?'HIJKLM':'ABCDEFG',20000,'https://example.test/lesson.mp4',index+1).run();
 }

 const original=device('198.51.100.11'),other=device('198.51.100.12'),returning=device('198.51.100.13');
 const guest=await original.request(first,{action:'join',name:'طالب تجريبي',alias:'قارئ'},201);
 assert.equal(guest.studentName,null);
 assert.equal(guest.recoveryCode,undefined);
 await original.request(second,{action:'join',name:'طالب تجريبي'},201);
 await original.request(third,{action:'join',name:'قارئ آخر'},201);
 await other.request(first,{action:'join',name:'طالب تجريبي'},201);
 await db.prepare('UPDATE reading_video_viewers SET joined_at=0').run();
 const guestCookies=original.guestCookies();
 assert.equal((await original.request(first,watch(0,10000))).progress.resumeMs,10000);
 assert.equal((await original.request(first,{action:'submit',answers:answers('ABCDEFG')})).progress.score,28);
 await original.request(second,watch(0,9000));
 await original.request(third,watch(0,8000));
 await other.request(first,watch(0,4000));

 const enrolled=await original.request(first,{action:'create-progress-code'},201);
 assert.match(enrolled.recoveryCode,/^\d{20}$/);
 assert.equal(enrolled.progress.score,28);
 assert.equal(enrolled.progress.resumeMs,10000);
 assert.equal((await original.request(second)).progress.coveredMs,9000);
 assert.equal((await original.request(third)).progress,null);
 assert.equal((await other.request(first)).progress.resumeMs,4000);
 const legacy=await worker.dispatchFetch(`${origin}${api}?id=${first}`,{headers:{cookie:guestCookies}});
 assert.equal((await legacy.json()).progress,null);
 const secret=await db.prepare('SELECT code_hash FROM reading_video_profiles').first('code_hash');
 assert.match(secret,/^[\da-f]{64}$/);
 assert.notEqual(secret,enrolled.recoveryCode);

 assert.equal((await returning.request(second)).progress,null);
 const code=enrolled.recoveryCode.replace(/\d/g,digit=>String.fromCharCode(0x660+Number(digit))).match(/.{4}/g).join('-');
 await returning.request(second,{action:'restore-progress',code},403,'https://other.test');
 await returning.request(second,{action:'restore-progress',code:'0000'},400);
 const restored=await returning.request(second,{action:'restore-progress',code});
 assert.equal(restored.studentName,'طالب تجريبي');
 assert.equal(restored.progress.resumeMs,9000);
 assert.equal(restored.recoveryCode,undefined);
 assert.equal((await returning.request(first)).progress.score,28);
 await returning.request(second,{action:'quiz'},403);
 await returning.request(second,watch(9000,10000));
 assert.equal((await returning.request(second,{action:'quiz'})).questions.length,24);
 assert.equal((await original.request(second)).progress.coveredMs,10000);
 await returning.request(second,{action:'end-session'});
 assert.equal((await returning.request(second)).progress,null);
 assert.equal((await original.request(first)).progress.score,28);

 const fresh=device('198.51.100.14');
 const freshEnrollment=await fresh.request(second,{action:'join',name:'طالب جديد',saveProgress:true},201);
 assert.match(freshEnrollment.recoveryCode,/^\d{20}$/);
 assert.notEqual(freshEnrollment.recoveryCode,enrolled.recoveryCode);
 assert.equal((await fresh.request(first)).studentName,'طالب جديد');
 const joined=await fresh.request(first,{action:'join'},201);
 assert.equal(joined.studentName,'طالب جديد');
 assert.equal(joined.progress.coveredMs,0);
 assert.equal(joined.recoveryCode,undefined);
 const list=await worker.dispatchFetch(origin+api);
 assert(!JSON.stringify(await list.json()).includes('طالب'));
 const retryIp='198.51.100.16',throttled=device(retryIp);
 await db.prepare('INSERT INTO reading_video_code_attempts(bucket,count,expires) VALUES(?,59,?)')
  .bind(await hashToken('reading-video:'+retryIp),Date.now()+60000).run();
 const wrongCode=enrolled.recoveryCode.replace(/^\d/,digit=>String((Number(digit)+1)%10));
 await throttled.request(first,{action:'restore-progress',code:wrongCode},400);
 await throttled.request(first,{action:'restore-progress',code},429);
 assert.equal((await throttled.request(first)).progress,null);
 console.log('PASS: guest progress and scores, isolated students, opt-in and throttled codes, cross-device and cross-lesson restore, logout, and the 50% quiz requirement.');
} finally {
 await worker.dispose();
}
