'use client';

import Link from 'next/link';
import {useEffect,useState,type FormEvent} from 'react';
import {Copy,Film,RefreshCw} from 'lucide-react';
import {displayWatchTime,videoChunkSize,videoDurationLimit,videoFileLimit,videoLetters,videoTypes,type VideoLesson,type WatchProgress} from '@/lib/reading-video';
import {videoPost,videoRequest} from '@/app/reading/videos/video-api';

const api='/api/teacher/reading-videos';
type StudentRow=WatchProgress&{name:string;alias:string|null};

function durationOf(source:string){
 return new Promise<number>((resolve,reject)=>{
  const media=document.createElement('video');
  const timer=window.setTimeout(()=>fail(),12_000);
  function dispose(){
   window.clearTimeout(timer);
   media.onloadedmetadata=null;
   media.onerror=null;
   media.removeAttribute('src');
   media.load();
  }
  function fail(){dispose();reject(new Error('تعذّر قراءة مدة الفيديو. تأكد من صحة الملف أو الرابط المباشر.'));}
  media.onloadedmetadata=()=>{
   const duration=Math.round(media.duration*1000);
   if(!Number.isFinite(duration)||duration<1000||duration>videoDurationLimit){fail();return;}
   dispose();
   resolve(duration);
  };
  media.onerror=fail;
  media.preload='metadata';
  media.src=source;
 });
}

async function uploadVideo(file:File,details:Record<string,unknown>,onProgress:(percent:number)=>void){
 const mime=/\.mp4$/i.test(file.name)?'video/mp4':/\.webm$/i.test(file.name)?'video/webm':file.type;
 if(!videoTypes.includes(mime as typeof videoTypes[number])||file.size<16||file.size>videoFileLimit){
  throw new Error('اختر فيديو MP4 أو WebM لا يتجاوز ٤٨ ميغابايت.');
 }
 const pending=await videoPost<{id:string;chunkSize:number}>(api,{...details,action:'begin',size:file.size,mime});
 try {
  if(pending.chunkSize!==videoChunkSize) throw new Error('أعد فتح الصفحة ثم ارفع الفيديو.');
  for(let offset=0,part=0;offset<file.size;offset+=videoChunkSize,part++){
   const piece=file.slice(offset,offset+videoChunkSize);
   const send=()=>videoRequest(`${api}?id=${pending.id}&part=${part}`,{method:'PUT',body:piece});
   try {await send();} catch {await send();}
   onProgress(Math.min(99,Math.floor((offset+piece.size)*100/file.size)));
  }
  await videoPost(api,{action:'finish',id:pending.id});
  onProgress(100);
  return pending.id;
 } catch(error){
  await videoPost(api,{action:'cancel',id:pending.id}).catch(()=>{});
  throw error;
 }
}

export default function TeacherVideoLessons(){
 const [lessons,setLessons]=useState<VideoLesson[]>([]);
 const [selected,setSelected]=useState('');
 const [rows,setRows]=useState<StudentRow[]>([]);
 const [title,setTitle]=useState('أصوات الحروف A–G');
 const [letters,setLetters]=useState<string[]>([...videoLetters]);
 const [mode,setMode]=useState<'file'|'link'>('file');
 const [file,setFile]=useState<File|null>(null);
 const [url,setUrl]=useState('');
 const [busy,setBusy]=useState(false);
 const [percent,setPercent]=useState(0);
 const [notice,setNotice]=useState('');
 const [error,setError]=useState('');
 const [refresh,setRefresh]=useState(0);
 const lesson=lessons.find(item=>item.id===selected);

 useEffect(()=>{
  const controller=new AbortController();
  videoRequest<{lessons:VideoLesson[]}>(api,{signal:controller.signal}).then(data=>setLessons(data.lessons))
   .catch(reason=>{if(!controller.signal.aborted)setError(reason.message);});
  return ()=>controller.abort();
 },[refresh]);

 useEffect(()=>{
  if(!selected) return;
  const controller=new AbortController();
  const load=()=>{
   void videoRequest<{rows:StudentRow[]}>(`${api}?id=${selected}`,{signal:controller.signal}).then(data=>setRows(data.rows))
    .catch(reason=>{if(!controller.signal.aborted)setError(reason.message);});
  };
  load();
  const timer=window.setInterval(load,15000);
  return ()=>{controller.abort();window.clearInterval(timer);};
 },[selected,refresh]);

 async function save(event:FormEvent<HTMLFormElement>){
  event.preventDefault();
  if(!letters.length){setError('اختر الحروف التي شرحتها.');return;}
  if(mode==='file'&&!file){setError('اختر ملف الفيديو.');return;}
  setBusy(true);setError('');setNotice('');setPercent(0);
  let objectUrl:string|undefined;
  try {
   if(mode==='link'){
    const address=new URL(url.trim());
    if(address.protocol!=='https:'||!(/\.(mp4|webm)$/i).test(address.pathname)){
     throw new Error('أدخل رابط HTTPS مباشرًا لملف MP4 أو WebM.');
    }
   } else if(file&&file.size>videoFileLimit) {
    throw new Error('حجم ملف الفيديو يتجاوز ٤٨ ميغابايت.');
   }
   if(mode==='file'&&file)objectUrl=URL.createObjectURL(file);
   const durationMs=await durationOf(objectUrl??url.trim());
   const details={title,letters:letters.join(''),durationMs};
   const id=mode==='link'
    ? (await videoPost<{id:string}>(api,{...details,action:'link',url:url.trim()})).id
    : await uploadVideo(file!,details,setPercent);
   setRows([]);
   setSelected(id);
   setRefresh(value=>value+1);
   setNotice('نُشر الدرس. يمكنك مشاركة رابطه مع الطلاب.');
  } catch(reason){setError((reason as Error).message);}
  finally{if(objectUrl)URL.revokeObjectURL(objectUrl);setBusy(false);}
 }

 async function toggle(item:VideoLesson){
  setBusy(true);setNotice('');setError('');
  try {
   await videoPost(api,{id:item.id,action:'publish',published:!item.published});
   setRefresh(value=>value+1);
  } catch(reason){setError((reason as Error).message);}
  finally{setBusy(false);}
 }

 async function copy(id:string){
  try {
   await navigator.clipboard.writeText(new URL(`/reading/videos?id=${id}`,window.location.href).href);
   setNotice('نُسخ رابط الدرس.');
  } catch {setError('تعذّر نسخ الرابط. افتح الدرس وانسخ عنوان الصفحة.');}
 }

 return <main className="reading-video-teacher">
  <div className="page-heading"><div><h1>دروس الفيديو واختبارات الأصوات</h1><p>انشر فيديو، وحدد الحروف التي شرحتها، وتابع المشاهدة والنتائج لكل درس.</p></div><Film size={40} aria-hidden="true"/></div>
  {error&&<p role="alert" className="teacher-notice">{error}</p>}
  {notice&&<p role="status" className="teacher-notice">{notice}</p>}
  <section className="reading-video-admin-card" aria-labelledby="new-video-title">
   <h2 id="new-video-title">نشر درس فيديو</h2>
   <form className="reading-video-form" onSubmit={save}>
    <label>عنوان الدرس <input required maxLength={100} value={title} onChange={e=>setTitle(e.target.value)}/></label>
    <fieldset>
     <legend>الحروف التي شرحتها</legend>
     <div className="reading-video-letter-options" dir="ltr">{videoLetters.map(letter=><label key={letter}>
      <input type="checkbox" checked={letters.includes(letter)} onChange={e=>setLetters(previous=>e.target.checked?[...previous,letter]:previous.filter(value=>value!==letter))}/>
      <span lang="en">{letter}</span>
     </label>)}</div>
    </fieldset>
    <p>٣ أسئلة لكل حرف · المجموع {letters.length*3} سؤالًا</p>
    <label>مصدر الفيديو <select value={mode} onChange={e=>setMode(e.target.value as typeof mode)}>
     <option value="file">رفع ملف فيديو</option><option value="link">رابط مباشر إلى ملف فيديو</option>
    </select></label>
    {mode==='file'?<label>ملف MP4 أو WebM حتى ٤٨ ميغابايت <input type="file" accept=".mp4,.webm,video/mp4,video/webm" onChange={e=>setFile(e.target.files?.[0]??null)}/></label>:
     <label>الرابط المباشر <input required type="url" value={url} onChange={e=>setUrl(e.target.value)} placeholder="https://…/lesson.mp4" dir="ltr"/></label>}
    <button className="primary" disabled={busy||!letters.length}>{busy?'جارٍ نشر الدرس…':'انشر الدرس'}</button>
    {busy&&percent>0&&<progress value={percent} max={100} aria-label="تقدم رفع الفيديو"/>}
   </form>
  </section>
  <section className="reading-video-admin-card" aria-labelledby="monitor-video-title">
   <h2 id="monitor-video-title">متابعة المشاهدة والنتائج</h2>
   {lessons.length?<div className="reading-video-actions">
    <label>اختر درسًا <select value={selected} onChange={e=>{setRows([]);setSelected(e.target.value);}}>
     <option value="">اختر درسًا</option>
     {lessons.map(item=><option key={item.id} value={item.id}>{item.title}{item.published?'':' · مخفي'}</option>)}
    </select></label>
    {lesson&&<>
     <button className="secondary compact" type="button" onClick={()=>setRefresh(value=>value+1)}><RefreshCw size={16}/> حدّث النتائج</button>
     {lesson.published&&<button className="secondary compact" type="button" onClick={()=>void copy(lesson.id)}><Copy size={16}/> انسخ رابط الدرس</button>}
     <button className="secondary compact" type="button" disabled={busy} onClick={()=>void toggle(lesson)}>{lesson.published?'أخفِ الدرس':'أعد نشر الدرس'}</button>
     {lesson.published&&<Link className="secondary compact" href={`/reading/videos?id=${lesson.id}`}>افتح الدرس</Link>}
    </>}
   </div>:<p>يظهر سجل المشاهدة هنا بعد نشر أول درس.</p>}
   {lesson&&(rows.length?<div className="reading-video-table" tabIndex={0} role="region" aria-label="جدول متابعة الدرس"><table>
    <thead><tr><th scope="col">اسم الطالب</th><th scope="col">المشاهدة</th><th scope="col">وقت المشاهدة المسجّل</th><th scope="col">أجزاء شُوهدت دون تجاوز</th><th scope="col">مرات التجاوز</th><th scope="col">أفضل نتيجة</th></tr></thead>
    <tbody>{rows.map((row,index)=><tr key={index}>
     <th scope="row">{row.name}{row.alias&&<small>{row.alias}</small>}</th>
     <td>{row.complete?'اكتملت':'قيد المشاهدة'}</td>
     <td><bdi>{displayWatchTime(row.watchedMs)}</bdi></td>
     <td><bdi>{displayWatchTime(row.coveredMs)} / {displayWatchTime(lesson.durationMs)}</bdi></td>
     <td>{row.skipped}</td>
     <td>{row.score===null?'لم يختبر':<bdi>{row.score} / {lesson.letters.length*3}</bdi>}</td>
    </tr>)}</tbody>
   </table></div>:<p>لم يبدأ أحد مشاهدة هذا الدرس بعد.</p>)}
  </section>
 </main>;
}
