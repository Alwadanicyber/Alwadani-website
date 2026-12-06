import handler from 'vinext/server/fetch-handler';
import {GET as getReadingVideo,HEAD as headReadingVideo} from '../app/api/reading-videos/media/route';

export default {
 fetch(request:Request,env:Cloudflare.Env,context:ExecutionContext){
  // Keep the media stream's known length in byte-range responses for Safari.
  if(new URL(request.url).pathname==='/api/reading-videos/media'){
   if(request.method==='GET') return getReadingVideo(request);
   if(request.method==='HEAD') return headReadingVideo(request);
  }
  return handler.fetch(request,env,context);
 },
};
