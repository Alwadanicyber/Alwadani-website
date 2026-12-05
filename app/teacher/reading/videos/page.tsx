import TeacherShell from '../../shell';
import {requireOwner} from '../../owner';
import TeacherVideoLessons from './teacher-video-lessons';
import '@/app/reading/videos/videos.css';

export const dynamic='force-dynamic';
export const metadata={title:'إدارة دروس الفيديو | TeachCraft'};

export default async function TeacherReadingVideos(){
 const owner=await requireOwner();
 return <TeacherShell username={owner.username} current="reading-videos"><TeacherVideoLessons/></TeacherShell>;
}
