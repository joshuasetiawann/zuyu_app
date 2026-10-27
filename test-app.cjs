// Run: node test-app.cjs. No packages or network required.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const {createHash} = require('node:crypto');
const core = require('./app.js');
const course = JSON.parse(fs.readFileSync(__dirname+'/course.json','utf8'));
const {words,units} = course;
function playableMp3(bytes) {
  if(!bytes.some(byte=>byte!==0))return false;
  // Hash equality alone cannot distinguish an official recording from a blank response.
  const frameLength=offset=>{
    if(offset+4>bytes.length||bytes[offset]!==255||(bytes[offset+1]&224)!==224)return 0;
    const version=(bytes[offset+1]>>3)&3,layer=(bytes[offset+1]>>1)&3;
    const rateIndex=(bytes[offset+2]>>2)&3,bitrateIndex=bytes[offset+2]>>4;
    if(version===1||layer!==1||rateIndex===3||bitrateIndex===0||bitrateIndex===15)return 0;
    const bitrate=(version===3?[0,32,40,48,56,64,80,96,112,128,160,192,224,256,320]:[0,8,16,24,32,40,48,56,64,80,96,112,128,144,160])[bitrateIndex];
    const rate=[44100,48000,32000][rateIndex]/(version===3?1:version===2?2:4);
    return Math.floor((version===3?144:72)*bitrate*1000/rate)+((bytes[offset+2]>>1)&1);
  };
  let start=0;
  if(bytes.subarray(0,3).toString('ascii')==='ID3'){
    if(bytes.length<10||bytes.subarray(6,10).some(byte=>byte&128))return false;
    start=10+bytes[6]*2097152+bytes[7]*16384+bytes[8]*128+bytes[9]+(bytes[5]&16?10:0);
  }
  for(let offset=start;offset+4<bytes.length;offset++){
    const length=frameLength(offset);
    if(length&&offset+length+4<=bytes.length&&frameLength(offset+length))return true;
  }
  return false;
}
function audioContainer(bytes){
  if(playableMp3(bytes))return 'audio/mpeg';
  // Some original server downloads are WebM/Opus with a misleading .mp3 name.
  if(bytes.subarray(0,4).equals(Buffer.from([26,69,223,163]))&&
    ['webm','A_OPUS','OpusHead'].every(signature=>bytes.includes(Buffer.from(signature)))&&
    bytes.includes(Buffer.from([31,67,182,117])))return 'audio/webm';
  return null;
}
assert.equal(playableMp3(Buffer.alloc(8000)),false,'All-zero downloads must never count as pronunciation audio');
assert.equal(playableMp3(Buffer.from('ID3'+String.fromCharCode(3,0,0,0,0,0,0))),false,'A tag without MPEG frames is not playable audio');
assert.equal(audioContainer(Buffer.alloc(8000)),null);
const s = core.fresh();
assert.equal(s.version,3);
assert.equal(s.courseId,'amis-siwkolan-dictionary-v1');
assert.equal(course.courseId,s.courseId);
assert.equal(course.dialect,'秀姑巒阿美語');
assert.equal(course.tribeId,'e68273b9-1f2b-4c42-8d95-f52189ab24b7');
assert.equal(course.dialectId,'f99fc697-c951-4087-9428-7c0f00ab9b41');
const now = new Date(2026,8,28,12);
const session = (correct=8,unit=0,mode='lesson') => ({mode,unit,questions:Array.from({length:8},()=>({id:words[0].id})),results:Array.from({length:8},(_,i)=>({id:words[0].id,ok:i<correct})),committed:false});
const a = session();
let result = core.finish(s,a,now);
assert.equal(result.coins,60,'First pass + daily reward');
assert.equal(s.xp,40);
assert.equal(core.finish(s,a,now),null,'Double completion must never award twice');
assert.equal(s.coins,60);
result=core.finish(s,session(),now);
assert.equal(result.coins,16,'No repeat first-pass or daily bonus');
core.finish(s,session(5,1),now);
assert.equal(s.completed[1],undefined,'Failed unit must stay locked');
assert.equal(core.streak(s.days,now),1);
core.finish(s,session(6,1),new Date(2026,8,29,12));
assert.equal(core.streak(s.days,new Date(2026,8,29,12)),2);
assert.equal(core.streak(s.days,new Date(2026,8,30,12)),2,'Yesterday keeps streak alive');
assert.equal(core.streak(s.days,new Date(2026,9,1,12)),0,'Skipped day resets displayed streak');
assert.equal(core.normalize('  CA’AY!  '),"ca'ay");
assert.equal(core.normalize('  CAʼAY!  '),"ca'ay",'Dictionary modifier apostrophes accept ordinary keyboard apostrophes');
const id=words[0].id;
core.wordResult(s,id,true,1000);
assert.equal(s.words[id].due,86401000);
core.wordResult(s,id,false,2000);
assert.equal(s.words[id].box,0);
assert.equal(s.words[id].due,2000,'Wrong answers immediately due');
assert.equal(core.purchase(s,'friend'),false,'Insufficient balance rejected');
s.coins=100;
assert.equal(core.purchase(s,'bag'),true);
assert.equal(s.coins,20);
core.purchase(s,'bag');core.purchase(s,'bag');
assert.equal(s.coins,20,'Re-equipping never charges again');
assert.equal(s.owned.length,1);
s.hearts=1;s.heartAt=1000;
core.regenerate(s,3601000);
assert.equal(s.hearts,3,'Two hearts regenerate after one hour');
core.regenerate(s,0);
assert.equal(s.hearts,3,'Clock rollback never removes hearts');
core.finish(s,session(4,0,'review'),now);
assert.equal(s.hearts,5,'Review restores hearts');
assert.equal(core.validate(JSON.parse(JSON.stringify(s)),words,units).xp,s.xp,'Backup round trip');
assert.throws(()=>core.validate({...s,version:2},words,units),/其他課程/,'Nanshi backups cannot restore Siwkolan progress');
assert.throws(()=>core.validate({...s,courseId:'amis-nanshi-v1'},words,units),/其他課程/,'A different curriculum is rejected');
assert.throws(()=>core.validate({...s,courseId:undefined},words,units),'A backup must identify its curriculum');
for(const bad of [{...s,coins:-1},{...s,hearts:99},{...s,owned:['invented']},{...s,words:{bad:{}}},{...s,completed:{2:{best:8,date:'2026-09-28'}}},{...s,history:[{date:'broken'}]}])assert.throws(()=>core.validate(bad,words,units));
const active={...core.fresh(),session:{mode:'lesson',unit:0,questions:[{id:words[0].id,type:'listen',options:words.slice(0,4).map(w=>w.id)}],index:0,results:[],selected:'',checked:false,committed:false,started:Date.now()}};
assert.ok(core.validate(active,words,units).session);
active.session.index=1;
assert.throws(()=>core.validate(active,words,units),'Invalid resumable index rejected');
assert.ok(words.length>=100,'The dictionary curriculum contains substantial recorded learning material');
for(const w of words){
  assert.ok(w.text&&w.meaning);
  const source=new URL(w.source);
  assert.equal(source.hostname,'e-dictionary.ilrdf.org.tw','Each word links directly to the requested dictionary');
  assert.equal(source.searchParams.get('tribeId'),'e68273b9-1f2b-4c42-8d95-f52189ab24b7');
  assert.equal(source.searchParams.get('keyword'),w.text,'Source links open the exact dictionary headword');
  assert.match(w.audio,/^data:audio\/[\w.+-]+;base64,/);
  const bytes=Buffer.from(w.audio.split(',')[1],'base64');
  assert.ok(bytes.length>500,'Each word includes a usable embedded original recording');
  const mime=audioContainer(bytes);
  assert.ok(mime,'Word audio must contain valid MPEG frames or a recorded WebM/Opus stream: '+w.text);
  assert.equal(w.audioMime,mime,'Embedded audio MIME must describe the actual original bytes: '+w.text);
  assert.ok(w.audio.startsWith('data:'+mime+';base64,'));
  assert.equal(createHash('sha256').update(bytes).digest('hex'),w.sha256,'Embedded audio bytes match the verified dictionary recording hash');
  assert.equal(new URL(w.audioUrl).hostname,'sys-dictionary.ilrdf.org.tw','Pronunciation provenance identifies the official storage');
  assert.ok(!w.id.startsWith('d1c'),'Legacy Nanshi course identifiers must not leak into this course');
}
assert.equal(new Set(words.map(w=>w.id)).size,words.length);
assert.equal(course.wordCount,words.length);
console.log('PASS: completion, duplicate rewards, unlocks, dates/streak, spelling, spaced review, purchases, hearts, curriculum-specific backups, corrupt data, resume, '+words.length+' embedded dictionary recordings.');

assert.ok(units.every(u=>u.words.length===4 && u.words.every(id=>words.some(w=>w.id===id))));
assert.equal(new Set(units.flatMap(u=>u.words)).size,words.length,'Every dictionary word is taught in the lesson path');
assert.equal((course.conversations||[]).length,0,'Nanshi conversations must not remain in the dictionary curriculum');
const examples=[...(course.examples||[]),...words.flatMap(w=>(w.examples||[]).map(e=>({...e,word:w.id})))];
assert.ok(examples.length>0,'Dictionary examples accompany the new words');
assert.equal(course.exampleCount,examples.length);
assert.equal(course.recordedExampleCount,examples.filter(e=>e.audio).length);
for(const e of examples){
  assert.ok(e.text&&e.meaning);
  assert.equal(new URL(e.source).hostname,'e-dictionary.ilrdf.org.tw');
  if(e.audio){assert.match(e.audio,/^data:audio\/[\w.+-]+;base64,/);const bytes=Buffer.from(e.audio.split(',')[1],'base64');const mime=audioContainer(bytes);assert.ok(mime,'Example audio must contain valid MPEG frames or a recorded WebM/Opus stream: '+e.text);assert.equal(e.audioMime,mime,'Example MIME must describe the actual original bytes');assert.ok(e.audio.startsWith('data:'+mime+';base64,'));assert.equal(createHash('sha256').update(bytes).digest('hex'),e.sha256,'Embedded example audio matches its verified dictionary hash');}
}

const full = core.fresh();
for(const u of units) core.finish(full,session(8,u.id));
assert.equal(Object.keys(core.validate(full,words,units).completed).length,units.length);
console.log('PASS: all '+units.length+' units complete and backup round trip; '+examples.length+' official dictionary examples, no Nanshi conversations.');
