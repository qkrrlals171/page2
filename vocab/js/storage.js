// 단어와 학습 기록 저장.
//
// - Claude 앱에서 열면: Claude 계정에 저장합니다. 폰·PC 어디서 열어도 같은 기록이고,
//   본인만 볼 수 있습니다(data/users/<내 id>/ 아래).
// - 그 밖(github.io, 파일로 열기): 이 브라우저(localStorage)에만 저장합니다.
//
// 단어 하나 = { id, word, pos, meaning, example, exampleKo, added,   ← 단어 정보
//              box, due, reviews, lapses, last }                    ← 학습 기록 (srs.js)
// 한 번도 안 본 단어에는 학습 기록 칸이 없습니다.
//
// 사용법: const s = await Store.open();  s.mode는 'cloud' 또는 'local'
//         const { words, meta } = await s.load();
//         s.put(단어, 전체 목록);  s.remove(id, 전체 목록);  s.setMeta(meta);
// meta는 단어가 아닌 설정입니다. 지금은 { packs: [넣은 기본 단어 묶음 id …] } 하나뿐입니다.
// (예전에는 { pack: 'toeic-1' } 하나였습니다. app.js가 둘 다 읽습니다.)
const Store = (() => {
  const PROGRESS = ['box', 'due', 'reviews', 'lapses', 'last'];
  const LOAD_TIMEOUT_MS = 10000;

  // ---------- 이 브라우저에 저장 ----------
  // 예전 형식 { version, words: [단어 정보], progress: { id: 학습 기록 } }을 그대로 씁니다.
  // 형식을 크게 바꾸면 KEY의 버전을 올리세요(예: 'vocab.v2').
  const KEY = 'vocab.v1';

  const local = {
    mode: 'local',

    async load() {
      let data = null;
      try {
        data = JSON.parse(localStorage.getItem(KEY));
      } catch (e) {
        // 저장된 게 없거나 읽을 수 없으면 예시 단어로 시작합니다.
      }
      if (data && Array.isArray(data.words) && data.progress) {
        return { words: data.words.map((w) => ({ ...w, ...data.progress[w.id] })), meta: { packs: allPackIds() } };
      }
      // 처음이면 기본 단어 묶음 전부로 시작합니다.
      return { words: WORD_PACKS.flatMap(packWords), meta: { packs: allPackIds() } };
    },

    async setMeta() {
      // 브라우저 저장에는 따로 둘 설정이 없습니다.
    },

    // 브라우저 저장은 통째로 다시 씁니다.
    async put(_word, all) {
      this.save(all);
    },

    async remove(_id, all) {
      this.save(all);
    },

    save(all) {
      const words = [];
      const progress = {};
      for (const w of all) {
        const info = {};
        const prog = {};
        for (const [k, v] of Object.entries(w)) (PROGRESS.includes(k) ? prog : info)[k] = v;
        words.push(info);
        if (prog.due) progress[w.id] = prog;
      }
      try {
        localStorage.setItem(KEY, JSON.stringify({ version: 1, words, progress }));
      } catch (e) {
        console.warn('브라우저에 저장하지 못했습니다.', e);
      }
    },

    reset() {
      try {
        localStorage.removeItem(KEY);
      } catch (e) {
        // 무시
      }
    },
  };

  // 기본 단어 묶음 하나(pack.js)를 단어 목록으로.
  // added를 고정된 옛날 시각에서 하나씩 줄여, 직접 넣은 단어보다 늘 뒤에, 묶음 순서대로 나오게 합니다
  // (나눠서 넣어도 순서가 같음). 뒤 묶음은 앞 묶음보다 뒤에 나옵니다.
  const PACK_ADDED = 1e12;
  const PACK_SIZE = 10000; // 묶음 하나의 최대 단어 수
  function packWords(pack) {
    const base = PACK_ADDED - WORD_PACKS.indexOf(pack) * PACK_SIZE;
    return pack.words.map(([word, pos, meaning, example, exampleKo], i) => ({
      id: pack.prefix + String(i + 1).padStart(3, '0'), word, pos, meaning, example, exampleKo, added: base - i,
    }));
  }
  const allPackIds = () => WORD_PACKS.map((p) => p.id);

  // ---------- Claude 계정에 저장 ----------
  // 단어 하나가 문서 하나입니다. 채점할 때마다 그 단어 문서만 다시 씁니다.
  // 설정은 같은 곳의 META_ID 문서 하나에 둡니다.
  const META_ID = '_meta';

  function cloud(db, uid, onError) {
    const col = db.collection('data/users/' + uid);
    let chain = Promise.resolve();

    // 쓰기는 한 번에 하나씩 차례로 보냅니다. 성공하면 true, 실패하면 onError를 부르고 false.
    function queue(job) {
      const run = chain.then(job).then(() => true, (e) => {
        onError(e);
        return false;
      });
      chain = run;
      return run;
    }

    return {
      mode: 'cloud',

      async load() {
        const timeout = new Promise((_, reject) =>
          setTimeout(() => reject({ code: 'timeout' }), LOAD_TIMEOUT_MS));
        const snap = await Promise.race([col.get(), timeout]);
        const docs = snap.docs.filter((d) => d.exists);
        const metaDoc = docs.find((d) => d.id === META_ID);
        const words = docs.filter((d) => d.id !== META_ID).map((d) => ({ ...d.data(), id: d.id }));
        words.sort((a, b) => (b.added ?? 0) - (a.added ?? 0));
        return { words, meta: metaDoc ? { ...metaDoc.data() } : {} };
      },

      setMeta(meta) {
        return queue(() => col.doc(META_ID).set(meta));
      },

      put(word) {
        const { id, ...body } = word;
        return queue(() => col.doc(id).set(body));
      },

      remove(id) {
        return queue(() => col.doc(id).delete());
      },
    };
  }

  // Claude 앱 안이면 Claude 계정 저장소를, 아니면 브라우저 저장소를 고릅니다.
  async function open(onError = console.warn) {
    const c = window.claude;
    if (!c || typeof c.use !== 'function') return local;
    const [db, user] = await Promise.all([c.use('db'), c.use('user')]);
    const uid = user ? await user.id() : null;
    if (db && uid) return cloud(db, uid, onError);
    return local; // Claude 앱이지만 로그인 전 등으로 계정 저장소를 못 쓸 때
  }

  return { open, local, packWords };
})();
