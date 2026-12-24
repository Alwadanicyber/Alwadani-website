export const PASSIVE_VOICE_COURSE_ID='passive-voice-grade-9';
export const PASSIVE_WRITING_MAX_LENGTH=300;

const negativeContractions:Record<string,string>={
 dont:'do not',doesnt:'does not',didnt:'did not',
 isnt:'is not',arent:'are not',wasnt:'was not',werent:'were not',
 hasnt:'has not',havent:'have not',hadnt:'had not',
};

export function normalizePassiveWriting(value:string){
 return value.normalize('NFKC').toLowerCase()
  .replace(/\p{Cf}/gu,'')
  .replace(/[’‘ʼ]/g,"'")
  .replace(/\b(?:don|doesn|didn|isn|aren|wasn|weren|hasn|haven|hadn)[\p{P}\s]*t\b/gu,
   contraction=>negativeContractions[contraction.replace(/[\p{P}\s]/gu,'')])
  .replace(/\b([a-z]+)'ve\b/g,'$1 have')
  .replace(/\b(you|we|they)'re\b/g,'$1 are')
  .replace(/\bi'm\b/g,'i am')
  .replace(/\p{P}/gu,' ')
  .trim().replace(/\s+/g,' ');
}

export const objectExample=[
 {part:'Ali',role:'الفاعل',explanation:'نسأل من فتح الباب؟ الجواب Ali، فهو من قام بالفعل.'},
 {part:'opened',role:'الفعل',explanation:'كلمة opened تعني «فتحَ». استُعملت هنا في التصريف الثاني، فنعرف أن الجملة في الماضي البسيط.'},
 {part:'the door.',role:'المفعول به',explanation:'نسأل ماذا فتح عليّ؟ الجواب the door. ننقل العبارة كاملة إلى بداية الجملة عند التحويل.'},
];

export const placeExample=[
 {part:'They',role:'الفاعل',explanation:'نسأل من قام بالفعل؟ الفاعل هنا هو They.'},
 {part:'have made',role:'الفعل',explanation:'نجد الفعل have made. وجود have مع التصريف الثالث made يدل على المضارع التام.'},
 {part:'many changes',role:'المفعول به',explanation:'نسأل ماذا أحدثوا؟ الإجابة many changes. ننقل العبارة كاملة لتصبح الفاعل النحوي في المبني للمجهول.'},
 {part:'in our city.',role:'المكان',explanation:'نسأل أين حدثت التغييرات؟ عبارة in our city تحدد المكان. بعد التحويل، يمكنك وضعها في بداية الجملة أو في نهايتها.'},
];

export const passiveTenses=[
 {
  id:'present',label:'المضارع البسيط',english:'Simple present',
  signal:'نبحث عن الفعل بصيغته الأساسية أو مع s، وعن do أو does في السؤال. كلمات مثل every day تساعدنا على فهم العادة.',
  verb:'checks',time:' every day.',singular:'is',plural:'are',
  agreement:['am','is','are'],
 },
 {
  id:'past',label:'الماضي البسيط',english:'Simple past',
  signal:'نبحث عن التصريف الثاني مثل wrote أو cleaned. في السؤال تدل Did على الماضي، ويأتي بعدها الفعل بصيغته الأساسية.',
  verb:'checked',time:' yesterday.',singular:'was',plural:'were',
  agreement:['was','was','were'],
 },
 {
  id:'perfect',label:'المضارع التام',english:'Present perfect',
  signal:'نبحث عن has أو have يتبعها التصريف الثالث مثل has written أو have seen. عند التحويل نضيف been ونختار has أو have حسب الفاعل الجديد.',
  verb:'has checked',time:'.',singular:'has been',plural:'have been',
  agreement:['have been','has been','have been'],
 },
] as const;

export const objectPronouns=[
 ['me','I'],
 ['him','he'],
 ['her','she'],
 ['us','we'],
 ['them','they'],
 ['you','you'],
 ['it','it'],
] as const;

export const passiveVerbForms=[
 ['make','made','made'],
 ['write','wrote','written'],
 ['break','broke','broken'],
 ['take','took','taken'],
 ['steal','stole','stolen'],
 ['fly','flew','flown'],
 ['invite','invited','invited'],
] as const;
