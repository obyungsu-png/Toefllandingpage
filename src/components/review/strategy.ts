/** 분석 창의 '풀이 전략'. 문제 유형과 질문 문장을 보고 고른다 (자료에 따로 적힌 전략이 없어 유형별로 정해 둔다) */
import type { ReviewItem } from './reviewModel';

export interface Strategy { name: string; tips: string[] }

const READ: [RegExp, Strategy][] = [
  [/closest in meaning|the word .{1,40} in (the )?(passage|paragraph)|the phrase .{1,40} in (the )?(passage|paragraph)/i, { name: '어휘 문제', tips: [
    '보기를 하나씩 그 단어 자리에 넣어 문장을 다시 읽어 보세요.',
    '사전에서 먼저 떠오르는 뜻보다 이 문장 안에서 통하는 뜻이 정답이에요.'] }],
  [/\b(NOT|EXCEPT)\b/, { name: '내용 불일치 문제', tips: [
    '보기마다 지문에서 근거를 찾아 하나씩 지워 가세요.',
    '지문에 없거나 지문과 반대되는 보기 하나가 정답이에요.'] }],
  [/refers? to/i, { name: '지칭 문제', tips: [
    '가리키는 말 앞쪽에서 수(단수 · 복수)와 뜻이 맞는 명사를 찾으세요.',
    '고른 말을 그 자리에 넣어 읽었을 때 뜻이 통하는지 확인하세요.'] }],
  [/best expresses the essential information|simplif/i, { name: '문장 요약 문제', tips: [
    '원래 문장의 주된 주장과 원인 · 결과 관계를 먼저 짚으세요.',
    '핵심을 빠뜨리거나 관계를 뒤집은 보기는 오답이에요. 세부는 빠져도 괜찮아요.'] }],
  [/four squares|where would the sentence best fit|insert/i, { name: '문장 넣기 문제', tips: [
    '넣을 문장의 연결어와 대명사(this, these, however)가 가리키는 앞 내용을 찾으세요.',
    '넣어 본 뒤 앞뒤 문장이 자연스럽게 이어지는지 소리 내어 읽어 보세요.'] }],
  [/\b(infer|inferred|imply|implied|suggest|suggests|most likely|probably)\b/i, { name: '추론 문제', tips: [
    '지문에 그대로 쓰이진 않았어도 근거 문장에서 바로 이끌어 낼 수 있는 보기를 고르세요.',
    '지문보다 넓게 일반화하거나 새로운 정보를 더한 보기는 오답이에요.'] }],
  [/why does the author|in order to|purpose of|the author mentions|the author discusses/i, { name: '글쓴이 의도 문제', tips: [
    '그 내용이 앞뒤 문장과 어떤 관계인지(예시, 대조, 근거, 반론) 먼저 보세요.',
    '"무엇을 말했나"가 아니라 "왜 꺼냈나"를 묻는 문제예요.'] }],
  [/main idea|mainly (about|discuss)|primarily|best title|main point|summar/i, { name: '주제 문제', tips: [
    '단락마다 첫 문장과 마지막 결론을 모아 전체를 아우르는 보기를 고르세요.',
    '한 단락에만 나오는 세부 내용은 정답이 될 수 없어요.'] }],
];
const FACT: Strategy = { name: '세부 정보 문제', tips: [
  '질문의 핵심어로 해당 단락을 찾고 그 문장을 보기와 나란히 비교하세요.',
  '지문의 말을 다른 표현으로 바꾼 보기가 정답인 경우가 많아요. 단어만 같은 보기는 함정이에요.'] };

const LISTEN: [RegExp, Strategy][] = [
  [/main (purpose|topic|idea)|mainly (about|discuss)|why does the (student|man|woman) (go|visit|come)|what is the (talk|lecture|announcement|conversation) (mainly )?about/i, { name: '주제 · 목적 문제', tips: [
    '처음 30초 안에 대화 목적이나 강의 주제가 나와요. 그 부분을 꼭 메모하세요.',
    '중간에 나온 세부 내용 하나만 말하는 보기는 오답이에요.'] }],
  [/why does the (professor|speaker|man|woman|student) say|what does the (professor|speaker|man|woman|student) mean|what does .{1,30} imply when/i, { name: '말의 의도 문제', tips: [
    '말 자체의 뜻보다 그 말을 한 이유를 물어요. 말투와 바로 앞뒤 흐름을 떠올리세요.',
    '농담, 망설임, 되묻기 같은 말투가 의도를 알려 주는 단서예요.'] }],
  [/attitude|opinion|feel about|think about/i, { name: '태도 문제', tips: [
    '좋다 · 싫다 · 확신 · 의심을 드러내는 표현(I doubt, surprisingly, actually)을 들으세요.',
    '말한 사람의 입장을 지나치게 강하게 바꾼 보기는 오답이에요.'] }],
  [/\b(infer|inferred|imply|implied|suggest|most likely|probably)\b/i, { name: '추론 문제', tips: [
    '들은 내용에서 바로 이끌어 낼 수 있는 보기를 고르세요.',
    '들리지 않은 새로운 정보를 더한 보기는 오답이에요.'] }],
];
const DETAIL: Strategy = { name: '세부 정보 문제', tips: [
  '예시, 이유, 강조(the key point, important) 뒤에 오는 내용을 메모하세요.',
  '들린 단어를 그대로 쓴 보기보다 같은 뜻을 다른 말로 바꾼 보기를 의심해 보세요.'] };

const BY_TYPE: [RegExp, Strategy][] = [
  [/complete (the )?words/i, { name: 'Complete Words', tips: [
    '빈칸 앞뒤로 품사(명사 · 동사 · 형용사 · 부사)부터 정하세요.',
    '주어진 앞 글자와 글자 수에 맞는 단어를 떠올리고 시제 · 단수 · 복수 어미를 확인하세요.',
    '다 채운 뒤 단락을 처음부터 다시 읽어 뜻이 자연스러운지 확인하세요.'] }],
  [/daily life/i, { name: 'Read in Daily Life', tips: [
    '질문을 먼저 읽고 찾을 정보(날짜, 장소, 조건, 요청)를 정하세요.',
    '제목, 굵은 글씨, 목록 같은 형식 단서로 위치를 빨리 찾으세요.',
    '보기의 표현이 지문 내용을 다른 말로 바꾼 것인지 확인하세요.'] }],
  [/listen and (choose a )?respon/i, { name: 'Listen and Response', tips: [
    '첫마디의 의문사(who, what, when, where, why, how)와 요청 · 제안 표현을 놓치지 마세요.',
    '들린 단어를 그대로 되풀이한 보기는 함정인 경우가 많아요.',
    '대화가 자연스럽게 이어지는 대답을 고르세요. 질문에 질문으로 답해도 맞을 수 있어요.'] }],
  [/build a sentence/i, { name: 'Build a Sentence', tips: [
    '주어와 동사를 먼저 찾아 문장의 뼈대를 세우세요. 의문문이면 Do you / Can you 같은 조동사 자리를 확인하세요.',
    'know if, tell me where 같은 간접의문문 뒤는 평서문 어순(주어 + 동사)이에요.',
    '남는 단어가 없는지, 끝 부호(. ?)와 문장 형태가 맞는지 마지막에 확인하세요.'] }],
  [/write an email|email/i, { name: 'Write an Email', tips: [
    '요구사항 세 가지를 빠짐없이, 하나씩 문단을 나눠 다루세요.',
    '인사 → 쓰는 이유 → 요구사항 → 마무리 순서로 쓰고, 받는 사람에게 맞는 공손한 표현을 쓰세요.',
    '시간이 남으면 시제와 철자를 다시 보세요.'] }],
  [/academic discussion|discussion/i, { name: 'Academic Discussion', tips: [
    '교수 질문에 대한 내 입장을 첫 문장에서 분명히 밝히세요.',
    '다른 학생 의견을 한 번 언급한 뒤, 그들과 다른 이유나 예시로 내 주장을 보태세요.',
    '100단어 이상, 주장 → 이유 → 예시 → 정리 순서로 쓰세요.'] }],
  [/listen and repeat|repeat/i, { name: 'Listen and Repeat', tips: [
    '문장을 의미 덩어리로 끊어 들으며 강세와 억양을 기억하세요.',
    '단어를 빼거나 바꾸지 말고 들은 그대로, 비슷한 속도로 말하세요.'] }],
  [/interview/i, { name: 'Take an Interview', tips: [
    '첫 문장에서 질문에 바로 답하고, 이유 하나와 구체적인 예 하나를 덧붙이세요.',
    '주어진 시간을 거의 다 쓰되 같은 말을 되풀이하지 마세요.'] }],
];

export function strategyOf(it: ReviewItem): Strategy | null {
  const type = it.type || '', stem = `${it.q.questionText || ''}`;
  const typed = BY_TYPE.find(([re]) => re.test(type));
  if (typed) return typed[1];
  if (it.kind !== 'choice') return null;
  if (it.section === 'Reading') return READ.find(([re]) => re.test(stem))?.[1] || FACT;
  if (it.section === 'Listening') return LISTEN.find(([re]) => re.test(stem))?.[1] || DETAIL;
  return null;
}
