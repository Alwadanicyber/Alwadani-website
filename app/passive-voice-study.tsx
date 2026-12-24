'use client';

import {useId,useRef,useState,type FormEvent,type ReactNode} from 'react';
import {ArrowLeft,CheckCircle2,Lightbulb} from 'lucide-react';
import type {Lesson,PublicCourse} from '@/lib/course-types';
import {objectExample,objectPronouns,passiveTenses,passiveVerbForms,placeExample,PASSIVE_WRITING_MAX_LENGTH} from '@/lib/passive-voice-learning';
import LearningText from './learning-text';

function EnglishExamples({text}:{text:string}){
 return <div className="pv-examples" dir="ltr" lang="en">
  {text.split('\n').map((line,index)=><p key={index}>{line}</p>)}
 </div>;
}

export function PassiveVoicePrompt({text}:{text:string}){
 return <span className="pv-prompt">
  {text.split('\n').filter(Boolean).map((line,index)=>{
   const arabic=/\p{Script=Arabic}/u.test(line);
   return <span key={index} className={arabic?'pv-prompt-hint':'pv-prompt-english'} dir={arabic?'rtl':'ltr'} lang={arabic?'ar':'en'}>
    {arabic?<LearningText text={line}/>:line}
   </span>;
  })}
 </span>;
}

type WriteAnswer={response?:string;correct:number;answerText:string;reason:string};

export function PassiveVoiceWriteQuestion({question,answer,busy,last,onSubmit,onContinue}:{
 question:PublicCourse['questions'][number];
 answer?:WriteAnswer;
 busy:boolean;
 last:boolean;
 onSubmit:(text:string)=>Promise<void>;
 onContinue:()=>void;
}){
 const [text,setText]=useState('');
 const pending=useRef(false);
 const valid=/[A-Za-z]/.test(text);
 const fieldId='sentence-write-'+question.id;

 async function submit(event:FormEvent<HTMLFormElement>){
  event.preventDefault();
  if(busy||answer||pending.current||!valid)return;
  pending.current=true;
  try{await onSubmit(text.trim());}finally{pending.current=false;}
 }

 return <section className="pv-write-question" aria-label="تمرين التحويل الكتابي">
  <div className="pv-write-source"><PassiveVoicePrompt text={question.prompt}/></div>
  <form onSubmit={submit} aria-busy={busy}>
   <label htmlFor={fieldId}>اكتب الجملة المحوّلة كاملة بالإنجليزية</label>
   <p id={fieldId+'-hint'} className="pv-write-hint">يُصحّح التحويل بحسب تركيب الجملة ومعناها، مع تجاهل اختلاف الترقيم.</p>
   <textarea id={fieldId} aria-describedby={fieldId+'-hint'} dir="ltr" lang="en" rows={2} value={answer?.response??text}
    onChange={event=>setText(event.target.value)} readOnly={busy||!!answer}
    maxLength={PASSIVE_WRITING_MAX_LENGTH} autoComplete="off" autoCorrect="off" spellCheck={false}
    placeholder="Write the complete sentence." required/>
   {!answer&&<button type="submit" className="primary" disabled={busy||!valid}>
    <CheckCircle2 size={18} aria-hidden="true"/> {busy?'جارٍ التصحيح…':'تحقق من التحويل'}
   </button>}
  </form>
  {answer&&<div className={'feedback '+(answer.correct?'success':'correction')} role="status">
   <strong>{answer.correct?'التحويل صحيح':'راجع التحويل'}</strong>
   <p className="pv-answer-label">صيغة نموذجية</p>
   <p className="pv-model-sentence" dir="ltr" lang="en">{answer.answerText}</p>
   <p><LearningText text={answer.reason}/></p>
  </div>}
  {answer&&<button type="button" className="primary pv-write-next" disabled={busy} onClick={onContinue}>
   {last?'عرض شهادة الإتمام':'الجملة التالية'} <ArrowLeft size={18} aria-hidden="true"/>
  </button>}
 </section>;
}

function ObjectGuide({parts,title,children}:{parts:typeof objectExample;title:string;children?:ReactNode}){
 const [selected,setSelected]=useState(2);
 const headingId=useId();
 return <section className="pv-workbench" aria-labelledby={headingId}>
  <h3 id={headingId}>{title}</h3>
  <div className="pv-role-row" dir="ltr" role="group" aria-label="أجزاء الجملة">
   {parts.map((item,index)=><button key={item.role} type="button" className="pv-role"
    aria-pressed={selected===index} onClick={()=>setSelected(index)}>
    <span lang="en">{item.part}</span><small dir="rtl" lang="ar">{item.role}</small>
   </button>)}
  </div>
  <p className="pv-role-feedback" aria-live="polite"><LearningText text={parts[selected].explanation}/></p>
  {children}
 </section>;
}

function PlaceGuide(){
 return <ObjectGuide parts={placeExample} title="عبارة المكان في المضارع التام">
  <p><strong>الجملتان صحيحتان.</strong> المعنى في الحالتين هو «أُجريت تغييرات كثيرة في مدينتنا».</p>
  <div className="pv-rule-grid pv-place-variants">
   <div className="pv-pair">
    <span>المكان في نهاية الجملة</span>
    <p dir="ltr" lang="en"><mark>Many changes</mark> <strong>have been made</strong> in our city.</p>
   </div>
   <div className="pv-pair">
    <span>المكان في بداية الجملة</span>
    <p dir="ltr" lang="en">In our city, <mark>many changes</mark> <strong>have been made</strong>.</p>
   </div>
  </div>
  <p><LearningText text="لاحظ الفاصلة بعد in our city في الصيغة الثانية. في الصيغتين، many changes هي الفاعل النحوي، ولذلك نستعمل have been made."/></p>
 </ObjectGuide>;
}

function TenseGuide(){
 const [tense,setTense]=useState<number>(0);
 const [plural,setPlural]=useState(false);
 const pattern=passiveTenses[tense];
 const object=plural?'the reports':'the report';
 const head=plural?'The reports':'The report';
 return <section className="pv-workbench" aria-labelledby="pv-tense-guide">
  <h3 id="pv-tense-guide">جرّب تغيير الزمن والمفعول به</h3>
  <div className="pv-controls" role="group" aria-label="اختر الزمن">
   {passiveTenses.map((option,index)=><button key={option.id} className="pv-toggle" type="button"
    aria-pressed={tense===index} onClick={()=>setTense(index)}>
    {option.label}<small dir="ltr" lang="en">{option.english}</small>
   </button>)}
  </div>
  <div className="pv-controls pv-number" role="group" aria-label="عدد المفعول به">
   <button className="pv-toggle" type="button" aria-pressed={!plural} onClick={()=>setPlural(false)}>مفعول مفرد</button>
   <button className="pv-toggle" type="button" aria-pressed={plural} onClick={()=>setPlural(true)}>مفعول جمع</button>
  </div>
  <div className="pv-tense-result" aria-live="polite">
   <p><LearningText text={pattern.signal}/></p>
   <div className="pv-pair"><span>المبني للمعلوم</span>
    <p dir="ltr" lang="en">The inspector <strong>{pattern.verb}</strong> <mark>{object}</mark>{pattern.time}</p>
   </div>
   <div className="pv-pair"><span>المبني للمجهول</span>
    <p dir="ltr" lang="en"><mark>{head}</mark> <strong>{plural?pattern.plural:pattern.singular}</strong> checked{pattern.time}</p>
   </div>
  </div>
 </section>;
}

function AgreementTable(){
 return <div className="pv-table-wrap">
  <table className="pv-table">
   <caption>صيغة المساعد حسب الزمن والفاعل الجديد</caption>
   <thead><tr><th scope="col">الزمن</th><th scope="col" dir="ltr" lang="en">I</th>
    <th scope="col" lang="en" dir="ltr">he / she / it</th><th scope="col" lang="en" dir="ltr">you / we / they</th></tr></thead>
   <tbody>{passiveTenses.map(pattern=><tr key={pattern.id}><th scope="row">{pattern.label}</th>
    {pattern.agreement.map((form,index)=><td key={index} dir="ltr" lang="en">{form}</td>)}
   </tr>)}</tbody>
  </table>
 </div>;
}

function VerbTable(){
 return <div className="pv-table-wrap">
  <table className="pv-table">
   <caption>تصريفات أفعال ستحتاج إليها في التحويل</caption>
   <thead><tr><th scope="col">الأساس <bdi lang="en">V1</bdi></th>
    <th scope="col">الماضي <bdi lang="en">V2</bdi></th><th scope="col">التصريف الثالث <bdi lang="en">V3</bdi></th></tr></thead>
   <tbody>{passiveVerbForms.map(forms=><tr key={forms[0]}>
    <th scope="row" dir="ltr" lang="en">{forms[0]}</th>
    <td dir="ltr" lang="en">{forms[1]}</td>
    <td dir="ltr" lang="en"><strong>{forms[2]}</strong></td>
   </tr>)}</tbody>
  </table>
 </div>;
}

export default function PassiveVoiceStudy({unit,station,busy,onPractice}:{unit:Lesson;station:number;busy:boolean;onPractice:()=>void}){
 const example=<div className="pv-rule pv-example-summary">
  <EnglishExamples text={unit.example}/>
  <p>{unit.translation}</p>
 </div>;
 return <div className="pv-study" dir="rtl" lang="ar">
  <p className="pv-intro"><LearningText text={unit.intro}/></p>
  <p className="pv-formula" dir="ltr" lang="en">{unit.formula}</p>
  {station===0&&<><ObjectGuide parts={objectExample} title="اضغط كل جزء لتعرف وظيفته"/>{example}</>}
  {station===1&&<><TenseGuide/><AgreementTable/></>}
  <div className="pv-rule-grid">{unit.rules.map(([title,description,example],index)=><article key={index} className="pv-rule">
   <h3><LearningText text={title}/></h3>
   <p><LearningText text={description}/></p>
   <EnglishExamples text={example}/>
  </article>)}</div>
  {station===0&&<section className="pv-workbench">
   <h3>من ضمير المفعول إلى ضمير الفاعل</h3>
   <ul className="pv-pronouns" dir="ltr" lang="en">
    {objectPronouns.map(([object,subject])=><li key={object}>{object} → <strong>{subject}</strong></li>)}
   </ul>
  </section>}
  {station===2&&<><VerbTable/><PlaceGuide/></>}
  <aside className="pv-tip"><Lightbulb size={20} aria-hidden="true"/><p><LearningText text={unit.note}/></p></aside>
  {station!==0&&example}
  <div className="panel-footer"><button type="button" className="primary" disabled={busy} onClick={onPractice}>
   {station===4?'ابدأ التحويل الكتابي':'جرّب أسئلة المحطة'} <ArrowLeft size={18} aria-hidden="true"/>
  </button></div>
 </div>;
}
