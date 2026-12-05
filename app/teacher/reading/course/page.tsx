import ReadingCourse from '@/app/reading/reading-course';
import {requireOwner} from '../../owner';

export const dynamic='force-dynamic';
export const metadata={title:'مواد الحروف · مساحة المعلم | TeachCraft'};

export default async function TeacherLetterCourse(){
 await requireOwner();
 return <ReadingCourse/>;
}
