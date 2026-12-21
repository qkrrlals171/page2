// 단어장과 학습 기록을 브라우저(localStorage)에 저장합니다.
// 같은 브라우저에서만 이어집니다. 기기 사이 동기화는 아직 없습니다.
//
// 저장 형식
//   {
//     version: 1,
//     words:    [{ id, word, meaning, example }],
//     progress: { [단어 id]: { box, due, reviews, lapses, last } }   // srs.js 참고
//   }
// 형식을 크게 바꾸면 KEY의 버전을 올리세요(예: 'vocab.v2'). 기존 기록과 섞이지 않습니다.
const Store = (() => {
  const KEY = 'vocab.v1';

  function fresh() {
    return { version: 1, words: SAMPLE_WORDS.map((w) => ({ ...w })), progress: {} };
  }

  function load() {
    try {
      const raw = localStorage.getItem(KEY);
      if (raw) {
        const data = JSON.parse(raw);
        if (Array.isArray(data.words) && data.progress) return data;
      }
    } catch (e) {
      console.warn('저장된 기록을 읽지 못해 새로 시작합니다.', e);
    }
    return fresh();
  }

  function save(state) {
    localStorage.setItem(KEY, JSON.stringify(state));
  }

  function reset() {
    localStorage.removeItem(KEY);
  }

  // TODO: export(state) → JSON 파일 내려받기, import(file) → 단어장 합치기 (기기 옮길 때)
  return { load, save, reset };
})();
