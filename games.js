/* Zuyu adventure games. Every Amis word and sentence comes from the course data. */
(function (root) {
  'use strict';

  function create(engine, hooks) {
    const e = engine;
    const h = hooks || {};
    let activeId = '';
    let branch = 'listen';
    let flipped = new Set();
    let matchFeedback = null;
    let matchTimer = null;
    const esc = value => String(value == null ? '' : value).replace(/[&<>"']/g, c => ({'&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;'}[c]));
    const state = () => e.state;
    const session = () => state().session;
    const word = id => e.wordById[id];
    const example = id => e.exampleById[id];
    const tell = message => h.toast && h.toast(message);
    const redraw = () => h.render && h.render();
    const save = () => e.save && e.save();
    const asset = (name, cls, alt) => h.asset ? h.asset(name, cls, alt) : '';
    const button = (label, action, cls = 'primary', attrs = '') => `<button type="button" class="btn ${cls}" data-game="${action}" ${attrs}>${label}</button>`;
    const link = item => item && /^https:\/\/e-dictionary\.ilrdf\.org\.tw\//.test(item.source || '') ? `<a class="textlink source-link source-small" href="${esc(item.source)}" target="_blank" rel="noopener noreferrer">辭典原文 ↗</a>` : '';
    const audioButton = (item, isExample = false, label = '播放原音') => item && item.audio ? `<button type="button" class="sound-button" data-game="${isExample ? 'play-example' : 'play-word'}" data-id="${esc(item.id)}" aria-label="${esc(label)}" title="${esc(label)}">🔊</button>` : '';
    const unit = s => e.units.find(u => String(u.id) === String(s.unit)) || e.units[Number(s.unit)] || null;

    function resetLocal(s) {
      if (!s || activeId === s.id) return;
      activeId = s.id;
      branch = s.branch === 'cards' ? 'cards' : 'listen';
      flipped = new Set();
      matchFeedback = null;
      clearTimeout(matchTimer);
    }

    function lessonWords(s) {
      const u = unit(s);
      const ids = u && (u.words || u.wordIds);
      const list = Array.isArray(ids) ? ids.map(x => typeof x === 'string' ? x : x.id) : (s.questions || []).map(q => q.id);
      return [...new Set(list)].map(word).filter(Boolean).slice(0, 4);
    }

    function progress(s) {
      const total = (s.questions || []).length;
      const done = s.mode === 'match' ? (s.matched || []).length : Math.min(total, s.index + (s.checked ? 1 : 0));
      const percentage = total ? done / total * 100 : 0;
      const hearts = Math.max(0, Math.min(5, Number(state().hearts) || 0));
      return `<div class="lesson-top">${button('✕', 'pause', 'ghost icononly close', 'aria-label="暫停並保留進度" title="暫停並保留進度"')}<div class="progress-track mint" role="progressbar" aria-label="任務進度" aria-valuemin="0" aria-valuemax="${total}" aria-valuenow="${done}"><span style="width:${percentage}%"></span></div><span class="tag">${done} / ${total}</span>${s.mode === 'boss' || s.mode === 'lesson' ? `<span class="boss-hearts" aria-label="剩餘 ${hearts} 顆愛心">${'♥'.repeat(hearts)}${'♡'.repeat(5 - hearts)}</span>` : '<span class="tag sky">秀姑巒阿美語</span>'}</div>`;
    }

    function scene(s, caption) {
      const names = {lesson:'📖 詞語探險', listen:'🎧 聲音尋寶', review:'🌱 記憶小徑', match:'🧩 詞語配對', sentence:'🧱 例句拼圖', boss:'👹 守門挑戰'};
      const u = unit(s);
      return `<div class="lesson-scene${s.mode === 'boss' ? ' boss-scene' : ''}"><span class="scene-label">${esc(names[s.mode] || '🦌 阿鹿的探險')} ${u && s.mode === 'lesson' ? `· ${esc(u.title)}` : ''}</span>${asset('deer', 'game-deer', '阿鹿陪你學習')}<div class="scene-caption"><span aria-hidden="true">💭</span> ${esc(caption)}</div></div>`;
    }

    function layout(s, inside, caption) {
      return `<section class="lesson-layout" aria-label="互動學習任務">${progress(s)}<div class="panel lesson-canvas">${scene(s, caption)}<div class="lesson-content">${inside}</div></div><p class="muted text-center game-meta">詞語、釋義、例句與原音：原住民族語言線上辭典。離開任務後可繼續進度。</p></section>`;
    }

    function intro(s) {
      const list = lessonWords(s);
      if (s.mode === 'boss') {
        return layout(s, `<div class="game-intro"><span class="tag pink">⚔️ 守門挑戰</span><h2 tabindex="-1" data-game-heading>準備好接受挑戰了嗎？</h2><p class="prompt">守門任務會交替考驗聽力、詞義與拼寫。答錯會消耗一顆愛心；愛心用完，這次挑戰就會結束。</p><div class="notice">每題只能提交一次。先仔細聽，也可以重播原音。</div><div class="lesson-actions">${button('先去練習', 'pause', 'ghost mini')}${button('接受挑戰 ⚔️', 'intro-ready')}</div></div>`, '帶上你學過的詞，勇敢來試試！即使這次沒通過，也可以回去複習後再挑戰。');
      }
      const rows = list.map(w => {
        const shown = branch === 'listen' || flipped.has(w.id);
        return `<div class="study-word${shown ? ' is-flipped' : ''}">${audioButton(w, false, `播放 ${w.text} 的原音`)}${branch === 'cards' ? `<button type="button" class="study-main" data-game="flip" data-id="${esc(w.id)}" aria-expanded="${shown}"><strong lang="ami">${esc(w.text)}</strong><span class="study-card-${shown ? 'back' : 'face'}">${shown ? esc(w.meaning) : '點一下，看看中文意思'}</span></button>` : `<div class="study-main"><strong lang="ami">${esc(w.text)}</strong><span>${esc(w.meaning)}</span></div>`}${link(w)}</div>`;
      }).join('');
      const firstExample = (e.examples || []).find(x => list.some(w => w.id === (x.word || x.wordId)));
      const sample = firstExample && branch === 'listen' ? `<div class="study-example"><div class="dialog">${audioButton(firstExample, true, '播放辭典例句原音')}<div><small class="muted">聽聽辭典中的用法</small><p lang="ami">${esc(firstExample.text)}</p><p>${esc(firstExample.meaning)}</p>${link(firstExample)}</div></div></div>` : '';
      return layout(s, `<div class="game-intro"><span class="tag green">🌱 出發前的小準備</span><h2 tabindex="-1" data-game-heading>選一條路，認識新詞！</h2><p class="prompt">阿鹿準備了 ${list.length} 個詞。你想先聽聲音，還是翻開詞卡？兩條路都會通往這次的任務。</p><div class="branch-options"><button type="button" class="branch-choice${branch === 'listen' ? ' active' : ''}" data-game="branch" data-value="listen" aria-pressed="${branch === 'listen'}"><span>🎧</span><b>先聽原音</b><small>聽聲音，記住詞義</small></button><button type="button" class="branch-choice${branch === 'cards' ? ' active' : ''}" data-game="branch" data-value="cards" aria-pressed="${branch === 'cards'}"><span>🃏</span><b>先認識詞</b><small>翻詞卡，找出意思</small></button></div><div class="study-list">${rows}</div>${sample}<div class="lesson-actions">${button('暫停探險', 'pause', 'ghost mini')}${button('準備好了，出發 →', 'intro-ready')}</div></div>`, branch === 'cards' ? '每翻開一張詞卡，就多認識一位詞語朋友。按喇叭還能聽到原音喔！' : '先放慢腳步，聽聽這些詞的聲音。準備好後，我們就一起出發！');
    }

    function lastAnswer(s) {
      return s.checked && s.results && s.results.length ? s.results[s.results.length - 1] : null;
    }

    function combo(s) {
      let n = 0;
      for (let i = (s.results || []).length - 1; i >= 0 && s.results[i].ok; i--) n++;
      return n > 1 ? `<span class="combo-badge">⚡ ${n} 連續答對！</span>` : '';
    }

    function feedback(s, q) {
      const result = lastAnswer(s);
      if (!result) return '';
      const item = q.type === 'sentence' ? example(q.exampleId) : word(q.id);
      return `<div class="game-feedback ${result.ok ? 'correct' : 'incorrect'}" role="status" tabindex="-1" data-game-feedback><strong>${result.ok ? '🌟 答對了！又前進了一步！' : s.failed ? '💛 愛心用完了，這次挑戰到這裡。' : '💡 記住這次的答案，下次就更熟悉！'}</strong>${combo(s)}${item ? `<div class="feedback-answer"><span lang="ami">${esc(item.text)}</span><span>${esc(item.meaning)}</span>${audioButton(item, q.type === 'sentence')}${link(item)}</div>` : ''}</div>`;
    }

    function nextButton(s) {
      const end = s.failed || s.index >= (s.questions || []).length - 1;
      return button(end ? (s.failed ? '查看本次結果 →' : '完成任務，領取成果 🎉') : '繼續前進 →', 'next');
    }

    function quiz(s, q) {
      const w = word(q.id);
      if (!w) return empty('找不到這道題目的詞語。');
      const copy = {
        meaning: ['🌟 詞義探索', '這個詞是什麼意思？', '看一看阿美語詞語，選出辭典中的中文意思。', '每個詞都有自己的意思。仔細觀察，再選出最合適的一張卡。'],
        listen: ['🎧 聲音尋寶', '聽到了什麼意思？', '按喇叭聽原音，再選出中文意思。提交後才會揭曉拼寫。', '線索藏在聲音裡！可以再聽一次，不用急著回答。'],
        reverse: ['🧭 詞語指路', '找到正確的阿美語詞！', '看看中文釋義，選出相對應的阿美語詞。', '你已經認識這些詞了。找到正確的詞，帶阿鹿走向下一站！'],
        type: ['✍️ 拼寫小徑', '把聽見的詞寫出來！', '參考中文釋義與原音，輸入阿美語拼寫。請留意字母與符號。', '慢慢聽，把聲音變成字母。原音可以重播，拼寫完成後再提交。']
      }[q.type] || ['🌟 詞語任務', '選出正確答案', '完成這道練習。', '跟阿鹿一起找出答案。'];
      const hidden = q.type === 'listen' && !s.checked;
      const prompt = q.type === 'reverse' || q.type === 'type' ? w.meaning : hidden ? '聽一聽，找線索' : w.text;
      const clue = `<div class="dialog">${q.type !== 'reverse' ? audioButton(w, false, '播放題目原音') : '<span class="question-symbol" aria-hidden="true">🧭</span>'}<div><b${q.type === 'meaning' || (q.type === 'listen' && s.checked) ? ' lang="ami"' : ''}>${esc(prompt)}</b><br><small class="muted">${q.type === 'listen' ? '秀姑巒阿美語 · 辭典原音' : q.type === 'reverse' || q.type === 'type' ? '本題採用的辭典釋義' : '秀姑巒阿美語'}</small></div></div>`;
      let controls;
      if (q.type === 'type') {
        controls = `<form data-game-form="spelling" novalidate><label class="spell-hint" for="game-spelling">輸入阿美語詞語</label><input class="spell-field" id="game-spelling" name="spelling" type="text" lang="ami" autocomplete="off" autocapitalize="none" spellcheck="false" placeholder="在這裡輸入…" value="${esc(s.selected || '')}" ${s.checked ? 'disabled' : ''} aria-describedby="spelling-help"><p class="spell-hint" id="spelling-help">按 Enter 或「確認拼寫」提交。</p>${!s.checked ? '<button class="btn primary" type="submit">確認拼寫 ✓</button>' : ''}</form>`;
      } else {
        controls = `<div class="answer-list" aria-label="答案選項">${(q.options || []).map((id, i) => {
          const option = word(id);
          if (!option) return '';
          const selected = s.selected === id;
          const right = s.checked && id === q.id;
          const wrong = s.checked && selected && id !== q.id;
          return `<button type="button" class="answer-btn${right ? ' selected' : wrong ? ' incorrect' : ''}" data-game="answer" data-id="${esc(id)}" ${s.checked ? 'disabled' : ''}><span${q.type === 'reverse' ? ' lang="ami"' : ''}>${String.fromCharCode(65 + i)}. ${esc(q.type === 'reverse' ? option.text : option.meaning)}</span><span aria-hidden="true">${right ? '✓' : wrong ? '✕' : '○'}</span></button>`;
        }).join('')}</div>`;
      }
      return layout(s, `<span class="tag ${s.mode === 'boss' ? 'pink' : 'sky'}">${s.mode === 'boss' ? '⚔️ 守門挑戰 · ' : ''}${copy[0]}</span><h2 tabindex="-1" data-game-heading>${copy[1]}</h2><p class="prompt">${copy[2]}</p>${clue}${controls}${feedback(s, q)}<div class="lesson-actions">${button('稍後繼續', 'pause', 'ghost mini')}${s.checked ? nextButton(s) : '<span class="spell-hint">每題提交一次</span>'}</div>`, copy[3]);
    }

    function sentence(s, q) {
      const item = example(q.exampleId);
      if (!item) return empty('這個單元目前沒有可用的辭典例句。');
      const order = s.order || [];
      const tokens = q.tokens || [];
      const choices = q.choices || tokens.map((_, i) => i);
      const placed = order.map((index, position) => `<button type="button" class="word-chip" data-game="remove-token" data-index="${position}" ${s.checked ? 'disabled' : ''} aria-label="移回 ${esc(tokens[index])}"><span lang="ami">${esc(tokens[index])}</span><small aria-hidden="true"> ×</small></button>`).join('');
      return layout(s, `<span class="tag green">🧱 原文例句拼圖</span><h2 tabindex="-1" data-game-heading>把句子帶回原來的順序！</h2><p class="prompt">先聽辭典例句，再依照中文意思排列詞塊。點選上方詞塊可以移回。</p><div class="dialog">${audioButton(item, true, '播放本題例句原音')}<div><b>${esc(item.meaning)}</b><br><small class="muted">辭典例句 · 保留原文的詞序與標點</small></div></div><div class="sentence-slot" aria-label="你的排列" aria-live="polite">${placed || '<span class="sentence-placeholder">點下方詞塊，把句子拼起來…</span>'}</div><div class="token-bank word-chips" aria-label="可用詞塊">${choices.map(index => `<button type="button" class="word-chip${order.includes(index) ? ' picked' : ''}" data-game="token" data-index="${index}" ${s.checked || order.includes(index) ? 'disabled' : ''}><span lang="ami">${esc(tokens[index])}</span></button>`).join('')}</div>${feedback(s, q)}<div class="lesson-actions">${button('稍後繼續', 'pause', 'ghost mini')}${s.checked ? nextButton(s) : button('確認排列 ✓', 'check-sentence', 'primary', order.length !== tokens.length ? 'disabled' : '')}</div>`, '每一塊拼圖都來自真正的辭典例句。聽一聽它的節奏，再把詞塊排回原位！');
    }

    function match(s) {
      const ids = (s.questions || []).map(q => q.id);
      const validOrder = value => Array.isArray(value) && value.length === ids.length && new Set(value).size === ids.length && value.every(id => ids.includes(id));
      const shuffle = values => { const list = [...values]; for (let i = list.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [list[i], list[j]] = [list[j], list[i]]; } return list; };
      if (!validOrder(s.gameLeftOrder) || !validOrder(s.gameRightOrder)) { s.gameLeftOrder = shuffle(ids); s.gameRightOrder = shuffle(ids); if (s.gameRightOrder.every((id, i) => id === s.gameLeftOrder[i])) s.gameRightOrder.push(s.gameRightOrder.shift()); save(); }
      const left = s.gameLeftOrder;
      const right = s.gameRightOrder;
      const matched = s.matched || [];
      const complete = matched.length === ids.length;
      const column = (list, side) => `<div class="match-column"><p class="muted bold">${side === 'text' ? '阿美語詞語' : '中文釋義'}</p>${list.map(id => {
        const w = word(id);
        if (!w) return '';
        const done = matched.includes(id);
        const picked = id === (side === 'text' ? s.left : s.right);
        const wrong = matchFeedback && !matchFeedback.ok && matchFeedback.ids.includes(id);
        return `<button type="button" class="match-card${done ? ' matched' : picked ? ' selected' : wrong ? ' incorrect' : ''}" data-game="match" data-side="${side}" data-id="${esc(id)}" ${done ? 'disabled' : ''} aria-pressed="${!!picked}"${side === 'text' ? ' lang="ami"' : ''}><span>${esc(side === 'text' ? w.text : w.meaning)}</span>${done ? '<span aria-hidden="true">✓</span>' : ''}</button>`;
      }).join('')}</div>`;
      return layout(s, `<span class="tag pink">🧩 詞語配對</span><h2 tabindex="-1" data-game-heading>${complete ? '四組詞語都找到夥伴了！' : '幫詞語找到它的意思！'}</h2><p class="prompt">先點一個阿美語詞，再點相對應的中文意思。也可以先選中文。配對成功後，卡片會留在原位。</p><div class="match-meter"><b>${matched.length} / ${ids.length} 組完成</b><span class="muted">${Number(s.mistakes) || 0} 次重新嘗試</span></div><div class="match-grid">${column(left, 'text')}${column(right, 'meaning')}</div><div class="game-feedback ${complete || matchFeedback && matchFeedback.ok ? 'correct' : matchFeedback ? 'incorrect' : ''}" role="status" aria-live="polite">${complete ? '🎉 全部配對成功！你可以領取這次的學習成果了。' : matchFeedback ? matchFeedback.ok ? '✨ 找到夥伴了！繼續尋找下一組。' : '💡 這兩張不是同一組，再觀察一下。' : '點選一張卡片，開始尋找它的夥伴。'}</div><div class="lesson-actions">${button('稍後繼續', 'pause', 'ghost mini')}${complete ? button('完成配對，查看成果 🎉', 'next') : '<span class="spell-hint">成功配對的卡片會亮起</span>'}</div>`, '不同語言也能成為好朋友！把每一個詞和它的意思連在一起，完成配對任務。');
    }

    function empty(message) {
      return `<section class="panel text-center"><h2>先回到探險地圖吧！</h2><p class="muted">${esc(message || '目前沒有進行中的任務。請選一個單元，或到遊戲練習場開始。')}</p>${button('前往練習場 →', 'practice')}</section>`;
    }

    function view() {
      const s = session();
      if (!s) return empty();
      resetLocal(s);
      if ((s.mode === 'lesson' || s.mode === 'boss') && !s.introDone && s.index === 0 && !(s.results || []).length) return intro(s);
      if (s.mode === 'match') return match(s);
      const q = e.question();
      if (!q) return empty('目前的任務已經結束，請查看學習紀錄或開始新的任務。');
      return q.type === 'sentence' ? sentence(s, q) : quiz(s, q);
    }

    function focus(selector) {
      if (typeof document === 'undefined') return;
      const target = document.querySelector(selector);
      if (target) target.focus({preventScroll:true});
    }

    function afterAnswer() {
      const result = session()?.results?.at(-1);
      if (result && h.feedback) h.feedback(result.ok);
      redraw();
      focus('[data-game-feedback]');
    }

    function finishOrRender() {
      if (!session()) {
        if (h.finish) h.finish(state().lastResult);
        return;
      }
      redraw();
      focus('[data-game-heading]');
    }

    function checkSpelling() {
      const s = session();
      if (!s || s.checked) return;
      const input = typeof document !== 'undefined' && document.getElementById('game-spelling');
      const value = input ? input.value : s.selected;
      if (!String(value || '').trim()) {
        tell('請先輸入阿美語拼寫。');
        if (input) input.focus();
        return;
      }
      e.answer(String(value));
      afterAnswer();
    }

    function handle(action, element) {
      const s = session();
      const d = element && element.dataset || {};
      if (action === 'practice') { if (h.navigate) h.navigate('practice'); return true; }
      if (action === 'pause') { save(); if (h.navigate) h.navigate(s && (s.mode === 'lesson' || s.mode === 'boss') ? 'stories' : 'practice'); tell('任務進度已保留，隨時可以繼續。'); return true; }
      if (!s) return false;
      resetLocal(s);
      if (action === 'branch') { branch = d.value === 'cards' ? 'cards' : 'listen'; s.branch = branch; save(); redraw(); return true; }
      if (action === 'flip') { flipped.has(d.id) ? flipped.delete(d.id) : flipped.add(d.id); redraw(); return true; }
      if (action === 'intro-ready') { s.introDone = true; save(); redraw(); focus('[data-game-heading]'); return true; }
      if (action === 'play-word' || action === 'play-example') {
        const item = action === 'play-word' ? word(d.id) : example(d.id);
        if (item && h.play) h.play(item, element);
        else tell('目前沒有可播放的原音。');
        return true;
      }
      if (action === 'answer') { if (!s.checked) { e.answer(d.id); afterAnswer(); } return true; }
      if (action === 'check-spelling') { checkSpelling(); return true; }
      if (action === 'next') { e.advance(); matchFeedback = null; finishOrRender(); return true; }
      if (action === 'token') { if (!s.checked) { e.arrange(Number(d.index)); redraw(); focus('[data-game="token"]:not([disabled]), [data-game="check-sentence"]:not([disabled])'); } return true; }
      if (action === 'remove-token') { if (!s.checked) { e.removeToken(Number(d.index)); redraw(); focus('[data-game="token"]:not([disabled])'); } return true; }
      if (action === 'check-sentence') { if (!s.checked) { const q = e.question(); if ((s.order || []).length !== (q.tokens || []).length) tell('請先把所有詞塊排好。'); else { e.answer(s.order.slice()); afterAnswer(); } } return true; }
      if (action === 'match') {
        const previous = s.left || s.right;
        const result = e.matchPick(d.side, d.id);
        if (result && typeof result.ok === 'boolean') {
          // A correct match already plays the official pronunciation below.
          if (!result.ok && h.feedback) h.feedback(false);
          matchFeedback = {ok:result.ok, ids:[previous, d.id]};
          if (result.ok && state().sound && h.play && word(d.id)) h.play(word(d.id), null);
          clearTimeout(matchTimer);
          if (!result.ok) matchTimer = setTimeout(() => { matchFeedback = null; if (session() && session().id === activeId) redraw(); }, 1100);
        }
        if (!session()) finishOrRender();
        else { redraw(); focus(`[data-game="match"][data-side="${d.side === 'text' ? 'meaning' : 'text'}"]:not([disabled])`); }
        return true;
      }
      return false;
    }

    function onInput(event) {
      const target = event && event.target;
      const s = session();
      if (s && !s.checked && target && target.id === 'game-spelling') { s.selected = target.value; save(); return true; }
      return false;
    }

    function onSubmit(event) {
      const target = event && event.target;
      if (target && target.matches && target.matches('[data-game-form="spelling"]')) { event.preventDefault(); checkSpelling(); return true; }
      return false;
    }

    function begin(mode = 'lesson', unitId) {
      const normalized = mode === 'story' ? 'lesson' : mode;
      const result = e.start(normalized, unitId);
      if (!result) { if (e.issue) tell(e.issue); return result; }
      resetLocal(session());
      if (h.navigate) h.navigate(normalized === 'match' || normalized === 'sentence' || normalized === 'boss' ? normalized : 'lesson');
      redraw();
      return result;
    }

    function cleanup() { clearTimeout(matchTimer); matchTimer = null; matchFeedback = null; }
    return {view, handle, onInput, onSubmit, begin, cleanup};
  }

  root.ZuyuGames = {create};
  if (typeof module === 'object' && module.exports) module.exports = root.ZuyuGames;
})(typeof globalThis !== 'undefined' ? globalThis : this);
