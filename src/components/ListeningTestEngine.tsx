import React, { useState, useEffect, useRef } from 'react';
import { ImageWithFallback } from './figma/ImageWithFallback';
import { RadioOption } from './RadioOption';
import { MobileQuestionNav } from './MobileQuestionNav';
import { VolumeControl, useVolumeControl } from './VolumeControl';
import { createCachedAudio, stopAllAudio } from '../utils/mediaCache';
import { speakHighQuality, stopAllSpeech } from '../utils/cloudTts';
import { setNarrationSet } from '../utils/narration';
import { isModule2Question } from '../utils/readingQuestionUtils';
import { hideMobileBrowserChrome, isMobileViewport } from '../utils/fullscreen';

interface ListeningTestEngineProps {
  sectionData: any; // result of getCurrentSectionData('Listening')
  module: 1 | 2;
  onModuleEnd: () => void;
  onExitBack: () => void;
  onHome: () => void;
  testBankType: string;
  handleTabChange: (tab: any) => void;
  currentTest: any;
  /** Optional legacy screen key for progress restore (e.g. 'q5', 'm2q3') */
  initialLegacyKey?: string;
  /** Called when visible segment changes, with a legacy-compatible key. */
  onSegmentChange?: (legacyKey: any) => void;
  /** Review 모드에서는 인트로/문제 오디오·TTS 자동재생을 하지 않는다 —
   *  dictation 패널 자막과 오디오가 어긋나는 문제 해결(사용자가 수동 재생). */
  isReviewMode?: boolean;
  /** 섹션 · 모듈 안내를 건너뛰고 첫 녹음(문제)부터 시작한다 — 전문훈련용 */
  skipIntro?: boolean;
}

const sortByNumber = (a: any, b: any) => {
  const na = typeof a.questionNumber === 'number' ? a.questionNumber : parseInt(String(a.questionNumber)) || 0;
  const nb = typeof b.questionNumber === 'number' ? b.questionNumber : parseInt(String(b.questionNumber)) || 0;
  return na - nb;
};

// ============================================================================
// getGroupIntroData — questionType별 그룹 인트로 데이터
// ============================================================================
type GroupCategory = 'conversation' | 'announcement' | 'lecture';

/** 지문 공유형 문항(대화/안내방송/강의) 판별 — 인트로에서 지문 오디오를 재생하고
 *  문항 화면에서는 재생 버튼을 숨긴다. CSV 업로드 등으로 유형명이 조금 달라도
 *  ('Academic Talks', 'Conversation 1' 등) 같은 그룹으로 인식한다.
 *  Listen and Response/Choose a Response는 문항마다 개별 오디오라 제외. */
function getGroupCategory(questionType: string): GroupCategory | null {
  const t = (questionType || '').toLowerCase();
  if (/listen\s*and\s*response|choose\s*a\s*response/.test(t)) return null;
  if (t.includes('conversation')) return 'conversation';
  if (t.includes('announcement')) return 'announcement';
  if (t.includes('lecture') || t.includes('talk')) return 'lecture';
  return null;
}

function getGroupIntroData(category: GroupCategory): { title: string } {
  switch (category) {
    case 'conversation':
      return { title: 'Listen to a conversation.' };
    case 'announcement':
      return { title: 'Listen to an announcement in a classroom.' };
    case 'lecture':
      return { title: 'Listen to an academic lecture.' };
  }
}

/** 문제 화면 사진 틀 — 모바일 220 / 태블릿 300 / PC 380 정사각 */
const LISTENING_IMAGE_FRAME = 'w-[220px] h-[220px] md:w-[300px] md:h-[300px] lg:w-[380px] lg:h-[380px]';
/** 대화·공지·강의 인트로 사진 틀 — 문제 화면보다 약간 크게: 모바일 260 / 태블릿 340 / PC 440 */
const LISTENING_INTRO_IMAGE_FRAME = 'w-[260px] h-[260px] md:w-[340px] md:h-[340px] lg:w-[440px] lg:h-[440px]';

/** 문항 화면에서 오디오 재생 중 여부 (전역) — 재생 중에는 자동 다음 이동 금지 */
let listeningAudioActive = false;

/**
 * Flexible, data-driven Listening test engine. Mirrors TPO 2's structure:
 *   Section Intro → Module Intro → Questions → Module 2 Intro → Questions
 *
 * - 리스닝 섹션 소개 페이지 (Module 1 시작 시만, TTS 안내)
 * - Module 안내 페이지
 * - QuestionScreen은 TPO 2의 레이아웃 사용 (이미지 크기, 간격 등)
 * - 실전문제는 정답 선택해야 Next 버튼 활성화
 */
export function ListeningTestEngine({
  sectionData,
  module,
  onModuleEnd,
  onExitBack,
  onHome,
  testBankType,
  handleTabChange,
  currentTest,
  initialLegacyKey,
  onSegmentChange,
  isReviewMode = false,
  skipIntro = false,
}: ListeningTestEngineProps) {
  // 안내 음성은 TPO 마다 다른 목소리 (화면의 음성 재생 effect 보다 먼저 정해져야 해서 렌더 중에 설정)
  setNarrationSet(testBankType === 'tpo' ? currentTest?.tpoNumber : null);

  // 모바일 URL바·하단 툴바 숨김 유지 — 섹션 진입 및 재마운트 시마다 재적용.
  useEffect(() => {
    if (isMobileViewport()) hideMobileBrowserChrome();
  }, []);

  const allQuestions: any[] = sectionData?.questions || [];
  const moduleQuestions = allQuestions
    .filter(q => {
      const isM2 = isModule2Question(q);
      return module === 2 ? isM2 : !isM2;
    })
    .sort(sortByNumber);

  // 세그먼트 배열: 섹션 소개 + Module 안내 + (그룹 인트로 + 질문) 반복
  type Segment =
    | { kind: 'section-intro'; legacyKey: string }
    | { kind: 'module-intro'; legacyKey: string }
    | { kind: 'group-intro'; title: string; imageUrl: string; audioUrl?: string; questionType: string; legacyKey: string }
    | { kind: 'question'; question: any; suppressAudio?: boolean; fallbackImageUrl?: string; legacyKey: string };

  const segments: Segment[] = [];

  // 리스닝 섹션 소개 페이지 (Module 1 시작 시만)
  if (module === 1 && !skipIntro) {
    segments.push({ kind: 'section-intro', legacyKey: 'intro' });
  }

  // Module 안내 페이지
  if (!skipIntro) segments.push({ kind: 'module-intro', legacyKey: module === 2 ? 'm2-intro' : 'm1-intro' });

  // 질문 + 그룹 인트로 — 대화/안내방송/강의는 항상 "인트로(지문 오디오 재생) → 문제" 순서.
  // 문제 화면에서는 시험·리뷰 모두 재생 버튼을 숨기고 자동재생도 하지 않는다.
  // 새 지문 판정 (첫 문항 포함):
  //   - 그룹 유형이 바뀌면 새 지문
  //   - introAudioUrl 이 있으면 그 값이 현재 지문과 다를 때만 새 지문
  //   - introAudioUrl 로 시작된 지문 안에서는 문항별 audioUrl 이 달라도 같은 지문
  //     (문항마다 질문 낭독 오디오가 있어도 인트로가 반복 삽입되지 않도록)
  //   - introAudioUrl 을 쓰지 않는 예전 데이터는 audioUrl 이 바뀔 때 새 지문
  let groupCategory: GroupCategory | null = null;
  let groupAudioUrl = '';
  let groupUsesIntroAudio = false;
  let groupImageUrl = '';
  let questionIdx = 0;
  moduleQuestions.forEach((q) => {
    const category = getGroupCategory(q?.questionType || '');
    const introAudio: string = (q?.introAudioUrl || '').trim();
    const plainAudio: string = (q?.audioUrl || '').trim();
    let isNewPassage = false;
    if (category) {
      if (category !== groupCategory) isNewPassage = true;
      else if (introAudio) isNewPassage = introAudio !== groupAudioUrl;
      else if (plainAudio && !groupUsesIntroAudio) isNewPassage = plainAudio !== groupAudioUrl;
    }
    if (isNewPassage && category) {
      groupAudioUrl = introAudio || plainAudio;
      groupUsesIntroAudio = !!introAudio;
      groupImageUrl = q?.introImageUrl || q?.imageUrl || '';
      segments.push({
        kind: 'group-intro',
        title: getGroupIntroData(category).title,
        imageUrl: groupImageUrl,
        audioUrl: groupAudioUrl,
        questionType: q?.questionType || '',
        legacyKey: `group-intro-${questionIdx}`,
      });
    }
    groupCategory = category;
    if (!category) {
      groupAudioUrl = '';
      groupUsesIntroAudio = false;
      groupImageUrl = '';
    }
    segments.push({
      kind: 'question',
      question: q,
      suppressAudio: !!category,
      // 그룹 문항에 사진이 없으면 인트로 사진을 그대로 써서 틀이 흔들리지 않게 한다
      fallbackImageUrl: category ? groupImageUrl : undefined,
      legacyKey: module === 2 ? `m2q${questionIdx + 1}` : `q${questionIdx + 1}`,
    });
    questionIdx++;
  });

  // 빈 상태 — CMS 데이터 없음
  if (moduleQuestions.length === 0) {
    return (
      <div className="fixed inset-0 bg-white z-50 flex flex-col items-center justify-center gap-4 px-6 text-center">
        <p className="text-lg font-semibold text-gray-700">
          이 섹션에는 아직 업로드된 문제가 없습니다.
        </p>
        <p className="text-sm text-gray-500">CMS에서 문제를 업로드한 뒤 다시 시도해주세요.</p>
        <button
          onClick={onExitBack}
          className="mt-2 bg-[#1e6b73] text-white rounded-lg px-5 py-2 font-medium hover:bg-[#155158]"
        >
          돌아가기
        </button>
      </div>
    );
  }

  // Legacy key → segment index 매핑 (진행 복원용)
  const resolveLegacyKey = (key: string | undefined): number => {
    if (!key) return 0;
    if (key === 'intro' || key === 'm1-intro' || key === 'm2-intro') return 0;
    // group-intro-{n} 형식 — 해당 인트로 위치로 이동
    if (key.startsWith('group-intro-')) {
      for (let i = 0; i < segments.length; i++) {
        if (segments[i].kind === 'group-intro' && segments[i].legacyKey === key) return i;
      }
      return 0;
    }
    const prefix = module === 2 ? 'm2q' : 'q';
    const match = key.match(new RegExp(`^${prefix}(\\d+)$`, 'i'));
    if (match) {
      const targetIdx = parseInt(match[1]) - 1;
      // 질문 세그먼트 중에서 targetIdx와 일치하는 것 찾기
      let qCount = 0;
      for (let i = 0; i < segments.length; i++) {
        if (segments[i].kind === 'question') {
          if (qCount === targetIdx) return i;
          qCount++;
        }
      }
    }
    return 0;
  };

  const [segmentIndex, setSegmentIndex] = useState(() => resolveLegacyKey(initialLegacyKey));

  useEffect(() => {
    if (onSegmentChange && segments[segmentIndex]) {
      onSegmentChange(segments[segmentIndex].legacyKey);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [segmentIndex]);

  const totalQuestions = moduleQuestions.length;
  const goNext = () => {
    stopAllAudio(); // 이전 세그먼트 오디오 정지
    stopAllSpeech(); // 이전 세그먼트 TTS 정지 (리뷰 모드 잔여 음성 방지)
    if (segmentIndex + 1 < segments.length) setSegmentIndex(segmentIndex + 1);
    else onModuleEnd();
  };
  const goBack = () => {
    stopAllAudio(); // 이전 세그먼트 오디오 정지
    stopAllSpeech(); // 이전 세그먼트 TTS 정지
    if (segmentIndex > 0) setSegmentIndex(segmentIndex - 1);
    else onExitBack();
  };

  // 정답(라디오) 선택 시 3초 뒤 자동 다음 문제 — 실제 TOEFL 리스닝 흐름 (리뷰 포함)
  // 현재 문제 화면 내부의 라디오에만 반응하도록 범위 제한
  // 오디오 재생 중에는 다음으로 자동 이동하지 않음 (재생 종료 후 3초 카운트 유지)
  const flowRef = useRef<HTMLDivElement>(null);
  const autoNextTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => {
    const onChange = (e: Event) => {
      const t = e.target as HTMLInputElement | null;
      if (!t || t.type !== 'radio') return;
      if (!flowRef.current?.contains(t)) return;
      if (autoNextTimer.current) clearTimeout(autoNextTimer.current);
      autoNextTimer.current = setTimeout(() => {
        if (listeningAudioActive) return; // 재생 중이면 자동 이동 보류
        goNext();
      }, 3000);
    };
    document.addEventListener('change', onChange, true);
    return () => {
      document.removeEventListener('change', onChange, true);
      if (autoNextTimer.current) clearTimeout(autoNextTimer.current);
    };
  }, [segmentIndex]);

  const current = segments[segmentIndex];

  // 현재 질문의 표시 번호 계산 (질문 세그먼트만 카운트)
  let displayQNum = 0;
  for (let i = 0; i <= segmentIndex; i++) {
    if (segments[i].kind === 'question') displayQNum++;
  }

  // 답변 저장 키 — 섹션 전체 기준 전역 번호 (M2는 M1 문제 수만큼 오프셋)
  // module 로컬 번호를 쓰면 M2 답변이 M1 답변(1~15)을 덮어써 채점이 깨짐
  const m1QuestionCount = allQuestions.filter(q => !isModule2Question(q)).length;
  const globalAnswerKey = (module === 2 ? m1QuestionCount : 0) + displayQNum;

  // Section Intro 페이지 (리스닝 섹션 소개)
  if (current.kind === 'section-intro') {
    return (
      <ListeningSectionIntro
        onHome={onHome}
        onBack={onExitBack}
        onNext={goNext}
        isReviewMode={isReviewMode}
      />
    );
  }

  // Module Intro 페이지
  if (current.kind === 'module-intro') {
    return (
      <ModuleIntroScreen
        module={module}
        onHome={onHome}
        onBack={goBack}
        onNext={goNext}
      />
    );
  }

  // Group Intro 페이지 (conversation, announcement, academic lecture 등)
  if (current.kind === 'group-intro') {
    return (
      <GroupIntroScreen
        title={current.title}
        imageUrl={current.imageUrl}
        audioUrl={current.audioUrl}
        onHome={onHome}
        onBack={goBack}
        onNext={goNext}
        isReviewMode={isReviewMode}
      />
    );
  }

  // Question 페이지
  const question = current.question;
  return (
    <div ref={flowRef} className="contents">
      <ListeningQuestionScreen
        key={current.legacyKey}
        question={question}
        qNum={displayQNum}
        answerKey={globalAnswerKey}
        totalQuestions={totalQuestions}
        onHome={onHome}
        onBack={goBack}
        onNext={goNext}
        isReviewMode={isReviewMode}
        suppressAudio={current.suppressAudio}
        fallbackImageUrl={current.fallbackImageUrl}
      />
    </div>
  );
}

// ============================================================================
// useSpeechEffect — TTS 안내 음성 재생 (ListeningM1Screens와 동일)
// ============================================================================
function useSpeechEffect(text: string, skip: boolean = false) {
  useEffect(() => {
    if (skip) { stopAllSpeech(); return; }
    if (!text || !text.trim()) return;
    stopAllSpeech();
    speakHighQuality(text);
    return () => { stopAllSpeech(); };
  }, [text, skip]);
}

// ============================================================================
// ListeningSectionIntro — 리스닝 섹션 소개 페이지 (TTS 안내 포함)
// ListeningM1Screens의 IntroScreen과 동일한 내용
// ============================================================================
function ListeningSectionIntro({
  onHome,
  onBack,
  onNext,
  isReviewMode = false,
}: {
  onHome: () => void;
  onBack: () => void;
  onNext: () => void;
  isReviewMode?: boolean;
}) {
  useSpeechEffect(
    'Listening. In the listening section, you will answer questions to demonstrate how well you understand spoken English. There are three types of tasks: Listen and Choose a Response, Conversations, and Lectures. You will not be able to return to previous questions.',
    isReviewMode,
  );

  return (
    <div className="fixed inset-0 bg-gray-50 z-50 flex flex-col">
      {/* Header */}
      <div className="bg-[#1e6b73] h-16 flex items-center justify-between px-4 sm:px-8 shadow-lg">
        <div className="flex items-center">
          <div
            className="text-white text-lg sm:text-2xl font-['Inter',_sans-serif] font-bold tracking-wide cursor-pointer hover:opacity-80 transition-opacity flex items-center gap-1.5"
            onClick={onHome}
           title="홈으로 이동" role="button" aria-label="홈으로 이동"><svg className="w-4 h-4 md:w-5 md:h-5 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M3 11.5L12 4l9 7.5"/><path d="M5.5 10.5V20h13v-9.5"/><path d="M10 20v-5.5h4V20"/></svg><span>*toefl ibt</span></div>
        </div>
        <div className="flex items-center gap-2 sm:gap-3">
          <button
            className="flex items-center gap-2 bg-[#0A6068] border border-white rounded-lg px-3 sm:px-5 py-2 hover:bg-[#084d52] transition-colors"
            onClick={onBack}
          >
            <svg className="w-4 h-4" viewBox="0 0 24 24" fill="white">
              <path d="M15.41 7.41L14 6l-6 6 6 6 1.41-1.41L10.83 12z" />
            </svg>
            <span className="hidden sm:inline text-white font-['Inter',_sans-serif] font-semibold text-xs md:text-base">Back</span>
          </button>
          <button
            className="flex items-center gap-2 bg-white border-2 border-[#0A6068] rounded-lg px-3 sm:px-5 py-2 hover:bg-gray-100 transition-colors"
            onClick={() => { stopAllSpeech(); onNext(); }}
          >
            <span className="text-[#0A6068] font-['Inter',_sans-serif] font-semibold text-sm sm:text-base">Next</span>
            <svg className="w-4 h-4" viewBox="0 0 24 24" fill="#0A6068">
              <path d="M8.59 16.59L10 18l6-6-6-6-1.41 1.41L13.17 12z" />
            </svg>
          </button>
        </div>
      </div>

      {/* Navigation tabs */}
      <div className="bg-white border-b border-gray-300">
        <div className="px-4 sm:px-8 py-3">
          <div className="text-gray-700 font-['Inter',_sans-serif] font-bold border-b-2 border-[#1e6b73] pb-2 inline-block">
            Listening
          </div>
        </div>
      </div>

      {/* Main content */}
      <div className="flex-1 flex items-center justify-center p-4 md:p-12 overflow-auto bg-white pb-20 md:pb-12">
        <div className="max-w-3xl mx-auto text-center">
          <h1 className="text-3xl md:text-4xl font-['Inter',_sans-serif] font-bold text-black mb-6 md:mb-8">Listening</h1>
          <div className="space-y-4 md:space-y-6 text-gray-700 font-['Inter',_sans-serif] leading-relaxed">
            <p className="text-base md:text-lg">
              In the listening section, you will answer questions to demonstrate how well you understand spoken English.
            </p>
            <p className="text-base md:text-lg">There are three types of tasks:</p>
            <div className="text-left max-w-md mx-auto space-y-3 text-base md:text-lg">
              <p>1. <strong>Listen and Choose a Response</strong></p>
              <p>2. <strong>Conversations</strong></p>
              <p>3. <strong>Lectures</strong></p>
            </div>
            <p className="text-base md:text-lg">You will not be able to return to previous questions.</p>
          </div>
        </div>
      </div>

      <MobileQuestionNav onBack={onBack} onHome={onHome} onNext={() => { stopAllSpeech(); onNext(); }} />
    </div>
  );
}

// ============================================================================
// GroupIntroScreen — 문제 그룹 전 인트로 (큰 이미지 + 오디오)
// conversation, announcement, academic lecture 등
// ============================================================================
function GroupIntroScreen({
  title,
  imageUrl,
  audioUrl,
  onHome,
  onBack,
  onNext,
  isReviewMode = false,
}: {
  title: string;
  imageUrl: string;
  audioUrl?: string;
  onHome: () => void;
  onBack: () => void;
  onNext: () => void;
  isReviewMode?: boolean;
}) {
  const [isPlaying, setIsPlaying] = useState(false);
  // Review 모드에서는 오디오를 자동 재생하지 않으므로 처음부터 Next 허용
  // (dictation 패널 스크립트와 배경 오디오가 겹치는 것을 방지)
  const [audioEnded, setAudioEnded] = useState(isReviewMode || !audioUrl);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  // React ref로 오디오 종료 상태 추적 (audio.ended 속성은 브라우저마다 정확하지 않음)
  const audioEndedRef = useRef(isReviewMode || !audioUrl);
  const { isOpen: isVolumeOpen, buttonRef: volumeButtonRef, toggleVolume, closeVolume } = useVolumeControl();

  const cleanupAudio = (audio: HTMLAudioElement | null) => {
    if (!audio) return;
    try {
      // 이벤트 핸들러 제거 (노이즈 없음)
      audio.onended = null;
      audio.onpause = null;
      audio.onerror = null;
      // 오디오가 이미 종료된 경우 muted/volume/pause 변경 금지 — 브라우저 클릭/팝 노이즈 원인
      // audio.ended 대신 audioEndedRef 사용 (더 정확)
      if (audioEndedRef.current) return;
      // 아직 재생 중인 경우에만 mute + pause (순서: mute 먼저 → 노이즈 차단 후 pause)
      audio.muted = true;
      audio.volume = 0;
      audio.pause();
      audio.currentTime = 0;
    } catch { /* ignore */ }
  };

  useEffect(() => {
    // Review 모드에서는 인트로 오디오·TTS를 자동 재생하지 않음 —
    // dictation 자막과 배경 인트로 오디오가 어긋나는 문제 방지.
    // 학생이 필요하면 Replay 버튼으로 수동 재생.
    if (isReviewMode) {
      audioEndedRef.current = true;
      stopAllSpeech(); // 잔여 TTS 정지 (ListeningSectionIntro 등에서 넘어온 경우)
      return;
    }
    audioEndedRef.current = !audioUrl;
    if (!audioUrl) return;
    const timer = setTimeout(async () => {
      try {
        const audio = await createCachedAudio(audioUrl);
        cleanupAudio(audioRef.current);
        audioRef.current = audio;
        audioEndedRef.current = false;  // 새 오디오 시작
        audio.play().then(() => setIsPlaying(true)).catch(() => {});
        audio.onended = () => {
          setIsPlaying(false);
          setAudioEnded(true);
          audioEndedRef.current = true;  // 종료 상태 업데이트
        };
      } catch { /* ignore */ }
    }, 500);
    return () => {
      clearTimeout(timer);
      cleanupAudio(audioRef.current);
      audioRef.current = null;
    };
  }, [audioUrl, isReviewMode]);

  // Review 모드에서는 인트로 오디오 재생 여부와 무관하게 Next 허용 —
  // 학생이 Play를 눌러 다시 듣는 도중에도 즉시 다음 문제로 건너뛸 수 있어야 함.
  const canGoNext = isReviewMode || !audioUrl || audioEnded;
  const handleNext = canGoNext ? () => {
    // Next 눌러서 다음 세그먼트로 넘어갈 때 이전 인트로 오디오 즉시 정리 — 잔여 재생 방지
    cleanupAudio(audioRef.current);
    audioRef.current = null;
    onNext();
  } : () => {};
  const handleReplay = async () => {
    if (!audioUrl || isPlaying) return;
    cleanupAudio(audioRef.current);
    try {
      const audio = await createCachedAudio(audioUrl);
      audioRef.current = audio;
      setAudioEnded(false);
      audioEndedRef.current = false;  // 리플레이 시작
      audio.play().then(() => setIsPlaying(true)).catch(() => {});
      audio.onended = () => {
        setIsPlaying(false);
        setAudioEnded(true);
        audioEndedRef.current = true;  // 종료 상태 업데이트
      };
    } catch { /* ignore */ }
  };

  return (
    <div className="fixed inset-0 bg-white z-50 flex flex-col">
      {/* Header */}
      <div className="bg-[#1e6b73] h-16 flex items-center justify-between px-4 sm:px-8 shadow-lg">
        <div className="flex items-center">
          <div
            className="text-white text-lg sm:text-2xl font-['Inter',_sans-serif] font-bold tracking-wide cursor-pointer hover:opacity-80 transition-opacity flex items-center gap-1.5"
            onClick={onHome}
           title="홈으로 이동" role="button" aria-label="홈으로 이동"><svg className="w-4 h-4 md:w-5 md:h-5 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M3 11.5L12 4l9 7.5"/><path d="M5.5 10.5V20h13v-9.5"/><path d="M10 20v-5.5h4V20"/></svg><span>*toefl ibt</span></div>
        </div>
        <div className="flex items-center gap-2 sm:gap-3">
          <button ref={volumeButtonRef} onClick={toggleVolume} className="flex items-center gap-2 sm:gap-3 bg-[#0A6068] border border-white rounded-lg px-3 sm:px-5 py-2 hover:bg-[#084d52] transition-colors">
            <span className="text-white font-['Inter',_sans-serif] font-semibold text-sm sm:text-base">Volume</span>
            <svg className="w-4 h-4 sm:w-5 sm:h-5" viewBox="0 0 24 24" fill="white">
              <path d="M3 9v6h4l5 5V4L7 9H3zm13.5 3c0-1.77-1.02-3.29-2.5-4.03v8.05c1.48-.73 2.5-2.25 2.5-4.02zM14 3.23v2.06c2.89.86 5 3.54 5 6.71s-2.11 5.85-5 6.71v2.06c4.01-.91 7-4.49 7-8.77s-2.99-7.86-7-8.77z"/>
            </svg>
          </button>
          <button
            className="flex items-center gap-2 bg-[#0A6068] border border-white rounded-lg px-3 sm:px-5 py-2 hover:bg-[#084d52] transition-colors"
            onClick={onBack}
          >
            <svg className="w-4 h-4" viewBox="0 0 24 24" fill="white">
              <path d="M15.41 7.41L14 6l-6 6 6 6 1.41-1.41L10.83 12z"/>
            </svg>
            <span className="hidden sm:inline text-white font-['Inter',_sans-serif] font-semibold text-xs md:text-base">Back</span>
          </button>
          <button
            className={`flex items-center gap-2 border-2 border-[#0A6068] rounded-lg px-3 sm:px-5 py-2 transition-colors ${canGoNext ? 'bg-white hover:bg-gray-100' : 'bg-gray-200 cursor-not-allowed'}`}
            onClick={handleNext}
            disabled={!canGoNext}
          >
            <span className="text-[#0A6068] font-['Inter',_sans-serif] font-semibold text-sm sm:text-base">Next</span>
            <svg className="w-4 h-4" viewBox="0 0 24 24" fill="#0A6068">
              <path d="M8.59 16.59L10 18l6-6-6-6-1.41 1.41L13.17 12z"/>
            </svg>
          </button>
        </div>
      </div>

      {/* Navigation tab */}
      <div className="bg-white border-b border-gray-300">
        <div className="px-4 sm:px-8 py-3">
          <div className="text-gray-700 font-['Inter',_sans-serif] font-bold border-b-2 border-[#1e6b73] pb-2 inline-block">
            Listening
          </div>
        </div>
      </div>

      {/* Main content — 오디오 + 이미지 */}
      <div className="flex-1 flex flex-col p-4 md:p-8 overflow-auto bg-white border border-black">
        {/* 모바일에서는 공지 제목이 두 줄이 되므로 두 줄 높이를 확보해 세 인트로 배치를 맞춤 */}
        <h1 className="text-2xl md:text-3xl font-['Inter',_sans-serif] font-bold text-gray-800 mb-4 text-center mt-4 min-h-[4rem] md:min-h-0 flex items-center justify-center">
          {title}
        </h1>
        {/* 제목 바로 아래 Play Audio → 사진. 대화·공지·강의 인트로 모두 같은 배치 */}
        <div className="flex flex-col items-center gap-5">
          {/* 오디오 재생 버튼 — 오디오가 없어도 자리는 유지해 사진 위치가 같게 */}
          <div className={`flex justify-center ${audioUrl ? '' : 'invisible'}`} aria-hidden={!audioUrl}>
            <button
              onClick={handleReplay}
              disabled={isPlaying || !audioUrl}
              className={`flex items-center gap-3 px-8 py-3 rounded-full font-semibold text-base transition-all shadow-sm ${
                isPlaying
                  ? 'bg-[#0d9488] text-white cursor-not-allowed'
                  : 'bg-[#f0f0f0] text-[#1e293b] hover:bg-[#e2e8f0]'
              }`}
            >
              <span style={{fontSize: '0px', width: 0, height: 0, borderStyle: 'solid', borderWidth: '7px 0 7px 12px', borderColor: `transparent transparent transparent ${isPlaying ? 'white' : '#1e293b'}`, display: 'inline-block'}} />
              <span>{isPlaying ? 'Playing...' : 'Play Audio'}</span>
            </button>
          </div>

          {/* 이미지 */}
          {imageUrl && (
            <div className={`${LISTENING_INTRO_IMAGE_FRAME} shrink-0 flex items-center justify-center`}>
              <img src={imageUrl} alt={title} className="w-full h-full object-contain" />
            </div>
          )}
        </div>
      </div>

      <VolumeControl isOpen={isVolumeOpen} onClose={closeVolume} buttonRef={volumeButtonRef} />
      <MobileQuestionNav onBack={onBack} onHome={onHome} onNext={handleNext} />
    </div>
  );
}

// ============================================================================
// ModuleIntroScreen — TPO 2 스타일 (TTS 안내 + 안내 텍스트)
// ============================================================================
function ModuleIntroScreen({
  module,
  onHome,
  onBack,
  onNext,
}: {
  module: 1 | 2;
  onHome: () => void;
  onBack: () => void;
  onNext: () => void;
}) {
  const isM2 = module === 2;
  // ModuleIntroScreen 자체는 TTS를 사용하지 않지만, 이전 세그먼트(SectionIntro 등)에서
  // 재생 중인 TTS가 있을 수 있으므로 마운트 시 정지
  useEffect(() => { stopAllSpeech(); }, []);
  return (
    <div className="fixed inset-0 bg-gray-50 z-50 flex flex-col">
      {/* Header */}
      <div className="bg-[#1e6b73] h-16 flex items-center justify-between px-4 sm:px-8 shadow-lg">
        <div className="flex items-center">
          <div
            className="text-white text-lg sm:text-2xl font-['Inter',_sans-serif] font-bold tracking-wide cursor-pointer hover:opacity-80 transition-opacity flex items-center gap-1.5"
            onClick={onHome}
           title="홈으로 이동" role="button" aria-label="홈으로 이동"><svg className="w-4 h-4 md:w-5 md:h-5 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M3 11.5L12 4l9 7.5"/><path d="M5.5 10.5V20h13v-9.5"/><path d="M10 20v-5.5h4V20"/></svg><span>*toefl ibt</span></div>
        </div>
        <div className="flex items-center gap-2 sm:gap-3">
          <button
            className="flex items-center gap-2 bg-[#0A6068] border border-white rounded-lg px-3 sm:px-5 py-2 hover:bg-[#084d52] transition-colors"
            onClick={onBack}
          >
            <svg className="w-4 h-4" viewBox="0 0 24 24" fill="white">
              <path d="M15.41 7.41L14 6l-6 6 6 6 1.41-1.41L10.83 12z" />
            </svg>
            <span className="hidden sm:inline text-white font-['Inter',_sans-serif] font-semibold text-xs md:text-base">Back</span>
          </button>
          <button
            className="flex items-center gap-2 bg-white border-2 border-[#0A6068] rounded-lg px-3 sm:px-5 py-2 hover:bg-gray-100 transition-colors"
            onClick={() => { stopAllSpeech(); onNext(); }}
          >
            <span className="text-[#0A6068] font-['Inter',_sans-serif] font-semibold text-sm sm:text-base">Next</span>
            <svg className="w-4 h-4" viewBox="0 0 24 24" fill="#0A6068">
              <path d="M8.59 16.59L10 18l6-6-6-6-1.41 1.41L13.17 12z" />
            </svg>
          </button>
        </div>
      </div>

      {/* Navigation tabs */}
      <div className="bg-white border-b border-gray-300">
        <div className="px-4 sm:px-8 py-3">
          <div className="text-gray-700 font-['Inter',_sans-serif] font-bold border-b-2 border-[#1e6b73] pb-2 inline-block">
            Listening
          </div>
        </div>
      </div>

      {/* Main content */}
      <div className="flex-1 flex items-center justify-center p-4 md:p-12 overflow-auto bg-white pb-20 md:pb-12">
        <div className="max-w-3xl mx-auto text-center">
          <h1 className="text-3xl md:text-4xl font-['Inter',_sans-serif] font-bold text-black mb-6 md:mb-8">
            Module {module}
          </h1>
          <div className="space-y-4 md:space-y-6 text-gray-700 font-['Inter',_sans-serif] leading-relaxed">
            <p className="text-base md:text-lg">
              You can use <strong>Next</strong> to move to the next question.
            </p>
            <p className="text-base md:text-lg">
              {isM2
                ? 'In an actual test, the clock will show you how much time you have to complete each question.'
                : 'The first task is Listen and Choose a Response. In this task, you will listen to a sentence or question. You will then read four sentences and choose the option that is the best response.'
              }
            </p>
          </div>
        </div>
      </div>

      <MobileQuestionNav onBack={onBack} onHome={onHome} onNext={() => { stopAllSpeech(); onNext(); }} />
    </div>
  );
}

// ============================================================================
// ListeningQuestionScreen — TPO 2 QuestionScreen 레이아웃 (이미지 크기, 간격 등)
// ============================================================================
interface ListeningQuestionScreenProps {
  question: any;
  qNum: number;
  /** 답변 저장 키 (섹션 전체 전역 번호) — 생략 시 qNum 사용 */
  answerKey?: number;
  totalQuestions: number;
  onHome: () => void;
  onBack: () => void;
  onNext: () => void;
  /** Review 모드에서는 문제 오디오 자동 재생 안 함 (dictation 자막 정확도 우선) */
  isReviewMode?: boolean;
  /** 지문 공유형 그룹 문항 — 인트로에서 오디오를 이미 재생했으므로
   *  시험·리뷰 모두 재생 버튼을 숨기고 자동재생도 하지 않음 */
  suppressAudio?: boolean;
  /** 문항에 사진이 없을 때 쓸 그룹 인트로 사진 */
  fallbackImageUrl?: string;
}

function ListeningQuestionScreen({
  question,
  qNum,
  answerKey,
  totalQuestions,
  onHome,
  onBack,
  onNext,
  isReviewMode = false,
  suppressAudio = false,
  fallbackImageUrl,
}: ListeningQuestionScreenProps) {
  // 이전에 선택한 답이 있으면 복원 (Back → Next 로 돌아와도 클릭 상태 유지).
  // 저장 키는 answerKey(전역 슬롯) 우선, 없으면 qNum.
  const storageKey = answerKey ?? qNum;
  const readSavedAnswer = (): string | null => {
    if (typeof window === 'undefined') return null;
    return (window as any).__moduleAnswers?.[storageKey] ?? null;
  };
  const [selectedAnswer, setSelectedAnswer] = useState<string | null>(readSavedAnswer);
  const [showMustAnswer, setShowMustAnswer] = useState(false);
  const [isPlaying, setIsPlaying] = useState(false);
  const { isOpen: isVolumeOpen, buttonRef: volumeButtonRef, toggleVolume, closeVolume } = useVolumeControl();

  // 문제(qNum/answerKey) 가 바뀌면 해당 문제의 저장된 답을 다시 복원.
  useEffect(() => {
    setSelectedAnswer(readSavedAnswer());
    setShowMustAnswer(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [qNum, answerKey]);

  const options: string[] = (question?.options && question.options.length > 0) ? question.options : [];
  const audioUrl: string = question?.audioUrl || '';
  const imageUrl: string = question?.imageUrl || fallbackImageUrl || '';
  const showPlayButton = !!audioUrl && !suppressAudio;
  // Q1-8 (Listen and Response 유형)은 녹음 스크립트를 노출하지 않고
  // 헤더에 "Choose the best response." 만 표시.
  const rawQuestionType: string = (question?.questionType || '').toString();
  const isListenAndResponse = /listen\s*and\s*response/i.test(rawQuestionType);
  const questionText: string = isListenAndResponse
    ? 'Choose the best response.'
    : (question?.questionText || 'Choose the best response.');

  // 옵션에서 A./B./C./D. 접두사 제거 (실제 시험 형식 - 접두사 없이 옵션 내용만 표시)
  const formatOptionLabel = (option: string, _index: number): string => {
    return option.replace(/^[A-D]\.\s*/, '');
  };

  // 오디오 자동 재생
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const audioPlayedRef = useRef(false);
  // React ref로 오디오 종료 상태 추적 (audio.ended 속성은 브라우저마다 정확하지 않음)
  const audioEndedRef = useRef(false);

  // 오디오 정리 헬퍼 — 잔여 노이즈/틱 소리 방지
  // 오디오가 이미 종료된 경우 muted/volume/pause 변경 금지 (브라우저 클릭/팝 노이즈 원인)
  const cleanupAudio = (audio: HTMLAudioElement | null) => {
    if (!audio) return;
    try {
      // 이벤트 핸들러 제거 (노이즈 없음)
      audio.onended = null;
      audio.onpause = null;
      audio.onerror = null;
      // 오디오가 이미 종료된 경우 muted/volume/pause 변경 금지
      // audio.ended 대신 audioEndedRef 사용 (더 정확)
      if (audioEndedRef.current) return;
      // 아직 재생 중인 경우에만 mute + pause (순서: mute 먼저 → 노이즈 차단 후 pause)
      audio.muted = true;
      audio.volume = 0;
      audio.pause();
      audio.currentTime = 0;
    } catch { /* ignore */ }
  };

  useEffect(() => {
    audioPlayedRef.current = false;
    audioEndedRef.current = false;  // 새 오디오 시작 시 리셋
    // Review 모드에서는 문제 오디오·TTS 자동 재생 스킵 —
    // dictation 패널의 자막/재생 컨트롤과 겹치지 않도록.
    if (isReviewMode) {
      stopAllSpeech(); // 잔여 TTS 정지 (이전 세그먼트에서 넘어온 경우)
      listeningAudioActive = false;
      return;
    }
    // 그룹 지문 문항 — 인트로에서 이미 지문 오디오를 재생했으므로 여기서는 재생하지 않음
    if (suppressAudio) {
      listeningAudioActive = false;
      return;
    }
    if (audioUrl && !audioPlayedRef.current) {
      audioPlayedRef.current = true;
      const timer = setTimeout(async () => {
        try {
          const audio = await createCachedAudio(audioUrl);
          cleanupAudio(audioRef.current);
          audioRef.current = audio;
          audioEndedRef.current = false;  // 새 오디오 시작
          audio.play().then(() => setIsPlaying(true)).catch(() => {});
          audio.onended = () => {
            setIsPlaying(false);
            audioEndedRef.current = true;  // 종료 상태 업데이트
          };
        } catch { /* ignore */ }
      }, 1000);
      return () => {
        clearTimeout(timer);
        cleanupAudio(audioRef.current);
        audioRef.current = null;
      };
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [audioUrl, qNum, isReviewMode, suppressAudio]);

  // 재생 중 플래그 — 엔진의 자동 다음 이동(정답 후 3초)이 재생을 방해하지 않도록
  useEffect(() => {
    listeningAudioActive = isPlaying;
    return () => { listeningAudioActive = false; };
  }, [isPlaying]);

  const handlePlayAudio = async () => {
    if (!audioUrl || isPlaying) return;
    cleanupAudio(audioRef.current);
    try {
      const audio = await createCachedAudio(audioUrl);
      audioRef.current = audio;
      audioEndedRef.current = false;  // 재생 시작
      audio.play().then(() => setIsPlaying(true)).catch(() => {});
      audio.onended = () => {
        setIsPlaying(false);
        audioEndedRef.current = true;  // 종료 상태 업데이트
      };
    } catch { /* ignore */ }
  };

  const recordListeningAnswer = (option: string) => {
    setSelectedAnswer(option);
    if (typeof window !== 'undefined') {
      (window as any).__moduleAnswers = {
        ...((window as any).__moduleAnswers || {}),
        [answerKey ?? qNum]: option,
      };
    }
  };

  // 정답 선택해야 Next 가능 + 오디오 재생 중에는 Next 불가
  const handleNext = () => {
    if (isPlaying) return;
    if (!selectedAnswer) {
      setShowMustAnswer(true);
      return;
    }
    onNext();
  };

  return (
    <div className="fixed inset-0 bg-gray-50 z-50 flex flex-col">
      {/* Header */}
      <div className="bg-[#1e6b73] h-16 flex items-center justify-between px-4 sm:px-8 shadow-lg">
        <div className="flex items-center">
          <div
            className="text-white text-lg sm:text-2xl font-['Inter',_sans-serif] font-bold tracking-wide cursor-pointer hover:opacity-80 transition-opacity flex items-center gap-1.5"
            onClick={onHome}
           title="홈으로 이동" role="button" aria-label="홈으로 이동"><svg className="w-4 h-4 md:w-5 md:h-5 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M3 11.5L12 4l9 7.5"/><path d="M5.5 10.5V20h13v-9.5"/><path d="M10 20v-5.5h4V20"/></svg><span>*toefl ibt</span></div>
        </div>
        <div className="flex items-center gap-2 sm:gap-3">
          {/* Volume Button */}
          <button ref={volumeButtonRef} onClick={toggleVolume} className="flex items-center gap-2 sm:gap-3 bg-[#0A6068] border border-white rounded-lg px-3 sm:px-5 py-2 hover:bg-[#084d52] transition-colors">
            <span className="text-white font-['Inter',_sans-serif] font-semibold text-sm sm:text-base">Volume</span>
            <svg className="w-4 h-4 sm:w-5 sm:h-5" viewBox="0 0 24 24" fill="white">
              <path d="M3 9v6h4l5 5V4L7 9H3zm13.5 3c0-1.77-1.02-3.29-2.5-4.03v8.05c1.48-.73 2.5-2.25 2.5-4.02zM14 3.23v2.06c2.89.86 5 3.54 5 6.71s-2.11 5.85-5 6.71v2.06c4.01-.91 7-4.49 7-8.77s-2.99-7.86-7-8.77z"/>
            </svg>
          </button>

          {/* Back Button */}
          <button
            className="flex items-center gap-2 bg-[#0A6068] border border-white rounded-lg px-3 sm:px-5 py-2 hover:bg-[#084d52] transition-colors"
            onClick={onBack}
          >
            <svg className="w-4 h-4" viewBox="0 0 24 24" fill="white">
              <path d="M15.41 7.41L14 6l-6 6 6 6 1.41-1.41L10.83 12z"/>
            </svg>
            <span className="hidden sm:inline text-white font-['Inter',_sans-serif] font-semibold text-xs md:text-base">Back</span>
          </button>

          {/* Next Button — 오디오 재생 중에는 비활성화 */}
          <button
            className={`flex items-center gap-2 border-2 border-[#0A6068] rounded-lg px-3 sm:px-5 py-2 transition-colors ${isPlaying ? 'bg-gray-200 cursor-not-allowed' : 'bg-white hover:bg-gray-100'}`}
            onClick={handleNext}
            disabled={isPlaying}
          >
            <span className={`font-['Inter',_sans-serif] font-semibold text-sm sm:text-base ${isPlaying ? 'text-gray-400' : 'text-[#0A6068]'}`}>Next</span>
            <svg className="w-4 h-4" viewBox="0 0 24 24" fill={isPlaying ? '#9ca3af' : '#0A6068'}>
              <path d="M8.59 16.59L10 18l6-6-6-6-1.41 1.41L13.17 12z"/>
            </svg>
          </button>
        </div>
      </div>

      {/* Navigation tabs — 모바일에서는 'Question N of M' 옆에 작은 Play Audio 버튼 */}
      <div className="bg-white border-b border-gray-300">
        <div className="px-4 sm:px-8 py-3">
          <div className="flex items-end justify-between gap-4">
            <div className="flex gap-6 sm:gap-8 flex-1 min-w-0">
              <div className="text-gray-700 font-['Inter',_sans-serif] font-bold border-b-2 border-[#1e6b73] pb-2">
                Listening
              </div>
              <div className="text-gray-500 text-sm font-['Inter',_sans-serif] font-medium self-end pb-2 truncate">
                Question {qNum} of {totalQuestions}
              </div>
            </div>
            {/* 모바일 전용 작은 Play Audio 버튼 — 데스크탑은 본문 가운데에 큰 버튼 유지 */}
            {showPlayButton && (
              <button
                type="button"
                onClick={handlePlayAudio}
                disabled={isPlaying}
                aria-label={isPlaying ? 'Playing audio' : 'Play audio'}
                className={`md:hidden flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold self-end mb-1 transition-all shadow-sm whitespace-nowrap ${
                  isPlaying
                    ? 'bg-[#0d9488] text-white cursor-not-allowed'
                    : 'bg-[#f0f0f0] text-[#1e293b] hover:bg-[#e2e8f0] active:scale-95'
                }`}
              >
                <span style={{fontSize: '0px', width: 0, height: 0, borderStyle: 'solid', borderWidth: '5px 0 5px 8px', borderColor: `transparent transparent transparent ${isPlaying ? 'white' : '#1e293b'}`, display: 'inline-block'}} />
                <span>{isPlaying ? 'Playing' : 'Play Audio'}</span>
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Main content — TPO 2 QuestionScreen 레이아웃.
          pb: 하단 네비 바 제거 후 여유 공간만 유지 (스와이프 네비). */}
      <div className="flex-1 p-4 md:p-8 overflow-auto bg-white border border-black pb-6 md:pb-8">
        <div className="w-full">
          {/* Mobile: Image → Question → Options (Play Audio는 상단 탭 바로 이동) */}
          <div className="md:hidden flex flex-col items-center">
            {/* Image */}
            {imageUrl && (
              <div className={`${LISTENING_IMAGE_FRAME} shrink-0 flex items-center justify-center mb-6`}>
                <ImageWithFallback src={imageUrl} alt="Listening" className="w-full h-full object-contain" />
              </div>
            )}

            {/* Question */}
            <h2 className="text-lg font-['Inter',_sans-serif] font-bold text-gray-800 mb-6 text-center px-4">
              {questionText}
            </h2>

            {/* Options */}
            <div className="w-full max-w-2xl px-8">
              <div className="space-y-5">
                {options.map((option, index) => (
                  <RadioOption
                    key={index}
                    id={`lq-${qNum}-opt-${index}`}
                    name={`lq-${qNum}`}
                    value={option}
                    checked={selectedAnswer === option}
                    onChange={() => recordListeningAnswer(option)}
                    label={formatOptionLabel(option, index)}
                    labelClassName="text-lg"
                  />
                ))}
                {options.length === 0 && (
                  <p className="text-sm text-gray-400 italic text-center">옵션이 없습니다. CMS에서 옵션을 추가해주세요.</p>
                )}
              </div>
            </div>
          </div>

          {/* Desktop: 이미지 왼쪽 + 질문(오른쪽 상단) + 옵션(오른쪽) */}
          <div className="hidden md:block">
            {/* Play Audio Button - Desktop — 버튼이 없어도 줄 높이는 유지해 틀이 위로 올라가지 않게 함.
                그룹 지문 문항은 인트로에서 재생하므로 숨김 */}
            <div className={`flex justify-center mb-8 ${showPlayButton ? '' : 'invisible'}`} aria-hidden={!showPlayButton}>
                <button
                  onClick={handlePlayAudio}
                  disabled={isPlaying || !showPlayButton}
                  className={`flex items-center gap-3 px-10 py-3 rounded-full font-semibold text-base transition-all shadow-sm ${
                    isPlaying
                      ? 'bg-[#0d9488] text-white cursor-not-allowed'
                      : 'bg-[#f0f0f0] text-[#1e293b] hover:bg-[#e2e8f0]'
                  }`}
                >
                  <span style={{fontSize: '0px', width: 0, height: 0, borderStyle: 'solid', borderWidth: '7px 0 7px 12px', borderColor: `transparent transparent transparent ${isPlaying ? 'white' : '#1e293b'}`, display: 'inline-block'}} />
                  <span>{isPlaying ? 'Playing...' : 'Play Audio'}</span>
                </button>
            </div>

            {/* 이미지(왼쪽, 인트로와 같은 틀) + 질문·보기(오른쪽) — 가운데 정렬 2단 */}
            <div className="flex items-start justify-center gap-10 lg:gap-14">
              {imageUrl && (
                <div className={`${LISTENING_IMAGE_FRAME} shrink-0 flex items-center justify-center`}>
                  <img src={imageUrl} alt="Listening" className="w-full h-full object-contain" />
                </div>
              )}
              <div className={`${imageUrl ? 'flex-1 max-w-xl' : 'w-full max-w-3xl'} min-w-0 pt-2`}>
                <h2 className="text-2xl font-['Inter',_sans-serif] font-bold text-gray-800 mb-6 leading-snug">
                  {questionText}
                </h2>
                <div className="space-y-5">
                  {options.map((option, index) => (
                    <RadioOption
                      key={index}
                      id={`lq-${qNum}-opt-${index}`}
                      name={`lq-${qNum}`}
                      value={option}
                      checked={selectedAnswer === option}
                      onChange={() => recordListeningAnswer(option)}
                      label={formatOptionLabel(option, index)}
                      labelClassName="text-lg font-['Inter',_sans-serif] text-gray-900"
                    />
                  ))}
                  {options.length === 0 && (
                    <p className="text-sm text-gray-400 italic">옵션이 없습니다. CMS에서 옵션을 추가해주세요.</p>
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* Must Answer Modal — TPO 2 스타일 */}
          {showMustAnswer && (
            <div className="fixed inset-0 bg-black/50 z-[60] flex items-center justify-center p-4" style={{ animation: 'mustAnswerFadeIn 0.2s ease' }}>
              <div className="bg-white rounded-2xl shadow-2xl max-w-sm w-full p-7 sm:p-8" style={{ animation: 'mustAnswerPopIn 0.25s cubic-bezier(0.34, 1.56, 0.64, 1)' }}>
                <div className="flex flex-col items-center text-center">
                  <div className="w-14 h-14 rounded-full bg-amber-50 flex items-center justify-center mb-4">
                    <svg className="w-7 h-7 text-amber-500" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                      <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v3.75m-9.303 3.376c-.866 1.5.217 3.374 1.948 3.374h14.71c1.73 0 2.813-1.874 1.948-3.374L13.949 3.378c-.866-1.5-3.032-1.5-3.898 0L2.697 16.126ZM12 15.75h.007v.008H12v-.008Z" />
                    </svg>
                  </div>
                  <h3 className="text-xl font-bold text-gray-900 mb-2">Must Answer</h3>
                  <p className="text-[15px] text-gray-500 leading-relaxed mb-6">
                    You must enter an answer before you can leave this question.
                  </p>
                  <button
                    onClick={() => setShowMustAnswer(false)}
                    className="w-full py-3 bg-[#1e6b73] text-white font-semibold rounded-xl hover:bg-[#164f54] active:scale-[0.98] transition-all text-base shadow-sm"
                  >
                    Return to Question
                  </button>
                </div>
              </div>
              <style>{`
                @keyframes mustAnswerFadeIn { from { opacity: 0; } to { opacity: 1; } }
                @keyframes mustAnswerPopIn { from { opacity: 0; transform: scale(0.92) translateY(8px); } to { opacity: 1; transform: scale(1) translateY(0); } }
              `}</style>
            </div>
          )}
        </div>
      </div>

      <VolumeControl isOpen={isVolumeOpen} onClose={closeVolume} buttonRef={volumeButtonRef} />

      <MobileQuestionNav onBack={onBack} onHome={onHome} onNext={handleNext} />
    </div>
  );
}
