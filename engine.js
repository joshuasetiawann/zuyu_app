/* Exact ILRDF Siwkolan curriculum; local learning and game state only. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.ZuyuEngine = factory();
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';
  const KEY = 'zuyu.adventure.siwkolan.v4';
  const LEGACY_KEY = 'zuyu.learning.amis.siwkolan.v3';
  const COURSE_ID = 'amis-siwkolan-dictionary-v1';
  const DAY = 86400000;
  const MODES = ['lesson', 'listen', 'review', 'sentence', 'boss', 'match'];
  const TYPES = ['meaning', 'listen', 'reverse', 'type', 'sentence', 'match'];
  const ITEMS = [
    {id:'freeze', name:'連續學習保護', description:'自動保護一個沒有練習的日子。', price:120, asset:'freeze', kind:'freeze'},
    {id:'megafreeze', name:'七日保護包', description:'增加七天保護額度，依實際缺席天數使用。', price:420, asset:'megafreeze', kind:'freeze'},
    {id:'heart', name:'補滿愛心', description:'立即恢復五顆愛心。', price:80, asset:'heart', kind:'heart'},
    {id:'trophy', name:'金色獎盃徽章', description:'永久收藏，點選即可佩戴或取下。', price:250, asset:'trophy', kind:'cosmetic'},
    {id:'crown', name:'探險家皇冠', description:'永久收藏，點選即可佩戴或取下。', price:200, asset:'crown', kind:'cosmetic'},
    {id:'mystery', name:'彩虹貝殼飾品', description:'收藏閃亮的彩虹貝殼，陪 Aru 一起學習。', price:150, asset:'shell', kind:'cosmetic'}
  ];
  const LEGACY_ITEMS = ['bag', 'shell', 'hat', 'friend'];
  const normalize = value => String(value).normalize('NFKC').toLowerCase().replace(/[‘’ʼ`]/g, "'").replace(/[.!?。！？]/g, '').trim().replace(/\s+/g, ' ');
  const dateKey = value => { const d = new Date(value); return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`; };
  const shiftDate = (value, amount) => { const d = new Date(value); d.setDate(d.getDate()+amount); return dateKey(d); };
  const dayNumber = key => { const parts = key.split('-').map(Number); return Math.floor(Date.UTC(parts[0], parts[1]-1, parts[2])/DAY); };
  const validDate = key => typeof key === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(key) && dateKey(new Date(`${key}T12:00:00`)) === key;
  const shuffle = source => { const a = [...source]; for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]];} return a; };
  const clone = value => JSON.parse(JSON.stringify(value));
  const integer = (value, max=10000000) => Number.isSafeInteger(value) && value>=0 && value<=max;
  const object = value => value && typeof value === 'object' && !Array.isArray(value);

  function create(DATA, storage, now = () => Date.now()) {
    if(DATA.courseId !== COURSE_ID || !Array.isArray(DATA.words) || !Array.isArray(DATA.units)) throw new Error('需要正確的秀姑巒阿美語課程資料。');
    const words = DATA.words, units = DATA.units, wordById = Object.assign(Object.create(null),Object.fromEntries(words.map(w => [w.id,w])));
    const examples = words.flatMap(w => (w.examples||[]).map(e => ({...e,word:w.id})));
    const exampleById = Object.assign(Object.create(null),Object.fromEntries(examples.map(e => [e.id,e])));
    const chapters = Array.from({length:Math.ceil(units.length/6)}, (_,id) => ({
      id, title:['海邊的第一步','村落新朋友','市場小任務','森林探索隊','日常生活家','記憶守護者'][id%6],
      icon:['🏡','🤝','🍍','🌿','☀️','🏆'][id%6], units:units.slice(id*6,id*6+6).map(u => u.id)
    }));
    const unitById = Object.assign(Object.create(null),Object.fromEntries(units.map(u => [u.id,u])));
    let issue = '', rawBackup = '', storageBlocked = false, migrated = false;
    const fresh = () => ({version:4, courseId:COURSE_ID, name:'學習者', onboarded:false, goal:40,
      sound:true, reduceMotion:false, xp:0, shells:0, hearts:5, heartAt:now(), completed:{}, words:{}, days:{},
      history:[], owned:[], equipped:null, freezeDays:0, freezesUsed:0, bossWins:0, totalShells:0,
      questClaims:{}, session:null, lastResult:null});
    let state = fresh();
    const fail = message => { throw new Error(message || '備份格式不正確，請保留原檔並檢查版本。'); };
    function validate(raw) {
      if(typeof raw === 'string') raw = JSON.parse(raw);
      if(!object(raw) || raw.courseId !== COURSE_ID || ![3,4].includes(raw.version)) fail('這份備份不是目前的秀姑巒阿美語課程；不同課程的進度必須分開保存。');
      const legacy = raw.version === 3;
      if(typeof raw.name !== 'string' || !raw.name.trim() || raw.name.length>24 || ![20,40,60].includes(raw.goal)) fail();
      for(const k of ['onboarded','sound']) if(typeof raw[k] !== 'boolean') fail();
      if(raw.reduceMotion !== undefined && typeof raw.reduceMotion !== 'boolean') fail();
      if(!integer(raw.xp) || !integer(legacy ? raw.coins : raw.shells) || !integer(raw.hearts,5) || !Number.isFinite(raw.heartAt) || raw.heartAt<0 || raw.heartAt>now()+DAY) fail();
      const allowedItems = [...LEGACY_ITEMS, ...ITEMS.filter(i=>i.kind==='cosmetic').map(i=>i.id)];
      if(!Array.isArray(raw.owned) || raw.owned.some(id=>!allowedItems.includes(id)) || new Set(raw.owned).size!==raw.owned.length || raw.equipped!==null&&!raw.owned.includes(raw.equipped)) fail();
      for(const key of ['completed','words','days']) if(!object(raw[key])) fail();
      for(const [id,w] of Object.entries(raw.words)) {
        if(!wordById[id] || !object(w) || !['seen','correct','wrong','box','due'].every(k=>integer(w[k],k==='due'?1e15:k==='box'?5:10000000)) || w.correct+w.wrong!==w.seen) fail();
      }
      for(const [id,c] of Object.entries(raw.completed)) {
        const u = unitById[id], total = u?.words.length*2;
        if(!u || !object(c) || !integer(c.best,total) || c.best<Math.ceil(total*.75) || !validDate(c.date)) fail();
      }
      for(const u of units) if(raw.completed[u.id] && u.id>0 && !raw.completed[u.id-1]) fail();
      for(const [date,d] of Object.entries(raw.days)) {
        if(!validDate(date) || !object(d) || !['xp','sessions','correct','reviews'].every(k=>integer(d[k])) || typeof d.claimed!=='boolean') fail();
        if(d.frozen!==undefined && typeof d.frozen!=='boolean') fail();
        for(const k of ['answers','listens','matches','sentences','bosses','shells']) if(d[k]!==undefined&&!integer(d[k])) fail();
      }
      if(!Array.isArray(raw.history) || raw.history.length>200) fail();
      for(const h of raw.history) if(!object(h) || !validDate(h.date) || !(legacy?['lesson','review']:MODES).includes(h.mode) || !integer(h.correct,100) || !integer(h.total,100) || !h.total || h.correct>h.total || !integer(h.xp) || !integer(legacy?h.coins:h.shells) || !unitById[h.unit] || !Number.isFinite(h.at) || typeof h.passed!=='boolean' || typeof h.first!=='boolean') fail();
      const s = fresh();
      for(const key of ['name','onboarded','goal','sound','xp','hearts','heartAt','owned','equipped','completed','words','days']) s[key]=clone(raw[key]);
      s.reduceMotion=raw.reduceMotion??false;
      s.shells=legacy?raw.coins:raw.shells;
      s.history=raw.history.map(h=>legacy?{...clone(h),shells:h.coins}:clone(h));
      if(legacy) s.totalShells=Math.max(s.shells,s.history.reduce((n,h)=>n+h.shells,0));
      else {
        for(const key of ['freezeDays','freezesUsed','bossWins','totalShells']) { if(!integer(raw[key])) fail(); s[key]=raw[key]; }
        if(s.totalShells<s.shells || !object(raw.questClaims)) fail();
        for(const [key,value] of Object.entries(raw.questClaims)) if(!/^(daily-lesson|daily-listen|daily-match|weekly-xp):\d{4}-\d{2}-\d{2}$/.test(key) || value!==true || !validDate(key.slice(key.indexOf(':')+1))) fail();
        s.questClaims=clone(raw.questClaims);
      }
      s.lastResult=null;
      if(!legacy && raw.lastResult!==null && raw.lastResult!==undefined) {
        const h=raw.lastResult;
        if(!object(h)||!MODES.includes(h.mode)||!unitById[h.unit]||!integer(h.correct,100)||!integer(h.total,100)||!h.total||h.correct>h.total||!integer(h.xp)||!integer(h.shells)||typeof h.passed!=='boolean'||typeof h.first!=='boolean') fail();
        s.lastResult=clone(h);
      }
      if(raw.session) {
        const q=clone(raw.session);
        if(!object(q)||!(legacy?['lesson','review']:MODES).includes(q.mode)||!unitById[q.unit]||!Array.isArray(q.questions)||!q.questions.length||q.questions.length>48||!integer(q.index,q.questions.length-1)||!Array.isArray(q.results)||typeof q.checked!=='boolean'||q.committed!==false||typeof q.selected!=='string'||q.selected.length>1000||!Number.isFinite(q.started)) fail();
        const sentenceQuestion = x => {
          const e=exampleById[x.exampleId], tokens=e?.text.match(/\S+/g)||[];
          return e?.word===x.id && Array.isArray(x.tokens) && JSON.stringify(x.tokens)===JSON.stringify(tokens) && Array.isArray(x.choices)&&x.choices.length===tokens.length&&new Set(x.choices).size===tokens.length&&x.choices.every(i=>integer(i,tokens.length-1));
        };
        for(const x of q.questions) {
          if(!object(x)||!wordById[x.id]||!TYPES.includes(x.type)) fail();
          if(x.type==='sentence') { if(!sentenceQuestion(x)) fail(); }
          else {
            if(!Array.isArray(x.options)||x.options.length!==4||new Set(x.options).size!==4||!x.options.includes(x.id)||x.options.some(id=>!wordById[id])) fail();
            if(['text','meaning'].some(key=>new Set(x.options.map(id=>normalize(wordById[id][key]))).size!==4))fail();
          }
          if(q.mode==='lesson'&&!unitById[q.unit].words.includes(x.id)) fail();
        }
        q.id=typeof q.id==='string'&&q.id.length<100?q.id:`migrated-${q.started}`;
        q.order=q.order||[];q.matched=q.matched||[];q.errors=q.errors||[];
        q.left=q.left||null;q.right=q.right||null;q.mistakes=q.mistakes||0;q.failed=q.failed||false;
        if(!Array.isArray(q.order)||!Array.isArray(q.matched)||!Array.isArray(q.errors)||!integer(q.mistakes)||typeof q.failed!=='boolean') fail();
        if(q.mode==='match') {
          const ids=q.questions.map(x=>x.id);
          if(ids.length!==4||new Set(ids).size!==4||q.questions.some(x=>x.type!=='match')||q.matched.some(id=>!ids.includes(id))||new Set(q.matched).size!==q.matched.length||q.errors.some(id=>!ids.includes(id))||q.results.length!==q.matched.length||q.checked) fail();
          for(const value of [q.left,q.right]) if(value!==null&&!ids.includes(value)) fail();
          q.results.forEach((r,i)=>{if(!object(r)||r.id!==q.matched[i]||typeof r.ok!=='boolean')fail();});
        } else {
          if(q.results.length!==q.index+(q.checked?1:0))fail();
          q.results.forEach((r,i)=>{if(!object(r)||r.id!==q.questions[i].id||typeof r.ok!=='boolean')fail();});
          const count=q.questions[q.index].tokens?.length||0;
          if(new Set(q.order).size!==q.order.length||q.order.some(i=>!integer(i,count-1)))fail();
        }
        s.session=q;
      }
      return s;
    }
    try {
      const saved=storage?.getItem(KEY);
      if(saved) {rawBackup=saved;state=validate(saved);}
      else {
        const old=storage?.getItem(LEGACY_KEY);
        if(old) {rawBackup=old;state=validate(old);migrated=true;}
      }
    } catch(error) {
      issue=`無法讀取學習紀錄，原始資料已保留。請匯出原始備份，再還原有效備份或重新開始。${error.message?' '+error.message:''}`;
      storageBlocked=true;
    }
    function save() {
      if(storageBlocked)return false;
      try {storage?.setItem(KEY,JSON.stringify(state));return true;}
      catch(error) {issue='瀏覽器無法儲存紀錄，請匯出備份，以免關閉後遺失進度。';return false;}
    }
    function blocked() {return storageBlocked;}
    function day(key=dateKey(now())) {
      return state.days[key] ||= {xp:0,sessions:0,correct:0,reviews:0,claimed:false,answers:0,listens:0,matches:0,sentences:0,bosses:0,shells:0};
    }
    function regenerate() {
      if(state.hearts>=5)return;
      const count=Math.floor(Math.max(0,now()-state.heartAt)/1800000);
      if(count) {state.hearts=Math.min(5,state.hearts+count);state.heartAt+=count*1800000;}
    }
    function syncDay() {
      if(blocked())return false;
      const before=JSON.stringify([state.hearts,state.heartAt,state.freezeDays,state.freezesUsed,state.days]);
      regenerate();
      const today=dateKey(now()), active=Object.keys(state.days).filter(key=>key<today&&(state.days[key].sessions||state.days[key].frozen)).sort();
      if(active.length) {
        const last=active[active.length-1], gap=dayNumber(today)-dayNumber(last)-1;
        // Freeze credits preserve a whole gap; never waste credits on a broken chain.
        if(gap>0&&gap<=state.freezeDays) {
          for(let i=1;i<=gap;i++) {const d=day(shiftDate(`${last}T12:00:00`,i));d.frozen=true;}
          state.freezeDays-=gap;state.freezesUsed+=gap;
        }
      }
      if(before!==JSON.stringify([state.hearts,state.heartAt,state.freezeDays,state.freezesUsed,state.days]))save();
      return true;
    }
    function streak() {
      syncDay();
      const today=dateKey(now()), valid=key=>Boolean(state.days[key]?.sessions||state.days[key]?.frozen);
      let offset=valid(today)?0:1,count=0;
      while(valid(shiftDate(now(),-offset))) {count++;offset++;}
      return count;
    }
    const unlocked = id => Boolean(unitById[id])&&(id===0||Boolean(state.completed[id-1]));
    const nextUnit = () => units.find(u=>!state.completed[u.id])?.id??units[units.length-1].id;
    const learnedWords = () => words.filter(w=>state.words[w.id]?.seen);
    const dueWords = () => learnedWords().filter(w=>state.words[w.id].due<=now()).sort((a,b)=>state.words[a.id].box-state.words[b.id].box||state.words[a.id].due-state.words[b.id].due);
    function weekStart(offset=0) {const d=new Date(now());d.setDate(d.getDate()-((d.getDay()+6)%7)+offset*7);return dateKey(d);}
    function weekXp(offset=0) {const start=weekStart(offset), end=shiftDate(`${start}T12:00:00`,7);return Object.entries(state.days).reduce((n,[key,d])=>n+(key>=start&&key<end?d.xp:0),0);}
    function stats() {
      syncDay();const d=state.days[dateKey(now())]||{}, records=Object.values(state.words);
      const answers=records.reduce((n,w)=>n+w.seen,0),correct=records.reduce((n,w)=>n+w.correct,0);
      return {todayXp:d.xp||0, goal:state.goal, goalMinutes:state.goal/4, learned:learnedWords().length, completed:Object.keys(state.completed).length,
        sessions:Object.values(state.days).reduce((n,x)=>n+x.sessions,0),todaySessions:d.sessions||0,correct,answers,accuracy:answers?Math.round(correct/answers*100):0,
        weekXp:weekXp(),lastWeekXp:weekXp(-1),streak:streak(),due:dueWords().length,xp:state.xp,shells:state.shells,hearts:state.hearts,
        crowns:state.bossWins,freezes:state.freezeDays,bossWins:state.bossWins,totalWords:words.length,totalUnits:units.length};
    }
    function wordResult(id,ok) {
      const w=state.words[id]||{seen:0,correct:0,wrong:0,box:0,due:0};
      w.seen++;if(ok){w.correct++;w.box=Math.min(5,w.box+1);}else{w.wrong++;w.box=0;}
      w.due=now()+(ok?[0,1,3,7,14,30][w.box]*DAY:0);state.words[id]=w;
    }
    function makeQuestion(id,type,pool) {
      const forms=new Set([normalize(wordById[id].text)]),meanings=new Set([normalize(wordById[id].meaning)]),other=[];
      for(const candidate of [...shuffle(pool),...shuffle(words.map(w=>w.id))]) {
        const w=wordById[candidate];if(!w)continue;
        const form=normalize(w.text),meaning=normalize(w.meaning);
        if(forms.has(form)||meanings.has(meaning))continue;
        other.push(candidate);forms.add(form);meanings.add(meaning);if(other.length===3)break;
      }
      if(other.length!==3)throw new Error('沒有足夠不同的詞義可建立題目。');
      return {id,type,options:shuffle([id,...other])};
    }
    function start(mode,unit=nextUnit()) {
      if(blocked())return null;issue='';syncDay();
      if(!MODES.includes(mode)||!unitById[unit]) {issue='找不到這個練習。';return null;}
      if(mode==='lesson'&&!unlocked(unit)){issue='完成前一站，就能解鎖這個單元。';return null;}
      if(mode==='boss'&&(!Object.keys(state.completed).length||state.hearts===0)){issue=state.hearts===0?'愛心不足，先做自由練習恢復愛心，再挑戰守護者。':'先完成一個單元，再挑戰守護者。';return null;}
      const learned=learnedWords(), unitIds=unitById[unit].words;
      const pool=(mode==='lesson'?unitIds:learned.length?learned.map(w=>w.id):unitIds);
      let questions;
      if(mode==='sentence') {
        let available=examples.filter(e=>pool.includes(e.word)&&e.text.match(/\S+/g)?.length>=2);
        if(available.length<3)available=examples.filter(e=>e.text.match(/\S+/g)?.length>=2);
        questions=shuffle(available).slice(0,Math.min(5,available.length)).map(e=>{const tokens=e.text.match(/\S+/g);return {id:e.word,type:'sentence',exampleId:e.id,tokens,choices:shuffle(tokens.map((_,i)=>i))};});
        if(!questions.length){issue='目前沒有可用的原始例句。';return null;}
      } else if(mode==='match') {
        const forms=new Set(),meanings=new Set(),chosen=[];
        for(const id of shuffle(pool)){const w=wordById[id],a=normalize(w.text),b=normalize(w.meaning);if(forms.has(a)||meanings.has(b))continue;chosen.push(id);forms.add(a);meanings.add(b);if(chosen.length===4)break;}
        if(chosen.length<4){issue='先學會四個不同意思的詞，再玩配對遊戲。';return null;}
        questions=chosen.map(id=>({id,type:'match',options:[...chosen]}));
      } else if(mode==='lesson') {
        questions=unitIds.map(id=>makeQuestion(id,'meaning',pool)).concat(shuffle(unitIds).map((id,i)=>makeQuestion(id,['listen','reverse','type','listen'][i%4],pool)));
      } else {
        const ordered=mode==='review'?[...dueWords().map(w=>w.id),...shuffle(pool)]:shuffle(pool);
        const unique=[...new Set(ordered)];const chosen=unique.slice(0,8);
        while(chosen.length<8)chosen.push(...shuffle(unique).slice(0,8-chosen.length));
        questions=chosen.map((id,i)=>makeQuestion(id,mode==='listen'?'listen':['meaning','listen','reverse','type'][i%4],pool));
      }
      state.session={id:`${now()}-${Math.random().toString(36).slice(2,9)}`,mode,unit,index:0,questions,results:[],checked:false,selected:'',committed:false,started:now(),order:[],matched:[],left:null,right:null,mistakes:0,errors:[],failed:false,practice:mode==='lesson'&&state.hearts===0};
      state.lastResult=null;save();return state.session;
    }
    function question() {const s=state.session;return s&&!s.committed?s.questions[s.index]:null;}
    function answer(value) {
      const s=state.session,q=question();if(blocked()||!s||s.checked||s.mode==='match'||s.committed)return null;
      let ok;
      if(q.type==='sentence') {
        const order=Array.isArray(value)?value:s.order;
        if(order.length!==q.tokens.length||new Set(order).size!==order.length||order.some(i=>!integer(i,q.tokens.length-1)))return null;
        s.order=[...order];s.selected=order.join(',');ok=order.map(i=>q.tokens[i]).join(' ')===q.tokens.join(' ');
      } else {
        if(typeof value!=='string'||!value.trim()||value.length>1000)return null;
        if(q.type!=='type'&&!q.options.includes(value))return null;
        s.selected=value;ok=q.type==='type'?normalize(value)===normalize(wordById[q.id].text):value===q.id;
      }
      const result={id:q.id,ok,type:q.type,...(q.exampleId?{exampleId:q.exampleId}:{})};
      s.checked=true;s.results.push(result);wordResult(q.id,ok);
      if(!ok&&(s.mode==='boss'||s.mode==='lesson'&&!s.practice)) {
        if(state.hearts===5)state.heartAt=now();state.hearts=Math.max(0,state.hearts-1);
        if(!state.hearts){if(s.mode==='boss')s.failed=true;else s.practice=true;}
      }
      save();return result;
    }
    function advance() {
      const s=state.session;if(!s||s.mode==='match'||!s.checked||blocked())return null;
      if(s.failed||s.index+1>=s.questions.length)return finish();
      s.index++;s.checked=false;s.selected='';s.order=[];save();return question();
    }
    function rewardShells(amount) {state.shells+=amount;state.totalShells+=amount;}
    function finish() {
      const s=state.session;if(blocked()||!s||s.committed)return state.lastResult;
      const done=s.mode==='match'?s.matched.length===s.questions.length:s.failed||s.checked&&s.index===s.questions.length-1;
      if(!done)return null;
      s.committed=true;
      const correct=s.results.filter(r=>r.ok).length,total=s.questions.length,passed=!s.failed&&correct/total>=.75;
      const first=passed&&s.mode==='lesson'&&!state.completed[s.unit];
      if(passed&&s.mode==='lesson')state.completed[s.unit]={date:dateKey(now()),best:Math.max(correct,state.completed[s.unit]?.best||0)};
      const xp=correct*5,baseShells=first?40:Math.min(correct*2,16),d=day(),bonus=!d.claimed?20:0;
      state.xp+=xp;rewardShells(baseShells+bonus);d.xp+=xp;d.sessions++;d.correct+=correct;d.answers=(d.answers||0)+s.results.length;d.shells=(d.shells||0)+baseShells+bonus;
      d.claimed=true;
      if(s.mode==='review'){d.reviews++;state.hearts=Math.min(5,state.hearts+Math.floor(correct/2));}
      if(s.mode==='listen')d.listens=(d.listens||0)+1;
      if(s.mode==='match')d.matches=(d.matches||0)+1;
      if(s.mode==='sentence')d.sentences=(d.sentences||0)+1;
      if(s.mode==='boss'&&passed){state.bossWins++;d.bosses=(d.bosses||0)+1;}
      const result={id:s.id,date:dateKey(now()),at:now(),mode:s.mode,unit:s.unit,correct,total,xp,shells:baseShells+bonus,bonus,passed,first,failed:s.failed,answers:clone(s.results),mistakes:s.mistakes};
      state.lastResult=result;const history={...result};delete history.answers;
      state.history.unshift(history);state.history=state.history.slice(0,200);state.session=null;save();return result;
    }
    function matchPick(side,id) {
      if(side==='left')side='text';if(side==='right')side='meaning';
      const s=state.session;if(blocked()||!s||s.mode!=='match'||!['text','meaning'].includes(side)||s.matched.includes(id)||!s.questions.some(q=>q.id===id))return null;
      const key=side==='text'?'left':'right';s[key]=id;
      if(!s.left||!s.right){save();return {ok:null,matched:[...s.matched],complete:false,selected:{side,id}};}
      const ok=s.left===s.right;
      if(ok){const word=s.left;const firstTry=!s.errors.includes(word);s.matched.push(word);s.results.push({id:word,ok:firstTry,type:'match'});wordResult(word,firstTry);}
      else {s.mistakes++;if(!s.errors.includes(s.left))s.errors.push(s.left);}
      s.left=null;s.right=null;const matched=[...s.matched],complete=matched.length===s.questions.length;
      if(complete)finish();else save();return {ok,matched,complete,selected:null};
    }
    function arrange(index) {const s=state.session,q=question();if(blocked()||!s||s.checked||q?.type!=='sentence'||!integer(index,q.tokens.length-1)||s.order.includes(index))return s?.order||[];s.order.push(index);save();return [...s.order];}
    function removeToken(index) {const s=state.session;if(blocked()||!s||s.checked||!integer(index,s.order.length-1))return s?.order||[];s.order.splice(index,1);save();return [...s.order];}
    function quests() {
      const today=dateKey(now()),d=state.days[today]||{},start=weekStart();
      return [
        {id:'daily-lesson',title:'完成一場冒險',description:'完成一次課程或練習。',progress:d.sessions||0,target:1,reward:20,period:'daily',date:today},
        {id:'daily-listen',title:'聆聽小達人',description:'完成一次聽力遊戲。',progress:d.listens||0,target:1,reward:15,period:'daily',date:today},
        {id:'daily-match',title:'詞彙好朋友',description:'完成一次詞彙配對。',progress:d.matches||0,target:1,reward:15,period:'daily',date:today},
        {id:'weekly-xp',title:'每週探險家',description:'本週累積 200 XP。',progress:weekXp(),target:200,reward:50,period:'weekly',date:start}
      ].map(q=>({...q,key:`${q.id}:${q.date}`,claimed:Boolean(state.questClaims[`${q.id}:${q.date}`]),ready:q.progress>=q.target}));
    }
    function claimQuest(id) {
      if(blocked())return false;const q=quests().find(q=>q.id===id||q.key===id);if(!q||!q.ready||q.claimed)return false;
      state.questClaims[q.key]=true;rewardShells(q.reward);const d=day();d.shells=(d.shells||0)+q.reward;save();return true;
    }
    function purchase(id) {
      if(blocked())return false;syncDay();const item=ITEMS.find(i=>i.id===id);
      if(!item)return false;
      if(item.kind==='cosmetic'&&state.owned.includes(id)){state.equipped=state.equipped===id?null:id;save();return true;}
      if(item.kind==='heart'&&state.hearts===5||state.shells<item.price)return false;
      state.shells-=item.price;
      if(item.kind==='freeze')state.freezeDays+=id==='megafreeze'?7:1;
      else if(item.kind==='heart'){state.hearts=5;state.heartAt=now();}
      else{state.owned.push(id);state.equipped=id;}
      save();return true;
    }
    function achievements() {
      const st=stats();return [
        {id:'first',asset:'trophy',title:'第一場冒險',description:'通過第一個單元',earned:st.completed>=1,progress:st.completed,target:1},
        {id:'streak',asset:'flame',title:'七日同行',description:'連續學習七天',earned:st.streak>=7,progress:st.streak,target:7},
        {id:'words',asset:'wheat',title:'詞彙收藏家',description:'練習過一百個詞',earned:st.learned>=100,progress:st.learned,target:100},
        {id:'boss',asset:'crown',title:'記憶守護者',description:'通過一次守護者挑戰',earned:state.bossWins>0,progress:state.bossWins,target:1},
        {id:'freeze',asset:'freeze',title:'保護小幫手',description:'使用一天連續學習保護',earned:state.freezesUsed>0,progress:state.freezesUsed,target:1},
        {id:'journey',asset:'heart',title:'勇敢探索',description:'通過五個單元',earned:st.completed>=5,progress:st.completed,target:5},
        {id:'shells',asset:'shell',title:'閃亮貝殼',description:'累積賺取一千貝殼',earned:state.totalShells>=1000,progress:state.totalShells,target:1000},
        {id:'master',asset:'megafreeze',title:'完成學習小徑',description:`通過全部 ${units.length} 個單元`,earned:st.completed===units.length,progress:st.completed,target:units.length}
      ];
    }
    function collections() {
      return [
        {id:'aru',asset:'deer',title:'Aru 好朋友',owned:state.onboarded},
        ...achievements().map(a=>({id:a.id,asset:a.asset,title:a.title,owned:a.earned})),
        ...ITEMS.filter(i=>i.kind==='cosmetic').map(i=>({id:i.id,asset:i.asset,title:i.name,owned:state.owned.includes(i.id),equipped:state.equipped===i.id}))
      ];
    }
    function updatePreferences(patch) {
      if(blocked()||!object(patch))return false;
      if(patch.name!==undefined&&(typeof patch.name!=='string'||!patch.name.trim()||patch.name.trim().length>24))return false;
      if(patch.goal!==undefined&&![20,40,60].includes(patch.goal))return false;
      for(const key of ['onboarded','sound','reduceMotion'])if(patch[key]!==undefined&&typeof patch[key]!=='boolean')return false;
      for(const key of ['name','goal','onboarded','sound','reduceMotion'])if(patch[key]!==undefined)state[key]=key==='name'?patch[key].trim():patch[key];
      save();return true;
    }
    function exportData() {return storageBlocked&&rawBackup?rawBackup:JSON.stringify(state,null,2);}
    function previewImport(raw) {return validate(raw);}
    function importData(raw) {const restored=validate(raw);state=restored;storageBlocked=false;issue='';rawBackup='';syncDay();save();return state;}
    function restart() {state=fresh();storageBlocked=false;issue='';rawBackup='';save();return state;}
    if(!storageBlocked){syncDay();if(migrated)save();}
    return {KEY,LEGACY_KEY,COURSE_ID,words,wordById,units,examples,exampleById,chapters,items:ITEMS,
      get state(){return state;},get issue(){return issue;},get rawBackup(){return rawBackup;},get storageBlocked(){return storageBlocked;},get migrated(){return migrated;},
      save,updatePreferences,unlocked,nextUnit,stats,streak,start,question,answer,advance,finish,matchPick,arrange,removeToken,
      claimQuest,quests,purchase,achievements,collections,exportData,previewImport,importData,restart,syncDay,normalize,dateKey,
      dueWords,learnedWords};
  }
  return {create,KEY,LEGACY_KEY,COURSE_ID,ITEMS,normalize,dateKey};
});
