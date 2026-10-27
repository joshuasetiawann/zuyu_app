// Run: node test-ui.cjs. Exercise the real app handlers with native APIs stubbed.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const core = require('./app.js');
const data = JSON.parse(fs.readFileSync(__dirname + '/course.json', 'utf8'));
const words = Object.fromEntries(data.words.map(w => [w.id, w]));
const KEY = 'zuyu.learning.amis.siwkolan.v3', LEGACY_KEY = 'zuyu.learning.amis.v2';

function harness(options = {}) {
  const listeners = {}, windowListeners = {}, timers = new Map(), elements = new Map(), allElements = [];
  const downloads = [], played = [], objectUrls = new Map(), course = options.dataOverride || data;
  let timerId = 0;
  const element = (id = '') => {const classes = new Set(); const el = {id, dataset: {}, disabled: false, connected: true,
    children: [], attributes: new Map(), style: {values: new Map(), setProperty(k, v){this.values.set(k, v);}},
    innerHTML: '', textContent: '', open: false,
    classList: {add(...names){names.forEach(n => classes.add(n));}, remove(...names){names.forEach(n => classes.delete(n));},
      contains(n){return classes.has(n);}, toggle(n, enabled){if(enabled ?? !classes.has(n)) classes.add(n); else classes.delete(n);}},
    append(child){child.parent = this; this.children.push(child);},
    remove(){this.connected = false; if(this.parent) this.parent.children = this.parent.children.filter(c => c !== this);},
    focus(){}, select(){}, click(){if(this.download) downloads.push({name:this.download,blob:objectUrls.get(this.href)});}, setAttribute(k, v){this.attributes.set(k, v);}, removeAttribute(k){this.attributes.delete(k);}, addEventListener(){},
    insertAdjacentHTML(_, html){this.innerHTML += html;},
    showModal(){this.open = true;}, close(){this.open = false;}, closest(){return this;}}; allElements.push(el); return el;};
  const get = selector => {if (!elements.has(selector)) elements.set(selector, element(selector)); return elements.get(selector);};
  const saved = JSON.stringify(options.savedState || {...core.fresh(), onboarded: true, sound: false});
  const storage = new Map(options.noSaved ? [] : [[KEY, saved]]);
  if(options.legacyState)storage.set(LEGACY_KEY,JSON.stringify(options.legacyState));
  if(options.legacyText!==undefined)storage.set(LEGACY_KEY,options.legacyText);
  const document = {getElementById(id){return {textContent: id === 'course-data' ? JSON.stringify(course) : JSON.stringify('deer')};},
    querySelector: get, querySelectorAll(selector){return selector === '.is-greeting,.mascot-tip.is-new'
      ? allElements.filter(el => el.classList.contains('is-greeting') || el.id === '.mascot-tip' && el.classList.contains('is-new')) : [];}, contains(el){return el.connected;},
    hidden: false, addEventListener(type, handler){listeners[type] = handler;}, body: element('body'), createElement(){return element();}};
  const mediaQuery = {matches: Boolean(options.systemReduced), addEventListener(type, handler){this.change = handler;}};
  const context = {document, navigator: {}, console, Date, Math, Blob,
    localStorage: {getItem: key => storage.get(key) || null, setItem: (key, value) => storage.set(key, value)},
    location: {hash: '#home'}, history: {replaceState(){}},
    setTimeout(fn, delay){const id = ++timerId; fn.delay = delay; timers.set(id, fn); return id;}, clearTimeout(id){timers.delete(id);},
    URL: {createObjectURL(blob){const url='blob:test-'+objectUrls.size;objectUrls.set(url,blob);return url;}, revokeObjectURL(url){objectUrls.delete(url);}},
    FormData: class {constructor(form){this.values = form.values;} get(key){return this.values[key];} has(key){return key in this.values;}},
    Audio: class {constructor(src){this.src=src;} pause(){} remove(){} play(){played.push(this.src);return Promise.resolve();}},
  };
  context.window = {addEventListener(type, handler){windowListeners[type] = handler;}, scrollTo(){}, matchMedia(){return mediaQuery;}};
  const code = fs.readFileSync(__dirname + '/app.js', 'utf8');
  const initialization = "  navigate(location.hash.slice(1)||'home');";
  assert.ok(code.includes(initialization), 'Test hook must replace final initialization only');
  vm.runInNewContext(code.replace(initialization, `globalThis.app = {
    get state(){return state;}, get session(){return session;}, get recorder(){return record;},
    startRecording, stopMedia, startMatching, resume, navigate, importData,
    clearEffects, applyMotionPreference, motionReduced, celebrate, enterPage,
  };`), context, {filename: 'app.js'});
  return {app: context.app, context, timers, get, storage, mediaQuery, downloads, played,
    click(action, extra = {}) {const b = element(); b.dataset = {action, ...extra}; listeners.click({target: b}); return b;},
    input(id, value) {listeners.input({target: {id, value}});},
    submit(id, values) {listeners.submit({target: {id, values}, preventDefault(){}});},
    emit(type) {listeners[type]();}, emitWindow(type, event) {windowListeners[type](event);},
    runTimers(delay) {for(const [id, fn] of [...timers]) if(fn.delay === delay){timers.delete(id); fn();}},
    recorderType(type) {context.MediaRecorder = context.window.MediaRecorder = type;},
  };
}

async function main() {
  const h = harness();
  // Use the real lesson-start, choose/input, check, next, and finish routes for all units.
  for (const u of data.units) {
    h.click('unit', {unit: String(u.id)});
    h.click('lesson-start');
    assert.equal(h.app.session.questions.length, 8);
    for (const q of h.app.session.questions) {
      assert.ok(u.words.includes(q.id));
      assert.equal(q.options.length, 4);
      for (const key of ['text', 'meaning']) assert.equal(new Set(q.options.map(id => core.normalize(words[id][key]))).size, 4, 'Visible answer options are distinct');
      if (q.type === 'type') {
        assert.match(h.get('#content').innerHTML, /播放題目發音/, 'Typing prompts include the original audio');
        h.input('typed-answer', words[q.id].text);
      } else h.click('choose', {word: q.id});
      h.click('check');
      assert.equal(h.app.session.results.at(-1).ok, true);
      const count = h.app.session.results.length;
      h.click('check');
      assert.equal(h.app.session.results.length, count, 'Checking twice cannot duplicate a result');
      h.click('next');
    }
    assert.equal(h.app.state.completed[u.id].best, 8);
    assert.equal(h.app.session, null);
    assert.equal(h.get('.summary').children.length, 1, 'A finished lesson has one bounded celebration layer');
    assert.equal((h.get('.summary').children[0].innerHTML.match(/<span /g) || []).length, 16);
    assert.equal([...h.timers.values()].filter(fn => fn.delay === 1400).length, 1, 'Only one celebration cleanup timer runs');
  }
  assert.equal(h.app.state.xp, data.units.length * 40);
  assert.equal(Object.keys(core.validate(JSON.parse(JSON.stringify(h.app.state)), data.words, data.units).completed).length, data.units.length);
  const earned = h.app.state.xp;
  h.click('next');
  assert.equal(h.app.state.xp, earned, 'Finishing twice cannot grant another reward');
  console.log('PASS: all '+data.units.length+' lessons / '+data.units.length*8+' real UI answers, distinct options, audio typing cues, rewards and backup.');

  // Playback routes must use the embedded dictionary recordings and examples.
  h.click('audio',{word:data.words[0].id});
  assert.equal(h.played.at(-1),data.words[0].audio);
  const examples=[...(data.examples||[]),...data.words.flatMap(w=>(w.examples||[]).map((e,i)=>({...e,id:e.id||`${w.id}-example-${i}`,word:w.id})))];
  assert.ok(examples.length,'This curriculum exposes official example sentences');
  const sample=examples.find(e=>e.audio)||examples[0];
  h.click('word-examples',{word:sample.word});
  assert.ok(h.get('#dialog').innerHTML.includes(sample.text.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;').replace(/'/g,'&#39;')),'Example dialog shows the original Amis sentence');
  assert.match(h.get('#dialog').innerHTML,/辭典原文/);
  if(sample.audio){h.click('example-audio',{example:sample.id});assert.equal(h.played.at(-1),sample.audio,'The example button plays its own dictionary recording');}
  h.click('close');
  console.log('PASS: original word audio and official example dialog/playback routes.');

  // Pause a checked answer and resume without answering it again.
  h.click('unit', {unit: '0'}); h.click('lesson-start');
  h.click('choose', {word: h.app.session.questions[0].id}); h.click('check');
  h.app.navigate('home');
  assert.equal(h.app.state.session.results.length, 1);
  h.click('resume'); h.click('next');
  assert.equal(h.app.session.index, 1);
  assert.equal(h.app.session.results.length, 1);
  h.app.navigate('home'); h.app.state.session = null;

  // Derive matching words from this curriculum instead of obsolete Nanshi IDs.
  const learned = h.app.state.words;
  const ids = data.words.slice(0,12).map(w=>w.id);
  h.app.state.words = Object.fromEntries(ids.map(id => [id, learned[id]]));
  h.click('matching');
  const selected = [...h.get('#dialog').innerHTML.matchAll(/data-word="([^"]+)" data-side="text"/g)].map(m => m[1]);
  assert.equal(selected.length, 4);
  for (const key of ['text', 'meaning']) assert.equal(new Set(selected.map(id => core.normalize(words[id][key]))).size, 4);
  for (const id of selected) {h.click('match-pick', {word: id, side: 'text'}); h.click('match-pick', {word: id, side: 'meaning'});}
  assert.match(h.get('#match-status').textContent, /配對完成/);
  h.app.state.words = learned;
  h.click('close');
  h.click('duel-setup'); h.submit('duel-form', {one: 'One', two: 'Two'});
  for (let round = 0; round < 2; round++) {
    for (let i = 0; i < 5; i++) {h.click('choose', {word: h.app.session.questions[i].id}); h.click('check'); h.click('next');}
    if (round === 0) h.click('duel-next');
  }
  assert.equal(h.app.state.xp, earned, 'Local duel does not alter learning rewards');
  assert.match(h.get('#content').innerHTML, /平手/);
  h.click('duel-end');
  console.log('PASS: pause/resume, duplicate matching labels, matching completion, both duel rounds.');

  // Exercise collisions even when today's dictionary import has no duplicate labels.
  const collisions = JSON.parse(JSON.stringify(data));
  collisions.units[0].title='<img src=x onerror="bad()">';
  collisions.words[0].definitions=[{id:'synthetic-meaning',meaning:'<svg onload="bad()"></svg>'}];
  collisions.words[1].meaning = collisions.words[0].meaning;
  collisions.words[2].text = collisions.words[0].text;
  const duplicate = harness({dataOverride:collisions});
  duplicate.app.state.words=Object.fromEntries(collisions.words.slice(0,12).map(w=>[w.id,{seen:1,correct:1,wrong:0,box:1,due:Date.now()}]));
  duplicate.click('matching');
  const matches=[...duplicate.get('#dialog').innerHTML.matchAll(/data-word="([^"]+)" data-side="text"/g)].map(m=>m[1]);
  const collisionWords=Object.fromEntries(collisions.words.map(w=>[w.id,w]));
  assert.equal(matches.length,4);
  for(const key of ['text','meaning'])assert.equal(new Set(matches.map(id=>core.normalize(collisionWords[id][key]))).size,4,'Matching never presents indistinguishable synthetic labels');
  duplicate.app.navigate('home');
  assert.ok(duplicate.get('#content').innerHTML.includes('&lt;img src=x onerror=&quot;bad()&quot;&gt;'),'External category titles render as text');
  assert.ok(!duplicate.get('#content').innerHTML.includes('<img src=x onerror="bad()">'));
  duplicate.click('word-examples',{word:collisions.words[0].id});
  assert.ok(duplicate.get('#dialog').innerHTML.includes('&lt;svg onload=&quot;bad()&quot;&gt;&lt;/svg&gt;'),'External definitions render as text');
  assert.ok(!duplicate.get('#dialog').innerHTML.includes('<svg onload="bad()">'));
  console.log('PASS: synthetic duplicate labels and safe external title/definition rendering.');

  // Switching dialects preserves the old backup while copying only preferences.
  const previous={...core.fresh(),version:2,name:'以前的學習者',goal:60,sound:true,reduceMotion:true,onboarded:true,
    xp:1000,coins:900,hearts:1,completed:{0:{date:'2026-09-28',best:8}},words:{d1c1w1:{seen:1,correct:1,wrong:0,box:1,due:123}},
    days:{'2026-09-28':{xp:40,sessions:1,correct:8,reviews:0,claimed:true}},owned:['bag'],equipped:'bag'};
  delete previous.courseId;
  const migration=harness({noSaved:true,legacyState:previous});
  assert.equal(migration.app.state.name,previous.name);
  assert.equal(migration.app.state.goal,previous.goal);
  assert.equal(migration.app.state.sound,true);
  assert.equal(migration.app.state.reduceMotion,true);
  assert.equal(migration.app.state.onboarded,true);
  for(const key of ['xp','coins'])assert.equal(migration.app.state[key],0,'Old rewards cannot cross into a different curriculum');
  assert.equal(migration.app.state.hearts,5);
  for(const key of ['words','completed','days'])assert.equal(Object.keys(migration.app.state[key]).length,0,'Old learning records remain in the previous-course backup');
  assert.equal(migration.app.state.owned.length,0);
  assert.equal(migration.app.state.equipped,null);
  assert.equal(migration.app.state.session,null);
  migration.app.navigate('profile');
  assert.equal(migration.storage.get(LEGACY_KEY),JSON.stringify(previous),'Previous-course storage stays byte-for-byte intact');
  migration.click('export-legacy');
  assert.equal(migration.downloads.length,1);
  assert.equal(await migration.downloads[0].blob.text(),JSON.stringify(previous),'Export keeps the original backup text exactly');
  assert.match(migration.get('#dialog').innerHTML,/以前的學習者/);
  await migration.app.importData(new Blob([JSON.stringify(previous)],{type:'application/json'}));
  assert.match(migration.get('#toast').textContent,/其他課程/,'Importing the previous dialect explains the incompatibility');
  assert.equal(migration.app.state.xp,0);
  const retained=harness({savedState:{...core.fresh(),name:'目前的學習者',xp:75},legacyState:previous});
  assert.equal(retained.app.state.name,'目前的學習者','A current-course save takes priority over old preferences');
  assert.equal(retained.app.state.xp,75);
  const corruptLegacy=harness({noSaved:true,legacyText:'not JSON'});
  assert.equal(corruptLegacy.app.state.name,'學習者');
  corruptLegacy.click('export-legacy');
  assert.equal(await corruptLegacy.downloads[0].blob.text(),'not JSON','Even unreadable legacy data remains recoverable');
  console.log('PASS: dictionary curriculum isolation, preference-only migration, old-key preservation, exact legacy export, incompatible import and current-save priority.');

  // Optional motion preferences remain compatible within the same v3 course.
  const legacy = {...core.fresh(), onboarded: true, sound: false};
  delete legacy.reduceMotion;
  assert.equal(core.validate(legacy, data.words, data.units).reduceMotion, false, 'Old backups retain animated default');
  for(const value of [null, 'true', 0, {}, []]) {
    assert.throws(() => core.validate({...legacy, reduceMotion: value}, data.words, data.units), 'Malformed motion preference is rejected');
  }
  const motion = harness({savedState: legacy});
  motion.app.navigate('home');
  assert.equal(motion.context.document.body.attributes.get('data-reduced-motion'), 'false');
  assert.equal(motion.context.document.body.attributes.get('data-motion-paused'), 'false');
  const beforeGreet = JSON.stringify(motion.app.state), tip = motion.get('.mascot-tip');
  const greeted = motion.click('greet'), firstGreeting = tip.textContent;
  assert.ok(firstGreeting);
  assert.equal(greeted.classList.contains('is-greeting'), true);
  assert.equal(tip.classList.contains('is-new'), true);
  motion.runTimers(700);
  assert.equal(greeted.classList.contains('is-greeting'), false);
  assert.equal(tip.classList.contains('is-new'), false);
  motion.click('greet');
  assert.notEqual(tip.textContent, firstGreeting, 'Mascot cycles encouragement');
  assert.equal(JSON.stringify(motion.app.state), beforeGreet, 'Greeting changes neither rewards nor progress');
  motion.app.clearEffects();
  assert.equal(tip.classList.contains('is-new'), false, 'Effect cancellation removes greeting classes');

  const summary = motion.get('.summary');
  for(let i=0; i<20; i++) motion.app.celebrate(summary);
  assert.equal(summary.children.length, 1, 'Repeated feedback replaces the effect instead of accumulating layers');
  const layer = summary.children[0];
  assert.equal(layer.attributes.get('aria-hidden'), 'true');
  assert.equal((layer.innerHTML.match(/<span /g) || []).length, 16);
  assert.equal([...motion.timers.values()].filter(fn => fn.delay === 1400).length, 1);
  motion.runTimers(1400);
  assert.equal(summary.children.length, 0, 'Celebration cleans itself after 1.4 seconds');
  assert.equal(motion.timers.size, 0);
  motion.app.celebrate(summary); motion.app.navigate('learn');
  assert.equal(summary.children.length, 0, 'Navigation removes celebration immediately');
  assert.equal(motion.timers.size, 0);

  motion.submit('settings-form', {name: 'Motion learner', goal: '40', reduceMotion: 'on'});
  assert.equal(motion.app.state.reduceMotion, true);
  assert.equal(JSON.parse(motion.storage.get(KEY)).reduceMotion, true, 'Motion setting persists');
  assert.equal(motion.context.document.body.attributes.get('data-reduced-motion'), 'true');
  motion.app.celebrate(summary);
  assert.equal(summary.children.length, 0, 'Saved reduced motion suppresses celebrations');
  const calmGreeting = motion.click('greet');
  assert.equal(calmGreeting.classList.contains('is-greeting'), false);
  assert.equal([...motion.timers.values()].filter(fn => fn.delay === 700).length, 0, 'Reduced greetings update text without animation');
  const restoredMotion = harness({savedState: JSON.parse(motion.storage.get(KEY))});
  restoredMotion.app.navigate('home');
  assert.equal(restoredMotion.app.motionReduced(), true, 'Motion choice remains after reload');
  motion.submit('settings-form', {name: 'Motion learner', goal: '40'});
  assert.equal(motion.app.state.reduceMotion, false);
  motion.mediaQuery.matches = true; motion.mediaQuery.change();
  assert.equal(motion.context.document.body.attributes.get('data-reduced-motion'), 'true');
  motion.app.celebrate(summary);
  assert.equal(summary.children.length, 0, 'System reduced motion overrides animation choice');
  motion.mediaQuery.matches = false; motion.mediaQuery.change();
  motion.app.celebrate(summary);
  assert.equal(summary.children.length, 1);
  motion.context.document.hidden = true; motion.emit('visibilitychange');
  assert.equal(motion.context.document.body.attributes.get('data-motion-paused'), 'true');
  assert.equal(summary.children.length, 0, 'Hidden tabs cancel effects');
  motion.app.celebrate(summary);
  assert.equal(summary.children.length, 0, 'Hidden tabs cannot create celebrations');
  motion.context.document.hidden = false; motion.emit('visibilitychange');
  assert.equal(motion.context.document.body.attributes.get('data-motion-paused'), 'false');
  delete motion.context.window.matchMedia;
  assert.equal(motion.app.motionReduced(), false, 'Older browsers without matchMedia continue working');
  motion.app.celebrate(summary); motion.emitWindow('pagehide');
  assert.equal(summary.children.length, 0);
  assert.equal([...motion.timers.values()].filter(fn => fn.delay === 1400).length, 0, 'Page exit cancels celebration timers');
  console.log('PASS: legacy/malformed motion settings, persistence, greeting without rewards, 16-spark cleanup, system/user reduced motion and hidden-tab pause.');

  // If recording initialization fails after permission, release the acquired microphone.
  for (const failure of ['constructor', 'start']) {
    const m = harness(); let stopped = false;
    m.get('#dialog').open = true;
    m.context.navigator.mediaDevices = {getUserMedia: async () => ({getTracks: () => [{stop(){stopped = true;}}]})};
    m.recorderType(class {constructor(){if(failure === 'constructor') throw Error('unsupported codec'); this.state = 'inactive';}
      start(){throw Error('device disconnected');}});
    await m.app.startRecording();
    assert.equal(stopped, true, 'A ' + failure + ' failure must release the microphone');
    assert.equal(m.get('[data-action="record"]').disabled, false);
  }
  // Dismissing the dialog while permission is pending must release eventual acquisition.
  const pending = harness(); let resolvePermission, stopped = false;
  pending.get('#dialog').open = true;
  pending.recorderType(class {});
  pending.context.navigator.mediaDevices = {getUserMedia: () => new Promise(resolve => {resolvePermission = resolve;})};
  const awaiting = pending.app.startRecording();
  pending.get('#dialog').open = false;
  resolvePermission({getTracks: () => [{stop(){stopped = true;}}]});
  await awaiting;
  assert.equal(stopped, true);

  // An old asynchronous stop event must not overwrite a newly started recording.
  const race = harness(), recordings = [], tracks = [];
  race.get('#dialog').open = true;
  race.context.navigator.mediaDevices = {getUserMedia: async () => {
    const track = {stopped: false, stop(){this.stopped = true;}}; tracks.push(track);
    return {getTracks: () => [track]};
  }};
  race.recorderType(class {
    constructor(){this.state = 'inactive'; this.mimeType = 'audio/webm'; recordings.push(this);}
    start(){this.state = 'recording';}
    stop(){this.state = 'inactive';}
    deliverStop(){this.ondataavailable?.({data: new Blob(['voice'])}); this.onstop?.();}
  });
  await race.app.startRecording();
  await race.app.startRecording(); // Stop first recording; platform stop event is still pending.
  await race.app.startRecording(); // Start second before old platform stop event arrives.
  recordings[0].deliverStop();
  assert.equal(recordings[1].state, 'recording');
  assert.match(race.get('#record-status').textContent, /正在錄音/);
  assert.equal(race.timers.size, 1, 'Old stop event cannot clear the new 15-second timer');
  race.app.stopMedia();
  assert.ok(tracks.every(t => t.stopped), 'Dismissal stops every acquired microphone track');
  assert.equal(race.timers.size, 0);
  await race.app.startRecording();
  const failed = recordings.at(-1), oldError = failed.onerror;
  oldError();
  assert.equal(failed.state, 'inactive');
  assert.equal(tracks.at(-1).stopped, true, 'Runtime recorder errors release the microphone');
  assert.equal(race.app.recorder, null);
  assert.equal(race.timers.size, 0);
  assert.equal(race.get('[data-action="record"]').disabled, false);
  assert.match(race.get('[data-action="record"]').textContent, /重新嘗試/);
  assert.match(race.get('#record-status').textContent, /錄音中斷/);
  await race.app.startRecording();
  oldError();
  assert.equal(recordings.at(-1).state, 'recording', 'Stale recorder errors cannot stop a retry');
  assert.match(race.get('#record-status').textContent, /正在錄音/);
  race.app.stopMedia();
  assert.ok(tracks.every(t => t.stopped));
  console.log('PASS: microphone failure, permission-dismissal, asynchronous stop and runtime error/retry cleanup.');
}
main().catch(error => {console.error(error); process.exitCode = 1;});
