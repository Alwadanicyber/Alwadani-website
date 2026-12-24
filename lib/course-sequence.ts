import {ADVERBS_LINKS_COURSE_ID} from './adverbs-links-learning';
import {CHORES_COURSE_ID} from './chores-learning';
import {HOME_CAN_COURSE_ID} from './home-can-learning';
import {PASSIVE_VOICE_COURSE_ID} from './passive-voice-learning';
import {PAST_SIMPLE_COURSE_ID} from './past-simple-learning';
import {QUANTITY_COURSE_ID} from './quantity-learning';
import {TENSES_COURSE_ID} from './tenses-learning';
import {TIME_PLACE_COURSE_ID} from './time-place-learning';
import {TRAVEL_COURSE_ID} from './travel-learning';

// Published classroom lesson order within each grade.
const gradeLessons=new Map<string,readonly string[]>([
 ['grade-4',[
  CHORES_COURSE_ID,
  TENSES_COURSE_ID,
  HOME_CAN_COURSE_ID,
  PAST_SIMPLE_COURSE_ID,
  ADVERBS_LINKS_COURSE_ID,
 ]],
 ['grade-9',[
  'life-stories',
  TIME_PLACE_COURSE_ID,
  TRAVEL_COURSE_ID,
  QUANTITY_COURSE_ID,
  PASSIVE_VOICE_COURSE_ID,
 ]],
]);

export function courseSequence(grade:string|undefined,id:string){
 const position=gradeLessons.get(grade??'')?.indexOf(id)??-1;
 return position<0?undefined:position+1;
}

export function reservedCourseNumbers(grade:string){
 return gradeLessons.get(grade)?.length??0;
}
