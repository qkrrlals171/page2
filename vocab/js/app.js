// 화면 전환과 화면별 동작.
//
// 화면은 주소의 # 뒤 이름으로 고릅니다(#home, #study, #quiz, #words).
// 새 화면을 추가하려면
//   1) index.html에 <section id="screen-이름" class="screen" hidden> 추가
//   2) 탭 메뉴에 <a href="#이름"> 추가
//   3) 아래 screens에 { enter() { ... } } 추가 (화면에 들어올 때마다 불림)
(() => {
  const state = Store.load();
  const $ = (id) => document.getElementById(id);
  const save = () => Store.save(state);

  // ---------- 공통 ----------
  function shuffle(list) {
    const a = list.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }

  // 브라우저 내장 음성으로 발음 듣기 (인터넷 필요 없음, 브라우저마다 목소리가 다름)
  function speak(text) {
    if (!('speechSynthesis' in window)) return;
    speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.lang = 'en-US';
    speechSynthesis.speak(u);
  }

  function dueWords() {
    return state.words.filter((w) => SRS.isDue(state.progress[w.id]));
  }

  function newId() {
    return 'u' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  }

  // ---------- 홈 ----------
  const home = {
    enter() {
      $('stat-due').textContent = dueWords().length;
      $('stat-learned').textContent = state.words.filter((w) => SRS.isLearned(state.progress[w.id])).length;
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
      $('card-meaning').textContent = w.meaning;
      $('card-example').textContent = w.example || '';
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
      const id = this.current.id;
      state.progress[id] = SRS.grade(state.progress[id], g);
      save();
      // 몰라요는 이번 학습이 끝나기 전에 한 번 더 봅니다.
      if (g === SRS.GRADE.AGAIN) this.queue.push(this.current);
      this.next();
    },
  };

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

  // ---------- 퀴즈 (단어 보고 뜻 고르기) ----------
  // TODO: 뜻 보고 단어 고르기, 철자 직접 입력하기 같은 문제 유형 추가
  // TODO: 틀린 문제를 복습 일정에 반영할지 정하기 (지금은 학습 기록과 따로 놂)
  const QUIZ_SIZE = 10;
  const CHOICES = 4;

  const quiz = {
    questions: [],
    index: 0,
    score: 0,

    enter() {
      const enough = state.words.length >= CHOICES;
      $('quiz-empty').hidden = enough;
      $('quiz-body').hidden = !enough;
      $('quiz-result').hidden = true;
      if (!enough) return;
      this.questions = shuffle(state.words).slice(0, QUIZ_SIZE);
      this.index = 0;
      this.score = 0;
      this.show();
    },

    show() {
      if (this.index >= this.questions.length) return this.finish();
      const q = this.questions[this.index];
      const wrong = shuffle(state.words.filter((w) => w.id !== q.id)).slice(0, CHOICES - 1);

      $('quiz-progress').textContent = `${this.index + 1} / ${this.questions.length}`;
      $('quiz-word').textContent = q.word;
      $('quiz-next').hidden = true;
      const box = $('quiz-choices');
      box.replaceChildren();
      for (const option of shuffle([q, ...wrong])) {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'btn';
        btn.textContent = option.meaning;
        btn.dataset.correct = option.id === q.id ? '1' : '';
        btn.addEventListener('click', () => this.pick(btn));
        box.append(btn);
      }
    },

    pick(btn) {
      const buttons = [...$('quiz-choices').children];
      buttons.forEach((b) => {
        b.disabled = true;
        if (b.dataset.correct) b.classList.add('correct');
      });
      if (btn.dataset.correct) this.score++;
      else btn.classList.add('wrong');
      $('quiz-next').hidden = false;
      $('quiz-next').focus();
    },

    finish() {
      $('quiz-body').hidden = true;
      $('quiz-result').hidden = false;
      $('quiz-score').textContent = `${this.questions.length}문제 중 ${this.score}개 맞혔어요.`;
    },
  };

  $('quiz-next').addEventListener('click', () => {
    quiz.index++;
    quiz.show();
  });
  $('quiz-again').addEventListener('click', () => quiz.enter());

  // ---------- 단어장 ----------
  // TODO: 검색, 정렬(상자 순·추가 순), 뜻·예문 고치기
  // TODO: CSV 붙여넣기로 한꺼번에 추가 (예: "word,뜻,예문" 한 줄에 하나)
  const words = {
    enter() {
      this.render();
    },

    render() {
      const now = SRS.today();
      $('word-count').textContent = `단어 ${state.words.length}개`;
      const list = $('word-list');
      list.replaceChildren();
      for (const w of state.words) {
        const p = state.progress[w.id];
        const li = document.createElement('li');

        const word = document.createElement('span');
        word.className = 'w';
        word.textContent = w.word;

        const box = document.createElement('span');
        box.className = 'box';
        if (!p) box.textContent = '새 단어';
        else box.textContent = `상자 ${p.box} · ${p.due <= now ? '오늘' : p.due.slice(5).replace('-', '/')} 복습`;

        const meaning = document.createElement('span');
        meaning.className = 'm';
        meaning.textContent = w.meaning;

        const del = document.createElement('button');
        del.type = 'button';
        del.className = 'link';
        del.textContent = '삭제';
        del.addEventListener('click', () => this.remove(w));

        li.append(word, box, meaning, del);
        list.append(li);
      }
    },

    add(word, meaning, example) {
      if (state.words.some((w) => w.word.toLowerCase() === word.toLowerCase())) {
        alert(`'${word}'는 이미 단어장에 있어요.`);
        return false;
      }
      state.words.unshift({ id: newId(), word, meaning, example });
      save();
      this.render();
      return true;
    },

    remove(w) {
      if (!confirm(`'${w.word}' 단어를 지울까요? 학습 기록도 함께 지워집니다.`)) return;
      state.words = state.words.filter((x) => x.id !== w.id);
      delete state.progress[w.id];
      save();
      this.render();
    },
  };

  $('word-form').addEventListener('submit', (e) => {
    e.preventDefault();
    const f = e.target.elements;
    const word = f.word.value.trim();
    const meaning = f.meaning.value.trim();
    const example = f.example.value.trim();
    if (!word || !meaning) return;
    if (words.add(word, meaning, example)) {
      e.target.reset();
      f.word.focus();
    }
  });
  $('btn-reset').addEventListener('click', () => {
    if (!confirm('추가한 단어와 학습 기록이 모두 지워지고 예시 단어만 남습니다. 계속할까요?')) return;
    Store.reset();
    location.reload();
  });

  // ---------- 화면 전환 ----------
  const screens = { home, study, quiz, words };
  let currentScreen = null;

  function route() {
    const name = location.hash.slice(1);
    currentScreen = screens[name] ? name : 'home';
    for (const key of Object.keys(screens)) $('screen-' + key).hidden = key !== currentScreen;
    document.querySelectorAll('.tabs a').forEach((a) => {
      if (a.getAttribute('href') === '#' + currentScreen) a.setAttribute('aria-current', 'page');
      else a.removeAttribute('aria-current');
    });
    screens[currentScreen].enter();
  }

  window.addEventListener('hashchange', route);
  route();
})();
