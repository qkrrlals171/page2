// 퀴즈 문제 만들기. 화면이나 저장과 상관없는 계산만 둡니다.
//
// 문제 방식
//   en: 영어 단어 → 한국어 뜻 고르기
//   ko: 한국어 뜻 → 영어 단어 고르기
//   ex: 예문 빈칸 → 들어갈 영어 단어 고르기 (예문에서 단어를 못 찾으면 ko로 냅니다)
const Quiz = (() => {
  const CHOICES = 4;
  const MODES = ['en', 'ko', 'ex'];

  // 예문에 나올 수 있는 단어 모양: scheduled, candidates, supplies, negotiating, planned ...
  function forms(w) {
    const f = new Set([w, w + 's', w + 'es', w + 'd', w + 'ed', w + 'ing']);
    if (w.endsWith('e')) f.add(w.slice(0, -1) + 'ing');
    if (/[^aeiou]y$/.test(w)) {
      const stem = w.slice(0, -1);
      f.add(stem + 'ies');
      f.add(stem + 'ied');
    }
    if (/[^aeiou][aeiou][bdgklmnprt]$/.test(w)) {
      f.add(w + w.slice(-1) + 'ed');
      f.add(w + w.slice(-1) + 'ing');
    }
    return [...f];
  }

  const escape = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

  // 예문에서 단어(숙어면 첫 단어만 모양을 바꿔 봄)를 찾아 { before, after } 로 나눕니다. 못 찾으면 null.
  function blank(word, sentence) {
    if (!word || !sentence) return null;
    const [first, ...rest] = word.toLowerCase().split(/\s+/);
    const tail = rest.length ? '\\s+' + rest.map(escape).join('\\s+') : '';
    const alts = forms(first).sort((a, b) => b.length - a.length).map((f) => escape(f) + tail);
    const re = new RegExp(`(^|[^A-Za-z])(${alts.join('|')})(?![A-Za-z])`, 'i');
    const m = re.exec(sentence);
    if (!m) return null;
    const start = m.index + m[1].length;
    return { before: sentence.slice(0, start), after: sentence.slice(start + m[2].length) };
  }

  // 뜻이 겹치는 단어(고객 / 고객, 의뢰인)는 보기로 같이 내지 않습니다. 둘 다 정답처럼 보이니까요.
  function senses(meaning) {
    return (meaning || '').replace(/\([^)]*\)/g, '').split(/[,;]/).map((s) => s.trim()).filter(Boolean);
  }

  function overlaps(a, b) {
    const sa = senses(a.meaning);
    return senses(b.meaning).some((s) => sa.includes(s));
  }

  function shuffle(list) {
    const a = list.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }

  // 문제 하나: { mode, word, blank, choices: [단어 객체 4개] }. 보기가 4개가 안 되면 null.
  function make(word, mode, all) {
    const others = shuffle(all.filter((w) => w.id !== word.id && !overlaps(w, word)
      && w.word.toLowerCase() !== word.word.toLowerCase()));
    if (others.length < CHOICES - 1) return null;
    let gap = null;
    if (mode === 'ex') {
      gap = blank(word.word, word.example);
      if (!gap) mode = 'ko';
    }
    return { mode, word, blank: gap, choices: shuffle([word, ...others.slice(0, CHOICES - 1)]) };
  }

  return { CHOICES, MODES, forms, blank, make, overlaps };
})();
