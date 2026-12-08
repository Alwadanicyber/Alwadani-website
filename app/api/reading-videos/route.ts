import {initiativeBody} from '@/lib/initiatives-core';
import {canTakeVideoQuiz,coveredTime,isVideoComplete,mergeWatchRanges,readWatchRanges,videoQuestions,videoSoundQuestionsPerLetter,type WatchRange} from '@/lib/reading-video';
import {createVideoProfile,endVideoSession,joinVideoLesson,profileViewer,readingVideoSession,readingVideoViewer,restoreVideoProfile,videoViewerCookie} from '@/lib/reading-video-access';
import {readingVideoDb,toVideoLesson,toWatchProgress,videoId,videoText,type LessonRow,type ViewerRow} from '@/lib/reading-video-store';

export const dynamic='force-dynamic';
const headers={'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'};
function reply(value:unknown,status=200,cookie?:string){
 return Response.json(value,{status,headers:{...headers,...(cookie?{'Set-Cookie':cookie}:{})}});
}
const error=(message:string,status=400)=>reply({error:message},status);
type Db=Awaited<ReturnType<typeof readingVideoDb>>;

async function lesson(db:Db,id:string){
 return db.prepare('SELECT * FROM reading_video_lessons WHERE id=? AND ready=1 AND published=1').bind(id).first<LessonRow>();
}
async function viewer(db:Db,id:string,token:string|undefined){
 if(!token) return null;
 return db.prepare('SELECT * FROM reading_video_viewers WHERE lesson_id=? AND token_hash=?').bind(id,token).first<ViewerRow>();
}
async function board(db:Db,item:LessonRow){
 const rows=await db.prepare(`SELECT alias,score,COALESCE(score_total,?) AS scoreTotal FROM reading_video_viewers
  WHERE lesson_id=? AND score IS NOT NULL AND alias IS NOT NULL
  ORDER BY 1.0*score/scoreTotal DESC,scored_at ASC LIMIT 100`)
  .bind(item.letters.length*videoSoundQuestionsPerLetter,item.id).all<{alias:string;score:number;scoreTotal:number}>();
 return rows.results;
}

export async function GET(request:Request){
 try {
  const db=await readingVideoDb();
  const id=new URL(request.url).searchParams.get('id');
  if(!id){
   const rows=await db.prepare('SELECT * FROM reading_video_lessons WHERE ready=1 AND published=1 ORDER BY lesson_number,created_at,id LIMIT 100').all<LessonRow>();
   return reply({lessons:rows.results.map(toVideoLesson)});
  }
  if(!videoId(id)) return error('الدرس غير موجود.',404);
  const item=await lesson(db,id);
  if(!item) return error('الدرس غير منشور.',404);
  const profile=await readingVideoSession(db,request);
  const [student,leaderboard]=await Promise.all([readingVideoViewer(db,request,id,profile),board(db,item)]);
  return reply({lesson:toVideoLesson(item),leaderboard,progress:student?toWatchProgress(student,item):null,studentName:profile?.name??null});
 } catch {
  return error('تعذّر تحميل دروس الفيديو. حاول مرة أخرى.',503);
 }
}

async function saveWatch(db:Db,item:LessonRow,token:string,body:Record<string,unknown>){
 const ranges=readWatchRanges(body.ranges,item.duration_ms);
 const active=Number(body.activeMs),skips=Number(body.skips);
 if(!ranges||!videoId(body.report)||!Number.isSafeInteger(active)||active<0||active>videoMaxReportMs||
    !Number.isSafeInteger(skips)||skips<0||skips>50||coveredTime(ranges)>active+1000){
  return error('تعذّر تسجيل هذه المشاهدة.');
 }
 for(let retry=0;retry<3;retry++){
  const current=await viewer(db,item.id,token);
  if(!current) return error('ابدأ الدرس أولًا.',403);
  const reports=JSON.parse(current.reports) as string[];
  if(reports.includes(body.report)) return reply({progress:toWatchProgress(current,item)});
  const now=Date.now();
  if(current.watched_ms+active>now-current.joined_at+1000) return error('أعد تشغيل الجزء الأخير لتسجيله.',409);
  const merged=mergeWatchRanges([...(JSON.parse(current.ranges) as WatchRange[]),...ranges]);
  if(merged.length>2000) return error('شغّل الفيديو بشكل متصل لتسجيل بقية المشاهدة.',409);
  const complete=isVideoComplete(merged,item.duration_ms)?1:0;
  const updated=await db.prepare(
   `UPDATE reading_video_viewers
    SET ranges=?,watched_ms=watched_ms+?,skips=skips+?,completed=?,reports=?,version=version+1,updated_at=?
    WHERE lesson_id=? AND token_hash=? AND version=?
    RETURNING *`
  ).bind(JSON.stringify(merged),active,skips,complete,JSON.stringify([...reports.slice(-15),body.report]),now,item.id,token,current.version).first<ViewerRow>();
  if(updated) return reply({progress:toWatchProgress(updated,item)});
 }
 return error('تغيّر سجل المشاهدة. حاول مرة أخرى.',409);
}

const videoMaxReportMs=45_000;

export async function POST(request:Request){
 if(request.headers.get('origin')!==new URL(request.url).origin) return error('طلب غير مصرح به.',403);
 let body:Record<string,unknown>;
 try {body=await initiativeBody(request);} catch {return error('الطلب غير صالح.');}
 if(!videoId(body.id)) return error('الدرس غير موجود.',404);
 try {
  const db=await readingVideoDb();
  const profile=await readingVideoSession(db,request);
  if(body.action==='end-session'){
   await endVideoSession(db,profile);
   return reply({ok:true},200,videoViewerCookie(request,''));
  }
  const item=await lesson(db,body.id);
  if(!item) return error('الدرس غير منشور.',404);
  if(body.action==='restore-progress'){
   const result=await restoreVideoProfile(db,request,body.code,profile);
   if(result.status==='limited') return error('محاولات كثيرة. انتظر قليلًا ثم حاول مرة أخرى.',429);
   if(result.status==='invalid') return error('رمز المتابعة غير صحيح. تحقق من الأرقام وحاول مرة أخرى.');
   const student=await profileViewer(db,item.id,result.profile.id);
   return reply({progress:student?toWatchProgress(student,item):null,studentName:result.profile.name},200,
    videoViewerCookie(request,result.raw));
  }
  const student=await readingVideoViewer(db,request,item.id,profile);
  if(body.action==='join'||body.action==='create-progress-code'){
   const wantsCode=!profile&&(body.saveProgress===true||body.action==='create-progress-code');
   if(body.action==='create-progress-code'&&(!student||profile)) return error('لا يمكن إنشاء رمز لهذه الجلسة.',409);
   if(student&&!wantsCode) return reply({progress:toWatchProgress(student,item),studentName:profile?.name??null});
   const name=profile?.name??student?.name??videoText(body.name,60);
   const alias=student?student.alias:videoText(body.alias,24)||null;
   if(name.length<2||(/[\p{Cc}\p{Cf}]/u).test(name)||alias&&!/^[\p{L}\p{N} _-]{2,24}$/u.test(alias)) return error('أدخل اسمًا للمعلم، ولقبًا من حرفين إلى ٢٤ حرفًا إذا رغبت في الظهور في الترتيب العام.');
   if(wantsCode){
    const result=await createVideoProfile(db,request,item,name,alias,student);
    if(!result) return error('تعذّر إنشاء الرمز. حدّث الصفحة ثم حاول مرة أخرى.',409);
    return reply({progress:toWatchProgress(result.student,item),studentName:name,recoveryCode:result.code},201,
     videoViewerCookie(request,result.raw));
   }
   const result=await joinVideoLesson(db,item.id,name,alias,profile);
   return reply({progress:toWatchProgress(result.student,item),studentName:profile?.name??null},201,
    profile?undefined:videoViewerCookie(request,result.raw,item.id));
  }
  if(!student) return error('ابدأ الدرس أولًا.',403);
  const token=student.token_hash;
  if(body.action==='watch') return await saveWatch(db,item,token,body);
  if(!canTakeVideoQuiz(coveredTime(JSON.parse(student.ranges)),item.duration_ms)){
   return error('شاهد ٥٠٪ من مدة الفيديو على الأقل لفتح الاختبار.',403);
  }
  const questions=videoQuestions(item.letters);
  if(body.action==='quiz'){
   return reply({questions:questions.map(q=>({id:q.id,prompt:q.prompt,letter:q.letter,word:q.word,audio:q.audio,options:q.options}))});
  }
  if(body.action==='submit'){
   const answers=body.answers as Record<string,unknown>|null;
   if(!answers||typeof answers!=='object'||Array.isArray(answers)||Object.keys(answers).length!==questions.length||
     questions.some(q=>!Number.isInteger(answers[q.id])||Number(answers[q.id])<0||Number(answers[q.id])>=q.options.length)){
    return error('أجب عن جميع أسئلة الاختبار.');
   }
   const feedback=questions.map(q=>({id:q.id,correct:answers[q.id]===q.answer,answer:q.answer,sound:q.sound,example:q.example}));
   const score=feedback.filter(q=>q.correct).length;
   const now=Date.now();
   const updated=await db.prepare(`UPDATE reading_video_viewers SET score=?1,score_total=?2,updated_at=?3,
     scored_at=CASE WHEN score*?2=?1*COALESCE(score_total,?4) THEN scored_at ELSE ?3 END
     WHERE lesson_id=?5 AND token_hash=?6 AND (
      score IS NULL OR ?1*COALESCE(score_total,?4)>score*?2
      OR (score_total IS NULL AND ?1*?4=score*?2)
     ) RETURNING *`)
    .bind(score,questions.length,now,item.letters.length*videoSoundQuestionsPerLetter,item.id,token).first<ViewerRow>();
   const result=updated??await viewer(db,item.id,token);
   if(!result) return error('تعذّر حفظ النتيجة.',503);
   return reply({score,feedback,progress:toWatchProgress(result,item),leaderboard:await board(db,item)});
  }
  return error('الإجراء غير صالح.');
 } catch {
  return error('تعذّر حفظ التقدم. حاول مرة أخرى.',503);
 }
}
