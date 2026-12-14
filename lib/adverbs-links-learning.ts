export const ADVERBS_LINKS_COURSE_ID='adverbs-and-linkers-grade-4';
// Piper en_US-ljspeech-medium, trained on the public-domain LJ Speech dataset.
export const ADVERBS_LINKS_WORD_BANK='/lessons/adverbs-links-words.json';

export const adverbWords=[
 {word:'happily',meaning:'بسعادة',example:'Sara is playing happily.',translation:'تلعب سارة بسعادة.'},
 {word:'badly',meaning:'بطريقة سيئة',example:'Omar is playing the guitar badly.',translation:'يعزف عمر على الغيتار بطريقة سيئة.'},
 {word:'carefully',meaning:'بحذر أو بعناية',example:'He is carrying the glass carefully.',translation:'يحمل الكوب الزجاجي بحذر.'},
 {word:'quietly',meaning:'بصوت خافت أو بهدوء',example:'She is talking quietly.',translation:'تتحدث بصوت خافت.'},
 {word:'loudly',meaning:'بصوت مرتفع',example:'He is playing music loudly.',translation:'يشغّل الموسيقى بصوت مرتفع.'},
 {word:'slowly',meaning:'ببطء',example:'He is running slowly.',translation:'يركض ببطء.'},
 {word:'quickly',meaning:'بسرعة',example:'He is walking quickly.',translation:'يمشي بسرعة.'},
 {word:'Luckily',meaning:'لحسن الحظ',example:'Luckily, Huda caught the ball.',translation:'لحسن الحظ، أمسكت هدى بالكرة.'},
];

export const linkerWords=[
 {word:'and',meaning:'و',purpose:'إضافة فكرة',example:'I swim and play tennis on Saturdays.',translation:'أسبح وألعب التنس أيام السبت.'},
 {word:'but',meaning:'لكن',purpose:'تأتي بين فكرتين متضادتين',example:'I want to ride my bike, but it is too hot.',translation:'أريد ركوب دراجتي، لكن الجو حار جدًّا.'},
 {word:'because',meaning:'لأنّ',purpose:'ذكر السبب',example:'I went to the mall because I needed new clothes.',translation:'ذهبت إلى مركز التسوق لأنني كنت أحتاج إلى ملابس جديدة.'},
 {word:'so',meaning:'لذلك',purpose:'ذكر النتيجة',example:'I want to learn the guitar, so I am taking lessons.',translation:'أريد أن أتعلم العزف على الغيتار، لذلك أحضر دروسًا.'},
 {word:'when',meaning:'عندما',purpose:'تحديد وقت الحدث',example:'When I need help with my model city, I ask my friend.',translation:'عندما أحتاج إلى مساعدة في مجسّم مدينتي، أطلبها من صديقي.'},
];

export const causeAndResult=[
 {word:'because',before:'We stayed home',after:'it was raining.',clause:'السبب بعد الرابط',translation:'بقينا في المنزل لأن المطر كان يهطل.'},
 {word:'so',before:'It was raining,',after:'we stayed home.',clause:'النتيجة بعد الرابط',translation:'كان المطر يهطل، لذلك بقينا في المنزل.'},
] as const;
