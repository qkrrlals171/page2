// 화면 전환과 화면별 동작.
//
// 화면은 주소의 # 뒤 이름으로 고릅니다(#home, #study, #quiz, #words).
// 새 화면을 추가하려면
//   1) index.html에 <section id="screen-이름" class="screen" hidden> 추가
//   2) 탭 메뉴에 <a href="#이름"> 추가
//   3) 아래 screens에 { enter() { ... } } 추가 (화면에 들어올 때마다 불림)
(() => {
  const $ = (id) => document.getElementById(id);
  const state = { words: [], meta: {} }; // 단어 하나 = 단어 정보 + 학습 기록 (storage.js 참고)
  let store = null;
  let currentScreen = null;

  // ---------- 공통 ----------
  function shuffle(list) {
    const a = list.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }

  // 브라우저 내장 음성으로 발음 듣기 (브라우저마다 목소리가 다름)
  const canSpeak = 'speechSynthesis' in window;
  function speak(text) {
    if (!canSpeak) return;
    speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.lang = 'en-US';
    speechSynthesis.speak(u);
  }

  const dueWords = () => SRS.todayWords(state.words); // 복습할 단어 + 오늘 몫의 새 단어
  const byAdded = (a, b) => (b.added ?? 0) - (a.added ?? 0);
  const findWord = (word) => state.words.find((w) => w.word.toLowerCase() === word.toLowerCase());
  const newId = () => 'u' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  // 저장에 성공하면 이전 '저장하지 못했어요' 안내를 지웁니다.
  const save = (w) => store.put(w, state.words).then((ok) => ok && notice(''));

  // 화면 위 안내. kind가 'ok'면 알림, 없으면 오류.
  function notice(msg, kind) {
    $('notice').textContent = msg || '';
    $('notice').hidden = !msg;
    $('notice').classList.toggle('ok', kind === 'ok');
  }

  function onSaveError(e) {
    const code = e && e.code;
    if (code === 'quota_exceeded') notice('저장 공간이 다 찼어요. 안 쓰는 단어를 지워 주세요.');
    else if (code === 'invalid_argument') notice('이 화면에서는 저장할 수 없어요.');
    else notice('저장하지 못했어요. 인터넷 연결을 확인한 뒤 다시 해 주세요.');
  }

  // 두 번 눌러야 실행되는 버튼 (Claude 앱에서는 확인 창을 띄울 수 없어서)
  function tapTwice(btn, armedLabel, action) {
    if (btn.dataset.armed) return action();
    const label = btn.textContent;
    btn.dataset.armed = '1';
    btn.textContent = armedLabel;
    btn.classList.add('armed');
    setTimeout(() => {
      delete btn.dataset.armed;
      btn.textContent = label;
      btn.classList.remove('armed');
    }, 3000);
  }

  // ---------- 홈 ----------
  const home = {
    enter() {
      const empty = state.words.length === 0;
      $('home-empty').hidden = !empty;
      document.querySelector('.stats').hidden = empty;
      $('home-start').hidden = empty;
      $('home-note').hidden = empty;
      $('stat-due').textContent = dueWords().length;
      $('stat-learned').textContent = state.words.filter((w) => SRS.isLearned(w)).length;
      $('stat-total').textContent = state.words.length;
    },
  };

  // ---------- 카드 학습 ----------
  const study = {
    queue: [],
    current: null,
    flipped: false,

    enter() {
      this.queue = shuffle(dueWords());
      const none = state.words.length === 0;
      $('study-empty-text').textContent = none ? '단어장에 단어를 먼저 넣어 주세요.' : '오늘 복습할 단어를 다 봤어요.';
      $('study-empty-quiz').textContent = none ? '단어 넣으러 가기' : '퀴즈 풀기';
      $('study-empty-quiz').href = none ? '#words' : '#quiz';
      this.next();
    },

    next() {
      this.current = this.queue.shift() || null;
      this.flipped = false;
      $('study-body').hidden = !this.current;
      $('study-empty').hidden = !!this.current;
      if (!this.current) return;

      const w = this.current;
      $('study-progress').textContent = `남은 카드 ${this.queue.length + 1}장`;
      $('card-word').textContent = w.word;
      $('card-pos').textContent = w.pos || '';
      $('card-meaning').textContent = w.meaning;
      $('card-example').textContent = w.example || '';
      $('card-example-ko').textContent = w.exampleKo || '';
      $('card-back').hidden = true;
      $('study-front').hidden = false;
      $('study-back').hidden = true;
    },

    flip() {
      if (!this.current || this.flipped) return;
      this.flipped = true;
      $('card-back').hidden = false;
      $('study-front').hidden = true;
      $('study-back').hidden = false;
    },

    answer(g) {
      if (!this.current || !this.flipped) return;
      const w = this.current;
      Object.assign(w, SRS.grade(w, g));
      save(w);
      // 몰라요는 이번 학습이 끝나기 전에 한 번 더 봅니다.
      if (g === SRS.GRADE.AGAIN) this.queue.push(w);
      this.next();
    },
  };

  $('card-speak').hidden = !canSpeak;
  $('btn-flip').addEventListener('click', () => study.flip());
  $('card-speak').addEventListener('click', () => study.current && speak(study.current.word));
  $('study-back').addEventListener('click', (e) => {
    const btn = e.target.closest('[data-grade]');
    if (btn) study.answer(Number(btn.dataset.grade));
  });
  document.addEventListener('keydown', (e) => {
    if (currentScreen !== 'study' || e.target.matches('input') || e.repeat) return;
    if (e.key === ' ' || e.key === 'Enter') {
      e.preventDefault();
      study.flip();
    } else if (['1', '2', '3'].includes(e.key)) {
      study.answer(Number(e.key) - 1);
    }
  });

  // ---------- 퀴즈 ----------
  // 오늘 볼 단어(복습할 단어 + 오늘 몫의 새 단어)로 문제를 내고, 결과를 복습 일정에 남깁니다.
  //   맞히면 한 칸 위 상자로, 틀리면 0번 상자로 가고 이번 퀴즈가 끝나기 전에 한 번 더 나옵니다.
  // 오늘 몫을 다 풀면 '연습'으로 전체 단어에서 10문제를 풀 수 있습니다. 연습은 기록하지 않습니다.
  // 문제 만들기는 quiz.js.
  const PRACTICE_SIZE = 10;
  const ASK = {
    en: '알맞은 뜻을 고르세요',
    ko: '알맞은 영어 단어를 고르세요',
    ex: '빈칸에 들어갈 단어를 고르세요',
  };

  const quiz = {
    mode: 'en',
    practice: false,
    queue: [],
    q: null, // 지금 문제
    answered: false,
    missed: new Set(),
    firstTry: 0,
    count: 0,

    enter() {
      this.start(false);
    },

    setMode(mode) {
      if (!Quiz.MODES.includes(mode)) return;
      this.mode = mode;
      try {
        localStorage.setItem('vocab.quizMode', mode);
      } catch (e) {
        // 기억 못 해도 괜찮습니다.
      }
      document.querySelectorAll('#quiz-modes button').forEach((b) => {
        b.setAttribute('aria-pressed', String(b.dataset.mode === mode));
      });
      if (this.q && !this.answered) this.show(this.q.word); // 아직 안 푼 문제는 새 방식으로 다시
    },

    start(practice) {
      const enough = state.words.length >= Quiz.CHOICES;
      $('quiz-empty').hidden = enough;
      $('quiz-body').hidden = !enough;
      $('quiz-result').hidden = true;
      this.q = null;
      if (!enough) return;
      this.practice = practice;
      this.queue = practice ? shuffle(state.words).slice(0, PRACTICE_SIZE) : shuffle(dueWords());
      this.count = this.queue.length;
      this.missed = new Set();
      this.firstTry = 0;
      this.next();
    },

    next() {
      const w = this.queue.shift();
      if (!w) return this.finish();
      this.show(w);
    },

    show(w) {
      const q = Quiz.make(w, this.mode, state.words);
      if (!q) return this.next(); // 뜻이 겹쳐 보기를 못 만들면 건너뜀
      this.q = q;
      this.answered = false;
      $('quiz-body').hidden = false;
      $('quiz-result').hidden = true;
      $('quiz-progress').textContent = this.practice
        ? `연습 · 남은 문제 ${this.queue.length + 1}개`
        : `오늘 공부 · 남은 문제 ${this.queue.length + 1}개`;
      $('quiz-ask').textContent = ASK[q.mode];

      const prompt = $('quiz-prompt');
      prompt.className = 'prompt ' + q.mode;
      prompt.replaceChildren();
      if (q.mode === 'en') {
        prompt.textContent = w.word;
        $('quiz-sub').textContent = '';
      } else if (q.mode === 'ko') {
        prompt.textContent = w.meaning;
        $('quiz-sub').textContent = w.pos || '';
      } else {
        const gap = document.createElement('span');
        gap.className = 'gap';
        gap.textContent = '_____';
        prompt.append(q.blank.before, gap, q.blank.after);
        $('quiz-sub').textContent = w.exampleKo || '';
      }

      const box = $('quiz-choices');
      box.replaceChildren();
      q.choices.forEach((c, i) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'btn';
        btn.textContent = q.mode === 'en' ? c.meaning : c.word;
        btn.dataset.correct = c === w ? '1' : '';
        btn.dataset.key = String(i + 1);
        btn.addEventListener('click', () => this.pick(btn));
        box.append(btn);
      });
      $('quiz-feedback').hidden = true;
      $('quiz-next').hidden = true;
    },

    pick(btn) {
      if (!this.q || this.answered) return;
      this.answered = true;
      const w = this.q.word;
      const right = !!btn.dataset.correct;
      [...$('quiz-choices').children].forEach((b) => {
        b.disabled = true;
        if (b.dataset.correct) b.classList.add('correct');
      });
      if (!right) btn.classList.add('wrong');

      if (!this.practice) {
        Object.assign(w, SRS.grade(w, right ? SRS.GRADE.GOOD : SRS.GRADE.AGAIN));
        save(w);
      }
      if (right) {
        if (!this.missed.has(w.id)) this.firstTry++;
      } else {
        this.missed.add(w.id);
        this.queue.push(w); // 끝나기 전에 한 번 더
      }

      $('quiz-verdict').textContent = right ? '맞았어요!' : '틀렸어요. 끝나기 전에 한 번 더 나와요.';
      $('quiz-verdict').className = 'verdict ' + (right ? 'good' : 'bad');
      $('quiz-answer').replaceChildren();
      const strong = document.createElement('strong');
      strong.textContent = w.word;
      $('quiz-answer').append(strong, `${w.pos ? ' (' + w.pos + ')' : ''} — ${w.meaning}`);
      const ex = $('quiz-example');
      ex.replaceChildren();
      if (w.example) {
        const gap = Quiz.blank(w.word, w.example);
        if (gap) {
          const b = document.createElement('strong');
          b.textContent = w.example.slice(gap.before.length, w.example.length - gap.after.length);
          ex.append(gap.before, b, gap.after);
        } else {
          ex.append(w.example);
        }
        if (w.exampleKo) ex.append(document.createElement('br'), w.exampleKo);
      }
      $('quiz-feedback').hidden = false;
      $('quiz-next').hidden = false;
      $('quiz-next').focus();
    },

    finish() {
      this.q = null;
      $('quiz-body').hidden = true;
      $('quiz-result').hidden = false;
      if (!this.count) {
        $('quiz-score').textContent = '오늘 풀 단어를 다 풀었어요. 내일 다시 오세요!';
      } else {
        $('quiz-score').textContent = `${this.practice ? '연습 끝! ' : '오늘 공부 끝! '}`
          + `${this.count}문제 중 ${this.firstTry}개를 한 번에 맞혔어요.`;
      }
      $('quiz-practice').textContent = this.practice ? '한 번 더 연습하기' : '전체 단어로 연습하기';
    },
  };

  try {
    quiz.mode = localStorage.getItem('vocab.quizMode') || 'en';
  } catch (e) {
    // 기본은 영 → 한
  }
  quiz.setMode(quiz.mode);
  $('quiz-modes').addEventListener('click', (e) => {
    const b = e.target.closest('[data-mode]');
    if (b) quiz.setMode(b.dataset.mode);
  });
  $('quiz-next').addEventListener('click', () => quiz.next());
  $('quiz-practice').addEventListener('click', () => quiz.start(true));
  $('quiz-speak').hidden = !canSpeak;
  $('quiz-speak').addEventListener('click', () => quiz.q && speak(quiz.q.word.word));
  document.addEventListener('keydown', (e) => {
    if (currentScreen !== 'quiz' || e.target.matches('input') || e.repeat || !quiz.q) return;
    if (!quiz.answered && ['1', '2', '3', '4'].includes(e.key)) {
      const btn = $('quiz-choices').querySelector(`[data-key="${e.key}"]`);
      if (btn) quiz.pick(btn);
    } else if (quiz.answered && e.key === 'Enter' && e.target.id !== 'quiz-next') {
      e.preventDefault();
      quiz.next();
    }
  });

  // ---------- 단어장 ----------
  // TODO: 검색, 정렬(상자 순·추가 순)
  const FIELDS = { pos: 'f-pos', meaning: 'f-meaning', example: 'f-example', exampleKo: 'f-example-ko' };

  const words = {
    editId: null,
    busy: false,

    enter() {
      this.render();
      this.updateHelp();
    },

    render() {
      const now = SRS.today();
      $('word-count').textContent = `단어 ${state.words.length}개`;
      $('word-count').hidden = state.words.length === 0;
      $('words-empty').hidden = state.words.length > 0;
      const list = $('word-list');
      list.replaceChildren();
      for (const w of state.words) {
        const li = document.createElement('li');
        const el = (tag, cls, text) => {
          const e = document.createElement(tag);
          e.className = cls;
          e.textContent = text;
          return e;
        };

        const head = el('span', 'w', w.word);
        if (w.pos) head.append(' ', el('span', 'pos', w.pos));
        const box = el('span', 'box', !w.due ? '새 단어'
          : `상자 ${w.box} · ${w.due <= now ? '오늘' : w.due.slice(5).replace('-', '/')} 복습`);
        const meaning = el('span', 'm', w.meaning);

        const tools = el('span', 'tools', '');
        const edit = el('button', 'link', '고치기');
        edit.type = 'button';
        edit.addEventListener('click', () => this.startEdit(w));
        const del = el('button', 'link', '삭제');
        del.type = 'button';
        del.addEventListener('click', () => tapTwice(del, '정말 삭제', () => this.remove(w)));
        tools.append(edit, del);

        li.append(head, box, meaning, tools);
        list.append(li);
      }
    },

    updateHelp() {
      const auto = Fill.ready() && !this.editId;
      $('f-help').textContent = auto
        ? '영어 단어만 쓰면 뜻과 예문은 Claude가 채워요.'
        : this.editId ? '고칠 내용을 쓰고 저장을 누르세요.' : '뜻을 직접 써 주세요. (Claude 앱에서 열면 자동으로 채워져요)';
      if (!Fill.ready()) $('f-manual').open = true;
    },

    status(msg) {
      $('f-status').textContent = msg;
    },

    setBusy(on) {
      this.busy = on;
      $('f-submit').disabled = on;
      $('f-word').readOnly = on;
      $('f-submit').textContent = on ? '찾는 중…' : this.editId ? '저장' : '추가';
    },

    clearForm() {
      $('f-word').value = '';
      for (const id of Object.values(FIELDS)) $(id).value = '';
    },

    manualFields() {
      const out = {};
      for (const [k, id] of Object.entries(FIELDS)) out[k] = $(id).value.trim();
      return out;
    },

    // 빈 칸은 빼고 저장합니다.
    addOne(fields) {
      const w = { id: newId(), added: Date.now() };
      for (const k of ['word', 'pos', 'meaning', 'example', 'exampleKo']) if (fields[k]) w[k] = fields[k];
      state.words.unshift(w);
      save(w);
      return w;
    },

    async submit() {
      if (this.busy) return;
      const raw = $('f-word').value.trim();
      if (!raw) return;
      const manual = this.manualFields();

      if (this.editId) return this.saveEdit(raw, manual);

      // 뜻을 직접 썼으면 그대로 추가
      if (manual.meaning) {
        if (findWord(raw)) return this.status(`'${raw}'는 이미 단어장에 있어요.`);
        this.addOne({ word: raw, ...manual });
        this.clearForm();
        this.render();
        return this.status(`추가했어요: ${raw}`);
      }

      if (!Fill.ready()) {
        $('f-manual').open = true;
        $('f-meaning').focus();
        return this.status('뜻을 써 주세요.');
      }

      // Claude에게 뜻·예문 묻기 (한 번에 한 단어씩)
      if (/[,\n]/.test(raw)) return this.status('한 번에 한 단어씩 넣어 주세요.');
      if (findWord(raw)) return this.status(`'${raw}'는 이미 단어장에 있어요.`);

      this.setBusy(true);
      this.status('Claude가 뜻과 예문을 찾는 중…');
      try {
        const r = await Fill.lookup(raw);
        if (r.error) {
          this.status('뜻을 못 찾았어요. 철자를 확인하거나 아래 "뜻·예문 직접 쓰기"로 넣어 주세요.');
        } else if (findWord(r.word)) {
          // 철자를 고쳤더니 이미 있는 단어
          this.status(`'${r.word}'는 이미 단어장에 있어요.`);
        } else {
          this.addOne(r);
          this.render();
          $('f-word').value = '';
          const fixed = r.word.toLowerCase() !== raw.toLowerCase() ? ` (철자를 고쳤어요: ${raw} → ${r.word})` : '';
          this.status(`추가했어요: ${r.word} — ${r.meaning}${fixed}`);
        }
      } catch (e) {
        const code = e && e.code;
        if (code === 'not_granted') {
          this.status('Claude에게 물어볼 수 없어요. 뜻을 직접 써 주세요.');
          $('f-manual').open = true;
        } else if (code === 'rate_limited') {
          this.status('지금은 Claude를 너무 많이 썼어요. 잠시 뒤에 다시 해 주세요.');
        } else {
          this.status('뜻을 찾지 못했어요. 다시 해 보거나 직접 써 주세요.');
        }
      } finally {
        this.setBusy(false);
      }
    },

    startEdit(w) {
      this.editId = w.id;
      $('f-word').value = w.word;
      for (const [k, id] of Object.entries(FIELDS)) $(id).value = w[k] || '';
      $('f-manual').open = true;
      $('f-title').textContent = `'${w.word}' 고치기`;
      $('f-edit-actions').hidden = false;
      $('f-submit').textContent = '저장';
      this.status('');
      this.updateHelp();
      $('add-form').scrollIntoView({ block: 'start', behavior: 'smooth' });
      $('f-meaning').focus({ preventScroll: true });
    },

    endEdit() {
      this.editId = null;
      this.clearForm();
      $('f-title').textContent = '영어 단어 넣기';
      $('f-edit-actions').hidden = true;
      $('f-submit').textContent = '추가';
      $('f-manual').open = false;
      this.updateHelp();
    },

    saveEdit(raw, manual) {
      const w = state.words.find((x) => x.id === this.editId);
      if (!w) return this.endEdit();
      if (!manual.meaning) return this.status('뜻을 써 주세요.');
      const other = findWord(raw);
      if (other && other !== w) return this.status(`'${raw}'는 이미 단어장에 있어요.`);
      w.word = raw;
      for (const [k, v] of Object.entries(manual)) {
        if (v) w[k] = v;
        else delete w[k];
      }
      save(w);
      this.endEdit();
      this.render();
      this.status(`고쳤어요: ${raw}`);
    },

    remove(w) {
      const i = state.words.indexOf(w);
      if (i < 0) return;
      state.words.splice(i, 1);
      store.remove(w.id, state.words).then((ok) => ok && notice(''));
      if (this.editId === w.id) this.endEdit();
      this.render();
      this.status(`지웠어요: ${w.word}`);
    },
  };

  $('add-form').addEventListener('submit', (e) => {
    e.preventDefault();
    words.submit();
  });
  $('f-cancel').addEventListener('click', () => {
    words.endEdit();
    words.status('');
  });
  $('btn-reset').addEventListener('click', (e) => tapTwice(e.currentTarget, '정말 되돌리기 (모두 지워져요)', () => {
    Store.local.reset();
    location.reload();
  }));

  // Claude 앱의 '마크다운으로 내보내기'에 단어장 전체를 넘깁니다.
  addEventListener('claude:export', (e) => e.detail.setRows('#word-list', state.words.map((w) => ({
    단어: w.word,
    품사: w.pos || '',
    뜻: w.meaning,
    예문: w.example || '',
    해석: w.exampleKo || '',
    '다음 복습': w.due || '새 단어',
  }))));

  // ---------- 기본 단어 한꺼번에 넣기 (pack.js) ----------
  // Claude 앱에서만 보입니다. 단어마다 저장하므로 200개면 잠깐 걸립니다.
  // 중간에 멈추면 다시 눌러 이어서 넣고, 다 넣고 나면 버튼이 사라집니다.
  const pack = {
    running: false,

    refresh() {
      const on = !!store && store.mode === 'cloud' && state.meta.pack !== WORD_PACK.id;
      document.querySelectorAll('.pack').forEach((el) => { el.hidden = !on; });
      if (!on || this.running) return;
      const n = WORD_PACK.words.filter(([word]) => !findWord(word)).length;
      document.querySelectorAll('.pack-btn').forEach((b) => {
        b.disabled = false;
        b.textContent = `${WORD_PACK.name} ${n}개 넣기`;
      });
    },

    async run() {
      if (this.running) return;
      this.running = true;
      const btns = [...document.querySelectorAll('.pack-btn')];
      const todo = Store.packWords().filter((w) => !findWord(w.word));
      let done = 0;
      let stopped = false;
      for (const w of todo) {
        btns.forEach((b) => {
          b.disabled = true;
          b.textContent = `넣는 중… ${done} / ${todo.length}`;
        });
        let ok = await store.put(w, state.words);
        if (ok === false) {
          await new Promise((r) => setTimeout(r, 3000)); // 잠깐 쉬고 한 번 더
          ok = await store.put(w, state.words);
        }
        if (ok === false) {
          stopped = true;
          break;
        }
        state.words.push(w);
        done++;
      }
      if (!stopped) {
        state.meta = { ...state.meta, pack: WORD_PACK.id };
        await store.setMeta(state.meta);
      }
      state.words.sort(byAdded);
      this.running = false;
      this.refresh();
      screens[currentScreen].enter();
      notice(stopped
        ? `${done}개까지 넣고 멈췄어요. 버튼을 다시 누르면 이어서 넣어요.`
        : `${done}개를 넣었어요. 새 단어는 하루 ${SRS.NEW_PER_DAY}개씩 나와요.`, stopped ? '' : 'ok');
    },
  };

  document.querySelectorAll('.pack-btn').forEach((b) => b.addEventListener('click', () => pack.run()));
  document.querySelectorAll('.new-per-day').forEach((el) => { el.textContent = SRS.NEW_PER_DAY; });

  // ---------- 화면 전환 ----------
  const screens = { home, study, quiz, words };

  function route() {
    const name = location.hash.slice(1);
    currentScreen = screens[name] ? name : 'home';
    for (const key of Object.keys(screens)) $('screen-' + key).hidden = key !== currentScreen;
    document.querySelectorAll('.tabs a').forEach((a) => {
      if (a.getAttribute('href') === '#' + currentScreen) a.setAttribute('aria-current', 'page');
      else a.removeAttribute('aria-current');
    });
    screens[currentScreen].enter();
    pack.refresh();
  }

  // ---------- 시작 ----------
  async function boot() {
    // 자동 채우기는 따로 준비되는 대로 켭니다.
    Fill.init().then(() => words.updateHelp(), () => {});
    try {
      store = await Store.open(onSaveError);
      ({ words: state.words, meta: state.meta } = await store.load());
    } catch (e) {
      // 불러오지 못했을 때는 아무것도 저장하지 않습니다(있는 기록을 덮어쓰지 않게).
      $('loading').textContent = e && e.code === 'timeout'
        ? '단어장을 불러오지 못했어요. 인터넷 연결을 확인하고 다시 열어 주세요.'
        : '단어장을 불러오지 못했어요. 잠시 뒤에 다시 열어 주세요.';
      return;
    }
    $('loading').hidden = true;
    $('main').removeAttribute('aria-busy');
    $('mode').textContent = store.mode === 'cloud'
      ? 'Claude 계정에 저장돼요. 폰과 PC 어디서 열어도 같은 기록이에요.'
      : '이 브라우저에만 저장돼요.';
    $('reset-box').hidden = !(store.mode === 'local' && !window.claude);
    window.addEventListener('hashchange', route);
    route();
  }

  boot();
})();
