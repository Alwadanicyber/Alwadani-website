'use client';

import {useEffect,useLayoutEffect,useRef,useState,type CSSProperties,type PointerEvent} from 'react';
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
 onPop:()=>void;
 onChoice:(index:number)=>Promise<boolean>;
 onContinue:()=>void;
};

type Grab={
 pointerId:number;
 holder:HTMLElement;
 offset:HTMLElement;
 startedAt:number;
 startX:number;
 startY:number;
 offsetX:number;
 offsetY:number;
 leftLimit:number;
 rightLimit:number;
 topLimit:number;
 bottomLimit:number;
 moved:boolean;
};

const holdMs=280;
const tapDistance=9;
const burstAngles=[0,30,60,90,120,150,180,210,240,270,300,330];
const transformOffset=(x:number,y:number)=>'translate3d('+x+'px,'+y+'px,0)';
const clamp=(value:number,min:number,max:number)=>Math.max(min,Math.min(max,value));

function releaseBalloon(holder:HTMLElement,offset:HTMLElement){
 offset.style.transition='';
 offset.style.transform='';
 holder.style.animationPlayState='';
 delete holder.dataset.held;
}

export default function WordBalloonQuestion({question,answer,busy,last,sound,onToggleSound,onPop,onChoice,onContinue}:Props){
 const [selection,setSelection]=useState<number|null>(null);
 const [landed,setLanded]=useState(false);
 const arena=useRef<HTMLDivElement>(null);
 const sky=useRef<HTMLDivElement>(null);
 const slot=useRef<HTMLSpanElement>(null);
 const falling=useRef<HTMLSpanElement>(null);
 const selectedButton=useRef<HTMLButtonElement|null>(null);
 const grab=useRef<Grab|null>(null);
 const feedbackButton=useRef<HTMLButtonElement>(null);
 const instruction=useRef<HTMLParagraphElement>(null);
 const [sentence,...hints]=question.prompt.split('\n');
 const clue=hints.join(' ').trim();
 const [before,after]=sentence.split('___');
 const dropping=Boolean(answer?.correct&&selection!==null);
 const inSlot=Boolean(answer&&(!dropping||landed));
 const advance=useRef(onContinue);

 useEffect(()=>{advance.current=onContinue;},[onContinue]);
 useEffect(()=>{
  const text=instruction.current;
  if(!text)return;
  text.focus({preventScroll:true});
  const {top,bottom}=text.getBoundingClientRect();
  if(top>window.innerHeight*.75||bottom<0)text.scrollIntoView({block:'start'});
 },[]);

 async function choose(index:number,button:HTMLButtonElement){
  if(busy||answer||selectedButton.current)return;
  const offset=button.parentElement;
  const holder=offset?.parentElement;
  if(!offset||!holder)return;
  holder.style.animationPlayState='paused';
  selectedButton.current=button;
  setSelection(index);
  onPop();
  if(!await onChoice(index)){
   selectedButton.current=null;
   setSelection(null);
   releaseBalloon(holder,offset);
  }
 }

 function beginGrab(event:PointerEvent<HTMLButtonElement>){
  if(!event.isPrimary||event.button!==0||busy||answer||grab.current||selectedButton.current)return;
  const button=event.currentTarget;
  const offset=button.parentElement;
  const holder=offset?.parentElement;
  if(!holder||!offset||!sky.current)return;

  holder.style.animationPlayState='paused';
  const room=sky.current.getBoundingClientRect();
  const rest=holder.getBoundingClientRect();
  const box=offset.getBoundingClientRect();
  const offsetX=box.left-rest.left;
  const offsetY=box.top-rest.top;
  offset.style.transition='none';
  offset.style.transform=transformOffset(offsetX,offsetY);
  holder.dataset.held='true';
  grab.current={
   pointerId:event.pointerId,holder,offset,startedAt:event.timeStamp,
   startX:event.clientX,startY:event.clientY,offsetX,offsetY,
   leftLimit:room.left+6-box.left,rightLimit:room.right-6-box.right,
   topLimit:room.top+6-box.top,bottomLimit:room.bottom-18-box.bottom,
   moved:false,
  };
  button.setPointerCapture(event.pointerId);
 }

 function dragBalloon(event:PointerEvent<HTMLButtonElement>){
  const active=grab.current;
  if(!active||active.pointerId!==event.pointerId)return;
  const dx=event.clientX-active.startX;
  const dy=event.clientY-active.startY;
  active.moved||=Math.hypot(dx,dy)>tapDistance;
  if(!active.moved||event.timeStamp-active.startedAt<holdMs)return;
  const x=active.offsetX+clamp(dx,active.leftLimit,active.rightLimit);
  const y=active.offsetY+clamp(dy,active.topLimit,active.bottomLimit);
  active.offset.style.transform=transformOffset(x,y);
 }

 function finishGrab(event:PointerEvent<HTMLButtonElement>,index:number,cancelled=false){
  const active=grab.current;
  if(!active||active.pointerId!==event.pointerId)return;
  grab.current=null;

  const distance=Math.hypot(event.clientX-active.startX,event.clientY-active.startY);
  if(!cancelled&&!active.moved&&distance<=tapDistance&&event.timeStamp-active.startedAt<holdMs){
   delete active.holder.dataset.held;
   void choose(index,event.currentTarget);
  }else{
   releaseBalloon(active.holder,active.offset);
  }
 }

 useLayoutEffect(()=>{
  const moving=falling.current,button=selectedButton.current,target=slot.current,container=arena.current;
  if(!dropping||!moving||!button||!target||!container)return;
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
   {transform:'translate(-50%, -50%) scale(.94)'},
   {transform:'translate(calc(-50% + '+dx+'px), calc(-50% + '+dy+'px)) scale(1)'},
  ],{duration:680,easing:'cubic-bezier(.46,.02,.73,.73)',delay:70,fill:'both'});
  motion.onfinish=()=>setLanded(true);
  return ()=>motion.cancel();
 },[dropping]);

 useEffect(()=>{
  if(answer&&!answer.correct&&selection!==null) feedbackButton.current?.focus({preventScroll:true});
 },[answer,selection]);

 useEffect(()=>{
  if(!dropping||!landed||last)return;
  const timer=window.setTimeout(()=>advance.current(),1450);
  return ()=>window.clearTimeout(timer);
 },[landed,last,dropping]);

 return <section className="al-balloon-game" aria-label="أكمل الجملة بالبالونات">
  <header className="al-balloon-heading">
   <p tabIndex={-1} ref={instruction}>انقر البالونة لاختيار الكلمة. اضغط مطولًا واسحبها لتحريكها.</p>
   <button type="button" className="secondary compact" aria-pressed={sound} onClick={onToggleSound}>
    {sound?<Volume2 size={17} aria-hidden="true"/>:<VolumeX size={17} aria-hidden="true"/>} صوت اللعبة
   </button>
  </header>
  <div ref={arena} className={'al-balloon-arena'+(answer?' is-answered':'')}>
   <div ref={sky} className="al-balloon-sky">
    <div className="al-balloon-options" role="group" aria-label="الكلمات على البالونات">
     {question.options.map((word,index)=>{
      const burst=index===selection;
      return <div className={'al-balloon-holder al-balloon-color-'+index+(burst?' is-popped':'')} key={word}>
       <div className="al-balloon-offset">
        <button className="al-balloon" type="button" disabled={busy||selection!==null||Boolean(answer)}
         onPointerDown={beginGrab}
         onPointerMove={dragBalloon}
         onPointerUp={event=>finishGrab(event,index)}
         onPointerCancel={event=>finishGrab(event,index,true)}
         onLostPointerCapture={event=>finishGrab(event,index,true)}
         onContextMenu={event=>event.preventDefault()}
         onClick={event=>{if(event.detail===0)void choose(index,event.currentTarget);}}>
         <span lang="en" dir="ltr">{word}</span>
         <i className="al-balloon-string" aria-hidden="true"/>
        </button>
        {burst&&<div className="al-pop" aria-hidden="true">{burstAngles.map(degrees=><i key={degrees} style={{'--angle':degrees+'deg'} as CSSProperties}/>)}</div>}
       </div>
      </div>;
     })}
    </div>
   </div>
   <div className="al-fill-card">
    <p className="al-cloze" dir="ltr" lang="en" aria-live="polite">
     {before}<span ref={slot} className={'al-slot'+(inSlot?' is-filled':'')}>{inSlot?answer?.answerText:<span className="sr-only">blank</span>}</span>{after}
    </p>
    {clue&&<p className="al-question-clue" dir="rtl" lang="ar"><LearningText text={clue}/></p>}
   </div>
   {dropping&&!landed&&<span ref={falling} className="al-falling-word" dir="ltr" lang="en" aria-hidden="true">{answer?.answerText}</span>}
  </div>
  {answer&&inSlot&&<div className={'al-balloon-feedback feedback '+(answer.correct?'success':'correction')} role="status">
   {answer.correct?<strong><CheckCircle2 size={20} aria-hidden="true"/> أحسنت! اكتملت الجملة.</strong>:<>
    <p>اخترت <bdi lang="en">{question.options[answer.choice]}</bdi>، والصحيح <strong><bdi lang="en">{answer.answerText}</bdi></strong>.</p>
    <p><LearningText text={answer.reason}/></p>
   </>}
   {last||!dropping||!answer.correct?
    <button ref={feedbackButton} type="button" className="primary" disabled={busy} onClick={onContinue}>
     {last?'اعرض نتيجتي':answer.correct?'الجملة التالية':'فهمت، تابع'}<ArrowLeft size={18} aria-hidden="true"/>
    </button>:<small>تظهر الجملة التالية تلقائيًا.</small>}
  </div>}
 </section>;
}
