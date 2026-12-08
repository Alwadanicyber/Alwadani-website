import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {canTakeVideoQuiz,coveredTime,isVideoComplete,lessonLetters,mergeWatchRanges,readWatchRanges,videoByteRange,videoFileSignature,videoLargeFileLimit,videoLessonName,videoMultipartChunkSize,videoQuestions,videoQuestionsPerLetter} from '../lib/reading-video.ts';

const banks=new Map();
function clipBytes(clip){
 if(!banks.has(clip.bank)){
  banks.set(clip.bank,JSON.parse(readFileSync(new URL(`../public/reading/voice-v3/${clip.bank}.json`,import.meta.url),'utf8')));
 }
 const data=banks.get(clip.bank)[clip.key];
 assert(data,`Missing audio: ${clip.bank}/${clip.key}`);
 const bytes=Buffer.from(data,'base64');
 assert(bytes.length>1000&&((bytes[0]===0xff&&(bytes[1]&0xe0)===0xe0)||bytes.subarray(0,3).toString()==='ID3'));
 return data;
}

assert.equal(videoQuestionsPerLetter,4);
for(const [letters,sounds,words] of [
 ['ABCDEFG',['æ','b','k','d','ɛ','f','ɡ'],['Ant','Bag','Cat','Duck','Egg','Fox','Gap']],
 ['HIJKLM',['h','ɪ','dʒ','k','l','m'],['Hat','In','Jam','Kid','Leg','Map']],
]){
 const questions=videoQuestions(letters),wordRoundStart=letters.length*3;
 assert.equal(questions.length,letters.length*4);
 assert.equal(new Set(questions.map(q=>q.id)).size,questions.length);
 assert.deepEqual(questions.slice(0,wordRoundStart).map(q=>q.id),['sound','word','choose'].flatMap(step=>[...letters].map(letter=>`${step}-${letter}`)));
 assert.deepEqual(questions.slice(wordRoundStart).map(q=>q.id),[...letters].map(letter=>`pronounce-${letter}`));
 assert.deepEqual(questions.slice(wordRoundStart).map(q=>q.word),words);
 for(const [index,letter] of [...letters].entries()){
  const [sound,word,choose,pronounce]=questions.filter(q=>q.id.endsWith('-'+letter));
  assert.equal(sound.sound,sounds[index]);
  assert.equal(sound.audio.key,`sound-${letter.toLowerCase()}`);
  clipBytes(sound.audio);
  clipBytes(word.audio);
  assert.equal(sound.options[sound.answer].label,letter);
  assert.equal(word.options[word.answer].label,letter);
  assert.equal(choose.letter,letter);
  assert.equal(choose.options[choose.answer].audio.key,`word-${choose.example}`);
  assert.equal(new Set(choose.options.map(option=>clipBytes(option.audio))).size,3);
  assert.equal(pronounce.options[pronounce.answer].audio.key,`word-${pronounce.word.toLowerCase()}`);
  assert.equal(new Set(pronounce.options.map(option=>clipBytes(option.audio))).size,3);
 }
}
assert.equal(videoLessonName(1),'الدرس الأول من دورة القراءة');
assert.equal(videoLessonName(2),'الدرس الثاني من دورة القراءة');
assert.deepEqual(videoQuestions('ABCDEFG').find(q=>q.id==='pronounce-B').options.map(option=>option.audio.key),['word-pig','word-big','word-bag']);
assert.deepEqual(videoQuestions('BE').slice(6).map(q=>q.id),['pronounce-B','pronounce-E']);
assert.equal(videoQuestions('C').length,4);
for(const question of videoQuestions('CK').filter(q=>q.id.startsWith('sound-'))){
 assert.equal(question.options.filter(option=>option.label==='C'||option.label==='K').length,1);
}
assert.notEqual(clipBytes({bank:'aep-focus',key:'sound-m'}),clipBytes({bank:'aep-focus',key:'sound-n'}));
assert.equal(lessonLetters('GBB'),'BG');
assert.equal(lessonLetters('MLKJIIH'),'HIJKLM');
assert.equal(lessonLetters('GX'),null);
assert.equal(lessonLetters('A<img'),null);

const watched=mergeWatchRanges([[8_000,10_000],[0,3_000],[1_000,2_500]]);
assert.deepEqual(watched,[[0,3_000],[8_000,10_000]]);
assert.equal(coveredTime(watched),5_000);
assert(!isVideoComplete(watched,10_000));
assert(canTakeVideoQuiz(coveredTime(watched),10_000));
assert(!canTakeVideoQuiz(coveredTime(watched),10_001));
assert(canTakeVideoQuiz(5_001,10_001));
assert(!canTakeVideoQuiz(coveredTime(mergeWatchRanges([[0,3_000],[0,3_000]])),10_000));
assert(isVideoComplete(mergeWatchRanges([...watched,[3_000,8_000]]),10_000));
assert.equal(coveredTime(mergeWatchRanges([...watched,...watched])),5_000);
assert.equal(readWatchRanges([[0,10_600]],10_000),null);
assert.deepEqual(readWatchRanges([[9_000,10_100]],10_000),[[9_000,10_000]]);
assert.deepEqual(videoByteRange('bytes=1499995-1500004',3000000),{start:1499995,end:1500004,partial:true});
assert.deepEqual(videoByteRange('bytes=-5',100),{start:95,end:99,partial:true});
assert.equal(videoByteRange('bytes=100-',100),null);
assert.equal(videoByteRange('bytes=0-1,3-4',100),null);
assert(videoLargeFileLimit>1024**3);
assert(videoMultipartChunkSize>=5*1024**2&&Math.ceil(videoLargeFileLimit/videoMultipartChunkSize)<10_000);
assert(videoFileSignature(new Uint8Array([0,0,0,32,102,116,121,112]),'video/mp4'));
assert(!videoFileSignature(new Uint8Array(8),'video/mp4'));
assert.deepEqual(videoByteRange('bytes=1100000000-1100000127',videoLargeFileLimit),{start:1100000000,end:1100000127,partial:true});
console.log('PASS: video quiz audio, watch coverage, and multipart and range limits for files above 1 GB');
