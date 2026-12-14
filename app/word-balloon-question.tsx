'use client';

import {useEffect,useLayoutEffect,useRef,useState,type CSSProperties} from 'react';
import {ArrowLeft,CheckCircle2,Volume2,VolumeX} from 'lucide-react';
import type {PublicCourse} from '@/lib/course-types';
import LearningText from './learning-text';

type Props={
 question:PublicCourse['questions'][number];
 answer?:{choice:number;correct:number;reason:string;answerText:string};
 busy:boolean;
 last:boolean;
 sound:boolean;
 onToggleSound:()=>void;
 onChoice:(index:number)=>Promise<boolean>;
 onContinue:()=>void;
};

const burstAngles=[0,45,90,135,180,225,270,315];

export default function WordBalloonQuestion({question,answer,busy,last,sound,onToggleSound,onChoice,onContinue}:Props){
 const [selection,setSelection]=useState<number|null>(null);
 const [landed,setLanded]=useState(false);
 const arena=useRef<HTMLDivElement>(null);
 const slot=useRef<HTMLSpanElement>(null);
 const falling=useRef<HTMLSpanElement>(null);
 const clicked=useRef<HTMLButtonElement|null>(null);
 const feedbackButton=useRef<HTMLButtonElement>(null);
 const instruction=useRef<HTMLParagraphElement>(null);
 const [sentence,clue]=question.prompt.split('\n');
 const [before,after]=sentence.split('___');
 const popped=Boolean(answer?.correct&&selection!==null);
 const inSlot=Boolean(answer&&(!popped||landed));
 const advance=useRef(onContinue);
 useEffect(()=>{advance.current=onContinue;},[onContinue]);
 useEffect(()=>{instruction.current?.focus({preventScroll:true});},[]);

 async function choose(index:number,button:HTMLButtonElement){
  if(busy||answer||clicked.current) return;
  clicked.current=button;
  setSelection(index);
  if(!await onChoice(index)){
   clicked.current=null;
   setSelection(null);
  }
 }

 useLayoutEffect(()=>{
  const moving=falling.current,button=clicked.current,target=slot.current,container=arena.current;
  if(!popped||!moving||!button||!target||!container) return;
  if(window.matchMedia('(prefers-reduced-motion: reduce)').matches||!moving.animate){
   setLanded(true);
   return;
  }
  const origin=container.getBoundingClientRect(),start=button.getBoundingClientRect(),end=target.getBoundingClientRect();
  const x=start.left+start.width/2,y=start.top+start.height/2;
  moving.style.left=(x-origin.left)+'px';
  moving.style.top=(y-origin.top)+'px';
  moving.style.visibility='visible';
  const dx=end.left+end.width/2-x,dy=end.top+end.height/2-y;
  const motion=moving.animate([
   {transform:'translate(-50%, -50%) scale(.94)',offset:0},
   {transform:'translate(calc(-50% + '+dx+'px), calc(-50% + '+dy+'px)) scale(1)',offset:1},
  ],{duration:650,easing:'cubic-bezier(.35, .08, .45, 1)',delay:100,fill:'both'});
  motion.onfinish=()=>setLanded(true);
  return ()=>motion.cancel();
 },[popped]);

 useEffect(()=>{
  if(answer&&!answer.correct&&selection!==null) feedbackButton.current?.focus({preventScroll:true});
 },[answer,selection]);

 useEffect(()=>{
  if(!popped||!landed||last) return;
  const timer=window.setTimeout(()=>advance.current(),1450);
  return ()=>window.clearTimeout(timer);
 },[landed,last,popped]);

 return <section className="al-balloon-game" aria-label="أكمل الجملة بالبالونات">
  <header className="al-balloon-heading">
   <p tabIndex={-1} ref={instruction}>اقرأ الجملة، ثم اضغط بالونة الكلمة المناسبة.</p>
   <button type="button" className="secondary compact" aria-pressed={sound} onClick={onToggleSound}>
    {sound?<Volume2 size={17} aria-hidden="true"/>:<VolumeX size={17} aria-hidden="true"/>} صوت اللعبة
   </button>
  </header>
  <div ref={arena} className="al-balloon-arena">
   <div className="al-balloon-sky">
    <div className="al-balloon-options" role="group" aria-label="الكلمات على البالونات">
     {question.options.map((word,index)=>{
      const burst=popped&&index===selection;
      return <div className={'al-balloon-holder al-balloon-color-'+index+(burst?' is-popped':'')} key={word}>
       <button className="al-balloon" type="button" disabled={busy||Boolean(answer)} onClick={event=>void choose(index,event.currentTarget)}>
        <span lang="en" dir="ltr">{word}</span>
       </button>
       {burst&&<div className="al-pop" aria-hidden="true">{burstAngles.map(degrees=><i key={degrees} style={{'--angle':degrees+'deg'} as CSSProperties}/>)}</div>}
      </div>;
     })}
    </div>
   </div>
   <div className="al-fill-card">
    <p className="al-cloze" dir="ltr" lang="en" aria-live="polite">
     {before}<span ref={slot} className={'al-slot'+(inSlot?' is-filled':'')}>{inSlot?answer?.answerText:<span className="sr-only">blank</span>}</span>{after}
    </p>
    {clue&&<p className="al-clue">{clue}</p>}
   </div>
   {popped&&!landed&&<span ref={falling} className="al-falling-word" dir="ltr" lang="en" aria-hidden="true">{answer?.answerText}</span>}
  </div>
  {answer&&inSlot&&<div className={'al-balloon-feedback feedback '+(answer.correct?'success':'correction')} role="status">
   {answer.correct?<strong><CheckCircle2 size={20} aria-hidden="true"/> أحسنت! اكتملت الجملة.</strong>:<>
    <p>اخترت <bdi lang="en">{question.options[answer.choice]}</bdi>، والصحيح <strong><bdi lang="en">{answer.answerText}</bdi></strong>.</p>
    <p><LearningText text={answer.reason}/></p>
   </>}
   {last||!popped||!answer.correct?
    <button ref={feedbackButton} type="button" className="primary" disabled={busy} onClick={onContinue}>
     {last?'اعرض نتيجتي':answer.correct?'الجملة التالية':'فهمت، تابع'}<ArrowLeft size={18} aria-hidden="true"/>
    </button>:<small>تظهر الجملة التالية تلقائيًا.</small>}
  </div>}
 </section>;
}
