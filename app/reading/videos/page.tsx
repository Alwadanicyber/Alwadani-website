import type {Metadata} from 'next';
import SiteHeader from '@/app/site-header';
import ReadingVideoLessons from './reading-video-lessons';
import '../reading.css';
import './videos.css';

export const metadata:Metadata={title:'دروس الفيديو واختبارات الأصوات | TeachCraft'};
export const dynamic='force-dynamic';

export default async function ReadingVideosPage({searchParams}:{searchParams:Promise<{id?:string}>}){
 const {id}=await searchParams;
 return <div className="reading-page" dir="rtl">
  <SiteHeader/>
  <main className="reading-main" id="main-content">
   <ReadingVideoLessons key={id??'list'} id={id}/>
  </main>
 </div>;
}
