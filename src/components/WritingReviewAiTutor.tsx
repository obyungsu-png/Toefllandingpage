/**
 * WritingReviewAiTutor.tsx
 * -----------------------------------------------------------------------------
 * 2026년 개편 토플 라이팅 AI 자동 채점 & 피드백 시스템
 * (Write an Email / Academic Discussion)
 *
 * 핵심 기능 (2026 트렌드 반영):
 * 1) 하이브리드 파이프라인 — 1차 정량(로컬 휴리스틱) + 2차 LLM 정성(CoT 기반)
 * 2) 차원별 루브릭 (Explainable AI) — Email/Discussion 각각 4개 차원
 * 3) Semantic Color Coding — 인사/맺음(노랑), 동료 인용(초록), 핵심 주장(파랑), 예시(보라)
 * 4) Tone Meter — 이메일 작성 시 실시간 격식 게이지 (0=캐주얼 ~ 100=포멀)
 * 5) AI 원클릭 문장 업그레이드 — 유치한 문장을 Band 6.0 수준으로 Paraphrase
 * 6) 인라인 Diff, 모범 에세이, 첨삭 리포트 내보내기
 *
 * 점수 체계: 2026년 개편 토플 국제표준 6점 만점 (0.0 ~ 6.0)
 */
import { useState, useEffect, useMemo, useRef, type CSSProperties } from 'react';
import {
  Sparkles, X, Loader2, FileText, Download,
  CheckCircle2, AlertCircle, BookOpen, Wand2, GraduationCap,
  ArrowRight, Copy, RotateCcw, Gauge, Palette,
} from 'lucide-react';
import jsPDF from 'jspdf';
import html2canvas from 'html2canvas';

// ── API 설정 — GLM/Claude 모두 Vercel 서버리스 프록시 경유 (서버 env 키 사용) ──
import { AI_ENDPOINTS, AI_MODELS, readPreferredAiModel, writePreferredAiModel, type AiProvider } from '../utils/aiClient';
const GLM_API_ENDPOINT = AI_ENDPOINTS.GLM;
const GLM_MODEL = AI_MODELS.GLM;
const CLAUDE_PROXY_ENDPOINT = AI_ENDPOINTS.CLAUDE;
const CLAUDE_MODEL = AI_MODELS.CLAUDE;

// ── 타입 정의 ──────────────────────────────────────────────────────────────
type WritingType = 'email' | 'discussion';

// 2026 스펙: 차원별 평가 (Explainable AI)
type EmailDimensionKey = 'registerAndTone' | 'taskCompletion' | 'emailStructure' | 'grammarAccuracy';
type DiscussionDimensionKey = 'peerEngagement' | 'elaboration' | 'syntacticComplexity' | 'grammarAccuracy';
type DimensionKey = EmailDimensionKey | DiscussionDimensionKey;

interface DimensionScore {
  score: number;     // 0-6
  feedback: string;  // 학생 글에서 근거 문장 발췌 후 개선 방향 (한국어)
}

interface GrammarCorrection {
  original: string;
  corrected: string;
  rule: string; // 문법 규칙 설명 (한국어)
}

interface SemanticHighlight {
  text: string;
  category: 'salutation' | 'signoff' | 'peerQuote' | 'claim' | 'elaboration';
  color: 'yellow' | 'green' | 'blue' | 'purple';
}

interface UpgradeSuggestion {
  original: string;   // 유치하지만 문법적으로 틀리지 않은 학생 문장
  upgraded: string;   // Band 6.0 수준 고급 문장
  reason: string;      // 업그레이드 이유 (한국어)
}

interface RubricScore {
  overall: number;  // 0-6 (2026년 개편 토플 국제표준)
  dimensions: Partial<Record<DimensionKey, DimensionScore>>;
  overallFeedback: string;
}

interface ModelEssay {
  content: string;
  rationale: string;
}

interface AnalysisResult {
  rubric: RubricScore;
  grammarCorrections: GrammarCorrection[];
  modelEssay: ModelEssay;
  upgradedText: string; // AI가 제안하는 교정 버전 (inline diff용)
}

interface WritingReviewAiTutorProps {
  writingType: WritingType;
  userAnswer: string;           // 학생이 작성한 원본 에세이
  questionData: any;            // CMS 문제 데이터 (컨텍스트용)
  onClose?: () => void;
}

// ── 차원 메타데이터 (라벨 + 설명) ────────────────────────────────────────────
// 2026 토플 라이팅 공식 채점 기준 반영
const DIMENSION_META: Record<DimensionKey, { label: string; desc: string; priority: string }> = {
  // ── Email 차원 (Task 1) ──
  registerAndTone: {
    label: '사회언어학적 격식 (Register & Tone)',
    desc: '수신자와의 관계에 맞는 톤앤매너 (Professor=격식 / Peer=반격식)',
    priority: '핵심',
  },
  taskCompletion: {
    label: '과제 완수도 (Task Completion)',
    desc: '3가지 불렛포인트 요구사항 빠짐없이 충족 (누락/모호 서술 감점)',
    priority: '핵심',
  },
  emailStructure: {
    label: '구성 및 일관성 (Organization & Cohesion)',
    desc: '인사말 → 목적 → 본문 → 향후 조치 → 맺음말 구조 + 문단 구분',
    priority: '핵심',
  },
  grammarAccuracy: {
    label: '언어 사용 정확성 (Language Accuracy)',
    desc: '문법 오류(시제/수일치/관사) + 관용 표현(Collocation) 정확성',
    priority: '기본',
  },
  // ── Discussion 차원 (Task 2) ──
  peerEngagement: {
    label: '토론 기여도 및 동료 상호작용 (Contribution & Peer Engagement)',
    desc: 'Andrew/Claire 의견 유기적 인용/반박하며 토론 흐름에 합류',
    priority: '고득점 열쇠',
  },
  elaboration: {
    label: '논증 구체성 및 전개 (Elaboration & Support)',
    desc: '명확한 입장 + 참신한 예시/근거 (개인경험, 사회트렌드, 구체적 시나리오)',
    priority: '핵심',
  },
  syntacticComplexity: {
    label: '구문 및 어휘적 다양성 (Syntactic & Lexical Complexity)',
    desc: 'AWL 학술 어휘(beneficial/detrimental/advocate) + 복문(분사구문/관계대명사절/명사절)',
    priority: '핵심',
  },
};

// 분량 기준 (2026 토플 공식)
// 2026 개편 TOEFL Writing Rubric에는 '최대 단어 수 제한'이나 '분량 초과 감점 규정'이
// 존재하지 않는다. 130단어, 150단어 이상을 적어도 단어 수 초과 자체만으로는 감점되지 않으며,
// 상한을 넘긴 답안도 다른 답안과 완전히 동일한 기준으로 채점된다.
// max는 '권장 상한(soft cap)' — UI에 별도 경고를 표시하지 않고, 채점 시에도 감점 사유가 아니다.
// min 미달만 과제 미완수로 실제 감점 대상.
// (참고: 실전에서는 글이 길어질수록 ① 문법·오탈자 노출 확률↑, ② Email 7분 제한 안 검토 시간 부족,
//  ③ 군더더기로 인한 명확성 저하 위험이 있으나 이는 감점 규정이 아닌 학습자 유의사항.)
const WORD_COUNT_RULE = {
  email: { min: 80, max: 120, desc: '권장 80~120 단어 (초과 감점 없음)' },
  discussion: { min: 100, max: null, desc: '100단어 이상 (풍부한 논증 필요)' },
} as const;

function getDimensionsFor(type: WritingType): DimensionKey[] {
  if (type === 'email') return ['registerAndTone', 'taskCompletion', 'emailStructure', 'grammarAccuracy'];
  return ['peerEngagement', 'elaboration', 'syntacticComplexity', 'grammarAccuracy'];
}

// ── 수신자 유형 추론 — emailTo/emailScenario/emailInstruction에서 수신자 관계 파악 ──
// 문제마다 수신자가 다름 (교수, 고객상담사, 식당, 동료 등) — 격식 기준을 동적 적용하기 위함.
// 2026 토플 Write an Email: 수신자 관계에 따라 요구되는 톤이 다름 (격식 vs 반격식)
type RecipientType = 'professor' | 'business' | 'service' | 'peer' | 'formal';

function inferRecipientType(questionData: any): RecipientType {
  if (!questionData) return 'formal';
  // emailTo, emailScenario, emailInstruction, questionText를 모두 검사하여 수신자 단서 추출
  const haystack = [
    questionData.emailTo,
    questionData.emailScenario,
    questionData.emailInstruction,
    questionData.questionText,
    questionData.passageText,
  ].filter(Boolean).join(' ').toLowerCase();

  if (!haystack) return 'formal';

  // 교수/박사 — 가장 격식 높은 톤
  if (/\b(professor|prof\.|dr\.|doctor|instructor|lecturer|faculty|advisor|ta\b|teaching assistant)\b/.test(haystack)) {
    return 'professor';
  }
  // 동료 학생/친구 — 반격식 톤
  if (/\b(classmate|peer|friend|roommate|colleague|fellow student|student)\b/.test(haystack)) {
    return 'peer';
  }
  // 서비스업 (식당, 카페, 호텔, 상점) — 비즈니스 격식
  if (/\b(restaurant|cafe|coffee ?shop|hotel|store|shop|bakery|gym|fitness|library|bookstore)\b/.test(haystack)) {
    return 'service';
  }
  // 비즈니스/관리자/부서/고객상담 — 비즈니스 격식
  if (/\b(customer service|support|manager|department|office|administrator|staff|team|company|business|landlord|housing)\b/.test(haystack)) {
    return 'business';
  }
  // 기본 — 격식 톤 (TOEFL은 일반적으로 격식이 안전)
  return 'formal';
}

// 수신자 유형별 라벨 (UI/프롬프트에 표시)
function recipientLabel(type: RecipientType): string {
  switch (type) {
    case 'professor': return '교수/교직원';
    case 'peer': return '동료 학생';
    case 'service': return '서비스업 (식당/카페/호텔 등)';
    case 'business': return '고객상담사/관리자/부서';
    case 'formal': return '격식 (일반 비즈니스)';
  }
}

// 이메일 수신자 유형별 격식 기준 — registerAndTone 차원 채점 상세 기준을 동적 생성
// 문제마다 수신자가 다르므로(교수/동료/고객상담사/식당 등) 격식 요건도 달라야 함
function getEmailRegisterToneSection(recipient: RecipientType): string {
  const label = recipientLabel(recipient);
  const header = `① 사회언어학적 격식 (Register & Tone) — 최우선 차원
이 문제의 수신자는 「${label}」이다. 수신자와의 관계에 맞는 올바른 톤앤매너를 구사했는가?`;

  const profiles: Record<RecipientType, string> = {
    professor: `- 수신자: ${label} (가장 격식 높은 톤 요구)
  * 격식 인사: "Dear Professor [Name]", "Dear Dr. [Name]", "Dear Mr./Ms. [Name]"
  * 완곡한 부탁 조동사: "I would highly appreciate it if...", "I was wondering if you could...", "Could you please..."
  * 격식 맺음말: "Sincerely", "Respectfully yours", "Best regards"
  * 금지 표현 감지 시 registerAndTone 점수를 3.0 이하로 제한: "Hey", "Hi", "Thanks", "I want", "Can you", "ASAP", "gotta"`,
    peer: `- 수신자: ${label} (반격식 톤 요구 — 너무 딱딱하면 부자연스러움)
  * 반격식 인사: "Hi [Name]", "Hey [Name]"
  * 자연스러운 부탁: "Could you let me know...", "Can you...", "Would you mind..."
  * 반격식 맺음말: "Thanks", "Best", "See you"
  * 주의: "Dear Professor", "Sincerely", "Respectfully yours" 등은 동료에게 너무 딱딱함 → registerAndTone 점수에서 감점`,
    service: `- 수신자: ${label} — 비즈니스 격식 톤 요구
  * 격식 인사: "Dear Restaurant Manager", "Dear [Business] Team", "To Whom It May Concern"
  * 정중한 요청: "I would like to inquire about...", "Could you please let me know...", "I would appreciate it if..."
  * 격식 맺음말: "Best regards", "Sincerely", "Best"
  * 금지 표현 감지 시 감점: "Hey", "Hi there", "Thanks", "I want", "Can you", "ASAP"`,
    business: `- 수신자: ${label} — 비즈니스 격식 톤 요구
  * 격식 인사: "Dear Customer Service Team", "Dear [Department] Team", "Dear Mr./Ms. [Name]"
  * 완곡한 부탁: "I would appreciate it if you could...", "I was wondering if you could...", "Could you please..."
  * 격식 맺음말: "Sincerely", "Best regards", "Respectfully yours"
  * 금지 표현 감지 시 registerAndTone 점수를 3.0 이하로 제한: "Hey", "Hi", "Thanks", "I want", "Can you", "ASAP"`,
    formal: `- 수신자: ${label} — 격식 톤 요구 (일반 비즈니스/관리자)
  * 격식 인사: "Dear [Name]", "Dear Mr./Ms. [Name]", "Dear Sir or Madam"
  * 완곡한 부탁: "I would appreciate it if you could...", "I was wondering if you could..."
  * 격식 맺음말: "Sincerely", "Best regards", "Respectfully yours"
  * 금지 표현 감지 시 registerAndTone 점수를 3.0 이하로 제한: "Hey", "Hi", "Thanks", "I want", "Can you", "ASAP"`,
  };

  const footer = `- 점수 보정 규칙 (중요 — registerAndTone이 다른 차원보다 후하게 채점되지 않도록):
  * 격식이 '적절한 것'은 기본 요건일 뿐 만점 사유가 아니다. 톤이 대체로 적절할 뿐 특별히 세련되지 않으면 4.0 전후로 부여
  * 5.0 이상은 인사/부탁/맺음말 전반이 수신자(${label}) 관계에 완벽히 최적화되고 완곡 표현(would appreciate, I was wondering if)을 정확히 구사한 경우에만 부여
  * 본문 어디든 톤이 흔들리는 표현(갑작스러운 반말, 지나친 딱딱함, 어색한 경어)이 1건이라도 있으면 0.5점씩 감점
  * 다른 차원(taskCompletion, grammarAccuracy 등)의 평균보다 registerAndTone이 1.0점 이상 높게 나오면 재검토하여 근거 없는 고득점이면 하향 조정`;

  return `${header}
${profiles[recipient]}
${footer}`;
}

// ── 지시문/제시문 텍스트 오버랩 감지 (e-rater Text Overlap 시뮬레이션) ─────
// 2026 디지털 토플의 자동 채점 엔진(e-rater)은 학생 답안이 지시문·제시문·
// 다른 학생 의견 문장과 얼마나 겹치는지를 스캔한다. 겹치는 부분은
// (1) 학생이 작성한 것으로 인정되지 않아 word count에서 제외되고,
// (2) Lexical Diversity 점수를 최하로 만들어 감점된다.
//
// 여기서는 5-gram(5개 단어 연속 시퀀스) 완전 일치를 기준으로 오버랩을 감지한다.
// (Turnitin 등 표절 감지 도구와 동일한 접근법 — 짧은 표현은 자연스러운 우연 일치가
//  가능하지만 5-gram 이상 일치는 사실상 복사로 간주된다.)
interface OverlapAnalysis {
  ratio: number;              // 학생 답안 총 단어 대비 복사된 단어 비율 (0~1)
  copiedWordCount: number;    // 오버랩으로 판정된 총 단어 수
  matchedPhrases: string[];   // 실제로 검출된 복사 문구 목록 (최대 5개)
  sources: string[];          // 어디서 복사됐는지 라벨 ('지시문', '교수 메시지' 등)
  effectiveWordCount: number; // 복사분 제외한 실질 작성 단어 수
}

function normalizeForOverlap(text: string): string[] {
  return (text || '')
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')  // 구두점 제거
    .split(/\s+/)
    .filter(Boolean);
}

function extractNGrams(words: string[], n: number): Set<string> {
  const grams = new Set<string>();
  for (let i = 0; i + n <= words.length; i++) {
    grams.add(words.slice(i, i + n).join(' '));
  }
  return grams;
}

function detectPromptOverlap(
  studentText: string,
  writingType: WritingType,
  questionData: any,
): OverlapAnalysis {
  const studentWords = normalizeForOverlap(studentText);
  const totalWords = studentWords.length;
  if (totalWords < 5 || !questionData) {
    return { ratio: 0, copiedWordCount: 0, matchedPhrases: [], sources: [], effectiveWordCount: totalWords };
  }

  // 소스 텍스트 — writingType별로 다름
  const sources: { label: string; text: string }[] = [];
  if (writingType === 'email') {
    if (questionData.emailScenario)    sources.push({ label: '지시문 시나리오', text: questionData.emailScenario });
    if (questionData.emailInstruction) sources.push({ label: '지시문 요구사항', text: questionData.emailInstruction });
    if (Array.isArray(questionData.emailBullets)) {
      questionData.emailBullets.forEach((b: string, i: number) =>
        sources.push({ label: `불렛포인트 ${i + 1}`, text: b })
      );
    }
    if (questionData.questionText) sources.push({ label: '문제 텍스트', text: questionData.questionText });
  } else {
    if (questionData.professorMessage || questionData.questionText) {
      sources.push({ label: '교수 메시지', text: questionData.professorMessage || questionData.questionText });
    }
    if (questionData.student1Message) {
      sources.push({ label: `${questionData.student1Name || 'Student 1'} 의견`, text: questionData.student1Message });
    }
    if (questionData.student2Message) {
      sources.push({ label: `${questionData.student2Name || 'Student 2'} 의견`, text: questionData.student2Message });
    }
    if (questionData.passageText) sources.push({ label: '지문', text: questionData.passageText });
  }

  const N = 5; // 5-gram
  const studentGrams = Array.from(extractNGrams(studentWords, N));
  const matchedGrams = new Set<string>();
  const hitSources = new Set<string>();

  for (const src of sources) {
    const srcWords = normalizeForOverlap(src.text);
    if (srcWords.length < N) continue;
    const srcGramSet = extractNGrams(srcWords, N);
    for (const g of studentGrams) {
      if (srcGramSet.has(g)) {
        matchedGrams.add(g);
        hitSources.add(src.label);
      }
    }
  }

  // 겹치는 n-gram이 커버하는 단어 수 계산 — n-gram이 겹치면 그 위치의 단어들을 '복사됨'으로 마킹
  const copiedIdx = new Set<number>();
  for (let i = 0; i + N <= studentWords.length; i++) {
    const g = studentWords.slice(i, i + N).join(' ');
    if (matchedGrams.has(g)) {
      for (let j = i; j < i + N; j++) copiedIdx.add(j);
    }
  }

  const copiedWordCount = copiedIdx.size;
  const ratio = copiedWordCount / totalWords;
  const effectiveWordCount = totalWords - copiedWordCount;

  // 상위 5개 문구만 예시로 (긴 매치 우선)
  const matchedPhrases = Array.from(matchedGrams).slice(0, 5);

  return {
    ratio,
    copiedWordCount,
    matchedPhrases,
    sources: Array.from(hitSources),
    effectiveWordCount,
  };
}

// ── 채점 프롬프트 빌더 (2026 토플 공식 채점 기준 상세 반영) ────────────────────
// questionData를 받아 수신자 유형을 추론하고, 격식 기준을 동적으로 적용
function buildRubricPrompt(writingType: WritingType, questionData?: any): string {
  const dims = getDimensionsFor(writingType);
  const wordRule = WORD_COUNT_RULE[writingType];
  const wordRange = wordRule.max ? `${wordRule.min}~${wordRule.max}단어` : `${wordRule.min}단어 이상`;

  const base = `You are an official ETS TOEFL iBT Writing Evaluator simulating the 2026 e-rater engine.
너는 2026년 개편 TOEFL iBT Writing 공인 채점관이다. 반드시 아래 [STRICT RULE]을 최우선으로 지켜서 채점한다.
반드시 0.0 ~ 6.0 사이의 점수로 평가하라 (6.0이 만점).
각 차원별 점수 산출 전, 반드시 학생 글에서 근거 문장을 발췌한 뒤(CoT) 점수를 매기고 피드백을 작성하라.

[STRICT RULE 1 — PROMPT OVERLAP EVALUATION (최우선)]
1. 학생 답안을 [문제 컨텍스트] 의 지시문/제시문/다른 학생 의견과 대조하라.
2. 3단어(3-consecutive words) 이상 완전 일치하는 문장·구절을 모두 식별하라.
3. 그 복사된 단어들을 "Effective Word Count(유효 단어 수)" 에서 제외하라.
4. Effective Word Count 가 다음 임계값 미만이면 taskCompletion(Email) 또는 elaboration(Discussion) 에 자동 감점(최대 2.0 이하로 강등):
   - Email: 유효 단어 수 < 70 단어
   - Discussion: 유효 단어 수 < 90 단어
5. Bullet point/제시문 내용을 반드시 포함하되 동의어·문장구조 변형(paraphrasing)으로 자연스럽게 재구성했으면
   syntacticComplexity / grammarAccuracy 의 Lexical Diversity 항목에 가산점을 반영하라.

[STRICT RULE 2 — PARAPHRASING SCORE]
- Email: 각 bullet point가 (a) 의미상 포함되었는가 (b) 원문과 다른 어휘/구조로 재작성되었는가 를 개별 체크하라.
  * 포함 + paraphrase → 만점 기여
  * 포함 + 원문 그대로 복사 → taskCompletion 는 인정하지만 syntacticComplexity/grammarAccuracy 감점
  * 미포함 → taskCompletion 감점
- Discussion: Andrew/Claire 등 동료 의견을 인용할 때
  * 이름만 짧게 언급 + 내용은 학생 본인 어휘로 재가공 → 만점 기여
  * 원문 그대로 옮김 → peerEngagement 는 인정하지만 syntacticComplexity 감점
  * 언급 자체 없음 → peerEngagement 감점

[STRICT RULE 3 — 단어 수 채점 원칙]
- 최대 단어 수 상한은 없다. 130단어·150단어·200단어 이상도 "단어 수 초과" 자체만으로는 절대 감점하지 마라.
- 상한을 넘긴 답안도 다른 답안과 완전히 동일한 기준으로 채점하라.
- 최소 단어 수 미달(Email <80, Discussion <100 총 단어 기준, 또는 위 유효 단어 임계값)만 감점 대상.
- 길이로 인해 실제 나타난 오류(문법 오류·군더더기)는 각 차원에서 관찰된 문제로만 감점하라.
- overallFeedback 에 "분량이 많다"는 이유의 경고를 추가하지 마라.

[과제 분량 기준 — 반드시 확인]
${writingType === 'email' ? 'Task 2: Write an Email' : 'Task 3: Academic Discussion'} — 권장 ${wordRange}
${wordRule.desc}
※ 최소 총 단어(Email 80 / Discussion 100)는 UI 경고 기준이며,
   실제 자동 페널티 기준(Effective Word Count)은 Email 70 / Discussion 90 이다.

[평가 차원 — ${writingType === 'email' ? 'Email (Task 2)' : 'Academic Discussion (Task 3)'}]
${dims.map(d => `- ${d} [${DIMENSION_META[d].priority}]: ${DIMENSION_META[d].desc}`).join('\n')}`;

  if (writingType === 'email') {
    // 문제별 수신자(교수/동료/고객상담사/식당 등)를 추론하여 격식 기준을 동적으로 적용
    const recipient = inferRecipientType(questionData);
    return `${base}

[Email 채점 상세 기준 — 2026 토플 공식]

${getEmailRegisterToneSection(recipient)}

② 과제 완수도 (Task Completion) — 핵심 차원
문제에서 요구한 구체적 조건(보통 3가지 불렛포인트)을 빠짐없이 충족했는가?
- 예: "1) 과제 연장 요청 이유, 2) 현재까지의 진행 상황, 3) 구체적인 새로운 제출일 제안"
- 세 가지 중 단 하나라도 누락되거나 모호하게 서술되면 감점
- 누락된 항목당 taskCompletion 점수에서 1.0점 감점 (최소 1.0)
- 모호 서술(예: "I'll submit later"처럼 구체적 날짜 없음)도 미충족으로 간주

③ 구성 및 일관성 (Organization & Cohesion) — 핵심 차원
이메일의 정석적인 구조를 따르고 있는가?
- 필수 구조 흐름: [인사말 ➡️ 메일을 쓰는 목적 ➡️ 상세 본문(이유/대안) ➡️ 향후 조치/기대 ➡️ 맺음말]
- 문단 구분(Paragraph)이 한눈에 들어오도록 구조화되어야 함
- 하나라도 누락 시 emailStructure에서 감점
- 연결어(However, Furthermore, Therefore 등) 적절히 사용하여 일관성 유지

④ 언어 사용의 정확성 (Language Accuracy) — 기본 차원
의미 전달을 방해하는 문법 오류나 어색한 표현이 없는가?
- 단순 오타, 시제 일치, 주어-동사 수 일치 등 기술적 문법 오류 집계
- 격식에 맞는 비즈니스/학술용 관용 표현(Collocation) 정확성 평가
  * 올바른 관용: "take into consideration", "look forward to hearing", "submit a request"
  * 틀린 관용: "take into consider", "look forward to hear", "give a request"
- 오류 1건당 0.5점 감점 (최소 1.0)`;
  }

  return `${base}

[Academic Discussion 채점 상세 기준 — 2026 토플 공식]

① 토론 기여도 및 동료 상호작용 (Contribution & Peer Engagement) — 고득점 열쇠
앞서 발언한 동료 학생들(Andrew, Claire 등)의 의견을 유기적으로 인용/반박하며 토론 흐름에 합류했는가?
- 모범 패턴: "While I understand Andrew's concern about cost, I strongly agree with Claire that..."
  * 동료 의견을 먼저 인정/요약 → 자신의 입장 연결
  * "I agree/disagree with [Name] that..." 형태로 명시적 인용
- 금지 패턴 (감점 대상):
  * 단순히 "I think..." / "In my opinion..." 으로만 시작 (동료 언급 없음)
  * 자기 혼자만의 단독 에세이 형태 (동료 의견 무시)
  * 동료 이름 언급 없이 "Some people say..." 식의 회피
- 단독 에세이 형태 감지 시 peerEngagement 점수를 3.0 이하로 제한

② 논증의 구체성 및 전개 (Elaboration & Support) — 핵심 차원
본인의 입장을 명확히 하고, 이를 뒷받침하는 구체적이고 참신한 예시/근거를 제시했는가?
- 고득점(5~6점 밴드) 요건:
  * 개인적 경험: "In my experience as a university student..."
  * 사회적 트렌드: "With the rise of remote learning..."
  * 구체적인 시나리오: "For instance, if a student were to..."
- 감점 대상:
  * 막연하고 뻔한 주장: "It is good", "I think it is bad"
  * 예시 없는 단정: "This is always true"
  * 논리 전개 없는 주장 나열
- 입장 표명 후 구체적 예시/논리적 전개가 부족하면 elaboration 점수를 3.0 이하로 제한

③ 구문 및 어휘적 다양성 (Syntactic & Lexical Complexity) — 핵심 차원
대학 세미나 수준에 걸맞은 학술용 단어(AWL)와 복잡한 문장 구조를 활용했는가?
- 어휘 업그레이드 (기초 → 학술):
  * good → beneficial, advantageous, favorable
  * bad → detrimental, adverse, unfavorable
  * think → advocate, argue, contend, maintain
  * help → facilitate, assist, enable
  * important → crucial, pivotal, significant
  * problem → challenge, issue, concern
- 복문(Complex Sentence) 구조 적절히 섞여야 함:
  * 분사구문: "Taking into consideration...,"
  * 관계대명사절: "students who..., which means..."
  * 명사절: "What I believe is that..."
  * 부사절: "Although..., while..., whereas..."
- 기초 어휘(good, bad, think, help 등) 비율이 80% 이상이면 syntacticComplexity 감점
- 학술 대체 어휘는 upgradedSentences로 제안

④ 언어 사용의 정확성 (Language Accuracy) — 기본 차원
- 주어-동사 일치, 시제 일관성, 관사(a/an/the) 오류 집계
- 오류 1건당 0.5점 감점 (최소 1.0)`;
}

// ── 헬퍼: API 호출 (GLM/Claude 공통) ────────────────────────────────────────
async function callAi(
  systemPrompt: string,
  userPrompt: string,
  useClaude: boolean = false,
  maxTokens: number = 2000,
  temperature: number = 0.4,
): Promise<string> {
  if (useClaude) return callAiOnce(systemPrompt, userPrompt, true, maxTokens, temperature);
  // GLM이 먼저 — 오류나 빈 답이면 Claude가 대신 답한다
  try {
    return await callAiOnce(systemPrompt, userPrompt, false, maxTokens, temperature);
  } catch (glmError) {
    console.warn('GLM 실패 — Claude로 다시 시도', glmError);
    return callAiOnce(systemPrompt, userPrompt, true, maxTokens, temperature);
  }
}

async function callAiOnce(
  systemPrompt: string,
  userPrompt: string,
  useClaude: boolean,
  maxTokens: number,
  temperature: number,
): Promise<string> {
  const endpoint = useClaude ? CLAUDE_PROXY_ENDPOINT : GLM_API_ENDPOINT;
  const modelId = useClaude ? CLAUDE_MODEL : GLM_MODEL;

  // 두 프록시 모두 서버에서 키 주입 → 클라이언트 Authorization 헤더 불필요.
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    'User-Agent': 'OBS',
  };

  const response = await fetch(endpoint, {
    method: 'POST',
    headers,
    body: JSON.stringify({
      model: modelId,
      messages: [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: userPrompt },
      ],
      max_tokens: maxTokens,
      temperature,
      stream: false,
    }),
  });

  if (!response.ok) {
    const errText = await response.text().catch(() => '');
    throw new Error(`AI 분석 오류 (${response.status}): ${errText.slice(0, 100)}`);
  }

  const data = await response.json();
  const text = data.choices?.[0]?.message?.content || '';
  if (!text.trim()) throw new Error('AI 응답이 비어 있어요.');
  return text;
}

// ── 헬퍼: JSON 안전 파싱 ────────────────────────────────────────────────────
function safeJsonParse(text: string): any | null {
  let cleaned = text.trim();
  cleaned = cleaned.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/i, '');
  const start = cleaned.indexOf('{');
  const end = cleaned.lastIndexOf('}');
  if (start !== -1 && end !== -1 && end > start) {
    cleaned = cleaned.slice(start, end + 1);
  }
  try {
    return JSON.parse(cleaned);
  } catch {
    return null;
  }
}

// ── 인라인 Diff 렌더링 (LCS 기반 — 삽입/삭제 시에도 정렬 유지) ────────────
interface DiffSegment {
  type: 'same' | 'delete' | 'add';
  text: string;
}

// 단어 단위 LCS diff — naive zip 방식의 밀림 현상 해결
function renderInlineDiff(original: string, corrected: string): DiffSegment[] {
  const origTokens = original.split(/(\s+)/).filter(t => t.length > 0);
  const corrTokens = corrected.split(/(\s+)/).filter(t => t.length > 0);
  const m = origTokens.length;
  const n = corrTokens.length;

  // LCS 길이 DP 테이블
  const dp: number[][] = Array.from({ length: m + 1 }, () => new Array<number>(n + 1).fill(0));
  for (let i = m - 1; i >= 0; i--) {
    for (let j = n - 1; j >= 0; j--) {
      dp[i][j] = origTokens[i] === corrTokens[j]
        ? dp[i + 1][j + 1] + 1
        : Math.max(dp[i + 1][j], dp[i][j + 1]);
    }
  }

  // 백트래킹으로 diff 세그먼트 생성
  const raw: DiffSegment[] = [];
  let i = 0, j = 0;
  while (i < m && j < n) {
    if (origTokens[i] === corrTokens[j]) {
      raw.push({ type: 'same', text: corrTokens[j] });
      i++; j++;
    } else if (dp[i + 1][j] >= dp[i][j + 1]) {
      raw.push({ type: 'delete', text: origTokens[i] });
      i++;
    } else {
      raw.push({ type: 'add', text: corrTokens[j] });
      j++;
    }
  }
  while (i < m) raw.push({ type: 'delete', text: origTokens[i++] });
  while (j < n) raw.push({ type: 'add', text: corrTokens[j++] });

  // 인접한 동일 타입 세그먼트 병합 (공백 토큰 포함)
  const merged: DiffSegment[] = [];
  for (const seg of raw) {
    const last = merged[merged.length - 1];
    if (last && last.type === seg.type) {
      last.text += seg.text;
    } else {
      merged.push({ ...seg });
    }
  }
  return merged;
}

// diff 세그먼트 → Before/After 변경 블록 목록 (읽기 쉬운 카드 표시용)
interface ChangeBlock {
  before: string;
  after: string;
}

function extractChangeBlocks(segments: DiffSegment[]): ChangeBlock[] {
  const blocks: ChangeBlock[] = [];
  let before = '';
  let after = '';
  const flush = () => {
    const b = before.trim();
    const a = after.trim();
    if (b || a) blocks.push({ before: b, after: a });
    before = '';
    after = '';
  };
  for (const seg of segments) {
    if (seg.type === 'same') {
      // 공백만 있는 same 세그먼트는 블록을 끊지 않고 유지 → 구(phrase) 단위 변경으로 묶임
      if (seg.text.trim() === '') {
        if (before || after) { before += ' '; after += ' '; }
      } else {
        flush();
      }
    } else if (seg.type === 'delete') {
      before += seg.text;
    } else {
      after += seg.text;
    }
  }
  flush();
  return blocks;
}

// ── 색상 클래스 매핑 (Semantic Color Coding) ────────────────────────────────
const COLOR_CLASSES: Record<string, string> = {
  yellow: 'bg-yellow-100 dark:bg-yellow-900/40 text-yellow-900 dark:text-yellow-200',
  green:  'bg-green-100 dark:bg-green-900/40 text-green-900 dark:text-green-200',
  blue:   'bg-blue-100 dark:bg-blue-900/40 text-blue-900 dark:text-blue-200',
  purple: 'bg-purple-100 dark:bg-purple-900/40 text-purple-900 dark:text-purple-200',
};

const COLOR_LEGEND: Array<{ color: string; label: string }> = [
  { color: 'yellow', label: '인사/맺음' },
  { color: 'green',  label: '동료 인용' },
  { color: 'blue',   label: '핵심 주장' },
  { color: 'purple', label: '구체적 예시' },
];

// ── 메인 컴포넌트 ──────────────────────────────────────────────────────────
// ── AI 첨삭 저장소 (localStorage + Supabase 병행) ──
// 회원 유료 기간 내내 첨삭 결과가 보관되도록 두 곳에 저장한다.
//   1) localStorage — 디바이스 로컬 캐시(즉시 표시용, 오프라인 대응)
//   2) Supabase writing_ai_reviews 테이블 — users_profile.expire_date 까지 서버 보관
//      → 다른 기기/브라우저에서 로그인해도, 캐시를 지워도 유효 수강 기간 내면 그대로 복원됨.
// 로그인 사용자별로 키를 분리해 서로 다른 계정의 첨삭이 섞이지 않도록 한다.
import {
  saveWritingAiReviewCloud,
  loadWritingAiReviewCloud,
} from '../utils/writingAiReviews';
const AI_TUTOR_STORE_PREFIX = 'writing_ai_tutor_v2';
function readCurrentUserName(): string {
  if (typeof window === 'undefined') return 'anon';
  try {
    const raw = localStorage.getItem('amx_userName');
    const name = (raw || '').trim();
    return name || 'anon';
  } catch { return 'anon'; }
}
function hashKey(input: string): string {
  // FNV-1a 32bit 해시 — 문자열 답안을 짧은 키로 축약
  let h = 0x811c9dc5;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = (h + ((h << 1) + (h << 4) + (h << 7) + (h << 8) + (h << 24))) >>> 0;
  }
  return h.toString(16);
}
function aiTutorStoreKey(writingType: WritingType, answer: string): string {
  const user = readCurrentUserName();
  return `${AI_TUTOR_STORE_PREFIX}:${user}:${writingType}:${hashKey((answer || '').trim())}`;
}
interface AiTutorStorePayload {
  analysis: AnalysisResult;
  semanticHighlights: SemanticHighlight[];
  upgradeSuggestions: UpgradeSuggestion[];
  savedAt: number;
  ownerName: string;
  writingType: WritingType;
  /** 학생 답안 원문 프리뷰 (첫 240자) — 나중에 History 목록에서 어떤 답안이었는지 식별용 */
  answerPreview: string;
}
function loadAiTutorStore(writingType: WritingType, answer: string): AiTutorStorePayload | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = localStorage.getItem(aiTutorStoreKey(writingType, answer));
    if (!raw) return null;
    const parsed = JSON.parse(raw) as AiTutorStorePayload;
    if (!parsed || !parsed.analysis) return null;
    return parsed;
  } catch {
    return null;
  }
}
function saveAiTutorStore(
  writingType: WritingType,
  answer: string,
  payload: Omit<AiTutorStorePayload, 'savedAt' | 'ownerName' | 'writingType' | 'answerPreview'>
): void {
  if (typeof window === 'undefined') return;
  const answerPreview = (answer || '').slice(0, 240);
  try {
    const full: AiTutorStorePayload = {
      ...payload,
      savedAt: Date.now(),
      ownerName: readCurrentUserName(),
      writingType,
      answerPreview,
    };
    localStorage.setItem(aiTutorStoreKey(writingType, answer), JSON.stringify(full));
  } catch {
    // 저장 실패(quota 초과 등)는 무시 — 다음 첨삭이 저장되면 자동으로 회복됨
  }
  // Supabase에도 병행 upsert (fire-and-forget) — 유료 회원 기간 동안 크로스-디바이스 보관용.
  // 로그인 안 됨/수강권 없음/네트워크 실패는 헬퍼 내부에서 조용히 무시됨.
  const answerHash = hashKey((answer || '').trim());
  void saveWritingAiReviewCloud({
    writingType,
    answerHash,
    answerPreview,
    payload: {
      analysis: payload.analysis,
      semanticHighlights: payload.semanticHighlights,
      upgradeSuggestions: payload.upgradeSuggestions,
      // 히스토리에서 원문 다시 볼 수 있도록 전체 답안도 함께 저장
      answerText: answer || '',
    },
  });
}

export function WritingReviewAiTutor({
  writingType,
  userAnswer,
  questionData,
  onClose,
}: WritingReviewAiTutorProps) {
  const [studentText, setStudentText] = useState(userAnswer || '');
  const [rewrittenText, setRewrittenText] = useState(userAnswer || '');
  // 이전 첨삭 결과가 있으면 복원 → 팝업을 닫았다 다시 열어도 재분석 없이 그대로 보임
  const storedOnMount = loadAiTutorStore(writingType, userAnswer || '');
  const [analysis, setAnalysis] = useState<AnalysisResult | null>(storedOnMount?.analysis ?? null);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [isGeneratingModel, setIsGeneratingModel] = useState(false);
  // AI 분석·모범 에세이 생성에 사용할 모델 — 우측 AI 튜터 위젯과 동일한
  // localStorage 키(toefl_ai_model_pref)를 공유해서 한 곳에서 바꾸면 어디서든 반영됨.
  const [selectedAi, setSelectedAiRaw] = useState<AiProvider>(() => readPreferredAiModel());
  const setSelectedAi = (m: AiProvider) => {
    setSelectedAiRaw(m);
    writePreferredAiModel(m);
  };
  const [mobileView, setMobileView] = useState<'original' | 'rewrite' | 'score'>('original');
  const [showModelEssay, setShowModelEssay] = useState(false);
  const [exportText, setExportText] = useState<string | null>(null);
  // PDF 다운로드용 스타일 — 글 두께(두께) / 글자 색(색깔) 사용자 선택
  const [pdfFontWeight, setPdfFontWeight] = useState<number>(400);
  const [pdfTextColor, setPdfTextColor] = useState<string>('#1f2937');
  const [isExportingPdf, setIsExportingPdf] = useState(false);
  const pdfExportRef = useRef<HTMLDivElement>(null);
  const [error, setError] = useState<string | null>(null);
  const [liveScore, setLiveScore] = useState<number | null>(null);

  // 2026 트렌드 상태 — 캐시가 있으면 함께 복원
  const [semanticHighlights, setSemanticHighlights] = useState<SemanticHighlight[]>(storedOnMount?.semanticHighlights ?? []);
  const [upgradeSuggestions, setUpgradeSuggestions] = useState<UpgradeSuggestion[]>(storedOnMount?.upgradeSuggestions ?? []);
  const [activeUpgradeIdx, setActiveUpgradeIdx] = useState<number | null>(null);
  // 캐시로부터 복원된 첨삭이면 점수 탭으로 초기 이동 (사용자가 다시 열자마자 결과를 볼 수 있게)
  useEffect(() => {
    if (storedOnMount) setMobileView('score');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // ── 클라우드 하이드레이션 ────────────────────────────────────────────────
  // localStorage에 캐시가 없으면(다른 기기/다른 브라우저/캐시 삭제 등) Supabase에
  // 유료 기간 안에 저장된 첨삭이 있는지 조회해서 화면에 복원한다.
  // 저장된 게 있으면 localStorage에도 다시 채워 다음번엔 즉시 표시되도록 한다.
  useEffect(() => {
    if (storedOnMount) return; // 로컬에 이미 있으면 클라우드 조회 스킵
    if (!userAnswer || !userAnswer.trim()) return;

    let cancelled = false;
    (async () => {
      try {
        const cloud = await loadWritingAiReviewCloud({
          writingType,
          answerHash: hashKey(userAnswer.trim()),
        });
        if (cancelled || !cloud || !cloud.analysis) return;
        setAnalysis(cloud.analysis as AnalysisResult);
        setSemanticHighlights((cloud.semanticHighlights as SemanticHighlight[]) || []);
        setUpgradeSuggestions((cloud.upgradeSuggestions as UpgradeSuggestion[]) || []);
        setMobileView('score');
        // 로컬 캐시에도 채워두기 → 다음번 열람은 즉시 표시
        saveAiTutorStore(writingType, userAnswer, {
          analysis: cloud.analysis as AnalysisResult,
          semanticHighlights: (cloud.semanticHighlights as SemanticHighlight[]) || [],
          upgradeSuggestions: (cloud.upgradeSuggestions as UpgradeSuggestion[]) || [],
        });
      } catch {
        // 조회 실패는 조용히 무시 — 사용자는 그냥 "AI 분석" 버튼으로 새로 분석하면 됨
      }
    })();
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // 학생이 수정할 때마다 실시간 점수 변화 (경량 휴리스틱, 0-6점 기준)
  useEffect(() => {
    if (!analysis) return;
    const oldScore = analysis.rubric.overall;
    const lenDiff = rewrittenText.length - studentText.length;
    const sentences = rewrittenText.split(/[.!?]+/).filter(s => s.trim().length > 0).length;
    const baseBonus = Math.min(1.5, lenDiff / 100);
    const varietyBonus = Math.min(1, Math.max(0, (sentences - 3) / 2));
    const newScore = Math.min(6, Math.round((oldScore + baseBonus + varietyBonus) * 10) / 10);
    setLiveScore(newScore);
  }, [rewrittenText, analysis, studentText]);

  // ── AI 분석 실행 (하이브리드: 1차 정량 + 2차 LLM 정성) ──
  const handleAnalyze = async () => {
    if (!rewrittenText.trim()) {
      setError('에세이를 먼저 작성해주세요.');
      return;
    }
    setIsAnalyzing(true);
    setError(null);
    setAnalysis(null);
    setSemanticHighlights([]);
    setUpgradeSuggestions([]);
    setActiveUpgradeIdx(null);

    try {
      const taskContext = buildTaskContext(writingType, questionData);
      // 문제별 수신자(교수/동료/고객상담사/식당 등)를 추론하여 격식 기준을 동적으로 적용
      const recipientType = inferRecipientType(questionData);
      const rubricPrompt = buildRubricPrompt(writingType, questionData);
      const dims = getDimensionsFor(writingType);

      // 1차 정량 분석 (로컬 휴리스틱 — 즉시, 2026 토플 공식 기준)
      const wordCount = rewrittenText.trim().split(/\s+/).filter(Boolean).length;
      const lowerText = rewrittenText.toLowerCase();
      const rule = WORD_COUNT_RULE[writingType];
      // 2026 TOEFL Writing 루브릭: 단어 수 초과는 감점 사유가 아니다.
      // 상한을 넘긴 답안도 다른 답안과 완전히 동일한 기준으로 채점한다.
      // 최소 단어 수 미달만 과제 미완수로 감점 대상.
      const wordCountStatus = rule.max
        ? (wordCount < rule.min
            ? `미달 (-${rule.min - wordCount}단어) — 과제 미완수 감점 위험`
            : '적정 (권장 상한 초과여도 다른 답안과 동일 기준으로 채점)')
        : (wordCount < rule.min ? `미달 (-${rule.min - wordCount}단어) — 과제 미완수 감점 위험` : '적정');

      // Email: 수신자별 격식 키워드 (2026 공식 기준)
      const casualHits = (lowerText.match(/\b(hey|thanks|gonna|wanna|ok|cool|stuff|yeah|asap|can you)\b/g) || []).length;
      const formalHits = (lowerText.match(/\b(dear|sincerely|regards|would (highly )?appreciate|kindly|respectfully|yours truly|i was wondering if)\b/g) || []).length;

      // Discussion: 동료 인용 패턴 (고득점 열쇠)
      const peerQuoteHits = (lowerText.match(/\b(while i (understand|agree|disagree)|i (strongly )?(agree|disagree) with|i see (your|andrew's|claire's) point|as (andrew|claire) (mentioned|suggested|argued|pointed out))\b/g) || []).length;
      const aloneEssayHits = (lowerText.match(/\b(i think|in my opinion|i believe|personally)\b/g) || []).length;

      // 연결어
      const transitionHits = (lowerText.match(/\b(however|furthermore|consequently|therefore|moreover|in contrast|for instance|to illustrate|as a result|nevertheless|nonetheless)\b/g) || []).length;

      // 학술 어휘 (AWL) — 2026 기준 확장
      const academicWordHits = (lowerText.match(/\b(beneficial|detrimental|adverse|unfavorable|advantageous|favorable|advocate|argue|contend|maintain|facilitate|assist|enable|crucial|pivotal|significant|subsequently|nevertheless|implementation|environment|demonstrate|challenge|concern)\b/g) || []).length;
      // 기초 어휘 (감점 대상) — 2026 기준 확장
      const basicWordHits = (lowerText.match(/\b(good|bad|big|small|happy|sad|thing|stuff|think|help|important|problem|a lot|really|very)\b/g) || []).length;
      const basicWordRatio = basicWordHits / Math.max(wordCount, 1);

      // 복문 구조 감지 (분사구문/관계대명사절/명사절/부사절)
      const complexSentenceHits = (rewrittenText.match(/\b(Taking|Considering|Given|Based on|Although|While|Whereas|Since|Because|If|Unless|When|Whenever)\b/g) || []).length
        + (rewrittenText.match(/\b(who|which|that|whose|whom)\b/g) || []).length
        + (rewrittenText.match(/\b(What I|Whether|Why|How)\s+(believe|think|argue|is that)\b/gi) || []).length;

      const uniqueWords = new Set(rewrittenText.toLowerCase().match(/[a-z]+/g) || []).size;
      const lexicalDiversity = uniqueWords / Math.max(wordCount, 1);

      // ── 지시문/제시문 텍스트 오버랩 분석 (e-rater Text Overlap 시뮬레이션) ──
      const overlap = detectPromptOverlap(rewrittenText, writingType, questionData);
      const overlapPct = (overlap.ratio * 100).toFixed(1);
      const effectiveFloor = writingType === 'email' ? 70 : 90;
      const effUnder = overlap.effectiveWordCount < effectiveFloor;
      const overlapLine = overlap.copiedWordCount === 0
        ? '지시문/제시문과 겹치는 5-gram 없음 → 오버랩 감점 없음'
        : `Total ${wordCount}단어 / Effective ${overlap.effectiveWordCount}단어 / Overlap ${overlapPct}% / Copied ${overlap.copiedWordCount}단어. `
          + `소스: [${overlap.sources.join(', ')}]. `
          + `${effUnder ? `⚠ Effective Word Count < ${effectiveFloor} → taskCompletion/elaboration 자동 감점(2.0 이하 강등). ` : ''}`
          + `${overlap.ratio >= 0.30 ? 'Lexical Diversity 차원 2.0 이하 강등. ' : overlap.ratio >= 0.15 ? 'Lexical Diversity 차원 3.0 이하 제한. ' : '가벼운 감점 검토. '}`
          + `감지된 복사 문구 예시: ${overlap.matchedPhrases.map(p => `"${p}"`).join(' / ')}`;

      // Email: 각 bullet point 별 커버리지·paraphrasing 힌트 생성 (LLM이 개별 체크할 수 있도록)
      let bulletCoverageHint = '';
      if (writingType === 'email' && Array.isArray(questionData?.emailBullets) && questionData.emailBullets.length > 0) {
        const bullets: string[] = questionData.emailBullets;
        const rows = bullets.map((b: string, i: number) => {
          const bWords = normalizeForOverlap(b);
          const bGrams = extractNGrams(bWords, 3);
          const sWords = normalizeForOverlap(rewrittenText);
          const sGrams = extractNGrams(sWords, 3);
          let hits = 0;
          bGrams.forEach(g => { if (sGrams.has(g)) hits++; });
          const copyRatio = bGrams.size > 0 ? hits / bGrams.size : 0;
          const label = copyRatio >= 0.5 ? '⚠ 원문 대량 복사 의심' : copyRatio >= 0.2 ? '일부 복사' : '복사 없음';
          return `  Bullet ${i + 1} ("${b.slice(0, 60)}"${b.length > 60 ? '…' : ''}) → 3-gram 겹침 ${(copyRatio * 100).toFixed(0)}% (${label})`;
        });
        bulletCoverageHint = `\n- Bullet 별 복사 검사:\n${rows.join('\n')}`;
      }

      // 2차 LLM 정성 분석 — CoT 기반 JSON
      const systemPrompt = `${rubricPrompt}

[문제 컨텍스트]
${taskContext}

[1차 정량 분석 결과 — 참고용]
- 단어 수: ${wordCount} (기준: ${rule.max ? `${rule.min}~${rule.max}` : `${rule.min}+`}단어) → ${wordCountStatus}
- 지시문/제시문 오버랩: ${overlapLine}${bulletCoverageHint}
${writingType === 'email'
  ? `- 수신자 유형(추론): ${recipientLabel(recipientType)}
- Casual 표현: ${casualHits}회 (hey, thanks, gonna, wanna, ok, asap...${recipientType === 'peer' ? ' — 동료 학생 수신 시 반격식 톤으로 허용 가능' : ' — 격식 수신 시 감점 대상'})
- Formal 표현: ${formalHits}회 (dear, sincerely, would appreciate, i was wondering if...${recipientType === 'peer' ? ' — 동료에게 과도하게 딱딱할 수 있음' : ''})`
  : `- 동료 인용 패턴: ${peerQuoteHits}회 (While I agree with... / I disagree with [Name] that...)
- 단독 에세이 패턴: ${aloneEssayHits}회 (I think / In my opinion... — 동료 언급 없으면 감점)`}
- 연결어: ${transitionHits}회 (however, furthermore, consequently, therefore...)
- 학술 어휘(AWL): ${academicWordHits}회 / 기초 어휘: ${basicWordHits}회 (비율 ${(basicWordRatio * 100).toFixed(1)}%)
- 복문 구조: ${complexSentenceHits}회 (분사구문/관계대명사절/명사절/부사절)
- 어휘 다양성(Lexical Diversity): ${lexicalDiversity.toFixed(2)} (1.0에 가까울수록 다양)

반드시 다음 JSON 형식으로만 응답 (다른 텍스트 절대 금지):
{
  "rubric": {
    "overall": 숫자(0-6, 소수점 1자리),
    "overallFeedback": "전체 코멘트 (한국어, 2-3문장). 오버랩이 있으면 어느 구절이 문제인지 인용하고 paraphrase 예시 1~2개 포함.",
    "dimensions": {
${dims.map(d => `      "${d}": { "score": 숫자(0-6), "feedback": "한국어 피드백 — 학생 글에서 근거 문장을 발췌한 뒤 개선 방향 제시" }`).join(',\n')}
    }
  },
  "erater": {
    "totalWordCount": 숫자,
    "effectiveWordCount": 숫자(복사 제외),
    "overlapPercentage": 숫자(0-100),
    "copiedPhrases": ["복사된 정확한 문구1", "문구2"],
    "autoPenaltyTriggered": true 또는 false (Effective Word Count < ${writingType === 'email' ? 70 : 90} 인 경우 true)
  },
  ${writingType === 'email' ? `"bulletCoverage": [
    { "bullet": "지시문 bullet 텍스트", "covered": true|false, "paraphrased": true|false, "note": "한국어 짧은 코멘트" }
  ],` : `"peerReferences": [
    { "peer": "Andrew|Claire|기타", "referenced": true|false, "paraphrased": true|false, "note": "한국어 짧은 코멘트" }
  ],`}
  "grammarCorrections": [
    { "original": "학생 원문 일부", "corrected": "교정된 표현", "rule": "문법 규칙 설명 (한국어)" }
  ],
  "semanticHighlights": [
    { "text": "하이라이트할 학생 글의 정확한 문장/구절 (원문과 동일하게)", "category": "salutation|signoff|peerQuote|claim|elaboration", "color": "yellow|green|blue|purple" }
  ],
  "upgradedSentences": [
    { "original": "유치하거나 원문 복사인 학생 문장", "upgraded": "Band 6.0 수준으로 Paraphrase 된 문장", "reason": "업그레이드/paraphrase 이유 (한국어)" }
  ],
  "upgradedText": "학생 글을 최소한의 수정만 가미해 업그레이드한 전체 텍스트"
}

[semanticHighlights 카테고리 매핑]
- salutation/signoff: 인사/맺음 (노랑 yellow) — Email 전용
- peerQuote: 동료 의견 인용 (초록 green) — Discussion 전용
- claim: 핵심 주장 (파랑 blue)
- elaboration: 구체적 예시/논리 (보라 purple)

[upgradedSentences 선정 기준]
- 문법적으로 틀리지 않았지만 어휘/구문이 유치한(Band 3.0-4.0 수준) 학생 문장만 선정
- 문법 오류는 grammarCorrections에서 처리하므로 여기서 중복하지 말 것
- Band 6.0 수준의 학술적/격식 있는 표현으로 Paraphrase`;

      const userPrompt = `[학생 답안]\n${rewrittenText}`;

      const raw = await callAi(systemPrompt, userPrompt, selectedAi === 'claude', 3000, 0.3);
      const parsed = safeJsonParse(raw);

      if (parsed && parsed.rubric) {
        const nextAnalysis: AnalysisResult = {
          rubric: {
            overall: Number(parsed.rubric.overall ?? 0),
            dimensions: parsed.rubric.dimensions || {},
            overallFeedback: parsed.rubric.overallFeedback || '',
          },
          grammarCorrections: Array.isArray(parsed.grammarCorrections) ? parsed.grammarCorrections : [],
          modelEssay: { content: '', rationale: '' },
          upgradedText: parsed.upgradedText || rewrittenText,
        };
        const nextHighlights: SemanticHighlight[] = Array.isArray(parsed.semanticHighlights) ? parsed.semanticHighlights : [];
        const nextUpgrades: UpgradeSuggestion[] = Array.isArray(parsed.upgradedSentences) ? parsed.upgradedSentences : [];
        setAnalysis(nextAnalysis);
        setSemanticHighlights(nextHighlights);
        setUpgradeSuggestions(nextUpgrades);
        setMobileView('score');
        // 세션 캐시에 저장 → 팝업을 닫았다 다시 열어도 첨삭이 그대로 유지됨
        saveAiTutorStore(writingType, rewrittenText, {
          analysis: nextAnalysis,
          semanticHighlights: nextHighlights,
          upgradeSuggestions: nextUpgrades,
        });
      } else {
        setError('AI 분석 결과를 불러왔으나 형식 오류가 발생했어요. 다시 시도해주세요.');
      }
    } catch (err: any) {
      setError(err.message || 'AI 분석 중 오류가 발생했어요.');
    } finally {
      setIsAnalyzing(false);
    }
  };

  // ── 모범 에세이 생성 ──
  const handleGenerateModel = async () => {
    setIsGeneratingModel(true);
    setError(null);
    try {
      const taskContext = buildTaskContext(writingType, questionData);
      const systemPrompt = `너는 TOEFL iBT 만점 작문 전문가다.
2026년 개편 토플 기준 6점 만점 모범 에세이를 작성하라.
학생의 주장과 논리적 뼈대를 유지하되, 6점 만점 기준 모범 에세이를 작성하라.
한국어 설명 없이 영어 에세이 본문만 제공. 150-200단어 이내.`;

      const userPrompt = `[문제 컨텍스트]\n${taskContext}\n\n[학생 원본]\n${rewrittenText}\n\n[요청] 학생의 주장을 유지하되 6점 만점 기준 모범 답안을 작성해줘.`;

      const content = await callAi(systemPrompt, userPrompt, selectedAi === 'claude', 1500, 0.5);
      setAnalysis(prev => {
        if (!prev) return null;
        const next: AnalysisResult = {
          ...prev,
          modelEssay: { content, rationale: '학생 원본의 논리를 유지하되 어휘/문법/구조를 승급시킨 모범 답안입니다.' },
        };
        // 모범 에세이도 캐시에 함께 저장 (다시 열었을 때 유지)
        saveAiTutorStore(writingType, rewrittenText, {
          analysis: next,
          semanticHighlights,
          upgradeSuggestions,
        });
        return next;
      });
      setShowModelEssay(true);
    } catch (err: any) {
      setError(err.message || '모범 에세이 생성 중 오류가 발생했어요.');
    } finally {
      setIsGeneratingModel(false);
    }
  };

  // ── 첨삭 템플릿 내보내기 ──
  const handleExportTemplate = () => {
    if (!analysis) return;
    const date = new Date().toLocaleDateString('ko-KR');
    const taskName = writingType === 'email' ? 'Write an Email' : 'Academic Discussion';
    const dims = getDimensionsFor(writingType);

    let text = `═══════════════════════════════════════════════════
  TOEFL Writing Review Report — ${taskName}
  발행일: ${date}
  (2026년 개편 토플 국제표준 6점 만점)
═══════════════════════════════════════════════════

■ 종합 점수: ${analysis.rubric.overall}/6

■ 차원별 점수 (Explainable AI)
${dims.map(d => {
  const score = analysis.rubric.dimensions[d];
  const label = DIMENSION_META[d].label;
  const s = score?.score ?? '-';
  const fb = score?.feedback || '(피드백 없음)';
  return `  - ${label}: ${s}/6\n    ${fb}`;
}).join('\n')}

■ 종합 피드백
${analysis.rubric.overallFeedback}

■ 문법 교정 (${analysis.grammarCorrections.length}건)
`;
    analysis.grammarCorrections.forEach((c, i) => {
      text += `
${i + 1}. 원본: ${c.original}
   교정: ${c.corrected}
   규칙: ${c.rule}
`;
    });

    if (upgradeSuggestions.length > 0) {
      text += `
■ AI 문장 업그레이드 제안 (${upgradeSuggestions.length}건)
`;
      upgradeSuggestions.forEach((u, i) => {
        text += `
${i + 1}. 원본: ${u.original}
   업그레이드: ${u.upgraded}
   이유: ${u.reason}
`;
      });
    }

    if (analysis.modelEssay.content) {
      text += `
■ AI 모범 에세이 (6점 만점 기준)
─────────────────────────────────────────
${analysis.modelEssay.content}
─────────────────────────────────────────
`;
    }

    text += `
■ 학생 원본
─────────────────────────────────────────
${rewrittenText}
─────────────────────────────────────────

■ 업그레이드 버전 (inline diff 기준)
─────────────────────────────────────────
${analysis.upgradedText}
─────────────────────────────────────────
`;
    setExportText(text);
  };

  // ── 첨삭 리포트 PDF 내보내기 ──
  // html2canvas로 스타일 적용된 HTML을 캡처 → jsPDF로 페이지 분할하여 PDF 생성
  // 브라우저 폰트로 렌더링하므로 한국어 + 글 두께(font-weight) + 색깔(color) 모두 자연스럽게 표현
  const handleExportPdf = async () => {
    if (!analysis || !pdfExportRef.current) return;
    setIsExportingPdf(true);
    try {
      const node = pdfExportRef.current as HTMLElement;
      // 오프스크린에 렌더링된 노드를 캡처 — 한국어 텍스트와 스타일이 그대로 반영됨
      const canvas = await html2canvas(node, {
        scale: 2,                // 고해상도 (레티나)
        backgroundColor: '#ffffff',
        useCORS: true,
        logging: false,
        // globals.css 의 :root / .dark 변수(--foreground, --card, --sidebar 등)가
        // oklch() 로 정의돼 있어 html2canvas 1.x 가 색상 파싱에서 예외를 던진다.
        // (에러: "Attempting to parse an unsupported color function 'oklch'")
        // 오프스크린 div 는 부모 문서 스타일을 그대로 상속하므로, 클론 문서에
        // hex 값으로 같은 변수를 재정의해서 계산 색상이 oklch 로 남지 않게 한다.
        onclone: (clonedDoc: Document) => {
          const style = clonedDoc.createElement('style');
          style.setAttribute('data-pdf-oklch-shim', '1');
          style.textContent = `
            :root, .dark {
              --foreground: #252525;
              --card: #ffffff;
              --card-foreground: #252525;
              --popover: #ffffff;
              --popover-foreground: #252525;
              --primary: #030213;
              --primary-foreground: #ffffff;
              --secondary: #f1f2f5;
              --secondary-foreground: #030213;
              --muted: #ececf0;
              --muted-foreground: #717182;
              --accent: #e9ebef;
              --accent-foreground: #030213;
              --destructive: #d4183d;
              --destructive-foreground: #ffffff;
              --border: rgba(0,0,0,0.1);
              --input: transparent;
              --ring: #b5b5b5;
              --chart-1: #cf5f2c;
              --chart-2: #4d8098;
              --chart-3: #2b4459;
              --chart-4: #dcaf3f;
              --chart-5: #c99e46;
              --sidebar: #fafafa;
              --sidebar-foreground: #252525;
              --sidebar-primary: #030213;
              --sidebar-primary-foreground: #fafafa;
              --sidebar-accent: #f5f5f5;
              --sidebar-accent-foreground: #2f2f2f;
              --sidebar-border: #ebebeb;
              --sidebar-ring: #b5b5b5;
            }
          `;
          clonedDoc.head.appendChild(style);
        },
      });

      const imgData = canvas.toDataURL('image/png');
      const pdf = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
      const pageW = pdf.internal.pageSize.getWidth();
      const pageH = pdf.internal.pageSize.getHeight();
      const margin = 8;
      const usableW = pageW - margin * 2;
      // 캔버스 비율 유지하며 너비 맞춤
      const imgH = (canvas.height * usableW) / canvas.width;

      if (imgH <= pageH - margin * 2) {
        // 1페이지면 그대로 삽입
        pdf.addImage(imgData, 'PNG', margin, margin, usableW, imgH);
      } else {
        // 여러 페이지 분할 — 캔버스를 페이지 높이 단위로 잘라 삽입
        const pageContentH = pageH - margin * 2;
        const pxPerMm = canvas.width / usableW;
        const pageContentPx = pageContentH * pxPerMm;
        let renderedPx = 0;
        while (renderedPx < canvas.height) {
          const sliceH = Math.min(pageContentPx, canvas.height - renderedPx);
          const pageCanvas = document.createElement('canvas');
          pageCanvas.width = canvas.width;
          pageCanvas.height = Math.ceil(sliceH);
          const ctx = pageCanvas.getContext('2d');
          if (!ctx) break;
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(0, 0, pageCanvas.width, pageCanvas.height);
          ctx.drawImage(
            canvas,
            0, renderedPx, canvas.width, sliceH,
            0, 0, pageCanvas.width, pageCanvas.height,
          );
          const sliceData = pageCanvas.toDataURL('image/png');
          pdf.addImage(sliceData, 'PNG', margin, margin, usableW, (sliceH / pxPerMm));
          renderedPx += sliceH;
          if (renderedPx < canvas.height) pdf.addPage();
        }
      }

      const date = new Date().toISOString().slice(0, 10);
      const taskName = writingType === 'email' ? 'Email' : 'Discussion';
      pdf.save(`TOEFL-Writing-Review-${taskName}-${date}.pdf`);
    } catch (err: any) {
      setError('PDF 생성 중 오류가 발생했어요: ' + (err?.message || ''));
    } finally {
      setIsExportingPdf(false);
    }
  };

  // ── Tone Meter (이메일 전용 실시간 격식 게이지) ──
  // 2026 토플 공식: Professor 수신 시 격식 표현 필수, Peer 수신 시 반격식
  const toneScore = useMemo(() => {
    if (writingType !== 'email') return null;
    const lower = rewrittenText.toLowerCase();
    // 캐주얼 표현 (Professor 수신 시 감점 대상)
    const casual = (lower.match(/\b(hey|thanks|gonna|wanna|ok|cool|stuff|yeah|hi there|i want|can you|asap)\b/g) || []).length;
    // 격식 표현 (Professor 수신 시 요구)
    const formal = (lower.match(/\b(dear|sincerely|regards|would (highly )?appreciate|kindly|respectfully|yours truly|i was wondering if)\b/g) || []).length;
    const total = casual + formal;
    if (total === 0) return 50; // 중립
    return Math.round((formal / total) * 100);
  }, [rewrittenText, writingType]);

  // ── 실시간 지시문/제시문 오버랩 분석 (e-rater 시뮬레이션) ──
  // 학생이 입력할 때마다 5-gram 오버랩을 다시 계산해서 Dual Word Counter와
  // Overlap Visualizer에 실시간으로 반영. 채점 클릭 전에도 학생이 자기 답안의
  // 복사 위험을 눈으로 확인할 수 있게 한다.
  const liveOverlap = useMemo(
    () => detectPromptOverlap(rewrittenText, writingType, questionData),
    [rewrittenText, writingType, questionData],
  );

  // ── e-rater 유효 단어 수 자동 페널티 임계값 ──
  // 스펙: Email <70, Discussion <90 미만이면 Task Achievement 자동 감점.
  // (min 단어수 80/100 은 UI 경고 기준, 아래 임계값은 실제 페널티 기준)
  const EFFECTIVE_WORD_FLOOR = writingType === 'email' ? 70 : 90;
  const isEffectiveUnder = liveOverlap.effectiveWordCount < EFFECTIVE_WORD_FLOOR
    && rewrittenText.trim().split(/\s+/).filter(Boolean).length >= 30; // 아주 짧은 초안일 때는 경고 안 함

  // ── 분량 기준 위반 감지 (UI 경고용) ──
  // 2026 TOEFL Writing 루브릭: 단어 수 초과는 감점 사유가 아니므로 '위반'으로 분류하지 않는다.
  // 최소 단어 수 미달만 실제 감점 위험(under)으로 표시하며, 상한 초과는 UI에 별도 표시하지 않는다.
  // 초과 텍스트도 다른 답안과 완전히 동일한 기준으로 채점된다.
  const wordCountViolation = useMemo(() => {
    const wc = rewrittenText.trim().split(/\s+/).filter(Boolean).length;
    const rule = WORD_COUNT_RULE[writingType];
    if (wc < rule.min) return { status: 'under' as const, diff: rule.min - wc, rule };
    return null;
  }, [rewrittenText, writingType]);

  // ── Semantic Highlight 적용된 원본 텍스트 ──
  const highlightedOriginal = useMemo(() => {
    if (!semanticHighlights.length) return null;
    const segments: Array<{ text: string; color: string | null }> = [];
    let remaining = studentText;
    while (remaining.length > 0) {
      let bestMatch: { text: string; color: string } | null = null;
      let bestIdx = Infinity;
      for (const hl of semanticHighlights) {
        const idx = remaining.indexOf(hl.text);
        if (idx !== -1 && idx < bestIdx) {
          bestIdx = idx;
          bestMatch = { text: hl.text, color: hl.color };
        }
      }
      if (!bestMatch) {
        segments.push({ text: remaining, color: null });
        break;
      }
      if (bestIdx > 0) segments.push({ text: remaining.slice(0, bestIdx), color: null });
      segments.push({ text: bestMatch.text, color: bestMatch.color });
      remaining = remaining.slice(bestIdx + bestMatch.text.length);
    }
    return segments;
  }, [semanticHighlights, studentText]);

  const diffSegments = useMemo(() => {
    if (!analysis?.upgradedText) return [];
    return renderInlineDiff(rewrittenText, analysis.upgradedText);
  }, [analysis, rewrittenText]);

  // Before/After 변경 블록 — 카드 목록으로 읽기 쉽게 표시
  const changeBlocks = useMemo(() => extractChangeBlocks(diffSegments), [diffSegments]);

  // Tone Meter 상태 분류
  const toneLabel = toneScore !== null
    ? toneScore >= 70 ? 'Formal' : toneScore >= 40 ? 'Neutral' : 'Casual'
    : null;
  const toneColor = toneScore !== null
    ? toneScore >= 70 ? 'text-green-600 dark:text-green-400'
      : toneScore >= 40 ? 'text-yellow-600 dark:text-yellow-400'
      : 'text-red-600 dark:text-red-400'
    : '';

  return (
    <div className="fixed inset-0 z-[80] bg-white dark:bg-gray-900 flex flex-col">
      {/* ── 헤더 ── */}
      <div className="bg-[#1e6b73] text-white px-4 py-3 flex items-center justify-between shadow-lg">
        <div className="flex items-center gap-2">
          <GraduationCap className="w-5 h-5" />
          <h2 className="font-bold text-base md:text-lg">
            Writing AI 튜터 — {writingType === 'email' ? 'Email' : 'Academic Discussion'}
          </h2>
        </div>
        <div className="flex items-center gap-2">
          {analysis && (
            <button
              onClick={handleExportTemplate}
              className="flex items-center gap-1 bg-white/20 hover:bg-white/30 px-3 py-1.5 rounded-lg text-xs font-medium transition-colors"
            >
              <Download className="w-3.5 h-3.5" />
              <span className="hidden md:inline">첨삭 리포트</span>
            </button>
          )}
          {onClose && (
            <button onClick={onClose} className="p-1.5 hover:bg-white/20 rounded-lg transition-colors">
              <X className="w-5 h-5" />
            </button>
          )}
        </div>
      </div>

      {/* ── 모바일 탭 ── */}
      <div className="md:hidden flex border-b border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-800">
        {(['original', 'rewrite', 'score'] as const).map(tab => (
          <button
            key={tab}
            onClick={() => setMobileView(tab)}
            className={`flex-1 py-2 text-xs font-medium transition-colors ${
              mobileView === tab
                ? 'text-[#1e6b73] border-b-2 border-[#1e6b73] bg-white dark:bg-gray-900'
                : 'text-gray-500 dark:text-gray-400'
            }`}
          >
            {tab === 'original' ? '원본' : tab === 'rewrite' ? '수정' : '점수'}
          </button>
        ))}
      </div>

      {/* ── 본문 (좌우 분할 / 모바일 탭) ── */}
      <div className="flex-1 overflow-hidden flex flex-col md:flex-row">
        {/* 좌측: 학생 원본 (Semantic Color Coding + 인라인 Diff) */}
        <div className={`flex-1 overflow-auto p-4 md:p-6 bg-gray-50 dark:bg-gray-800 border-r border-gray-200 dark:border-gray-700 ${mobileView !== 'original' ? 'hidden md:block' : ''}`}>
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-sm font-bold text-gray-700 dark:text-gray-200 flex items-center gap-1.5">
              <GraduationCap className="w-4 h-4" /> 학생 원본
              {semanticHighlights.length > 0 && (
                <span className="text-xs font-normal text-gray-500 ml-1">(Semantic Highlight 적용됨)</span>
              )}
            </h3>
            <span className="text-xs text-gray-400">{studentText.trim().split(/\s+/).filter(Boolean).length} 단어</span>
          </div>

          {/* Semantic Color Coding 범례 */}
          {semanticHighlights.length > 0 && (
            <div className="mb-2 flex flex-wrap gap-2 text-xs">
              {COLOR_LEGEND.map(legend => (
                <span key={legend.color} className={`px-2 py-0.5 rounded ${COLOR_CLASSES[legend.color]} font-medium`}>
                  {legend.label}
                </span>
              ))}
            </div>
          )}

          {/* Overlap Visualizer 범례 — 복사 구절이 감지된 경우에만 표시 */}
          {liveOverlap.copiedWordCount > 0 && (
            <div className="mb-2 flex items-center gap-2 text-xs bg-orange-50 dark:bg-orange-900/20 border border-orange-200 dark:border-orange-800 rounded-md px-2 py-1.5">
              <AlertCircle className="w-3.5 h-3.5 text-orange-600 dark:text-orange-400 flex-shrink-0" />
              <span className="text-orange-800 dark:text-orange-200">
                <span className="underline decoration-orange-500 decoration-wavy decoration-2 font-semibold">주황 물결선</span>
                {' '}= 지시문/제시문과 유사도 높은 구절 (e-rater 채점 시 단어 수 불인정)
              </span>
            </div>
          )}

          {/* 학생 원본 — Semantic Highlight + Overlap Visualizer 적용 */}
          <div className="bg-white dark:bg-gray-900 rounded-lg p-4 border border-gray-200 dark:border-gray-700 min-h-[200px] text-sm md:text-base text-gray-800 dark:text-gray-100 whitespace-pre-wrap leading-relaxed">
            {(() => {
              const source = studentText || '(작성된 답안이 없습니다.)';
              if (!studentText) return source;

              // Overlap 시각화 — 감지된 각 문구를 원문에서 찾아 주황 물결선으로 감싸기
              const overlapPhrases = liveOverlap.matchedPhrases;
              const overlapSources = liveOverlap.sources.join(', ');
              const overlapPct = liveOverlap.copiedWordCount > 0 && studentText
                ? Math.round((liveOverlap.copiedWordCount / (studentText.trim().split(/\s+/).filter(Boolean).length || 1)) * 100)
                : 0;

              // Semantic 하이라이트가 없으면 overlap만 표시
              const segments: Array<{ text: string; kind: 'plain' | 'semantic' | 'overlap'; color?: string; tooltip?: string }> = [];
              if (highlightedOriginal) {
                highlightedOriginal.forEach(seg => {
                  segments.push({ text: seg.text, kind: seg.color ? 'semantic' : 'plain', color: seg.color || undefined });
                });
              } else {
                segments.push({ text: studentText, kind: 'plain' });
              }

              if (overlapPhrases.length === 0) {
                // overlap 없음 — 기존 렌더링
                return segments.map((seg, idx) =>
                  seg.kind === 'semantic'
                    ? <span key={idx} className={`px-1 rounded ${COLOR_CLASSES[seg.color!]}`}>{seg.text}</span>
                    : <span key={idx}>{seg.text}</span>
                );
              }

              // Overlap 구절을 각 segment 내에서 찾아 분할
              const tooltip = `이 구절은 [${overlapSources}] 와 유사도 높음 (전체 오버랩 ${overlapPct}%). e-rater 채점 시 단어 수로 인정받지 못해 감점될 수 있어요.`;
              const finalSegments: Array<{ text: string; kind: 'plain' | 'semantic' | 'overlap'; color?: string }> = [];
              segments.forEach(seg => {
                let rest = seg.text;
                const lowerRest = () => rest.toLowerCase();
                while (rest.length > 0) {
                  let bestIdx = Infinity;
                  let bestLen = 0;
                  for (const p of overlapPhrases) {
                    const idx = lowerRest().indexOf(p.toLowerCase());
                    if (idx !== -1 && idx < bestIdx) {
                      bestIdx = idx;
                      bestLen = p.length;
                    }
                  }
                  if (bestIdx === Infinity) {
                    finalSegments.push({ text: rest, kind: seg.kind, color: seg.color });
                    break;
                  }
                  if (bestIdx > 0) {
                    finalSegments.push({ text: rest.slice(0, bestIdx), kind: seg.kind, color: seg.color });
                  }
                  finalSegments.push({ text: rest.slice(bestIdx, bestIdx + bestLen), kind: 'overlap' });
                  rest = rest.slice(bestIdx + bestLen);
                }
              });

              return finalSegments.map((seg, idx) => {
                if (seg.kind === 'overlap') {
                  return (
                    <span
                      key={idx}
                      title={tooltip}
                      className="underline decoration-orange-500 decoration-wavy decoration-2 cursor-help bg-orange-50/50 dark:bg-orange-900/20 rounded-sm"
                    >{seg.text}</span>
                  );
                }
                if (seg.kind === 'semantic' && seg.color) {
                  return <span key={idx} className={`px-1 rounded ${COLOR_CLASSES[seg.color]}`}>{seg.text}</span>;
                }
                return <span key={idx}>{seg.text}</span>;
              });
            })()}
          </div>

          {/* AI 교정본 — 교정된 전체 텍스트 + 변경 포인트 카드 (일반 영어 첨삭 형식) */}
          {analysis?.upgradedText && (
            <div className="mt-4 space-y-3">
              {/* 교정된 전체 텍스트 — 변경된 부분만 초록 하이라이트, 깔끔하게 읽기 가능 */}
              <div>
                <h4 className="text-xs font-bold text-gray-500 dark:text-gray-400 mb-2 flex items-center gap-1">
                  <Wand2 className="w-3.5 h-3.5" /> AI 교정본
                  <span className="font-normal text-gray-400">(초록 = 수정/추가된 표현)</span>
                </h4>
                <div className="bg-white dark:bg-gray-900 rounded-lg p-4 border border-gray-200 dark:border-gray-700 text-sm leading-7">
                  {diffSegments.map((seg, idx) => {
                    if (seg.type === 'delete') return null; // 삭제된 부분은 아래 변경 포인트에서 확인
                    if (seg.type === 'add') {
                      return (
                        <mark key={idx} className="bg-green-100 dark:bg-green-900/40 text-green-800 dark:text-green-300 px-0.5 rounded font-medium">
                          {seg.text}
                        </mark>
                      );
                    }
                    return <span key={idx} className="text-gray-800 dark:text-gray-100">{seg.text}</span>;
                  })}
                </div>
              </div>

              {/* 변경 포인트 — Before → After 카드 목록 */}
              {changeBlocks.length > 0 && (
                <div>
                  <h4 className="text-xs font-bold text-gray-500 dark:text-gray-400 mb-2">
                    변경 포인트 ({changeBlocks.length}건)
                  </h4>
                  <div className="space-y-2">
                    {changeBlocks.map((block, idx) => (
                      <div key={idx} className="bg-white dark:bg-gray-900 rounded-lg border border-gray-200 dark:border-gray-700 p-3">
                        {block.before && (
                          <div className="text-xs text-gray-500 dark:text-gray-400">
                            <span className="font-bold text-red-500 mr-1">Before</span>
                            <span className="line-through decoration-red-400">{block.before}</span>
                          </div>
                        )}
                        <div className={`text-sm font-medium text-green-700 dark:text-green-400 ${block.before ? 'mt-1' : ''}`}>
                          <ArrowRight className="w-3 h-3 inline mr-1" />
                          {block.after || '(삭제됨)'}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        {/* 우측: Rewrite 에디터 + 분석/점수 */}
        <div className={`flex-1 overflow-auto p-4 md:p-6 bg-white dark:bg-gray-900 ${mobileView !== 'rewrite' ? 'hidden md:block' : ''}`}>
          {/* 에디터 헤더 */}
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-sm font-bold text-gray-700 dark:text-gray-200 flex items-center gap-1.5">
              <RotateCcw className="w-4 h-4" /> Rewrite (수정하기)
            </h3>
            {liveScore !== null && analysis && (
              <div className="flex items-center gap-2 text-xs">
                <span className="text-gray-400">실시간:</span>
                <span className={`font-bold px-2 py-0.5 rounded ${liveScore > analysis.rubric.overall ? 'text-green-700 bg-green-50 dark:text-green-400 dark:bg-green-900/30' : 'text-gray-600 bg-gray-100 dark:text-gray-300 dark:bg-gray-700'}`}>
                  {liveScore}/6
                </span>
                {liveScore > analysis.rubric.overall && (
                  <span className="text-green-600 text-xs">+{(liveScore - analysis.rubric.overall).toFixed(1)}점 상승</span>
                )}
              </div>
            )}
          </div>

          {/* Tone Meter (이메일 전용) */}
          {toneScore !== null && (
            <div className="mb-3 bg-gradient-to-r from-blue-50 to-indigo-50 dark:from-gray-800 dark:to-gray-700 rounded-lg p-3 border border-blue-100 dark:border-gray-600">
              <div className="flex items-center justify-between mb-1.5">
                <div className="flex items-center gap-1.5 text-xs font-bold text-gray-700 dark:text-gray-200">
                  <Gauge className="w-3.5 h-3.5" /> Tone Meter (실시간 격식)
                </div>
                <span className={`text-xs font-bold ${toneColor}`}>{toneLabel} ({toneScore})</span>
              </div>
              <div className="relative h-2.5 rounded-full bg-gradient-to-r from-red-400 via-yellow-400 to-green-400 overflow-hidden">
                <div
                  className="absolute top-1/2 -translate-y-1/2 w-1 h-4 bg-gray-800 dark:bg-white rounded-full shadow-md transition-all duration-300"
                  style={{ left: `calc(${toneScore}% - 2px)` }}
                />
              </div>
              <div className="flex justify-between text-[10px] text-gray-400 mt-1">
                <span>Casual</span>
                <span>Neutral</span>
                <span>Formal</span>
              </div>
            </div>
          )}

          <textarea
            value={rewrittenText}
            onChange={e => setRewrittenText(e.target.value)}
            placeholder="여기서 에세이를 수정하며 실시간으로 점수를 올려보세요..."
            className={`w-full h-48 md:h-64 bg-gray-50 dark:bg-gray-800 border rounded-lg p-3 md:p-4 text-sm md:text-base text-gray-800 dark:text-gray-100 leading-relaxed resize-none focus:outline-none focus:ring-2 focus:ring-[#1e6b73] dark:focus:ring-[#2d8a8c] ${
              wordCountViolation ? 'border-red-300 dark:border-red-700' : 'border-gray-300 dark:border-gray-700'
            }`}
          />

          {/* Dual Word Counter — e-rater 스펙 (총 단어 vs 유효 단어) */}
          {(() => {
            const totalWords = rewrittenText.trim().split(/\s+/).filter(Boolean).length;
            const effWords   = liveOverlap.effectiveWordCount;
            const copied     = liveOverlap.copiedWordCount;
            const overlapPct = totalWords > 0 ? Math.round((copied / totalWords) * 100) : 0;
            return (
              <div className="mt-1.5 space-y-1">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-gray-500 dark:text-gray-400">
                    분량 기준: {WORD_COUNT_RULE[writingType].desc}
                  </span>
                  <span className={`font-medium ${
                    wordCountViolation ? 'text-red-600 dark:text-red-400' : 'text-green-600 dark:text-green-400'
                  }`}>
                    총 {totalWords} 단어
                    {wordCountViolation && <span className="ml-1">(미달 -{wordCountViolation.diff})</span>}
                  </span>
                </div>

                {/* 유효 단어 카운터 — 복사분 제외 (e-rater Effective Word Count) */}
                {copied > 0 && (
                  <div className="flex items-center justify-between text-xs bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-800 rounded-md px-2 py-1">
                    <span className="text-amber-800 dark:text-amber-200 font-medium flex items-center gap-1">
                      <AlertCircle className="w-3 h-3" />
                      유효 단어 수 (복사 제외): {effWords} 단어
                    </span>
                    <span className={`font-bold ${
                      isEffectiveUnder ? 'text-red-600 dark:text-red-400' : 'text-amber-700 dark:text-amber-300'
                    }`}>
                      오버랩 {overlapPct}%
                      {isEffectiveUnder && ` · ⚠ ${EFFECTIVE_WORD_FLOOR} 미만 자동 감점 위험`}
                    </span>
                  </div>
                )}
              </div>
            );
          })()}

          {/* 액션 버튼 */}
          <div className="flex flex-wrap items-center gap-2 mt-3">
            {/* AI 모델 선택 — 분석·모범 에세이 모두 이 모델로 호출됨 */}
            <div
              role="radiogroup"
              aria-label="AI 모델 선택"
              className="inline-flex items-center rounded-lg border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 p-0.5 text-xs font-medium"
            >
              {([
                { key: 'glm', label: 'GLM' },
                { key: 'claude', label: 'Claude' },
              ] as { key: AiProvider; label: string }[]).map((opt) => {
                const active = selectedAi === opt.key;
                return (
                  <button
                    key={opt.key}
                    type="button"
                    role="radio"
                    aria-checked={active}
                    onClick={() => setSelectedAi(opt.key)}
                    disabled={isAnalyzing || isGeneratingModel}
                    className={`px-2.5 py-1 rounded-md transition-colors disabled:opacity-50 disabled:cursor-not-allowed ${
                      active
                        ? 'bg-[#1e6b73] text-white'
                        : 'text-gray-600 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-700'
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
            <button
              onClick={handleAnalyze}
              disabled={isAnalyzing || !rewrittenText.trim()}
              className="flex items-center gap-1.5 bg-[#1e6b73] hover:bg-[#155a62] text-white px-4 py-2 rounded-lg text-sm font-medium transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {isAnalyzing ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
              {isAnalyzing ? 'AI 분석 중...' : 'AI 분석'}
            </button>
            <button
              onClick={handleGenerateModel}
              disabled={isGeneratingModel || !analysis}
              className="flex items-center gap-1.5 bg-purple-600 hover:bg-purple-700 text-white px-4 py-2 rounded-lg text-sm font-medium transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {isGeneratingModel ? <Loader2 className="w-4 h-4 animate-spin" /> : <BookOpen className="w-4 h-4" />}
              모범 에세이
            </button>
          </div>

          {/* 에러 메시지 */}
          {error && (
            <div className="mt-3 bg-red-50 dark:bg-red-900/30 border border-red-200 dark:border-red-800 text-red-700 dark:text-red-400 rounded-lg p-3 text-sm flex items-start gap-2">
              <AlertCircle className="w-4 h-4 flex-shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          {/* 점수표 + 루브릭 */}
          {analysis && (
            <div className="mt-4 space-y-3">
              {/* 점수표 — 차원별 (Explainable AI) */}
              <div className="bg-gradient-to-br from-blue-50 to-indigo-50 dark:from-gray-800 dark:to-gray-700 rounded-xl p-4 border border-blue-100 dark:border-gray-600">
                <div className="flex items-center justify-between mb-3">
                  <h4 className="text-sm font-bold text-gray-700 dark:text-gray-200 flex items-center gap-1.5">
                    <GraduationCap className="w-4 h-4" /> 점수표 (6점 만점)
                  </h4>
                  <div className="flex items-baseline gap-1">
                    <span className="text-2xl font-bold text-[#1e6b73]">{analysis.rubric.overall}</span>
                    <span className="text-xs text-gray-400">/6</span>
                  </div>
                </div>
                <div className="space-y-2">
                  {getDimensionsFor(writingType).map(key => {
                    const dim = analysis.rubric.dimensions[key];
                    const meta = DIMENSION_META[key];
                    const score = dim?.score ?? 0;
                    // priority별 배지 색상
                    const priorityBadge = meta.priority === '최우선' || meta.priority === '고득점 열쇠'
                      ? 'bg-red-100 text-red-700 dark:bg-red-900/40 dark:text-red-300'
                      : meta.priority === '핵심'
                        ? 'bg-blue-100 text-blue-700 dark:bg-blue-900/40 dark:text-blue-300'
                        : 'bg-gray-100 text-gray-600 dark:bg-gray-700 dark:text-gray-300';
                    return (
                      <div key={key} className="bg-white/60 dark:bg-gray-900/40 rounded-lg px-3 py-2">
                        <div className="flex items-center justify-between mb-1">
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <span className="text-xs font-bold text-gray-700 dark:text-gray-200">{meta.label}</span>
                              <span className={`text-[9px] px-1.5 py-0.5 rounded-full font-medium ${priorityBadge}`}>{meta.priority}</span>
                            </div>
                            <div className="text-[10px] text-gray-400 mt-0.5">{meta.desc}</div>
                          </div>
                          <div className="flex items-center gap-1.5 ml-2">
                            <div className="w-14 h-1.5 bg-gray-200 dark:bg-gray-600 rounded-full overflow-hidden">
                              <div className="h-full bg-[#1e6b73] rounded-full transition-all" style={{ width: `${(score / 6) * 100}%` }} />
                            </div>
                            <span className="font-bold text-xs text-gray-700 dark:text-gray-200 w-7 text-right">{score}/6</span>
                          </div>
                        </div>
                        {dim?.feedback && (
                          <p className="text-xs text-gray-600 dark:text-gray-300 leading-relaxed mt-1 pl-2 border-l-2 border-[#1e6b73]/30">
                            {dim.feedback}
                          </p>
                        )}
                      </div>
                    );
                  })}
                </div>
                {analysis.rubric.overallFeedback && (
                  <p className="mt-3 text-xs text-gray-700 dark:text-gray-200 leading-relaxed bg-white/60 dark:bg-gray-900/40 rounded p-2 border-l-2 border-[#1e6b73]">
                    <span className="font-bold text-[#1e6b73] dark:text-[#5ab9c0]">종합: </span>
                    {analysis.rubric.overallFeedback}
                  </p>
                )}
              </div>

              {/* 문법 교정 목록 (단일 목록) */}
              <div className="bg-white dark:bg-gray-800 rounded-xl p-3 border border-gray-200 dark:border-gray-700">
                <h4 className="text-sm font-bold text-gray-700 dark:text-gray-200 mb-2 flex items-center gap-1.5">
                  <CheckCircle2 className="w-4 h-4 text-green-500" /> 문법 교정 ({analysis.grammarCorrections.length}건)
                </h4>
                <div className="space-y-2">
                  {analysis.grammarCorrections.length === 0 && (
                    <p className="text-xs text-gray-400 text-center py-3">문법 오류가 감지되지 않았어요.</p>
                  )}
                  {analysis.grammarCorrections.map((c, idx) => (
                    <div
                      key={idx}
                      className="border border-gray-200 dark:border-gray-700 rounded-lg p-2.5 hover:border-[#1e6b73] dark:hover:border-[#2d8a8c] transition-colors"
                    >
                      <div className="text-xs">
                        <span className="text-red-600 dark:text-red-400 line-through">{c.original}</span>
                        <ArrowRight className="w-3 h-3 inline mx-1 text-gray-400" />
                        <span className="text-green-700 dark:text-green-400 font-medium">{c.corrected}</span>
                      </div>
                      <div className="mt-1.5 text-xs text-gray-600 dark:text-gray-300 bg-gray-50 dark:bg-gray-900/50 p-2 rounded">
                        <span className="font-bold text-[#1e6b73] dark:text-[#5ab9c0]">규칙: </span>{c.rule}
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* AI 원클릭 문장 업그레이드 (2026 트렌드 킬러 기능) */}
              {upgradeSuggestions.length > 0 && (
                <div className="bg-gradient-to-br from-purple-50 to-pink-50 dark:from-purple-900/20 dark:to-pink-900/20 rounded-xl p-3 border border-purple-200 dark:border-purple-800">
                  <h4 className="text-sm font-bold text-purple-700 dark:text-purple-400 mb-2 flex items-center gap-1.5">
                    <Wand2 className="w-4 h-4" /> AI 문장 업그레이드 제안 ({upgradeSuggestions.length}건)
                  </h4>
                  <p className="text-xs text-purple-600 dark:text-purple-400 mb-2 italic">
                    문법적으로 틀리지 않았지만 유치한 문장을 Band 6.0 수준으로 업그레이드합니다. 카드를 클릭하면 상세 이유를 볼 수 있어요.
                  </p>
                  <div className="space-y-2">
                    {upgradeSuggestions.map((u, idx) => (
                      <div
                        key={idx}
                        onClick={() => setActiveUpgradeIdx(activeUpgradeIdx === idx ? null : idx)}
                        className={`bg-white dark:bg-gray-900 rounded-lg p-2.5 border cursor-pointer transition-all ${
                          activeUpgradeIdx === idx
                            ? 'border-purple-400 dark:border-purple-600 shadow-sm'
                            : 'border-purple-100 dark:border-gray-700 hover:border-purple-300'
                        }`}
                      >
                        <div className="text-xs">
                          <div className="text-gray-700 dark:text-gray-300">
                            <span className="text-xs font-bold text-gray-500">원문: </span>
                            <span className="line-through text-gray-500">{u.original}</span>
                          </div>
                          <div className="mt-1 text-purple-700 dark:text-purple-400 font-medium">
                            <ArrowRight className="w-3 h-3 inline mr-1" />
                            {u.upgraded}
                          </div>
                        </div>
                        {activeUpgradeIdx === idx && (
                          <div className="mt-2 text-xs text-purple-700 dark:text-purple-300 bg-purple-50 dark:bg-purple-900/30 p-2 rounded border-l-2 border-purple-400">
                            <span className="font-bold">업그레이드 이유: </span>{u.reason}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* 모범 에세이 */}
              {showModelEssay && analysis.modelEssay.content && (
                <div className="bg-purple-50 dark:bg-purple-900/20 rounded-xl p-3 border border-purple-200 dark:border-purple-800">
                  <h4 className="text-sm font-bold text-purple-700 dark:text-purple-400 mb-2 flex items-center gap-1.5">
                    <BookOpen className="w-4 h-4" /> AI 모범 에세이 (6점 만점 기준)
                  </h4>
                  <p className="text-xs text-purple-600 dark:text-purple-400 mb-2 italic">{analysis.modelEssay.rationale}</p>
                  <div className="bg-white dark:bg-gray-900 rounded p-3 text-sm text-gray-800 dark:text-gray-100 leading-relaxed whitespace-pre-wrap border border-purple-100 dark:border-gray-700">
                    {analysis.modelEssay.content}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* ── 첨삭 리포트 내보내기 모달 ── */}
      {exportText && analysis && (
        <div className="fixed inset-0 z-[90] bg-black/50 flex items-center justify-center p-4" onClick={() => setExportText(null)}>
          <div className="bg-white dark:bg-gray-800 rounded-xl max-w-2xl w-full max-h-[85vh] overflow-hidden flex flex-col" onClick={e => e.stopPropagation()}>
            <div className="px-4 py-3 border-b border-gray-200 dark:border-gray-700 flex items-center justify-between">
              <h3 className="font-bold text-gray-800 dark:text-gray-100 flex items-center gap-1.5">
                <FileText className="w-4 h-4" /> 첨삭 리포트
              </h3>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => {
                    navigator.clipboard.writeText(exportText);
                    alert('복사되었습니다!');
                  }}
                  className="flex items-center gap-1 text-xs bg-[#1e6b73] text-white px-2 py-1 rounded hover:bg-[#155a62] transition-colors"
                >
                  <Copy className="w-3 h-3" /> 복사
                </button>
                <button
                  onClick={handleExportPdf}
                  disabled={isExportingPdf}
                  className="flex items-center gap-1 text-xs bg-red-600 text-white px-2 py-1 rounded hover:bg-red-700 transition-colors disabled:opacity-60"
                >
                  {isExportingPdf ? <Loader2 className="w-3 h-3 animate-spin" /> : <Download className="w-3 h-3" />}
                  PDF 다운로드
                </button>
                <button onClick={() => setExportText(null)} className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-200">
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* ── PDF 스타일 컨트롤 (글 두께 / 글자 색) ── */}
            <div className="px-4 py-2.5 border-b border-gray-200 dark:border-gray-700 flex flex-wrap items-center gap-x-4 gap-y-2 bg-gray-50 dark:bg-gray-900/40">
              <div className="flex items-center gap-1.5">
                <Palette className="w-3.5 h-3.5 text-gray-500" />
                <span className="text-[11px] font-semibold text-gray-600 dark:text-gray-300">글 두께</span>
                {([['얇게', 300], ['보통', 400], ['굵게', 700]] as const).map(([lbl, w]) => (
                  <button
                    key={w}
                    onClick={() => setPdfFontWeight(w)}
                    className={`px-2 py-0.5 text-[11px] rounded transition-colors ${
                      pdfFontWeight === w
                        ? 'bg-[#1e6b73] text-white'
                        : 'bg-gray-200 dark:bg-gray-700 text-gray-600 dark:text-gray-300 hover:bg-gray-300 dark:hover:bg-gray-600'
                    }`}
                    style={{ fontWeight: w }}
                  >
                    {lbl}
                  </button>
                ))}
              </div>
              <div className="flex items-center gap-1.5">
                <span className="text-[11px] font-semibold text-gray-600 dark:text-gray-300">글자 색</span>
                {['#1f2937', '#1e6b73', '#1e3a8a', '#7c2d12', '#be185d', '#4b5563'].map(c => (
                  <button
                    key={c}
                    onClick={() => setPdfTextColor(c)}
                    className={`w-5 h-5 rounded-full border-2 transition-all ${pdfTextColor === c ? 'border-gray-400 scale-110' : 'border-transparent'}`}
                    style={{ backgroundColor: c }}
                    title={c}
                  />
                ))}
              </div>
            </div>

            <pre className="flex-1 overflow-auto p-4 text-xs text-gray-700 dark:text-gray-300 whitespace-pre-wrap font-mono">{exportText}</pre>
          </div>
        </div>
      )}

      {/* ── PDF 캡처용 숨김 영역 (오프스크린) ──
          html2canvas가 이 노드를 캡처 → jsPDF로 변환. 브라우저 폰트로 한국어 렌더링.
          사용자가 선택한 글 두께/색깔이 본문 텍스트에 그대로 반영됨. */}
      {exportText && analysis && (
        <div
          ref={pdfExportRef}
          style={{ position: 'absolute', left: '-99999px', top: 0, width: 800, background: '#ffffff' }}
          aria-hidden
        >
          <PdfReportContent
            analysis={analysis}
            writingType={writingType}
            rewrittenText={rewrittenText}
            upgradeSuggestions={upgradeSuggestions}
            recipientType={inferRecipientType(questionData)}
            fontWeight={pdfFontWeight}
            textColor={pdfTextColor}
          />
        </div>
      )}
    </div>
  );
}

// ── PDF 본문 콘텐츠 컴포넌트 (html2canvas 캡처 대상) ──────────────────────────
// 인라인 스타일로 렌더링 — Tailwind 클래스가 html2canvas에서 누락되는 것을 방지
function PdfReportContent({
  analysis,
  writingType,
  rewrittenText,
  upgradeSuggestions,
  recipientType,
  fontWeight,
  textColor,
}: {
  analysis: AnalysisResult;
  writingType: WritingType;
  rewrittenText: string;
  upgradeSuggestions: UpgradeSuggestion[];
  recipientType: RecipientType;
  fontWeight: number;
  textColor: string;
}) {
  const dims = getDimensionsFor(writingType);
  const taskName = writingType === 'email' ? 'Write an Email' : 'Academic Discussion';
  const date = new Date().toLocaleDateString('ko-KR');
  const accent = '#1e6b73';

  const sectionTitle: CSSProperties = {
    fontSize: 16, fontWeight: 700, color: accent,
    borderBottom: `2px solid ${accent}`, paddingBottom: 4, marginBottom: 8, marginTop: 18,
  };
  const body: CSSProperties = {
    fontWeight, color: textColor, fontSize: 12, lineHeight: 1.7, whiteSpace: 'pre-wrap',
  };

  return (
    <div style={{ padding: 32, fontFamily: "'Malgun Gothic','Apple SD Gothic Neo','Noto Sans KR',sans-serif", background: '#fff' }}>
      {/* 헤더 */}
      <div style={{ textAlign: 'center', borderBottom: `3px solid ${accent}`, paddingBottom: 12, marginBottom: 16 }}>
        <div style={{ fontSize: 22, fontWeight: 700, color: accent }}>TOEFL Writing Review Report</div>
        <div style={{ fontSize: 13, color: '#6b7280', marginTop: 4 }}>{taskName} · 발행일 {date}</div>
        <div style={{ fontSize: 11, color: '#9ca3af', marginTop: 2 }}>(2026년 개편 토플 국제표준 6점 만점)</div>
      </div>

      {/* 종합 점수 */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 8 }}>
        <span style={{ fontSize: 14, fontWeight: 700, color: '#374151' }}>종합 점수</span>
        <span style={{ fontSize: 28, fontWeight: 700, color: accent }}>{analysis.rubric.overall}</span>
        <span style={{ fontSize: 16, color: '#9ca3af' }}>/ 6.0</span>
      </div>
      <div style={body}>{analysis.rubric.overallFeedback}</div>

      {/* 차원별 점수 */}
      <div style={sectionTitle}>차원별 점수 (Explainable AI)</div>
      {dims.map(d => {
        const score = analysis.rubric.dimensions[d];
        const meta = DIMENSION_META[d];
        const s = score?.score;
        return (
          <div key={d} style={{ marginBottom: 10 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
              <span style={{ fontSize: 13, fontWeight: 700, color: '#374151' }}>{meta.label}</span>
              <span style={{ fontSize: 13, fontWeight: 700, color: s != null && s >= 4.5 ? '#059669' : s != null && s < 3 ? '#dc2626' : accent }}>
                {s != null ? `${s} / 6` : '-'}
              </span>
            </div>
            <div style={{ fontSize: 10, color: '#9ca3af', marginBottom: 2 }}>{meta.desc} · [{meta.priority}]</div>
            <div style={body}>{score?.feedback || '(피드백 없음)'}</div>
          </div>
        );
      })}

      {/* 수신자 정보 (Email만) */}
      {writingType === 'email' && (
        <>
          <div style={sectionTitle}>수신자 정보 (이 문제 기준)</div>
          <div style={body}>추론된 수신자: {recipientLabel(recipientType)} — 이 관계에 맞는 격식(register)으로 평가됨.</div>
        </>
      )}

      {/* 문법 교정 */}
      <div style={sectionTitle}>문법 교정 ({analysis.grammarCorrections.length}건)</div>
      {analysis.grammarCorrections.length === 0 ? (
        <div style={body}>감지된 문법 오류 없음</div>
      ) : (
        analysis.grammarCorrections.map((c, i) => (
          <div key={i} style={{ marginBottom: 8 }}>
            <div style={{ fontSize: 12, color: '#dc2626' }}>{i + 1}. 원본: {c.original}</div>
            <div style={{ fontSize: 12, color: '#059669' }}>　 교정: {c.corrected}</div>
            <div style={body}>　 규칙: {c.rule}</div>
          </div>
        ))
      )}

      {/* 문장 업그레이드 */}
      {upgradeSuggestions.length > 0 && (
        <>
          <div style={sectionTitle}>AI 문장 업그레이드 제안 ({upgradeSuggestions.length}건)</div>
          {upgradeSuggestions.map((u, i) => (
            <div key={i} style={{ marginBottom: 8 }}>
              <div style={{ fontSize: 12, color: '#9ca3af' }}>{i + 1}. 원본: {u.original}</div>
              <div style={{ fontSize: 12, color: accent }}>　 업그레이드: {u.upgraded}</div>
              <div style={body}>　 이유: {u.reason}</div>
            </div>
          ))}
        </>
      )}

      {/* 모범 에세이 */}
      {analysis.modelEssay.content && (
        <>
          <div style={sectionTitle}>AI 모범 에세이 (6점 만점 기준)</div>
          <div style={{ ...body, borderLeft: `3px solid ${accent}`, paddingLeft: 10 }}>{analysis.modelEssay.content}</div>
        </>
      )}

      {/* 학생 원본 */}
      <div style={sectionTitle}>학생 원본</div>
      <div style={{ ...body, borderLeft: '3px solid #d1d5db', paddingLeft: 10 }}>{rewrittenText}</div>

      {/* 업그레이드 버전 */}
      <div style={sectionTitle}>업그레이드 버전</div>
      <div style={{ ...body, borderLeft: `3px solid ${accent}`, paddingLeft: 10 }}>{analysis.upgradedText}</div>
    </div>
  );
}

// ── 헬퍼: 문제 데이터 → 컨텍스트 문자열 ──────────────────────────────────────
function buildTaskContext(writingType: WritingType, questionData: any): string {
  if (!questionData) return writingType === 'email' ? 'Write an Email task' : 'Academic Discussion task';
  const q = { ...questionData };
  // 노이즈 키 제거
  ['imageUrl', 'audioUrl', 'id', 'introImageUrl', 'introAudioUrl'].forEach(k => delete q[k]);

  if (writingType === 'email') {
    return [
      `[Task: Write an Email]`,
      `Scenario: ${q.emailScenario || ''}`,
      `Instruction: ${q.emailInstruction || ''}`,
      `Bullets (Required Points): ${Array.isArray(q.emailBullets) ? q.emailBullets.join(' / ') : ''}`,
      `To: ${q.emailTo || ''}`,
      `Subject: ${q.emailSubject || ''}`,
    ].filter(Boolean).join('\n');
  }

  // discussion
  return [
    `[Task: Academic Discussion]`,
    `Professor: ${q.professorName || ''}`,
    `Professor Message: ${q.professorMessage || q.questionText || ''}`,
    `Student 1 (${q.student1Name || 'Andrew'}): ${q.student1Message || ''}`,
    `Student 2 (${q.student2Name || 'Claire'}): ${q.student2Message || ''}`,
  ].filter(Boolean).join('\n');
}
