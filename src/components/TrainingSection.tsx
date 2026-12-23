import { Button } from "./ui/button";
import { useState, useEffect, useMemo, useRef } from "react";
import { useNavigate, useLocation } from "react-router";
import { BookOpen, Target, BarChart3, Zap, Play, Hash, Check, ListFilter } from "lucide-react";
// motion removed - using CSS animations
import { AdModal } from './AdModal';
import { Advertisement } from './AdManagement';
import { TrainingInterface } from './TrainingInterface';
import { LMSContent } from './LMSSection';
import { TPOTest, TPOQuestion } from './ContentManagement';
import { isCompleteWordsType } from '../utils/readingQuestionUtils';
import { loadTrainingLog, saveTrainingLog, type TrainingLog } from '../utils/trainingLog';
import type { BankAccess } from './bank/BankPage';
import type { SectionName } from './review/reviewModel';
import { loadType } from './bank/bankStore';
import { withBuiltinPictures } from './bank/builtinPictures';
import { bankTypeOf, dropRepeats, renumber, sample, sampleFirst, shareAudio, solvedKey, toTraining, type TrainingQuestion } from './bank/bankTraining';

// ============================================================================
// Question Types Data by Subject
// ============================================================================

const questionTypesBySubject = {
  'Reading': [
    { id: 'vocabulary', name: 'Complete Words', icon: BookOpen, description: '단어 의미 파악' },
    { id: 'factual', name: 'Read in Daily Life', icon: Target, description: '사실 정보 찾기' },
    { id: 'inference', name: 'Read an Academic Passage', icon: BookOpen, description: '내용 추론' }
  ],
  'Listening': [
    { id: 'detail', name: 'Listen and Response', icon: BookOpen, description: '세부 정보 이해' },
    { id: 'function', name: 'Short Conversation', icon: BarChart3, description: '대화 기능 파악' },
    { id: 'attitude', name: 'Announcements', icon: BookOpen, description: '화자 태도 파악' },
    { id: 'academic-talk', name: 'Academic Talk', icon: Target, description: '학술 강의 이해' }
  ],
  'Writing': [
    { id: 'build-sentence', name: 'Build a Sentence', icon: BookOpen, description: '문장 구조 만들기 연습' },
    { id: 'write-email', name: 'Write an Email', icon: BarChart3, description: '이메일 작성 연습' },
    { id: 'academic-discussion', name: 'Academic Discussion', icon: BookOpen, description: '학술 토론 작문 과제' }
  ],
  'Speaking': [
    { id: 'listen-repeat', name: 'Listen and Repeat', icon: BookOpen, description: '듣고 따라 말하기' },
    { id: 'take-interview', name: 'Take an Interview', icon: BarChart3, description: '인터뷰 응답 과제' }
  ]
};

// ============================================================================
// 유형/난이도 매칭 헬퍼
// ============================================================================

/** 난이도 정규화 — '쉬움'/'어려움'이 명시되지 않은 문제는 모두 '보통'으로 간주 */
const normalizeTrainingDifficulty = (difficulty?: string): '쉬움' | '보통' | '어려움' => {
  const d = (difficulty || '').trim();
  if (d === '쉬움' || d === '어려움') return d;
  return '보통';
};

const isDailyLifeTrainingType = (t: string) =>
  t.includes('daily life') || t.includes('read in daily life') ||
  t.includes('notice') || t.includes('email') || t.includes('social media') ||
  t.includes('advertisement') || t.includes('article') || t.includes('form') ||
  t.includes('review') || t.includes('text_message') || t.includes('text-message') ||
  t.includes('실용문');

const isAcademicTrainingType = (t: string) =>
  t.includes('academic reading') || t.includes('academic') ||
  t.includes('reading passage') || t.includes('insert text');

/** CMS 문제의 questionType이 훈련에서 선택한 유형과 일치하는지 판별 */
const matchesTrainingQuestionType = (question: TPOQuestion, typeName: string): boolean => {
  const qt = (question.questionType || '').toLowerCase();
  const target = (typeName || '').toLowerCase();

  // Complete Words — Fill in the Blanks / Cloze 등 모든 변형 자동 인식
  if (target.includes('complete words')) return isCompleteWordsType(question.questionType);
  // Read in Daily Life — Notice / Email / Social Media / Article 등 실용문 전체
  if (target.includes('daily life')) return !isCompleteWordsType(question.questionType) && isDailyLifeTrainingType(qt);
  // Read an Academic Passage
  if (target.includes('academic passage')) {
    return !isCompleteWordsType(question.questionType) && !isDailyLifeTrainingType(qt) && isAcademicTrainingType(qt);
  }
  // Listening 유형 세분 매칭
  if (target.includes('listen and response')) return qt.includes('listen and response') || qt.includes('listen and respond');
  if (target.includes('short conversation')) return qt.includes('short conversation') || qt.includes('campus conversation') || qt.includes('conversation');
  if (target.includes('announcements')) return qt.includes('announcement');
  if (target.includes('academic talk')) return qt.includes('academic talk') || qt.includes('academic lecture') || qt.includes('lecture');
  // Writing
  if (target.includes('build a sentence')) return qt.includes('build a sentence') || qt.includes('sentence');
  if (target.includes('write an email')) return qt.includes('email');
  if (target.includes('academic discussion')) return qt.includes('discussion');
  // Speaking
  if (target.includes('listen and repeat')) return qt.includes('listen and repeat') || qt.includes('repeat') || qt.includes('independent');
  if (target.includes('take an interview')) return qt.includes('interview') || qt.includes('integrated');

  // 기본: 느슨한 포함 매칭
  return qt.includes(target) || target.includes(qt);
};

/** 한 번 받은 유형은 다시 받지 않는다. 실패하면 다음에 다시 받는다 */
const bankLoads = new Map<string, Promise<TrainingQuestion[]>>();
function loadBankQuestions(subject: SectionName, typeName: string): Promise<TrainingQuestion[]> {
  const key = `${subject}|${typeName}`;
  let load = bankLoads.get(key);
  if (!load) {
    load = loadType(subject, bankTypeOf(typeName)).then(sets => sets.flatMap(toTraining));
    load.catch(() => bankLoads.delete(key));
    bankLoads.set(key, load);
  }
  return load;
}

// ============================================================================
// TrainingSection Component
// ============================================================================

interface TrainingSectionProps {
  uploadedFiles?: any[];
  onStartTest?: (testInfo: any) => void;
  setActiveTab?: (tab: any) => void;
  lmsContents?: LMSContent[];
  tpoTests?: TPOTest[];
  advertisements?: any[];
  onSaveResult?: (result: any) => void;
  savedConfig?: any;
  onSaveConfig?: (config: any) => void;
  practiceResults?: any[];
  /** 문제은행은 수강생만 풀 수 있다 (Test 탭과 같은 검사) */
  bankAccess?: BankAccess;
  onUnlockBank?: () => void;
}

interface ActiveTrainingSession {
  subject: 'Reading' | 'Listening' | 'Writing' | 'Speaking';
  questionType: string;
  difficulty: '쉬움' | '보통' | '어려움';
  questions: TPOQuestion[];
  startTime: number;
  sessionTitle: string;
  /** 있으면 모드를 고르지 않고 바로 문제로 들어간다 */
  startMode?: 'start' | 'review';
}

export function TrainingSection({ 
  uploadedFiles = [], 
  onStartTest = () => {},
  setActiveTab = () => {},
  lmsContents = [],
  tpoTests = [],
  advertisements = [],
  onSaveResult,
  savedConfig,
  onSaveConfig,
  practiceResults = [],
  bankAccess = 'checking',
  onUnlockBank,
}: TrainingSectionProps) {
  const navigate = useNavigate();
  const location = useLocation();
  
  const [selectedSubject, setSelectedSubject] = useState('Reading');
  const [selectedQuestionType, setSelectedQuestionType] = useState<any>(null);
  const [selectedDifficulty, setSelectedDifficulty] = useState<'쉬움' | '보통' | '어려움'>('보통');
  const [selectedQuestionCount, setSelectedQuestionCount] = useState('10문제');
  const [showTrainingInterface, setShowTrainingInterface] = useState(false);
  const [activeTrainingSession, setActiveTrainingSession] = useState<ActiveTrainingSession | null>(null);
  const [resumeProgress, setResumeProgress] = useState<any>(null); // 이어풀기용 저장된 progress
  const [showResumeModal, setShowResumeModal] = useState(false);
  
  // Year/Month filters for Training
  type YearFilter = 'all' | '2024' | '2025' | '2026';
  type MonthFilter = 'all' | 'jan-mar' | 'apr-jun' | 'jul-sep' | 'oct-dec';
  const [yearFilter, setYearFilter] = useState<YearFilter>('all');
  const [monthFilter, setMonthFilter] = useState<MonthFilter>('all');

  // Guard to prevent auto-save before config is restored
  const isInitialized = useRef(false);

  // Restore saved config on mount
  useEffect(() => {
    if (savedConfig) {
      if (savedConfig.selectedSubject) setSelectedSubject(savedConfig.selectedSubject);
      if (savedConfig.selectedDifficulty) setSelectedDifficulty(savedConfig.selectedDifficulty);
      if (savedConfig.selectedQuestionCount) setSelectedQuestionCount(savedConfig.selectedQuestionCount);
      if (savedConfig.yearFilter) setYearFilter(savedConfig.yearFilter);
      if (savedConfig.monthFilter) setMonthFilter(savedConfig.monthFilter);
    }
    // Mark as initialized after restore (even if no savedConfig)
    const timer = setTimeout(() => { isInitialized.current = true; }, 100);
    return () => clearTimeout(timer);
  }, []); // Only run on mount

  // Auto-save config when key settings change (only after initialization)
  useEffect(() => {
    if (!isInitialized.current || !onSaveConfig) return;
    onSaveConfig({
      selectedSubject,
      selectedDifficulty,
      selectedQuestionCount,
      yearFilter,
      monthFilter,
      lastUpdated: new Date().toISOString()
    });
  }, [selectedSubject, selectedDifficulty, selectedQuestionCount, yearFilter, monthFilter]);

  const yearOptions: { value: YearFilter; label: string }[] = [
    { value: 'all', label: '전체' },
    { value: '2024', label: '2024' },
    { value: '2025', label: '2025' },
    { value: '2026', label: '2026' },
  ];

  const monthOptions: { value: MonthFilter; label: string }[] = [
    { value: 'all', label: '전체' },
    { value: 'jan-mar', label: '1-3월' },
    { value: 'apr-jun', label: '4-6월' },
    { value: 'jul-sep', label: '7-9월' },
    { value: 'oct-dec', label: '10-12월' },
  ];

  const FilterPill = ({ active, label, onClick }: { active: boolean; label: string; onClick: () => void }) => (
    <button
      className={`px-4 md:px-5 py-1.5 md:py-2 rounded-full font-semibold text-xs md:text-sm transition-all duration-200 whitespace-nowrap ${
        active
          ? 'bg-[#e67e22] text-white shadow-md'
          : 'bg-[#f5f5f5] text-gray-500 border border-gray-200 hover:bg-gray-100'
      }`}
      onClick={onClick}
    >
      {label}
    </button>
  );

  /** 고른 연도 · 월에 드는지 */
  const inPeriod = (year?: number, month?: number): boolean => {
    if (yearFilter !== 'all' && year !== parseInt(yearFilter)) return false;
    if (monthFilter === 'all') return true;
    const first = { 'jan-mar': 1, 'apr-jun': 4, 'jul-sep': 7, 'oct-dec': 10 }[monthFilter];
    return !!month && month >= first && month <= first + 2;
  };
  const getFilteredTests = (): TPOTest[] => tpoTests.filter(test => inPeriod(test.year, test.month));

  const themeColor = '#2d7a7c';
  
  // Get active advertisements for Training page
  const activeAds = (advertisements as Advertisement[])?.filter(ad => 
    ad.isActive && ad.locations?.includes('Training')
  ) || [];
  const displayAd = activeAds.length > 0 ? activeAds[0] : null;

  // State to manage ad modal visibility
  const [isAdModalOpen, setIsAdModalOpen] = useState(false);
  
  // Sync URL with selected subject
  useEffect(() => {
    const path = location.pathname;
    if (path.includes('/listening')) {
      setSelectedSubject('Listening');
    } else if (path.includes('/reading')) {
      setSelectedSubject('Reading');
    } else if (path.includes('/writing')) {
      setSelectedSubject('Writing');
    } else if (path.includes('/speaking')) {
      setSelectedSubject('Speaking');
    }
  }, [location]);
  
  // Update URL when subject changes
  const handleSubjectChange = (subject: string) => {
    setSelectedSubject(subject);
    try {
      const subjectRoutes: Record<string, string> = {
        'Reading': '/specialized-training/reading',
        'Listening': '/specialized-training/listening',
        'Writing': '/specialized-training/writing',
        'Speaking': '/specialized-training/speaking'
      };
      navigate(subjectRoutes[subject] || '/specialized-training');
    } catch (e) {
      console.warn('Navigation failed:', e);
    }
  };

  // Filter uploaded training files
  const uploadedTrainingFiles = uploadedFiles.filter(file => 
    file.location === '전문 훈련' && file.status === 'completed'
  );

  // Get uploaded file count for each type
  const getUploadedCountForType = (typeId: string) => {
    return uploadedTrainingFiles.filter(file => file.subcategory === typeId).length;
  };

  // 고른 유형의 문제은행(Test 탭) 문제 — 유형을 골랐을 때 한 번만 내려받는다
  const typeName: string = selectedQuestionType?.name || '';
  const bankKey = typeName ? `${selectedSubject}|${typeName}` : '';
  const [bankPools, setBankPools] = useState<Record<string, TrainingQuestion[] | 'error'>>({});
  const [bankTry, setBankTry] = useState(0);
  const bankPool = bankAccess === 'ok' ? bankPools[bankKey] : undefined;
  useEffect(() => {
    if (!bankKey || bankAccess !== 'ok') return;
    let gone = false;
    loadBankQuestions(selectedSubject as SectionName, typeName)
      .then(list => { if (!gone) setBankPools(p => ({ ...p, [bankKey]: list })); })
      .catch(() => { if (!gone) setBankPools(p => ({ ...p, [bankKey]: 'error' })); });
    return () => { gone = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [bankKey, bankAccess, bankTry]);

  // 고른 유형의 전체 문제: TPO + 문제은행. 겹치는 문제는 TPO 쪽만 남긴다
  // - 난이도: 미기입 문제는 '보통'으로 간주 (normalizeTrainingDifficulty)
  // - module 정보 제거: 훈련은 단일 모듈로 진행. 유형 이름의 '(Module 2)' 도 떼야 화면에서 빠지지 않는다
  const pools = useMemo(() => {
    const out: Record<'쉬움' | '보통' | '어려움', TPOQuestion[]> = { '쉬움': [], '보통': [], '어려움': [] };
    if (!typeName) return out;
    const from = new Map<TPOQuestion, string>();
    const fromTests = getFilteredTests().flatMap(test => {
      const questions = (test.sections.find(s => s.sectionType === selectedSubject)?.questions || []).filter(q => matchesTrainingQuestionType(q, typeName));
      // 여러 시험의 문제를 섞기 전에 시험별로 사진을 붙여야 목소리와 맞는다
      const ready = selectedSubject === 'Listening' ? shareAudio(questions) : selectedSubject === 'Speaking' ? withBuiltinPictures(questions) : questions;
      for (const q of ready) from.set(q, `tpo:${test.testNumber}`);
      return ready;
    });
    const fromBank = Array.isArray(bankPool)
      ? bankPool.filter(q => inPeriod(Number(q.bankDate?.slice(0, 4)) || undefined, Number(q.bankDate?.slice(5, 7)) || undefined))
      : [];
    for (const q of dropRepeats<TPOQuestion>([...fromTests, ...fromBank])) {
      const difficulty = normalizeTrainingDifficulty(q.difficulty as string | undefined);
      out[difficulty].push({ ...q, difficulty, questionType: (q.questionType || '').replace(/\s*\(?(?:module|모듈)\s*\d\)?/gi, '').trim(), module: undefined, moduleName: undefined, noteScope: from.get(q) } as TPOQuestion);
    }
    return out;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [typeName, selectedSubject, bankPool, tpoTests, yearFilter, monthFilter]);

  // 이 과목에서 푼 기록 — 로그인하면(bankAccess 가 바뀌면) 그 학생의 기록으로 다시 읽는다
  const [log, setLog] = useState<TrainingLog>({});
  useEffect(() => {
    let gone = false;
    setLog({});
    loadTrainingLog(selectedSubject).then(l => { if (!gone) setLog(l); }).catch(() => {});
    return () => { gone = true; };
  }, [selectedSubject, bankAccess]);

  const [pick, setPick] = useState<'new' | 'wrong' | 'all'>('new');
  /** 난이도별로 안 푼 문제 · 푼 문제 · 마지막에 틀린 문제 */
  const solvedPools = useMemo(() => {
    const split = (list: TPOQuestion[]) => {
      const fresh: TPOQuestion[] = [], done: TPOQuestion[] = [], wrong: TPOQuestion[] = [];
      for (const q of list) {
        const entry = log[solvedKey(q)];
        (entry ? done : fresh).push(q);
        if (entry?.[1] === 0) wrong.push(q);
      }
      return { fresh, done, wrong };
    };
    return { '쉬움': split(pools['쉬움']), '보통': split(pools['보통']), '어려움': split(pools['어려움']) };
  }, [pools, log]);
  const chosen = solvedPools[selectedDifficulty];
  const available = pick === 'wrong' ? chosen.wrong.length : pools[selectedDifficulty].length;

  const handleStartTraining = (startMode?: 'start' | 'review') => {
    if (!selectedQuestionType) return;
    const totalQuestions = parseInt(selectedQuestionCount, 10) || 0;
    const sampledQuestions = renumber(pick === 'new' ? sampleFirst(chosen.fresh, chosen.done, totalQuestions) : sample(pick === 'wrong' ? chosen.wrong : pools[selectedDifficulty], totalQuestions));

    if (sampledQuestions.length === 0) {
      return;
    }

    const sessionTitle = `${selectedSubject} ${selectedQuestionType.name} 전문훈련`;
    setActiveTrainingSession({
      subject: selectedSubject as ActiveTrainingSession['subject'],
      questionType: selectedQuestionType.name,
      difficulty: selectedDifficulty,
      questions: sampledQuestions,
      startTime: Date.now(),
      sessionTitle,
      startMode,
    });
    setShowTrainingInterface(true);

    const testInfo = {
      title: `${selectedSubject} ${selectedQuestionType.name} 전문훈련`,
      type: 'Training',
      category: selectedSubject,
      testName: `${selectedSubject} - ${selectedQuestionType.name} Training`,
      source: '전문훈련',
      difficulty: selectedDifficulty,
      questionCount: `${sampledQuestions.length}문제`,
      totalQuestions: sampledQuestions.length,
      correctAnswers: 0,
      wrongAnswers: [],
      score: 0,
      timeSpent: 0,
      bankType: 'training',
      trainingType: selectedQuestionType.id,
      date: new Date().toISOString(),
      status: 'started'
    };

    onStartTest(testInfo);

    // NOTE: 시작 시에는 저장하지 않음. 완료 시에만 onComplete에서 저장.
    // 이렇게 하면 중간에 종료한 훈련은 History에 쌓이지 않음.
  };

  // 이어풀기: 이전 progress가 localStorage에 있으면 모달 표시
  useEffect(() => {
    if (showTrainingInterface && activeTrainingSession) return;
    try {
      const saved = localStorage.getItem('training_progress');
      if (saved) {
        const progress = JSON.parse(saved);
        // 24시간 지난 progress는 무시
        if (Date.now() - progress.startTime < 86400000) {
          setResumeProgress(progress);
          setShowResumeModal(true);
        } else {
          localStorage.removeItem('training_progress');
        }
      }
    } catch {}
  }, [showTrainingInterface]);

  const handleResumeTraining = () => {
    if (!resumeProgress) return;
    setShowResumeModal(false);
    setActiveTrainingSession({
      subject: resumeProgress.subject,
      questionType: resumeProgress.questionType,
      difficulty: resumeProgress.difficulty,
      questions: resumeProgress.questions,
      startTime: Date.now(),
      sessionTitle: resumeProgress.sessionTitle || '',
    });
    setShowTrainingInterface(true);
  };

  const handleStartFresh = () => {
    localStorage.removeItem('training_progress');
    setResumeProgress(null);
    setShowResumeModal(false);
  };

  // Show training interface if active
  if (showTrainingInterface && activeTrainingSession) {
    return (
      <TrainingInterface
        subject={activeTrainingSession.subject}
        questionType={activeTrainingSession.questionType}
        difficulty={activeTrainingSession.difficulty}
        questions={activeTrainingSession.questions}
        resumeIndex={resumeProgress?.currentIndex || 0}
        resumeCorrectCount={resumeProgress?.correctCount || 0}
        resumeAnswers={resumeProgress?.answers || {}}
        startMode={activeTrainingSession.startMode}
        log={log}
        onSolved={solved => {
          const section = activeTrainingSession.subject;
          saveTrainingLog(section, solved).then(l => { if (section === selectedSubject) setLog(l); }).catch(() => {});
        }}
        onComplete={(result) => {
          // 완료 시 localStorage 삭제 + completed 저장
          localStorage.removeItem('training_progress');
          setResumeProgress(null);
          onSaveResult?.({
            title: activeTrainingSession.sessionTitle || `${activeTrainingSession.subject} 훈련`,
            type: 'Training',
            category: activeTrainingSession.subject,
            testName: activeTrainingSession.subject,
            date: new Date().toISOString(),
            score: result.totalQuestions > 0 ? Math.round((result.correctCount / result.totalQuestions) * 100) : 0,
            totalQuestions: result.totalQuestions,
            correctAnswers: result.correctCount,
            wrongAnswers: [],
            timeSpent: Math.round((Date.now() - (activeTrainingSession.startTime || Date.now())) / 1000),
            status: 'completed' as const,
            bankType: 'training' as const,
          });
        }}
        onClose={(savedProgress) => {
          if (savedProgress) {
            // 30% 이상 진행했으면 incomplete 저장 + localStorage 저장
            const answeredCount = Object.keys(savedProgress.answers).length;
            if (answeredCount >= savedProgress.questions.length * 0.3) {
              savedProgress.startTime = savedProgress.startTime || Date.now();
              localStorage.setItem('training_progress', JSON.stringify(savedProgress));
              onSaveResult?.({
                title: savedProgress.sessionTitle || `${savedProgress.subject} 훈련`,
                type: 'Training',
                category: savedProgress.subject,
                testName: savedProgress.subject,
                date: new Date().toISOString(),
                score: savedProgress.questions.length > 0 ? Math.round((savedProgress.correctCount / savedProgress.questions.length) * 100) : 0,
                totalQuestions: savedProgress.questions.length,
                correctAnswers: savedProgress.correctCount,
                wrongAnswers: [],
                timeSpent: Math.round((Date.now() - savedProgress.startTime) / 1000),
                status: 'incomplete',
                bankType: 'training' as const,
              });
            }
          }
          setShowTrainingInterface(false);
          setActiveTrainingSession(null);
        }}
      />
    );
  }

  {/* 이어풀기 모달 */}
  {showResumeModal && resumeProgress && (
    <div className="fixed inset-0 z-[100] bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl shadow-2xl p-6 max-w-sm w-full text-center">
        <div className="text-4xl mb-3">⏸️</div>
        <h2 className="text-lg font-bold text-gray-800 mb-2">이전 훈련이 있습니다</h2>
        <p className="text-sm text-gray-500 mb-1">
          {resumeProgress.subject} · {resumeProgress.questionType}
        </p>
        <p className="text-xs text-gray-400 mb-5">
          {resumeProgress.questions.length}문제 중 {Object.keys(resumeProgress.answers).length}문제 풀었습니다
        </p>
        <div className="flex flex-col gap-2">
          <button
            onClick={handleResumeTraining}
            className="w-full py-3 rounded-xl font-semibold text-white transition-colors"
            style={{ backgroundColor: '#005f61' }}
          >
            이어풀기
          </button>
          <button
            onClick={handleStartFresh}
            className="w-full py-2.5 rounded-xl font-medium text-gray-500 border border-gray-200 hover:bg-gray-50 transition-colors"
          >
            처음부터 다시 풀기
          </button>
        </div>
      </div>
    </div>
  )}

  return (
    <div className="min-h-screen bg-gradient-to-b from-white to-gray-50 pb-24 md:pb-0">
      {/* Ad Modal */}
      {displayAd && (
        <AdModal 
          ad={displayAd} 
          isOpen={isAdModalOpen} 
          onClose={() => setIsAdModalOpen(false)} 
        />
      )}

      {/* Advertisement Banner */}
      {displayAd && (
        <div className="border-b border-gray-200 bg-white">
          <div className="max-w-7xl mx-auto px-4 md:px-8 py-3 md:py-4">
            <div className="bg-white rounded-lg shadow-md border border-gray-200 p-3 md:p-4 flex flex-col md:flex-row items-center gap-3 md:gap-4">
              {/* Left Image - Hidden on mobile */}
              {displayAd.imageUrl && (
                <div className="hidden md:block shrink-0 w-24 h-24 rounded-lg overflow-hidden">
                  <img 
                    src={displayAd.imageUrl}
                    alt={displayAd.title}
                    className="w-full h-full object-cover"
                  />
                </div>
              )}
              
              {/* Right Content */}
              <div className="flex-1 flex flex-col md:flex-row items-center justify-between gap-3 w-full">
                <div className="flex-1 text-center md:text-left">
                  <h3 className="text-[#2d5a5d] mb-1 text-sm md:text-base font-bold">{displayAd.title}</h3>
                  <p className="text-gray-600 text-xs md:text-sm">
                    {displayAd.content}
                  </p>
                </div>
                {displayAd.buttonText && (
                  <Button
                    onClick={() => setIsAdModalOpen(true)}
                    className="bg-[#f39c12] text-white hover:bg-[#e67e22] transition-colors shadow-md hover:shadow-lg px-4 md:px-5 py-2 md:py-4 shrink-0 rounded-full text-xs md:text-sm w-full md:w-auto"
                  >
                    {displayAd.buttonText}
                  </Button>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
      
      <div className="max-w-7xl mx-auto px-8 py-6">
        {/* ===== HEADER ===== */}
        <div className="mb-4">
          <h1 className="text-2xl text-[#2d5a5d] mb-1">전문 훈련</h1>
          <p className="text-sm text-gray-600 mb-6">체계적인 전문 훈련을 통해 실력을 한 단계 향상시키세요.</p>
          {uploadedTrainingFiles.length > 0 && (
            <p className="text-xs text-[#e67e22] mt-1 mb-4">
              📁 업로드된 전문 훈련 자료 {uploadedTrainingFiles.length}개가 추가되었습니다.
            </p>
          )}
          
          {/* Tabs for Subject Selection */}
          <div className="flex gap-2 border-b-2 border-gray-200">
            {['Reading', 'Listening', 'Writing', 'Speaking'].map((subject) => (
              <button
                key={subject}
                onClick={() => {
                  setPick('new');
                  handleSubjectChange(subject);
                  setSelectedQuestionType(null);
                }}
                className={`px-2 sm:px-4 md:px-6 py-3 font-bold transition-all text-xs sm:text-sm md:text-base ${
                  selectedSubject === subject
                    ? 'border-b-4 -mb-0.5'
                    : 'text-gray-500 hover:text-gray-700'
                }`}
                style={{
                  borderColor: selectedSubject === subject ? themeColor : 'transparent',
                  color: selectedSubject === subject ? themeColor : undefined
                }}
              >
                {subject}
              </button>
            ))}
          </div>
        </div>

        {/* ===== Year/Month Filter ===== */}
        <div className="bg-white rounded-lg border border-gray-200 p-4 mb-4 shadow">
          <div className="space-y-3">
            {/* Row 1: Year */}
            <div className="flex items-center gap-4 md:gap-5">
              <span className="text-sm md:text-base font-bold text-gray-400 shrink-0 w-14">Year</span>
              <div className="flex gap-2 md:gap-3 overflow-x-auto scrollbar-hide min-w-0 flex-1">
                {yearOptions.map(opt => (
                  <FilterPill
                    key={opt.value}
                    active={yearFilter === opt.value}
                    label={opt.label}
                    onClick={() => setYearFilter(opt.value)}
                  />
                ))}
              </div>
            </div>

            {/* Row 2: Month */}
            <div className="flex items-center gap-4 md:gap-5">
              <span className="text-sm md:text-base font-bold text-gray-400 shrink-0 w-14">Month</span>
              <div className="flex gap-2 md:gap-3 overflow-x-auto scrollbar-hide min-w-0 flex-1">
                {monthOptions.map(opt => (
                  <FilterPill
                    key={opt.value}
                    active={monthFilter === opt.value}
                    label={opt.label}
                    onClick={() => setMonthFilter(opt.value)}
                  />
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* ===== 문제 유형 → 난이도 → 문제 수: 하나의 카드, 아이콘 헤더 + 알약(pill) 버튼 행으로 통일 ===== */}
        <div className="bg-white rounded-xl border border-gray-200 shadow-sm divide-y divide-gray-100 mb-4">
          {/* 문제 유형 */}
          <div className="p-5">
            <div className="flex items-center gap-2 mb-3">
              <BookOpen className="w-4 h-4 text-[#2d7a7c]" />
              <span className="text-sm font-semibold text-gray-800">문제 유형</span>
            </div>
            <div className="flex flex-wrap gap-2">
              {(questionTypesBySubject[selectedSubject as keyof typeof questionTypesBySubject] || [])?.map((type) => {
                const uploadedCount = getUploadedCountForType(type.id);
                const Icon = type.icon;
                const isSelected = selectedQuestionType?.id === type.id;

                return (
                  <button
                    key={type.id}
                    onClick={() => { setSelectedQuestionType(type); setPick('new'); }}
                    className={`inline-flex items-center gap-1.5 rounded-full border px-4 py-2 text-sm font-medium transition-colors ${
                      isSelected
                        ? 'border-[#2d7a7c] bg-[#2d7a7c] text-white'
                        : 'border-gray-200 bg-white text-gray-600 hover:border-[#2d7a7c]/50 hover:text-[#2d7a7c]'
                    }`}
                  >
                    <Icon className={`w-3.5 h-3.5 ${isSelected ? 'text-white' : 'text-[#2d7a7c]'}`} />
                    {type.name}
                    {isSelected && <Check className="w-3.5 h-3.5" />}
                    {uploadedCount > 0 && (
                      <span className={`ml-0.5 rounded-full px-1.5 py-0.5 text-[10px] ${
                        isSelected ? 'bg-white/20 text-white' : 'bg-[#e67e22]/10 text-[#e67e22]'
                      }`}>
                        {uploadedCount}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {/* 문제 유형이 선택되었을 때만 아래 단계 표시 */}
          {selectedQuestionType && (
            <>
              {/* 난이도 */}
              <div className="p-5" style={{ animation: 'fadeInUp 0.2s ease-out' }}>
                <div className="flex items-center gap-2 mb-3">
                  <Zap className="w-4 h-4 text-[#2d7a7c]" />
                  <span className="text-sm font-semibold text-gray-800">난이도</span>
                </div>
                <div className="flex flex-wrap gap-2">
                  {([
                    { key: '쉬움' as const, label: '쉬움' },
                    { key: '보통' as const, label: '보통' },
                    { key: '어려움' as const, label: '어려움' },
                  ]).map((d) => {
                    const questionCount = pools[d.key].length;
                    const isActive = selectedDifficulty === d.key;

                    return (
                      <button
                        key={d.key}
                        onClick={() => setSelectedDifficulty(d.key)}
                        className={`inline-flex items-center gap-1.5 rounded-full border px-4 py-2 text-sm font-medium transition-colors ${
                          isActive
                            ? 'border-[#2d7a7c] bg-[#2d7a7c] text-white'
                            : 'border-gray-200 bg-white text-gray-600 hover:border-[#2d7a7c]/50 hover:text-[#2d7a7c]'
                        }`}
                      >
                        {d.label}
                        <span className={`text-xs ${isActive ? 'text-white/80' : 'text-gray-400'}`}>
                          {questionCount}문제{solvedPools[d.key].done.length > 0 && ` · 푼 문제 ${solvedPools[d.key].done.length}`}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* 풀 문제 고르기 */}
              <div className="p-5">
                <div className="flex items-center gap-2 mb-3">
                  <ListFilter className="w-4 h-4 text-[#2d7a7c]" />
                  <span className="text-sm font-semibold text-gray-800">풀 문제</span>
                </div>
                <div className="flex flex-wrap gap-2">
                  {([
                    { key: 'new' as const, label: '안 푼 문제 먼저', count: chosen.fresh.length },
                    // 쓰기 서술형과 말하기는 자동 채점이 없어 틀린 문제를 가릴 수 없다
                    ...(selectedSubject === 'Speaking' || /email|discussion/i.test(typeName) ? [] : [{ key: 'wrong' as const, label: '틀린 문제만', count: chosen.wrong.length }]),
                    { key: 'all' as const, label: '전체에서 섞어서', count: pools[selectedDifficulty].length },
                  ]).map(p => (
                    <button
                      key={p.key}
                      aria-pressed={pick === p.key}
                      onClick={() => setPick(p.key)}
                      className={`inline-flex items-center gap-1.5 rounded-full border px-4 py-2 text-sm font-medium transition-colors ${
                        pick === p.key
                          ? 'border-[#2d7a7c] bg-[#2d7a7c] text-white'
                          : 'border-gray-200 bg-white text-gray-600 hover:border-[#2d7a7c]/50 hover:text-[#2d7a7c]'
                      }`}
                    >
                      {p.label}
                      <span className={`text-xs ${pick === p.key ? 'text-white/80' : 'text-gray-400'}`}>{p.count}문제</span>
                    </button>
                  ))}
                </div>
              </div>

              {/* 문항 수 */}
              <div className="p-5">
                <div className="flex items-center gap-2 mb-3">
                  <Hash className="w-4 h-4 text-[#2d7a7c]" />
                  <span className="text-sm font-semibold text-gray-800">문항 수</span>
                </div>
                <div className="flex flex-wrap gap-2">
                  {[
                    { value: '5문제', num: 5 },
                    { value: '10문제', num: 10 },
                    { value: '15문제', num: 15 },
                    { value: '20문제', num: 20 },
                  ].map((c) => {
                    const isActive = selectedQuestionCount === c.value;
                    return (
                      <button
                        key={c.value}
                        onClick={() => setSelectedQuestionCount(c.value)}
                        className={`inline-flex items-center justify-center rounded-full border px-5 py-2 text-sm font-semibold transition-colors ${
                          isActive
                            ? 'border-[#2d7a7c] bg-[#2d7a7c] text-white'
                            : 'border-gray-200 bg-white text-gray-600 hover:border-[#2d7a7c]/50 hover:text-[#2d7a7c]'
                        }`}
                      >
                        {c.num}개
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* 안내 + 시작 버튼 */}
              <div className="p-5 space-y-3">
                {(() => {
                  const availableQuestions = available;
                  const hasQuestions = availableQuestions > 0;
                  return (
                    <div className={`flex items-start gap-2 rounded-lg px-4 py-3 text-xs leading-5 ${
                      hasQuestions ? 'bg-[#f7fbfb] text-gray-600' : 'bg-amber-50 text-amber-700'
                    }`}>
                      <span>{hasQuestions ? '✅' : '⚠️'}</span>
                      <span>
                        {hasQuestions
                          ? `${selectedSubject} · ${selectedQuestionType.name} · ${selectedDifficulty} 기준으로 ${availableQuestions}개의 실전형 문제가 연동되어 있습니다.`
                          : pick === 'wrong' && pools[selectedDifficulty].length > 0
                          ? '이 난이도에는 마지막에 틀린 문제가 없어요. 다른 난이도나 "안 푼 문제 먼저"를 골라 보세요.'
                          : '현재 선택(유형 · 난이도 · 연도/월) 기준으로 연동된 문제가 없습니다. 난이도를 바꾸거나, 상단 Year/Month 필터를 "전체"로 넓혀보세요.'}
                      </span>
                    </div>
                  );
                })()}

                {bankPool === 'error' ? (
                  <p className="text-xs text-amber-700" role="alert">
                    Test 탭 문제를 불러오지 못했어요.{' '}
                    <button type="button" className="font-semibold underline" onClick={() => { setBankPools(({ [bankKey]: _, ...rest }) => rest); setBankTry(n => n + 1); }}>다시 불러오기</button>
                  </p>
                ) : bankAccess === 'checking' || (bankAccess === 'ok' && !bankPool) ? (
                  <p className="text-xs text-gray-500" role="status">Test 탭 문제를 불러오는 중이에요. 지금 시작하면 TPO 문제만 나와요.</p>
                ) : bankAccess !== 'ok' && (
                  <p className="text-xs text-gray-600">
                    {bankAccess === 'error' ? '수강 정보를 확인하지 못해 Test 탭 문제가 빠져 있어요.' : 'Test 탭 문제는 수강생만 풀 수 있어서 빠져 있어요.'}{' '}
                    {onUnlockBank && <button type="button" className="font-semibold text-[#2d7a7c] underline" onClick={onUnlockBank}>{bankAccess === 'login' ? '로그인' : bankAccess === 'code' ? '활성화 코드 넣기' : '다시 확인'}</button>}
                  </p>
                )}

                <button
                  // 듣기는 모드를 고르거나 안내를 듣지 않고 바로 첫 녹음으로 들어간다
                  onClick={() => handleStartTraining(selectedSubject === 'Listening' ? 'start' : undefined)}
                  disabled={available === 0}
                  className="flex w-full items-center justify-center gap-2 rounded-lg bg-[#2d7a7c] px-6 py-3 text-white transition-colors hover:bg-[#256668] active:bg-[#1e5557] disabled:cursor-not-allowed disabled:bg-slate-300"
                >
                  <Play className="h-4 w-4 fill-white" />
                  <span className="text-sm font-semibold">Start Training</span>
                </button>
                {selectedSubject === 'Listening' && (
                  <button
                    onClick={() => handleStartTraining('review')}
                    disabled={available === 0}
                    className="flex w-full items-center justify-center rounded-lg border border-[#2d7a7c] px-6 py-2.5 text-sm font-semibold text-[#2d7a7c] transition-colors hover:bg-[#f7fbfb] disabled:cursor-not-allowed disabled:border-slate-300 disabled:text-slate-400"
                  >
                    복습 모드로 시작
                  </button>
                )}
              </div>
            </>
          )}
        </div>

      </div>
    </div>
  );
}

export { questionTypesBySubject };