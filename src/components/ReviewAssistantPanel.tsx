import { useEffect, useMemo, useRef, useState, ReactElement, ReactNode } from 'react';
import { ClipboardList, Eye, EyeOff, FileText, Languages, Lightbulb, MessageSquareText, Mic, Pause, Play, Pin, PinOff, Repeat, Sparkles, Volume2, X, type LucideIcon } from 'lucide-react';
import AiTutorRobot, { useDraggableFab } from './AiTutorRobot.single';
import { createCachedAudioSync } from '../utils/mediaCache';

export type ReviewSection = 'Reading' | 'Listening' | 'Writing' | 'Speaking';
export type ReviewVariant = 'reading' | 'listening' | 'writing-basic' | 'writing-guided' | 'speaking-repeat' | 'speaking-interview';
export type ReviewDifficulty = '쉬움' | '보통' | '어려움';

export interface ReviewPatternTrainingRequest {
  title: string;
  questionType?: string;
  difficulty?: ReviewDifficulty;
}

interface ReviewAssistantPanelProps {
  section: ReviewSection;
  variant: ReviewVariant;
  contentKey: string;
  questionType?: string;
  currentDifficulty?: ReviewDifficulty;
  onStartTraining: (request: ReviewPatternTrainingRequest) => void;
  /** AI 튜터 패널 열기 (오른쪽 통합 아이콘 바의 AI 버튼) */
  onOpenAiTutor?: () => void;
  // CMS question data for Translation, Analysis, Key Words
  translationNote?: string;
  analysisNote?: string;
  vocabularyNote?: string;
  /** Play Audio용 — 현재 문제의 오디오 URL (리스닝/스피킹) */
  audioUrl?: string;
  /** Dictation용 — CMS 스크립트/전사본 텍스트 */
  scriptText?: string;
  /** 문장별 타임스탬프 (초 단위) — CMS에 입력되면 정확한 오디오-텍스트 싱크.
   *  없으면 글자 수 비율로 근사 (기존 동작 유지) */
  sentenceTimestamps?: { start: number; end: number }[];
  /** 아이콘 묶음 맨 위에 추가로 보여 줄 버튼들 (복습 화면의 펜 · 해설 · 분석 · 단어) */
  extraTools?: ReactNode;
  /** 재생 버튼 숨김 — 화면에 플레이어가 이미 있을 때 */
  hidePlay?: boolean;
}

interface DictationExercise {
  prompt: string;
  fullSentence: string;
  blanks: string[];
  segments: string[];
}

const TAB_CONFIG: Record<ReviewVariant, string[]> = {
  reading: [],
  listening: ['Dictation'],
  'writing-basic': [],
  'writing-guided': [],
  'speaking-repeat': ['Dictation'],
  'speaking-interview': [],
};

const PANEL_THEME: Record<ReviewSection, { accent: string; soft: string; border: string; gradient: string }> = {
  Reading: { accent: '#1d6f73', soft: '#edf7f6', border: '#b9dedd', gradient: 'linear-gradient(120deg, #134e4a 0%, #1d6f73 45%, #2dd4bf 100%)' },
  // Listening — 인디고 → 스카이 그라데이션 (모던 글래스 톤)
  Listening: { accent: '#4f46e5', soft: '#eef2ff', border: '#c7d2fe', gradient: 'linear-gradient(120deg, #312e81 0%, #4f46e5 45%, #0ea5e9 100%)' },
  Writing: { accent: '#d97706', soft: '#fff6e7', border: '#f5d7aa', gradient: 'linear-gradient(120deg, #9a3412 0%, #d97706 50%, #fbbf24 100%)' },
  Speaking: { accent: '#7c3aed', soft: '#f4efff', border: '#d9c9ff', gradient: 'linear-gradient(120deg, #4c1d95 0%, #7c3aed 50%, #ec4899 100%)' },
};

const TAB_META: Record<string, { icon: LucideIcon; title: string; description: string }> = {
  Dictation: {
    icon: Volume2,
    title: 'Dictation Training',
    description: 'Listen to the audio and fill in the blanks to review key expressions.',
  },
  Translation: {
    icon: Languages,
    title: 'Translation',
    description: 'Quickly grasp key sentences and logical flow with organized translations.',
  },
  Analysis: {
    icon: FileText,
    title: 'Question Analysis',
    description: 'Review answer criteria and approach strategies clearly and concisely.',
  },
  'Key Words': {
    icon: Sparkles,
    title: 'Key Words',
    description: 'Essential vocabulary from the current question, ready to use.',
  },
  Practice: {
    icon: ClipboardList,
    title: 'Question Practice',
    description: 'Practice real exam questions of the same type.',
  },
};

function buildDictationExercise(_variant: ReviewVariant, cmsScript?: string): DictationExercise | null {
  if (cmsScript) {
    const allLines = cmsScript.split('\n').map(l => l.trim()).filter(Boolean);
    const narratorPattern = /^Narrator\s*:/i;

    // Narrator 안내문 제외, 나머지 전체 줄 유지
    const cleanLines = allLines.filter(l => !narratorPattern.test(l) && l.trim());
    if (cleanLines.length === 0) return null;

    // 전체 스크립트를 하나의 문자열로 (fullSentence = TTS용)
    const fullScript = cleanLines.join(' ');

    // 빈칸 대상 단어 수집: 화자 레이블 첫 단어 제외, 3글자 이상 내용어
    const contentWords: { lineIdx: number; wordIdx: number; word: string }[] = [];
    cleanLines.forEach((line, lineIdx) => {
      const words = line.split(/\s+/);
      words.forEach((w, wordIdx) => {
        const isLabel = wordIdx === 0 && /^\w+:$/.test(w);
        const clean = w.replace(/[^a-zA-Z\'\-]/g, '');
        if (!isLabel && clean.length >= 3) {
          contentWords.push({ lineIdx, wordIdx, word: w });
        }
      });
    });

    // 전체 내용어 수에 비례해 빈칸 개수 결정 (최소 3, 최대 8)
    const totalBlanks = Math.min(Math.max(3, Math.floor(contentWords.length / 6)), 8);
    const step = Math.max(1, Math.floor(contentWords.length / totalBlanks));
    const selectedBlanks: typeof contentWords = [];
    for (let i = Math.floor(step / 2); i < contentWords.length && selectedBlanks.length < totalBlanks; i += step) {
      selectedBlanks.push(contentWords[i]);
    }

    const blankSet = new Set(selectedBlanks.map(b => `${b.lineIdx}-${b.wordIdx}`));
    const blanks = selectedBlanks.map(b => b.word);

    // segments 생성: 전체 스크립트를 순회하며 빈칸 위치에 segment 경계 삽입
    const segments: string[] = [];
    let currentSegment = '';
    let blankCount = 0;

    cleanLines.forEach((line, lineIdx) => {
      const words = line.split(/\s+/);
      if (lineIdx > 0) currentSegment += '\n';
      words.forEach((word, wordIdx) => {
        const key = `${lineIdx}-${wordIdx}`;
        if (blankSet.has(key) && blankCount < blanks.length) {
          segments.push(currentSegment);
          currentSegment = '';
          blankCount++;
        } else {
          if (wordIdx > 0 || (lineIdx > 0 && wordIdx === 0)) {
            // 줄 첫 단어는 앞에 공백 없이 (\n으로 이미 구분됨), 그 외엔 공백
            if (!(wordIdx === 0 && lineIdx > 0)) currentSegment += ' ';
          }
          currentSegment += word;
        }
      });
    });
    segments.push(currentSegment);

    return {
      prompt: '전체 스크립트를 보며 빈칸에 알맞은 단어를 입력하세요.',
      fullSentence: fullScript,
      blanks,
      segments,
    };
  }

  return null;
}

/** vocabularyNote에서 단어/구문의 한국어 뜻을 로컬 조회.
 *  형식: "word=meaning" 또는 "phrase=meaning" 한 줄씩.
 *  대소문자 구분 없이 정확 매칭. 없으면 null. */function lookupVocabularyNote(vocabularyNote: string | undefined, query: string): string | null {
  if (!vocabularyNote || !query) return null;
  const q = query.trim().toLowerCase();
  if (!q) return null;
  const lines = vocabularyNote.split('\n');
  for (const line of lines) {
    const [word, ...rest] = line.split('=');
    if (word && rest.length > 0) {
      if (word.trim().toLowerCase() === q) {
        return rest.join('=').trim();
      }
    }
  }
  // 부분 매칭 — "renewable energy" → "renewable" 항목이 있으면 반환
  for (const line of lines) {
    const [word, ...rest] = line.split('=');
    if (word && rest.length > 0) {
      const w = word.trim().toLowerCase();
      if (w.includes(q) || q.includes(w)) {
        return rest.join('=').trim();
      }
    }
  }
  return null;
}

/** 스크립트를 문장 단위로 분할 — 마침표/물음표/느낌표 + 줄바꿈 기준.
 *  문장별 TTS 재생·반복·클릭 이동에 사용 */
function splitIntoSentences(script: string): string[] {
  if (!script) return [];
  // Narrator: 같은 안내 줄 제거
  const lines = script.split('\n').map(l => l.trim()).filter(l => l && !/^Narrator\s*:/i.test(l));
  const joined = lines.join(' ');
  // 문장 종결 부호 기준 분할 (종결 부호를 문장에 붙여서 유지)
  const raw = joined.match(/[^.!?]+[.!?]+["']?\s*/g) || [joined];
  return raw.map(s => s.trim()).filter(s => s.length > 1);
}

function getWords(section: ReviewSection, variant: ReviewVariant) {
  if (section === 'Reading') {
    return [
      { word: 'attribute', meaning: '원인을 ~의 탓으로 돌리다' },
      { word: 'notion', meaning: '개념, 생각' },
      { word: 'subsequent', meaning: '그 다음의' },
      { word: 'crucial', meaning: '매우 중요한' },
    ];
  }

  if (variant === 'speaking-repeat') {
    return [
      { word: 'escort', meaning: '안내하다, 동행하다' },
      { word: 'entrance', meaning: '입구' },
      { word: 'schedule', meaning: '일정' },
      { word: 'proceed', meaning: '진행하다, 나아가다' },
    ];
  }

  return [
    { word: 'clarify', meaning: '명확히 하다' },
    { word: 'concern', meaning: '우려, 걱정' },
    { word: 'proposal', meaning: '제안' },
    { word: 'convincing', meaning: '설득력 있는' },
  ];
}

function getAnalysisLines(variant: ReviewVariant) {
  if (variant === 'writing-guided') {
    return [
      '문제가 요구하는 입장과 근거 수를 먼저 확인합니다.',
      '도입 1문장, 근거 2개, 마무리 1문장 구조로 빠르게 잡습니다.',
      '읽기/듣기 또는 제시문과 직접 연결되는 핵심만 남기고 군더더기를 줄입니다.',
    ];
  }

  return [
    '질문 의도와 화자의 목적을 먼저 파악합니다.',
    '답변은 결론을 먼저 말하고 이유나 예시를 뒤에 붙이는 구조가 안정적입니다.',
    '제한 시간 안에서는 새로운 아이디어보다 명확한 구조가 더 중요합니다.',
  ];
}



function getTrainingTitle(section: ReviewSection, variant: ReviewVariant) {
  if (section === 'Reading') return 'Reading 유형문제 Training';
  if (section === 'Listening') return 'Listening 유형문제 Training';
  if (variant === 'writing-guided') return 'Writing 1/2, 2/2 유형문제 Training';
  if (variant === 'writing-basic') return 'Writing 유형문제 Training';
  if (variant === 'speaking-interview') return 'Take an Interview 유형문제 Training';
  return 'Listen and Speak 유형문제 Training';
}


function getTabMeta(tab: string) {
  return TAB_META[tab] ?? {
    icon: Sparkles,
    title: tab,
    description: `${tab} 내용을 확인할 수 있습니다.`,
  };
}

export function ReviewAssistantPanel({ section, variant, contentKey, questionType, currentDifficulty, onStartTraining, onOpenAiTutor, translationNote, analysisNote, vocabularyNote, audioUrl, scriptText, sentenceTimestamps, extraTools, hidePlay }: ReviewAssistantPanelProps) {
  const tabs = TAB_CONFIG[variant];
  // AI 튜터 로봇 — 기본 위치(위젯 맨 왼쪽), 드래그로 자유 이동 가능 (위치 저장)
  const tutorFab = useDraggableFab<HTMLDivElement>();
  const [activeTab, setActiveTab] = useState<string | null>(null);
  const [dictationInputs, setDictationInputs] = useState<string[]>([]);
  const [dictationChecked, setDictationChecked] = useState(false);
  const [isPlayingAudio, setIsPlayingAudio] = useState(false);
  const [isDictationPlaying, setIsDictationPlaying] = useState(false);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  // Dictation 전용 오디오 — Play Audio(audioRef)와 분리해 서로 덮어쓰지 않도록
  const dictationAudioRef = useRef<HTMLAudioElement | null>(null);
  const dictationInputRefs = useRef<Array<HTMLInputElement | null>>([]);
  const theme = PANEL_THEME[section];

  // ── 패널 고정(pinned) — 중앙 모달 팝업으로 띄워 리뷰 화면과 동시 사용 ──
  // 핀 클릭 시 화면 중앙에 트렌디한 모달창으로 팝업, 드래그 이동 + 우하단 핸들로 크기 조절 가능
  // 모바일 대응: 화면 폭에 따라 기본 사이즈 자동 조정 (작은 화면에서는 거의 풀스크린)
  const getDefaultPanelSize = () => {
    // 기본 크기를 살짝 키움 (760×600 → 900×720) — 사용자가 받아쓰기
    // 빈칸/스크립트를 한눈에 편하게 보도록. 뷰포트 크기에 맞춰
    // 최대 92% 는 그대로 유지되므로 화면을 넘지 않음.
    // 받아쓰기 창 기본 크기 1080×820 — 뷰포트 90% 로 캡
    if (typeof window === 'undefined') return { width: 1080, height: 820 };
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    if (vw < 640) return { width: Math.min(1080, vw * 0.94), height: Math.min(820, vh * 0.88) };
    const width = Math.min(1080, Math.round(vw * 0.9));
    const height = Math.min(820, Math.round(vh * 0.9));
    return { width, height };
  };
  const [panelPinned, setPanelPinned] = useState(false);
  const [panelPos, setPanelPos] = useState({ x: 0, y: 0 });
  const [panelSize, setPanelSize] = useState(getDefaultPanelSize);
  const dragRef = useRef<{ startX: number; startY: number; origX: number; origY: number } | null>(null);
  const resizeRef = useRef<{ startX: number; startY: number; origW: number; origH: number } | null>(null);

  // ── Dictation 학습 상태 ──
  // 모드 분리: 훈련(빈칸 받아쓰기) vs 복습(풀 스크립트 + 하이라이트 싱크)
  const [dictationMode, setDictationMode] = useState<'training' | 'review'>('training');
  const [showTranslation, setShowTranslation] = useState(false); // 복습 모드 한글 번역 토글
  const [showSentences, setShowSentences] = useState(false); // 훈련 모드에서 문장별 듣기 목록 표시
  // 4단계 프레임워크 1단계(무자막 정취) 지원 — 스크립트 블러 토글
  const [scriptBlur, setScriptBlur] = useState(false);
  // 단어 뜻 툴팁 — 스크립트 단어에 마우스 오버(데스크톱)/탭(모바일) 시 뜻 표시
  const [wordTip, setWordTip] = useState<{ idx: string; word: string; meaning: string } | null>(null);
  // 문장 자동 정지 모드 — 한 문장 재생 후 자동 일시정지, "다음 문장" 버튼으로 진행 (1·2단계 집중 훈련)
  const [autoStopMode, setAutoStopMode] = useState(false);
  const [autoStopIdx, setAutoStopIdx] = useState<number | null>(null); // 자동 정지된 문장 인덱스
  // 쉐도잉 녹음 — 복습 모드에서 사용자 음성 녹음 후 원본과 비교
  const [isRecording, setIsRecording] = useState(false);
  const [recordedUrl, setRecordedUrl] = useState<string | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const recordedChunksRef = useRef<Blob[]>([]);
  const recordedAudioRef = useRef<HTMLAudioElement | null>(null);
  const [activeSentenceIdx, setActiveSentenceIdx] = useState<number | null>(null); // 현재 재생 중인 문장
  const [loopSentenceIdx, setLoopSentenceIdx] = useState<number | null>(null); // 구간 반복 대상 문장
  const [hintIndices, setHintIndices] = useState<Set<number>>(new Set()); // 첫 글자 힌트를 연 빈칸
  const [wrongAttempts, setWrongAttempts] = useState(0); // 정답 확인 후 틀린 횟수 (3회 이상 시 힌트 권유)
  const sentenceUtterRef = useRef<SpeechSynthesisUtterance | null>(null);
  const loopActiveRef = useRef(false);
  const loopSentenceIdxRef = useRef<number | null>(null); // ontimeupdate 클로저에서 최신 반복 문장 참조용
  const fullPlayActiveRef = useRef(false); // TTS 전체 듣기 순차 재생 중 여부
  const sentenceListRef = useRef<HTMLDivElement | null>(null); // 문장 목록 스크롤 컨테이너

  const dictationExercise = useMemo(() => buildDictationExercise(variant, scriptText || translationNote), [variant, scriptText, translationNote]);
  const dictationSentences = useMemo(() => splitIntoSentences(scriptText || translationNote || ''), [scriptText, translationNote]);
  // 한국어 번역 문장 분할 — translationNote를 한국어 문장 단위로 쪼개 영어 문장과 인덱스 매칭
  // (정확한 1:1 매칭이 안 될 수 있으나, 전체 번역이 있으면 문장별 표시에 활용)
  const translationSentences = useMemo(() => {
    if (!translationNote) return [];
    // 한국어 종결 부호 + 줄바꿈 기준 분할
    const raw = translationNote.match(/[^.!?。。\n]+[.!?。。]?\s*/g) || [translationNote];
    return raw.map(s => s.trim()).filter(s => s.length > 0);
  }, [translationNote]);
  // 문장 시작 비율 — CMS 오디오 전체 재생 시 하이라이트 싱크 + 문장 클릭 seek 추정용
  // sentenceTimestamps(CMS 타임스탬프)가 있으면 정확히 사용, 없으면 글자 수 비율로 근사
  // 주의: 타임스탬프 개수가 문장 수와 정확히 일치할 때만 사용 — 부분 입력 시 매칭 어긋남 방지
  const effectiveTimestamps = (sentenceTimestamps && sentenceTimestamps.length > 0 && sentenceTimestamps.length === dictationSentences.length)
    ? sentenceTimestamps
    : null;
  // ref로도 유지 — audio.ontimeupdate 클로저가 한 번 설정된 후에도 항상 최신 타임스탬프를 참조
  const effectiveTimestampsRef = useRef(effectiveTimestamps);
  effectiveTimestampsRef.current = effectiveTimestamps;
  const sentenceRatios = useMemo(() => {
    if (effectiveTimestamps) {
      const totalDuration = effectiveTimestamps[effectiveTimestamps.length - 1]?.end || 1;
      return effectiveTimestamps.map(t => (t.start || 0) / totalDuration);
    }
    const total = dictationSentences.reduce((acc, s) => acc + s.length, 0);
    let acc = 0;
    return dictationSentences.map(s => {
      const start = total > 0 ? acc / total : 0;
      acc += s.length;
      return start;
    });
  }, [dictationSentences, effectiveTimestamps]);
  const wordList = useMemo(() => getWords(section, variant), [section, variant]);
  const activeTabMeta = activeTab ? getTabMeta(activeTab) : null;

  // 단어 뜻 맵 — vocabularyNote("word=뜻")를 우선하고 기본 wordList로 보완.
  // 스크립트 단어에 마우스를 올리거나(데스크톱) 탭하면(모바일) 뜻을 표시할 때 사용.
  const wordMeaningMap = useMemo(() => {
    const map = new Map<string, string>();
    if (vocabularyNote) {
      vocabularyNote.split('\n').filter(l => l.trim()).forEach(line => {
        const eq = line.indexOf('=');
        if (eq <= 0) return;
        const w = line.slice(0, eq).trim().toLowerCase();
        const m = line.slice(eq + 1).trim();
        if (w && m && !map.has(w)) map.set(w, m);
      });
    }
    wordList.forEach(item => {
      const w = item.word.trim().toLowerCase();
      if (w && !map.has(w)) map.set(w, item.meaning);
    });
    return map;
  }, [vocabularyNote, wordList]);

  // 문장을 단어 단위로 렌더 — 단어장에 있는 단어는 점선 밑줄 + 마우스 오버/탭 시 뜻 툴팁.
  // 단어 클릭은 stopPropagation으로 문장 재생(클릭 점프)과 분리.
  const renderSentenceWithMeanings = (sentence: string, sentenceKey: string) => {
    const tokens = sentence.split(/(\s+)/);
    return tokens.map((token, i) => {
      if (!token.trim()) return <span key={i}>{token}</span>;
      const core = token.replace(/^[^a-zA-Z']+|[^a-zA-Z']+$/g, '').toLowerCase();
      const meaning = core ? wordMeaningMap.get(core) : undefined;
      if (!meaning) return <span key={i}>{token}</span>;
      const tipKey = `${sentenceKey}-${i}`;
      const open = wordTip?.idx === tipKey;
      return (
        <span
          key={i}
          className="relative inline-block cursor-help border-b border-dotted border-[#94a3b8]"
          onMouseEnter={() => setWordTip({ idx: tipKey, word: core, meaning })}
          onMouseLeave={() => setWordTip(prev => (prev?.idx === tipKey ? null : prev))}
          onClick={(e) => {
            e.stopPropagation();
            setWordTip(prev => (prev?.idx === tipKey ? null : { idx: tipKey, word: core, meaning }));
          }}
        >
          {token}
          {open && (
            <span className="absolute bottom-full left-1/2 z-30 mb-1.5 -translate-x-1/2 whitespace-nowrap rounded-lg bg-[#0f172a] px-2.5 py-1.5 text-[11px] font-semibold text-white shadow-lg">
              <span className="text-amber-300">{core}</span> {meaning}
            </span>
          )}
        </span>
      );
    });
  };

  // state + ref 동기화 — 오디오 이벤트 핸들러 클로저에서도 최신 반복 문장 참조
  const updateLoopSentence = (idx: number | null) => {
    loopSentenceIdxRef.current = idx;
    setLoopSentenceIdx(idx);
  };

  useEffect(() => {
    setActiveTab(null);
    setPanelPinned(false);
    setDictationInputs(Array((dictationExercise?.blanks.length ?? 0)).fill(''));
    setDictationChecked(false);
    setHintIndices(new Set());
    setWrongAttempts(0);
    setActiveSentenceIdx(null);
    updateLoopSentence(null);
    setShowSentences(false);
    setDictationMode('training');
    setShowTranslation(false);
    setAutoStopMode(false);
    setAutoStopIdx(null);
    setScriptBlur(false);
    setWordTip(null);
    // 녹음 중이면 정리
    if (mediaRecorderRef.current && mediaRecorderRef.current.state === 'recording') {
      mediaRecorderRef.current.stop();
    }
    if (recordedUrl) URL.revokeObjectURL(recordedUrl);
    setRecordedUrl(null);
  }, [contentKey, (dictationExercise?.blanks.length ?? 0), tabs]);

  // ── audioUrl 변경 시 기존 오디오 정리 — 문제 바뀌면 이전 오디오가 재생되지 않도록 ──
  useEffect(() => {
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current = null;
    }
    setIsPlayingAudio(false);
  }, [audioUrl, contentKey]);

  // ── 패널 드래그 (고정 모드) — 모달 헤더를 잡고 화면 내 이동 ──
  const onPanelDragStart = (e: React.MouseEvent) => {
    if (!panelPinned) return;
    dragRef.current = { startX: e.clientX, startY: e.clientY, origX: panelPos.x, origY: panelPos.y };
    e.preventDefault();
  };

  // ── 패널 리사이즈 (고정 모드) — 우하단 핸들을 드래그해 크기 조절 ──
  const onPanelResizeStart = (e: React.MouseEvent) => {
    if (!panelPinned) return;
    resizeRef.current = { startX: e.clientX, startY: e.clientY, origW: panelSize.width, origH: panelSize.height };
    e.preventDefault();
    e.stopPropagation();
  };

  useEffect(() => {
    if (!panelPinned) return;
    const onMove = (e: MouseEvent) => {
      // 드래그 이동
      if (dragRef.current) {
        const dx = e.clientX - dragRef.current.startX;
        const dy = e.clientY - dragRef.current.startY;
        setPanelPos({ x: dragRef.current.origX + dx, y: dragRef.current.origY + dy });
      }
      // 리사이즈 — 최소 480×400, 최대 뷰포트의 92%
      if (resizeRef.current) {
        const dx = e.clientX - resizeRef.current.startX;
        const dy = e.clientY - resizeRef.current.startY;
        const maxW = Math.max(480, window.innerWidth * 0.92);
        const maxH = Math.max(400, window.innerHeight * 0.92);
        const newW = Math.min(Math.max(resizeRef.current.origW + dx, 480), maxW);
        const newH = Math.min(Math.max(resizeRef.current.origH + dy, 400), maxH);
        setPanelSize({ width: newW, height: newH });
      }
    };
    const onUp = () => {
      dragRef.current = null;
      resizeRef.current = null;
    };
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
    return () => { window.removeEventListener('mousemove', onMove); window.removeEventListener('mouseup', onUp); };
  }, [panelPinned]);

  // Play/Pause Audio — 낙관적 UI 업데이트로 즉시 반응. Pause 위치는 유지.
  const handlePlayAudio = () => {
    if (!audioUrl) return;

    if (isPlayingAudio) {
      audioRef.current?.pause();
      setIsPlayingAudio(false);
      return;
    }

    // 즉시 재생 상태로 전환 (버튼 UI가 지연 없이 변경)
    setIsPlayingAudio(true);
    if (audioRef.current) {
      audioRef.current.play().catch(() => setIsPlayingAudio(false));
    } else {
      const audio = createCachedAudioSync(audioUrl);
      audioRef.current = audio;
      audio.onended = () => setIsPlayingAudio(false);
      audio.onpause = () => setIsPlayingAudio(false);
      audio.play().catch(() => setIsPlayingAudio(false));
    }
  };

  // ── Dictation 전체 듣기 — CMS 오디오는 pause/resume 토글 (멈춘 지점부터 이어 재생),
  //    TTS fallback은 문장 단위 순차 재생 + 현재 문장 하이라이트, pause/resume 지원 ──
  const playDictation = () => {
    if (isDictationPlaying) {
      // 일시정지 (TTS + 오디오 모두) — 다시 누륩면 이어서 재생
      if (window.speechSynthesis?.speaking) window.speechSynthesis.pause();
      dictationAudioRef.current?.pause();
      setIsDictationPlaying(false);
      return;
    }

    if (audioUrl) {
      // CMS 실제 오디오 — 이전에 일시정지한 오디오가 있으면 이어서 재생
      if (dictationAudioRef.current && dictationAudioRef.current.paused && dictationAudioRef.current.currentTime > 0) {
        dictationAudioRef.current.play().then(() => setIsDictationPlaying(true)).catch(() => setIsDictationPlaying(false));
        return;
      }
      const audio = createCachedAudioSync(audioUrl);
      dictationAudioRef.current = audio;
      setIsDictationPlaying(true);
      setShowSentences(true); // 전체 듣기 시 문장 목록 자동 표시 (하이라이트 싱크 확인용)
      audio.play().catch(() => setIsDictationPlaying(false));
      // 재생 위치 → 현재 문장 하이라이트 싱크
      audio.ontimeupdate = () => {
        // CMS 타임스탬프가 있으면 절대 시간으로 정확 매칭 (글자 수 비율 fallback 미사용)
        const ts = effectiveTimestampsRef.current;
        if (ts && ts.length > 0) {
          const t = audio.currentTime;
          // 구간 반복 활성 시 해당 문장 구간만 반복 (타임스탬프 직접 사용)
          const loopIdx = loopSentenceIdxRef.current;
          if (loopIdx !== null && ts[loopIdx]) {
            const loopStart = ts[loopIdx].start;
            const loopEnd = ts[loopIdx].end;
            if (t >= loopEnd || t < loopStart) {
              audio.currentTime = loopStart;
            }
            setActiveSentenceIdx(loopIdx);
            return;
          }
          // 현재 시간이 어느 문장 구간에 속하는지 찾기 (start ≤ t)
          let idx = 0;
          for (let i = 0; i < ts.length; i++) {
            if (t >= ts[i].start) idx = i; else break;
          }
          setActiveSentenceIdx(idx);
          return;
        }
        // fallback: 글자 수 비율 근사 (CMS 타임스탬프 없을 때 — 기존 동작 유지)
        const duration = audio.duration || 0;
        if (!duration) return;
        const ratio = audio.currentTime / duration;
        // 구간 반복 활성 시 반복 문장 끝에 도달하면 다시 해당 문장 시작으로
        const loopIdx = loopSentenceIdxRef.current;
        if (loopIdx !== null) {
          const loopStart = sentenceRatios[loopIdx] ?? 0;
          const loopEnd = sentenceRatios[loopIdx + 1] ?? 1;
          if (ratio >= loopEnd || ratio < loopStart) {
            audio.currentTime = loopStart * duration;
            setActiveSentenceIdx(loopIdx);
            return;
          }
        }
        let idx = 0;
        for (let i = 0; i < sentenceRatios.length; i++) {
          if (sentenceRatios[i] <= ratio) idx = i; else break;
        }
        setActiveSentenceIdx(idx);
      };
      audio.onended = () => { setIsDictationPlaying(false); setActiveSentenceIdx(null); updateLoopSentence(null); };
      audio.onpause = () => setIsDictationPlaying(false);
      return;
    }

    // TTS fallback — CMS 오디오 없을 때 (일시정지 상태면 resume)
    if (!('speechSynthesis' in window)) return;
    if (window.speechSynthesis.paused) {
      window.speechSynthesis.resume();
      setIsDictationPlaying(true);
      return;
    }
    // 문장 자동 정지 모드 — 첫 문장 또는 이어서
    if (autoStopMode) {
      playAutoStop(autoStopIdx !== null ? Math.min(autoStopIdx + 1, dictationSentences.length - 1) : 0);
      return;
    }
    playAllSentences(0);
  };

  // ── TTS 전체 듣기 — 문장 단위 순차 재생 + 현재 문장 하이라이트.
  //    startIdx부터 끝까지 읽음. 문장 클릭으로 중간 점프 가능 ──
  const playAllSentences = (startIdx: number) => {
    if (!('speechSynthesis' in window) || dictationSentences.length === 0) return;
    window.speechSynthesis.cancel();
    loopActiveRef.current = false;
    updateLoopSentence(null);
    fullPlayActiveRef.current = true;
    setIsDictationPlaying(true);
    setShowSentences(true);

    const speakNext = (i: number) => {
      if (!fullPlayActiveRef.current || i >= dictationSentences.length) {
        fullPlayActiveRef.current = false;
        setIsDictationPlaying(false);
        setActiveSentenceIdx(null);
        return;
      }
      setActiveSentenceIdx(i);
      const utterance = new SpeechSynthesisUtterance(dictationSentences[i]);
      utterance.rate = 0.82;
      utterance.lang = 'en-US';
      utterance.onend = () => speakNext(i + 1);
      utterance.onerror = () => {
        fullPlayActiveRef.current = false;
        setIsDictationPlaying(false);
        setActiveSentenceIdx(null);
      };
      sentenceUtterRef.current = utterance;
      window.speechSynthesis.speak(utterance);
    };
    speakNext(startIdx);
  };

  // ── 문장 클릭 — CMS 오디오: 해당 문장 위치로 seek(추정) 후 이어서 재생,
  //    TTS 전체 재생 중: 그 문장부터 다시 순차 재생, 그 외: 그 문장만 재생 ──
  const handleSentenceClick = (idx: number) => {
    if (audioUrl) {
      // 오디오 없이 처음 클릭 → 전체 재생을 그 문장부터 시작
      if (!dictationAudioRef.current) {
        playDictation();
        return;
      }
      const audio = dictationAudioRef.current;
      const duration = audio.duration || 0;
      // CMS 타임스탬프가 있으면 직접 사용 (정확), 없으면 글자 수 비율 추정
      if (sentenceTimestamps && sentenceTimestamps[idx]) {
        audio.currentTime = sentenceTimestamps[idx].start;
      } else if (duration) {
        audio.currentTime = (sentenceRatios[idx] ?? 0) * duration;
      }
      setActiveSentenceIdx(idx);
      updateLoopSentence(null);
      audio.play().then(() => setIsDictationPlaying(true)).catch(() => {});
      return;
    }
    if (fullPlayActiveRef.current) {
      playAllSentences(idx);
      return;
    }
    playSentence(idx);
  };

  // ── 문장별 TTS 재생 — 해당 문장만 읽기. loop=true면 무한 구간 반복 ──
  const playSentence = (idx: number, loop = false) => {
    const sentence = dictationSentences[idx];
    if (!sentence) return;

    // CMS 오디오 모드 — 구간 반복 토글: ontimeupdate에서 해당 문장 구간만 반복
    if (audioUrl) {
      if (loop) {
        if (loopSentenceIdx === idx) {
          updateLoopSentence(null); // 반복 해제
          return;
        }
        updateLoopSentence(idx);
        // 오디오가 없으면 전체 재생 시작 후 반복 구간 적용
        if (!dictationAudioRef.current) { playDictation(); return; }
        const audio = dictationAudioRef.current;
        // CMS 타임스탬프가 있으면 직접 사용, 없으면 글자 수 비율
        if (sentenceTimestamps && sentenceTimestamps[idx]) {
          audio.currentTime = sentenceTimestamps[idx].start;
        } else {
          const duration = audio.duration || 0;
          if (duration) audio.currentTime = (sentenceRatios[idx] ?? 0) * duration;
        }
        setActiveSentenceIdx(idx);
        audio.play().then(() => setIsDictationPlaying(true)).catch(() => {});
        return;
      }
      handleSentenceClick(idx);
      return;
    }

    if (!('speechSynthesis' in window)) return;

    // 같은 문장 재생 중 다시 누륨 → 정지
    if (activeSentenceIdx === idx && window.speechSynthesis.speaking) {
      window.speechSynthesis.cancel();
      fullPlayActiveRef.current = false;
      loopActiveRef.current = false;
      setActiveSentenceIdx(null);
      setIsDictationPlaying(false);
      if (loop) updateLoopSentence(null);
      return;
    }

    window.speechSynthesis.cancel();
    fullPlayActiveRef.current = false; // 단일 문장 재생 시 전체 재생 모드 해제
    setIsDictationPlaying(false);
    loopActiveRef.current = loop;
    if (loop) updateLoopSentence(idx); else updateLoopSentence(null);
    setActiveSentenceIdx(idx);

    const speak = () => {
      const utterance = new SpeechSynthesisUtterance(sentence);
      utterance.rate = 0.82;
      utterance.lang = 'en-US';
      utterance.onend = () => {
        // 구간 반복 활성 시 같은 문장 다시 재생
        if (loopActiveRef.current) {
          speak();
        } else {
          setActiveSentenceIdx(null);
        }
      };
      utterance.onerror = () => { loopActiveRef.current = false; setActiveSentenceIdx(null); updateLoopSentence(null); };
      sentenceUtterRef.current = utterance;
      window.speechSynthesis.speak(utterance);
    };
    speak();
  };

  // ── 문장 자동 정지 모드 — 한 문장 재생 후 자동 일시정지, "다음 문장" 버튼으로 진행 ──
  const playAutoStop = (idx: number) => {
    if (!('speechSynthesis' in window)) return;
    const sentence = dictationSentences[idx];
    if (!sentence) return;
    window.speechSynthesis.cancel();
    fullPlayActiveRef.current = false;
    loopActiveRef.current = false;
    updateLoopSentence(null);
    setIsDictationPlaying(true);
    setActiveSentenceIdx(idx);
    setAutoStopIdx(null);
    const utterance = new SpeechSynthesisUtterance(sentence);
    utterance.rate = 0.82;
    utterance.lang = 'en-US';
    utterance.onend = () => {
      setActiveSentenceIdx(null);
      setAutoStopIdx(idx); // "다음 문장" 버튼 표시
      setIsDictationPlaying(false);
    };
    utterance.onerror = () => { setActiveSentenceIdx(null); setAutoStopIdx(null); setIsDictationPlaying(false); };
    sentenceUtterRef.current = utterance;
    window.speechSynthesis.speak(utterance);
  };

  // ── 쉐도잉 녹음 — MediaRecorder로 마이크 녹음 후 재생/삭제 ──
  const startRecording = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const recorder = new MediaRecorder(stream);
      recordedChunksRef.current = [];
      recorder.ondataavailable = (e) => {
        if (e.data.size > 0) recordedChunksRef.current.push(e.data);
      };
      recorder.onstop = () => {
        const blob = new Blob(recordedChunksRef.current, { type: 'audio/webm' });
        const url = URL.createObjectURL(blob);
        if (recordedUrl) URL.revokeObjectURL(recordedUrl);
        setRecordedUrl(url);
        stream.getTracks().forEach(t => t.stop());
      };
      mediaRecorderRef.current = recorder;
      recorder.start();
      setIsRecording(true);
    } catch {
      alert('마이크 접근 권한이 필요합니다. 브라우저 설정을 확인하세요.');
    }
  };

  const stopRecording = () => {
    if (mediaRecorderRef.current && mediaRecorderRef.current.state === 'recording') {
      mediaRecorderRef.current.stop();
    }
    setIsRecording(false);
  };

  const deleteRecording = () => {
    stopRecording();
    if (recordedUrl) URL.revokeObjectURL(recordedUrl);
    setRecordedUrl(null);
  };

  // 탭이 바뀌거나 문제가 바뀌면 TTS + 오디오 정지
  useEffect(() => {
    window.speechSynthesis?.cancel();
    fullPlayActiveRef.current = false;
    loopActiveRef.current = false;
    setIsDictationPlaying(false);
    setActiveSentenceIdx(null);
    if (dictationAudioRef.current) {
      dictationAudioRef.current.pause();
      dictationAudioRef.current = null;
    }
    return () => { window.speechSynthesis?.cancel(); };
  }, [contentKey]);

  // 재생 중인 문장이 목록에서 보이도록 자동 스크롤
  useEffect(() => {
    if (activeSentenceIdx === null || !sentenceListRef.current) return;
    sentenceListRef.current
      .querySelector(`[data-sentence-idx="${activeSentenceIdx}"]`)
      ?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }, [activeSentenceIdx]);

  const normalizeDictationValue = (value: string) =>
    value.trim().toLowerCase().replace(/[.,!?;:'"]/g, '').replace(/\s+/g, ' ');

  const isDictationCorrect = (index: number) => !!dictationExercise && normalizeDictationValue(dictationInputs[index] || '') === normalizeDictationValue(dictationExercise.blanks[index] || '');

  // 정답 확인 — 틀린 횟수 추적 (3회 이상 시 힌트 권유)
  const handleCheckDictation = () => {
    if (!dictationExercise) return;
    setDictationChecked(true);
    const hasWrong = dictationExercise.blanks.some((_, i) => !isDictationCorrect(i));
    setWrongAttempts(prev => (hasWrong ? prev + 1 : 0));
  };

  // 첫 글자 힌트 토글
  const toggleHint = (index: number) => {
    setHintIndices(prev => {
      const next = new Set(prev);
      if (next.has(index)) next.delete(index); else next.add(index);
      return next;
    });
  };

  // 현재 학습 단계 계산 — 4단계 프레임워크 인디케이터용
  // 1: 무자막 정취 (훈련+입력없음) / 2: 받아쓰기 (훈련+입력시작) / 3: 갭분석 (훈련+정답확인) / 4: 쉐도잉 (복습)
  const currentStep = dictationMode === 'review' ? 4
    : dictationChecked ? 3
    : dictationInputs.some(i => (i || '').trim().length > 0) ? 2
    : 1;
  const stepLabels = ['무자막 정취', '받아쓰기', '갭 분석', '쉐도잉'];

  // ── Dictation 헤더 — 모드 토글(훈련/복습) + 전체 듣기 (공통) ──
  const renderDictationHeader = () => (
    <div className="space-y-2">
      <div className="flex items-center justify-between gap-2 rounded-2xl border px-4 py-3" style={{ backgroundColor: theme.soft, borderColor: theme.border }}>
        {/* 모드 토글 — 훈련(빈칸 받아쓰기) / 복습(풀 스크립트 + 싱크) */}
        <div className="flex items-center gap-1 rounded-full bg-white p-1 border border-gray-200 shadow-sm">
          <button
            type="button"
            onClick={() => { setDictationMode('training'); }}
            className={`rounded-full px-4 py-1.5 text-sm font-bold transition-colors ${dictationMode === 'training' ? 'text-white shadow-sm' : 'text-gray-500 hover:text-gray-700'}`}
            style={dictationMode === 'training' ? { backgroundColor: theme.accent } : undefined}
          >
            훈련
          </button>
          <button
            type="button"
            onClick={() => { setDictationMode('review'); setShowSentences(false); }}
            className={`rounded-full px-4 py-1.5 text-sm font-bold transition-colors ${dictationMode === 'review' ? 'text-white shadow-sm' : 'text-gray-500 hover:text-gray-700'}`}
            style={dictationMode === 'review' ? { backgroundColor: theme.accent } : undefined}
          >
            복습
          </button>
        </div>
        <span className="text-sm text-slate-500 font-semibold hidden sm:block">
          {dictationMode === 'training' ? '받아쓰기 — 빈칸 채우기' : '풀 스크립트 — 클릭·하이라이트 싱크'}
        </span>
        {/* 전체 듣기 — pause/resume 토글 (멈춘 지점부터 이어서) */}
        <div className="flex items-center gap-1.5">
          {/* 문장 자동 정지 모드 — TTS에서 한 문장씩 자동 정지 (CMS 오디오 없을 때) */}
          {!audioUrl && dictationSentences.length > 1 && (
            <button
              type="button"
              onClick={() => { setAutoStopMode(s => !s); setAutoStopIdx(null); }}
              title={autoStopMode ? '자동 정지 모드 끄기' : '자동 정지 모드 — 한 문장씩 재생 후 정지'}
              className={`flex h-8 items-center justify-center rounded-full px-2.5 text-[10px] font-bold shadow-sm transition-colors ${
                autoStopMode ? 'text-white' : 'bg-white text-gray-500 border border-gray-200 hover:bg-gray-50'
              }`}
              style={autoStopMode ? { backgroundColor: '#7c3aed' } : undefined}
            >
              자동정지
            </button>
          )}
          <button
            type="button"
            onClick={playDictation}
            title={isDictationPlaying ? '일시정지 (다시 누르면 이어서 재생)' : '전체 오디오 듣기'}
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-white transition-all hover:scale-105 active:opacity-70"
            style={{ background: isDictationPlaying ? '#f97316' : theme.gradient, boxShadow: `0 6px 16px ${theme.accent}45` }}
          >
            {isDictationPlaying ? <Pause className="h-5 w-5" /> : <Volume2 className="h-5 w-5" />}
          </button>
        </div>
      </div>
      {/* 자동 정지 모드 "다음 문장" 버튼 — 한 문장 재생 완료 후 표시 */}
      {autoStopMode && autoStopIdx !== null && !isDictationPlaying && (
        <div className="flex items-center justify-between gap-2 rounded-xl bg-violet-50 border border-violet-200 px-3 py-2">
          <span className="text-xs font-semibold text-violet-700">
            문장 {autoStopIdx + 1}/{dictationSentences.length} 완료
          </span>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => playAutoStop(autoStopIdx)}
              className="flex items-center gap-1 rounded-full bg-white border border-violet-200 px-2.5 py-1 text-[11px] font-semibold text-violet-600 hover:bg-violet-50"
            >
              <Repeat className="h-3 w-3" /> 다시
            </button>
            {autoStopIdx + 1 < dictationSentences.length && (
              <button
                type="button"
                onClick={() => playAutoStop(autoStopIdx + 1)}
                className="flex items-center gap-1 rounded-full px-3 py-1 text-xs font-bold text-white"
                style={{ backgroundColor: '#7c3aed' }}
              >
                다음 문장 ▶
              </button>
            )}
          </div>
        </div>
      )}
      {/* 4단계 학습 플로우 인디케이터 — 현재 단계 하이라이트 */}
      <div className="flex items-center justify-between gap-1 px-1">
        {stepLabels.map((label, i) => {
          const stepNum = i + 1;
          const isCurrent = currentStep === stepNum;
          const isDone = currentStep > stepNum;
          return (
            <div key={i} className="flex items-center gap-1 flex-1">
              <div className={`flex items-center gap-1 rounded-full px-2 py-0.5 transition-all ${
                isCurrent ? 'text-white shadow-sm' : isDone ? 'text-white/90' : 'text-gray-400 bg-gray-100'
              }`} style={isCurrent || isDone ? { backgroundColor: isCurrent ? theme.accent : '#9ca3af' } : undefined}>
                <span className={`text-xs font-bold flex h-5 w-5 items-center justify-center rounded-full ${
                  isCurrent ? 'bg-white' : isDone ? 'bg-white/30' : 'bg-gray-300'
                }`} style={isCurrent ? { color: theme.accent } : undefined}>
                  {isDone ? '✓' : stepNum}
                </span>
                <span className="text-sm md:text-base font-semibold whitespace-nowrap">{label}</span>
              </div>
              {i < stepLabels.length - 1 && (
                <div className={`h-0.5 flex-1 rounded ${isDone ? 'bg-gray-400' : 'bg-gray-200'}`} />
              )}
            </div>
          );
        })}
      </div>
    </div>
  );

  // ── 훈련 모드 — 빈칸 받아쓰기 + 힌트 + 채점 (1·2·3단계) ──
  const renderTrainingMode = () => (
    <>
      {/* 문장별 듣기 목록 토글 (훈련 모드에서만) */}
      {dictationSentences.length > 1 && (
        <button
          type="button"
          onClick={() => setShowSentences(s => !s)}
          title={showSentences ? '문장 목록 닫기' : '문장별 듣기 열기 — 원하는 문장만 반복 청취'}
          className={`flex h-8 items-center justify-center rounded-full px-3 text-xs font-semibold shadow-sm transition-colors self-start ${
            showSentences ? 'text-white' : 'bg-white text-gray-600 border border-gray-200 hover:bg-gray-50'
          }`}
          style={showSentences ? { backgroundColor: theme.accent } : undefined}
        >
          {showSentences ? '문장별 닫기' : '문장별 듣기'}
        </button>
      )}

      {/* 문장별 듣기 목록 — 클릭하면 해당 문장으로 이동(전체 재생 중 점프/seek), 반복 버튼으로 무한 루프.
          단어에 마우스를 올리거나 탭하면 뜻 툴팁 표시. */}
      {showSentences && dictationSentences.length > 1 && (
        <div ref={sentenceListRef} className="rounded-xl border border-[#e5e7eb] bg-white px-3 py-3 space-y-1.5 max-h-56 overflow-y-auto">
          <p className="text-[11px] font-bold text-gray-400 uppercase tracking-wide mb-1">스크립트 — 문장 클릭 시 해당 부분부터 재생</p>
          {dictationSentences.map((sentence, idx) => {
            const isActive = activeSentenceIdx === idx;
            const isLooping = loopSentenceIdx === idx;
            return (
              <div
                key={idx}
                data-sentence-idx={idx}
                className={`flex items-start gap-2 rounded-lg px-2 py-1.5 transition-colors ${
                  isActive ? 'bg-[#eef4ff] border border-[#c7d8ff]' : 'hover:bg-gray-50 border border-transparent'
                }`}
              >
                <button
                  type="button"
                  onClick={() => handleSentenceClick(idx)}
                  title={isActive && !isLooping ? '정지 / 다시 듣기' : '이 문장부터 듣기'}
                  className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-white"
                  style={{ backgroundColor: isActive ? '#ef4444' : theme.accent }}
                >
                  {isActive ? <span className="text-[9px]">■</span> : <Play className="h-3 w-3" />}
                </button>
                <span
                  className={`flex-1 text-sm md:text-base leading-6 cursor-pointer transition-colors ${isActive ? 'text-[#1d4ed8] font-semibold' : 'text-[#334155]'}`}
                  onClick={() => handleSentenceClick(idx)}
                >
                  {renderSentenceWithMeanings(sentence, `list-${idx}`)}
                </span>
                <button
                  type="button"
                  onClick={() => playSentence(idx, true)}
                  title={isLooping ? '반복 정지' : '이 문장 무한 반복'}
                  className={`mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full transition-colors ${
                    isLooping ? 'text-white' : 'text-gray-400 hover:text-gray-600 hover:bg-gray-100'
                  }`}
                  style={isLooping ? { backgroundColor: '#e67e22' } : undefined}
                >
                  <Repeat className="h-3 w-3" />
                </button>
              </div>
            );
          })}
        </div>
      )}

      {/* 빈칸 받아쓰기 본문 — 2단계. 가독성을 위해 모바일/데스크탑 모두 크게. */}
      <div className="rounded-2xl border border-[#e5e7eb] bg-white px-6 py-6 shadow-[0_1px_3px_rgba(15,23,42,0.05)]">
        <div className="text-lg md:text-[22px] leading-[2.6rem] md:leading-[3rem] text-[#1f2937] whitespace-pre-wrap">
          {dictationExercise.segments.map((segment, index) => (
            <span key={index}>
              <span>{segment}</span>
              {index < (dictationExercise?.blanks.length ?? 0) && (
                <span key={index} className="inline-flex items-baseline gap-1 align-baseline whitespace-nowrap">
                  <input
                    ref={(element) => { dictationInputRefs.current[index] = element; }}
                    value={dictationInputs[index] || ''}
                    onChange={(event) => {
                      const next = [...dictationInputs];
                      next[index] = event.target.value;
                      setDictationInputs(next);
                      setDictationChecked(false);
                    }}
                    onKeyDown={(event) => {
                      if ((event.key === 'Tab' || event.key === 'Enter') && index < (dictationExercise?.blanks.length ?? 0) - 1) {
                        event.preventDefault();
                        dictationInputRefs.current[index + 1]?.focus();
                        dictationInputRefs.current[index + 1]?.select();
                      }
                      if (event.key !== 'Backspace' && event.key !== 'Delete' && event.key.length === 1) {
                        const projected = (dictationInputs[index] || '') + event.key;
                        const answerLen = normalizeDictationValue(dictationExercise.blanks[index]).length;
                        if (index < (dictationExercise?.blanks.length ?? 0) - 1 && normalizeDictationValue(projected).length >= answerLen && answerLen >= 3) {
                          setTimeout(() => { dictationInputRefs.current[index + 1]?.focus(); dictationInputRefs.current[index + 1]?.select(); }, 50);
                        }
                      }
                    }}
                    className={`inline-block h-9 md:h-10 border-b-2 bg-transparent px-1 py-0 text-center text-lg md:text-[22px] outline-none align-baseline transition-colors focus:!border-[var(--dict-accent)] ${
                      dictationChecked
                        ? isDictationCorrect(index) ? 'border-green-500 text-green-700' : 'border-red-500 text-red-600'
                        : 'border-[#94a3b8] text-[#1f2937]'
                    }`}
                    style={{ width: `${Math.max(dictationExercise.blanks[index].length * 15, 96)}px`, ['--dict-accent' as string]: theme.accent } as React.CSSProperties}
                  />
                  {/* 첫 글자 힌트 — 클릭 시 첫 글자 표시/숨김 */}
                  <button
                    type="button"
                    onClick={() => toggleHint(index)}
                    title={hintIndices.has(index) ? '힌트 숨기기' : '첫 글자 힌트'}
                    className={`inline-flex h-6 min-w-[24px] shrink-0 items-center justify-center self-center rounded px-1 text-xs font-bold transition-colors ${
                      hintIndices.has(index)
                        ? 'bg-amber-100 text-amber-700 border border-amber-300'
                        : 'text-gray-400 hover:text-amber-500 hover:bg-amber-50'
                    }`}
                  >
                    {hintIndices.has(index) ? dictationExercise.blanks[index].charAt(0).toUpperCase() : <Lightbulb className="h-4 w-4" />}
                  </button>
                  {dictationChecked && !isDictationCorrect(index) && (
                    <span className="self-center whitespace-nowrap text-sm font-semibold text-red-500">({dictationExercise.blanks[index]})</span>
                  )}
                </span>
              )}
            </span>
          ))}
        </div>

        {/* 3단계 — 갭 분석: 정답 확인 */}
        <div className="mt-5 flex items-center gap-3 flex-wrap">
          <button
            type="button"
            onClick={handleCheckDictation}
            className="rounded-full px-6 py-2.5 text-base font-bold text-white transition-transform hover:-translate-y-0.5"
            style={{ background: theme.gradient, boxShadow: `0 6px 18px ${theme.accent}40` }}
          >
            정답 확인
          </button>
          {dictationChecked && (
            <p className="text-sm font-semibold text-[#64748b]">
              {dictationExercise.blanks.filter((_, i) => isDictationCorrect(i)).length}/{(dictationExercise?.blanks.length ?? 0)} 정답
            </p>
          )}
          {wrongAttempts >= 3 && dictationChecked && dictationExercise.blanks.some((_, i) => !isDictationCorrect(i)) && (
            <p className="text-xs text-amber-600 font-medium">💡 어려우면 빈칸 옆 전구 아이콘으로 첫 글자 힌트를 확인하세요</p>
          )}
        </div>
      </div>
    </>
  );

  // ── 복습 모드 — 풀 스크립트 + 하이라이트 싱크 + 클릭 점프 + 구간 반복 (4단계) ──
  const renderReviewMode = () => (
    <>
      {/* 풀 스크립트 컨트롤 — 블러 토글 + 번역 토글 + 단어장 사이드바 + 쉐도잉 녹음 + 구간 반복 해제 */}
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <div className="flex items-center gap-1.5 flex-wrap">
          {/* 블러 토글 — 4단계 프레임워크 1단계(무자막 정취) 지원.
              스크립트를 블러 처리해 오디오에만 집중하게 함. 클릭/재생은 그대로 작동. */}
          <button
            type="button"
            onClick={() => setScriptBlur(s => !s)}
            className={`flex items-center gap-1 rounded-full px-3 py-1 text-xs font-semibold shadow-sm transition-colors ${
              scriptBlur ? 'text-white' : 'bg-white text-gray-600 border border-gray-200 hover:bg-gray-50'
            }`}
            style={scriptBlur ? { backgroundColor: '#7c3aed' } : undefined}
            title="스크립트 블러 — 1단계 무자막 정취용. 오디오에만 집중할 때 사용"
          >
            {scriptBlur ? (<><EyeOff className="h-3 w-3" /> 블러 중</>) : (<><Eye className="h-3 w-3" /> 블러</>)}
          </button>
          {translationSentences.length > 0 && (
            <button
              type="button"
              onClick={() => setShowTranslation(s => !s)}
              className={`flex items-center gap-1 rounded-full px-3 py-1 text-xs font-semibold shadow-sm transition-colors ${
                showTranslation ? 'text-white' : 'bg-white text-gray-600 border border-gray-200 hover:bg-gray-50'
              }`}
              style={showTranslation ? { backgroundColor: '#2563eb' } : undefined}
            >
              <Languages className="h-3 w-3" /> 번역 {showTranslation ? '숨기기' : '보기'}
            </button>
          )}
          {/* 쉐도잉 녹음 — 마이크로 내 음성 녹음 후 비교 */}
          {!isRecording ? (
            <button
              type="button"
              onClick={startRecording}
              className="flex items-center gap-1 rounded-full bg-white border border-red-200 px-3 py-1 text-xs font-semibold text-red-500 hover:bg-red-50"
              title="내 음성 녹음 (쉐도잉)"
            >
              <Mic className="h-3 w-3" /> 녹음
            </button>
          ) : (
            <button
              type="button"
              onClick={stopRecording}
              className="flex items-center gap-1 rounded-full bg-red-500 px-3 py-1 text-xs font-bold text-white animate-pulse"
              title="녹음 중지"
            >
              <span className="h-2 w-2 rounded-full bg-white" /> 녹음 중... (탭하여 정지)
            </button>
          )}
          {recordedUrl && !isRecording && (
            <button
              type="button"
              onClick={() => { recordedAudioRef.current?.play(); }}
              className="flex items-center gap-1 rounded-full bg-green-500 px-3 py-1 text-xs font-semibold text-white hover:bg-green-600"
              title="녹음 재생"
            >
              <Play className="h-3 w-3" /> 내 녹음
            </button>
          )}
          {recordedUrl && !isRecording && (
            <button
              type="button"
              onClick={deleteRecording}
              className="text-xs text-gray-400 hover:text-red-500"
              title="녹음 삭제"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
        {loopSentenceIdx !== null && (
          <button
            type="button"
            onClick={() => updateLoopSentence(null)}
            className="flex items-center gap-1 rounded-full bg-[#e67e22] px-3 py-1 text-xs font-bold text-white"
          >
            <Repeat className="h-3 w-3" /> 반복 중 (문장 {loopSentenceIdx + 1}) ✕
          </button>
        )}
      </div>
      {/* 숨겨진 녹음 재생용 audio 요소 */}
      {recordedUrl && <audio ref={recordedAudioRef} src={recordedUrl} className="hidden" />}

      {/* 풀 스크립트 — 문장별 클릭 가능, 재생 중 하이라이트 + 자동 스크롤.
          scriptBlur 시 블러 처리 (1단계 무자막 정취). 클릭/재생은 그대로 작동.
          단어에 마우스를 올리거나 탭하면 뜻 툴팁 표시. */}
      <div className="flex flex-col md:flex-row gap-3">
        <div
          ref={sentenceListRef}
          className={`rounded-xl border border-[#e5e7eb] bg-white px-4 py-3 space-y-1 max-h-[420px] overflow-y-auto flex-1 min-w-0 transition-all ${scriptBlur ? 'blur-sm' : ''}`}
        >
          <p className="text-[11px] font-bold text-gray-400 uppercase tracking-wide mb-2 sticky top-0 bg-white py-1">
            풀 스크립트 — 문장 클릭 시 해당 부분부터 재생
          </p>
          {dictationSentences.length > 0 ? dictationSentences.map((sentence, idx) => {
            const isActive = activeSentenceIdx === idx;
            const isLooping = loopSentenceIdx === idx;
            const translation = showTranslation ? translationSentences[idx] : undefined;
            return (
              <div
                key={idx}
                data-sentence-idx={idx}
                className={`flex items-start gap-2 rounded-lg px-3 py-2 transition-colors cursor-pointer ${
                  isActive
                    ? 'bg-[#eef4ff] border-l-4 border-[#2563eb]'
                    : 'hover:bg-gray-50 border-l-4 border-transparent'
                }`}
                onClick={() => handleSentenceClick(idx)}
              >
                <span className="text-xs font-bold text-gray-400 mt-1 shrink-0 w-5 tabular-nums">{idx + 1}</span>
                <div className="flex-1 min-w-0">
                  <span className={`text-base leading-7 transition-colors block ${isActive ? 'text-[#1d4ed8] font-semibold' : 'text-[#1f2937]'}`}>
                    {renderSentenceWithMeanings(sentence, `full-${idx}`)}
                  </span>
                  {translation && (
                    <span className="text-sm leading-6 text-gray-500 mt-1 block border-l-2 border-blue-100 pl-2">
                      {translation}
                    </span>
                  )}
                </div>
                <button
                  type="button"
                  onClick={(e) => { e.stopPropagation(); playSentence(idx, true); }}
                  title={isLooping ? '반복 정지' : '이 문장 무한 반복'}
                  className={`mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full transition-colors ${
                    isLooping ? 'text-white' : 'text-gray-300 hover:text-[#e67e22] hover:bg-orange-50'
                  }`}
                  style={isLooping ? { backgroundColor: '#e67e22' } : undefined}
                >
                  <Repeat className="h-3 w-3" />
                </button>
              </div>
            );
          }) : (
            <p className="text-sm text-gray-400 text-center py-8">스크립트가 없습니다.</p>
          )}
        </div>

      </div>
    </>
  );

  const renderDictation = () => {
    // scriptText 가 CMS에 등록되지 않았거나 파싱되지 않은 경우 — 이전에는 하드코딩된
    // "orientation session..." 문장이 노출되어 음성과 다르다는 오해를 유발했음.
    // 이제는 안내 배너만 표시하고 훈련 UI 자체를 렌더하지 않는다.
    if (!dictationExercise) {
      return (
        <div className="space-y-3">
          {renderDictationHeader()}
          <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-4 text-sm text-amber-800">
            이 문제에는 <b>받아쓰기 스크립트(scriptText)</b>가 등록되어 있지 않아 훈련을 진행할 수 없습니다.
            <br />
            CMS에서 해당 리스닝 문제의 스크립트를 입력한 뒤 다시 시도해 주세요.
          </div>
        </div>
      );
    }
    return (
      <div className="space-y-3">
        {renderDictationHeader()}
        {dictationMode === 'training' ? renderTrainingMode() : renderReviewMode()}
      </div>
    );
  };
  const renderWords = () => {
    if (vocabularyNote) {
      const lines = vocabularyNote.split('\n').filter(l => l.trim());
      return (
        <div className="space-y-2">
          {lines.map((line, i) => {
            const [word, ...rest] = line.split('=');
            const meaning = rest.join('=').trim();
            return (
              <div key={i} className="flex items-start gap-2 py-1.5 border-b border-gray-100 last:border-0">
                <span className="font-bold text-sm text-[#0f172a] min-w-[100px]">{word.trim()}</span>
                {meaning && <span className="text-sm text-gray-600">{meaning}</span>}
              </div>
            );
          })}
        </div>
      );
    }
    // fallback
    return (
    <div className="space-y-3">
      {wordList.map((item) => (
        <div key={item.word} className="rounded-2xl border border-[#e5e7eb] bg-white px-4 py-3">
          <p className="text-sm font-bold text-[#111827]">{item.word}</p>
          <p className="mt-1 text-xs text-[#64748b]">{item.meaning}</p>
        </div>
      ))}
    </div>
  );
  };

  const renderBullets = (title: string, lines: string[], icon: ReactElement) => (
    <div className="rounded-2xl border border-[#e5e7eb] bg-white px-4 py-4">
      <div className="flex items-center gap-2 text-sm font-bold text-[#111827]">
        {icon}
        <span>{title}</span>
      </div>
      <div className="mt-3 space-y-2">
        {lines.map((line) => (
          <div key={line} className="rounded-xl bg-[#f8fafc] px-3 py-2 text-xs leading-5 text-[#475569]">
            {line}
          </div>
        ))}
      </div>
    </div>
  );


  const renderActiveTab = () => {
    if (!activeTab) return null;

    if (activeTab === 'Dictation') {
      if (translationNote) {
        return (
          <div className="space-y-3">
            <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide">Listening Script</p>
            <div className="text-sm text-[#334155] leading-relaxed whitespace-pre-wrap bg-gray-50 rounded-lg p-4 border border-gray-200">
              {translationNote}
            </div>
          </div>
        );
      }
      return renderDictation();
    }
    if (activeTab === 'Key Words') return renderWords();
        if (activeTab === 'Translation') {
      if (translationNote) {
        return (
          <div className="text-sm text-[#334155] leading-relaxed whitespace-pre-wrap">
            {translationNote}
          </div>
        );
      }
      return renderBullets(
        'Translation',
        [
          '핵심 문장은 먼저 직역하고, 뒤에서 자연스럽게 재구성합니다.',
          '배경 설명보다 결론과 근거의 연결을 먼저 잡으면 빠르게 이해됩니다.',
          '문단마다 중심 문장을 한 줄로 요약하는 습관이 중요합니다.',
        ],
        <Languages className="h-4 w-4" />,
      );
    }
        if (activeTab === 'Analysis') {
      if (analysisNote) {
        // CMS analysisNote — 줄 단위로 카드 정렬 (주요 단어/구, 정답 근거, 팁 등)
        const lines = analysisNote.split('\n').map(l => l.trim()).filter(Boolean);
        return (
          <div className="space-y-2">
            <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide">Question Analysis</p>
            {lines.map((line, i) => (
              <div key={i} className="rounded-xl bg-[#f8fafc] px-3 py-2 text-sm leading-6 text-[#334155]">
                {line}
              </div>
            ))}
          </div>
        );
      }
      return renderBullets('Analysis', getAnalysisLines(variant), <FileText className="h-4 w-4" />);
    }
    if (activeTab === 'Practice') return null;
    return null;
  };

  return (
    <div className={`fixed right-4 ${section === 'Speaking' ? 'bottom-4' : 'bottom-12'} md:bottom-6 z-[85] flex flex-col items-end gap-2`}>
      {/* ── 우측 하단 세로 위젯 스택 — 흰 카드(아이콘 + 라벨) · 맨 아래 AI 튜터(조금 크게) ── */}
      <div className={`flex items-center shrink-0 ${extraTools ? 'review-tools-row flex-row gap-1.5 md:flex-col md:gap-2' : 'flex-col gap-2.5'}`}>
        {extraTools}
        {tabs.map((tab) => {
          const meta = getTabMeta(tab);
          const Icon = meta.icon;
          const isActive = activeTab === tab;
          const label = tab === 'Dictation' ? '받아쓰기' : tab;
          return (
            <button
              key={tab}
              type="button"
              title={meta.title}
              onClick={() => {
                if (tab === 'Practice') {
                  onStartTraining({
                    title: `${questionType || getTrainingTitle(section, variant)} Practice`,
                    questionType,
                    difficulty: currentDifficulty,
                  });
                } else if (activeTab === tab) {
                  setActiveTab(null);
                  setPanelPinned(false);
                } else {
                  // 받아쓰기 등은 바로 중앙 모달(고정 창)로 열기
                  setPanelPos({ x: 0, y: 0 });
                  setPanelSize(getDefaultPanelSize());
                  setPanelPinned(true);
                  setActiveTab(tab);
                }
              }}
              className="review-widget-card group"
              data-active={isActive ? 'true' : undefined}
              style={{ ['--w-accent' as string]: theme.accent, ['--w-soft' as string]: theme.soft, ['--w-border' as string]: theme.border } as React.CSSProperties}
            >
              <Icon className="h-5 w-5 md:h-[22px] md:w-[22px]" strokeWidth={2} />
              <span className="review-widget-label">{label}</span>
            </button>
          );
        })}

        {audioUrl && !hidePlay && (
          <button
            type="button"
            title={isPlayingAudio ? 'Pause' : 'Play Audio'}
            onClick={handlePlayAudio}
            className="review-widget-card group"
            data-active={isPlayingAudio ? 'true' : undefined}
            style={{ ['--w-accent' as string]: theme.accent, ['--w-soft' as string]: theme.soft, ['--w-border' as string]: theme.border } as React.CSSProperties}
          >
            {isPlayingAudio
              ? <Pause className="h-5 w-5 md:h-[22px] md:w-[22px]" strokeWidth={2.2} />
              : <Play className="h-5 w-5 md:h-[22px] md:w-[22px] translate-x-[1px]" strokeWidth={2} fill="currentColor" />}
            <span className="review-widget-label">{isPlayingAudio ? '정지' : '재생'}</span>
          </button>
        )}

        {/* AI 튜터 — 맨 아래, 다른 버튼보다 조금 크게. 드래그로 자유 이동(위치 저장) */}
        {onOpenAiTutor && (
          <div
            ref={tutorFab.boxRef}
            className="z-[86] mt-1"
            style={tutorFab.style ? { position: 'fixed', ...tutorFab.style } : undefined}
          >
            <button
              {...tutorFab.handlers}
              type="button"
              title="AI 튜터"
              onClick={() => { if (tutorFab.consumeDrag()) return; onOpenAiTutor(); }}
              className="group relative flex flex-col items-center transition-transform duration-200 hover:-translate-y-0.5"
              style={{ touchAction: 'none', cursor: tutorFab.dragging ? 'grabbing' : 'grab' }}
            >
              <span className="relative flex h-14 w-14 md:h-[72px] md:w-[72px] items-center justify-center">
                <span className="scale-[0.85] md:scale-100 origin-center flex">
                  <AiTutorRobot size={64} />
                </span>
              </span>
              <span className="pointer-events-none absolute right-full top-1/2 mr-2 -translate-y-1/2 whitespace-nowrap rounded-lg bg-slate-900 px-2 py-1 text-[11px] font-semibold text-white opacity-0 shadow-lg transition-opacity duration-150 group-hover:opacity-100">
                AI 튜터
              </span>
            </button>
          </div>
        )}
      </div>
      <style>{`
        .review-widget-card {
          display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 3px;
          width: 52px; height: 52px; border-radius: 16px;
          background: #ffffff; color: #334155;
          border: 1px solid #e5e7eb;
          box-shadow: 0 1px 2px rgba(15,23,42,0.04), 0 4px 14px rgba(15,23,42,0.07);
          transition: transform .18s ease, box-shadow .18s ease, border-color .18s ease, color .18s ease, background .18s ease;
        }
        @media (min-width: 768px) { .review-widget-card { width: 62px; height: 62px; border-radius: 18px; } }
        .review-widget-card:hover {
          transform: translateY(-2px); color: var(--w-accent); border-color: var(--w-border);
          box-shadow: 0 2px 4px rgba(15,23,42,0.05), 0 10px 22px rgba(15,23,42,0.10);
        }
        .review-widget-card[data-active="true"] {
          background: var(--w-soft); color: var(--w-accent); border-color: var(--w-accent);
          box-shadow: 0 0 0 3px color-mix(in srgb, var(--w-accent) 15%, transparent), 0 8px 20px rgba(15,23,42,0.10);
        }
        .review-tools-row .review-widget-card { width: 46px; height: 46px; border-radius: 13px; }
        @media (min-width: 768px) { .review-tools-row .review-widget-card { width: 56px; height: 54px; border-radius: 14px; } }
        .review-widget-label { font-size: 11px; font-weight: 700; line-height: 1; letter-spacing: -0.01em; }
        @media (max-width: 767px) { .review-widget-label { font-size: 10px; } }
      `}</style>

      {/* ── Content panel ──
          • 미고정: 오른쪽 슬라이드 인 drawer (AI 튜터와 동일 스타일)
          • 고정(pinned): 화면 중앙 트렌디 모달 팝업 — 헤더 드래그로 이동 + 우하단 핸들로 크기 조절 ── */}
      {activeTab && activeTabMeta && (
        <>
          {!panelPinned && (
            <div
              className="fixed inset-0 z-[84]"
              style={{ background: 'rgba(15, 23, 42, 0.35)', animation: 'reviewPanelFadeIn 0.2s ease' }}
              onClick={() => setActiveTab(null)}
            />
          )}
          <div
            className={`fixed bg-white flex flex-col z-[85] ${panelPinned ? 'review-panel-modal' : ''}`}
            style={panelPinned ? {
              top: '50%',
              left: '50%',
              width: panelSize.width,
              maxWidth: '92vw',
              height: panelSize.height,
              maxHeight: '92vh',
              borderRadius: 24,
              border: `1px solid ${theme.border}40`,
              boxShadow: '0 24px 70px rgba(15, 23, 42, 0.28), 0 8px 24px rgba(15, 23, 42, 0.12)',
              transform: `translate(-50%, -50%) translate(${panelPos.x}px, ${panelPos.y}px)`,
              animation: 'reviewModalPop 0.28s cubic-bezier(0.34, 1.56, 0.64, 1)',
              overflow: 'hidden',
            } : {
              top: 0,
              right: 0,
              height: '100%',
              width: 420,
              maxWidth: '100vw',
              boxShadow: '-8px 0 30px rgba(0,0,0,0.15)',
              animation: 'reviewPanelSlideIn 0.25s ease',
            }}
          >
            {/* ── 트렌디 그라데이션 헤더 (고정 모드) — 드래그 핸들 역할 ── */}
            <div
              className={`relative flex items-center justify-between px-6 py-4 shrink-0 ${panelPinned ? 'cursor-grab active:cursor-grabbing select-none' : ''}`}
              onMouseDown={onPanelDragStart}
              style={panelPinned ? {
                background: `radial-gradient(120% 140% at 100% 0%, rgba(255,255,255,0.18) 0%, rgba(255,255,255,0) 55%), ${theme.gradient}`,
                borderBottom: 'none',
              } : {
                borderBottom: '1px solid #f1f5f9',
              }}
            >
              <div className="flex items-center gap-1.5 md:gap-3">
                <div
                  className={`flex shrink-0 items-center justify-center rounded-2xl text-white shadow-sm ${panelPinned ? 'h-11 w-11' : 'h-9 w-9'}`}
                  style={panelPinned
                    ? { background: 'rgba(255,255,255,0.2)', backdropFilter: 'blur(8px)', border: '1px solid rgba(255,255,255,0.3)' }
                    : { background: theme.gradient }
                  }
                >
                  <activeTabMeta.icon className={panelPinned ? 'h-5 w-5' : 'h-4 w-4'} />
                </div>
                <div className="flex flex-col">
                  <h3
                    className={`font-bold tracking-tight ${panelPinned ? 'text-xl' : 'text-base'}`}
                    style={{ color: panelPinned ? '#ffffff' : '#0f172a' }}
                  >
                    {activeTabMeta.title}
                  </h3>
                  {panelPinned && (
                    <span className="text-xs font-medium text-white/75 leading-tight mt-0.5">
                      헤더를 드래그해 이동 · 우하단 핸들로 크기 조절
                    </span>
                  )}
                </div>
              </div>
              <div className="flex items-center gap-1.5">
                {/* 고정 토글 — 핀 클릭 시 중앙 모달 팝업으로 전환 */}
                <button
                  type="button"
                  onClick={() => {
                    setPanelPinned(p => !p);
                    setPanelPos({ x: 0, y: 0 });
                    setPanelSize(getDefaultPanelSize());
                  }}
                  title={panelPinned ? '고정 해제' : '패널 고정 — 중앙 모달로 띄워 리뷰와 동시에 사용'}
                  className={`flex items-center gap-1 rounded-full px-3 py-1.5 text-xs font-semibold transition-all ${
                    panelPinned
                      ? 'bg-white/20 text-white hover:bg-white/30 backdrop-blur-sm'
                      : 'border border-gray-200 bg-white text-gray-500 hover:bg-gray-50'
                  }`}
                >
                  {panelPinned ? <PinOff className="h-3.5 w-3.5" /> : <Pin className="h-3.5 w-3.5" />}
                  {panelPinned ? '고정됨' : '고정'}
                </button>
                <button
                  type="button"
                  onClick={() => { setActiveTab(null); setPanelPinned(false); setPanelPos({ x: 0, y: 0 }); setPanelSize(getDefaultPanelSize()); }}
                  className={`flex items-center gap-1 rounded-full px-3 py-1.5 text-xs font-semibold transition-all ${
                    panelPinned
                      ? 'bg-white/20 text-white hover:bg-white/30 backdrop-blur-sm'
                      : 'border border-gray-200 bg-white text-gray-500 hover:bg-gray-50'
                  }`}
                >
                  <X className="h-3.5 w-3.5" />
                  닫기
                </button>
              </div>
            </div>
            <div className="flex-1 overflow-y-auto p-6 md:p-7" style={panelPinned ? { background: `linear-gradient(180deg, ${theme.soft}66 0%, #ffffff 220px)` } : undefined}>
              {renderActiveTab()}
            </div>
            {/* ── 리사이즈 핸들 (우하단) — 고정 모드에서만 노출 ── */}
            {panelPinned && (
              <div
                onMouseDown={onPanelResizeStart}
                className="absolute bottom-1.5 right-1.5 w-5 h-5 cursor-nwse-resize z-[86] group"
                title="드래그해서 크기 조절"
              >
                <svg
                  width="20" height="20" viewBox="0 0 20 20" fill="none"
                  className="text-gray-300 group-hover:text-gray-400 transition-colors"
                >
                  <circle cx="16" cy="4" r="1.3" fill="currentColor" />
                  <circle cx="16" cy="10" r="1.3" fill="currentColor" />
                  <circle cx="10" cy="10" r="1.3" fill="currentColor" />
                  <circle cx="16" cy="16" r="1.3" fill="currentColor" />
                  <circle cx="10" cy="16" r="1.3" fill="currentColor" />
                  <circle cx="4" cy="16" r="1.3" fill="currentColor" />
                </svg>
              </div>
            )}
          </div>
          <style>{`
            @keyframes reviewPanelSlideIn {
              from { transform: translateX(100%); }
              to { transform: translateX(0); }
            }
            @keyframes reviewPanelFadeIn {
              from { opacity: 0; }
              to { opacity: 1; }
            }
            @keyframes reviewModalPop {
              0% { opacity: 0; transform: translate(-50%, -50%) scale(0.92); }
              100% { opacity: 1; transform: translate(-50%, -50%) scale(1); }
            }
            .review-panel-modal {
              backdrop-filter: blur(20px);
              -webkit-backdrop-filter: blur(20px);
            }
          `}</style>
        </>
      )}
    </div>
  );
}
