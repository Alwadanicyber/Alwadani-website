'use client';
import {useEffect,useRef,useState} from 'react';
type Effect='pop'|'correct'|'wrong'|'tap';
const effectNames:Effect[]=['pop','correct','wrong','tap'];
let effectFiles:Promise<Partial<Record<Effect,ArrayBuffer>>>|null=null;
function loadEffects(){return effectFiles||(effectFiles=Promise.all(effectNames.map(async name=>{try{const r=await fetch('/audio/'+name+'-v2.wav');return [name,r.ok?await r.arrayBuffer():null] as const;}catch{return [name,null] as const;}})).then(entries=>Object.fromEntries(entries.filter(([,bytes])=>bytes))));}
const wordBanks=new Map<string,Promise<Record<string,string>>>();
function loadWordBank(path:string){
 let bank=wordBanks.get(path);
 if(!bank){
  bank=fetch(path).then(response=>{
   if(!response.ok)throw new Error('Pronunciation clips unavailable');
   return response.json() as Promise<Record<string,string>>;
  }).catch(error=>{
   wordBanks.delete(path);
   throw error;
  });
  wordBanks.set(path,bank);
 }
 return bank;
}

export function useLearningAudio(wordBank?:string){
 const context=useRef<AudioContext|null>(null),buffers=useRef<Partial<Record<Effect,AudioBuffer>>>({}),muted=useRef(false),speechId=useRef({version:0});
 const recording=useRef<AudioBufferSourceNode|null>(null);
 const [sound,setSound]=useState(true),[speaking,setSpeaking]=useState(''),[audioNotice,setAudioNotice]=useState(''),[audioState,setAudioState]=useState('ready');
 useEffect(()=>{
  void loadEffects();
  const speech=speechId.current;
  return ()=>{
   speech.version++;
   window.speechSynthesis?.cancel();
   recording.current?.stop();
   recording.current=null;
   void context.current?.close();
   context.current=null;
  };
 },[]);
 useEffect(()=>{
  if(wordBank)void loadWordBank(wordBank).catch(()=>{});
 },[wordBank]);
 function unlock(){try{
  const Audio=window.AudioContext||(window as unknown as {webkitAudioContext?:typeof AudioContext}).webkitAudioContext;if(!Audio){setAudioNotice('المؤثرات الصوتية غير متاحة في هذا المتصفح.');return null;}
  let c=context.current;if(!c){c=new Audio();context.current=c;c.onstatechange=()=>setAudioState(c!.state);const active=c;void loadEffects().then(async files=>{for(const name of effectNames){const bytes=files[name];if(bytes)try{buffers.current[name]=await active.decodeAudioData(bytes.slice(0));}catch{/* A synthesized cue remains available. */}}});}
  if(c.state==='suspended')void c.resume().then(()=>setAudioState(c!.state)).catch(()=>setAudioNotice('اضغط «جرّب الصوت» لتفعيل المؤثرات.'));else setAudioState(c.state);return c;
 }catch{setAudioNotice('تعذّر تشغيل الصوت. اضغط «جرّب الصوت» مجددًا.');return null;}}
 function toggleSound(){
  muted.current=!muted.current;
  setSound(!muted.current);
  if(!muted.current)unlock();
  else if(wordBank)stopSpeaking();
 }
 function playEffect(name:Effect){if(muted.current)return;const c=unlock();if(!c)return;const buffer=buffers.current[name];
  if(buffer){const source=c.createBufferSource(),gain=c.createGain();source.buffer=buffer;gain.gain.value=.8;source.connect(gain).connect(c.destination);source.start();source.onended=()=>{source.disconnect();gain.disconnect();};return;}
  const frequencies=name==='correct'?[523,659,784]:name==='wrong'?[294,247]:name==='tap'?[700]:[150,90];
  frequencies.forEach((f,i)=>{const o=c.createOscillator(),gain=c.createGain(),start=c.currentTime+i*.1;o.frequency.setValueAtTime(f,start);o.type=name==='pop'?'triangle':'sine';gain.gain.setValueAtTime(0,start);gain.gain.linearRampToValueAtTime(.22,start+.008);gain.gain.exponentialRampToValueAtTime(.001,start+.17);o.connect(gain).connect(c.destination);o.start(start);o.stop(start+.18);o.onended=()=>{o.disconnect();gain.disconnect();};});
 }
 function popSound(correct:boolean){playEffect('pop');playEffect(correct?'correct':'wrong');}
 function pronounce(text:string){
  if(!('speechSynthesis' in window)||!('SpeechSynthesisUtterance' in window)){setAudioNotice('النطق غير متاح في هذا المتصفح.');return;}
  const id=++speechId.current.version,synthesis=window.speechSynthesis;synthesis.cancel();const voices=synthesis.getVoices();setAudioNotice('');
  const u=new SpeechSynthesisUtterance(text);u.lang='en-US';u.rate=.8;u.volume=1;u.voice=voices.find(v=>v.lang==='en-US')||voices.find(v=>v.lang.startsWith('en'))||null;
  u.onstart=()=>{if(id===speechId.current.version)setSpeaking(text);};u.onend=()=>{if(id===speechId.current.version)setSpeaking('');};u.onerror=e=>{if(id===speechId.current.version){setSpeaking('');if(e.error!=='interrupted'&&e.error!=='canceled')setAudioNotice('تعذّر النطق. تحقق من صوت الجهاز وحاول مجددًا.');}};synthesis.speak(u);
 }
 async function pronounceRecorded(text:string,delay=0){
  if(!wordBank||muted.current)return;
  stopSpeaking();
  const id=speechId.current.version;
  const active=unlock();
  if(!active){
   pronounce(text);
   return;
  }
  try{
   const clips=await loadWordBank(wordBank);
   const encoded=clips[text.trim().toLowerCase()];
   if(!encoded)throw new Error('Pronunciation clip missing');
   const bytes=Uint8Array.from(atob(encoded),character=>character.charCodeAt(0));
   const buffer=await active.decodeAudioData(bytes.buffer);
   if(id!==speechId.current.version||muted.current)return;

   const player=active.createBufferSource();
   player.buffer=buffer;
   player.connect(active.destination);
   player.onended=()=>{
    player.disconnect();
    if(recording.current===player){
     recording.current=null;
     setSpeaking('');
    }
   };
   player.start(active.currentTime+delay);
   recording.current=player;
   setSpeaking(text);
   setAudioNotice('');
  }catch{
   if(id===speechId.current.version&&!muted.current)pronounce(text);
  }
 }
 function stopSpeaking(){
  speechId.current.version++;
  window.speechSynthesis?.cancel();
  recording.current?.stop();
  recording.current=null;
  setSpeaking('');
 }
 return {sound,toggleSound,unlock,playEffect,popSound,pronounce,pronounceRecorded,stopSpeaking,speaking,audioNotice,audioState};
}
