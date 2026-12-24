import type {QuizQuestion} from './course-types';
import {normalizePassiveWriting} from './passive-voice-learning';

type Words=readonly string[];
type Role='subject'|'auxiliary'|'verb'|'object'|'modifier'|'agent';
type Part={role:Role;words:Words};
export type PassiveWritingGrammar={
 subject:Words;
 auxiliary?:string;
 verb:Words;
 object?:Words;
 question?:boolean;
 modifier?:{words:Words;label:'الوقت'|'المكان'};
 agent?:{words:Words;required?:boolean};
};
type Grade={correct:boolean;reason:string};

const escapePattern=(value:string)=>value.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');

function clauseLayouts(grammar:PassiveWritingGrammar):Part[][]{
 const subject:Part={role:'subject',words:grammar.subject};
 const auxiliary:Part[]=grammar.auxiliary?[{role:'auxiliary',words:[grammar.auxiliary]}]:[];
 const verb:Part={role:'verb',words:grammar.verb};
 const object:Part[]=grammar.object?[{role:'object',words:grammar.object}]:[];
 const core=grammar.question?[...auxiliary,subject,verb,...object]:[subject,...auxiliary,verb,...object];
 const agents:Part[][]=grammar.agent
  ?[[{role:'agent',words:grammar.agent.words}],...(grammar.agent.required?[]:[[]])]
  :[[]];
 if(!grammar.modifier)return agents.map(agent=>[...core,...agent]);

 const modifier:Part={role:'modifier',words:grammar.modifier.words};
 return agents.flatMap(agent=>[
  [...core,modifier,...agent],
  [modifier,...core,...agent],
  ...(agent.length?[[...core,...agent,modifier]]:[]),
 ]);
}

function pattern(parts:Part[],replace?:Part){
 const sequence=parts.map(part=>part===replace
  ?'(.+)'
  :'(?:'+part.words.map(word=>escapePattern(normalizePassiveWriting(word))).join('|')+')');
 return new RegExp('^'+sequence.join(' ')+'$');
}

const diagnosedRoles:Role[]=['agent','auxiliary','verb','subject','object','modifier'];

// Find one changed or missing part when the rest of the sentence is valid.
function mismatch(sentence:string,layouts:Part[][]){
 for(const role of diagnosedRoles){
  for(const parts of layouts){
   const part=parts.find(candidate=>candidate.role===role);
   if(!part)continue;
   const repaired=pattern(parts,part).exec(sentence);
   if(repaired||pattern(parts.filter(candidate=>candidate!==part)).test(sentence)){
    return {role,expected:part.words[0],written:repaired?.[1]};
   }
  }
 }
 return null;
}

function writingFeedback(sentence:string,grammar:PassiveWritingGrammar,layouts:Part[][],reason:string){
 const difference=mismatch(sentence,layouts);
 if(difference){
  const {role,expected,written}=difference;
  if(role==='agent'){
   if(written?.startsWith('by '))return 'تركيب التحويل صحيح. راجع اسم من قام بالفعل. استخدم '+expected+' لتحافظ على الاسم الوارد في السؤال.';
   return 'المطلوب ذكر من قام بالفعل في هذه الجملة. أضف '+expected+'.';
  }
  if(role==='auxiliary')return 'راجع الفعل المساعد. الصيغة المناسبة هنا هي '+expected+'. '+reason;
  if(role==='verb')return 'راجع صيغة الفعل الرئيسي. الصيغة المطلوبة هنا هي '+expected+'. '+reason;
  if(role==='subject')return 'ابدأ الجملة بالفاعل المناسب للتحويل. الفاعل هنا هو '+expected+'.';
  if(role==='object')return 'أبقِ المفعول به الوارد في الجملة بعد التحويل. المفعول به هنا هو '+expected+'.';
  return 'احتفظ بعبارة '+(grammar.modifier?.label??'الوقت أو المكان')+' الواردة في الجملة. العبارة هي '+expected+'.';
 }

 if(grammar.question&&grammar.auxiliary){
  const aux=normalizePassiveWriting(grammar.auxiliary);
  for(const subject of grammar.subject.map(normalizePassiveWriting)){
   const statement=subject+' '+aux+' ';
   if(sentence.startsWith(statement)&&layouts.some(parts=>pattern(parts).test(aux+' '+subject+' '+sentence.slice(statement.length)))){
    return 'في السؤال نقدّم الفعل المساعد '+grammar.auxiliary+' على الفاعل، ثم نكمل الجملة.';
   }
  }
 }
 return reason;
}

export function gradePassiveTransformation(question:QuizQuestion,response:string,grammar?:PassiveWritingGrammar):Grade{
 const sentence=normalizePassiveWriting(response);
 if(sentence&&question.options.some(option=>normalizePassiveWriting(option)===sentence)){
  return {correct:true,reason:question.reason};
 }
 if(!grammar||!sentence)return {correct:false,reason:question.reason};

 const layouts=clauseLayouts(grammar);
 if(layouts.some(parts=>pattern(parts).test(sentence)))return {correct:true,reason:question.reason};
 return {correct:false,reason:writingFeedback(sentence,grammar,layouts,question.reason)};
}
