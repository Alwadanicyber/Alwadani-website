import {PASSIVE_VOICE_COURSE_ID} from './passive-voice-learning';
import type {Lesson,QuizQuestion,TeacherCourse} from './course-types';

const lessons:Lesson[]=[
 {
  title:'تحديد المفعول به',en:'Find the Object',tag:'01',
  intro:'في الجملة المعلومة نبدأ غالبًا بمن قام بالفعل. في المبني للمجهول نبدأ بمن وقع عليه الفعل أو بالشيء الذي تأثّر به. حدّد أولًا الفعل والمفعول به.',
  formula:'Who did it? → Subject  ·  Did what or whom? → Object',
  rules:[
   ['ابدأ بالفعل','اسأل من قام بالفعل لتحصل على الفاعل. ثم اسأل ماذا أو من وقع عليه الفعل لتحصل على المفعول به. خذ العبارة كاملة مع الكلمات التي تصفها.','Maha washed the blue car.'],
   ['فرّق بين المفعول به والمكان','اسأل ماذا أحدثوا؟ الجواب many changes. واسأل أين؟ الجواب in our city. تستطيع تقديم عبارة المكان وتظل many changes هي الفاعل النحوي في الجملة الجديدة.','In our city, many changes have been made.'],
   ['تحقّق من وجود مفعول به','إذا لم تجد مفعولًا به مباشرًا، فلا تطبّق طريقة التحويل هذه. في المثال، for two hours تبيّن المدة.','The baby slept for two hours.'],
   ['عندما تجد مفعولين','في المثال، a difficult exam هو الشيء الذي أعطاه المعلم، وus تدل على من تلقّاه. مع الفعل give يمكن أن تبدأ صيغة المبني للمجهول بأي منهما حسب ما تريد التركيز عليه.','We were given a difficult exam.\nA difficult exam was given to us.'],
  ],
  note:'عندما يتقدّم الضمير إلى مكان الفاعل، نستخدم صورته المناسبة. تتحوّل me إلى I، وus إلى we، وthem إلى they.',
  example:'They have made many changes in our city.\nMany changes have been made in our city.',
  translation:'أحدثوا تغييرات كثيرة في مدينتنا. ← أُجريت تغييرات كثيرة في مدينتنا.',
 },
 {
  title:'تحديد الزمن واختيار المساعد',en:'Recognize the Tense',tag:'02',
  intro:'انظر إلى الفعل والمساعد في الجملة الأصلية لتعرف الزمن. ثم اختر صيغة be التي تناسب ذلك الزمن والفاعل الجديد. وأبقِ الفعل الرئيسي في التصريف الثالث V3.',
  formula:'New subject + a form of be + V3',
  rules:[
   ['المضارع البسيط','نستعمل am أو is أو are. في المثال bags جمع، لذلك نقول are made.','People make these bags here.\nThese bags are made here.'],
   ['الماضي البسيط','نستعمل was أو were. في المثال the bike مفرد، لذلك نقول was fixed.','Workers fixed the bike yesterday.\nThe bike was fixed yesterday.'],
   ['المضارع التام','نستعمل has been أو have been. الفاعل الجديد bikes جمع، لذلك نختار have been مع أن الجملة الأصلية فيها has.','The mechanic has repaired the bikes.\nThe bikes have been repaired.'],
  ],
  note:'في السؤال Did Khalid write the report? تدل Did على الماضي، مع أن write ظهرت بصيغتها الأساسية. اعتمد على تركيب الفعل كله عند تحديد الزمن.',
  example:'She invites me.\nI am invited.',
  translation:'هي تدعوني. ← أُدعى.',
 },
 {
  title:'التحويل إلى المبني للمجهول',en:'Build the Passive',tag:'03',
  intro:'قدّم المفعول به، واختر الفعل المساعد، ثم ضع التصريف الثالث V3. احتفظ بمعنى الجملة وبالوقت والمكان.',
  formula:'Object → New subject + be + V3 (+ by + agent)',
  rules:[
   ['انقل المفعول به كاملًا','ابدأ بـ the letter لأنها الشيء الذي كُتب. احتفظ بـ yesterday لأنها تحدد متى حدثت الكتابة.','Maha wrote the letter yesterday.\nThe letter was written by Maha yesterday.'],
   ['استعمل التصريف الثالث V3','الفعل wrote هو التصريف الثاني، والفعل written هو التصريف الثالث. نستعمل written بعد was هنا.','write → wrote → written'],
   ['قرّر هل نحتاج إلى ذكر من قام بالفعل','نستعمل by قبل من قام بالفعل عندما يهمّ القارئ أن يعرفه. إذا كان الشخص مجهولًا أو غير مهم في السياق، نترك العبارة.','Maha wrote the report.\nThe report was written by Maha.\nSomeone has broken the window.\nThe window has been broken.'],
   ['حافظ على النفي','ضع not بعد أول فعل مساعد في الصيغة الجديدة. مع الماضي المفرد نقول was not، ويمكن اختصارها إلى wasn’t.','Nora didn’t write the report.\nThe report wasn’t written by Nora.'],
  ],
  note:'إذا ذكرت من قام بالفعل بضمير بعد by، استعمل صورة المفعول. نقول by him أو by them.',
  example:'A thief stole my bike.\nMy bike was stolen.',
  translation:'سرق لصّ دراجتي. ← سُرقت دراجتي.',
 },
 {
  title:'الأسئلة والعودة إلى المعلوم',en:'Questions and Active Voice',tag:'04',
  intro:'في السؤال المبني للمجهول نقدّم أول فعل مساعد على الفاعل الجديد. وعند العودة إلى المعلوم نعيد من قام بالفعل إلى البداية ونصرف الفعل حسبه في الزمن نفسه.',
  formula:'Helping verb + new subject + (been) + V3?',
  rules:[
   ['سؤال في المضارع البسيط','نحدد الزمن من Do أو Does. في المثال نبدأ بـ Is لأن paper اسم غير معدود يعامل معاملة المفرد.','Do people recycle paper here?\nIs paper recycled here?'],
   ['سؤال في الماضي البسيط','تدل Did على الماضي. نحولها إلى was أو were حسب الفاعل الجديد. مع you نستعمل Were.','Did they invite you to the school show?\nWere you invited to the school show?'],
   ['سؤال في المضارع التام','نضع Has أو Have في بداية السؤال، ثم الفاعل الجديد، ثم been والتصريف الثالث.','Have the workers fixed the door?\nHas the door been fixed?'],
   ['أعد الفاعل إلى البداية في المعلوم','انقل من يأتي بعد by إلى البداية. في المثال Huda هي الفاعل الجديد وهي مفرد، لذلك نختار has cleaned.','The rooms have been cleaned by Huda.\nHuda has cleaned the rooms.'],
   ['عندما لا يُذكر من قام بالفعل','يمكن استخدام someone إذا لم تعرف من قام بالفعل. وفي المعلوم نختار broke لأن الجملة الأصلية في الماضي البسيط.','The window was broken.\nSomeone broke the window.'],
  ],
  note:'أثناء التحويل راجع أربعة أشياء. حدّد الفاعل الجديد، وحافظ على الزمن، واضبط شكل الفعل، وأبقِ علامة الاستفهام في السؤال.',
  example:'Was the model plane flown by Sami?\nDid Sami fly the model plane?',
  translation:'هل حلّق سامي بالطائرة النموذجية؟ كلا السؤالين يستفسر عن الفعل نفسه.',
 },
];

type Item=[prompt:string,options:string[],correct:string,reason:string];

const practice:Item[][]=[
 [
  [
   'Maha washed the blue car in front of the house.\nما المفعول به المباشر في هذه الجملة؟',
   ['Maha','the blue car','the house','washed'],
   'the blue car',
   'اسأل ماذا غسلت مها؟ الجواب the blue car كاملًا. Maha هي فاعلة الغسل، وin front of the house تحدد المكان.',
  ],
  [
   'They have made many changes in our city.\nأي عبارة تصبح الفاعل النحوي بعد التحويل؟',
   ['our city','They','many changes','have made'],
   'many changes',
   'اسأل ماذا أحدثوا؟ الجواب many changes، وهي الفاعل النحوي بعد التحويل. عبارة in our city تحدد المكان ويمكن وضعها أول الجملة أو آخرها.',
  ],
  [
   'The baby slept for two hours.\nما الذي تجده عند البحث عن المفعول به؟',
   ['The baby','two hours','slept','لا يوجد مفعول به مباشر'],
   'لا يوجد مفعول به مباشر',
   'slept تصف ما فعله الطفل، وfor two hours تخبرنا بمدة النوم. لا يوجد شيء وقع عليه فعل النوم.',
  ],
  [
   'Maha invited me.\nما الضمير الذي تبدأ به الجملة بعد التحويل؟',
   ['Me','She','I','Her'],
   'I',
   'المفعول به me يصير الفاعل النحوي في الجملة الجديدة. صورته في هذا المكان I، والجملة I was invited by Maha.',
  ],
  [
   'The teacher gave us a difficult exam.\nأي عبارة تدل على الشيء الذي أعطاه المعلم؟',
   ['us','The teacher','gave','a difficult exam'],
   'a difficult exam',
   'السؤال عن الشيء المُعطى، وهو a difficult exam، المفعول به المباشر. الضمير us يدل على الأشخاص الذين تلقّوا الاختبار.',
  ],
 ],
 [
  [
   'Millions of people use the Internet.\nما زمن الجملة؟',
   ['Present perfect','Simple past','Simple present','Present progressive'],
   'Simple present',
   'use في صيغته الأساسية مع فاعل جمع people، ويعبّر عن حقيقة عامة. الصيغة بعد التحويل The Internet is used.',
  ],
  [
   'Did Khalid send the email?\nأي زمن تدل عليه صيغة السؤال؟',
   ['Simple present','Simple past','Present perfect','Present progressive'],
   'Simple past',
   'Did تدل على الماضي البسيط. يأتي send بصيغته الأساسية بعد Did. في المبني للمجهول نبدأ بـ Was لأن the email مفرد.',
  ],
  [
   'Maha has written the reports.\nما زمن الجملة؟',
   ['Simple past','Present progressive','Simple present','Present perfect'],
   'Present perfect',
   'نجد has متبوعة بالتصريف الثالث written، وهذه علامة المضارع التام. مع reports نحتاج have been عند التحويل.',
  ],
  [
   'People make these bags in Jeddah.\nThese bags ___ made in Jeddah.\nاختر الفعل المساعد الذي يكمل الجملة.',
   ['is','were','has been','are'],
   'are',
   'make في المضارع البسيط، والفاعل الجديد these bags جمع، لذلك نختار are. تعبّر were عن الماضي، وتناسب is المفرد.',
  ],
  [
   'Workers fixed the bike yesterday.\nThe bike ___ fixed yesterday.\nاختر الفعل المساعد الذي يكمل الجملة.',
   ['were','is','was','has been'],
   'was',
   'fixed هنا في الماضي البسيط، وthe bike مفرد. نختار was للمفرد في الماضي، ونستعمل were مع الجمع أو you.',
  ],
  [
   'The mechanic has repaired the bikes.\nThe bikes ___ repaired.\nاختر الصيغة التي تكمل الجملة.',
   ['has been','were','are','have been'],
   'have been',
   'has repaired تدل على المضارع التام. الفاعل الجديد the bikes جمع، فنستعمل have been. الزمن يبقى كما هو حتى لو تغيّرت has إلى have.',
  ],
 ],
 [
  [
   'The chef serves rice with each meal.\nاختر الجملة التي تحافظ على المعنى والزمن.',
   ['Rice is serving with each meal.','Rice was served with each meal.','Rice is served with each meal.','Rice are served with each meal.'],
   'Rice is served with each meal.',
   'serves مضارع بسيط، وrice اسم غير معدود يعامل معاملة المفرد. نختار is، ثم نضع التصريف الثالث served. تبقى عبارة with each meal.',
  ],
  [
   'A thief stole my bike yesterday.\nاختر التحويل الصحيح إلى المبني للمجهول.',
   ['My bike was stolen yesterday.','My bike is stolen yesterday.','My bike was stole yesterday.','My bike were stolen yesterday.'],
   'My bike was stolen yesterday.',
   'stole تدل على الماضي البسيط، وmy bike مفرد. نختار was ثم التصريف الثالث stolen. يمكن حذف من قام بالفعل إذا كان غير مهم.',
  ],
  [
   'They have made many changes in our city.\nأي تحويل يبدأ بالمفعول به ويحافظ على الزمن؟',
   ['Many changes were made in our city.','Many changes has been made in our city.','Our city has been made many changes.','Many changes have been made in our city.'],
   'Many changes have been made in our city.',
   'المفعول به هو many changes وهو جمع. نستخدم have been made للمضارع التام. طلب السؤال البدء بـ many changes، ويصح أيضًا تقديم عبارة المكان كما في In our city, many changes have been made.',
  ],
  [
   'Nora didn’t write the report.\nاختر التحويل الذي يحتفظ بالنفي واسم نورا.',
   ['The report didn’t written by Nora.','The report wasn’t wrote by Nora.','The report wasn’t written by Nora.','The report isn’t written by Nora.'],
   'The report wasn’t written by Nora.',
   'didn’t تدل على الماضي المنفي. مع the report نستخدم wasn’t، ثم التصريف الثالث written. يبقى الاسم في عبارة by Nora.',
  ],
  [
   'A photographer took these photos yesterday.\nThese photos were ___ yesterday.\nاختر التصريف الثالث المناسب.',
   ['took','taken','take','taking'],
   'taken',
   'تصريفات الفعل take ثم took ثم taken. يأتي التصريف الثالث taken بعد were في المبني للمجهول.',
  ],
  [
   'Maha writes the class newsletter.\nأي صيغة صحيحة وتذكر من يكتب النشرة؟',
   ['The class newsletter is written by Maha.','The class newsletter was written by Maha.','The class newsletter is wrote by Maha.','The class newsletter is written for Maha.'],
   'The class newsletter is written by Maha.',
   'writes مضارع بسيط وthe class newsletter مفرد، لذلك نقول is written. وتدل by Maha على أن مها هي من تكتب النشرة.',
  ],
 ],
 [
  [
   'Did they invite you to the school show?\nاختر صيغة السؤال في المبني للمجهول.',
   ['Was you invited to the school show?','Were you invited to the school show?','Are you invited to the school show?','Did you invited to the school show?'],
   'Were you invited to the school show?',
   'Did تحدد الماضي البسيط. عند تقديم you نستعمل Were، ثم يوضع التصريف الثالث invited. تبقى الجملة سؤالًا.',
  ],
  [
   'Do people recycle paper here?\nاختر السؤال الذي يحافظ على المضارع البسيط.',
   ['Was paper recycled here?','Is paper recycle here?','Are paper recycled here?','Is paper recycled here?'],
   'Is paper recycled here?',
   'Do تحدد المضارع البسيط. نعامل paper معاملة المفرد، فنقدّم Is، ثم paper، ثم التصريف الثالث recycled.',
  ],
  [
   'Have the workers fixed the door?\nما السؤال في المبني للمجهول في الزمن نفسه؟',
   ['Was the door fixed?','Have the door been fixed?','Has the door been fixed?','Has the door fixed?'],
   'Has the door been fixed?',
   'Have مع fixed تدل على المضارع التام. مع الفاعل الجديد the door نستخدم Has في البداية، ثم the door، ثم been fixed.',
  ],
  [
   'The model plane was flown by Sami.\nاختر الجملة في المبني للمعلوم.',
   ['Sami flew the model plane.','Sami flown the model plane.','Sami flies the model plane.','The model plane flew Sami.'],
   'Sami flew the model plane.',
   'Sami هو من قام بالفعل، فيعود إلى البداية. تدل was flown على الماضي، لذلك نختار التصريف الثاني flew في المبني للمعلوم.',
  ],
  [
   'The rooms have been cleaned by Huda.\nاختر الجملة في المبني للمعلوم.',
   ['Huda have cleaned the rooms.','Huda cleaned the rooms.','Huda has been cleaned the rooms.','Huda has cleaned the rooms.'],
   'Huda has cleaned the rooms.',
   'نعيد Huda إلى البداية. نستخدم has مع هدى لأنها مفرد، ثم cleaned للمحافظة على المضارع التام في المبني للمعلوم.',
  ],
  [
   'Lunch is prepared by my aunt every day.\nأي جملة في المعلوم تحافظ على الزمن والفاعل؟',
   ['My aunt prepared lunch every day.','My aunt prepares lunch every day.','My aunt prepare lunch every day.','My aunt is prepared lunch every day.'],
   'My aunt prepares lunch every day.',
   'my aunt هي من تُعد الغداء. الجملة في المضارع البسيط، لذلك نضيف s للفعل مع الفاعل المفرد فنقول prepares.',
  ],
  [
   'The window was broken.\nاختر صيغة معلومة مناسبة عندما تجهل من كسر النافذة.',
   ['The window broke someone.','Someone has broken the window.','Someone broke the window.','Someone broken the window.'],
   'Someone broke the window.',
   'يمكن أن نستعمل Someone لأن من قام بالفعل غير معروف. was broken تدل على الماضي البسيط، ولذلك يأتي broke في الجملة المعلومة.',
  ],
 ],
];

let nextId=1;
const questions:QuizQuestion[]=practice.flatMap((items,lesson)=>items.map(([prompt,options,correct,reason])=>({
 id:nextId++,lesson,prompt,options,answer:options.indexOf(correct),reason,
})));

export const passiveVoiceCourse:TeacherCourse={
 id:PASSIVE_VOICE_COURSE_ID,
 grade:'grade-9',
 title:'المبني للمجهول',
 description:'حدّد المفعول به، واعرف الزمن من الفعل والمساعد، وحوّل الجمل والأسئلة بين المعلوم والمجهول. ٢٤ سؤالًا مع تصحيح وشرح السبب.',
 published:1,
 updated:'2026-12-24',
 definition:{lessons,questions},
};
