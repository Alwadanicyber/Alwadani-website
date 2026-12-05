import {videoByteRange,videoChunkSize,videoFileLimit} from '@/lib/reading-video';
import {readingVideoDb,videoId,type LessonRow} from '@/lib/reading-video-store';

import {readReadingMultipart} from '@/lib/reading-video-storage';

export const dynamic='force-dynamic';
const common={'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff','Accept-Ranges':'bytes'};

async function media(request:Request,head:boolean){
 const id=new URL(request.url).searchParams.get('id');
 if(!videoId(id)) return new Response(null,{status:404,headers:common});
 try {
  const db=await readingVideoDb();
  const item=await db.prepare('SELECT mime,file_size FROM reading_video_lessons WHERE id=? AND ready=1 AND published=1 AND mime IS NOT NULL').bind(id).first<Pick<LessonRow,'mime'|'file_size'>>();
  if(!item?.mime) return new Response(null,{status:404,headers:common});
  const range=videoByteRange(request.headers.get('range'),item.file_size);
  if(!range) return new Response(null,{status:416,headers:{...common,'Content-Range':`bytes */${item.file_size}`}});
  const {start,end,partial}=range;
  const headers={
   ...common,'Content-Type':item.mime,'Content-Length':String(end-start+1),
   ...(partial?{'Content-Range':`bytes ${start}-${end}/${item.file_size}`}:{}),
  };
  const status=partial?206:200;
  if(head) return new Response(null,{status,headers});
  if(item.file_size>videoFileLimit){
   const object=await readReadingMultipart(id,partial?{offset:start,length:end-start+1}:undefined);
   return object?new Response(object.body,{status,headers}):new Response(null,{status:404,headers:common});
  }
  const {readable,writable}=new FixedLengthStream(end-start+1);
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
