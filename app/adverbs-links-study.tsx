'use client';

import Image from 'next/image';
import {ArrowLeft,Lightbulb,Volume2} from 'lucide-react';
import {adverbWords,causeAndResult,linkerWords} from '@/lib/adverbs-links-learning';
import type {Lesson} from '@/lib/course-types';
import LearningText from './learning-text';
import {useLearningAudio} from './learning-audio';

function ExampleText({sentence,word}:{sentence:string;word:string}){
 const index=sentence.toLowerCase().indexOf(word.toLowerCase());
 if(index<0||!word) return <>{sentence}</>;
 return <>{sentence.slice(0,index)}<mark>{sentence.slice(index,index+word.length)}</mark>{sentence.slice(index+word.length)}</>;
}

function ExampleLines({text}:{text:string}){
 return <div className="al-example-lines" dir="ltr" lang="en">
  {text.split(/\s+[·/]\s+|\n+/).map((line,index)=><p className="al-example" key={index}>{line}</p>)}
 </div>;
}

export function AdverbsLinksPrompt({text}:{text:string}){
 const [question,...instructions]=text.split('\n');
 const arabic=/\p{Script=Arabic}/u.test(question);
 const clue=instructions.join(' ').trim();
 return <span className="al-question-prompt">
  <span dir={arabic?'rtl':'ltr'} lang={arabic?'ar':'en'}>{arabic?<LearningText text={question}/>:question}</span>
  {clue&&<span className="al-question-clue" dir="rtl" lang="ar"><LearningText text={clue}/></span>}
 </span>;
}

export default function AdverbsLinksStudy({unit,station,busy,onPractice}:{unit:Lesson;station:number;busy:boolean;onPractice:()=>void}){
 const audio=useLearningAudio();
 const vocabulary=station===0,links=station===2,game=station===3;
 const examples=vocabulary?adverbWords:links?linkerWords:[];
 return <div className="al-study" dir="rtl" lang="ar">
  {vocabulary?<div className="al-opening">
   <div><h3>كيف يحدث الفعل؟</h3><p>{unit.intro}</p></div>
   <Image src="/lessons/adverbs-links.webp" alt="طالب يحمل كتبه بحذر، وزميل يركض في ساحة المدرسة." width={768} height={512} unoptimized/>
  </div>:<p className="al-intro"><LearningText text={unit.intro}/></p>}
  {(vocabulary||links)?<div className={'al-word-grid'+(links?' al-linker-grid':'')}>
   {unit.rules.map(([word,meaning,example])=>{
    const translation=examples.find(row=>row.example===example&&row.word===word)?.translation;
    return <article className="al-word-card" key={word}>
     <div className="al-word-heading">
      <h3 lang="en" dir="ltr">{word}</h3>
      <button type="button" className="word-speaker" onClick={()=>audio.pronounce(word+'. '+example)} aria-label={'استمع إلى '+word+' ومثاله'}><Volume2 size={19} aria-hidden="true"/></button>
     </div>
     <p>{meaning}</p>
     <div className="al-example" lang="en" dir="ltr"><ExampleText sentence={example} word={word}/></div>
     {translation&&<p className="al-translation">{translation}</p>}
    </article>;
   })}
  </div>:game?<div className="al-game-preview">
   <p><LearningText text={unit.rules[0]?.[1]||''}/></p>
   <p className="al-example" lang="en" dir="ltr">{unit.example}</p>
   <p>{unit.translation}</p>
  </div>:<>
   <p className="al-formula" dir="ltr" lang="en">{unit.formula}</p>
   <div className="al-rule-grid">{unit.rules.map(([title,description,example])=><article className="al-word-card" key={title}>
    <h3><LearningText text={title}/></h3>
    <p><LearningText text={description}/></p>
    <ExampleLines text={example}/>
   </article>)}</div>
  </>}
  {links&&<section className="al-contrast" aria-labelledby="adverbs-links-contrast-title">
   <h3 id="adverbs-links-contrast-title">أين نضع <bdi dir="ltr" lang="en">but</bdi>؟</h3>
   <p>نضع <bdi dir="ltr" lang="en">but</bdi> بين فكرتين متضادتين. الفكرة الأولى تذكر ما أستطيع فعله، والثانية تذكر ما لا أستطيع فعله.</p>
   <p className="al-example" dir="ltr" lang="en"><span>I can run,</span> <mark>but</mark> <span>I can’t swim.</span></p>
   <p className="al-translation">أستطيع الركض، لكنني لا أستطيع السباحة.</p>
  </section>}
  {links&&<section className="al-cause-result" aria-labelledby="adverbs-links-cause-title">
   <h3 id="adverbs-links-cause-title">أين السبب وأين النتيجة؟</h3>
   <div>{causeAndResult.map(pair=><article key={pair.word}>
    <span>{pair.clause}</span>
    <p className="al-example" dir="ltr" lang="en">{pair.before} <mark>{pair.word}</mark> <strong>{pair.after}</strong></p>
    <p className="al-translation">{pair.translation}</p>
   </article>)}</div>
  </section>}
  {unit.note&&<div className="al-lesson-tip"><Lightbulb size={22} aria-hidden="true"/><p><LearningText text={unit.note}/></p></div>}
  {(vocabulary||station===1)&&<article className="al-context-example">
   <ExampleLines text={unit.example}/>
   <p className="al-translation">{unit.translation}</p>
  </article>}
  {audio.audioNotice&&<p className="audio-notice" role="status">{audio.audioNotice}</p>}
  <div className="panel-footer"><button className="primary" type="button" disabled={busy} onClick={onPractice}>
   {game?'ابدأ لعبة البالونات':'جرّب أسئلة الاختيار'}<ArrowLeft size={18} aria-hidden="true"/>
  </button></div>
 </div>;
}
