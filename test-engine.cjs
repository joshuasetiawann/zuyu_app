// Run: node test-engine.cjs — production curriculum, persistence and game rules.
'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const E=require('./engine.js');
const DATA=JSON.parse(fs.readFileSync(__dirname+'/course.json','utf8'));
const DAY=86400000;
let clock=new Date(2026,9,15,12).getTime();
const store=(entries={})=>{const data=new Map(Object.entries(entries));return {data,getItem:key=>data.get(key)||null,setItem:(key,value)=>data.set(key,value)};};
const create=(storage=store())=>E.create(DATA,storage,()=>clock);
function solve(e,correct=true) {
  const q=e.question();assert.ok(q);
  let value;
  if(q.type==='sentence')value=q.tokens.map((_,i)=>i);
  else if(q.type==='type')value=correct?e.wordById[q.id].text:'definitely-not-an-Amis-answer';
  else value=correct?q.id:q.options.find(id=>id!==q.id);
  if(!correct&&q.type==='sentence')value.reverse();
  const result=e.answer(value);assert.ok(result);return result;
}
function complete(e) {
  while(e.state.session){solve(e);e.advance();}
  return e.state.lastResult;
}
function roundTrip(e) {const result=e.previewImport(e.exportData());assert.equal(result.courseId,DATA.courseId);return result;}

const storage=store(),e=create(storage);
assert.equal(e.state.xp,0);assert.equal(e.state.shells,0);assert.equal(e.stats().streak,0);
assert.equal(e.stats().learned,0);assert.equal(e.stats().completed,0);assert.equal(e.stats().sessions,0);
assert.equal(e.chapters.length,24);assert.equal(e.chapters.flatMap(c=>c.units).length,142);
assert.equal(new Set(e.chapters.flatMap(c=>c.units)).size,142);
assert.equal(e.words.length,502);assert.equal(e.examples.length,454);
assert.equal(e.start('boss'),null,'Boss requires genuine lesson completion');
assert.equal(e.start('lesson',1),null,'A locked unit cannot be started');
assert.equal(e.updatePreferences({name:' 小鹿 ',goal:20,onboarded:true,sound:false,reduceMotion:true}),true);
assert.equal(e.state.name,'小鹿');assert.equal(e.stats().goalMinutes,5);
assert.equal(e.updatePreferences({goal:999}),false);
assert.equal(e.updatePreferences({name:'x'.repeat(25)}),false);
assert.equal(e.updatePreferences({xp:999999}),true);assert.equal(e.state.xp,0,'Preferences cannot change rewards');
for(const unit of e.units) {
  assert.ok(e.unlocked(unit.id));
  const s=e.start('lesson',unit.id);assert.equal(s.questions.length,8);
  assert.equal(e.finish(),null,'Unfinished sessions cannot award rewards');
  assert.ok(s.questions.every(q=>unit.words.includes(q.id)));
  s.introDone=true;s.branch='cards';e.save();
  for(const q of s.questions) {
    assert.equal(new Set(q.options).size,4);
    for(const key of ['text','meaning'])assert.equal(new Set(q.options.map(id=>E.normalize(e.wordById[id][key]))).size,4,'Visible options remain unambiguous');
    const r=solve(e);assert.equal(r.ok,true);
    const seen=e.state.words[q.id].seen;
    assert.equal(e.answer(q.id),null,'Repeated checking is ignored');
    assert.equal(e.state.words[q.id].seen,seen,'Double check does not inflate learning counts');
    e.advance();
  }
  assert.equal(e.state.lastResult.passed,true);
  assert.equal(e.state.lastResult.first,true);
  assert.equal(e.state.lastResult.shells,unit.id===0?60:40);
  const before=[e.state.xp,e.state.shells];e.finish();e.advance();
  assert.deepEqual([e.state.xp,e.state.shells],before,'Repeated finish/advance never pays again');
  roundTrip(e);
}
assert.equal(e.stats().completed,142);assert.equal(e.stats().learned,502);
assert.equal(e.stats().sessions,142);assert.equal(e.stats().answers,1136);assert.equal(e.stats().accuracy,100);
assert.equal(e.state.xp,5680);assert.equal(e.state.shells,5700);
assert.equal(storage.data.get(E.KEY).includes('base64'),false,'Learning backups never contain audio or curriculum');
assert.equal(e.nextUnit(),141);
e.start('lesson',0);assert.equal(complete(e).shells,16,'First-pass rewards cannot be farmed');
e.start('listen');assert.ok(e.state.session.questions.every(q=>q.type==='listen'));
assert.equal(complete(e).correct,8);assert.equal(e.quests().find(q=>q.id==='daily-listen').ready,true);
const quest=e.quests().find(q=>q.id==='daily-lesson'),beforeQuest=e.state.shells;
assert.equal(e.claimQuest(quest.id),true);assert.equal(e.claimQuest(quest.id),false);
assert.equal(e.state.shells,beforeQuest+quest.reward);
assert.equal(e.claimQuest('does-not-exist'),false);
assert.equal(e.claimQuest('daily-match'),false,'Incomplete quest stays unclaimable');
assert.equal(e.claimQuest('weekly-xp'),true);assert.equal(e.claimQuest('weekly-xp'),false);

// Native sentence recordings and token strings are always the exact source example.
e.start('sentence');assert.ok(e.state.session.questions.length>=3&&e.state.session.questions.length<=5);
for(const q of e.state.session.questions) {
  assert.equal(e.exampleById[q.exampleId].word,q.id);
  assert.equal(q.tokens.join(' '),e.exampleById[q.exampleId].text.match(/\S+/g).join(' '));
  assert.equal(new Set(q.choices).size,q.tokens.length);
  assert.equal(e.arrange(q.choices[0]).length,1);e.arrange(q.choices[0]);assert.equal(e.state.session.order.length,1);
  assert.equal(e.removeToken(0).length,0);
  for(let i=0;i<q.tokens.length;i++)e.arrange(i);
  assert.equal(e.answer(e.state.session.order).ok,true);
  e.advance();
}
assert.equal(e.state.lastResult.mode,'sentence');assert.equal(e.state.lastResult.passed,true);roundTrip(e);

// Pair selection, a mistaken pair, once-per-word assessment and immediate completion.
e.start('match');const pairIds=e.state.session.questions.map(q=>q.id);
const seenBefore=Object.fromEntries(pairIds.map(id=>[id,e.state.words[id]?.seen||0]));
assert.equal(e.matchPick('text',pairIds[0]).ok,null);
assert.equal(e.matchPick('meaning',pairIds[1]).ok,false);
assert.equal(e.state.session.mistakes,1);
for(const id of pairIds){e.matchPick('left',id);assert.equal(e.matchPick('right',id).ok,true);}
assert.equal(e.state.session,null);assert.equal(e.state.lastResult.mode,'match');assert.equal(e.state.lastResult.correct,3);
for(const id of pairIds)assert.equal(e.state.words[id].seen,seenBefore[id]+1,'Each pair assessed once despite retries');
assert.equal(e.matchPick('left',pairIds[0]),null);assert.equal(e.claimQuest('daily-match'),true);roundTrip(e);

// Boss must fail on the last heart; ordinary practice stays available.
let seed=roundTrip(e);seed.hearts=1;seed.heartAt=clock;e.importData(seed);
e.start('boss');assert.equal(solve(e,false).ok,false);assert.equal(e.state.hearts,0);assert.equal(e.state.session.failed,true);
e.advance();assert.equal(e.state.lastResult.failed,true);assert.equal(e.state.lastResult.passed,false);assert.equal(e.state.lastResult.total,8);
assert.equal(e.start('boss'),null);
e.start('lesson',0);assert.equal(e.state.session.practice,true);solve(e,false);assert.equal(e.state.hearts,0);
e.start('review');assert.equal(complete(e).correct,8);assert.equal(e.state.hearts,4,'Review restores genuine hearts');
e.start('boss');complete(e);assert.equal(e.state.bossWins,1);roundTrip(e);

// Regeneration uses elapsed time, preserves fractions and rejects clock rollback damage.
const regen=create();seed=roundTrip(regen);seed.hearts=1;seed.heartAt=clock;regen.importData(seed);
clock+=45*60000;regen.syncDay();assert.equal(regen.state.hearts,2);assert.equal(regen.state.heartAt,clock-15*60000);
clock+=15*60000;regen.syncDay();assert.equal(regen.state.hearts,3);
clock-=10*60000;regen.syncDay();assert.equal(regen.state.hearts,3);
clock=new Date(2026,9,15,12).getTime();

// Purchases spend once, actually take effect and cannot refill full hearts.
const freshShop=create();assert.equal(freshShop.purchase('freeze'),false);
seed=roundTrip(freshShop);seed.shells=2000;seed.totalShells=2000;seed.hearts=2;freshShop.importData(seed);
assert.equal(freshShop.purchase('heart'),true);assert.equal(freshShop.state.hearts,5);assert.equal(freshShop.state.shells,1920);
assert.equal(freshShop.purchase('heart'),false);assert.equal(freshShop.state.shells,1920);
assert.equal(freshShop.purchase('freeze'),true);assert.equal(freshShop.state.freezeDays,1);
assert.equal(freshShop.purchase('megafreeze'),true);assert.equal(freshShop.state.freezeDays,8);
assert.equal(freshShop.purchase('mystery'),true);assert.ok(freshShop.state.owned.includes('mystery'));assert.equal(freshShop.state.equipped,'mystery');
const cosmeticBalance=freshShop.state.shells;freshShop.purchase('mystery');assert.equal(freshShop.state.equipped,null);freshShop.purchase('mystery');
assert.equal(freshShop.state.shells,cosmeticBalance);assert.equal(freshShop.state.equipped,'mystery');roundTrip(freshShop);

// Streak protection consumes only whole missed-day gaps, never creates fake sessions.
freshShop.start('lesson',0);complete(freshShop);assert.equal(freshShop.streak(),1);
clock=new Date(2026,9,18,12).getTime();freshShop.syncDay();
assert.equal(freshShop.state.freezeDays,6);assert.equal(freshShop.state.freezesUsed,2);assert.equal(freshShop.streak(),3);
assert.equal(freshShop.state.days['2026-10-16'].frozen,true);assert.equal(freshShop.state.days['2026-10-16'].sessions,0);
freshShop.syncDay();assert.equal(freshShop.state.freezeDays,6,'Repeated day sync does not consume again');
assert.equal(freshShop.stats().sessions,1,'Freeze credits never manufacture practice sessions');
freshShop.start('lesson',0);complete(freshShop);assert.equal(freshShop.streak(),4);
assert.equal(freshShop.achievements().find(a=>a.id==='freeze').earned,true);roundTrip(freshShop);
clock=new Date(2026,10,1,12).getTime();freshShop.syncDay();assert.equal(freshShop.streak(),0);assert.equal(freshShop.state.freezeDays,6,'Do not waste insufficient credits on a broken chain');
clock=new Date(2026,9,15,12).getTime();

// Resume preserves exact random options, selected typed text, checked status, and order.
const persistStore=store(),original=create(persistStore);original.start('lesson',0);solve(original);
const resumed=create(persistStore);assert.equal(resumed.state.session.checked,true);assert.equal(resumed.state.words[resumed.question().id].seen,1);
assert.equal(resumed.answer(resumed.question().id),null);assert.deepEqual(resumed.state.session.questions,original.state.session.questions);
resumed.advance();complete(resumed);const resumedResult=resumed.state.lastResult;assert.equal(resumedResult.correct,8);assert.equal(resumed.state.shells,60);
assert.equal(create(persistStore).state.lastResult.id,resumedResult.id);
resumed.start('sentence');resumed.arrange(resumed.question().choices[0]);assert.deepEqual(create(persistStore).state.session.order,resumed.state.session.order);
roundTrip(resumed);

// Migration reads only genuine v3 progress; legacy and prototype values remain untouched.
const oldCore=require('./_archive/pre-adventure-2026-10-15/app.js');
const v3=oldCore.fresh();v3.heartAt=clock;v3.name='原本的朋友';v3.xp=40;v3.coins=60;v3.onboarded=true;
v3.completed={0:{date:'2026-10-14',best:8}};
const firstId=DATA.units[0].words[0];v3.words={[firstId]:{seen:1,correct:1,wrong:0,box:1,due:clock+DAY}};
v3.days={'2026-10-14':{xp:40,sessions:1,correct:8,reviews:0,claimed:true}};
v3.history=[{date:'2026-10-14',at:clock-DAY,mode:'lesson',unit:0,correct:8,total:8,xp:40,coins:60,passed:true,first:true}];
const legacyText=JSON.stringify(v3),migrationStore=store({[E.LEGACY_KEY]:legacyText,zuyu_state:JSON.stringify({xp:99999,shells:99999}), 'zuyu.learning.amis.v2':'untouched Nanshi'});
const migrated=create(migrationStore);assert.equal(migrated.migrated,true);assert.equal(migrated.state.xp,40);assert.equal(migrated.state.shells,60);assert.equal(migrated.state.name,'原本的朋友');
assert.deepEqual(migrated.state.completed,v3.completed);assert.deepEqual(migrated.state.words,v3.words);assert.deepEqual(migrated.state.days,v3.days);
assert.equal(migrationStore.getItem(E.LEGACY_KEY),legacyText);assert.equal(migrationStore.getItem('zuyu.learning.amis.v2'),'untouched Nanshi');
assert.equal(migrated.state.version,4);assert.equal(migrated.previewImport(legacyText).shells,60);roundTrip(migrated);
assert.equal(create(store({zuyu_state:'{"xp":99999,"streak":12}'})).state.xp,0,'Never import fake prototype progress');

// Corruption is recoverable and never silently overwrites the only original backup.
for(const corrupt of ['not JSON','{"version":4,"courseId":"amis-nanshi-v1"}',JSON.stringify({...v3,coins:-1})]) {
  const badStore=store({[E.KEY]:corrupt}),bad=create(badStore);
  assert.equal(bad.storageBlocked,true);assert.equal(bad.rawBackup,corrupt);assert.equal(bad.exportData(),corrupt);
  assert.equal(bad.save(),false);assert.equal(bad.start('lesson',0),null);assert.equal(bad.purchase('heart'),false);assert.equal(bad.claimQuest('daily-lesson'),false);
  assert.equal(badStore.getItem(E.KEY),corrupt);assert.ok(bad.issue);
  assert.throws(()=>bad.importData({courseId:'amis-nanshi-v1',version:2}));assert.equal(badStore.getItem(E.KEY),corrupt);
  bad.importData(legacyText);assert.equal(bad.storageBlocked,false);assert.equal(bad.state.shells,60);
}
const invalid=roundTrip(e);
for(const patch of [{shells:-1},{hearts:6},{goal:10},{owned:['fake-item']},{completed:{2:{date:'2026-10-15',best:8}}},{questClaims:{'daily-lesson:2026-02-31':true}},{words:{unknown:{}}},{days:{'2026-02-31':{xp:0,sessions:0,correct:0,reviews:0,claimed:false}}}])assert.throws(()=>e.previewImport({...invalid,...patch}));
for(const key of ['constructor','__proto__','toString']) {
  assert.throws(()=>e.previewImport({...invalid,words:JSON.parse(`{"${key}":{"seen":1,"correct":1,"wrong":0,"box":1,"due":0}}`)}),'Inherited object names cannot masquerade as curriculum word IDs');
  assert.equal(e.wordById[key],undefined);
}
const wrongSession=create();wrongSession.start('lesson',0);const tampered=roundTrip(wrongSession);tampered.session.questions[0].options[0]='bad-id';assert.throws(()=>wrongSession.previewImport(tampered));
const noStorage=E.create(DATA,{getItem(){return null;},setItem(){throw new Error('quota');}},()=>clock);noStorage.start('lesson',0);assert.ok(noStorage.issue.includes('匯出'));assert.ok(noStorage.exportData().includes('"session"'));
const claims=create();claims.start('listen');complete(claims);assert.equal(claims.claimQuest('daily-listen'),true);clock+=DAY;assert.equal(claims.quests().find(q=>q.id==='daily-listen').claimed,false);assert.equal(claims.claimQuest('daily-listen'),false);clock-=DAY;
const beforeOld=migrationStore.getItem(E.LEGACY_KEY);migrated.restart();assert.equal(migrated.state.xp,0);assert.equal(migrated.state.shells,0);assert.equal(migrationStore.getItem(E.LEGACY_KEY),beforeOld);
assert.equal(E.normalize('  CAʼAY!  '),"ca'ay");
assert.equal(E.normalize('  CA’AY!  '),"ca'ay");
// Exercise the actual new game renderer and click/input handlers against this engine.
const G=require('./games.js'),uiStore=store(),ui=create(uiStore);let finishEvents=0,renderEvents=0;
const game=G.create(ui,{render(){renderEvents++;},finish(result){finishEvents++;assert.ok(result);},asset(){return '';},toast(){}});
game.begin('lesson',0);assert.match(game.view(),/選一條路/);
game.handle('branch',{dataset:{value:'cards'}});assert.equal(ui.state.session.branch,'cards');
game.handle('flip',{dataset:{id:DATA.units[0].words[0]}});assert.match(game.view(),/is-flipped/);
game.handle('intro-ready',{});assert.equal(ui.state.session.introDone,true);
while(ui.state.session){
  const q=ui.question();assert.match(game.view(),/data-game/);
  if(q.type==='type'){game.onInput({target:{id:'game-spelling',value:ui.wordById[q.id].text}});game.handle('check-spelling',{});}
  else game.handle('answer',{dataset:{id:q.id}});
  assert.equal(ui.state.session.checked,true);assert.equal(ui.state.session.results.at(-1).ok,true);
  assert.equal(create(uiStore).state.session.checked,true,'Checked game UI reloads safely');
  game.handle('next',{});
}
assert.equal(finishEvents,1);assert.equal(ui.state.lastResult.correct,8);assert.equal(game.handle('next',{}),false);
game.begin('match');game.view();const uiPairs=ui.state.session.questions.map(q=>q.id),leftOrder=[...ui.state.session.gameLeftOrder];
assert.deepEqual(create(uiStore).state.session.gameLeftOrder,leftOrder,'Matching layout remains stable after reload');
game.handle('match',{dataset:{side:'text',id:uiPairs[0]}});assert.match(game.view(),/match-card selected/);
game.handle('match',{dataset:{side:'meaning',id:uiPairs[1]}});
for(const id of uiPairs){game.handle('match',{dataset:{side:'text',id}});game.handle('match',{dataset:{side:'meaning',id}});}
assert.equal(finishEvents,2);assert.equal(ui.state.lastResult.correct,3);
game.begin('sentence');assert.match(game.view(),/原文例句拼圖/);
const sq=ui.question();game.handle('token',{dataset:{index:'0'}});assert.equal(ui.state.session.order.length,1);
game.handle('remove-token',{dataset:{index:'0'}});assert.equal(ui.state.session.order.length,0);
for(let i=0;i<sq.tokens.length;i++)game.handle('token',{dataset:{index:String(i)}});
game.handle('check-sentence',{});assert.equal(ui.state.session.results.at(-1).ok,true);
assert.deepEqual(create(uiStore).state.session.order,ui.state.session.order);
game.cleanup();assert.ok(renderEvents>10);
console.log('Engine and game UI passed: 142 units / 1,136 answers, six real game modes, exact sentence tokens, rewards, migration, resume, quests, shops, streak protection, validation and backup safety.');
