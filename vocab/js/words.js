// 처음 열 때 단어장에 들어가는 예시 단어입니다.
// 그다음부터는 브라우저에 저장된 단어장을 씁니다(단어장 탭에서 추가·삭제).
// 여기를 고친 뒤 반영하려면 단어장 탭의 '처음으로 되돌리기'를 누르세요.
//
// id는 단어마다 달라야 합니다. 학습 기록이 id로 연결됩니다.
const SAMPLE_WORDS = [
  { id: 's01', word: 'abandon', meaning: '버리다, 포기하다', example: 'They had to abandon the car in the snow.' },
  { id: 's02', word: 'brief', meaning: '짧은, 간단한', example: 'She gave a brief speech after dinner.' },
  { id: 's03', word: 'confirm', meaning: '확인하다', example: 'Please confirm your reservation by email.' },
  { id: 's04', word: 'decline', meaning: '거절하다; 줄어들다', example: 'He politely declined the invitation.' },
  { id: 's05', word: 'eager', meaning: '간절히 바라는, 열심인', example: 'The children were eager to open their presents.' },
  { id: 's06', word: 'frequent', meaning: '잦은, 빈번한', example: 'She is a frequent visitor to the library.' },
  { id: 's07', word: 'generous', meaning: '너그러운, 후한', example: 'It was generous of you to help them.' },
  { id: 's08', word: 'hesitate', meaning: '망설이다', example: "Don't hesitate to ask if you have questions." },
  { id: 's09', word: 'inevitable', meaning: '피할 수 없는', example: 'Some changes are inevitable.' },
  { id: 's10', word: 'justify', meaning: '정당화하다', example: 'How can you justify spending so much money?' },
  { id: 's11', word: 'maintain', meaning: '유지하다', example: 'It is important to maintain a healthy diet.' },
  { id: 's12', word: 'reluctant', meaning: '꺼리는, 마지못한', example: 'He was reluctant to admit his mistake.' },
];
