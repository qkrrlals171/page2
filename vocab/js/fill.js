// 영어 단어만 넣으면 Claude가 품사·뜻·예문을 채웁니다. 한 번에 한 단어(또는 숙어)씩.
// Claude 앱에서 열었을 때만 됩니다. 다른 곳에서는 Fill.ready()가 false입니다.
const Fill = (() => {
  let sample = null;

  async function init() {
    const c = window.claude;
    if (!c || typeof c.use !== 'function') return false;
    sample = await c.use('sample');
    return !!sample;
  }

  function ready() {
    return !!sample;
  }

  function promptFor(word) {
    return `너는 한국 사람의 영어 단어 암기를 돕는 영한사전이야.
아래 영어 단어(또는 숙어) 하나에 대해 JSON 객체 하나만 답해. 다른 말은 쓰지 마.

형식:
{"word": "철자를 바로잡은 표제어 (고유명사가 아니면 소문자)",
 "pos": "품사: 명사, 동사, 형용사, 부사, 전치사, 접속사, 대명사, 감탄사, 숙어 중 하나. 두 품사로 자주 쓰이면 '동사·명사'처럼",
 "meaning": "한국어 뜻. 자주 쓰는 뜻부터 1~3개를 쉼표로 구분, 30자 이내",
 "example": "이 단어를 쓴 쉽고 자연스러운 영어 예문 한 문장, 15단어 안팎",
 "exampleKo": "예문의 자연스러운 한국어 번역"}

영어 단어가 아니거나 뜻을 알 수 없으면 {"word": "입력 그대로", "error": "짧은 이유"}로 답해.

단어: ${word}`;
  }

  const text = (v, max) => (typeof v === 'string' ? v.trim().slice(0, max) : '');

  // word: 영어 단어 하나 → { word, pos, meaning, example, exampleKo } 또는 { word, error }
  async function lookup(word) {
    const value = await sample.json(promptFor(word), { modelTier: 'default' });
    const r = Array.isArray(value) ? value[0] : value;
    const fixed = text(r && r.word, 60) || word;
    const meaning = text(r && r.meaning, 80);
    if (!r || r.error || !meaning) return { word: fixed, error: text(r && r.error, 80) || '뜻을 찾지 못함' };
    return {
      word: fixed,
      pos: text(r.pos, 20),
      meaning,
      example: text(r.example, 200),
      exampleKo: text(r.exampleKo, 200),
    };
  }

  return { init, ready, lookup };
})();
