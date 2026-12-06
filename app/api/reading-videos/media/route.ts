import {videoByteRange,videoChunkSize,videoFileLimit} from '@/lib/reading-video';
import {readingVideoDb,readingVideoRelease,videoId,type LessonRow} from '@/lib/reading-video-store';

import {readReadingMultipart} from '@/lib/reading-video-storage';

export const dynamic='force-dynamic';
const common={'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff','Accept-Ranges':'bytes'};

async function fetchRelease(url:string,range:string|undefined){
 const options:RequestInit={redirect:'manual',cache:'no-store',headers:range?{Range:range}:undefined};
 const response=await fetch(url,options);
 if(response.status!==302) return response;
 const location=response.headers.get('Location');
 await response.body?.cancel();
 if(!location) throw new Error('Missing release download URL');
 const asset=new URL(location);
 if(asset.origin!=='https://release-assets.githubusercontent.com'||asset.username||asset.password){
  throw new Error('Unexpected release download host');
 }
 return fetch(asset,options);
}

async function media(request:Request,head:boolean){
 const id=new URL(request.url).searchParams.get('id');
 if(!videoId(id)) return new Response(null,{status:404,headers:common});
 try {
  const db=await readingVideoDb();
  const item=await db.prepare('SELECT mime,file_size,source_url FROM reading_video_lessons WHERE id=? AND ready=1 AND published=1').bind(id).first<Pick<LessonRow,'mime'|'file_size'|'source_url'>>();
  if(!item) return new Response(null,{status:404,headers:common});
  const release=readingVideoRelease(item.source_url);
  const mime=release?.mime??item.mime,size=release?.size??item.file_size;
  if(!mime||size<=0) return new Response(null,{status:404,headers:common});
  const range=videoByteRange(request.headers.get('range'),size);
  if(!range) return new Response(null,{status:416,headers:{...common,'Content-Range':`bytes */${size}`}});
  const {start,end,partial}=range;
  const length=end-start+1,contentRange=`bytes ${start}-${end}/${size}`;
  const headers={
   ...common,'Content-Type':mime,'Content-Length':String(length),
   ...(partial?{'Content-Range':contentRange}:{}),
  };
  const status=partial?206:200;
  if(head) return new Response(null,{status,headers});
  if(release){
   // Safari needs an inline MP4 with an exact Content-Length, including on its two-byte probe.
   const upstream=await fetchRelease(release.url,partial?`bytes=${start}-${end}`:undefined);
   const remoteLength=upstream.headers.get('Content-Length');
   if(upstream.status!==status||!upstream.body||(remoteLength!==null&&Number(remoteLength)!==length)||
    (partial&&upstream.headers.get('Content-Range')!==contentRange)){
    await upstream.body?.cancel();
    return new Response(null,{status:502,headers:common});
   }
   const {readable,writable}=new FixedLengthStream(length);
   void upstream.body.pipeTo(writable).catch(()=>{});
   return new Response(readable,{status,headers});
  }
  if(item.file_size>videoFileLimit){
   const object=await readReadingMultipart(id,partial?{offset:start,length:end-start+1}:undefined);
   return object?new Response(object.body,{status,headers}):new Response(null,{status:404,headers:common});
  }
  const {readable,writable}=new FixedLengthStream(length);
  const writer=writable.getWriter();
  async function writeRange(){
   try {
    for(let part=Math.floor(start/videoChunkSize);part*videoChunkSize<=end;part++){
     const offset=part*videoChunkSize;
     const data=await db.prepare('SELECT bytes FROM reading_video_chunks WHERE lesson_id=? AND part=?').bind(id,part).first<{bytes:ArrayBuffer|number[]}>();
     if(!data) throw new Error('Missing media chunk');
     const bytes=new Uint8Array(data.bytes);
     await writer.write(bytes.subarray(Math.max(0,start-offset),Math.min(bytes.length,end-offset+1)));
    }
    await writer.close();
   } catch(error){await writer.abort(error).catch(()=>{});}
  }
  void writeRange();
  return new Response(readable,{status,headers});
 } catch {
  return new Response(null,{status:503,headers:common});
 }
}

export function GET(request:Request){return media(request,false);}
export function HEAD(request:Request){return media(request,true);}
