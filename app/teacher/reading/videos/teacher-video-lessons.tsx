'use client';

import {useEffect,useState,type FormEvent} from 'react';
import {Copy,Film,RefreshCw,Trash2} from 'lucide-react';
import {AlertDialog,AlertDialogAction,AlertDialogCancel,AlertDialogContent,AlertDialogDescription,AlertDialogFooter,AlertDialogHeader,AlertDialogTitle,AlertDialogTrigger} from '@/components/ui/alert-dialog';
import {displayWatchTime,videoChunkSize,videoDurationLimit,videoFileLimit,videoLargeFileLimit,videoLessonName,videoLessonPresets,videoLetters,videoMultipartChunkSize,videoQuestionsPerLetter,videoTypes,type TeacherVideoLesson,type VideoLesson,type VideoUploadDraft,type WatchProgress} from '@/lib/reading-video';
import {videoPost,videoRequest} from '@/app/reading/videos/video-api';

const api='/api/teacher/reading-videos';
type StudentRow=WatchProgress&{name:string;alias:string|null};
const addedAt=new Intl.DateTimeFormat('ar-SA',{calendar:'gregory',dateStyle:'short',timeStyle:'medium',timeZone:'Asia/Riyadh'});

function lessonLabel(item:TeacherVideoLesson){
 return item.number?`${videoLessonName(item.number)} · ${item.title}`:item.title;
}

function lessonReference(item:TeacherVideoLesson,items:TeacherVideoLesson[]){
 const time=addedAt.format(item.createdAt);
 const duplicate=items.some(other=>other.id!==item.id&&other.title===item.title&&addedAt.format(other.createdAt)===time);
 return duplicate?`${time} · ${item.id.slice(0,8)}`:time;
}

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

function fileLimitLabel(bytes:number){
 return bytes>=1_000_000_000?`${bytes/1_000_000_000} جيجابايت`:`${bytes/1_000_000} ميغابايت`;
}

async function fileFingerprint(file:File){
 const sample=new Blob([
  JSON.stringify([file.name,file.size,file.lastModified]),
  file.slice(0,65_536),file.slice(Math.max(0,file.size-65_536)),
 ]);
 const hash=await crypto.subtle.digest('SHA-256',await sample.arrayBuffer());
 return Array.from(new Uint8Array(hash),byte=>byte.toString(16).padStart(2,'0')).join('');
}

async function uploadVideo(file:File,details:Record<string,unknown>,onProgress:(percent:number)=>void,resumeId?:string){
 const mime=/\.mp4$/i.test(file.name)?'video/mp4':/\.webm$/i.test(file.name)?'video/webm':file.type;
 if(!videoTypes.includes(mime as typeof videoTypes[number])||file.size<16||file.size>videoLargeFileLimit){
  throw new Error('اختر ملف فيديو MP4 أو WebM صالحًا.');
 }
 const large=file.size>videoFileLimit;
 const fingerprint=large?await fileFingerprint(file):undefined;
 const pending=await videoPost<{id:string;chunkSize:number;received:number}>(api,resumeId
  ?{action:'resume',id:resumeId,size:file.size,fingerprint}
  :{...details,action:'begin',fileName:file.name,size:file.size,mime,fingerprint});
 const expected=large?videoMultipartChunkSize:videoChunkSize;
 try {
  if(pending.chunkSize!==expected||!Number.isSafeInteger(pending.received)||pending.received<0||pending.received>file.size||
    (pending.received!==file.size&&pending.received%pending.chunkSize!==0)){
   throw new Error('أعد فتح الصفحة ثم استكمل الرفع.');
  }
  onProgress(Math.min(99,Math.floor(pending.received*100/file.size)));
  for(let offset=pending.received;offset<file.size;offset+=pending.chunkSize){
   const part=offset/pending.chunkSize;
   const piece=file.slice(offset,offset+pending.chunkSize);
   const send=()=>videoRequest(`${api}?id=${pending.id}&part=${part}`,{method:'PUT',body:piece});
   try {await send();}
   catch {
    await new Promise(resolve=>window.setTimeout(resolve,1200));
    await send();
   }
   onProgress(Math.min(99,Math.floor((offset+piece.size)*100/file.size)));
  }
  await videoPost(api,{action:'finish',id:pending.id});
  onProgress(100);
  return pending.id;
 } catch(error){
  if(!large) await videoPost(api,{action:'cancel',id:pending.id}).catch(()=>{});
  throw error;
 }
}

export default function TeacherVideoLessons(){
 const [lessons,setLessons]=useState<TeacherVideoLesson[]>([]);
 const [trash,setTrash]=useState<TeacherVideoLesson[]>([]);
 const [deleteTarget,setDeleteTarget]=useState<TeacherVideoLesson|null>(null);
 const [deleteError,setDeleteError]=useState('');
 const [drafts,setDrafts]=useState<VideoUploadDraft[]>([]);
 const [fileLimit,setFileLimit]=useState(videoFileLimit);
 const [resumeId,setResumeId]=useState('');
 const [resumeFile,setResumeFile]=useState<File|null>(null);
 const [selected,setSelected]=useState('');
 const [rows,setRows]=useState<StudentRow[]>([]);
 const [nextNumber,setNextNumber]=useState<number|null>(null);
 const [customTitle,setTitle]=useState<string|null>(null);
 const [customLetters,setLetters]=useState<string[]|null>(null);
 const [mode,setMode]=useState<'file'|'link'>('file');
 const [file,setFile]=useState<File|null>(null);
 const [url,setUrl]=useState('');
 const [busy,setBusy]=useState(false);
 const [percent,setPercent]=useState(0);
 const [notice,setNotice]=useState('');
 const [error,setError]=useState('');
 const [refresh,setRefresh]=useState(0);
 const lesson=lessons.find(item=>item.id===selected);
 const draft=drafts.find(item=>item.id===resumeId);
 const preset=nextNumber?videoLessonPresets[nextNumber-1]:undefined;
 const title=customTitle??preset?.title??'';
 const letters=customLetters??videoLetters.filter(letter=>preset?.letters.includes(letter));

 useEffect(()=>{
  const controller=new AbortController();
  videoRequest<{lessons:TeacherVideoLesson[];trash:TeacherVideoLesson[];nextNumber:number;fileLimit:number;drafts:VideoUploadDraft[]}>(api,{signal:controller.signal}).then(data=>{
   setLessons(data.lessons);setTrash(data.trash);setFileLimit(data.fileLimit??videoFileLimit);setDrafts(data.drafts??[]);
   setNextNumber(data.nextNumber);
  })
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

 function published(id:string){
  setNextNumber(null);
  setFile(null);
  setRows([]);
  setSelected(id);
  setResumeId('');
  setResumeFile(null);
  setRefresh(value=>value+1);
  setNotice('نُشر الدرس. يمكنك مشاركة رابطه مع الطلاب.');
 }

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
   } else if(file&&file.size>fileLimit) {
    throw new Error(`حجم الملف يتجاوز الحد المتاح حاليًا وهو ${fileLimitLabel(fileLimit)}.`);
   }
   if(mode==='file'&&file)objectUrl=URL.createObjectURL(file);
   const durationMs=await durationOf(objectUrl??url.trim());
   const details={title,letters:letters.join(''),durationMs};
   const id=mode==='link'
    ? (await videoPost<{id:string}>(api,{...details,action:'link',url:url.trim()})).id
    : await uploadVideo(file!,details,setPercent);
   setTitle(null);setLetters(null);setUrl('');
   published(id);
  } catch(reason){
   setError((reason as Error).message);
   setRefresh(value=>value+1);
  } finally{if(objectUrl)URL.revokeObjectURL(objectUrl);setBusy(false);}
 }

 async function resume(event:FormEvent<HTMLFormElement>){
  event.preventDefault();
  if(!draft||!resumeFile)return;
  setBusy(true);setError('');setNotice('');setPercent(0);
  try {published(await uploadVideo(resumeFile,{},setPercent,draft.id));}
  catch(reason){setError((reason as Error).message);setRefresh(value=>value+1);}
  finally{setBusy(false);}
 }

 async function toggle(item:VideoLesson){
  setBusy(true);setNotice('');setError('');
  try {
   await videoPost(api,{id:item.id,action:'publish',published:!item.published});
   setRefresh(value=>value+1);
  } catch(reason){setError((reason as Error).message);}
  finally{setBusy(false);}
 }

 async function deleteLesson(){
  if(!deleteTarget) return;
  setBusy(true);setDeleteError('');setError('');setNotice('');
  try {
   const {id}=deleteTarget;
   await videoPost(api,{id,action:'delete'});
   setLessons(previous=>previous.filter(item=>item.id!==id));
   setSelected('');setRows([]);setDeleteTarget(null);
   setRefresh(value=>value+1);
   setNotice('نُقل الدرس إلى المحذوفات. يمكنك استعادته من أسفل الصفحة.');
  } catch(reason){setDeleteError((reason as Error).message);}
  finally{setBusy(false);}
 }

 async function restoreLesson(id:string){
  setBusy(true);setError('');setNotice('');
  try {
   await videoPost(api,{id,action:'restore'});
   setTrash(previous=>previous.filter(item=>item.id!==id));
   setRows([]);setSelected(id);
   setRefresh(value=>value+1);
   setNotice('تمت استعادة الدرس كدرس مخفي. اضغط «أعد نشر الدرس» حين يكون جاهزًا للطلاب.');
  } catch(reason){setError((reason as Error).message);}
  finally{setBusy(false);}
 }

 async function copy(id:string){
  try {
   await navigator.clipboard.writeText(new URL(`/reading/videos?id=${id}`,window.location.href).href);
   setNotice('نُسخ رابط الدرس.');
  } catch {setError('تعذّر نسخ الرابط. افتح الدرس وانسخ عنوان الصفحة.');}
 }

 return <AlertDialog open={deleteTarget!==null} onOpenChange={open=>{if(!open&&!busy)setDeleteTarget(null);}}>
 <main className="reading-video-teacher">
  <div className="page-heading"><div><h1>دروس الفيديو واختبارات الأصوات</h1><p>انشر فيديو، وحدد الحروف التي شرحتها، وتابع المشاهدة والنتائج لكل درس.</p></div><Film size={40} aria-hidden="true"/></div>
  <div className="course-card-actions">
   <a className="secondary" href="/teacher/reading/course">افتح دورة القراءة الكاملة للشرح</a>
  </div>
  {error&&<p role="alert" className="teacher-notice">{error}</p>}
  {notice&&<p role="status" className="teacher-notice">{notice}</p>}
  <section className="reading-video-admin-card" aria-labelledby="new-video-title">
   <h2 id="new-video-title">{nextNumber?videoLessonName(nextNumber):'نشر درس فيديو'}</h2>
   {nextNumber===2&&<div><a className="secondary compact" href="/teacher/reading/course#letters-h-m">افتح شرح الحروف <bdi lang="en">H–M</bdi></a></div>}
   <form className="reading-video-form" onSubmit={save}>
    <label>عنوان الدرس <input required maxLength={100} value={title} onChange={e=>setTitle(e.target.value)}/></label>
    <fieldset>
     <legend>الحروف التي شرحتها</legend>
     <div className="reading-video-letter-options" dir="ltr">{videoLetters.map(letter=><label key={letter}>
      <input type="checkbox" checked={letters.includes(letter)} onChange={e=>setLetters(e.target.checked?[...letters,letter]:letters.filter(value=>value!==letter))}/>
      <span lang="en">{letter}</span>
     </label>)}</div>
    </fieldset>
    <p>٤ أسئلة لكل حرف · المجموع {letters.length*videoQuestionsPerLetter} سؤالًا</p>
    <label>مصدر الفيديو <select value={mode} onChange={e=>{setMode(e.target.value as typeof mode);setFile(null);}}>
     <option value="file">رفع ملف فيديو</option><option value="link">رابط مباشر إلى ملف فيديو</option>
    </select></label>
    {mode==='file'?<label>ملف MP4 أو WebM حتى {fileLimitLabel(fileLimit)} <input key={nextNumber} type="file" accept=".mp4,.webm,video/mp4,video/webm" onChange={e=>setFile(e.target.files?.[0]??null)}/></label>:
     <label>الرابط المباشر <input required type="url" value={url} onChange={e=>setUrl(e.target.value)} placeholder="https://…/lesson.mp4" dir="ltr"/></label>}
    <button className="primary" disabled={busy||!nextNumber||!letters.length}>{busy?'جارٍ نشر الدرس…':'انشر الدرس'}</button>
    {busy&&percent>0&&<progress value={percent} max={100} aria-label="تقدم رفع الفيديو"/>}
   </form>
  </section>
  {drafts.length>0&&<section className="reading-video-admin-card" aria-labelledby="resume-video-title">
   <h2 id="resume-video-title">استكمال رفع فيديو</h2>
   <form className="reading-video-form" onSubmit={resume}>
    <label>اختر عملية الرفع <select value={resumeId} onChange={e=>{setResumeId(e.target.value);setResumeFile(null);}}>
     <option value="">اختر الفيديو</option>
     {drafts.map(item=><option key={item.id} value={item.id}>{item.title} · {Math.floor(item.received*100/item.fileSize)}%</option>)}
    </select></label>
    {draft&&<label>اختر ملف الفيديو نفسه · <bdi>{draft.fileName}</bdi>
     <input key={draft.id} required type="file" accept=".mp4,.webm,video/mp4,video/webm" onChange={e=>setResumeFile(e.target.files?.[0]??null)}/>
    </label>}
    <button className="primary" disabled={busy||!draft||!resumeFile}>{busy?'جارٍ رفع الفيديو…':'استكمل الرفع'}</button>
    {busy&&percent>0&&draft&&<progress value={percent} max={100} aria-label="تقدم استكمال الفيديو"/>}
   </form>
  </section>}
  <section className="reading-video-admin-card" aria-labelledby="monitor-video-title">
   <h2 id="monitor-video-title">إدارة الدروس ومتابعة النتائج</h2>
   {lessons.length?<div className="reading-video-actions">
    <label>اختر درسًا <select value={selected} disabled={busy} onChange={e=>{setRows([]);setSelected(e.target.value);}}>
     <option value="">اختر درسًا</option>
     {lessons.map(item=><option key={item.id} value={item.id}>{lessonLabel(item)} · {lessonReference(item,lessons)}{item.published?'':' · مخفي'}</option>)}
    </select></label>
    {lesson&&<>
     <button className="secondary compact" type="button" onClick={()=>setRefresh(value=>value+1)}><RefreshCw size={16}/> حدّث النتائج</button>
     {lesson.published&&<button className="secondary compact" type="button" onClick={()=>void copy(lesson.id)}><Copy size={16}/> انسخ رابط الدرس</button>}
     <button className="secondary compact" type="button" disabled={busy} onClick={()=>void toggle(lesson)}>{lesson.published?'أخفِ الدرس':'أعد نشر الدرس'}</button>
     {lesson.published&&<a className="secondary compact" href={`/reading/videos?id=${lesson.id}`}>افتح الدرس</a>}
     <AlertDialogTrigger asChild>
      <button className="secondary compact danger" type="button" disabled={busy} onClick={()=>{setDeleteError('');setDeleteTarget(lesson);}}>
       <Trash2 size={16} aria-hidden="true"/> حذف الدرس
      </button>
     </AlertDialogTrigger>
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
     <td>{row.score===null?'لم يختبر':<bdi>{row.score} / {row.scoreTotal}</bdi>}</td>
    </tr>)}</tbody>
   </table></div>:<p>لم يبدأ أحد مشاهدة هذا الدرس بعد.</p>)}
   {trash.length>0&&<details className="reading-video-trash">
    <summary>الدروس المحذوفة</summary>
    <ul>{trash.map(item=><li key={item.id}>
     <div><strong>{lessonLabel(item)}</strong><small>أُضيف في {lessonReference(item,trash)}</small></div>
     <button className="secondary compact" type="button" disabled={busy} onClick={()=>void restoreLesson(item.id)}>استعادة الدرس</button>
    </li>)}</ul>
   </details>}
  </section>
 </main>
 <AlertDialogContent className="delete-course-dialog" dir="rtl">
  <AlertDialogHeader>
   <AlertDialogTitle>حذف «{deleteTarget&&lessonLabel(deleteTarget)}»؟</AlertDialogTitle>
   <AlertDialogDescription>
    {deleteTarget&&<>أُضيف في {lessonReference(deleteTarget,lessons)}. </>}
    سيختفي الدرس عن الطلاب، ويمكنك استعادته من المحذوفات مع سجل المشاهدة والنتائج.
   </AlertDialogDescription>
  </AlertDialogHeader>
  {deleteError&&<p role="alert" className="delete-course-error">{deleteError}</p>}
  <AlertDialogFooter>
   <AlertDialogCancel disabled={busy}>إلغاء</AlertDialogCancel>
   <AlertDialogAction variant="destructive" disabled={busy} onClick={event=>{event.preventDefault();void deleteLesson();}}>
    {busy?'جارٍ الحذف…':'حذف الدرس'}
   </AlertDialogAction>
  </AlertDialogFooter>
 </AlertDialogContent>
 </AlertDialog>;
}
