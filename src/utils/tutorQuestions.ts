/** 문제 유형별 AI 튜터 추천 질문 (없으면 undefined → 위젯 기본값) */
export function tutorQuestionsFor(section = '', questionType = ''): string[] | undefined {
  const qType = questionType.toLowerCase();

  // ── READING ──────────────────────────────────────
  if (qType.includes('complete words') || qType.includes('fill')) return [
    '🔍 이 빈칸 앞뒤 문맥에서 정답 단서가 뭐야?',
    '📝 이 단어가 정답인 이유를 문법적으로 설명해줘',
    '❌ 나머지 보기가 왜 안 되는지 하나씩 알려줘',
    '📚 이 단어의 뜻과 동의어 2개 알려줘',
    '✏️ 이 단어를 사용한 예문을 하나 만들어줘',
  ];
  if (section === 'Reading' && (qType.includes('daily life') || qType.includes('email') || qType.includes('notice') || qType.includes('review') || qType.includes('text message'))) return [
    '🔍 문제가 묻는 정보가 지문 어느 부분에 있어?',
    '❌ 내가 고른 보기가 왜 틀렸어?',
    '✅ 정답 보기의 근거가 되는 지문 문장을 찾아줘',
    '⚠️ 이 지문 유형에서 자주 나오는 함정 패턴이 뭐야?',
    '💡 이 글의 핵심 내용을 한 문장으로 요약해줘',
  ];
  if (qType.includes('academic passage') || qType.includes('academic reading')) return [
    '🔍 이 문제에서 정답의 근거가 되는 지문 문장을 찾아줘',
    '❌ EXCEPT 문제에서 언급된 것과 안 된 것을 구분해줘',
    '📍 문장 삽입 [A][B][C][D] 중 정답 찾는 방법 알려줘',
    '📚 밑줄 친 단어의 문맥 속 의미를 설명해줘',
    '💡 이 지문 전체 논리 흐름을 단락별로 정리해줘',
  ];

  // ── LISTENING ─────────────────────────────────────
  if (qType.includes('listen and response')) return [
    '🔍 이 질문이 정확히 무엇을 묻고 있는지 분석해줘',
    '✅ 정답이 왜 가장 자연스러운 응답인지 설명해줘',
    '❌ 나머지 3개 보기가 왜 어색한지 하나씩 알려줘',
    '💬 이런 상황에서 쓰이는 자연스러운 영어 표현 알려줘',
    '✏️ 비슷한 질문과 응답 패턴을 예시로 하나 더 만들어줘',
  ];
  if (qType.includes('conversation')) return [
    '🎯 이 대화에서 화자의 주된 목적이나 문제가 뭐야?',
    '💬 화자의 태도나 감정을 알 수 있는 표현이 뭐야?',
    '❌ 내가 틀린 보기와 정답의 차이가 정확히 뭐야?',
    '🔍 정답의 근거가 되는 대화 부분을 찾아줘',
    '📚 대화에 나온 구어체 표현의 뜻을 설명해줘',
  ];
  if (qType.includes('announcement')) return [
    '📋 이 공지의 핵심 정보(누가/언제/어디서/왜)를 정리해줘',
    '🔍 정답의 근거가 되는 공지 내용이 어디야?',
    '❌ 함정 보기가 공지 내용과 어떻게 다른지 알려줘',
    '💡 직접 언급 안 된 내용을 추론하는 방법 알려줘',
    '⚠️ 이 유형에서 자주 틀리는 문제 패턴이 뭐야?',
  ];
  if (qType.includes('academic lecture') || qType.includes('academic talk') || qType.includes('podcast')) return [
    '🎯 교수가 이 예시를 든 이유와 주제 연결 방식을 설명해줘',
    '📋 강의 전체 흐름을 주제→예시→결론으로 정리해줘',
    '🔍 "Why does the professor mention X?" 푸는 방법 알려줘',
    '❌ 내가 틀린 보기와 정답의 차이가 뭐야?',
    '📚 강의에서 나온 어려운 표현의 뜻을 설명해줘',
  ];

  // ── SPEAKING ──────────────────────────────────────
  if (qType.includes('listen and repeat')) return [
    '🔊 이 문장에서 연음이 일어나는 부분을 찾아줘',
    '🎯 강세가 오는 단어와 이유를 알려줘',
    '✂️ 원어민처럼 끊어 읽는 위치를 알려줘',
    '📝 이 문장의 문법 구조를 설명해줘',
    '✏️ 이 문장을 내 말로 바꾸면 어떻게 돼?',
  ];
  if (qType.includes('interview') || qType.includes('take an interview')) return [
    '🎯 내 답변의 주장→이유→예시 구조가 자연스러운지 봐줘',
    '✏️ 더 자연스러운 영어 표현으로 바꿔줘',
    '📝 이 주제로 60초 모범 답변 예시 보여줘',
    '❌ 내 답변에서 어색한 문법이나 표현을 고쳐줘',
    '💡 이 주제로 반대 입장의 답변도 만들어줘',
  ];

  // ── WRITING ───────────────────────────────────────
  if (qType.includes('build a sentence')) return [
    '🔍 이 문장의 주어·동사·목적어를 찾아줘',
    '📝 관계절·접속사가 이 문장에서 하는 역할을 설명해줘',
    '⚠️ 어순 배열에서 헷갈리는 부분 이유를 설명해줘',
    '✏️ 비슷한 구조의 문장을 예시로 하나 더 만들어줘',
    '💡 이 문장을 더 쉽게 혹은 더 복잡하게 바꿔줘',
  ];
  if (qType.includes('write an email')) return [
    '✅ 3가지 요구사항이 내 이메일에 다 들어있는지 체크해줘',
    '❌ 어색한 표현을 자연스러운 영어로 고쳐줘',
    '📝 격식체 이메일에 맞는 표현인지 확인해줘',
    '💡 모범 답변 예시 보여줘',
    '✏️ 내 이메일을 더 설득력 있게 다듬어줘',
  ];
  if (qType.includes('discussion') || qType.includes('academic discussion')) return [
    '🎯 내 답변에 교수 질문에 대한 명확한 입장이 있어?',
    '💬 Claire나 Paul 의견을 인용·반박하는 표현을 써줘',
    '📝 내 답변을 100단어 이상으로 자연스럽게 늘려줘',
    '❌ 내 답변에서 어색한 문법이나 논리를 고쳐줘',
    '💡 반대 입장으로 쓰면 어떻게 돼?',
  ];

  return undefined; // 기본값 사용
}
