export const videoLetters = ['A','B','C','D','E','F','G','H','I','J','K','L','M'] as const;
export type VideoLetter = typeof videoLetters[number];
export const videoLessonPresets = [
 {title:'أصوات الحروف A–G',letters:'ABCDEFG'},
 {title:'أصوات الحروف H–M',letters:'HIJKLM'},
];
const lessonOrdinals=['الأول','الثاني','الثالث','الرابع','الخامس','السادس','السابع','الثامن','التاسع','العاشر'];
const lessonDigits=new Intl.NumberFormat('ar-SA',{numberingSystem:'arab',useGrouping:false});

export function videoLessonName(number:number){
 return `الدرس ${lessonOrdinals[number-1]??`رقم ${lessonDigits.format(number)}`} من دورة القراءة`;
}

export function videoRecordingName(number:number){
 return `الفيديو ${lessonOrdinals[number-1]??`رقم ${lessonDigits.format(number)}`} من الدورة`;
}

export const videoChunkSize = 1_500_000;
export const videoFileLimit = 48_000_000;
export const videoLargeFileLimit = 5_000_000_000;
export const videoMultipartChunkSize = 16 * 1024 * 1024;

export type VideoUploadDraft = {
 id:string; title:string; fileName:string; fileSize:number; received:number;
};

export function videoFileSignature(bytes:Uint8Array,mime:string|null){
 if(mime==='video/mp4') return String.fromCharCode(...bytes.slice(4,8))==='ftyp';
 return mime==='video/webm'&&bytes[0]===0x1a&&bytes[1]===0x45&&bytes[2]===0xdf&&bytes[3]===0xa3;
}
export const videoDurationLimit = 30 * 60 * 1000;
export const videoTypes = ['video/mp4','video/webm'] as const;
export type WatchRange = [start:number,end:number];

export type VideoLesson = {
 id:string; number:number|null; title:string; letters:string; durationMs:number; published:boolean; videoUrl:string;
};

export type TeacherVideoLesson = VideoLesson & {createdAt:number};

export type WatchProgress = {
 coveredMs:number; watchedMs:number; skipped:number; complete:boolean; resumeMs:number;
 score:number|null; scoreTotal:number|null;
};

export type VideoStudent = {
 progress:WatchProgress|null;
 studentName:string|null;
 recoveryCode?:string;
};

type Clip = {bank:string; key:string};
export type VideoQuestion = {
 id:string; prompt:string; letter?:VideoLetter; word?:string; audio?:Clip;
 options:{label:string; audio?:Clip}[];
};
type GradedQuestion = VideoQuestion & {answer:number; sound:string; example:string};
const soundSteps=['sound','word','choose'] as const;
export const videoSoundQuestionsPerLetter=soundSteps.length;
export const videoQuestionsPerLetter=videoSoundQuestionsPerLetter+1;

const models:Record<VideoLetter,{sound:string; first:string; second:string; soundBank?:string; secondBank?:string}> = {
 A:{sound:'æ',first:'ant',second:'apple',soundBank:'aep-vowels'},
 B:{sound:'b',first:'bat',second:'bag'},
 C:{sound:'k',first:'cat',second:'cap',secondBank:'chapter-1'},
 D:{sound:'d',first:'dog',second:'duck'},
 E:{sound:'ɛ',first:'egg',second:'egg',soundBank:'aep-vowels'},
 F:{sound:'f',first:'fish',second:'fish'},
 G:{sound:'ɡ',first:'gap',second:'goat'},
 H:{sound:'h',first:'hat',second:'hen'},
 I:{sound:'ɪ',first:'in',second:'insect',soundBank:'aep-focus'},
 J:{sound:'dʒ',first:'jam',second:'jet'},
 K:{sound:'k',first:'kid',second:'kite'},
 L:{sound:'l',first:'leg',second:'lip',soundBank:'aep-focus'},
 M:{sound:'m',first:'map',second:'moon',soundBank:'aep-focus'},
};

const wordPronunciations:Record<VideoLetter,{word:string;choices:readonly [string,string,string]}> = {
 A:{word:'ant',choices:['at','ant','end']},
 B:{word:'bag',choices:['pig','big','bag']},
 C:{word:'cat',choices:['cat','hat','bat']},
 D:{word:'duck',choices:['dock','duck','dog']},
 E:{word:'egg',choices:['edge','leg','egg']},
 F:{word:'fox',choices:['fox','box','fix']},
 G:{word:'gap',choices:['map','gap','cap']},
 H:{word:'hat',choices:['hot','hat','cat']},
 I:{word:'in',choices:['pin','tin','in']},
 J:{word:'jam',choices:['jam','jet','gem']},
 K:{word:'kid',choices:['kit','kid','kite']},
 L:{word:'leg',choices:['egg','lip','leg']},
 M:{word:'map',choices:['cap','map','tap']},
};

const wordClipBanks:Record<string,string> = {
 at:'video-quiz-words', end:'video-quiz-words', big:'video-quiz-words',
 dock:'video-quiz-words', edge:'video-quiz-words', fix:'video-quiz-words', cap:'chapter-1',
 hot:'chapter-4',pin:'chapter-4',tin:'chapter-2',gem:'chapter-7',kit:'chapter-6',tap:'chapter-1',
};

export function lessonLetters(value:unknown){
 if(typeof value!=='string'||!value.length||[...value].some(letter=>!videoLetters.includes(letter as VideoLetter))) return null;
 return videoLetters.filter(letter=>value.includes(letter)).join('');
}

export function videoQuestions(letters:string):GradedQuestion[]{
 const selected=videoLetters.filter(letter=>letters.includes(letter));
 const sounds=soundSteps.flatMap((step,difficulty)=>selected.map(letter=>{
  const index=videoLetters.indexOf(letter);
  const model=models[letter];
  const group=videoLessonPresets.find(preset=>preset.letters.includes(letter))!;
  const candidates=[...videoLetters.slice(index+1),...videoLetters.slice(0,index)].filter(option=>models[option].sound!==model.sound);
  const others=[...candidates.filter(option=>selected.includes(option)),...candidates.filter(option=>!selected.includes(option)&&group.letters.includes(option))].slice(0,2);
  const answer=(index+difficulty)%3;
  const choices=[...others.slice(0,answer),letter,...others.slice(answer)] as VideoLetter[];
  const soundClip:Clip={bank:model.soundBank??'aep-consonants',key:`sound-${letter.toLowerCase()}`};
  const prompt=step==='sound'?'استمع للصوت واختر حرفه.':step==='word'?'استمع للكلمة واختر حرفها الأول.':'اختر الكلمة التي تبدأ بصوت الحرف.';
  return {
   id:`${step}-${letter}`,prompt,answer,sound:model.sound,example:step==='choose'?model.second:model.first,
   ...(step==='sound'?{audio:soundClip}:step==='word'?{audio:{bank:'alphabet',key:`word-${model.first}`}}:{letter}),
   options:choices.map((option,i)=>step==='choose'
    ? {label:`النطق ${i+1}`,audio:{bank:models[option].secondBank??'alphabet',key:`word-${models[option].second}`}}
    : {label:option}),
  };
 }));
 const words=selected.map(letter=>{
  const {word,choices}=wordPronunciations[letter];
  return {
   id:`pronounce-${letter}`,prompt:'استمع إلى الخيارات واختر النطق الصحيح للكلمة.',
   word:word[0].toUpperCase()+word.slice(1),answer:choices.indexOf(word),sound:models[letter].sound,example:word,
   options:choices.map((choice,i)=>({label:`النطق ${i+1}`,audio:{bank:wordClipBanks[choice]??'alphabet',key:`word-${choice}`}})),
  };
 });
 return [...sounds,...words];
}

export function readWatchRanges(value:unknown,limit:number,max=60):WatchRange[]|null{
 if(!Array.isArray(value)||value.length>max) return null;
 const ranges:WatchRange[]=[];
 for(const pair of value){
  if(!Array.isArray(pair)||pair.length!==2) return null;
  const [start,end]=pair;
  if(!Number.isSafeInteger(start)||!Number.isSafeInteger(end)||start<0||end<=start||end>limit+500) return null;
  if(start<limit) ranges.push([start,Math.min(end,limit)]);
 }
 return ranges;
}

export function mergeWatchRanges(ranges:WatchRange[]){
 const merged:WatchRange[]=[];
 for(const [start,end] of [...ranges].sort((a,b)=>a[0]-b[0])){
  const last=merged.at(-1);
  if(last&&start<=last[1]) last[1]=Math.max(end,last[1]);
  else merged.push([start,end]);
 }
 return merged;
}

export function coveredTime(ranges:WatchRange[]){
 return ranges.reduce((sum,[start,end])=>sum+end-start,0);
}

export function canTakeVideoQuiz(coveredMs:number,durationMs:number){
 return durationMs>0&&coveredMs*2>=durationMs;
}

export function isVideoComplete(ranges:WatchRange[],durationMs:number){
 // Allow small gaps caused by the media clock at the start/end and while resuming.
 return durationMs-coveredTime(ranges)<=Math.min(750,Math.max(125,Math.floor(durationMs*.01)));
}

export function displayWatchTime(ms:number){
 const seconds=Math.floor(ms/1000);
 return `${Math.floor(seconds/60)}:${String(seconds%60).padStart(2,'0')}`;
}

export function videoByteRange(header:string|null,size:number){
 if(!header) return {start:0,end:size-1,partial:false};
 const match=/^bytes=(\d*)-(\d*)$/.exec(header);
 if(!match||(!match[1]&&!match[2])) return null;
 const start=match[1]?Number(match[1]):Math.max(0,size-Number(match[2]));
 const end=match[1]&&match[2]?Math.min(size-1,Number(match[2])):size-1;
 if(!Number.isSafeInteger(start)||!Number.isSafeInteger(end)||start>=size||start>end) return null;
 return {start,end,partial:true};
}
