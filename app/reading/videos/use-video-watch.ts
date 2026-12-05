import {useEffect,useRef,useState,type Dispatch,type SetStateAction} from 'react';
import {coveredTime,mergeWatchRanges,type VideoLesson,type WatchProgress,type WatchRange} from '@/lib/reading-video';
import {videoPost} from './video-api';

type Batch={report:string;ranges:WatchRange[];activeMs:number;skips:number};

export function useVideoWatch(lesson:VideoLesson,resumeMs:number,onProgress:Dispatch<SetStateAction<WatchProgress|null>>){
 const video=useRef<HTMLVideoElement>(null);
 const [notice,setNotice]=useState('');
 const [saving,setSaving]=useState(false);
 const [durationError,setDurationError]=useState(false);

 useEffect(()=>{
  const player=video.current;
  if(!player) return;
  const media:HTMLVideoElement=player;
  let previous:{position:number;time:number}|null=null;
  let seekFrom:number|null=null,lastPosition=0,skipCount=0;
  const queue:WatchRange[]=[];
  let pending:Batch|null=null;
  let busy=false,mounted=true,restoreSeek=false,initial=true,lengthValid=true;

  const position=()=>Math.round(media.currentTime*1000);
  const begin=()=>{
   lastPosition=position();
   previous=document.visibilityState==='visible'&&!media.seeking&&lengthValid
    ?{position:lastPosition,time:performance.now()}:null;
  };

  function sample(final=false){
   if(!final&&media.paused) return;
   if(!lengthValid||document.visibilityState!=='visible'||media.seeking||media.playbackRate!==1){
    previous=null;
    return;
   }
   const current={position:position(),time:performance.now()};
   lastPosition=current.position;
   const last=previous;
   previous=current;
   if(!last) return;
   const played=current.position-last.position;
   const elapsed=current.time-last.time;
   if(played>0&&played<=elapsed*1.35+150) queue.push([last.position,current.position]);
  }

  async function flush(){
   if(busy||!lengthValid) return;
   if(!pending&&(queue.length||skipCount)){
    let count=0,activeMs=0;
    while(count<queue.length&&count<60&&activeMs+queue[count][1]-queue[count][0]<=30_000){
     activeMs+=queue[count][1]-queue[count][0];
     count++;
    }
    const ranges=mergeWatchRanges(queue.splice(0,count));
    pending={report:crypto.randomUUID(),ranges,activeMs:Math.max(activeMs,coveredTime(ranges)),skips:Math.min(skipCount,50)};
    skipCount-=pending.skips;
   }
   if(!pending) return;
   busy=true;
   if(mounted)setSaving(true);
   try {
    const result=await videoPost<{progress:WatchProgress}>('/api/reading-videos',{id:lesson.id,action:'watch',...pending},true);
    pending=null;
    if(mounted){onProgress(result.progress);setNotice('');}
   } catch(error){
    if(mounted)setNotice(error instanceof Error?error.message:'تعذّر تسجيل المشاهدة. سيعاد الحفظ تلقائيًا.');
   } finally {
    busy=false;
    if(mounted)setSaving(false);
   }
   if(!pending&&mounted&&(queue.length||skipCount)) void flush();
  }

  function stop(){
   sample(true);
   previous=null;
   void flush();
  }

  function load(){
   lengthValid=Number.isFinite(media.duration)&&Math.abs(media.duration*1000-lesson.durationMs)<=750;
   setDurationError(!lengthValid);
   if(!lengthValid){
    media.pause();
    return;
   }
   if(initial&&resumeMs>0&&resumeMs<lesson.durationMs-1000){
    restoreSeek=true;
    media.currentTime=resumeMs/1000;
   }
   initial=false;
  }

  function seeking(){
   seekFrom??=lastPosition;
   previous=null;
   void flush();
  }
  function seeked(){
   const next=position();
   if(!restoreSeek&&seekFrom!==null&&next>seekFrom+500) skipCount++;
   restoreSeek=false;
   seekFrom=null;
   if(media.paused)lastPosition=next;
   else begin();
   void flush();
  }
  function visibility(){
   if(document.visibilityState==='hidden'&&!media.paused) media.pause();
  }
  function rate(){
   if(media.playbackRate!==1) media.playbackRate=1;
   previous=null;
  }
  const update=()=>sample();
  const events=[
   ['loadedmetadata',load],['playing',begin],['timeupdate',update],['waiting',stop],
   ['pause',stop],['ended',stop],['seeking',seeking],['seeked',seeked],['ratechange',rate],
  ] as const;
  for(const [name,handler] of events) media.addEventListener(name,handler);
  document.addEventListener('visibilitychange',visibility);
  window.addEventListener('pagehide',stop);
  const timer=window.setInterval(()=>void flush(),8000);
  if(media.readyState>=1) load();
  return ()=>{
   stop();
   mounted=false;
   window.clearInterval(timer);
   for(const [name,handler] of events) media.removeEventListener(name,handler);
   document.removeEventListener('visibilitychange',visibility);
   window.removeEventListener('pagehide',stop);
  };
 },[lesson.durationMs,lesson.id,onProgress,resumeMs]);

 return {video,notice,saving,durationError};
}
