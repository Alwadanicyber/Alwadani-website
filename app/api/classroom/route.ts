import {ADVERBS_LINKS_COURSE_ID} from '@/lib/adverbs-links-learning';
import {PASSIVE_VOICE_COURSE_ID,PASSIVE_WRITING_MAX_LENGTH,normalizePassiveWriting} from '@/lib/passive-voice-learning';
import {appendPassiveWriting,evaluatePassiveWriting,refreshPassiveIntro} from '@/lib/passive-voice-course';
import {addFourthAdverbsBalloon} from '@/lib/adverbs-links-course';
import {PAST_SIMPLE_COURSE_ID} from '@/lib/past-simple-learning';
import {QUANTITY_COURSE_ID} from '@/lib/quantity-learning';
import {updateStudentHomeDictation} from '@/lib/home-can-dictation-update';
import {hasLegacyHomeCanDefinition} from '@/lib/home-can-course';
import {HOME_CAN_COURSE_ID,normalizeHomeSpelling} from '@/lib/home-can-learning';
import {TRAVEL_COURSE_ID} from '@/lib/travel-learning';
import {isExamPrep} from '@/lib/exam-prep-content';
import {database} from '@/lib/database';
import {parseSolveMs,SolveTimeError} from '@/lib/solve-time';
import {hashToken,cookieName,identity} from '@/lib/student-session';
import {getCourse,originalCourse,publicCourse} from '@/lib/courses';
import {hasLegacyTensesGame,updateStudentTensesGame} from '@/lib/tenses-game-update';
import {TIME_PLACE_COURSE_ID} from '@/lib/time-place-learning';
import {prepositionGameStart,restartPrepositionGame} from '@/lib/preposition-game-retry';
import {restartTensesGame} from '@/lib/tenses-game-retry';
import {hasOldTensesSequence,hasNewTensesSequence} from '@/lib/tenses-sequence';
import {updateStudentTensesSequence} from '@/lib/tenses-sequence-update';
import {TENSES_COURSE_ID,normalizeSentence} from '@/lib/tenses-learning';
import type {TeacherCourse} from '@/lib/course-types';
import {answerOrder} from '@/lib/answer-order';
import {courseStudentAccess} from '@/lib/student-access';
import {getRankingMode} from '@/lib/course-ranking';
import {rankingUsesTime} from '@/lib/ranking-mode';
import {resumeSpeedClock,setSpeedView,startSpeedGame,finishSpeedClock,markSpeedPrefix} from '@/lib/continuous-speed';
import {CHORES_COURSE_ID} from '@/lib/chores-learning';
import {ensureClassroomResults,archiveAndRestart,classroomResults} from '@/lib/classroom-results';
import {gameSnapshot,startGame,gameStep,GameError,BALLOON_POINTS} from '@/lib/balloon-assessment';
import {dictationSnapshot,answerDictation,DICTATION_POINTS} from '@/lib/chores-dictation';
export const dynamic='force-dynamic';
const reply=(data:unknown,status=200,headers:Record<string,string>={})=>Response.json(data,{status,headers:{'Cache-Control':'no-store',...headers}});
const stableCourse=(c:TeacherCourse):TeacherCourse=>({id:c.id,title:c.title,description:c.description,studentGender:c.studentGender||c.definition.studentGender||'male',studentAccess:courseStudentAccess(c),published:1,definition:c.definition,updated:''});
async function context(req:Request,courseId:string){
 await ensureClassroomResults();const db=database(),latest=await getCourse(courseId);if(!latest)throw new Error('الدرس غير منشور أو غير موجود.');
 const id=await identity(req,courseId);
 const readStudent=()=>id?db.prepare('SELECT s.id,s.name,s.completed,s.snapshot,COALESCE(v.attempt,1) AS attempt FROM students s LEFT JOIN student_sessions v ON v.student=s.id WHERE s.id=? AND s.course=?').bind(id,courseId).first<any>():null;
 let student=await readStudent(),course:TeacherCourse=student?.snapshot?JSON.parse(student.snapshot):student&&courseId==='life-stories'?originalCourse:latest,migrated:boolean|string=false;
 if(student&&courseId===CHORES_COURSE_ID&&[4,7].includes(course.definition.lessons.length)&&latest.definition.lessons.length===3){
  await archiveAndRestart(student.id,student.attempt,stableCourse(latest),student.snapshot);student=await readStudent();course=JSON.parse(student.snapshot);migrated=true;
 }
 if(student&&courseId===TENSES_COURSE_ID&&(hasOldTensesSequence(course.definition)||hasLegacyTensesGame(course.definition))){
  const sequence=hasNewTensesSequence(latest.definition);
  const updated=sequence?await updateStudentTensesSequence(student,course,stableCourse(latest)):await updateStudentTensesGame(student,course,stableCourse(latest));
  // Another tab may have updated the same attempt while this request waited.
  student=await readStudent();course=JSON.parse(student.snapshot);
  if(updated)migrated=sequence?'تحدّث ترتيب الشرح: البسيط، ثم المستمر، ثم المقارنة. إجاباتك ونتائجك السابقة محفوظة؛ تابع من أول سؤال لم تجب عنه.':'تحدّثت لعبة محقق الزمن: جمل إنجليزية مع دلائل. إجابات التدريب ونتيجتك السابقة محفوظة؛ تابع اللعبة الجديدة.';
 }
 if(student&&courseId===HOME_CAN_COURSE_ID&&hasLegacyHomeCanDefinition(course.definition)){const changed=await updateStudentHomeDictation(student,stableCourse(course));student=await readStudent();course=JSON.parse(student.snapshot);if(changed)migrated='أضفنا محطة إملاء صوتي قبل البالونات. إجابات تدريباتك السابقة محفوظة، وكذلك نتيجتك السابقة؛ تابع من محطتك الحالية، ثم أكمل الإملاء واللعبة المحدثة.';}
 if(courseId===ADVERBS_LINKS_COURSE_ID)course={...course,definition:addFourthAdverbsBalloon(course.definition)};
 if(student?.snapshot&&courseId===PASSIVE_VOICE_COURSE_ID){
  const expanded=appendPassiveWriting(course.definition,latest.definition);
  if(expanded){
   const updated=await archiveAndRestart(student.id,student.attempt,stableCourse({...course,description:latest.description,definition:expanded}),student.snapshot,{preserveProgress:true});
   student=await readStudent();
   course=JSON.parse(student.snapshot);
   if(updated)migrated='أُضيفت محطة التحويل الكتابي. تابع من آخر إجابة محفوظة.';
  }
  course={...course,definition:refreshPassiveIntro(course.definition)};
 }
 // Wording follows the teacher's latest setting; saved questions and grades stay intact.
 const rankingMode=await getRankingMode(courseId),presentation:TeacherCourse={...stableCourse(course),studentGender:publicCourse(latest).studentGender,studentAccess:courseStudentAccess(latest),rankingMode};
 return {id,student,course:presentation,latest:{...stableCourse(latest),rankingMode},grade:latest.grade||'general',migrated};
}
type StoredAnswer={question:number;choice:number;correct:number};

async function snapshot(student:any,course:TeacherCourse,grade='general',migrated:boolean|string=false){
 const db=database(),id=student?.id;let answers:StoredAnswer[]=[],reads:any[]=[],responses=new Map<number,string>();
 if(id){const [a,r,w]=await Promise.all([db.prepare('SELECT question,choice,correct FROM answers WHERE student=? ORDER BY question').bind(id).all<StoredAnswer>(),db.prepare('SELECT lesson FROM reads WHERE student=?').bind(id).all(),db.prepare('SELECT question,response FROM student_sentence_answers WHERE student=? AND attempt=?').bind(id,student.attempt||1).all<{question:number;response:string}>()]);answers=a.results;reads=r.results;responses=new Map(w.results.map(row=>[row.question,row.response]));}
 const visible=publicCourse(course),orders=new Map<number,number[]>();
 if(id)visible.questions=await Promise.all(visible.questions.map(async q=>{if(q.kind==='audio-write'||q.kind==='sentence-write')return q;const order=await answerOrder(student.attempt>1?id+':attempt:'+student.attempt:id,course.id,q.id,q.options.length);orders.set(q.id,order);return {...q,options:order.map(i=>q.options[i])};}));
 const writingFeedback=new Map<number,string>();
 if(id&&course.id===PASSIVE_VOICE_COURSE_ID&&responses.size){
  const improvements:{answer:StoredAnswer;choice:number;response:string}[]=[];
  const questions=new Map(course.definition.questions.map(question=>[question.id,question]));
  const attempt=student.attempt||1;
  for(const answer of answers){
   const question=questions.get(answer.question),response=responses.get(answer.question);
   if(question?.kind!=='sentence-write'||response===undefined||answer.correct)continue;
   const grade=evaluatePassiveWriting(question,response);
   writingFeedback.set(question.id,grade.reason);
   if(grade.correct)improvements.push({answer,choice:question.answer,response});
  }
  if(improvements.length){
   const updated=await db.batch(improvements.map(({answer,choice,response})=>db.prepare(`UPDATE answers SET choice=?,correct=1
    WHERE student=? AND question=? AND EXISTS(SELECT 1 FROM student_sessions WHERE student=? AND attempt=?)
    AND EXISTS(SELECT 1 FROM student_sentence_answers WHERE student=? AND attempt=? AND question=? AND response=?)`)
    .bind(choice,id,answer.question,id,attempt,id,attempt,answer.question,response)));
   improvements.forEach(({answer,choice},index)=>{
    if(updated[index].meta.changes){answer.choice=choice;answer.correct=1;}
   });
  }
 }
 const results=await classroomResults(course,id),gameRequired=course.id===CHORES_COURSE_ID,gameData=gameRequired&&id?await gameSnapshot(id,student.attempt):{game:null,gameBest:null};
 const dictation=gameRequired?await dictationSnapshot(id,student?.attempt):null,dictationReady=!!id&&answers.length===course.definition.questions.length&&reads.length===course.definition.lessons.length,gameReady=dictationReady&&!!dictation?.completed;
 return {student:student?{id:student.id,name:student.name,completed:gameRequired&&(!gameData.gameBest||!dictation?.completed)?null:student.completed,attempt:student.attempt||1}:null,course:{...visible,grade},answers:answers.map(a=>{const q=course.definition.questions.find(q=>q.id===a.question),order=orders.get(a.question);return {...a,...(responses.has(a.question)?{response:responses.get(a.question)}:{}),choice:order?order.indexOf(a.choice):a.choice,answer:order&&q?order.indexOf(q.answer):q?.answer,reason:writingFeedback.get(a.question)??q?.reason,answerText:q?.options[q.answer]};}),reads:reads.map(r=>r.lesson),...results,...(gameRequired?{gameRequired:true,gameTotal:BALLOON_POINTS,dictationReady,dictation,gameReady,...gameData}:{}),...(migrated?{notice:typeof migrated==='string'?migrated:'أصبح الدرس 3 مشاهد قصيرة. نتيجتك السابقة محفوظة، ويمكنك تحسينها في المحاولة الجديدة.'}:{})};
}
export async function GET(req:Request){try{const {student,course,grade,migrated}=await context(req,new URL(req.url).searchParams.get('course')||'life-stories');return reply(await snapshot(student,course,grade,migrated));}catch(e){console.error(e);return reply({error:'تعذّر تحميل الدرس والنتائج. حاول مجددًا.'},503);}}
export async function POST(req:Request){const receivedAt=Date.now();try{
 if(req.headers.get('origin')&&new URL(req.headers.get('origin')!).origin!==new URL(req.url).origin)return reply({error:'طلب غير صالح.'},403);
 const body=await req.json() as {course?:string;action?:string;name?:string;lesson:number;question:number;choice:number;optionCount?:number;attempt?:number;difficulty?:string;restart?:boolean;run?:string;revision?:number;selection?:string;text?:string;advance?:boolean;gameUpdate?:boolean;elapsedMs?:unknown;view?:unknown};
 const courseId=body.course||'life-stories',db=database();let {id,student,course,latest,grade,migrated}=await context(req,courseId);
 if(body.action==='start'){
  const name=typeof body.name==='string'?body.name.trim():'';if(name.length<2||name.length>60||/[<>\x00-\x1f]/.test(name))return reply({error:'أدخل اسمًا من حرفين إلى ٦٠ حرفًا.'},400);
  if(student?.name===name)return reply(await snapshot(student,course,grade,migrated));
  if(student&&courseStudentAccess(latest)==='single')return reply({error:'هذا الدرس يسمح باسم واحد على المتصفح نفسه. تابع باسمك الحالي؛ يمكنك إعادة المحاولة وتحسين نتيجتك.'},409);
  course=latest;const token=crypto.randomUUID();id=await hashToken(token);const saved=JSON.stringify(course),now=new Date().toISOString();
  await db.batch([db.prepare('INSERT INTO students(id,name,created,course,snapshot) VALUES(?,?,?,?,?)').bind(id,name,now,courseId,saved),db.prepare('INSERT INTO student_sessions(student,attempt,started) VALUES(?,1,?)').bind(id,now)]);
  student={id,name,completed:null,snapshot:saved,attempt:1};return reply(await snapshot(student,course,grade),200,{'Set-Cookie':`${cookieName(courseId)}=${token}; Path=/; HttpOnly; SameSite=Lax; Max-Age=31536000${new URL(req.url).protocol==='https:'?'; Secure':''}`});
 }
 if(!id||!student)return reply({error:'أدخل اسمك أولًا لبدء التعلم.'},401);
 const attempt=student.attempt;
 if(body.attempt!==attempt&&!(body.attempt===undefined&&attempt===1))return reply({error:'تغيّرت المحاولة. أعد تحميل تقدمك قبل الإجابة.'},409);
 await db.prepare('INSERT OR IGNORE INTO student_sessions(student,attempt,started) SELECT id,1,created FROM students WHERE id=?').bind(id).run();
 const {questions,lessons}=course.definition;
 if(body.action==='retry'){
  await archiveAndRestart(id,attempt,latest,student.snapshot);const current=await context(req,courseId);if(current.course.rankingMode==='speed'&&await db.prepare('SELECT lesson FROM reads WHERE student=? AND lesson=0').bind(id).first())await resumeSpeedClock(id,current.student.attempt);return reply(await snapshot(current.student,current.course,current.grade));
 }else if(body.action==='tenses-game-retry'){
  if(courseId!==TENSES_COURSE_ID||!hasNewTensesSequence(course.definition))return reply({error:'إعادة هذه اللعبة غير متاحة لهذا الدرس.'},400);
  const counts=await db.prepare('SELECT (SELECT COUNT(*) FROM answers WHERE student=? AND question<=12) AS quiz,(SELECT COUNT(*) FROM answers WHERE student=? AND question>12) AS game,(SELECT COUNT(*) FROM reads WHERE student=?) AS reads').bind(id,id,id).first<{quiz:number;game:number;reads:number}>();
  if(counts?.quiz!==12||!counts.game||counts.reads!==4)return reply({error:'أكمل المحطات الثلاث وابدأ اللعبة أولًا.'},400);
  if(!await restartTensesGame(student,course))return reply({error:'تغيّرت المحاولة. أعد تحميل تقدمك قبل إعادة اللعبة.'},409);
  const current=await context(req,courseId);return reply(await snapshot(current.student,current.course,current.grade));
 }else if(body.action==='preposition-game-retry'||body.action==='past-car-retry'){
  const first=prepositionGameStart(course);if(first===null||(body.action==='past-car-retry'&&courseId!==PAST_SIMPLE_COURSE_ID))return reply({error:body.action==='past-car-retry'?'إعادة سباق السيارة غير متاحة لهذا الدرس.':'إعادة لعبة البالونات غير متاحة لهذا الدرس.'},400);
  const counts=await db.prepare('SELECT (SELECT COUNT(*) FROM answers WHERE student=? AND question<?) AS quiz,(SELECT COUNT(*) FROM answers WHERE student=? AND question>=?) AS game,(SELECT COUNT(*) FROM reads WHERE student=?) AS reads').bind(id,first,id,first,id).first<{quiz:number;game:number;reads:number}>();
  if(counts?.quiz!==questions.filter(q=>q.id<first).length||!counts.game||counts.reads!==lessons.length)return reply({error:'أكمل المحطات السابقة وابدأ اللعبة أولًا.'},400);
  if(!await restartPrepositionGame(student,course))return reply({error:'تغيّرت المحاولة. أعد تحميل تقدمك.'},409);
  const current=await context(req,courseId);return reply(await snapshot(current.student,current.course,current.grade));
 }else if(body.action==='speed-view'){
  if(course.rankingMode!=='speed'||(body.view!=='solve'&&body.view!=='explain'))return reply({error:'إعداد وقت غير صالح.'},400);
  const game=courseId===CHORES_COURSE_ID?(await gameSnapshot(id,attempt)).game:null;
  if(game&&body.run!==game.id)return reply({error:'تغيّرت جولة اللعبة. أعد تحميل تقدمك.'},409);
  if(!student.completed||game?.status==='playing')await setSpeedView(id,attempt,game?.id||'',body.view,receivedAt);
  return reply({saved:true});
 }else if(body.action==='dictation-answer'){
  if(courseId!==CHORES_COURSE_ID)return reply({error:'محطة الإملاء غير متاحة لهذا الدرس.'},400);
  const counts=await db.prepare('SELECT (SELECT COUNT(*) FROM answers WHERE student=?) AS answers,(SELECT COUNT(*) FROM reads WHERE student=?) AS reads').bind(id,id).first<{answers:number;reads:number}>();
  if(counts?.answers!==questions.length||counts?.reads!==lessons.length)return reply({error:'أكمل المشاهد وتدريباتها قبل الإملاء.'},400);
  await answerDictation(id,attempt,body.question,body.text,parseSolveMs(body.elapsedMs));
 }else if(body.action?.startsWith('game-')){
  if(courseId!==CHORES_COURSE_ID)return reply({error:'اللعبة غير متاحة لهذا الدرس.'},400);
  const counts=await db.prepare('SELECT (SELECT COUNT(*) FROM answers WHERE student=?) AS answers,(SELECT COUNT(*) FROM reads WHERE student=?) AS reads,(SELECT COUNT(*) FROM student_dictation_answers WHERE student=? AND attempt=?) AS dictation').bind(id,id,id,attempt).first<{answers:number;reads:number;dictation:number}>();
  if(counts?.answers!==questions.length||counts?.reads!==lessons.length)return reply({error:'أكمل المشاهد الثلاثة وتدريباتها بالترتيب قبل اللعبة النهائية.'},400);
  if(counts.dictation!==DICTATION_POINTS)return reply({error:'أكمل محطة الإملاء قبل لعبة البالونات النهائية.'},400);
  const game=body.action==='game-start'?await startGame(id,attempt,body.difficulty,body.restart===true):await gameStep(id,attempt,body,questions.length,lessons.length,DICTATION_POINTS);
  if(course.rankingMode==='speed'){if(body.action==='game-start')await startSpeedGame(id,attempt,game.id,receivedAt);else if(game.status==='won')await finishSpeedClock(id,attempt,game.id);}
  if(body.gameUpdate===true&&game.status!=='won')return reply({kind:'game-update',game});
  const current=await context(req,courseId);return reply(await snapshot(current.student,current.course,current.grade));
 }else if(body.action==='read'){
  if(!Number.isInteger(body.lesson)||!lessons[body.lesson])return reply({error:'درس غير صالح.'},400);
  if(courseId===PASSIVE_VOICE_COURSE_ID||courseId===ADVERBS_LINKS_COURSE_ID||courseId===CHORES_COURSE_ID||courseId===TENSES_COURSE_ID||courseId===TIME_PLACE_COURSE_ID||courseId===HOME_CAN_COURSE_ID||isExamPrep(courseId)||courseId===TRAVEL_COURSE_ID||courseId===QUANTITY_COURSE_ID||courseId===PAST_SIMPLE_COURSE_ID){const previous=questions.filter(q=>q.lesson<body.lesson),done=await db.prepare('SELECT COUNT(*) AS n FROM answers WHERE student=? AND question<?').bind(id,questions.find(q=>q.lesson===body.lesson)?.id??Number.MAX_SAFE_INTEGER).first<{n:number}>();if(done?.n!==previous.length)return reply({error:'أكمل تدريب المشهد السابق أولًا.'},400);}
  if(course.rankingMode==='speed'&&!student.completed)await resumeSpeedClock(id,attempt,receivedAt);
  if(course.rankingMode==='speed'&&body.lesson===lessons.length-1&&(courseId===TIME_PLACE_COURSE_ID||courseId===TENSES_COURSE_ID||courseId===HOME_CAN_COURSE_ID||courseId===PAST_SIMPLE_COURSE_ID))await markSpeedPrefix(id,attempt,receivedAt);
  await db.prepare('INSERT OR IGNORE INTO reads(student,lesson) SELECT ?,? WHERE EXISTS(SELECT 1 FROM student_sessions WHERE student=? AND attempt=?)').bind(id,body.lesson,id,attempt).run();
 }else if(body.action==='answer'){
  const q=questions.find(q=>q.id===body.question);
  if(!q)return reply({error:'إجابة غير صالحة.'},400);
  const sentenceWrite=q.kind==='sentence-write';
  const textQuestion=sentenceWrite||q.kind==='sentence-build'||q.kind==='audio-write';
  if(!textQuestion&&(!Number.isInteger(body.choice)||!q.options[body.choice]))return reply({error:'إجابة غير صالحة.'},400);
  if(courseId===ADVERBS_LINKS_COURSE_ID&&q.kind==='word-balloon'&&q.options.length===4&&body.optionCount!==q.options.length){
   return reply({error:'تحدّثت خيارات اللعبة. أعِد تحميل الدرس ثم تابع تقدمك.'},409);
  }
  if(!await db.prepare('SELECT lesson FROM reads WHERE student=? AND lesson=?').bind(id,q.lesson).first())return reply({error:'أكمل مشاهدة شرح الدرس أولًا.'},400);
  const count=await db.prepare('SELECT COUNT(*) AS n FROM answers WHERE student=? AND question<?').bind(id,q.id).first<{n:number}>();if(count?.n!==questions.filter(x=>x.id<q.id).length)return reply({error:'أكمل الأسئلة بالترتيب.'},400);
  const entered=textQuestion&&typeof body.text==='string'?body.text.trim():null;
  const response=sentenceWrite&&entered?entered.replace(/[\r\n]+/g,' '):entered;
  const normalize=sentenceWrite?normalizePassiveWriting:q.kind==='audio-write'?normalizeHomeSpelling:normalizeSentence;
  const maxLength=sentenceWrite?PASSIVE_WRITING_MAX_LENGTH:q.kind==='audio-write'?120:800;
  if(textQuestion&&(!response||response.length>maxLength||/[<>\x00-\x1f]/.test(response)||sentenceWrite&&!/[A-Za-z]/.test(response))){
   return reply({error:sentenceWrite?'اكتب الجملة المحوّلة بالإنجليزية قبل التحقق.':q.kind==='audio-write'?'اكتب العبارة التي سمعتها قبل التحقق.':'رتّب كلمات الجملة قبل التحقق.'},400);
  }
  const submitted=response===null?null:normalize(response);
  const matched=submitted===null
   ?(await answerOrder(student.attempt>1?id+':attempt:'+student.attempt:id,course.id,q.id,q.options.length))[body.choice]
   :q.options.findIndex(option=>normalize(option)===submitted);
  const writingGrade=sentenceWrite&&courseId===PASSIVE_VOICE_COURSE_ID&&response!==null?evaluatePassiveWriting(q,response):null;
  const correct=writingGrade?.correct??(sentenceWrite?matched>=0:submitted===null?matched===q.answer:submitted===normalize(q.options[q.answer]));
  const choice=sentenceWrite?(correct?q.answer:-1):matched<0?q.options.findIndex((_,i)=>i!==q.answer):matched;
  const elapsed=rankingUsesTime(course.rankingMode!)?parseSolveMs(body.elapsedMs):null;
  await db.batch([
   ...(response===null?[]:[db.prepare('INSERT OR IGNORE INTO student_sentence_answers(student,attempt,question,response) SELECT ?,?,?,? WHERE EXISTS(SELECT 1 FROM student_sessions WHERE student=? AND attempt=?) AND NOT EXISTS(SELECT 1 FROM answers WHERE student=? AND question=?)').bind(id,attempt,q.id,response,id,attempt,id,q.id)]),
   ...(elapsed===null?[]:[db.prepare("INSERT OR IGNORE INTO student_answer_times(student,attempt,stage,question,elapsed_ms) SELECT ?,?,'quiz',?,? WHERE EXISTS(SELECT 1 FROM student_sessions WHERE student=? AND attempt=?) AND NOT EXISTS(SELECT 1 FROM answers WHERE student=? AND question=?)").bind(id,attempt,q.id,elapsed,id,attempt,id,q.id)]),
   db.prepare('INSERT OR IGNORE INTO answers(student,question,choice,correct) SELECT ?,?,?,? WHERE EXISTS(SELECT 1 FROM student_sessions WHERE student=? AND attempt=?)').bind(id,q.id,choice,correct?1:0,id,attempt)
  ]);
 }else if(body.action==='complete'){
  if(courseId===CHORES_COURSE_ID&&(!(await gameSnapshot(id,attempt)).gameBest||!(await dictationSnapshot(id,attempt)).completed))return reply({error:'أكمل الإملاء ولعبة البالونات النهائية للحصول على الشهادة.'},400);
  const now=new Date().toISOString(),changed=await db.prepare('UPDATE students SET completed=COALESCE(completed,?) WHERE id=? AND EXISTS(SELECT 1 FROM student_sessions WHERE student=? AND attempt=?) AND (SELECT COUNT(*) FROM answers WHERE student=?)=? AND (SELECT COUNT(*) FROM reads WHERE student=?)=?').bind(now,id,id,attempt,id,questions.length,id,lessons.length).run();
  if(!changed.meta.changes)return reply({error:'أكمل جميع المشاهد والأسئلة للحصول على الشهادة.'},400);
  if(course.rankingMode==='speed'&&courseId!==CHORES_COURSE_ID)await finishSpeedClock(id,attempt);
  student.completed=student.completed||now;
 }else return reply({error:'طلب غير صالح.'},400);
 const currentAttempt=await db.prepare('SELECT attempt FROM student_sessions WHERE student=?').bind(id).first<{attempt:number}>();
 if(currentAttempt?.attempt!==attempt)return reply({error:'تغيّرت المحاولة. أعد تحميل تقدمك قبل الإجابة.'},409);
 return reply(await snapshot(student,course,grade,migrated));
}catch(e){if(e instanceof SolveTimeError)return reply({error:e.message},400);if(e instanceof GameError)return reply({error:e.message},e.status);console.error(e);return reply({error:'تعذّر حفظ التقدم. حاول مجددًا.'},503);}}
