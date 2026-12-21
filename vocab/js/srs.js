// 복습 일정 계산 (라이트너 상자 방식).
// 화면이나 저장과 상관없는 계산만 둡니다.
//
// 단어마다 상자 번호(0~5)가 있고, 상자가 높을수록 다음 복습까지 오래 기다립니다.
//   몰라요   → 0번 상자로, 오늘 다시
//   애매해요 → 상자 그대로(최소 1번), 그 상자 간격 뒤
//   알아요   → 한 칸 위 상자로, 그 상자 간격 뒤
// 한 번도 안 본 단어는 기록이 없고, 오늘 볼 단어로 칩니다.
const SRS = (() => {
  // 상자별 다음 복습까지 날짜 수. 상자 수나 간격은 이 배열만 고치면 됩니다.
  const INTERVALS = [0, 1, 3, 7, 14, 30];
  const MAX_BOX = INTERVALS.length - 1;
  // 이 상자 이상이면 '외운 단어'로 셉니다.
  const LEARNED_BOX = 3;
  // 하루에 새로 꺼내는 단어 수. 복습할 단어는 이와 상관없이 다 나옵니다.
  const NEW_PER_DAY = 20;
  const GRADE = { AGAIN: 0, HARD: 1, GOOD: 2 };

  // 날짜는 'YYYY-MM-DD' 문자열(기기 시간대 기준)로 다룹니다. 문자열 비교로 앞뒤를 알 수 있습니다.
  function toDateString(d) {
    const p = (n) => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
  }

  function today() {
    return toDateString(new Date());
  }

  function addDays(dateStr, days) {
    const [y, m, d] = dateStr.split('-').map(Number);
    return toDateString(new Date(y, m - 1, d + days));
  }

  // 채점 결과로 새 기록을 만듭니다. 기록이 없으면(처음 보는 단어) 0번 상자에서 시작합니다.
  // p는 기록이 든 객체면 무엇이든 됩니다(단어 객체 그대로 넘겨도 됨).
  function grade(p, g, now = today()) {
    const cur = p || {};
    const box0 = cur.box ?? 0;
    let box;
    if (g === GRADE.AGAIN) box = 0;
    else if (g === GRADE.HARD) box = Math.max(box0, 1);
    else box = Math.min(box0 + 1, MAX_BOX);
    return {
      box,
      due: addDays(now, INTERVALS[box]),
      reviews: (cur.reviews ?? 0) + 1,
      lapses: (cur.lapses ?? 0) + (g === GRADE.AGAIN ? 1 : 0),
      last: now,
      first: cur.first || now, // 처음 공부한 날 (하루 새 단어 수를 세는 데 씀)
    };
  }

  function isDue(p, now = today()) {
    return !p || !p.due || p.due <= now;
  }

  function isLearned(p) {
    return !!p && (p.box ?? 0) >= LEARNED_BOX;
  }

  // 오늘 볼 단어: 복습할 때가 된 단어 전부 + 새 단어는 오늘 이미 시작한 수를 빼고 NEW_PER_DAY개까지.
  // 새 단어는 단어장 위쪽(나중에 넣은 것)부터 나옵니다.
  function todayWords(words, now = today()) {
    const seen = words.filter((w) => w.due);
    const startedToday = seen.filter((w) => w.first === now).length;
    const fresh = words.filter((w) => !w.due).sort((a, b) => (b.added ?? 0) - (a.added ?? 0));
    const room = Math.max(0, NEW_PER_DAY - startedToday);
    return [...seen.filter((w) => w.due <= now), ...fresh.slice(0, room)];
  }

  return { INTERVALS, GRADE, NEW_PER_DAY, today, addDays, grade, isDue, isLearned, todayWords };
})();
