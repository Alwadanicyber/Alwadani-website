'use client';

import {useEffect,useState,type Dispatch,type FormEvent,type SetStateAction} from 'react';
import {ArrowLeft,Film,Headphones,Trophy} from 'lucide-react';
import {canTakeVideoQuiz,displayWatchTime,videoLessonName,videoQuestionsPerLetter,type VideoLesson,type VideoQuestion,type WatchProgress} from '@/lib/reading-video';
import {useReadingAudio} from '../use-reading-audio';
import {videoPost,videoRequest} from './video-api';
import {useVideoWatch} from './use-video-watch';

const api='/api/reading-videos';
type Rank={alias:string;score:number;scoreTotal:number};
type Feedback={id:string;correct:boolean;answer:number;sound:string;example:string};
type Result={score:number;feedback:Feedback[];progress:WatchProgress;leaderboard:Rank[]};
type LessonData={lesson:VideoLesson;leaderboard:Rank[];progress:WatchProgress|null};

export default function ReadingVideoLessons({id}:{id?:string}){
 const [lessons,setLessons]=useState<VideoLesson[]>([]);
 const [detail,setDetail]=useState<LessonData|null>(null);
 const [notice,setNotice]=useState('');
 const [loading,setLoading]=useState(true);
 useEffect(()=>{
  const controller=new AbortController();
  const fetchLessons=async()=>{
   try {
    if(id) setDetail(await videoRequest<LessonData>(`${api}?id=${encodeURIComponent(id)}`,{signal:controller.signal}));
    else setLessons((await videoRequest<{lessons:VideoLesson[]}>(api,{signal:controller.signal})).lessons);
   } catch(error){if(!controller.signal.aborted)setNotice((error as Error).message);}
   finally{if(!controller.signal.aborted)setLoading(false);}
  };
  void fetchLessons();
  return ()=>controller.abort();
 },[id]);

 return <div className="reading-video-hub">
  {/* eslint-disable-next-line @next/next/no-html-link-for-pages -- Use document navigation while the production Vinext router fails on client transitions. */}
  <a className="reading-back" href="/?grade=general">← الدروس العامة</a>
  {loading&&<p role="status">جارٍ تحميل دروس الفيديو…</p>}
  {notice&&<p role="alert">{notice}{id&&<> <a href="/reading/videos">جميع دروس الفيديو</a></>}</p>}
  {detail?<VideoLessonPlayer key={detail.lesson.id} data={detail}/>:!id&&<>
   <header className="reading-video-heading">
    <Film size={28} aria-hidden="true"/>
    <div><h1>دروس الفيديو</h1><p>شاهد الدرس ثم اختبر قدرتك على تمييز أصوات الحروف.</p></div>
   </header>
   {!loading&&!notice&&lessons.length===0&&<p>ستظهر الدروس هنا عند نشرها.</p>}
   <div className="reading-video-cards">
    {lessons.map(item=><a key={item.id} href={`/reading/videos?id=${item.id}`} className="reading-video-card">
     <strong>{item.number?videoLessonName(item.number):item.title}</strong>
     {item.number?<span>{item.title}</span>:<bdi lang="en">{[...item.letters].join(' · ')}</bdi>}
     <span><bdi>{displayWatchTime(item.durationMs)}</bdi> · {item.letters.length*videoQuestionsPerLetter} سؤالًا</span>
     <span>ابدأ الدرس <ArrowLeft size={15} aria-hidden="true"/></span>
    </a>)}
   </div>
  </>}
 </div>;
}

function VideoLessonPlayer({data}:{data:LessonData}){
 const {lesson}=data;
 const [progress,setProgress]=useState(data.progress);
 const [rank,setRank]=useState(data.leaderboard);
 const [name,setName]=useState('');
 const [alias,setAlias]=useState('');
 const [questions,setQuestions]=useState<VideoQuestion[]>([]);
 const [busy,setBusy]=useState(false);
 const [notice,setNotice]=useState('');

 async function join(event:FormEvent<HTMLFormElement>){
  event.preventDefault();setBusy(true);setNotice('');
  try {setProgress((await videoPost<{progress:WatchProgress}>(api,{id:lesson.id,action:'join',name,alias})).progress);}
  catch(error){setNotice((error as Error).message);}
  finally{setBusy(false);}
 }

 async function start(){
  setBusy(true);setNotice('');
  try {setQuestions((await videoPost<{questions:VideoQuestion[]}>(api,{id:lesson.id,action:'quiz'})).questions);}
  catch(error){setNotice((error as Error).message);}
  finally{setBusy(false);}
 }

 return <>
  <a className="reading-back" href="/reading/videos">← جميع دروس الفيديو</a>
  <header className="reading-video-heading">
   <Film size={27} aria-hidden="true"/>
   <div><h1>{lesson.number?videoLessonName(lesson.number):lesson.title}</h1>
    {lesson.number&&<p>{lesson.title}</p>}
    <p><bdi lang="en">{[...lesson.letters].join(' · ')}</bdi> · {lesson.letters.length*videoQuestionsPerLetter} سؤالًا</p>
   </div>
  </header>
  <div className="reading-video-layout">
   <section className="reading-video-card reading-video-main" aria-label="الفيديو والاختبار">
    {notice&&<p role="alert">{notice}</p>}
    {!progress?<form className="reading-video-form" onSubmit={join}>
     <h2>ابدأ المشاهدة</h2>
     <label>اسمك للمعلم <input value={name} onChange={e=>setName(e.target.value)} required minLength={2} maxLength={60} placeholder="الاسم الأول أو اسمك في الصف"/></label>
     <label>لقبك للترتيب العام (اختياري) <input value={alias} onChange={e=>setAlias(e.target.value)} maxLength={24} placeholder="اختر لقبًا دون اسمك الكامل"/></label>
     <p>يرى المعلم اسمك ووقت المشاهدة والأجزاء التي شاهدتها. يظهر لقبك ونتيجتك في الترتيب العام عند إدخال لقب.</p>
     <button className="reading-primary" disabled={busy}>{busy?'جارٍ بدء الدرس…':'شاهد الفيديو'}</button>
    </form>:questions.length?<VideoSoundExam lesson={lesson} questions={questions}
     onExit={()=>setQuestions([])} onResult={result=>{setProgress(result.progress);setRank(result.leaderboard);}}/>:
     <VideoWatchPlayer lesson={lesson} progress={progress} update={setProgress} onStart={start} busy={busy}/>}
   </section>
   <PublicRanks rank={rank}/>
  </div>
 </>;
}

function VideoWatchPlayer({lesson,progress,update,onStart,busy}:{
 lesson:VideoLesson;progress:WatchProgress;update:Dispatch<SetStateAction<WatchProgress|null>>;onStart:()=>void;busy:boolean;
}){
 const [resume]=useState(progress.resumeMs);
 const [mediaError,setMediaError]=useState(false);
 const {video,saving,notice,durationError}=useVideoWatch(lesson,resume,update);
 const percentage=Math.floor(progress.coveredMs/lesson.durationMs*100);
 return <>
  <video ref={video} controls controlsList="noplaybackrate" playsInline preload="metadata" src={lesson.videoUrl}
   onError={()=>setMediaError(true)} onLoadedMetadata={()=>setMediaError(false)} aria-label={lesson.title}/>
  {(mediaError||durationError)&&<p role="alert">{durationError?'مدة الفيديو تختلف عن مدة الدرس. اطلب من المعلم مراجعة الفيديو.':'تعذّر تشغيل الفيديو. حاول إعادة فتح الدرس.'}</p>}
  {notice&&<p role="status">{notice}</p>}
  <p aria-live="polite">المشاهدة <bdi>{progress.complete?100:Math.min(99,percentage)}%</bdi> · <bdi>{displayWatchTime(progress.coveredMs)} / {displayWatchTime(lesson.durationMs)}</bdi>{saving?' · جارٍ الحفظ…':''}</p>
  <progress value={progress.complete?lesson.durationMs:progress.coveredMs} max={lesson.durationMs} aria-label="الأجزاء التي شُوهدت"/>
  {canTakeVideoQuiz(progress.coveredMs,lesson.durationMs)?<button className="reading-primary" type="button" disabled={busy} onClick={()=>{video.current?.pause();onStart();}}>
   <Headphones size={17} aria-hidden="true"/> {progress.score===null?'ابدأ الاختبار':'أعد الاختبار'}
  </button>:<p>شاهد ٥٠٪ من مدة الفيديو على الأقل لفتح الاختبار. يمكنك الرجوع إلى أي جزء تجاوزته.</p>}
 </>;
}

function PublicRanks({rank}:{rank:Rank[]}){
 return <aside className="reading-video-card reading-video-ranks">
  <h2><Trophy size={20} aria-hidden="true"/> ترتيب هذا الدرس</h2>
  {rank.length?<ol>{rank.map((row,index)=><li key={index}><span>{row.alias}</span><strong><bdi>{row.score} / {row.scoreTotal}</bdi></strong></li>)}</ol>:<p>ستظهر نتائج المختبرين الذين اختاروا لقبًا عامًا.</p>}
 </aside>;
}

function VideoSoundExam({lesson,questions,onResult,onExit}:{
 lesson:VideoLesson;questions:VideoQuestion[];onResult:(result:Result)=>void;onExit:()=>void;
}){
 const {active,notice:audioNotice,play,stop}=useReadingAudio('alphabet','video-quiz-words','aep-consonants');
 const [index,setIndex]=useState(0);
 const [answers,setAnswers]=useState<Record<string,number>>({});
 const [heard,setHeard]=useState<Record<string,boolean>>({});
 const [result,setResult]=useState<Result|null>(null);
 const [busy,setBusy]=useState(false);
 const [notice,setNotice]=useState('');
 const question=questions[index];
 const selection=answers[question.id];
 async function advance(event:FormEvent<HTMLFormElement>){
  event.preventDefault();
  if(selection===undefined) return;
  stop();
  if(index<questions.length-1){setIndex(index+1);return;}
  setBusy(true);setNotice('');
  try {
   const graded=await videoPost<Result>(api,{id:lesson.id,action:'submit',answers});
   setResult(graded);onResult(graded);
  } catch(error){setNotice((error as Error).message);}
  finally{setBusy(false);}
 }
 function playClip(clip:NonNullable<VideoQuestion['audio']>,id:string){
  void play(clip.key,{bankName:clip.bank,id,onStart:()=>setHeard(previous=>({...previous,[id]:true}))});
 }
 if(result)return <>
  <h2>نتيجة الاختبار</h2>
  <p className="reading-result" role="status"><strong><bdi>{result.score} / {questions.length}</bdi></strong> · أفضل نتيجة <bdi>{result.progress.score} / {result.progress.scoreTotal}</bdi></p>
  <details><summary>راجع الإجابات</summary><ol className="reading-video-feedback">
   {result.feedback.map(item=><li key={item.id}>{item.correct?'صحيح':'الصوت الصحيح'} · <bdi lang="en">/{item.sound}/ · {item.example}</bdi></li>)}
  </ol></details>
  <button className="reading-audio" type="button" onClick={onExit}>العودة إلى الفيديو</button>
 </>;
 return <form className="reading-video-form" onSubmit={advance}>
  <h2>اختبار أصوات الحروف <bdi>{index+1} / {questions.length}</bdi></h2>
  <p>{question.prompt} {question.letter&&<strong lang="en" dir="ltr">{question.letter}</strong>}</p>
  {question.word&&<strong className="reading-video-exam-word" lang="en" dir="ltr">{question.word}</strong>}
  {question.audio&&<button className="reading-audio" type="button" aria-pressed={active===question.id}
   onClick={()=>playClip(question.audio!,question.id)}><Headphones size={17} aria-hidden="true"/> استمع</button>}
  <div className="reading-video-choices">
   {question.options.map((option,i)=>{
    const clip=option.audio;
    const key=`${question.id}-${i}`;
    return <div key={key}>
     {clip&&<button className="reading-audio" type="button" aria-pressed={active===key}
      onClick={()=>playClip(clip,key)}><Headphones size={16} aria-hidden="true"/> {option.label}</button>}
     <label><input name={question.id} type="radio" checked={selection===i}
      disabled={!heard[clip?key:question.id]} onChange={()=>setAnswers(previous=>({...previous,[question.id]:i}))}/>
      <bdi>{clip?`اختر ${option.label}`:option.label}</bdi>
     </label>
    </div>;
   })}
  </div>
  {(audioNotice||notice)&&<p role="alert">{audioNotice||notice}</p>}
  <div className="reading-video-actions">
   <button className="reading-primary" disabled={selection===undefined||busy}>{index===questions.length-1?'اعرض النتيجة':'السؤال التالي'}</button>
   {index>0&&<button className="reading-audio" type="button" onClick={()=>{stop();setIndex(index-1);}}>السابق</button>}
   <button className="reading-audio" type="button" onClick={()=>{stop();onExit();}}>العودة إلى الفيديو</button>
  </div>
 </form>;
}
