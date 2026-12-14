import {ADVERBS_LINKS_COURSE_ID,adverbWords,linkerWords} from './adverbs-links-learning';
import type {Lesson,QuizQuestion,TeacherCourse} from './course-types';

const lessons:Lesson[]=[
 {
  title:'المفردات',en:'Vocabulary',tag:'01',
  intro:'اربط كل كلمة بالمشهد الذي تعبّر عنه. اسمع الجملة واقرأ معناها، ثم قلها بنفسك.',
  formula:'How? → quickly, slowly, carefully…',
  rules:adverbWords.map(({word,meaning,example})=>[word,meaning,example]),
  note:'اسأل «كيف حدث الفعل؟». كلمة quietly تصف الصوت، وكلمة slowly تصف السرعة.',
  example:'Can you run quickly? Yes, I can.',
  translation:'هل تستطيع الركض بسرعة؟ نعم، أستطيع.',
 },
 {
  title:'الأحوال',en:'Adverbs',tag:'02',
  intro:'الصفة تصف شخصًا أو شيئًا. الحال يبيّن غالبًا كيف حدث الفعل. اسأل How? لتجد الحال.',
  formula:'adjective + -ly → adverb',
  rules:[
   ['الصفة والحال','كلمة quick تصف عليًا. كلمة quickly تبيّن كيف يركض.','Ali is quick. / Ali runs quickly.'],
   ['أضف ‎-ly‎','نضيف ly إلى كثير من الصفات. نكتب carefully بحرفَي l متتاليين لأن careful تنتهي بـ l وly تبدأ بـ l.','slow → slowly · careful → carefully'],
   ['إذا انتهت الصفة بساكن ثم y','نحوّل y إلى i ثم نضيف ly.','happy → happily · lucky → luckily'],
   ['أين نضع الحال؟','يأتي الحال غالبًا بعد الفعل. وإذا ذكرنا ما وقع عليه الفعل أولًا، يأتي الحال بعده.','She walks slowly. / She carries the glass carefully.'],
   ['ماذا تفعل Luckily؟','تقول إن ما حدث كان محظوظًا. نراها كثيرًا في أول الجملة مع فاصلة.','Luckily, we found the lost bag.'],
  ],
  note:'في She is happy تصف happy شعورها. في She plays happily تخبرنا happily كيف تلعب.',
  example:'She is a careful painter. She paints carefully.',
  translation:'هي رسامة منتبهة. ترسم بعناية.',
 },
 {
  title:'الروابط',en:'Conjunctions',tag:'03',
  intro:'نربط الكلمات أو أجزاء الجملة. اختر الرابط حسب العلاقة بين الفكرتين.',
  formula:'and · but · because · so · when',
  rules:linkerWords.map(({word,meaning,purpose,example})=>[word,meaning+' · '+purpose,example]),
  note:'بعد because اقرأ السبب وأجب عن «لماذا؟». بعد so اقرأ النتيجة وأجب عن «ماذا حدث بسبب ذلك؟».',
  example:'It was raining, so we stayed home.',
  translation:'كان المطر يهطل، لذلك بقينا في المنزل.',
 },
 {
  title:'لعبة البالونات',en:'Balloon Game',tag:'04',
  intro:'اقرأ الجملة أسفل البالونات واضغط الكلمة المناسبة. عندما تصيب، تنفجر البالونة وتسقط الكلمة في الفراغ ثم تظهر الجملة التالية.',
  formula:'Read → Pop → Complete',
  rules:[['عند الخطأ','اقرأ الجملة المصحّحة وسبب الاختيار، ثم اضغط «فهمت، تابع».','']],
  note:'',
  example:'She is reading ___.',
  translation:'يمكن أن تكمّلها بكلمة quietly إذا كانت تقرأ بهدوء.',
 },
];

type QuestionRow=[prompt:string,options:string[],correct:string,reason:string];
const vocabulary:QuestionRow[]=[
 ['أي كلمة تعني «بسرعة»؟',['slowly','quickly','quietly'],'quickly','quickly تصف الحركة السريعة. slowly تعني ببطء، وquietly تصف انخفاض الصوت.'],
 ['أي كلمة تناسب شخصًا يحمل كوبًا بحذر؟',['loudly','badly','carefully'],'carefully','carefully تعني بحذر أو بعناية. loudly تعني بصوت مرتفع، وbadly تعني بطريقة سيئة.'],
 ['أي كلمة تناسب الحديث بصوت خافت؟',['quietly','quickly','happily'],'quietly','quietly تصف الصوت الخافت. quickly للسرعة، وhappily تدل على السعادة أثناء الفعل.'],
 ['أي كلمة تعني «لحسن الحظ»؟',['badly','Luckily','happily'],'Luckily','Luckily تعبّر عن حدث موفّق. badly تصف أداءً سيئًا، وhappily تصف كيف يفعل الشخص شيئًا بسعادة.'],
];
const adverbs:QuestionRow[]=[
 ['Ali is quick. Ali runs ___.\nاختر صيغة الحال من quick.',['quick','quickly','quickily'],'quickly','كيف يركض؟ نضيف ly إلى quick فنحصل على quickly. كلمة quick صفة، وquickily فيها i زائدة.'],
 ['The children are playing ___.\nاختر صيغة الحال من happy.',['happy','happyly','happily'],'happily','نحوّل y إلى i ثم نضيف ly، فتصبح happily. كلمة happy صفة، وhappyly أبقت y في مكانها.'],
 ['She carries the glass ___.\nاختر صيغة الحال من careful.',['carefully','carefuly','careful'],'carefully','نضيف ly إلى careful، فيلتقي حرفا l. carefuly ينقصها l، وكلمة careful صفة تصف الشخص.'],
 ['Huda is ___. She is smiling.\nاختر الصفة التي تصف شعورها.',['happily','happy','quickly'],'happy','بعد is نحتاج صفة تصف شعور هدى. happily وquickly حالان يصفان كيف يجري فعل، مثل plays happily.'],
];
const linkers:QuestionRow[]=[
 ['I like apples ___ bananas.\nأضف شيئًا آخر تحبه.',['but','because','and'],'and','and تضيف شيئًا إلى آخر. but تقابل بين فكرتين، وbecause تحتاج سببًا يفسّر الفكرة.'],
 ['I can run, ___ I can’t swim.\nاختر رابط المقابلة.',['but','so','when'],'but','but تربط بين ما أستطيع فعله وما لا أستطيع فعله. so تقدّم نتيجة، وwhen تحدّد الوقت.'],
 ['Sara went to the mall ___ she needed a new coat.\nلماذا ذهبت إلى مركز التسوق؟',['when','because','so'],'because','حاجتها إلى معطف هي سبب ذهابها. because تقدّم هذا السبب، وso تقدّم نتيجة بعد السبب، وwhen تُستعمل للوقت.'],
 ['It was late, ___ we went home.\nماذا فعلنا بسبب تأخّر الوقت؟',['because','but','so'],'so','عدنا إلى المنزل نتيجة لتأخّر الوقت. نذكر السبب قبل so والنتيجة بعدها. because تعكس العلاقة هنا، وbut تعرض مقابلة.'],
 ['He got off the bus ___ it stopped.\nحدّد متى نزل.',['when','but','so'],'when','when تُحدّد وقت نزوله، وهو لحظة توقّف الحافلة. but للمقابلة، وso تضع النتيجة بعد السبب.'],
 ['أي جملة تضع السبب بعد because؟',[
  'I stayed home because it was raining.',
  'It was raining because I stayed home.',
  'It was raining, so I stayed home.',
 ],'I stayed home because it was raining.','هطول المطر هو السبب، والبقاء في المنزل هو النتيجة. الجملة الثانية تعكس العلاقة. الجملة التي فيها so صحيحة أيضًا، وتضع النتيجة بعد الرابط.'],
];
const balloons:QuestionRow[]=[
 ['Sara is smiling. She is playing ___.\nصفْ لعبها بسعادة.',['badly','happily','quietly'],'happily','ابتسامة سارة تناسب happily التي تعني بسعادة. badly للأداء السيئ، وquietly للصوت الخافت.'],
 ['We missed every note. We played the song ___.\nصفْ أداءنا بطريقة سيئة.',['quickly','happily','badly'],'badly','ذكرنا أننا أخطأنا في كل نغمة، لذلك نحتاج badly لوصف الأداء. quickly للسرعة، وhappily للسعادة.'],
 ['The box is full of eggs. Lift it ___.\nارفعه بحذر حتى لا ينكسر البيض.',['carefully','loudly','badly'],'carefully','carefully تصف رفع الصندوق بحذر. loudly تتعلّق بالصوت، وbadly تعني بطريقة سيئة.'],
 ['The baby is asleep. Please speak ___.\nاختر الحال الذي يناسب صوتًا خافتًا.',['slowly','loudly','quietly'],'quietly','يحتاج الطفل إلى صوت خافت كي لا يستيقظ. quietly تصف انخفاض الصوت. slowly تصف البطء، وloudly تعني العكس.'],
 ['Everyone can hear him. He is singing ___.\nصفْ صوت الغناء المرتفع.',['loudly','quietly','slowly'],'loudly','loudly تعني بصوت مرتفع، لذلك يسمعه الجميع. quietly تصف الصوت الخافت، وslowly تصف السرعة.'],
 ['The turtle moves ___.\nاختر الكلمة التي تصف حركة بطيئة.',['quickly','slowly','loudly'],'slowly','نقول slowly لوصف حركة السلحفاة البطيئة. quickly للحركة السريعة، وloudly للصوت المرتفع.'],
 ['We have one minute. Walk ___!\nتحرّك بسرعة حتى تصل في الوقت.',['quick','slowly','quickly'],'quickly','كيف نمشي؟ بسرعة، أي quickly. كلمة quick صفة، وslowly تعني ببطء.'],
 ['___, I found my lost schoolbag.\nأخبرنا بأن العثور عليها كان لحسن الحظ.',['Luckily','Quietly','Badly'],'Luckily','العثور على الحقيبة حدث موفّق، ولذلك نبدأ بـ Luckily مع فاصلة. Quietly وBadly تصفان طريقة عمل شيء.'],
 ['Mona has a pencil ___ a ruler.\nأضف أداة أخرى معها.',['but','and','when'],'and','نربط أداتين معًا بـ and. but للمقابلة، وwhen تتبعها عبارة تبيّن الوقت.'],
 ['I want to play outside, ___ it is raining.\nقابلْ بين رغبتك والجو.',['so','because','but'],'but','but تبرز المقابلة بين الرغبة في اللعب والمطر. المطر هنا ليس نتيجة للرغبة ولا سببًا لها.'],
 ['I took an umbrella ___ it was raining.\nاذكر سبب أخذ المظلّة.',['because','so','but'],'because','المطر سبب أخذ المظلّة، فنضع because قبل السبب. بعد so نذكر النتيجة، وbut للمقابلة.'],
 ['It was raining, ___ I took an umbrella.\nاذكر ما حدث نتيجة للمطر.',['when','so','because'],'so','أخذ المظلّة نتيجة للمطر. نذكر السبب أولًا ثم so ثم النتيجة. because تجعل أخذ المظلّة سببًا للمطر، وwhen تحدّد الوقت.'],
 ['___ the bell rings, we go to class.\nحدّد متى نذهب إلى الصف.',['So','But','When'],'When','نذهب إلى الصف عند سماع الجرس. When تحدّد الوقت، وSo تُستعمل هنا لتقديم نتيجة بعد سبب، وBut للمقابلة.'],
];

const questions:QuizQuestion[]=[];
for(const [lesson,rows] of [vocabulary,adverbs,linkers,balloons].entries()){
 for(const [prompt,options,correct,reason] of rows){
  questions.push({
   id:questions.length+1,lesson,prompt,options,answer:options.indexOf(correct),reason,
   ...(rows===balloons?{kind:'word-balloon'}:{}),
  });
 }
}

export const adverbsLinksCourse:TeacherCourse={
 id:ADVERBS_LINKS_COURSE_ID,
 grade:'grade-4',
 title:'الأحوال والروابط',
 description:'مفردات الصف الرابع بالنطق والترجمة، شرح الأحوال والروابط، أسئلة مع التصحيح، ولعبة بالونات تُكمل فيها الجمل.',
 published:1,
 definition:{lessons,questions},
 updated:'2026-12-14',
};
