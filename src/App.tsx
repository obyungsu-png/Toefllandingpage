import React, { lazy, Suspense, startTransition, useState, useEffect, useRef } from 'react';
import { HashRouter, useLocation, useNavigate } from 'react-router';
import imgLogoPng from "figma:asset/8789442c63cae6ce8bee2e41980635b315e3d0a1.png";
import imgImage from "figma:asset/b015191727695c9e8bd91edeb4f1203bfd9cbbf0.png";
import newBannerImage from 'figma:asset/db57c3312386f02546e87bd69c52bd7c8ccf17e0.png';
import newHeaderImage from 'figma:asset/7a77634694d5b4619913a1e06e042c4f51a4a8be.png';
import imgImage1 from "figma:asset/e17945b43c2743639bcbfa961f9b9c7b697fb93e.png";
import imgImage2 from "figma:asset/7615d3db1985346bf3765462a56a60209586cceb.png";
import searchIcon from 'figma:asset/ab6582843d6eb491acced5759e69c588ae59039e.png';
import zooMapImage from 'figma:asset/68cfb904670a085b88221992ab3b674e458ae5d2.png';
import { BookOpen, ClipboardCheck, LayoutGrid, GraduationCap, Clock, Zap, Home, ChevronLeft, ChevronRight, KeyRound } from 'lucide-react';
import { ChangePasswordModal } from './components/PasswordTools';
import { Toaster, toast } from './components/ui/sonner';
import type { LMSContent } from './components/LMSSection';
import type { TPOQuestion, TPOTest } from './components/ContentManagement';
import type { Advertisement } from './components/AdManagement';
import { Button } from './components/ui/button';
const QuestionUploader = lazy(() => import('./components/QuestionUploader').then(m => ({ default: m.QuestionUploadForm })));
const QuestionTypesSection = lazy(() => import('./components/QuestionTypesSection').then(m => ({ default: m.QuestionTypesSection })));
const AdManagement = lazy(() => import('./components/AdManagement').then(m => ({ default: m.AdManagement })));
const TPOPage = lazy(() => import('./components/TPOPage').then(m => ({ default: m.TPOPage })));
const TestPage = lazy(() => import('./components/TestPage').then(m => ({ default: m.TestPage })));
import { ResizableReadingLayout } from './components/ResizableReadingLayout';
import { ImageWithFallback } from './components/figma/ImageWithFallback';
import { VolumeControl, useVolumeControl } from './components/VolumeControl';
import { SATWord, generateSATWordsForDay } from './components/vocaWordSets';
import { VocabularyDay } from './components/VocabularyManagement';
import { Student, VocabularyScore } from './components/StudentManagement';
import type { M1Screen } from './components/ListeningM1Screens';
import type { M2Screen } from './components/ListeningM2Wrapper';
import type { WritingScreen } from './components/WritingSectionWrapper';
import type { SpeakingScreen } from './components/SpeakingSectionWrapper';
// 시험 흐름 lazy 청크 — import 함수를 변수로 보관해 preload에 재사용
// (어느 진입 경로로 들어와도 청크가 미리 로드돼 있어 Suspense 조기 발동(React #426)을 방지)
const importListeningM1 = () => import('./components/ListeningM1Screens');
const importListeningM2 = () => import('./components/ListeningM2Wrapper');
const importWritingWrapper = () => import('./components/WritingSectionWrapper');
const importSpeakingWrapper = () => import('./components/SpeakingSectionWrapper');
const importEndListening = () => import('./components/EndListeningScreen');
const importEndWriting = () => import('./components/EndWritingScreen');
const importEndSpeaking = () => import('./components/EndSpeakingScreen');
const importFinalResult = () => import('./components/FinalResultScreen');
const importReadingSection = () => import('./components/ReadingSectionScreen');
const importToeflTest = () => import('./components/ToeflTestScreen');

/** 시험 흐름에서 마운트되는 lazy 청크를 모두 미리 로드 (Suspense 조기 발동 방지) */
function preloadTestFlowChunks() {
  importListeningM1(); importListeningM2();
  importWritingWrapper(); importSpeakingWrapper();
  importEndListening(); importEndWriting(); importEndSpeaking();
  importFinalResult(); importReadingSection(); importToeflTest();
}

const ListeningM1Wrapper = lazy(() => importListeningM1().then(m => ({ default: m.ListeningM1Wrapper })));
const ListeningM2Wrapper = lazy(() => importListeningM2().then(m => ({ default: m.ListeningM2Wrapper })));
const WritingSectionWrapper = lazy(() => importWritingWrapper().then(m => ({ default: m.WritingSectionWrapper })));
const SpeakingSectionWrapper = lazy(() => importSpeakingWrapper().then(m => ({ default: m.SpeakingSectionWrapper })));
import { MobileQuestionNav } from './components/MobileQuestionNav';
import EndModule1Screen from './components/EndModule1Screen';
import EndModule2Screen from './components/EndModule2Screen';
const EndListeningScreen = lazy(() => importEndListening());
const EndWritingScreen = lazy(() => importEndWriting());
const EndSpeakingScreen = lazy(() => importEndSpeaking());
import type { SectionScores } from './components/EndSpeakingScreen';
import type { WritingModelAnswerItem } from './components/EndWritingScreen';
const FinalResultScreen = lazy(() => importFinalResult());
import ReadingIntroScreen from './components/ReadingIntroScreen';
import Module1IntroScreen from './components/Module1IntroScreen';
import Module1DetailsScreen from './components/Module1DetailsScreen';
import FillBlanksTestScreen from './components/FillBlanksTestScreen';
import { ReadingTestEngine } from './components/ReadingTestEngine';
import { ListeningTestEngine } from './components/ListeningTestEngine';
const ReadingSectionScreen = lazy(() => import('./components/ReadingSectionScreen').then(m => ({ default: m.ReadingSectionScreen })));
const ToeflTestScreen = lazy(() => import('./components/ToeflTestScreen').then(m => ({ default: m.ToeflTestScreen })));
import { useTestProgress } from './hooks/useTestProgress';
import { TestProgressRestoreModal } from './components/TestProgressRestoreModal';

import { TPOCard } from './components/TPOCard';
import { TestCard } from './components/TestCard';
import { LandingPage } from './components/LandingPage';
import { LoginForm } from './components/LoginForm';
import { RadioOption } from './components/RadioOption';
import { WelcomeLandingPage } from './components/WelcomeLandingPage';

import type { TestResult } from './types/testResult';
import type { ReviewDifficulty, ReviewPatternTrainingRequest, ReviewSection, ReviewVariant } from './components/ReviewAssistantPanel';
const ReviewAssistantPanel = lazy(() => import('./components/ReviewAssistantPanel').then(m => ({ default: m.ReviewAssistantPanel })));
import { ToeflAiWidget } from './components/ToeflAiWidget';
const ReviewTrainingOverlay = lazy(() => import('./components/ReviewTrainingOverlay').then(m => ({ default: m.ReviewTrainingOverlay })));
import { ShareConfig } from './components/ShareSettings';
import { ReadDailyLifeTemplates, renderDailyLifePassage } from './components/ReadDailyLifeTemplates';
import { isContentLocked } from './utils/subscriptionUtils';
import { SERVER_BASE_URL, getServerHeaders } from './utils/apiConfig';
import { idbCacheGet, idbCacheSet, takeTpoPrefetch } from './utils/listCache';
import { isMobileViewport, hideMobileBrowserChrome, restoreBrowserChrome } from './utils/fullscreen';
import { preloadAllMedia, getCacheStats } from './utils/mediaCache';
import { ActivationModal } from './components/ActivationModal';
import { isFreeContent, checkUserAccess, invalidateUserProfileCache } from './utils/licenseUtils';
import { useSecureMode } from './hooks/useSecureMode';
import { supabase } from './utils/supabase/client';
import {
  buildGlobalSlots,
  getModuleSlots,
  findCompleteWordsQuestionForNumber,
  getQuestionRangeLabel,
  getReadingQuestionTotal,
  isCompleteWordsType,
  isModule2Question,
  normalizeCompleteWordsPassage,
  parseQuestionRange,
} from './utils/readingQuestionUtils';
import { computeChronoDisplayNumbers } from './utils/testLabel';
import { checkGradingTrigger } from './utils/gradingTrigger';

type TabType = 'Question Types' | 'TPO' | 'Test' | 'History' | 'Board' | 'Training' | 'TOEFL Prep';
type SkillType = 'Listening' | 'Reading' | 'Writing' | 'Speaking' | 'Vocabulary';
type TPORange = 'TPO 1-5';
type TestSetRange = '1-5' | '1-4' | '5-8' | '9-12' | '13-16' | '17-20';
type TestBankType = 'tpo' | 'test' | 'training';
type DeferredDataKey = 'history' | 'questionTypes' | 'training' | 'admin';

const TrainingSection = lazy(() =>
  import('./components/TrainingSection').then(module => ({ default: module.TrainingSection }))
);
const LMSSection = lazy(() =>
  import('./components/LMSSection').then(module => ({ default: module.LMSSection }))
);
const HistorySection = lazy(() =>
  import('./components/HistorySection').then(module => ({ default: module.HistorySection }))
);
const BoardSection = lazy(() =>
  import('./components/BoardSection').then(module => ({ default: module.BoardSection }))
);

function AppContent() {
  // React Router hooks
  const location = useLocation();
  const navigate = useNavigate();
  
  // Volume control
  const { isOpen: isVolumeOpen, buttonRef: volumeButtonRef, toggleVolume, closeVolume } = useVolumeControl();

  // Set document title and favicon on mount
  useEffect(() => {
    document.title = 'AllMyExam - TOEFL';

    // 시험 흐름 lazy 청크 미리 로드 — 어느 진입 경로로 들어와도 Suspense 조기 발동(React #426) 방지
    preloadTestFlowChunks();

    // Generate favicon: teal rounded square + white lightning bolt
    const canvas = document.createElement('canvas');
    canvas.width = 64;
    canvas.height = 64;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      // Rounded square background with gradient (#00cfe8 → #00a5b8)
      const r = 14;
      ctx.beginPath();
      ctx.moveTo(r, 0);
      ctx.lineTo(64 - r, 0);
      ctx.quadraticCurveTo(64, 0, 64, r);
      ctx.lineTo(64, 64 - r);
      ctx.quadraticCurveTo(64, 64, 64 - r, 64);
      ctx.lineTo(r, 64);
      ctx.quadraticCurveTo(0, 64, 0, 64 - r);
      ctx.lineTo(0, r);
      ctx.quadraticCurveTo(0, 0, r, 0);
      ctx.closePath();
      const grad = ctx.createLinearGradient(0, 0, 64, 64);
      grad.addColorStop(0, '#00cfe8');
      grad.addColorStop(1, '#00a5b8');
      ctx.fillStyle = grad;
      ctx.fill();

      // Bold white lightning bolt (thicker, sharper shape)
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.moveTo(36, 6);
      ctx.lineTo(18, 34);
      ctx.lineTo(29, 34);
      ctx.lineTo(24, 58);
      ctx.lineTo(46, 28);
      ctx.lineTo(35, 28);
      ctx.lineTo(40, 6);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.5;
      ctx.stroke();

      let link = document.querySelector("link[rel~='icon']") as HTMLLinkElement | null;
      if (!link) {
        link = document.createElement('link') as HTMLLinkElement;
        link.rel = 'icon';
        document.head.appendChild(link);
      }
      link.type = 'image/png';
      link.href = canvas.toDataURL('image/png');
    }
  }, []);

  // Landing page state
  const [showLandingPage, setShowLandingPage] = useState(false);
  const [showWelcomePage, setShowWelcomePage] = useState(true);
  
  // Login state
  const [showLoginForm, setShowLoginForm] = useState(false);
  const [showChangePassword, setShowChangePassword] = useState(false);
  const [loginFormKey, setLoginFormKey] = useState(0);
  const [isLoggedIn, setIsLoggedIn] = useState(() => {
    try { return localStorage.getItem('amx_isLoggedIn') === 'true'; } catch { return false; }
  });
  const [loggedInUserName, setLoggedInUserName] = useState<string>(() => {
    try { return localStorage.getItem('amx_userName') || ''; } catch { return ''; }
  });

  // 탭 진입은 자유롭게 — 문제 시작(Start) 시점에 launchSection에서 개별 체크

  useEffect(() => {
    // 첫 방문 자동 로그인 팝업 제거: launchSection에서 필요할 때만 표시
  }, []);
  
  // Footer visibility state
  const [isFooterVisible, setIsFooterVisible] = useState(true);
  
  // Training interface state (to hide banner)
  const [isInTrainingMode, setIsInTrainingMode] = useState(false);
  
  const [activeTab, setActiveTabRaw] = useState<TabType>('TPO');
  // 탭 전환 시 lazy 청크(LMSSection/HistorySection/TPOPage 등) 동기 마운트로 인한
  // Suspense 조기 발동(React #426)을 막기 위해 setActiveTab을 transition으로 감싼다.
  const setActiveTab = React.useCallback((tab: React.SetStateAction<TabType>) => {
    startTransition(() => {
      setActiveTabRaw(tab);
    });
  }, []);
  const [activeSkill, setActiveSkill] = useState<SkillType>('Reading');
  const [activeTPORange, setActiveTPORange] = useState<TPORange>('TPO 1-5');
  const [activeTestSetRange, setActiveTestSetRange] = useState<TestSetRange>('1-5');
  const [testBankType, setTestBankType] = useState<TestBankType>('tpo');
  const [showToelfTest, setShowToeflTest] = useState(false);
  const [currentTest, setCurrentTest] = useState<{ tpoNumber: number; section: string } | null>(null);
  
  // TPO/Test 중간 이탈 시 incomplete 저장
  const prevShowToeflTestRef = useRef(false);
  useEffect(() => {
    if (prevShowToeflTestRef.current && !showToelfTest) {
      saveIncompleteIfNeeded();
    }
    prevShowToeflTestRef.current = showToelfTest;
  }, [showToelfTest]);
  
  const [showActivationModal, setShowActivationModal] = useState(false);
  const [pendingPaidTest, setPendingPaidTest] = useState<{ testNumber: number; section: string; bankType: 'tpo' | 'test'; mode: 'start' | 'review' } | null>(null);
  const [needsSecureMode, setNeedsSecureMode] = useState(false);
  const [activationReason, setActivationReason] = useState('');

  // 보안 모드: 테스트 진행 중이고 외부 구매자이면 우클릭/F12/Ctrl+C 차단
  useEffect(() => {
    if (!showToelfTest || !isLoggedIn) { setNeedsSecureMode(false); return; }
    supabase.auth.getUser().then(({ data, error }) => {
      if (error || !data?.user) { setNeedsSecureMode(false); return; }
      Promise.resolve(supabase.from('users_profile').select('user_type').single()).then(({ data: profile }) => {
        setNeedsSecureMode(profile?.user_type === '외부구매자');
      }).catch(() => setNeedsSecureMode(false));
    }).catch(() => setNeedsSecureMode(false));
  }, [showToelfTest, isLoggedIn]);
  useSecureMode(needsSecureMode);
  
  // Sync state with URL on mount and location change
  useEffect(() => {
    const path = location.pathname;
    const params = new URLSearchParams(location.search);
    
    // Hide welcome page if not on home
    if (path !== '/') {
      setShowWelcomePage(false);
    }
    
    // Map URL to activeTab
    if (path.startsWith('/tpo-tests') || path === '/tpo' || path.startsWith('/tpo/')) {
      setActiveTab('TPO');
      setShowWelcomePage(false);
    } else if (path.startsWith('/specialized-training') || path === '/training') {
      setActiveTab('Training');
      setShowWelcomePage(false);
    } else if (path.startsWith('/question-types')) {
      setActiveTab('Question Types');
      setShowWelcomePage(false);
    } else if (path.startsWith('/history')) {
      setActiveTab('History');
      setShowWelcomePage(false);
    } else if (path.startsWith('/admin') || path.startsWith('/toefl-prep')) {
      setActiveTab('TOEFL Prep');
      setShowWelcomePage(false);
    } else if (path.startsWith('/test')) {
      setActiveTab('Test');
      setShowWelcomePage(false);
    }

    // ── OAuth Callback: process auth tokens from URL ──
    if (path === '/auth/callback') {
      supabase.auth.getSession().then(({ data }) => {
        if (data.session?.user) {
          const email = data.session.user.email || '';
          const name = data.session.user.user_metadata?.full_name || email.split('@')[0];
          setIsLoggedIn(true);
          setLoggedInUserName(name);
          setShowLoginForm(false);
          try {
            localStorage.setItem('amx_isLoggedIn', 'true');
            localStorage.setItem('amx_userName', name);
          } catch {}
        }
        navigate('/');
      });
    }
    
    // Handle specialized training sub-routes
    if (path.includes('/listening')) {
      setActiveSkill('Listening');
    } else if (path.includes('/reading')) {
      setActiveSkill('Reading');
    } else if (path.includes('/writing')) {
      setActiveSkill('Writing');
    } else if (path.includes('/speaking')) {
      setActiveSkill('Speaking');
    }
  }, [location]);

  // launchSection에서 개별 체크하므로 탭 진입은 모두 자유
  useEffect(() => {
    // no-op
  }, []);

  // ── Supabase Auth State Listener (OAuth login detection) ──
  useEffect(() => {
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === 'SIGNED_IN' && session?.user) {
        const email = session.user.email || '';
        const name = session.user.user_metadata?.full_name || email.split('@')[0];
        setIsLoggedIn(true);
        setLoggedInUserName(name);
        setShowLoginForm(false);
        try {
          localStorage.setItem('amx_isLoggedIn', 'true');
          localStorage.setItem('amx_userName', name);
        } catch {}
        invalidateAccessCache(); // 로그인 주체가 바뀌었을 수 있으니 캐시 버리고
        prewarmAccess();         // 새 세션 기준으로 미리 검사
      }
      if (event === 'SIGNED_OUT') {
        setIsLoggedIn(false);
        setLoggedInUserName('');
        try {
          localStorage.removeItem('amx_isLoggedIn');
          localStorage.removeItem('amx_userName');
        } catch {}
        invalidateAccessCache();
      }
    });
    return () => subscription.unsubscribe();
  }, []);

  // 로그인 상태(기존 세션 재방문 포함)면 접근 검사를 미리 예열해 첫 클릭 지연 제거
  useEffect(() => {
    if (isLoggedIn) prewarmAccess();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isLoggedIn]);

  const [showReadingSection, setShowReadingSection] = useState(false);
  const [showFillBlanksTest, setShowFillBlanksTest] = useState(false);
  const [showReadNoticeTest, setShowReadNoticeTest] = useState(false);
  const [showReadNoticeTest2, setShowReadNoticeTest2] = useState(false);
  const [showSocialMediaTest, setShowSocialMediaTest] = useState(false);
  const [showSocialMediaTest2, setShowSocialMediaTest2] = useState(false);
  const [showSocialMediaTest3, setShowSocialMediaTest3] = useState(false);
  const [showModule1Question16, setShowModule1Question16] = useState(false);
  const [showModule1Question17, setShowModule1Question17] = useState(false);
  const [showModule1Question18, setShowModule1Question18] = useState(false);
  const [showModule1Question19, setShowModule1Question19] = useState(false);
  const [showModule1Question20, setShowModule1Question20] = useState(false);
  const [showEndModule1, setShowEndModule1] = useState(false);
  const [showModule1Intro, setShowModule1Intro] = useState(false);
  const [showModule1Details, setShowModule1Details] = useState(false);
  const [showModule2, setShowModule2] = useState(false);
  const [showModule2FillBlanks, setShowModule2FillBlanks] = useState(false);
  // New flexible, data-driven Reading engine (replaces the fixed-slot chain above).
  // The old flags/screens above are kept only as dead fallback code; all real
  // navigation now goes through these two flags.
  const [showModule1ReadingEngine, setShowModule1ReadingEngine] = useState(false);
  const [showModule2ReadingEngine, setShowModule2ReadingEngine] = useState(false);
  const [module1LegacyKey, setModule1LegacyKey] = useState<string | undefined>(undefined);
  const [module2LegacyKey, setModule2LegacyKey] = useState<string | undefined>(undefined);
  const [showModule2Question11, setShowModule2Question11] = useState(false);
  const [showModule2Question12, setShowModule2Question12] = useState(false);
  const [showModule2Question13, setShowModule2Question13] = useState(false);
  const [showModule2Question14, setShowModule2Question14] = useState(false);
  const [showModule2Question15, setShowModule2Question15] = useState(false);
  const [showModule2Question16, setShowModule2Question16] = useState(false);
  const [showModule2Question17, setShowModule2Question17] = useState(false);
  const [showModule2Question18, setShowModule2Question18] = useState(false);
  const [showModule2Question19, setShowModule2Question19] = useState(false);
  const [showModule2Question20, setShowModule2Question20] = useState(false);
  const [showEndModule2, setShowEndModule2] = useState(false);
  const [blankAnswers, setBlankAnswers] = useState<{ [key: number]: string }>({});

  // ── Reading Progress Save/Restore ──
  const readingProgressKey = currentTest
    ? `reading_${testBankType}_${currentTest.tpoNumber}`
    : 'reading_general';

  const {
    savedProgress: readingSavedProgress,
    showRestoreModal: showReadingRestoreModal,
    saveProgress: saveReadingProgress,
    clearProgress: clearReadingProgress,
    restoreProgress: restoreReadingProgress,
    startFresh: startReadingFresh,
  } = useTestProgress({ testType: readingProgressKey, enabled: true });

  // Map current reading screen to string key for progress saving
  const getCurrentReadingScreen = (): string | null => {
    if (showModule1ReadingEngine) return module1LegacyKey || 'fillBlanks';
    if (showModule2ReadingEngine) return module2LegacyKey || 'm2FillBlanks';
    if (showFillBlanksTest) return 'fillBlanks';
    if (showReadNoticeTest) return 'readNotice1';
    if (showReadNoticeTest2) return 'readNotice2';
    if (showSocialMediaTest) return 'socialMedia1';
    if (showSocialMediaTest2) return 'socialMedia2';
    if (showSocialMediaTest3) return 'socialMedia3';
    if (showModule1Question16) return 'q16';
    if (showModule1Question17) return 'q17';
    if (showModule1Question18) return 'q18';
    if (showModule1Question19) return 'q19';
    if (showModule1Question20) return 'q20';
    if (showModule2FillBlanks) return 'm2FillBlanks';
    if (showModule2Question11) return 'm2q11';
    if (showModule2Question12) return 'm2q12';
    if (showModule2Question13) return 'm2q13';
    if (showModule2Question14) return 'm2q14';
    if (showModule2Question15) return 'm2q15';
    if (showModule2Question16) return 'm2q16';
    if (showModule2Question17) return 'm2q17';
    if (showModule2Question18) return 'm2q18';
    if (showModule2Question19) return 'm2q19';
    if (showModule2Question20) return 'm2q20';
    if (showModule2) return 'module2';
    return null;
  };

  // Restore reading screen from saved progress
  const restoreReadingScreen = (screen: string) => {
    const resetAll = () => {
      setShowFillBlanksTest(false); setShowReadNoticeTest(false); setShowReadNoticeTest2(false);
      setShowSocialMediaTest(false); setShowSocialMediaTest2(false); setShowSocialMediaTest3(false);
      setShowModule1Question16(false); setShowModule1Question17(false); setShowModule1Question18(false);
      setShowModule1Question19(false); setShowModule1Question20(false);
      setShowModule2(false); setShowModule2FillBlanks(false);
      setShowModule2Question11(false); setShowModule2Question12(false); setShowModule2Question13(false);
      setShowModule2Question14(false); setShowModule2Question15(false); setShowModule2Question16(false);
      setShowModule2Question17(false); setShowModule2Question18(false); setShowModule2Question19(false);
      setShowModule2Question20(false);
    };
    resetAll();
    setShowModule1ReadingEngine(false);
    setShowModule2ReadingEngine(false);
    const module1Keys = new Set(['fillBlanks', 'readNotice1', 'readNotice2', 'socialMedia1', 'socialMedia2', 'socialMedia3', 'q16', 'q17', 'q18', 'q19', 'q20']);
    const module2Keys = new Set(['module2', 'm2FillBlanks', 'm2q11', 'm2q12', 'm2q13', 'm2q14', 'm2q15', 'm2q16', 'm2q17', 'm2q18', 'm2q19', 'm2q20']);
    if (module1Keys.has(screen)) {
      setModule1LegacyKey(screen);
      setShowModule1ReadingEngine(true);
      setShowReadingSection(true);
      return;
    }
    if (module2Keys.has(screen)) {
      setModule2LegacyKey(screen === 'module2' ? 'm2FillBlanks' : screen);
      setShowModule2ReadingEngine(true);
      setShowReadingSection(true);
      return;
    }
    const map: Record<string, () => void> = {
      fillBlanks: () => setShowFillBlanksTest(true),
      readNotice1: () => setShowReadNoticeTest(true),
      readNotice2: () => setShowReadNoticeTest2(true),
      socialMedia1: () => setShowSocialMediaTest(true),
      socialMedia2: () => setShowSocialMediaTest2(true),
      socialMedia3: () => setShowSocialMediaTest3(true),
      q16: () => setShowModule1Question16(true),
      q17: () => setShowModule1Question17(true),
      q18: () => setShowModule1Question18(true),
      q19: () => setShowModule1Question19(true),
      q20: () => setShowModule1Question20(true),
      module2: () => setShowModule2(true),
      m2FillBlanks: () => setShowModule2FillBlanks(true),
      m2q11: () => setShowModule2Question11(true),
      m2q12: () => setShowModule2Question12(true),
      m2q13: () => setShowModule2Question13(true),
      m2q14: () => setShowModule2Question14(true),
      m2q15: () => setShowModule2Question15(true),
      m2q16: () => setShowModule2Question16(true),
      m2q17: () => setShowModule2Question17(true),
      m2q18: () => setShowModule2Question18(true),
      m2q19: () => setShowModule2Question19(true),
      m2q20: () => setShowModule2Question20(true),
    };
    map[screen]?.();
    setShowReadingSection(true);
  };

  // Auto-save reading progress when screen changes
  useEffect(() => {
    const screen = getCurrentReadingScreen();
    if (screen) {
      saveReadingProgress({ currentScreen: screen, totalQuestions: getReadingQuestionTotal(getCurrentSectionData('Reading')) });
    }
  }, [showModule1ReadingEngine, showModule2ReadingEngine, module1LegacyKey, module2LegacyKey, showFillBlanksTest, showReadNoticeTest, showReadNoticeTest2, showSocialMediaTest, showSocialMediaTest2, showSocialMediaTest3, showModule1Question16, showModule1Question17, showModule1Question18, showModule1Question19, showModule1Question20, showModule2, showModule2FillBlanks, showModule2Question11, showModule2Question12, showModule2Question13, showModule2Question14, showModule2Question15, showModule2Question16, showModule2Question17, showModule2Question18, showModule2Question19, showModule2Question20]);

  // Listening section states
  const [showReadingIntro, setShowReadingIntro] = useState(false);
  // Listening M1: single state replaces ~27 individual show* states
  const [activeListeningM1Screen, setActiveListeningM1Screen] = useState<M1Screen | null>(null);
  // Listening M2: single state replaces ~20 individual show* states
  const [activeListeningM2Screen, setActiveListeningM2Screen] = useState<M2Screen | null>(null);
  const [showVolumeModal, setShowVolumeModal] = useState(false);
  const [volume, setVolume] = useState(75);
  
  // Writing: single state replaces ~17 individual show* states
  const [activeWritingScreen, setActiveWritingScreen] = useState<WritingScreen | null>(null);
  const [module2BlankAnswers, setModule2BlankAnswers] = useState<{ [key: number]: string }>({});
  const [selectedAnswer, setSelectedAnswer] = useState<string | null>(null);
  const [selectedAnswer2, setSelectedAnswer2] = useState<string | null>(null);
  const [selectedAnswer3, setSelectedAnswer3] = useState<string | null>(null);
  const [selectedAnswer4, setSelectedAnswer4] = useState<string | null>(null);
  const [selectedAnswer5, setSelectedAnswer5] = useState<string | null>(null);
  const [selectedAnswer6, setSelectedAnswer6] = useState<string | null>(null);
  const [selectedAnswer7, setSelectedAnswer7] = useState<string | null>(null);
  const [selectedAnswer8, setSelectedAnswer8] = useState<string | null>(null);
  const [selectedAnswer9, setSelectedAnswer9] = useState<string | null>(null);
  const [selectedAnswer10, setSelectedAnswer10] = useState<string | null>(null);

  // Speaking: single state replaces ~26 individual show* states
  const [activeSpeakingScreen, setActiveSpeakingScreen] = useState<SpeakingScreen | null>(null);
  const [isReviewMode, setIsReviewMode] = useState(false);
  const [reviewTrainingRequest, setReviewTrainingRequest] = useState<ReviewPatternTrainingRequest | null>(null);
  const [isAiTutorOpen, setIsAiTutorOpen] = useState(false);
  const [currentListeningReviewScreen, setCurrentListeningReviewScreen] = useState<M1Screen | M2Screen | null>(null);
  const [currentWritingReviewScreen, setCurrentWritingReviewScreen] = useState<WritingScreen | null>(null);
  const [currentSpeakingReviewScreen, setCurrentSpeakingReviewScreen] = useState<SpeakingScreen | null>(null);

  // 리뷰 모드 표시 — 모바일에서 문제 화면의 Play Audio 알약 버튼을 CSS로 숨기기 위한 body 클래스
  useEffect(() => {
    document.body.classList.toggle('is-review-mode', isReviewMode);
    return () => { document.body.classList.remove('is-review-mode'); };
  }, [isReviewMode]);

  // Section Score States (for end-of-section result screens)
  const [showEndListening, setShowEndListening] = useState(false);
  const [showEndWriting, setShowEndWriting] = useState(false);
  const [showEndSpeaking, setShowEndSpeaking] = useState(false);
  const [showFinalResult, setShowFinalResult] = useState(false);
  const [sectionScores, setSectionScores] = useState<SectionScores>({
    reading: null,
    listening: null,
    writing: null,
    speaking: null,
  });

  // LMS Content State
  const [lmsContents, setLmsContents] = useState<LMSContent[]>([]);
  const [tpoTests, setTpoTests] = useState<TPOTest[]>([]);
  const [testTests, setTestTests] = useState<TPOTest[]>([]); // Separate state for Test page
  const [trainingTests, setTrainingTests] = useState<TPOTest[]>([]);
  const [reports, setReports] = useState<TestResult[]>([]); // Reports state
  
  // Question Types & Training Config State (persisted to Supabase)
  const [questionTypesConfig, setQuestionTypesConfig] = useState<any>(null);
  const [trainingConfig, setTrainingConfig] = useState<any>(null);
  const [trainingResults, setTrainingResults] = useState<any[]>([]);
  const [questionTypesResults, setQuestionTypesResults] = useState<any[]>([]);
  
  // Advertisement State
  const [advertisements, setAdvertisements] = useState<Advertisement[]>([]);
  
  // TOEFL Prep Password Protection
  const [showPasswordModal, setShowPasswordModal] = useState(false);
  const [passwordInput, setPasswordInput] = useState('');
  const [isPasswordCorrect, setIsPasswordCorrect] = useState(false);
  const TOEFL_PREP_PASSWORD = 'sw21qa00';
  const APP_CACHE_VERSION = 'v1';
  const APP_CACHE_TTL_MS = 30 * 60 * 1000;
  
  // Advertisements are loaded in the main loadDataFromSupabase useEffect below
  
  // Loading state for Supabase data
  const [isLoadingData, setIsLoadingData] = useState(true);
  const [dataLoadedSuccessfully, setDataLoadedSuccessfully] = useState(false);
  // 온라인/오프라인 상태 추적
  const [isOnline, setIsOnline] = useState(navigator.onLine);
  const reloadDataRef = useRef<(() => void) | null>(null);
  // Electron 자동 업데이트 알림
  const [updateVersion, setUpdateVersion] = useState<string | null>(null);
  const [updateDownloaded, setUpdateDownloaded] = useState<string | null>(null);
  const [deferredLoadStatus, setDeferredLoadStatus] = useState<Record<DeferredDataKey, 'idle' | 'loading' | 'loaded'>>({
    history: 'idle',
    questionTypes: 'idle',
    training: 'idle',
    admin: 'idle'
  });
  const skipReportsSaveRef = React.useRef(false);
  const skipStudentsSaveRef = React.useRef(false);
  const skipTestResultsSaveRef = React.useRef(false);
  // 서버에서 로드된 test-results 의 초기 개수 — 이후 저장 시 급격한 축소가 발생하면
  // 데이터 유실 신호로 경고 및 localStorage 백업으로 복구 가능.
  const loadedTestResultsCountRef = React.useRef<number>(-1);
  const TEST_RESULTS_BACKUP_KEY = 'amx_test_results_backup_v1';
  const skipQuestionTypesConfigSaveRef = React.useRef(false);
  const skipTrainingConfigSaveRef = React.useRef(false);
  const testStartTimeRef = useRef<number>(Date.now()); // 테스트 시작 시간 추적
  // Reading/Listening Module 1 채점 결과 임시 보관 — Module 2 종료 시 M1+M2 합산 표시용
  const readingM1ResultRef = useRef<{ correct: number; total: number } | null>(null);
  const listeningM1ResultRef = useRef<{ correct: number; total: number } | null>(null);
  
  // Mobile detection state
  const [isMobile, setIsMobile] = useState(false);
  
  // Mobile question navigation state - tracks if user is currently solving a question
  const [isInQuestionMode, setIsInQuestionMode] = useState(false);
  
  // Track whether user is in question mode (solving questions from Wrapper components)
  useEffect(() => {
    const inQuestion = !!(
      activeListeningM1Screen ||
      activeListeningM2Screen ||
      activeWritingScreen ||
      activeSpeakingScreen ||
      showReadingSection ||
      showReadingIntro ||
      showModule1Intro ||
      showModule1Details ||
      showModule1ReadingEngine ||
      showModule2ReadingEngine ||
      showFillBlanksTest ||
      showReadNoticeTest ||
      showReadNoticeTest2 ||
      showSocialMediaTest ||
      showSocialMediaTest2 ||
      showSocialMediaTest3 ||
      showModule1Question16 ||
      showModule1Question17 ||
      showModule1Question18 ||
      showModule1Question19 ||
      showModule1Question20 ||
      showEndModule1 ||
      showModule2 ||
      showModule2FillBlanks ||
      showModule2Question11 ||
      showModule2Question12 ||
      showModule2Question13 ||
      showModule2Question14 ||
      showModule2Question15 ||
      showModule2Question16 ||
      showModule2Question17 ||
      showModule2Question18 ||
      showModule2Question19 ||
      showModule2Question20 ||
      showEndModule2
    );
    setIsInQuestionMode(inQuestion);
  }, [
    activeListeningM1Screen, 
    activeListeningM2Screen, 
    activeWritingScreen, 
    activeSpeakingScreen, 
    showReadingSection, 
    showReadingIntro,
    showModule1Intro, 
    showModule1Details, 
    showModule1ReadingEngine,
    showModule2ReadingEngine,
    showFillBlanksTest, 
    showReadNoticeTest, 
    showReadNoticeTest2, 
    showSocialMediaTest, 
    showSocialMediaTest2,
    showSocialMediaTest3,
    showModule1Question16,
    showModule1Question17,
    showModule1Question18,
    showModule1Question19,
    showModule1Question20,
    showEndModule1,
    showModule2,
    showModule2FillBlanks,
    showModule2Question11,
    showModule2Question12,
    showModule2Question13,
    showModule2Question14,
    showModule2Question15,
    showModule2Question16,
    showModule2Question17,
    showModule2Question18,
    showModule2Question19,
    showModule2Question20,
    showEndModule2
  ]);

  // Intercept the browser Back/Forward buttons while inside a test (question mode)
  // so they navigate to the PREVIOUS/NEXT QUESTION instead of leaving the app.
  // Outside question mode (Home, History, Training, Admin, etc.) this does nothing —
  // normal browser back/forward behavior is left untouched there.
  useEffect(() => {
    if (!isInQuestionMode) return;

    // Keep a small guard window [seq 0, seq 1] so both Back and Forward always
    // have somewhere real to go, instead of leaving the app.
    let seq = 1;
    window.history.replaceState({ toeflGuard: true, seq: 0 }, '', window.location.href);
    window.history.pushState({ toeflGuard: true, seq: 1 }, '', window.location.href);

    const handlePopState = (e: PopStateEvent) => {
      if (!isInQuestionMode) return; // safety re-check at event time
      const newSeq = (e.state && typeof e.state.seq === 'number') ? e.state.seq : seq;

      if (newSeq < seq) {
        // Back button — go to previous question/screen
        window.dispatchEvent(new CustomEvent('toefl:hardware-back'));
      } else if (newSeq > seq) {
        // Forward button — go to next question/screen
        window.dispatchEvent(new CustomEvent('toefl:hardware-forward'));
      }
      seq = newSeq;

      // Replenish the guard window so the user can never actually exit the
      // app via repeated Back/Forward presses.
      seq = 1;
      window.history.replaceState({ toeflGuard: true, seq: 0 }, '', window.location.href);
      window.history.pushState({ toeflGuard: true, seq: 1 }, '', window.location.href);
    };

    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, [isInQuestionMode]);

  // Share Configuration State
  const [shareConfig, setShareConfig] = useState<ShareConfig>({
    enabled: false,
    wechatEnabled: false,
    smsEnabled: false,
    autoSend: false
  });
  
  // Test Results History State - loaded from Supabase
  const [testResults, setTestResults] = useState<TestResult[]>([]);
  
  // Vocabulary State - Initialize with 2000 words (50 days × 40 words)
  const [vocabularyWords, setVocabularyWords] = useState<SATWord[]>(() => {
    const allWords: SATWord[] = [];
    for (let day = 1; day <= 50; day++) {
      const dayWords = generateSATWordsForDay(day);
      allWords.push(...dayWords);
    }
    return allWords;
  });
  
  // Vocabulary Days State - Initialize with 50 days
  const [vocabularyDays, setVocabularyDays] = useState<VocabularyDay[]>(() => {
    return Array.from({ length: 50 }, (_, i) => ({
      id: i + 1,
      name: `DAY ${i + 1}`
    }));
  });

  // Student Management State
  const [students, setStudents] = useState<Student[]>([]);
  const [vocabularyScores, setVocabularyScores] = useState<VocabularyScore[]>([]);

  // Save students to Supabase whenever they change
  useEffect(() => {
    if (isLoadingData || !dataLoadedSuccessfully || consumeInitialSyncSkip(skipStudentsSaveRef)) return;
    if (students.length === 0) return;
    
    const saveStudents = async () => {
      try {
        const res = await fetch(
          `${SERVER_BASE_URL}/students`,
          {
            method: 'POST',
            headers: {
              ...getServerHeaders(),
              'Content-Type': 'application/json'
            },
            body: JSON.stringify(students)
          }
        );
        if (!res.ok) console.error(`❌ Error saving Students: ${res.status}`);
      } catch (error) {
        console.error('❌ Error saving Students:', error);
      }
    };
    
    scheduleDebouncedSave('students', saveStudents);
  }, [students, isLoadingData, dataLoadedSuccessfully]);

  // Save test results to Supabase whenever they change
  useEffect(() => {
    if (isLoadingData || !dataLoadedSuccessfully || consumeInitialSyncSkip(skipTestResultsSaveRef)) return;

    // 안전장치 — 갑작스러운 대량 축소(≥30% 감소 + 5개 이상 유실)는 잠재적 데이터 유실 신호.
    // 초기 로드 수(loadedTestResultsCountRef) 대비 지금 상태가 급감했으면 저장을 건너뛰고
    // localStorage 백업을 참조해 복구 안내.
    const loaded = loadedTestResultsCountRef.current;
    if (loaded > 5 && testResults.length < loaded && (loaded - testResults.length) / loaded >= 0.3) {
      console.error(
        `⚠️ [history] test-results 급감 감지 (loaded=${loaded} → now=${testResults.length}). 저장 건너뜀 — 유실 방지.`,
        `복구가 필요하면 localStorage["${TEST_RESULTS_BACKUP_KEY}"] 확인.`
      );
      return;
    }

    const saveTestResults = async () => {
      try {
        const res = await fetch(
          `${SERVER_BASE_URL}/test-results`,
          {
            method: 'POST',
            headers: {
              ...getServerHeaders(),
              'Content-Type': 'application/json'
            },
            body: JSON.stringify(testResults)
          }
        );
        if (!res.ok) console.error(`❌ Error saving Test Results: ${res.status}`);
        else {
          // 성공 시 baseline + localStorage 백업 갱신 (다음 앱 로드 시 서버 오류에 대비)
          loadedTestResultsCountRef.current = testResults.length;
          try { localStorage.setItem(TEST_RESULTS_BACKUP_KEY, JSON.stringify(testResults)); } catch { /* quota */ }
        }
      } catch (error) {
        console.error('❌ Error saving Test Results:', error);
      }
    };

    scheduleDebouncedSave('testresults', saveTestResults);
  }, [testResults, isLoadingData, dataLoadedSuccessfully]);

  // Footer auto-hide on scroll
  useEffect(() => {
    let scrollTimeout: NodeJS.Timeout;
    
    const handleScroll = () => {
      // Hide footer when scrolling
      setIsFooterVisible(false);
      
      // Clear existing timeout
      if (scrollTimeout) {
        clearTimeout(scrollTimeout);
      }
      
      // Show footer again after 2 seconds of no scrolling
      scrollTimeout = setTimeout(() => {
        setIsFooterVisible(true);
      }, 2000);
    };
    
    window.addEventListener('scroll', handleScroll, { passive: true });
    
    return () => {
      window.removeEventListener('scroll', handleScroll);
      if (scrollTimeout) {
        clearTimeout(scrollTimeout);
      }
    };
  }, []);

  const tabs: TabType[] = ['TPO', 'Test', 'Question Types', 'Training', 'History', 'Board'];
  
  // Helper function to change tab with URL navigation
  const handleTabChange = (tab: TabType) => {
    // 탭 이동(홈 복귀 포함) 시 테스트 중 숨긴 브라우저 UI(URL바·하단 툴바) 복원
    restoreBrowserChrome();

    // Check if trying to access TOEFL Prep
    if (tab === 'TOEFL Prep' && !isPasswordCorrect) {
      setShowPasswordModal(true);
      return;
    }
    
    // Always switch tab and close auth forms (consistent with desktop nav behavior)
    setActiveTab(tab);
    setShowLoginForm(false);
    
    const tabRoutes: Record<TabType, string> = {
      'TPO': '/tpo-tests',
      'Test': '/test',
      'Question Types': '/question-types',
      'Training': '/specialized-training',
      'History': '/history',
      'Board': '/board',
      'TOEFL Prep': '/admin'
    };
    navigate(tabRoutes[tab]);
    // 탭 진입은 자유 — launchSection에서 문제 시작 시점에 개별 체크
  };
  
  // Handle password verification
  const handlePasswordSubmit = () => {
    if (passwordInput === TOEFL_PREP_PASSWORD) {
      setIsPasswordCorrect(true);
      setShowPasswordModal(false);
      setPasswordInput('');
      setActiveTab('TOEFL Prep');
      navigate('/admin');
    } else {
      alert('비밀번호가 올바르지 않습니다.');
      setPasswordInput('');
    }
  };

  const getAppCacheKey = (key: string) => `app_cache_${APP_CACHE_VERSION}_${key}`;

  const loadCachedData = <T,>(key: string, allowExpired = false): T | null => {
    try {
      const raw = localStorage.getItem(getAppCacheKey(key));
      if (!raw) return null;

      const parsed = JSON.parse(raw);
      // 온라인: TTL 만료 시 캐시 삭제. 오프라인(allowExpired): 만료되어도 데이터 반환
      if (!allowExpired && Date.now() - parsed.timestamp > APP_CACHE_TTL_MS) {
        localStorage.removeItem(getAppCacheKey(key));
        return null;
      }

      return parsed.data as T;
    } catch {
      return null;
    }
  };

  const saveCachedData = (key: string, data: unknown) => {
    try {
      localStorage.setItem(
        getAppCacheKey(key),
        JSON.stringify({ data, timestamp: Date.now() })
      );
    } catch {
      // Ignore cache write failures.
    }
  };

  const consumeInitialSyncSkip = (ref: React.MutableRefObject<boolean>) => {
    if (!ref.current) return false;
    ref.current = false;
    return true;
  };

  // Debounce timers for auto-save useEffects (prevents Edge Function spam)
  const saveDebounceTimers = React.useRef<Record<string, ReturnType<typeof setTimeout>>>({});
  const scheduleDebouncedSave = (key: string, fn: () => void, delayMs = 3000) => {
    if (saveDebounceTimers.current[key]) {
      clearTimeout(saveDebounceTimers.current[key]);
    }
    saveDebounceTimers.current[key] = setTimeout(() => {
      fn();
      delete saveDebounceTimers.current[key];
    }, delayMs);
  };
  
  // Load data from Supabase on mount
  // Retry-enabled fetch for cold start resilience
  const fetchWithRetry = async (url: string, options: RequestInit, retries = 3, baseDelay = 2000): Promise<Response> => {
    for (let attempt = 1; attempt <= retries; attempt++) {
      try {
        const controller = new AbortController();
        const timeoutMs = attempt === 1 ? 15000 : 12000;
        const timeoutId = setTimeout(() => controller.abort(), timeoutMs);
        const response = await fetch(url, { ...options, signal: controller.signal });
        clearTimeout(timeoutId);
        return response;
      } catch (err: any) {
        const label = url.split('/').pop();
        const isAbort = err?.name === 'AbortError' || (err instanceof DOMException && err.code === 20);
        if (isAbort) {
          console.warn(`⚠️ ${label} attempt ${attempt}/${retries} timed out, retrying...`);
        } else {
          const errMsg = err?.message || String(err || 'unknown error');
          console.warn(`⚠️ ${label} attempt ${attempt}/${retries} failed: ${errMsg}`);
        }
        if (attempt === retries) throw err;
        await new Promise(r => setTimeout(r, baseDelay * attempt));
      }
    }
    throw new Error('fetchWithRetry: unreachable');
  };

  const getSupabaseRequestContext = () => ({
    headers: getServerHeaders(),
    baseUrl: SERVER_BASE_URL
  });

  const fetchSupabaseJson = async (endpoint: string) => {
    const { headers, baseUrl } = getSupabaseRequestContext();
    // Use simple fetch (no retry) — 404 means "not found", not a server error
    const res = await fetch(`${baseUrl}/${endpoint}`, { headers });
    if (!res.ok) {
      if (res.status === 404) return null; // 404 = data not yet created, return null (no retry)
      throw new Error(`${endpoint}: ${res.status}`);
    }
    return res.json();
  };

  // Warm up edge function and wait until it responds
  const warmUpServer = async (baseUrl: string, headers: Record<string, string>) => {
    for (let attempt = 1; attempt <= 1; attempt++) {
      try {
        const controller = new AbortController();
        const timeoutMs = 10000;
        const timeoutId = setTimeout(() => controller.abort(), timeoutMs);
        const res = await fetch(`${baseUrl}/health`, { headers, signal: controller.signal });
        clearTimeout(timeoutId);
        if (res.ok) {
          await new Promise(r => setTimeout(r, 300));
          return true;
        }
      } catch {
        // Warm-up 실패는 조용히 무시 — 실제 API 호출 시 재시도됨
      }
    }
    return false;
  };

  useEffect(() => {
    const loadDataFromSupabase = async () => {
      try {
        setIsLoadingData(true);
        
        const { headers, baseUrl } = getSupabaseRequestContext();

        // Stale-while-revalidate: TTL 이 지난 캐시라도 즉시 화면에 그리고(빈 로딩 화면 방지),
        // 서버 최신 데이터가 도착하면 바로 교체한다. (tpo-tests 응답이 ~2MB/수십 초라 캐시가 핵심)
        const cachedTpoTests = loadCachedData<TPOTest[]>('tpo-tests', true) ?? await idbCacheGet<TPOTest[]>('tpo-tests');
        const cachedTestTests = loadCachedData<TPOTest[]>('test-tests', true);
        const cachedTrainingTests = loadCachedData<TPOTest[]>('training-tests', true);
        const cachedAdvertisements = loadCachedData<Advertisement[]>('advertisements', true);

        let hasCachedData = false;
        if (Array.isArray(cachedTpoTests)) {
          setTpoTests(cachedTpoTests);
          hasCachedData = true;
        }
        if (Array.isArray(cachedTestTests)) {
          setTestTests(cachedTestTests);
          hasCachedData = true;
        }
        if (Array.isArray(cachedTrainingTests)) {
          setTrainingTests(cachedTrainingTests);
        }
        if (Array.isArray(cachedAdvertisements)) {
          setAdvertisements(cachedAdvertisements);
        }

        // ✅ Stale-while-revalidate: 캐시 데이터가 있으면 즉시 UI 표시, 네트워크는 백그라운드
        if (hasCachedData) {
          setIsLoadingData(false);
        }
        
        // Best-effort warm-up only. Do not block critical list loading on it.
        void warmUpServer(baseUrl, headers);

        let anySuccess = false;

        // Batch 1a: TPO/Test lists first for faster initial rendering.
        const batch1a = await Promise.allSettled([
          takeTpoPrefetch() ?? fetchSupabaseJson('tpo-tests'),
          fetchSupabaseJson('test-tests'),
          fetchSupabaseJson('advertisements'),
        ]);

        if (batch1a[0].status === 'fulfilled') { const d = batch1a[0].value; if (Array.isArray(d)) { setTpoTests(d); saveCachedData('tpo-tests', d); void idbCacheSet('tpo-tests', d); anySuccess = true;} }
        if (batch1a[1].status === 'fulfilled') { const d = batch1a[1].value; if (Array.isArray(d)) { setTestTests(d); saveCachedData('test-tests', d); anySuccess = true;} }
        if (batch1a[2].status === 'fulfilled') { const d = batch1a[2].value; if (Array.isArray(d)) { setAdvertisements(d); saveCachedData('advertisements', d); anySuccess = true;} }
        // 목록이 도착하면 바로 로딩 해제 — LMS/Training/History 로딩을 기다리지 않음
        setIsLoadingData(false);

        // Batch 1b: Remaining public content after the main lists are available.
        const batch1b = await Promise.allSettled([
          fetchSupabaseJson('lms-contents'),
          fetchSupabaseJson('training-tests'),
        ]);
        
        if (batch1b[0].status === 'fulfilled') { const d = batch1b[0].value; if (Array.isArray(d)) { setLmsContents(d); anySuccess = true;} }
        if (batch1b[1].status === 'fulfilled') { const d = batch1b[1].value; if (Array.isArray(d)) { setTrainingTests(d); saveCachedData('training-tests', d); anySuccess = true;} }

        // 🔄 Training 데이터 자동 복원 — 서버가 비어있고 로컬 캐시에 데이터가 남아있으면 서버로 복원
        // (kv 유실 사고 대응. 캐시까지 빈 배열로 덮어쓰기된 경우에는 CMS 재등록 필요)
        if (batch1b[1].status === 'fulfilled' && Array.isArray(batch1b[1].value) && batch1b[1].value.length === 0) {
          const cachedTraining = loadCachedData<TPOTest[]>('training-tests', true);
          if (Array.isArray(cachedTraining) && cachedTraining.length > 0) {
            let restored = 0;
            for (const test of cachedTraining) {
              try {
                const res = await fetch(`${SERVER_BASE_URL}/training-tests`, {
                  method: 'POST',
                  headers: { 'Content-Type': 'application/json', ...getServerHeaders() },
                  body: JSON.stringify(test),
                });
                if (res.ok) restored++;
              } catch (e) {
                console.warn('⚠️ Training 복원 실패:', test.testNumber, e);
              }
            }
            if (restored > 0) {
              setTrainingTests(cachedTraining);
              saveCachedData('training-tests', cachedTraining);
            }
          }
        }

        // Batch 1c: ALWAYS preload test-results on app start (prevent History overwrite by empty state)
        try {
          const resultsRes = await fetchSupabaseJson('test-results');
          if (Array.isArray(resultsRes)) {
            skipTestResultsSaveRef.current = true;
            setTestResults(resultsRes);
            loadedTestResultsCountRef.current = resultsRes.length;
            // 로컬 백업 저장 — 서버 유실 시 콘솔에서 수동 복구 가능
            try { localStorage.setItem(TEST_RESULTS_BACKUP_KEY, JSON.stringify(resultsRes)); } catch { /* quota */ }
            setDeferredLoadStatus(prev => ({ ...prev, history: 'loaded' }));
            anySuccess = true;
          } else {
            // 서버 응답이 배열이 아니면 (오류/캐시 폴백) → localStorage 백업으로 복구 시도
            try {
              const backup = JSON.parse(localStorage.getItem(TEST_RESULTS_BACKUP_KEY) || '[]');
              if (Array.isArray(backup) && backup.length > 0) {
                console.warn(`[history] 서버 응답 오류 → localStorage 백업 ${backup.length}개로 복구`);
                skipTestResultsSaveRef.current = true;
                setTestResults(backup);
                loadedTestResultsCountRef.current = backup.length;
                anySuccess = true;
              }
            } catch { /* corrupt backup */ }
          }
        } catch (e) {
          console.error('⚠️ Failed to preload test-results:', e);
        }

        if (anySuccess) {
          setDataLoadedSuccessfully(true);
        } else {
          console.error('❌ All data fetches failed - save effects will be suppressed to prevent data loss');
          // 오프라인 폴백: 만료된 캐시라도 로드해서 앱 사용 가능하게 함
          const expiredTpo = loadCachedData<TPOTest[]>('tpo-tests', true);
          const expiredTest = loadCachedData<TPOTest[]>('test-tests', true);
          const expiredTraining = loadCachedData<TPOTest[]>('training-tests', true);
          const expiredAds = loadCachedData<Advertisement[]>('advertisements', true);
          if (Array.isArray(expiredTpo)) { setTpoTests(expiredTpo);}
          if (Array.isArray(expiredTest)) { setTestTests(expiredTest);}
          if (Array.isArray(expiredTraining)) { setTrainingTests(expiredTraining); }
          if (Array.isArray(expiredAds)) { setAdvertisements(expiredAds); }
        }

        // ───────────────────────────────────────────────────────────
        //  미디어 파일 캐싱 (Electron 오프라인 지원)
        //  모든 테스트 데이터에서 이미지/오디오 URL을 추출하여
        //  IndexedDB에 다운로드 및 캐싱합니다.
        //  첫 실행 후 오프라인에서도 미디어가 작동합니다.
        // ───────────────────────────────────────────────────────────
        const allTestData = [
          ...(batch1a[0].status === 'fulfilled' && Array.isArray(batch1a[0].value) ? batch1a[0].value : []),
          ...(batch1a[1].status === 'fulfilled' && Array.isArray(batch1a[1].value) ? batch1a[1].value : []),
          ...(batch1b[1].status === 'fulfilled' && Array.isArray(batch1b[1].value) ? batch1b[1].value : []),
        ];
        if (allTestData.length > 0) {
          preloadAllMedia(allTestData, (cached, total) => {
            if (cached % 5 === 0 || cached === total) {
            }
          }).then(async () => {
            const stats = await getCacheStats();
          }).catch(err => {
            console.warn('[mediaCache] Preload error:', err);
          });
        }
        
      } catch (error) {
        console.error('❌ Error loading data from Supabase:', error);
      } finally {
        setIsLoadingData(false);
      }
    };
    
    loadDataFromSupabase();
    reloadDataRef.current = loadDataFromSupabase;
  }, []);

  // 온라인/오프라인 이벤트 리스너 — 온라인 복귀 시 자동으로 데이터 재갱신
  useEffect(() => {
    const handleOnline = () => {
      setIsOnline(true);
      reloadDataRef.current?.();
    };
    const handleOffline = () => {
      setIsOnline(false);
    };
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  // Electron 자동 업데이트 이벤트 리스너
  useEffect(() => {
    const electronAPI = (window as any).electronAPI;
    if (!electronAPI?.isElectron) return;
    electronAPI.onUpdateAvailable?.((version: string) => {
      setUpdateVersion(version);
    });
    electronAPI.onUpdateDownloaded?.((version: string) => {
      setUpdateDownloaded(version);
    });
  }, []);

  useEffect(() => {
    const loadDeferredData = async () => {
      let target: DeferredDataKey | null = null;

      if (activeTab === 'History') {
        target = 'history';
      } else if (activeTab === 'Question Types') {
        target = 'questionTypes';
      } else if (activeTab === 'Training') {
        target = 'training';
      } else if (activeTab === 'TOEFL Prep' && isPasswordCorrect) {
        target = 'admin';
      }

      if (!target || deferredLoadStatus[target] !== 'idle') {
        return;
      }

      setDeferredLoadStatus(prev => ({ ...prev, [target!]: 'loading' }));

      try {
        let loadedAnything = false;

        if (target === 'history') {
          const [resultsRes, reportsRes] = await Promise.allSettled([
            fetchSupabaseJson('test-results'),
            fetchSupabaseJson('reports')
          ]);

          if (resultsRes.status === 'fulfilled' && Array.isArray(resultsRes.value)) {
            skipTestResultsSaveRef.current = true;
            setTestResults(resultsRes.value);
            loadedAnything = true;
          }

          if (reportsRes.status === 'fulfilled' && Array.isArray(reportsRes.value)) {
            skipReportsSaveRef.current = true;
            setReports(reportsRes.value);
            loadedAnything = true;
          }
        }

        if (target === 'questionTypes') {
          const [configRes, resultsRes] = await Promise.allSettled([
            fetchSupabaseJson('question-types-config'),
            fetchSupabaseJson('question-types-results')
          ]);

          if (configRes.status === 'fulfilled' && configRes.value) {
            skipQuestionTypesConfigSaveRef.current = true;
            setQuestionTypesConfig(configRes.value);
            loadedAnything = true;
          }

          if (resultsRes.status === 'fulfilled' && Array.isArray(resultsRes.value)) {
            setQuestionTypesResults(resultsRes.value);
            loadedAnything = true;
          }
        }

        if (target === 'training') {
          const [configRes, resultsRes] = await Promise.allSettled([
            fetchSupabaseJson('training-config'),
            fetchSupabaseJson('training-results')
          ]);

          if (configRes.status === 'fulfilled' && configRes.value) {
            skipTrainingConfigSaveRef.current = true;
            setTrainingConfig(configRes.value);
            loadedAnything = true;
          }

          if (resultsRes.status === 'fulfilled' && Array.isArray(resultsRes.value)) {
            setTrainingResults(resultsRes.value);
            loadedAnything = true;
          }
        }

        if (target === 'admin') {
          const studentsRes = await fetchSupabaseJson('students').catch(() => null);

          if (Array.isArray(studentsRes)) {
            skipStudentsSaveRef.current = true;
            setStudents(studentsRes);
            loadedAnything = true;
          }
        }

        setDeferredLoadStatus(prev => ({
          ...prev,
          [target!]: loadedAnything ? 'loaded' : 'idle'
        }));
      } catch (error) {
        console.error(`❌ Error loading deferred ${target} data:`, error);
        setDeferredLoadStatus(prev => ({ ...prev, [target!]: 'idle' }));
      }
    };

    void loadDeferredData();
  }, [activeTab, deferredLoadStatus, isPasswordCorrect]);

  // Save LMS contents to Supabase whenever they change
  useEffect(() => {
    if (isLoadingData || !dataLoadedSuccessfully) return; // Don't save during initial load or if load failed
    
    const saveToSupabase = async () => {
      try {
        const res = await fetch(
          `${SERVER_BASE_URL}/lms-contents`,
          {
            method: 'POST',
            headers: {
              ...getServerHeaders(),
              'Content-Type': 'application/json'
            },
            body: JSON.stringify(lmsContents)
          }
        );
        if (!res.ok) console.error(`❌ Error saving LMS contents: ${res.status}`);
      } catch (error) {
        console.error('❌ Error saving LMS contents:', error);
      }
    };
    
    scheduleDebouncedSave('lmsContents', saveToSupabase);
  }, [lmsContents, isLoadingData, dataLoadedSuccessfully]);

  // TPO/Test/Training tests are saved by handleAddTest/handleUpdateTest as single-test payloads.
  // Do not auto-save these whole arrays: the server endpoints store one test at a time.

  // Save Reports to Supabase whenever they change
  useEffect(() => {
    if (isLoadingData || !dataLoadedSuccessfully) return;
    
    const saveToSupabase = async () => {
      try {
        const res = await fetch(
          `${SERVER_BASE_URL}/reports`,
          {
            method: 'POST',
            headers: {
              ...getServerHeaders(),
              'Content-Type': 'application/json'
            },
            body: JSON.stringify(reports)
          }
        );
        if (!res.ok) console.error(`❌ Error saving Reports: ${res.status}`);
      } catch (error) {
        console.error('❌ Error saving Reports:', error);
      }
    };
    
    scheduleDebouncedSave('reports', saveToSupabase);
  }, [reports, isLoadingData, dataLoadedSuccessfully]);

  // Save Question Types Config to Supabase (debounced 1s)
  useEffect(() => {
    if (isLoadingData || !dataLoadedSuccessfully || !questionTypesConfig || consumeInitialSyncSkip(skipQuestionTypesConfigSaveRef)) return;
    
    const timer = setTimeout(async () => {
      try {
        const res = await fetch(
          `${SERVER_BASE_URL}/question-types-config`,
          {
            method: 'POST',
            headers: {
              ...getServerHeaders(),
              'Content-Type': 'application/json'
            },
            body: JSON.stringify(questionTypesConfig)
          }
        );
        if (!res.ok) console.error(`❌ Error saving Question Types Config: ${res.status}`);
      } catch (error) {
        console.error('❌ Error saving Question Types Config:', error);
      }
    }, 1000);
    
    return () => clearTimeout(timer);
  }, [questionTypesConfig, isLoadingData, dataLoadedSuccessfully]);

  // Save Training Config to Supabase (debounced 1s)
  useEffect(() => {
    if (isLoadingData || !dataLoadedSuccessfully || !trainingConfig || consumeInitialSyncSkip(skipTrainingConfigSaveRef)) return;
    
    const timer = setTimeout(async () => {
      try {
        const res = await fetch(
          `${SERVER_BASE_URL}/training-config`,
          {
            method: 'POST',
            headers: {
              ...getServerHeaders(),
              'Content-Type': 'application/json'
            },
            body: JSON.stringify(trainingConfig)
          }
        );
        if (!res.ok) console.error(`❌ Error saving Training Config: ${res.status}`);
      } catch (error) {
        console.error('❌ Error saving Training Config:', error);
      }
    }, 1000);
    
    return () => clearTimeout(timer);
  }, [trainingConfig, isLoadingData, dataLoadedSuccessfully]);

  // Save Training Result to Supabase (single append)
  const saveTrainingResultToSupabase = async (result: any) => {
    try {
      const res = await fetch(
        `${SERVER_BASE_URL}/training-results`,
        {
          method: 'POST',
          headers: {
            ...getServerHeaders(),
            'Content-Type': 'application/json'
          },
          body: JSON.stringify(result)
        }
      );
      if (!res.ok) console.error(`❌ Error saving Training Result: ${res.status}`);
    } catch (error) {
      console.error('❌ Error saving Training Result:', error);
    }
  };

  // Save Question Types Result to Supabase (single append)
  const saveQuestionTypesResultToSupabase = async (result: any) => {
    try {
      const res = await fetch(
        `${SERVER_BASE_URL}/question-types-results`,
        {
          method: 'POST',
          headers: {
            ...getServerHeaders(),
            'Content-Type': 'application/json'
          },
          body: JSON.stringify(result)
        }
      );
      if (!res.ok) console.error(`❌ Error saving Question Types Result: ${res.status}`);
    } catch (error) {
      console.error('❌ Error saving Question Types Result:', error);
    }
  };

  // LMS Handlers
  const handleAddLMSContent = (content: LMSContent) => {
    setLmsContents([...lmsContents, content]);
  };

  const handleUpdateLMSContent = (updatedContent: LMSContent) => {
    setLmsContents(lmsContents.map(c => c.id === updatedContent.id ? updatedContent : c));
  };

  const handleDeleteLMSContent = (id: string) => {
    setLmsContents(lmsContents.filter(c => c.id !== id));
  };

  const getTestEndpoint = (testType: TPOTest['testType']) => {
    if (testType === 'TPO') return 'tpo-tests';
    if (testType === 'Training') return 'training-tests';
    return 'test-tests';
  };

  const upsertLocalTestState = (test: TPOTest) => {
    if (test.testType === 'TPO') {
      setTpoTests(prev => {
        const hasExisting = prev.some(existing => existing.id === test.id);
        return hasExisting ? prev.map(existing => existing.id === test.id ? test : existing) : [...prev, test];
      });
      return;
    }

    if (test.testType === 'Training') {
      setTrainingTests(prev => {
        const hasExisting = prev.some(existing => existing.id === test.id);
        return hasExisting ? prev.map(existing => existing.id === test.id ? test : existing) : [...prev, test];
      });
      return;
    }

    setTestTests(prev => {
      const hasExisting = prev.some(existing => existing.id === test.id);
      return hasExisting ? prev.map(existing => existing.id === test.id ? test : existing) : [...prev, test];
    });
  };

  const removeLocalTestState = (test: TPOTest) => {
    if (test.testType === 'TPO') {
      setTpoTests(prev => prev.filter(existing => existing.id !== test.id));
      return;
    }

    if (test.testType === 'Training') {
      setTrainingTests(prev => prev.filter(existing => existing.id !== test.id));
      return;
    }

    setTestTests(prev => prev.filter(existing => existing.id !== test.id));
  };

  const getCurrentResultType = (): TestResult['type'] => {
    if (testBankType === 'tpo') return 'TPO';
    if (testBankType === 'training') return 'Training';
    return 'Test';
  };

  const getCurrentTestLabel = () => {
    const currentType = getCurrentResultType();
    if (!currentTest?.tpoNumber) {
      return currentType;
    }
    // 자동배열 번호(연·월·일 시행 순서)를 모든 화면에서 동일하게 표시 — 카드/History/PDF가 같은 번호 사용
    const bank = testBankType === 'tpo' ? tpoTests
      : testBankType === 'training' ? trainingTests
      : testTests;
    const test = bank?.find(t => t.testNumber === currentTest.tpoNumber);
    if (test) {
      const displayNum = computeChronoDisplayNumbers(bank ?? [], test.testType).get(test.testNumber);
      if (displayNum) return `${currentType} ${displayNum}`;
    }
    // fallback: 내부 testNumber (이전 데이터 — year/month 미설정)
    return `${currentType} ${currentTest.tpoNumber}`;
  };

  // TPO Test Handlers
  const handleAddTest = async (test: TPOTest) => {
    try {
      const endpoint = getTestEndpoint(test.testType);
      const response = await fetch(
        `${SERVER_BASE_URL}/${endpoint}`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            ...getServerHeaders()
          },
          body: JSON.stringify(test)
        }
      );
      
      if (!response.ok) {
        throw new Error(`Failed to save test: ${response.status}`);
      }
      
      // Update local state after successful server save
      upsertLocalTestState(test);
      
    } catch (error) {
      console.error('❌ Error saving test:', error);
      alert('테스트 저장 중 오류가 발생했습니다.');
    }
  };

  const handleUpdateTest = async (updatedTest: TPOTest) => {
    try {
      const endpoint = getTestEndpoint(updatedTest.testType);
      const response = await fetch(
        `${SERVER_BASE_URL}/${endpoint}`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            ...getServerHeaders()
          },
          body: JSON.stringify(updatedTest)
        }
      );
      
      if (!response.ok) {
        throw new Error(`Failed to update test: ${response.status}`);
      }
      
      // Update local state after successful server save
      upsertLocalTestState(updatedTest);
      
    } catch (error) {
      console.error('❌ Error updating test:', error);
      alert('테스트 업데이트 중 오류가 발생했습니다.');
    }
  };

  const handleDeleteTest = async (id: string) => {
    try {
      // Find the test to determine its type and number
      const testToDelete = [...tpoTests, ...testTests, ...trainingTests].find(t => t.id === id);
      if (!testToDelete) {
        console.warn('Test not found for deletion');
        return;
      }
      
      const endpoint = getTestEndpoint(testToDelete.testType);
      const response = await fetch(
        `${SERVER_BASE_URL}/${endpoint}/${testToDelete.testNumber}`,
        {
          method: 'DELETE',
          headers: {
            ...getServerHeaders()
          }
        }
      );
      
      if (!response.ok) {
        throw new Error(`Failed to delete test: ${response.status}`);
      }
      
      // Update local state after successful server deletion
      removeLocalTestState(testToDelete);
      
    } catch (error) {
      console.error('❌ Error deleting test:', error);
      alert('테스트 삭제 중 오류가 발생했습니다.');
    }
  };

  // Clean up any Test type data that was created by the old TPO -> Test copy logic
  useEffect(() => {
    const hasTestTypeData = tpoTests.some(t => t.testType === 'Test');
    if (hasTestTypeData) {
      // Remove all Test type data, keep only TPO type
      const cleanedTests = tpoTests.filter(t => t.testType !== 'Test');
      if (cleanedTests.length !== tpoTests.length) {
        setTpoTests(cleanedTests);
      }
    }
  }, []); // Run only once on mount

  // Detect mobile screen size
  useEffect(() => {
    const checkMobile = () => {
      setIsMobile(window.innerWidth < 768);
    };
    
    checkMobile();
    window.addEventListener('resize', checkMobile);
    
    return () => window.removeEventListener('resize', checkMobile);
  }, []);

  // Vocabulary Handlers
  const handleAddWord = (word: SATWord, day: number) => {
    const insertIndex = (day - 1) * 40;
    const newWords = [...vocabularyWords];
    newWords.splice(insertIndex, 0, word);
    // Keep only 40 words per day - remove the last word if needed
    if (newWords.length > vocabularyWords.length) {
      const dayStart = (day - 1) * 40;
      const dayEnd = dayStart + 40;
      const dayWords = newWords.slice(dayStart, dayEnd + 1);
      if (dayWords.length > 40) {
        newWords.splice(dayEnd, 1);
      }
    }
    setVocabularyWords(newWords);
  };

  const handleUpdateWord = (oldWord: SATWord, newWord: SATWord, day: number) => {
    const dayStart = (day - 1) * 40;
    const dayEnd = dayStart + 40;
    const dayWords = vocabularyWords.slice(dayStart, dayEnd);
    const wordIndex = dayWords.findIndex(w => 
      w.english === oldWord.english && 
      w.korean === oldWord.korean
    );
    
    if (wordIndex !== -1) {
      const globalIndex = dayStart + wordIndex;
      const newWords = [...vocabularyWords];
      newWords[globalIndex] = newWord;
      setVocabularyWords(newWords);
    }
  };

  const handleDeleteWord = (word: SATWord, day: number) => {
    const dayStart = (day - 1) * 40;
    const dayEnd = dayStart + 40;
    const dayWords = vocabularyWords.slice(dayStart, dayEnd);
    const wordIndex = dayWords.findIndex(w => 
      w.english === word.english && 
      w.korean === word.korean
    );
    
    if (wordIndex !== -1) {
      const globalIndex = dayStart + wordIndex;
      const newWords = [...vocabularyWords];
      newWords.splice(globalIndex, 1);
      setVocabularyWords(newWords);
    }
  };

  // Vocabulary Day Handlers
  const handleAddDay = (dayName: string) => {
    const newId = vocabularyDays.length > 0 ? Math.max(...vocabularyDays.map(d => d.id)) + 1 : 1;
    const newDay: VocabularyDay = {
      id: newId,
      name: dayName
    };
    setVocabularyDays([...vocabularyDays, newDay]);
  };

  const handleUpdateDay = (dayId: number, newName: string) => {
    setVocabularyDays(vocabularyDays.map(day => 
      day.id === dayId ? { ...day, name: newName } : day
    ));
  };

  const handleDeleteDay = (dayId: number) => {
    // Delete the day and all words associated with it
    const dayIndex = vocabularyDays.findIndex(d => d.id === dayId);
    if (dayIndex === -1) return;
    
    // Remove words for this day (40 words starting at dayIndex * 40)
    const startIndex = dayIndex * 40;
    const newWords = [...vocabularyWords];
    newWords.splice(startIndex, 40);
    setVocabularyWords(newWords);
    
    // Remove the day
    setVocabularyDays(vocabularyDays.filter(d => d.id !== dayId));
  };

  // Student Management Handlers
  const handleAddStudent = (student: Omit<Student, 'id'>) => {
    const newStudent: Student = {
      id: Date.now().toString(),
      ...student
    };
    setStudents([...students, newStudent]);
  };

  const handleUpdateStudent = (student: Student) => {
    setStudents(students.map(s => s.id === student.id ? student : s));
  };

  const handleDeleteStudent = (studentId: string) => {
    // Find the student first to get their name (used as ownerName in test results)
    const studentToDelete = students.find(s => s.id === studentId);
    setStudents(students.filter(s => s.id !== studentId));

    // Cascade delete: remove all locally-stored data owned by this student
    if (studentToDelete?.name) {
      const name = studentToDelete.name;
      setTestResults(prev => prev.filter(r => r.ownerName !== name));
      // 단어 시험 점수도 학생과 함께 제거
      setVocabularyScores(prev => prev.filter((v: any) => v.studentName !== name && v.ownerName !== name));
      // 로컬 오답 노트·읽기 진행 등도 삭제 (학생 이름 스코프)
      try {
        Object.keys(localStorage).forEach(key => {
          if (key.startsWith(`wrong_notes_${name}`) || key.startsWith(`reading_progress_${name}`)) {
            localStorage.removeItem(key);
          }
        });
      } catch { /* quota/private */ }
    }
  };

  // Vocabulary Score Handlers
  const handleAddVocabularyScore = (score: Omit<VocabularyScore, 'id'>) => {
    const newScore: VocabularyScore = {
      id: Date.now().toString(),
      ...score
    };
    setVocabularyScores([...vocabularyScores, newScore]);
  };

  const handleUpdateVocabularyScore = (score: VocabularyScore) => {
    setVocabularyScores(vocabularyScores.map(s => s.id === score.id ? score : s));
  };

  const handleDeleteVocabularyScore = (scoreId: string) => {
    setVocabularyScores(vocabularyScores.filter(s => s.id !== scoreId));
  };

  // Test Result Handlers
  const handleAddTestResult = (result: Omit<TestResult, 'id'>) => {
    const newResult: TestResult = {
      id: Date.now().toString(),
      // Auto-attach ownership so each student sees only their own results
      ownerId: loggedInUserName || undefined,
      ownerName: loggedInUserName || undefined,
      bankType: result.bankType ?? (result.type === 'TPO' ? 'tpo' : result.type === 'Training' ? 'training' : 'test'),
      testNumber: result.testNumber ?? currentTest?.tpoNumber,
      ...result
    };
    setTestResults(prev => [newResult, ...prev]); // Add to beginning for latest first
  };

  // AI 채점 결과를 가장 최근 TestResult에 추가 저장
  const handleSaveAiScore = (aiScore: number, feedback: string, bandScore: number) => {
    setTestResults(prev => {
      if (prev.length === 0) return prev;
      const updated = [...prev];
      updated[0] = {
        ...updated[0],
        // 구조화된 AI 점수 필드 (History 점수 카드에서 바로 표시)
        aiScore,
        aiBandScore: bandScore,
        aiFeedback: feedback,
        wrongAnswers: [
          ...(updated[0].wrongAnswers || []),
          {
            questionId: 'ai-feedback',
            questionText: `AI 채점 점수 (Raw: ${aiScore}/30, Band: ${bandScore})`,
            userAnswer: `Band ${bandScore}`,
            correctAnswer: `${aiScore}/30`,
            explanation: feedback,
          }
        ],
        // 점수를 AI 기준으로 보정 (Raw 15~27 → 정답률 보정)
        score: Math.max(updated[0].score || 0, Math.round((aiScore / 30) * 100)),
      };
      return updated;
    });
  };

  const saveSectionResultToHistory = (
    category: 'Reading' | 'Listening' | 'Writing' | 'Speaking',
    totalQuestions: number,
    module: number = 1
  ) => {
    // Collect available selectedAnswers (1~10 in this scope, 11~20 are in nested scopes)
    // Use window.__moduleAnswers if module components have shared their answers
    const sharedAnswers = (typeof window !== 'undefined' && (window as any).__moduleAnswers) || {};
    // Reading Module 1의 Q1-10은 FillBlanks(빈칸 채우기)이므로 selectedAnswer1~10은 사용하지 않음.
    // fillBlanksAnswers에서 별도 채점. Q11-20은 sharedAnswers 사용.
    const readingTotalQuestions = category === 'Reading'
      ? getReadingQuestionTotal(getCurrentSectionData('Reading'))
      : totalQuestions;
    // 모듈 단위 저장(Listening M1/M2)에서 호출자가 totalQuestions=0을 넘기더라도
    // sharedAnswers 키만큼은 allAnswers를 확장해 응답 카운트가 0이 되지 않도록.
    const sharedAnswerMaxKey = Object.keys(sharedAnswers)
      .map(k => Number(k))
      .filter(n => Number.isFinite(n))
      .reduce((max, n) => Math.max(max, n), 0);
    let effectiveTotalQuestions = category === 'Reading'
      ? readingTotalQuestions
      : Math.max(totalQuestions, sharedAnswerMaxKey);
    const allAnswers: (string | null)[] = Array.from(
      { length: effectiveTotalQuestions },
      (_, i) => sharedAnswers[i + 1] || null,
    );

    // ── 채점 트리거 검사용 응답 문항 수 (Reading/Listening 50% 임계) ──
    // fillBlanks/Complete Words 응답은 아래 clearing 전에 미리 집계.
    const mcAnsweredCount = allAnswers.filter(
      a => a !== null && a !== undefined && String(a).trim() !== '',
    ).length;
    let fillAnsweredCount = 0;
    if (category === 'Reading') {
      const fbAnswers: Record<string, any> =
        (typeof window !== 'undefined' && (window as any).__fillBlanksAnswers) || {};
      const cwAnswers: Record<string, any> =
        (typeof window !== 'undefined' && (window as any).__completeWordsAnswers) || {};
      // Fill Blanks 응답 수
      for (const v of Object.values(fbAnswers)) {
        if (v && String(v).trim()) fillAnsweredCount++;
      }
      // Complete Words 응답 수 (각 문항별 빈칸 맵)
      for (const blankMap of Object.values(cwAnswers)) {
        for (const v of Object.values(blankMap || {})) {
          if (v && String(v).trim()) fillAnsweredCount++;
        }
      }
    }
    const totalAnsweredCount = mcAnsweredCount + fillAnsweredCount;

    // Pick the correct CMS bank based on testBankType
    const tpoNum = currentTest?.tpoNumber;
    let cmsBank: any[] = [];
    if (testBankType === 'tpo') cmsBank = tpoTests;
    else if (testBankType === 'test') cmsBank = testTests;
    else if (testBankType === 'training') cmsBank = trainingTests;
    else cmsBank = [...tpoTests, ...testTests, ...trainingTests];

    const cmsTpo = cmsBank?.find((t: any) => t.testNumber === tpoNum);
    const cmsSection = cmsTpo?.sections?.find((s: any) => s.sectionType === category);
    const allCmsQuestions = cmsSection?.questions || [];
    // Module 구분: questionType에 'module 2' 포함 여부로 필터
    const isModule2Q = (q: any) => (q?.questionType || '').toLowerCase().includes('module 2');
    const cmsQuestions = category === 'Reading'
      ? allCmsQuestions
      : module === 2
      ? allCmsQuestions.filter(isModule2Q)
      : allCmsQuestions.filter((q: any) => !isModule2Q(q));

    const completeWordsQuestions = category === 'Reading'
      ? cmsQuestions.filter((q: any) => isCompleteWordsType(q?.questionType))
      : [];

    // 전역 슬롯 — 엔진 표시 순서(M1→M2, questionNumber 오름차순)와 동일한 연속 번호.
    // History 모달/리뷰의 슬롯과 같은 기준이므로 오답·미답변 매핑이 정확히 일치한다.
    // (기존 questionNumber 직접 매칭 방식은 CW 빈칸 수가 10이 아니거나 CMS 번호가
    //  표시 위치와 어긋나는 경우(TPO2/3) 채점이 깨졌음)
    // Reading/Listening은 모듈별로 개별 저장 — 슬롯도 요청 모듈로 좁혀야
    // 다른 모듈 문항이 채점 대상에 섞이지 않는다.
    const isModuleScoped = (category === 'Reading' || category === 'Listening') && (module === 1 || module === 2);
    const allSlots = (category === 'Reading' || category === 'Listening')
      ? buildGlobalSlots(allCmsQuestions)
      : [];
    const scoringSlots = isModuleScoped
      ? getModuleSlots(allSlots, module as 1 | 2)
      : allSlots;
    const cwSlotStartByQuestion = new Map<any, number>();
    scoringSlots.forEach(s => { if (s.isCompleteWords) cwSlotStartByQuestion.set(s.question, s.start); });
    if ((category === 'Listening' || category === 'Reading') && scoringSlots.length > 0) {
      // 모듈 단위 채점 — 해당 모듈 슬롯 수가 실제 문제 수
      effectiveTotalQuestions = scoringSlots.reduce((sum, s) => sum + s.count, 0);
    }

    let correctCount = 0;
    let scoredCount = 0; // 정답이 등록된 문제 수 (CMS에 correctAnswer가 있는 문제만)
    const wrongAnswers: { questionId: string; questionText: string; userAnswer: string; correctAnswer: string; explanation?: string }[] = [];
    const answeredQuestions: number[] = []; // 실제로 응답한 문제 번호 (미답변 표시용)

    if (category === 'Reading' || category === 'Listening') {
      // 슬롯 기반 채점 — CW 슬롯은 걄뛰고(아래 빈칸 루프에서 처리), MC만 슬롯 순서대로 채점.
      // 답변 조회: Listening은 전역 번호 키, Reading은 CMS questionNumber 키로 저장되므로 둘 다 시도.
      for (const slot of scoringSlots) {
        if (slot.isCompleteWords) continue;
        const questionNumber = slot.start;
        const cmsQ = slot.question;
        const userAns = sharedAnswers[questionNumber]
          ?? sharedAnswers[String(cmsQ?.questionNumber ?? '')]
          ?? allAnswers[questionNumber - 1];
        const correctAns = cmsQ?.correctAnswer;

        if (userAns && String(userAns).trim() !== '') answeredQuestions.push(questionNumber);

        // CMS에 정답이 없으면 → 채점 불가, 오답 집계에서 제외
        if (!correctAns || correctAns === '') {
          wrongAnswers.push({
            questionId: String(questionNumber),
            questionText: cmsQ?.questionText || cmsQ?.text || `Question ${questionNumber}`,
            userAnswer: userAns || '(미답변)',
            correctAnswer: '(정답 미등록)',
            explanation: cmsQ?.explanation,
          });
          continue; // 오답/정답 카운트 증가 안 함
        }

        scoredCount++;
        if (userAns && userAns === correctAns) {
          correctCount++;
        } else {
          wrongAnswers.push({
            questionId: String(questionNumber),
            questionText: cmsQ?.questionText || cmsQ?.text || `Question ${questionNumber}`,
            userAnswer: userAns || '(미답변)',
            correctAnswer: correctAns,
            explanation: cmsQ?.explanation,
          });
        }
      }
    } else {
      // Writing / Speaking — 기존 순차 루프 유지
      for (let i = 0; i < Math.min(effectiveTotalQuestions, allAnswers.length); i++) {
        const questionNumber = i + 1;
        const cmsQ = cmsQuestions.find((q: any) => String(q?.questionNumber) === String(questionNumber)) || cmsQuestions[i];
        // CMS 문제 번호로 직접 매칭 우선 (엔진이 questionNumber 키로 저장) → 없으면 순차 슬롯 fallback
        const userAns = sharedAnswers[String(cmsQ?.questionNumber ?? '')] ?? allAnswers[i];
        const correctAns = cmsQ?.correctAnswer;

        if (userAns && String(userAns).trim() !== '') answeredQuestions.push(questionNumber);

        // CMS에 정답이 없으면 → 채점 불가, 오답 집계에서 제외
        if (!correctAns || correctAns === '') {
          wrongAnswers.push({
            questionId: String(i + 1),
            questionText: cmsQ?.questionText || cmsQ?.text || `Question ${i + 1}`,
            userAnswer: userAns || '(미답변)',
            correctAnswer: '(정답 미등록)',
            explanation: cmsQ?.explanation,
          });
          continue; // 오답/정답 카운트 증가 안 함
        }

        scoredCount++;
        if (userAns && userAns === correctAns) {
          correctCount++;
        } else {
          wrongAnswers.push({
            questionId: String(i + 1),
            questionText: cmsQ?.questionText || cmsQ?.text || `Question ${i + 1}`,
            userAnswer: userAns || '(미답변)',
            correctAnswer: correctAns,
            explanation: cmsQ?.explanation,
          });
        }
      }
    }

    const completeWordsAnswers = (typeof window !== 'undefined' && (window as any).__completeWordsAnswers) || {};
    completeWordsQuestions.forEach((completeWordsQuestion: any) => {
      const parsedCompleteWords = normalizeCompleteWordsPassage(completeWordsQuestion.passageText || '', completeWordsQuestion.blanks);
      const questionKey = String(completeWordsQuestion.id || completeWordsQuestion.questionNumber || 'complete-words');
      const range = parseQuestionRange(completeWordsQuestion.questionNumber);
      const fallbackAnswers = range && range.start <= 10
        ? ((typeof window !== 'undefined' && (window as any).__fillBlanksAnswers) || {})
        : {};
      const userAnswers = completeWordsAnswers[questionKey] || fallbackAnswers;
      // blank-N 번호는 전역 슬롯 시작 번호 기준 (엔진 표시 위치와 일치)
      // — CW 지문이 2개이거나 빈칸 수가 10이 아니어도 History 매핑이 정확함
      const slotStart = cwSlotStartByQuestion.get(completeWordsQuestion)
        ?? (range ? range.start : 1);

      parsedCompleteWords.blanks.forEach((blank, i) => {
        const userAns = userAnswers[blank.id] || userAnswers[i] || '';
        const correctAns = blank.answer;
        const questionNumber = slotStart + i;
        if (userAns && String(userAns).trim() !== '') answeredQuestions.push(questionNumber);
        if (!correctAns || correctAns === '') {
          wrongAnswers.push({
            questionId: `blank-${questionNumber}`,
            questionText: `${getQuestionRangeLabel(completeWordsQuestion)} — Blank ${i + 1}`,
            userAnswer: userAns || '(빈칸)',
            correctAnswer: '(정답 미등록)',
          });
          return;
        }
        scoredCount++;
        if (userAns && userAns.toLowerCase().trim() === correctAns.toLowerCase().trim()) {
          correctCount++;
        } else {
          wrongAnswers.push({
            questionId: `blank-${questionNumber}`,
            questionText: `${getQuestionRangeLabel(completeWordsQuestion)} — Blank ${i + 1}`,
            userAnswer: userAns || '(빈칸)',
            correctAnswer: correctAns,
          });
        }
      });
    });
    if (typeof window !== 'undefined') {
      (window as any).__fillBlanksAnswers = {};
      (window as any).__completeWordsAnswers = {};
    }

    // Writing: collect Build a Sentence answers from window.__writingBsAnswers
    if (category === 'Writing') {
      const bsAnswers = (typeof window !== 'undefined' && (window as any).__writingBsAnswers) || {};
      const cmsBsQuestions = cmsQuestions.filter((q: any) => {
        const t = (q?.questionType || '').toLowerCase();
        return t.includes('build a sentence') || t.includes('sentence');
      });
      cmsBsQuestions.forEach((q: any, i: number) => {
        const qNum = i + 1;
        const userAns = bsAnswers[qNum] || '';
        const correctAns = q.correctAnswer as string || '';
        if (userAns && String(userAns).trim() !== '') answeredQuestions.push(qNum);
        // CMS 정답 없으면 채점 불가
        if (!correctAns || correctAns === '') {
          wrongAnswers.push({
            questionId: `writing-bs-${qNum}`,
            questionText: q.questionText || `Build a Sentence Q${qNum}`,
            userAnswer: userAns || '(미답변)',
            correctAnswer: '(정답 미등록)',
          });
          return;
        }
        scoredCount++;
        if (userAns && userAns.toLowerCase().trim() === correctAns.toLowerCase().trim()) {
          correctCount++;
        } else {
          wrongAnswers.push({
            questionId: `writing-bs-${qNum}`,
            questionText: q.questionText || `Build a Sentence Q${qNum}`,
            userAnswer: userAns || '(미답변)',
            correctAnswer: correctAns,
          });
        }
      });
      if (typeof window !== 'undefined') {
        (window as any).__writingBsAnswers = {};
      }
    }

    // Clear shared answers after saving
    if (typeof window !== 'undefined') {
      (window as any).__moduleAnswers = {};
    }

    // ── Reading/Listening 50% 채점 트리거 검사 ──────────────────────────
    // 응답률 50% 미만 → 채점 신뢰도 경고를 wrongAnswers 최상단에 추가.
    // (Speaking/Writing 은 End 화면에서 100% 트리거로 AI 채점 자체가 차단됨)
    if (category === 'Reading' || category === 'Listening') {
      const trigger = checkGradingTrigger(category, {
        totalQuestions: effectiveTotalQuestions,
        answeredQuestions: totalAnsweredCount,
      });
      if (!trigger.canGrade) {
        wrongAnswers.unshift({
          questionId: 'grading-trigger-warning',
          questionText: '⚠️ 채점 신뢰도 안내 (응답률 부족)',
          userAnswer: `응답 ${totalAnsweredCount}/${effectiveTotalQuestions}문항 (${Math.round(trigger.completionRatio * 100)}%)`,
          correctAnswer: trigger.message,
        });
      }
    }

    // 점수: 정답이 등록된 문제(scoredCount)만 기준으로 계산
    // CMS에 정답이 하나도 없으면 0%로 표시 (채점 불가 상태)
    const score = scoredCount > 0 ? Math.round((correctCount / scoredCount) * 100) : 0;

    // 모듈이 있는 섹션(Reading/Listening)은 testName에 " - Module N"을 붙여
    // 모듈별 History 카드가 별개로 보이게 하고, module 필드도 함께 저장한다.
    const moduleSuffix = isModuleScoped ? ` - Module ${module}` : '';
    handleAddTestResult({
      type: getCurrentResultType(),
      category,
      testName: `${getCurrentTestLabel()} - ${category}${moduleSuffix}`,
      testNumber: currentTest?.tpoNumber,
      bankType: testBankType,
      status: 'completed',
      date: new Date().toISOString(),
      score,
      totalQuestions: effectiveTotalQuestions,
      correctAnswers: correctCount,
      wrongAnswers,
      answeredQuestions,
      answeredCount: answeredQuestions.length,
      timeSpent: Math.round((Date.now() - testStartTimeRef.current) / 1000), // 실제 소요시간(초)
      module: isModuleScoped ? (module as 1 | 2) : undefined,
    });

    // Return score data for UI display — use effectiveTotalQuestions so
    // 모듈 단위 저장(Listening M1/M2 처럼 totalQuestions=0 전달) 시에도 실제 총 문항 수가 반환된다.
    // Module 1 저장 시엔 결과를 ref에 보관해두었다가 Module 2 완료 시 M1+M2 합산 breakdown으로 반환한다.
    if (isModuleScoped && module === 1) {
      const m1 = { correct: correctCount, total: effectiveTotalQuestions };
      if (category === 'Reading') readingM1ResultRef.current = m1;
      else if (category === 'Listening') listeningM1ResultRef.current = m1;
      return m1;
    }
    if (isModuleScoped && module === 2) {
      const m1 = category === 'Reading' ? readingM1ResultRef.current : listeningM1ResultRef.current;
      const m2Correct = correctCount;
      const m2Total = effectiveTotalQuestions;
      // ref 소비 후 초기화 (다음 응시를 위해)
      if (category === 'Reading') readingM1ResultRef.current = null;
      else if (category === 'Listening') listeningM1ResultRef.current = null;
      return {
        correct: (m1?.correct ?? 0) + m2Correct,
        total: (m1?.total ?? 0) + m2Total,
        module1Correct: m1?.correct,
        module1Total: m1?.total,
        module2Correct: m2Correct,
        module2Total: m2Total,
      } as any;
    }
    return { correct: correctCount, total: effectiveTotalQuestions };
  };

  // Training Result Handler - saves to both local state and Supabase
  const handleAddTrainingResult = (result: any) => {
    const normalizedResult: Omit<TestResult, 'id'> = {
      type: 'Training',
      category: result.category || result.type || 'Training',
      testName: result.testName || result.title || 'Training',
      testNumber: result.testNumber,
      bankType: 'training',
      trainingType: result.trainingType,
      status: result.status || 'completed',
      date: result.date || result.completedAt || new Date().toISOString(),
      score: result.score ?? 0,
      totalQuestions: result.totalQuestions ?? (parseInt(result.questionCount, 10) || 0),
      correctAnswers: result.correctAnswers ?? 0,
      wrongAnswers: Array.isArray(result.wrongAnswers) ? result.wrongAnswers : [],
      timeSpent: result.timeSpent ?? 0,
    };
    const newResult = {
      id: Date.now().toString(),
      ...normalizedResult,
      savedAt: new Date().toISOString(),
      source: 'training'
    };
    setTrainingResults(prev => [newResult, ...prev]);
    saveTrainingResultToSupabase(newResult);
    // Also save to test results for unified history
    handleAddTestResult(normalizedResult);
  };

  // Question Types Result Handler - saves to both local state and Supabase
  const handleAddQuestionTypesResult = (result: any) => {
    const newResult = {
      id: Date.now().toString(),
      ...result,
      savedAt: new Date().toISOString(),
      source: 'questionTypes'
    };
    setQuestionTypesResults(prev => [newResult, ...prev]);
    saveQuestionTypesResultToSupabase(newResult);
    // Also save to test results for unified history
    handleAddTestResult(result);
  };

  // 오답 복습: History에서 선택한 결과를 review 모드로 열기
  const [pendingReviewResult, setPendingReviewResult] = useState<TestResult | null>(null);

  const handleRetryWrongAnswers = (result: TestResult) => {
    // 오답 결과를 저장 → HistorySection에서 감지하여 QuestionReviewFull 자동 오픈
    setPendingReviewResult(result);
  };

  const handleViewResultDetail = (result: TestResult) => {
    // TODO: Implement detailed result view
    alert(`상세 결과 보기 기능은 곧 구현될 예정입니다.`);
  };

  const skills: SkillType[] = ['Listening', 'Reading', 'Writing', 'Speaking'];
  const tpoRanges: TPORange[] = ['TPO 1-5'];

  // Helper function to get current test data
  const getCurrentTestData = (): TPOTest | null => {
    if (!currentTest) return null;

    const tests = testBankType === 'tpo'
      ? tpoTests
      : testBankType === 'training'
      ? trainingTests
      : testTests;
    const found = tests.find(t => t.testNumber === currentTest.tpoNumber) || null;
    if (!found) return null;
    // 자동배열 표시 번호 첨부 — PDF/카드/History가 같은 번호를 쓰도록 함 (데이터 자체는 변경 안 함)
    const displayNum = computeChronoDisplayNumbers(tests ?? [], found.testType).get(found.testNumber);
    return displayNum ? { ...found, displayNumber: displayNum } : found;
  };

  // Helper function to get current section data
  const getCurrentSectionData = (sectionType: 'Reading' | 'Listening' | 'Speaking' | 'Writing') => {
    const testData = getCurrentTestData();
    if (!testData) return null;

    return testData.sections.find(s => s.sectionType === sectionType) || null;
  };

  const getCurrentReadingQuestionTotal = () => getReadingQuestionTotal(getCurrentSectionData('Reading'));

  // Get the Nth (0-indexed) Academic Passage / Insert Text question for a given module,
  // sorted by questionNumber. This is position-based rather than fixed-number-based,
  // so it keeps working no matter what actual question numbers the CMS content uses
  // (e.g. Q16-20 or Q31-35 — both work the same way).
  const getAcademicPassageQuestionByIndex = (
    sectionType: 'Reading',
    module: 1 | 2,
    index: number
  ) => {
    const sectionData = getCurrentSectionData(sectionType);
    if (!sectionData) return null;

    const isAcademicType = (t: string) =>
      t.includes('academic reading') || t.includes('academic') ||
      t.includes('reading passage') || t.includes('insert text');

    const matches = sectionData.questions
      .filter(q => {
        const t = (q.questionType || '').toLowerCase();
        const isM2 = t.includes('module 2');
        if (module === 2 && !isM2) return false;
        if (module === 1 && isM2) return false;
        return isAcademicType(t);
      })
      .sort((a, b) => {
        const na = typeof a.questionNumber === 'number' ? a.questionNumber : parseInt(String(a.questionNumber)) || 0;
        const nb = typeof b.questionNumber === 'number' ? b.questionNumber : parseInt(String(b.questionNumber)) || 0;
        return na - nb;
      });

    return matches[index] || null;
  };

  // Get test numbers based on selected range
  const getTestNumbers = () => {
    switch (activeTestSetRange) {
      case '1-4': return [1, 2, 3, 4];
      case '5-8': return [5, 6, 7, 8];
      case '9-12': return [9, 10, 11, 12];
      case '13-16': return [13, 14, 15, 16];
      case '17-20': return [17, 18, 19, 20];
      default: return [1, 2, 3, 4];
    }
  };

  // TPO/Test 중간 이탈 시 incomplete 저장 (영역별 10% 이상 진행 시)
  // 이전엔 50% 였는데, 너무 많이 풀어야 기록에 남아서 조금만 풀어보고
  // 나간 것들이 다 유실됐음. 사용자가 자기 시도 흔적을 확인할 수 있도록
  // 10% 로 낮춤.
  const saveIncompleteIfNeeded = () => {
    try {
      const sharedAnswers = (typeof window !== 'undefined' && (window as any).__moduleAnswers) || {};
      const fillBlanksAnswers = (typeof window !== 'undefined' && (window as any).__fillBlanksAnswers) || {};
      const answeredCount = Object.keys(sharedAnswers).length + Object.keys(fillBlanksAnswers).length;
      const totalQuestions = 20; // TPO/Test 기본 20문제 기준

      if (answeredCount >= Math.max(1, Math.ceil(totalQuestions * 0.1))) {
        const section = currentTest?.section || 'Reading';
        handleAddTestResult({
          type: currentTest?.tpoNumber ? 'TPO' : 'Test',
          category: section as 'Reading' | 'Listening' | 'Writing' | 'Speaking',
          testName: `${getCurrentTestLabel()} - ${section}`,
          testNumber: currentTest?.tpoNumber,
          bankType: testBankType,
          status: 'in-progress',
          date: new Date().toISOString(),
          score: 0,
          totalQuestions,
          answeredCount,
          correctAnswers: 0,
          wrongAnswers: [],
          timeSpent: Math.round((Date.now() - testStartTimeRef.current) / 1000),
        });
      }
    } catch {}
  };

  const clearReviewContext = () => {
    setReviewTrainingRequest(null);
    setCurrentListeningReviewScreen(null);
    setCurrentWritingReviewScreen(null);
    setCurrentSpeakingReviewScreen(null);
  };

  // ───────── 유료 접근 검사 프리워밍 (검사는 그대로, 실행 시점만 앞당김) ─────────
  // 유저가 카드 고르는 사이 백그라운드로 checkUserAccess를 미리 돌려 결과를 캐시한다.
  // 클릭 시점에 신선한 결과가 있으면 대기 없이 즉시 사용, 없거나 오래됐으면 그때 await(폴백).
  // localStorage 영구 캐시: 페이지 새로고침 후에도 첫 클릭이 즉시 응답하도록 결과를 저장.
  const ACCESS_CACHE_STORAGE_KEY = 'amx_access_cache_v1';
  const accessCacheRef = useRef<{ result: Awaited<ReturnType<typeof checkUserAccess>>; at: number } | null>(null);
  const accessInflightRef = useRef<Promise<Awaited<ReturnType<typeof checkUserAccess>>> | null>(null);
  const ACCESS_CACHE_TTL = 60_000; // 60초
  const ACCESS_CACHE_REFRESH_THRESHOLD = 45_000; // 45초 경과 시 백그라운드 갱신 (stale-while-revalidate)

  // 마운트 즉시 localStorage에서 캐시 복원 (첫 클릭 대기 시간 제거)
  if (accessCacheRef.current === null) {
    try {
      const stored = localStorage.getItem(ACCESS_CACHE_STORAGE_KEY);
      if (stored) {
        const parsed = JSON.parse(stored) as { result: Awaited<ReturnType<typeof checkUserAccess>>; at: number };
        if (parsed && parsed.result && typeof parsed.at === 'number' && Date.now() - parsed.at < ACCESS_CACHE_TTL) {
          accessCacheRef.current = parsed;
        }
      }
    } catch { /* ignore */ }
  }

  /** 접근 검사를 실행하고 결과를 캐시한다. 이미 진행 중이면 그 Promise를 공유한다. */
  const runAccessCheck = (): Promise<Awaited<ReturnType<typeof checkUserAccess>>> => {
    if (accessInflightRef.current) return accessInflightRef.current;
    const p = checkUserAccess(true)
      .then((result) => {
        const entry = { result, at: Date.now() };
        accessCacheRef.current = entry;
        // localStorage에 영구 저장 (새로고침 후에도 즉시 사용)
        try { localStorage.setItem(ACCESS_CACHE_STORAGE_KEY, JSON.stringify(entry)); } catch { /* ignore */ }
        return result;
      })
      .finally(() => {
        accessInflightRef.current = null;
      });
    accessInflightRef.current = p;
    return p;
  };

  /** 백그라운드 프리워밍 (에러는 조용히 무시 — 클릭 시점 폴백이 처리)
   *  stale-while-revalidate: 45초까지는 스킵, 45~60초는 백그라운드 갱신, 60초 초과는 새 검사. */
  const prewarmAccess = () => {
    if (!isLoggedIn) return;
    const cached = accessCacheRef.current;
    if (!cached) { runAccessCheck().catch(() => {}); return; }
    const age = Date.now() - cached.at;
    if (age < ACCESS_CACHE_REFRESH_THRESHOLD) return; // 아직 충분히 신선하면 스킵
    // 만료 임박 — 백그라운드에서 미리 갱신 (현재 캐시는 계속 사용)
    runAccessCheck().catch(() => {});
  };

  // 컴포넌트 마운트 즉시 예열 — localStorage 로그인 플래그로 isLoggedIn 대기 없이
  // 백그라운드 검사를 최대한 일찍 시작. auth 세션 복원 전에 이미 검사가 진행 중.
  useEffect(() => {
    try {
      const wasLoggedIn = localStorage.getItem('amx_isLoggedIn') === 'true';
      if (wasLoggedIn && !accessCacheRef.current) {
        runAccessCheck().catch(() => {});
      }
    } catch { /* ignore */ }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /** 캐시 무효화 (활성화 성공/로그아웃 등 접근 상태가 바뀔 때 호출) */
  const invalidateAccessCache = () => {
    accessCacheRef.current = null;
    accessInflightRef.current = null;
    try { localStorage.removeItem(ACCESS_CACHE_STORAGE_KEY); } catch { /* ignore */ }
    invalidateUserProfileCache(); // 프로필 캐시도 함께 무효화
  };

  const launchSection = async (
    testNumber: number,
    section: string,
    bankType: 'tpo' | 'test',
    mode: 'start' | 'review' = 'start'
  ) => {
    // 유료 콘텐츠 접근 체크 (TPO 1-2, Test 1-2은 무료, 3과부터 로그인+수강권 필요)
    if (!isFreeContent(bankType, testNumber)) {
      // 1단계: 로그인 여부 — localStorage 기반 즉시 판단 (Supabase 호출 최소화)
      if (!isLoggedIn) {
        setPendingPaidTest({ testNumber, section, bankType, mode });
        setShowLoginForm(true);
        setLoginFormKey(prev => prev + 1);
        return;
      }

      // 2단계: 이미 활성화된 사용자라면 코드 모달 없이 바로 진입
      // 프리워밍으로 캐시된 신선한 결과가 있으면 대기 없이 즉시 사용.
      // 없거나 오래됐으면 진행 중 검사에 합류하거나 새로 실행(폴백 — 기존 동작과 동일).
      const cached = accessCacheRef.current;
      let access: Awaited<ReturnType<typeof checkUserAccess>>;
      if (cached && Date.now() - cached.at < ACCESS_CACHE_TTL) {
        access = cached.result;
      } else {
        access = await runAccessCheck();
      }
      if (access.allowed) {
        setShowActivationModal(false);
        setPendingPaidTest(null);
        proceedLaunch(testNumber, section, bankType, mode);
        return;
      }

      // 3단계: 활성화가 없거나 만료/기기 제한이면 그때만 모달 표시
      setPendingPaidTest({ testNumber, section, bankType, mode });
      setActivationReason(access.reason || '등록된 활성화 코드가 필요합니다. 코드를 입력해주세요.');
      setShowActivationModal(true);
      return;
    }
    proceedLaunch(testNumber, section, bankType, mode);
  };

  /** 실제 테스트 진입 로직 (접근 권한 통과 후) */
  const proceedLaunch = (
    testNumber: number,
    section: string,
    bankType: 'tpo' | 'test',
    mode: 'start' | 'review' = 'start'
  ) => {
    clearReviewContext();
    setIsReviewMode(mode === 'review');
    setCurrentTest({ tpoNumber: testNumber, section });
    setTestBankType(bankType);
    testStartTimeRef.current = Date.now(); // 테스트 시작 시간 기록

    // 모바일: 문제 풀기 진입 시 URL바·하단 툴바를 자동으로 접어 숨김 (상태바는 유지)
    if (isMobileViewport()) {
      hideMobileBrowserChrome();
    }

    // 섹션 전환 시 이전 섹션 화면 모두 초기화 (가림 방지)
    setShowReadingIntro(false);
    setShowToeflTest(false);
    setActiveListeningM1Screen(null);
    setActiveListeningM2Screen(null);
    setActiveWritingScreen(null);
    setActiveSpeakingScreen(null);

    // lazy 컴포넌트 마운트를 transition으로 감싸 Suspense 조기 발동(React #426) 방지
    startTransition(() => {
      if (section === 'Listening') {
        setActiveListeningM1Screen('intro');
        return;
      }

      if (section === 'Reading') {
        setShowReadingIntro(true);
        return;
      }

      if (section === 'Writing') {
        setActiveWritingScreen('intro');
        return;
      }

      if (section === 'Speaking') {
        setActiveSpeakingScreen('intro');
        return;
      }

      setShowToeflTest(true);
    });
  };

  const normalizeReviewQuestionType = (value?: string) => (value || '').toLowerCase().replace(/\([^)]*\)/g, '').replace(/\s+/g, ' ').trim();

  const questionNumberMatches = (questionNumber: TPOQuestion['questionNumber'] | undefined, targetNumber: number) => {
    if (questionNumber === undefined || questionNumber === null) return false;

    if (typeof questionNumber === 'number') {
      return questionNumber === targetNumber;
    }

    const numericValue = Number(questionNumber);
    if (!Number.isNaN(numericValue)) {
      return numericValue === targetNumber;
    }

    const rangeMatch = String(questionNumber).match(/(\d+)\s*-\s*(\d+)/);
    if (rangeMatch) {
      const start = Number(rangeMatch[1]);
      const end = Number(rangeMatch[2]);
      return targetNumber >= start && targetNumber <= end;
    }

    return String(questionNumber).includes(String(targetNumber));
  };

  const findReviewQuestion = (
    sectionType: 'Reading' | 'Listening' | 'Speaking' | 'Writing',
    typeCandidates: string[],
    targetNumber?: number
  ) => {
    const sectionData = getCurrentSectionData(sectionType);
    if (!sectionData) return null;

    const normalizedCandidates = typeCandidates.map((candidate) => normalizeReviewQuestionType(candidate));
    const typedQuestions = sectionData.questions.filter((question) => {
      const normalizedType = normalizeReviewQuestionType(question.questionType);
      return normalizedCandidates.some((candidate) => normalizedType === candidate || normalizedType.includes(candidate) || candidate.includes(normalizedType));
    });

    if (targetNumber !== undefined) {
      // 1순위 — 타입 필터 + 번호 정확 매칭
      const numberedMatch = typedQuestions.find((question) => questionNumberMatches(question.questionNumber, targetNumber));
      if (numberedMatch) return numberedMatch;
      // 2순위 — 타입 매칭이 어긋난 경우 (예: Q9가 실제로는 Campus Conversation인데
      // 매핑 표는 Listen and Response로 알고 있는 경우) 섹션 전체에서 번호로 재검색.
      // 이 fallback 이 없으면 typedQuestions[0] (엉뚱한 첫 문항)이 반환되어 dictation 스크립트가 뒤섞임.
      const numberedAny = sectionData.questions.find((question) => questionNumberMatches(question.questionNumber, targetNumber));
      if (numberedAny) return numberedAny;
    }

    return typedQuestions[0] || null;
  };

  let activeReviewPanel: { section: ReviewSection; variant: ReviewVariant; contentKey: string; questionType?: string; difficulty?: ReviewDifficulty; translationNote?: string; analysisNote?: string; vocabularyNote?: string; audioUrl?: string; scriptText?: string; sentenceTimestamps?: Array<{ start: number; end: number }>; questionData?: any } | null = null;

  if (isReviewMode) {
    const isReadingQuestionVisible = showReadingSection || showModule1ReadingEngine || showModule2ReadingEngine || showFillBlanksTest || showReadNoticeTest || showReadNoticeTest2 || showSocialMediaTest || showSocialMediaTest2 || showSocialMediaTest3 || showModule1Question16 || showModule1Question17 || showModule1Question18 || showModule1Question19 || showModule1Question20 || showModule2FillBlanks || showModule2Question11 || showModule2Question12 || showModule2Question13 || showModule2Question14 || showModule2Question15 || showModule2Question16 || showModule2Question17 || showModule2Question18 || showModule2Question19 || showModule2Question20;

    if (isReadingQuestionVisible) {
      let readingQuestionType = 'Read an Academic Passage';
      let readingQuestionCandidates = ['Read an Academic Passage', 'Academic Reading'];
      if (showFillBlanksTest || showModule2FillBlanks) readingQuestionType = 'Complete Words';
      if (showFillBlanksTest || showModule2FillBlanks) readingQuestionCandidates = ['Complete Words', 'Fill in the Blanks', 'Cloze Test'];
      else if (showReadNoticeTest || showReadNoticeTest2 || showSocialMediaTest || showSocialMediaTest2 || showSocialMediaTest3) {
        readingQuestionType = 'Read in Daily Life';
        readingQuestionCandidates = ['Read in Daily Life', 'Practical Reading', 'Functional Text'];
      }

      const reviewQuestion = findReviewQuestion('Reading', readingQuestionCandidates);
      activeReviewPanel = {
        section: 'Reading',
        variant: 'reading',
        contentKey: `reading-${currentTest?.tpoNumber ?? 'none'}-${currentTest?.section ?? 'none'}`,
        questionType: readingQuestionType,
        difficulty: reviewQuestion?.difficulty,
        translationNote: reviewQuestion?.translationNote,
        analysisNote: (reviewQuestion as any)?.analysisNote,
        vocabularyNote: reviewQuestion?.vocabularyNote,
        audioUrl: reviewQuestion?.audioUrl || undefined,
        scriptText: reviewQuestion?.scriptText || (reviewQuestion as any)?.passageText || undefined,
        questionData: reviewQuestion || undefined,
      };
    } else if (activeListeningM1Screen || activeListeningM2Screen) {
      const screen = currentListeningReviewScreen || activeListeningM2Screen || activeListeningM1Screen || 'intro';
      if (screen.startsWith('q')) {
        const qNum = parseInt(screen.replace('q', ''), 10);
        let listeningQuestionType = 'Listen and Response';
        let listeningQuestionCandidates = ['Listen and Response'];
        if (qNum >= 13 && qNum <= 16) {
          listeningQuestionType = 'Campus Conversation';
          listeningQuestionCandidates = ['Campus Conversation', 'Short Conversation'];
        } else if (qNum >= 17 && qNum <= 20) {
          listeningQuestionType = 'Announcements';
          listeningQuestionCandidates = ['Announcements'];
        } else if (qNum >= 21 && qNum <= 24) {
          listeningQuestionType = 'Academic Talk';
          listeningQuestionCandidates = ['Academic Talk', 'Academic Lecture', 'Listen and Respond'];
        } else if (qNum >= 25) {
          listeningQuestionType = 'Academic Lecture';
          listeningQuestionCandidates = ['Academic Lecture', 'Academic Talk'];
        }

        const reviewQuestion = findReviewQuestion('Listening', listeningQuestionCandidates, qNum);
        activeReviewPanel = {
          section: 'Listening',
          variant: 'listening',
          contentKey: `listening-${screen}`,
          questionType: listeningQuestionType,
          difficulty: reviewQuestion?.difficulty,
          translationNote: reviewQuestion?.translationNote,
          analysisNote: (reviewQuestion as any)?.analysisNote,
          vocabularyNote: reviewQuestion?.vocabularyNote,
          audioUrl: reviewQuestion?.audioUrl || undefined,
          scriptText: reviewQuestion?.scriptText || (reviewQuestion as any)?.passageText || undefined,
          sentenceTimestamps: reviewQuestion?.sentenceTimestamps,
          questionData: reviewQuestion || undefined,
        };
      }
    } else if (activeWritingScreen) {
      const screen = currentWritingReviewScreen || activeWritingScreen;
      const isBs = screen.startsWith('bs-q');
      const isEmail = screen.startsWith('email-q');
      const isDisc = screen.startsWith('academic-q');
      if (isBs || isEmail || isDisc) {
        const variant: ReviewVariant = isBs ? 'writing-basic' : 'writing-guided';
        let writingQuestionType = 'Build a Sentence';
        let writingQuestionCandidates = ['Build a Sentence'];
        let targetQuestionNumber = Number(screen.replace(/\D/g, '')) || undefined;
        if (isEmail) {
          writingQuestionType = 'Write an Email';
          writingQuestionCandidates = ['Write an Email'];
        } else if (isDisc) {
          writingQuestionType = 'Academic Discussion';
          writingQuestionCandidates = ['Academic Discussion'];
        }

        const reviewQuestion = findReviewQuestion('Writing', writingQuestionCandidates, targetQuestionNumber);
        activeReviewPanel = {
          section: 'Writing',
          variant,
          contentKey: `writing-${screen}`,
          questionType: writingQuestionType,
          difficulty: reviewQuestion?.difficulty,
          questionData: reviewQuestion || undefined,
        };
      }
    } else if (activeSpeakingScreen) {
      const screen = currentSpeakingReviewScreen || activeSpeakingScreen;
      const isRepeat = screen.startsWith('repeat-q');
      const isInterview = screen.startsWith('interview-q');
      if (isRepeat || isInterview) {
        const variant: ReviewVariant = isRepeat ? 'speaking-repeat' : 'speaking-interview';
        const questionNumber = parseInt(screen.replace(/\D/g, ''), 10);
        const speakingQuestionType = isRepeat ? 'Listen and Repeat' : 'Take an Interview';
        const speakingQuestionCandidates = isRepeat
          ? ['Listen and Repeat', 'Listen and Speak', 'Independent Task']
          : ['Take an Interview', 'Integrated (Read)', 'Integrated Task - Reading/Listening'];
        const reviewQuestion = findReviewQuestion('Speaking', speakingQuestionCandidates, questionNumber);
        activeReviewPanel = {
          section: 'Speaking',
          variant,
          contentKey: `speaking-${screen}`,
          questionType: speakingQuestionType,
          difficulty: reviewQuestion?.difficulty,
          audioUrl: reviewQuestion?.audioUrl || undefined,
          scriptText: reviewQuestion?.scriptText || (reviewQuestion as any)?.passageText || (reviewQuestion as any)?.questionText || undefined,
          sentenceTimestamps: reviewQuestion?.sentenceTimestamps,
          translationNote: reviewQuestion?.translationNote,
          analysisNote: (reviewQuestion as any)?.analysisNote,
          vocabularyNote: reviewQuestion?.vocabularyNote,
          questionData: reviewQuestion || undefined,
        };
      }
    }
  }

  // Show welcome landing page first
  if (showWelcomePage && location.pathname === '/') {
    return <WelcomeLandingPage onStartPractice={() => {
      setShowWelcomePage(false);
      navigate('/tpo-tests');
    }} />;
  }

  // Show landing page if requested
  if (showLandingPage) {
    return <LandingPage onStartTest={() => {
      setShowLandingPage(false);
      navigate('/tpo-tests');
    }} />;
  }

  // Read Notice Test Screen 2 Component (Next question)
  const ReadNoticeTestScreen2 = () => {
    const correctAnswer2 = "By using the Municipal Charter app";
    const answerOptions2 = [
      "By visiting a Municipal Charter office",
      "By accessing the Municipal Charter website",
      "By using the Municipal Charter app",
      "By calling a Municipal Charter customer service representative"
    ];

    // CMS PRIORITY: load same Daily Life question data (Q12 or second Daily Life question)
    const sectionData2 = getCurrentSectionData('Reading');
    // CMS PRIORITY: 번호로 먼저 찾기 (Q12) → 없으면 타입으로 찾기
    const dailyLifeQ2 = sectionData2?.questions.find(q =>
      String(q.questionNumber) === '12' || q.questionNumber === 12
    ) || sectionData2?.questions.filter(q => {
      const t = (q.questionType || '').toLowerCase();
      return t.includes('daily life') || t.includes('read in daily life') ||
        t.includes('practical reading') || t.includes('functional text') ||
        t.includes('notice') || t.includes('실용문');
    })[1] || null;

    const cmsNoticeTitle = dailyLifeQ2?.passageTitle || null;
    const cmsNoticeText = dailyLifeQ2?.passageText || null;
    const cmsQuestionText2 = dailyLifeQ2?.questionText || null;
    const cmsAnswerOptions2 = (dailyLifeQ2?.options && dailyLifeQ2.options.length > 0)
      ? dailyLifeQ2.options : null;

    const handleAnswerSelect2 = (answer: string) => {
      setSelectedAnswer2(answer);
    };

    return (
      <div className="fixed inset-0 bg-white z-50 flex flex-col">
        {/* Header */}
        <div className="flex bg-[#1e6b73] h-12 sm:h-16 items-center justify-between px-2 sm:px-8 shadow-lg">
          <div className="flex items-center shrink-0">
            <div className="text-white text-sm sm:text-2xl font-['Inter',_sans-serif] font-bold tracking-wide cursor-pointer hover:opacity-80 transition-opacity leading-tight flex items-center gap-1.5" onClick={() => { setShowReadNoticeTest2(false); setShowReadNoticeTest(false); setShowFillBlanksTest(false); setShowReadingSection(false); setShowToeflTest(false); if (testBankType === 'tpo') { handleTabChange('TPO'); } else { handleTabChange('Test'); } }} title="홈으로 이동" role="button" aria-label="홈으로 이동"><svg className="w-4 h-4 md:w-5 md:h-5 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M3 11.5L12 4l9 7.5"/><path d="M5.5 10.5V20h13v-9.5"/><path d="M10 20v-5.5h4V20"/></svg><span>*toefl ibt</span></div>
          </div>
          <div className="flex items-center gap-1.5 sm:gap-3">
            <button ref={volumeButtonRef} onClick={toggleVolume} className="flex items-center gap-1 sm:gap-3 bg-[#0A6068] border border-white rounded-lg px-2 sm:px-5 py-1.5 sm:py-2 hover:bg-[#084d52] transition-colors">
              <span className="text-white font-['Inter',_sans-serif] font-semibold text-xs sm:text-base">Volume</span>
              <svg className="w-4 h-4 sm:w-5 sm:h-5" viewBox="0 0 24 24" fill="white"><path d="M3 9v6h4l5 5V4L7 9H3zm13.5 3c0-1.77-1.02-3.29-2.5-4.03v8.05c1.48-.73 2.5-2.25 2.5-4.02zM14 3.23v2.06c2.89.86 5 3.54 5 6.71s-2.11 5.85-5 6.71v2.06c4.01-.91 7-4.49 7-8.77s-2.99-7.86-7-8.77z"/></svg>
            </button>
            <button className="hidden sm:flex items-center gap-2 bg-[#0A6068] border border-white rounded-lg px-5 py-2 hover:bg-[#084d52] transition-colors" onClick={() => { setShowReadNoticeTest2(false); setShowReadNoticeTest(true); }}>
              <svg className="w-4 h-4" viewBox="0 0 24 24" fill="white"><path d="M15.41 7.41L14 6l-6 6 6 6 1.41-1.41L10.83 12z"/></svg>
              <span className="text-white font-['Inter',_sans-serif] font-semibold text-base">Back</span>
            </button>
            <button className="flex items-center gap-1 sm:gap-2 bg-white border-2 border-[#0A6068] rounded-lg px-2 sm:px-5 py-1.5 sm:py-2 hover:bg-gray-100 transition-colors" onClick={() => { setShowReadNoticeTest2(false); setShowSocialMediaTest(true); }}>
              <span className="text-[#0A6068] font-['Inter',_sans-serif] font-semibold text-xs sm:text-base">Next</span>
              <svg className="w-3.5 h-3.5 sm:w-4 sm:h-4" viewBox="0 0 24 24" fill="#0A6068"><path d="M8.59 16.59L10 18l6-6-6-6-1.41 1.41L13.17 12z"/></svg>
            </button>
          </div>
        </div>

        {/* Navigation tabs */}
        <div className="bg-white border-b border-gray-300">
          <div className="px-3 sm:px-8 py-2 sm:py-3">
            <div className="flex gap-4 sm:gap-8">
              <div className="text-gray-700 font-['Inter',_sans-serif] text-sm sm:text-base font-bold border-b-2 border-[#1e6b73] pb-2">Reading</div>
              <div className="text-gray-500 text-xs sm:text-sm font-['Inter',_sans-serif] font-medium self-end pb-2">Question 12 of 20</div>
            </div>
          </div>
        </div>

        {/* Main content */}
        <div className="flex-1 overflow-auto bg-white border border-black">
          <h1 className="hidden sm:block text-xl md:text-2xl lg:text-3xl font-['Inter',_sans-serif] font-bold text-black py-6 lg:py-8 text-center">
            {getDailyLifePageTitle(cmsNoticeTitle, cmsNoticeText)}
          </h1>
          
          <ResizableReadingLayout
            passageTitle={getDailyLifePageTitle(cmsNoticeTitle, cmsNoticeText)}
            passageSummary={<><strong>Municipal Charter</strong><br/>Sign up for paperless billing statements today.</>}
            questionInfo="2/2"
            onBack={() => { setShowReadNoticeTest2(false); setShowReadNoticeTest(true); }}
            onPrev={() => { setShowReadNoticeTest2(false); setShowReadNoticeTest(true); }}
            onNext={() => { setShowReadNoticeTest2(false); setShowSocialMediaTest(true); }}
            onSubmit={() => { setShowReadNoticeTest2(false); setShowSocialMediaTest(true); }}
            leftContent={
              <div className="ml-0 md:ml-4 lg:ml-12">
                {cmsNoticeText
                  ? (renderDailyLifePassage(cmsNoticeText) ?? (
                      <div className="border-[1px] md:border-[2px] lg:border-[3px] border-black p-2 md:p-4 lg:p-6">
                        <div className="border-[1px] md:border-2 border-black p-2 md:p-4 lg:p-6">
                          <p className="text-base font-['Inter',_sans-serif] leading-relaxed whitespace-pre-line">{cmsNoticeText}</p>
                        </div>
                      </div>
                    ))
                  : (
                    <div className="border-[1px] md:border-[2px] lg:border-[3px] border-black p-2 md:p-4 lg:p-6">
                      <div className="border-[1px] md:border-2 border-black p-2 md:p-4 lg:p-6">
                        <h2 className="text-lg md:text-xl lg:text-2xl font-['Inter',_sans-serif] font-bold text-black text-center mb-2 md:mb-4 lg:mb-6">Municipal Charter</h2>
                        <p className="text-base md:text-base text-center font-['Inter',_sans-serif] font-bold text-black mb-2 md:mb-4 lg:mb-6">Sign up for paperless billing statements today.</p>
                        <p className="text-base md:text-base font-['Inter',_sans-serif] leading-relaxed text-black">
                        Safe, convenient, easy. Enroll in paperless billing to receive monthly savings account statements in an electronic PDF document. Access your Municipal Charter account through the mobile app and select account preferences in the upper right-hand corner to enroll.
                        </p>
                      </div>
                    </div>
                  )
                }
              </div>
            }
            rightContent={
              <>
                <h3 className="text-lg sm:text-xl md:text-2xl font-['Inter',_sans-serif] font-bold text-black mb-4 md:mb-8 lg:mb-10">
                  {cmsQuestionText2 || "How can customers enroll in paperless billing?"}
                </h3>
                <div className="space-y-4 md:space-y-4 lg:space-y-6">
                  {(cmsAnswerOptions2 || answerOptions2).map((option, index) => (
                    <RadioOption
                      key={index}
                      id={`option2-${index}`}
                      name="business-type-2"
                      value={option}
                      checked={selectedAnswer2 === option}
                      onChange={() => handleAnswerSelect2(option)}
                      label={option.replace(/^[A-D]\.\s*/, '')}
                    />
                  ))}
                </div>
              </>
            }
          />
        </div>
        
        <MobileQuestionNav 
          onBack={() => {
            setShowReadNoticeTest2(false);
            setShowReadNoticeTest(true);
          }}
          onHome={() => {
            setShowReadNoticeTest2(false);
            setShowReadNoticeTest(false);
            setShowFillBlanksTest(false);
            setShowReadingSection(false);
            setShowToeflTest(false);
            if (testBankType === 'tpo') {
              handleTabChange('TPO');
            } else {
              handleTabChange('Test');
            }
          }}
          onNext={() => {
            setShowReadNoticeTest2(false);
            setShowSocialMediaTest(true);
          }}
        />
      </div>
    );
  };

  // Read Social Media Test Screen Component (Question 13)
  const ReadSocialMediaTestScreen = () => {
    // CMS PRIORITY: 번호(13)로 먼저 찾기 — 하드코어 fallback 제거, CMS 데이터만 사용
    const sectionData13 = getCurrentSectionData('Reading');
    const cmsQ13 = sectionData13?.questions.find(q =>
      String(q.questionNumber) === '13' || q.questionNumber === 13
    ) || null;

    const cmsPassage13   = cmsQ13?.passageText   || null;
    const cmsTitle13     = cmsQ13?.passageTitle   || null;
    const cmsQuestion13  = cmsQ13?.questionText   || null;
    const cmsOptions13   = (cmsQ13?.options && cmsQ13.options.length > 0) ? cmsQ13.options : null;

    const answerOptions3 = cmsOptions13 || [];

    const handleAnswerSelect3 = (answer: string) => {
      setSelectedAnswer3(answer);
    };

    return (
      <div className="fixed inset-0 bg-white z-50 flex flex-col">
        {/* Header */}
        <div className="bg-[#1e6b73] h-16 flex items-center justify-between px-8 shadow-lg">
          <div className="flex items-center">
            <div 
              className="text-white text-2xl font-['Inter',_sans-serif] font-bold tracking-wide cursor-pointer hover:opacity-80 transition-opacity flex items-center gap-1.5"
              onClick={() => {
                setShowSocialMediaTest(false);
                setShowReadNoticeTest2(false);
                setShowReadNoticeTest(false);
                setShowFillBlanksTest(false);
                setShowReadingSection(false);
                setShowToeflTest(false);
                if (testBankType === 'tpo') {
                  handleTabChange('TPO');
                } else {
                  handleTabChange('Test');
                }
              }}
             title="홈으로 이동" role="button" aria-label="홈으로 이동"><svg className="w-4 h-4 md:w-5 md:h-5 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M3 11.5L12 4l9 7.5"/><path d="M5.5 10.5V20h13v-9.5"/><path d="M10 20v-5.5h4V20"/></svg><span>*toefl ibt</span></div>
          </div>
          <div className="flex items-center gap-3">
            {/* Volume Button */}
            <button ref={volumeButtonRef} onClick={toggleVolume} className="flex items-center gap-3 bg-[#0A6068] border border-white rounded-lg px-5 py-2 hover:bg-[#084d52] transition-colors">
              <span className="text-white font-['Inter',_sans-serif] font-semibold text-base">Volume</span>
              <svg className="w-5 h-5" viewBox="0 0 24 24" fill="white">
                <path d="M3 9v6h4l5 5V4L7 9H3zm13.5 3c0-1.77-1.02-3.29-2.5-4.03v8.05c1.48-.73 2.5-2.25 2.5-4.02zM14 3.23v2.06c2.89.86 5 3.54 5 6.71s-2.11 5.85-5 6.71v2.06c4.01-.91 7-4.49 7-8.77s-2.99-7.86-7-8.77z"/>
              </svg>
            </button>
            
            {/* Back Button */}
            <button 
              className="flex items-center gap-2 bg-[#0A6068] border border-white rounded-lg px-5 py-2 hover:bg-[#084d52] transition-colors"
              onClick={() => {
                setShowSocialMediaTest(false);
                setShowReadNoticeTest2(true);
              }}
            >
              <svg className="w-4 h-4" viewBox="0 0 24 24" fill="white">
                <path d="M15.41 7.41L14 6l-6 6 6 6 1.41-1.41L10.83 12z"/>
              </svg>
              <span className="text-white font-['Inter',_sans-serif] font-semibold text-base">Back</span>
            </button>
            
            {/* Next Button */}
            <button 
              className="flex items-center gap-2 bg-white border-2 border-[#0A6068] rounded-lg px-5 py-2 hover:bg-gray-100 transition-colors"
              onClick={() => {
                setShowSocialMediaTest(false);
                setShowSocialMediaTest2(true);
              }}
            >
              <span className="text-[#0A6068] font-['Inter',_sans-serif] font-semibold text-base">Next</span>
              <svg className="w-4 h-4" viewBox="0 0 24 24" fill="#0A6068">
                <path d="M8.59 16.59L10 18l6-6-6-6-1.41 1.41L13.17 12z"/>
              </svg>
            </button>
          </div>
        </div>

        {/* Navigation tabs */}
        <div className="bg-white border-b border-gray-300">
          <div className="px-3 md:px-8 py-3">
            <div className="flex gap-4 md:gap-8">
              <div className="text-gray-700 font-['Inter',_sans-serif] font-bold border-b-2 border-[#1e6b73] pb-2">
                Reading
              </div>
              <div className="text-gray-500 text-sm font-['Inter',_sans-serif] font-medium self-end pb-2">
                Question 13 of 20
              </div>
            </div>
          </div>
        </div>

        {/* Main content */}
        <div className="flex-1 overflow-auto bg-white border border-black">
          <h1 className="text-lg sm:text-xl md:text-2xl lg:text-3xl font-['Inter',_sans-serif] font-bold text-black py-3 md:py-6 lg:py-8 text-center">
            {getDailyLifePageTitle(cmsTitle13, cmsPassage13)}
          </h1>
          
          <ResizableReadingLayout
            leftContent={
              <div className="relative w-full">
                {/* CMS PRIORITY: render template if CMS data exists */}
                {cmsPassage13
                  ? (renderDailyLifePassage(cmsPassage13) ?? (
                      <div className="border-2 border-gray-200 rounded-lg p-4">
                        <p className="font-['Inter',_sans-serif] text-sm whitespace-pre-wrap">{cmsPassage13}</p>
                      </div>
                    ))
                  : (
                    /* Hardcoded fallback: original social media post UI */
                    <div className="relative bg-[#B3B3B3] border border-black rounded-xl p-2 md:p-4">
                      <div className="bg-white border border-black rounded-lg">
                        <div className="bg-[#0A5E63] h-9 md:h-11 rounded-t-lg flex items-center px-2 md:px-4 relative justify-between">
                          <span className="text-white text-xs font-bold">Community Forum</span>
                        </div>
                        <div className="p-3 md:p-5">
                          <div className="flex items-center gap-2 mb-3">
                            <div className="w-8 h-8 md:w-10 md:h-10 rounded-full bg-[#F4A261] flex items-center justify-center">
                              <span className="text-white font-bold text-sm">S</span>
                            </div>
                            <span className="text-sm md:text-base font-['Inter',_sans-serif] font-bold">Sofia Baker</span>
                          </div>
                          <div className="text-xs sm:text-sm md:text-base font-['Inter',_sans-serif] leading-relaxed space-y-2">
                            <p>Every Saturday, our local farmer's market is the place to be! Fresh fruits, veggies, homemade goodies, and unique crafts await you. The Thompson family's organic produce is a must-try, known for its quality and cordial service.</p>
                            <p>Don't miss the bakery stall—get there early for the best bread and pastries, including gluten-free and vegan options.</p>
                            <p>In addition to food, the market sells handmade crafts like jewelry, pottery, and textiles. Plus, enjoy live music while you shop!</p>
                          </div>
                        </div>
                      </div>
                    </div>
                  )
                }
              </div>
            }
            rightContent={
              <>
                <h3 className="text-base sm:text-lg md:text-xl font-['Inter',_sans-serif] font-bold text-black mb-4 md:mb-8 lg:mb-10">
                  {cmsQuestion13 || "What is the main purpose of the post?"}
                </h3>
                
                <div className="space-y-3 md:space-y-4 lg:space-y-6">
                  {answerOptions3.map((option, index) => (
                    <RadioOption
                      key={index}
                      id={`option3-${index}`}
                      name="social-media-purpose"
                      value={option}
                      checked={selectedAnswer3 === option}
                      onChange={() => handleAnswerSelect3(option)}
                      label={option.replace(/^[A-D]\.\s*/, '')}
                      size="sm"
                    />
                  ))}
                </div>
              </>
            }
          />
        </div>
        
        <MobileQuestionNav 
          onBack={() => {
            setShowSocialMediaTest(false);
            setShowReadNoticeTest2(true);
          }}
          onHome={() => {
            setShowSocialMediaTest(false);
            setShowReadNoticeTest2(false);
            setShowReadNoticeTest(false);
            setShowFillBlanksTest(false);
            setShowReadingSection(false);
            setShowToeflTest(false);
            if (testBankType === 'tpo') {
              handleTabChange('TPO');
            } else {
              handleTabChange('Test');
            }
          }}
          onNext={() => {
            setShowSocialMediaTest(false);
            setShowSocialMediaTest2(true);
          }}
        />
      </div>
    );
  };

  // Read Social Media Test Screen Component (Question 14)
  const ReadSocialMediaTest2Screen = () => {
    // CMS PRIORITY: 번호(14)로 먼저 찾기 — 하드코어 fallback 제거, CMS 데이터만 사용
    const sectionDataQ14 = getCurrentSectionData('Reading');
    const cmsQ14 = sectionDataQ14?.questions.find(q =>
      String(q.questionNumber) === '14' || q.questionNumber === 14
    ) || null;
    const cmsPassage14   = cmsQ14?.passageText   || null;
    const cmsTitle14     = cmsQ14?.passageTitle   || null;
    const cmsQuestion14  = cmsQ14?.questionText   || null;
    const answerOptions4 = (cmsQ14?.options && cmsQ14!.options!.length > 0)
      ? cmsQ14!.options! : [];

    const handleAnswerSelect4 = (answer: string) => {
      setSelectedAnswer4(answer);
    };

    return (
      <div className="fixed inset-0 bg-white z-50 flex flex-col">
        {/* Header */}
        <div className="bg-[#1e6b73] h-16 flex items-center justify-between px-8 shadow-lg">
          <div className="flex items-center">
            <div 
              className="text-white text-2xl font-['Inter',_sans-serif] font-bold tracking-wide cursor-pointer hover:opacity-80 transition-opacity flex items-center gap-1.5"
              onClick={() => {
                setShowSocialMediaTest2(false);
                setShowReadNoticeTest2(false);
                setShowReadNoticeTest(false);
                setShowFillBlanksTest(false);
                setShowReadingSection(false);
                setShowToeflTest(false);
                if (testBankType === 'tpo') {
                  handleTabChange('TPO');
                } else {
                  handleTabChange('Test');
                }
              }}
             title="홈으로 이동" role="button" aria-label="홈으로 이동"><svg className="w-4 h-4 md:w-5 md:h-5 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M3 11.5L12 4l9 7.5"/><path d="M5.5 10.5V20h13v-9.5"/><path d="M10 20v-5.5h4V20"/></svg><span>*toefl ibt</span></div>
          </div>
          <div className="flex items-center gap-3">
            {/* Volume Button */}
            <button ref={volumeButtonRef} onClick={toggleVolume} className="flex items-center gap-3 bg-[#0A6068] border border-white rounded-lg px-5 py-2 hover:bg-[#084d52] transition-colors">
              <span className="text-white font-['Inter',_sans-serif] font-semibold text-base">Volume</span>
              <svg className="w-5 h-5" viewBox="0 0 24 24" fill="white">
                <path d="M3 9v6h4l5 5V4L7 9H3zm13.5 3c0-1.77-1.02-3.29-2.5-4.03v8.05c1.48-.73 2.5-2.25 2.5-4.02zM14 3.23v2.06c2.89.86 5 3.54 5 6.71s-2.11 5.85-5 6.71v2.06c4.01-.91 7-4.49 7-8.77s-2.99-7.86-7-8.77z"/>
              </svg>
            </button>
            
            {/* Back Button */}
            <button 
              className="flex items-center gap-2 bg-[#0A6068] border border-white rounded-lg px-5 py-2 hover:bg-[#084d52] transition-colors"
              onClick={() => {
                setShowSocialMediaTest2(false);
                setShowSocialMediaTest(true);
              }}
            >
              <svg className="w-4 h-4" viewBox="0 0 24 24" fill="white">
                <path d="M15.41 7.41L14 6l-6 6 6 6 1.41-1.41L10.83 12z"/>
              </svg>
              <span className="text-white font-['Inter',_sans-serif] font-semibold text-base">Back</span>
            </button>
            
            {/* Next Button */}
            <button 
              className="flex items-center gap-2 bg-white border-2 border-[#0A6068] rounded-lg px-5 py-2 hover:bg-gray-100 transition-colors"
              onClick={() => {
                setShowSocialMediaTest2(false);
                setShowSocialMediaTest3(true);
              }}
            >
              <span className="text-[#0A6068] font-['Inter',_sans-serif] font-semibold text-base">Next</span>
              <svg className="w-4 h-4" viewBox="0 0 24 24" fill="#0A6068">
                <path d="M8.59 16.59L10 18l6-6-6-6-1.41 1.41L13.17 12z"/>
              </svg>
            </button>
          </div>
        </div>

        {/* Navigation tabs */}
        <div className="bg-white border-b border-gray-300">
          <div className="px-3 md:px-8 py-3">
            <div className="flex gap-4 md:gap-8">
              <div className="text-gray-700 font-['Inter',_sans-serif] font-bold border-b-2 border-[#1e6b73] pb-2">
                Reading
              </div>
              <div className="text-gray-500 text-sm font-['Inter',_sans-serif] font-medium self-end pb-2">
                Question 14 of 20
              </div>
            </div>
          </div>
        </div>

        {/* Main content */}
        <div className="flex-1 overflow-auto bg-white border border-black">
          <h1 className="text-lg sm:text-xl md:text-2xl lg:text-3xl font-['Inter',_sans-serif] font-bold text-black py-3 md:py-6 lg:py-8 text-center">
            {getDailyLifePageTitle(cmsTitle14, cmsPassage14)}
          </h1>
          
          <ResizableReadingLayout
            leftContent={
              <div className="relative w-full">
                {/* CMS PRIORITY: render template if CMS data exists */}
                {cmsPassage14
                  ? (renderDailyLifePassage(cmsPassage14) ?? (
                      <div className="border-2 border-gray-200 rounded-lg p-4">
                        <p className="font-['Inter',_sans-serif] text-sm whitespace-pre-wrap">{cmsPassage14}</p>
                      </div>
                    ))
                  : (
                    <div className="relative bg-[#B3B3B3] border border-black rounded-xl p-2 md:p-4">
                      <div className="bg-white border border-black rounded-lg">
                        <div className="bg-[#0A5E63] h-9 md:h-11 rounded-t-lg flex items-center px-2 md:px-4 justify-between">
                          <span className="text-white text-xs font-bold">Community Forum</span>
                        </div>
                        <div className="p-3 md:p-5">
                          <div className="flex items-center gap-2 mb-3">
                            <div className="w-8 h-8 rounded-full bg-[#F4A261] flex items-center justify-center">
                              <span className="text-white font-bold text-sm">S</span>
                            </div>
                            <span className="text-sm font-['Inter',_sans-serif] font-bold">Sofia Baker</span>
                          </div>
                          <div className="text-xs sm:text-sm font-['Inter',_sans-serif] leading-relaxed space-y-2">
                            <p>Every Saturday, our local farmer's market is the place to be! The Thompson family's organic produce is a must-try, known for its quality and cordial service. Their stall is always bustling with customers.</p>
                          </div>
                        </div>
                      </div>
                    </div>
                  )
                }
              </div>
            }
            rightContent={
              <>
                <h3 className="text-base sm:text-lg md:text-xl font-['Inter',_sans-serif] font-bold text-black mb-4 md:mb-8 lg:mb-10">
                  {cmsQuestion14 || "What reason is given for the popularity of the Thompson family's stall?"}
                </h3>
                
                <div className="space-y-3 md:space-y-4 lg:space-y-6">
                  {answerOptions4.map((option, index) => (
                    <RadioOption
                      key={index}
                      id={`option4-${index}`}
                      name="thompson-popularity"
                      value={option}
                      checked={selectedAnswer4 === option}
                      onChange={() => handleAnswerSelect4(option)}
                      label={option.replace(/^[A-D]\.\s*/, '')}
                      size="sm"
                    />
                  ))}
                </div>
              </>
            }
          />
        </div>
        
        <MobileQuestionNav 
          onBack={() => {
            setShowSocialMediaTest2(false);
            setShowSocialMediaTest(true);
          }}
          onHome={() => {
            setShowSocialMediaTest2(false);
            setShowSocialMediaTest(false);
            setShowReadNoticeTest2(false);
            setShowReadNoticeTest(false);
            setShowFillBlanksTest(false);
            setShowReadingSection(false);
            setShowToeflTest(false);
            if (testBankType === 'tpo') {
              handleTabChange('TPO');
            } else {
              handleTabChange('Test');
            }
          }}
          onNext={() => {
            setShowSocialMediaTest2(false);
            setShowSocialMediaTest3(true);
          }}
        />
      </div>
    );
  };

  // Read Social Media Test Screen Component (Question 15 - duplicate of Q14)
  const ReadSocialMediaTest3Screen = () => {
    // CMS PRIORITY: 번호(15)로 먼저 찾기 — 하드코어 fallback 제거, CMS 데이터만 사용
    const sectionDataQ15 = getCurrentSectionData('Reading');
    const cmsQ15 = sectionDataQ15?.questions.find(q =>
      String(q.questionNumber) === '15' || q.questionNumber === 15
    ) || null;
    const cmsPassage15   = cmsQ15?.passageText   || null;
    const cmsTitle15     = cmsQ15?.passageTitle   || null;
    const cmsQuestion15  = cmsQ15?.questionText   || null;
    const answerOptions5 = (cmsQ15?.options && cmsQ15!.options!.length > 0)
      ? cmsQ15!.options! : [];

    const handleAnswerSelect5 = (answer: string) => {
      setSelectedAnswer5(answer);
    };

    return (
      <div className="fixed inset-0 bg-white z-50 flex flex-col">
        {/* Header */}
        <div className="bg-[#1e6b73] h-16 flex items-center justify-between px-8 shadow-lg">
          <div className="flex items-center">
            <div 
              className="text-white text-2xl font-['Inter',_sans-serif] font-bold tracking-wide cursor-pointer hover:opacity-80 transition-opacity flex items-center gap-1.5"
              onClick={() => {
                setShowSocialMediaTest3(false);
                setShowReadNoticeTest2(false);
                setShowReadNoticeTest(false);
                setShowFillBlanksTest(false);
                setShowReadingSection(false);
                setShowToeflTest(false);
                if (testBankType === 'tpo') {
                  handleTabChange('TPO');
                } else {
                  handleTabChange('Test');
                }
              }}
             title="홈으로 이동" role="button" aria-label="홈으로 이동"><svg className="w-4 h-4 md:w-5 md:h-5 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M3 11.5L12 4l9 7.5"/><path d="M5.5 10.5V20h13v-9.5"/><path d="M10 20v-5.5h4V20"/></svg><span>*toefl ibt</span></div>
          </div>
          <div className="flex items-center gap-3">
            {/* Volume Button */}
            <button ref={volumeButtonRef} onClick={toggleVolume} className="flex items-center gap-3 bg-[#0A6068] border border-white rounded-lg px-5 py-2 hover:bg-[#084d52] transition-colors">
              <span className="text-white font-['Inter',_sans-serif] font-semibold text-base">Volume</span>
              <svg className="w-5 h-5" viewBox="0 0 24 24" fill="white">
                <path d="M3 9v6h4l5 5V4L7 9H3zm13.5 3c0-1.77-1.02-3.29-2.5-4.03v8.05c1.48-.73 2.5-2.25 2.5-4.02zM14 3.23v2.06c2.89.86 5 3.54 5 6.71s-2.11 5.85-5 6.71v2.06c4.01-.91 7-4.49 7-8.77s-2.99-7.86-7-8.77z"/>
              </svg>
            </button>
            
            {/* Back Button */}
            <button 
              className="flex items-center gap-2 bg-[#0A6068] border border-white rounded-lg px-5 py-2 hover:bg-[#084d52] transition-colors"
              onClick={() => {
                setShowSocialMediaTest3(false);
                setShowSocialMediaTest2(true);
              }}
            >
              <svg className="w-4 h-4" viewBox="0 0 24 24" fill="white">
                <path d="M15.41 7.41L14 6l-6 6 6 6 1.41-1.41L10.83 12z"/>
              </svg>
              <span className="text-white font-['Inter',_sans-serif] font-semibold text-base">Back</span>
            </button>
            
            {/* Next Button */}
            <button 
              className="flex items-center gap-2 bg-white border-2 border-[#0A6068] rounded-lg px-5 py-2 hover:bg-gray-100 transition-colors"
              onClick={() => {
                setShowSocialMediaTest3(false);
                setShowModule1Question16(true);
              }}
            >
              <span className="text-[#0A6068] font-['Inter',_sans-serif] font-semibold text-base">Next</span>
              <svg className="w-4 h-4" viewBox="0 0 24 24" fill="#0A6068">
                <path d="M8.59 16.59L10 18l6-6-6-6-1.41 1.41L13.17 12z"/>
              </svg>
            </button>
          </div>
        </div>

        {/* Navigation tabs */}
        <div className="bg-white border-b border-gray-300">
          <div className="px-3 md:px-8 py-3">
            <div className="flex gap-4 md:gap-8">
              <div className="text-gray-700 font-['Inter',_sans-serif] font-bold border-b-2 border-[#1e6b73] pb-2">
                Reading
              </div>
              <div className="text-gray-500 text-sm font-['Inter',_sans-serif] font-medium self-end pb-2">
                Question 15 of 20
              </div>
            </div>
          </div>
        </div>

        {/* Main content */}
        <div className="flex-1 overflow-auto bg-white border border-black">
          <h1 className="text-lg sm:text-xl md:text-2xl lg:text-3xl font-['Inter',_sans-serif] font-bold text-black py-3 md:py-6 lg:py-8 text-center">
            {getDailyLifePageTitle(cmsTitle15, cmsPassage15)}
          </h1>
          
          <ResizableReadingLayout
            leftContent={
              <div className="relative w-full">
                {/* CMS PRIORITY: render template if CMS data exists */}
                {cmsPassage15
                  ? (renderDailyLifePassage(cmsPassage15) ?? (
                      <div className="border-2 border-gray-200 rounded-lg p-4">
                        <p className="font-['Inter',_sans-serif] text-sm whitespace-pre-wrap">{cmsPassage15}</p>
                      </div>
                    ))
                  : (
                    <div className="relative bg-[#B3B3B3] border border-black rounded-xl p-2 md:p-4">
                      <div className="bg-white border border-black rounded-lg">
                        <div className="bg-[#0A5E63] h-9 md:h-11 rounded-t-lg flex items-center px-2 md:px-4 justify-between">
                          <span className="text-white text-xs font-bold">Community Forum</span>
                        </div>
                        <div className="p-3 md:p-5">
                          <div className="flex items-center gap-2 mb-3">
                            <div className="w-8 h-8 rounded-full bg-[#F4A261] flex items-center justify-center">
                              <span className="text-white font-bold text-sm">S</span>
                            </div>
                            <span className="text-sm font-['Inter',_sans-serif] font-bold">Sofia Baker</span>
                          </div>
                          <div className="text-xs sm:text-sm font-['Inter',_sans-serif] leading-relaxed space-y-2">
                            <p>Don't miss the bakery stall—get there early for the best bread and pastries, including gluten-free and vegan options. The smell of freshly baked goods fills the air, and these treats sell out fast!</p>
                          </div>
                        </div>
                      </div>
                    </div>
                  )
                }
              </div>
            }
            rightContent={
              <>
                <h3 className="text-base sm:text-lg md:text-xl font-['Inter',_sans-serif] font-bold text-black mb-4 md:mb-8 lg:mb-10">
                  {cmsQuestion15 || 'Why do customers go to the bakery stall early?'}
                </h3>
                
                <div className="space-y-3 md:space-y-4 lg:space-y-6">
                  {answerOptions5.map((option, index) => (
                    <RadioOption
                      key={index}
                      id={`option5-${index}`}
                      name="bakery-stall-q15"
                      value={option}
                      checked={selectedAnswer5 === option}
                      onChange={() => handleAnswerSelect5(option)}
                      label={option.replace(/^[A-D]\.\s*/, '')}
                      size="sm"
                    />
                  ))}
                </div>
              </>
            }
          />
        </div>
        
        <MobileQuestionNav 
          onBack={() => {
            setShowSocialMediaTest3(false);
            setShowSocialMediaTest2(true);
          }}
          onHome={() => {
            setShowSocialMediaTest3(false);
            setShowSocialMediaTest2(false);
            setShowSocialMediaTest(false);
            setShowReadNoticeTest2(false);
            setShowReadNoticeTest(false);
            setShowFillBlanksTest(false);
            setShowReadingSection(false);
            setShowToeflTest(false);
            if (testBankType === 'tpo') {
              handleTabChange('TPO');
            } else {
              handleTabChange('Test');
            }
          }}
          onNext={() => {
            setShowSocialMediaTest3(false);
            setShowModule1Question16(true);
          }}
        />
      </div>
    );
  };

  // [Dead block 1 removed - 5 old _Old*_REMOVE screen components deleted]

  // Module 1 - Question 16 (The Mirror Test - Main Idea)
  const Module1Question16Screen = () => {
    const [selectedAnswer16, setSelectedAnswer16] = useState<string | null>(null);
    const [zoom16, setZoom16] = useState(1);
    
    // CMS PRIORITY: 1st Academic Passage question in Module 1 (position-based, not fixed number)
    const sectionData = getCurrentSectionData('Reading');
    const academicQuestion = getAcademicPassageQuestionByIndex('Reading', 1, 0);
    
    // Parse CMS data if available (supports both JSON and plain text)
    let passageData: any = null;
    let currentQuestionIndex = 0;
    if (academicQuestion?.passageText) {
      try {
        passageData = JSON.parse(academicQuestion.passageText);
      } catch (e) {
        // passageText is plain text — wrap it so downstream code works uniformly
        passageData = { passage: academicQuestion.passageText };
      }
    }
    
    // CMS PRIORITY: check direct fields on the question object first, then parsed JSON, then hardcoded
    const passageTitle =
      academicQuestion?.passageTitle ||
      passageData?.title ||
      "The Mirror Test";

    const passageText =
      passageData?.passage ||
      `Very young children cannot recognize themselves in a mirror; they usually achieve this milestone around 18 months of age. The ability to recognize oneself in the mirror is considered to be a key component of self-awareness and consciousness for humans. But what about animals?\n\nFor many years, scientists have known that members of the great ape family could recognize themselves in mirrors. They measured this by the "mirror test," which involved putting a colored mark on an ape's body, and then showing the ape its reflection in a mirror. If the ape tried to remove the mark on its own body, the scientists knew that the ape was recognizing its reflection.\n\nApes are close relatives of humans, but in recent years, scientists have discovered that other animals also pass the "mirror test." Elephants and dolphins have shown signs of self-recognition. These, like apes, are highly intelligent animals. But in a more recent experiment, a type of fish called the cleaner fish tried to scrape a mark off its body when it saw itself in the mirror. This suggests that even less intelligent animals may possess more self-awareness than previously suspected.`;

    // CMS PRIORITY: direct question fields > parsed JSON questions > hardcoded
    const cmsQuestionText = academicQuestion?.questionText;
    const cmsOptions = academicQuestion?.options;
    const cmsCorrectAnswer = academicQuestion?.correctAnswer;

    const currentQuestion = {
      questionText:
        cmsQuestionText ||
        passageData?.questions?.[currentQuestionIndex]?.questionText ||
        "Which of the following best states a main idea of the passage?",
      options:
        (cmsOptions && cmsOptions.length > 0 ? cmsOptions : null) ||
        passageData?.questions?.[currentQuestionIndex]?.options || [
          "The mirror test is the only way to measure self-awareness.",
          "Only great apes can recognize themselves in mirrors.",
          "Animals may have more self-awareness than humans previously believed.",
          "Fish are more intelligent than elephants and dolphins."
        ],
      correctAnswer:
        cmsCorrectAnswer ||
        passageData?.questions?.[currentQuestionIndex]?.correctAnswer ||
        "Animals may have more self-awareness than humans previously believed."
    };
    
    const correctAnswer = currentQuestion.correctAnswer;
    const answerOptions = currentQuestion.options;

    const handleWheel16 = (e: React.WheelEvent) => {
      if (e.ctrlKey) {
        e.preventDefault();
        const delta = e.deltaY > 0 ? -0.1 : 0.1;
        setZoom16(prev => Math.min(Math.max(prev + delta, 0.5), 2));
      }
    };

    return (
      <div className="fixed inset-0 bg-white z-50 flex flex-col">
        {/* Header */}
        <div className="bg-[#1e6b73] h-16 flex items-center justify-between px-8 shadow-lg">
          <div className="flex items-center">
            <div 
              className="text-white text-2xl font-['Inter',_sans-serif] font-bold tracking-wide cursor-pointer hover:opacity-80 transition-opacity flex items-center gap-1.5"
              onClick={() => {
                setShowModule1Question16(false);
                if (testBankType === 'tpo') {
                  handleTabChange('TPO');
                } else {
                  handleTabChange('Test');
                }
              }}
             title="홈으로 이동" role="button" aria-label="홈으로 이동"><svg className="w-4 h-4 md:w-5 md:h-5 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M3 11.5L12 4l9 7.5"/><path d="M5.5 10.5V20h13v-9.5"/><path d="M10 20v-5.5h4V20"/></svg><span>*toefl ibt</span></div>
          </div>
          <div className="flex items-center gap-3">
            {/* Volume Button */}
            <button ref={volumeButtonRef} onClick={toggleVolume} className="flex items-center gap-3 bg-[#0A6068] border border-white rounded-lg px-5 py-2 hover:bg-[#084d52] transition-colors">
              <span className="text-white font-['Inter',_sans-serif] font-semibold text-base">Volume</span>
              <svg className="w-5 h-5" viewBox="0 0 24 24" fill="white">
                <path d="M3 9v6h4l5 5V4L7 9H3zm13.5 3c0-1.77-1.02-3.29-2.5-4.03v8.05c1.48-.73 2.5-2.25 2.5-4.02zM14 3.23v2.06c2.89.86 5 3.54 5 6.71s-2.11 5.85-5 6.71v2.06c4.01-.91 7-4.49 7-8.77s-2.99-7.86-7-8.77z"/>
              </svg>
            </button>
            
            {/* Back Button */}
            <button 
              className="flex items-center gap-2 bg-[#0A6068] border border-white rounded-lg px-5 py-2 hover:bg-[#084d52] transition-colors"
              onClick={() => {
                setShowModule1Question16(false);
                setShowSocialMediaTest3(true);
              }}
            >
              <svg className="w-4 h-4" viewBox="0 0 24 24" fill="white">
                <path d="M15.41 7.41L14 6l-6 6 6 6 1.41-1.41L10.83 12z"/>
              </svg>
              <span className="text-white font-['Inter',_sans-serif] font-semibold text-base">Back</span>
            </button>
            
            {/* Next Button */}
            <button 
              className="flex items-center gap-2 bg-white border-2 border-[#0A6068] rounded-lg px-5 py-2 hover:bg-gray-100 transition-colors"
              onClick={() => {
                setShowModule1Question16(false);
                setShowModule1Question17(true);
              }}
            >
              <span className="text-[#0A6068] font-['Inter',_sans-serif] font-semibold text-base">Next</span>
              <svg className="w-4 h-4" viewBox="0 0 24 24" fill="#0A6068">
                <path d="M8.59 16.59L10 18l6-6-6-6-1.41 1.41L13.17 12z"/>
              </svg>
            </button>
          </div>
        </div>

        {/* Navigation tabs */}
        <div className="bg-white border-b border-gray-300">
          <div className="px-8 py-3">
            <div className="flex gap-8">
              <div className="text-gray-700 font-['Inter',_sans-serif] font-bold border-b-2 border-[#1e6b73] pb-2">
                Reading
              </div>
              <div className="text-gray-500 text-sm font-['Inter',_sans-serif] font-medium self-end pb-2">
                Question 16 of 20
              </div>
            </div>
          </div>
        </div>

        {/* Main content */}
        <div className="flex-1 p-2 md:p-4 lg:p-8 overflow-auto bg-white border border-black">
          <div className="max-w-7xl mx-auto pl-0">
            <h2 className="text-base sm:text-lg md:text-2xl lg:text-3xl font-['Inter',_sans-serif] font-bold text-center mb-2 md:mb-4 lg:mb-8">{passageTitle}</h2>
            <ResizableReadingLayout
              zoom={zoom16}
              onWheel={handleWheel16}
              leftContent={
                <>
                  <div className="space-y-2 md:space-y-3 lg:space-y-4 text-black font-['Inter',_sans-serif] leading-relaxed text-base lg:text-lg whitespace-pre-wrap">
                    {passageText}
                  </div>
                </>
              }
              rightContent={
                <>
                  <h3 className="text-base sm:text-lg md:text-xl font-['Inter',_sans-serif] font-bold text-black mb-4 md:mb-6 lg:mb-8 mt-3">{currentQuestion.questionText}</h3>
                
                  <div className="space-y-3 md:space-y-4 lg:space-y-5">
                    {answerOptions.map((option: any, index: number) => (
                      <RadioOption
                        key={index}
                        id={`module1-q16-option-${index}`}
                        name="module1-q16"
                        value={option}
                        checked={selectedAnswer16 === option}
                        onChange={() => { setSelectedAnswer16(option); if (typeof window !== 'undefined') (window as any).__moduleAnswers = { ...((window as any).__moduleAnswers || {}), 16: option }; }}
                        label={option.replace(/^[A-D]\.\s*/, '')}
                        size="sm"
                      />
                    ))}
                  </div>
                </>
              }
            />
          </div>
        </div>
        
        <MobileQuestionNav 
          onBack={() => {
            setShowModule1Question16(false);
            setShowSocialMediaTest3(true);
          }}
          onHome={() => {
            setShowModule1Question16(false);
            setShowSocialMediaTest3(false);
            setShowSocialMediaTest2(false);
            setShowSocialMediaTest(false);
            setShowReadNoticeTest2(false);
            setShowReadNoticeTest(false);
            setShowFillBlanksTest(false);
            setShowReadingSection(false);
            setShowToeflTest(false);
            if (testBankType === 'tpo') {
              handleTabChange('TPO');
            } else {
              handleTabChange('Test');
            }
          }}
          onNext={() => {
            setShowModule1Question16(false);
            setShowModule1Question17(true);
          }}
        />
      </div>
    );
  };

  // Module 1 - Question 17
  const Module1Question17Screen = () => {
    const [selectedAnswer17, setSelectedAnswer17] = useState<string | null>(null);
    const [zoom17, setZoom17] = useState(1);
    // CMS PRIORITY: 2nd Academic Passage question in Module 1 (position-based)
    const sectionDataQ17 = getCurrentSectionData('Reading');
    const cmsAcQ17 = getAcademicPassageQuestionByIndex('Reading', 1, 1);

    let parsedAC17: any = null;
    if (cmsAcQ17?.passageText) {
      try { parsedAC17 = JSON.parse(cmsAcQ17!.passageText!); }
      catch { parsedAC17 = { passage: cmsAcQ17!.passageText }; }
    }
    const cmsQItem17 = parsedAC17?.questions?.[1];

    const answerOptions =
      (cmsAcQ17?.options && cmsAcQ17!.options!.length > 0 ? cmsAcQ17!.options! : null) ||
      cmsQItem17?.options ||
      [
      "The mirror test demonstrates self-awareness in animals.",
      "Young children can recognize themselves earlier than 18 months.",
      "Great apes are the only animals that pass the mirror test.",
      "Fish cannot pass the mirror test."
    ];
    const correctAnswer =
      (cmsAcQ17?.correctAnswer as string | undefined) ||
      cmsQItem17?.correctAnswer ||
      "The mirror test demonstrates self-awareness in animals.";

    const handleWheel17 = (e: React.WheelEvent) => {
      if (e.ctrlKey) {
        e.preventDefault();
        const delta = e.deltaY > 0 ? -0.1 : 0.1;
        setZoom17(prev => Math.min(Math.max(prev + delta, 0.5), 2));
      }
    };

    return (
      <div className="fixed inset-0 bg-white z-50 flex flex-col">
        <div className="bg-[#1e6b73] h-16 flex items-center justify-between px-8 shadow-lg">
          <div className="flex items-center">
            <div 
              className="text-white text-2xl font-['Inter',_sans-serif] font-bold tracking-wide cursor-pointer hover:opacity-80 transition-opacity flex items-center gap-1.5"
              onClick={() => {
                setShowModule1Question17(false);
                if (testBankType === 'tpo') {
                  handleTabChange('TPO');
                } else {
                  handleTabChange('Test');
                }
              }}
             title="홈으로 이동" role="button" aria-label="홈으로 이동"><svg className="w-4 h-4 md:w-5 md:h-5 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M3 11.5L12 4l9 7.5"/><path d="M5.5 10.5V20h13v-9.5"/><path d="M10 20v-5.5h4V20"/></svg><span>*toefl ibt</span></div>
          </div>
          <div className="flex items-center gap-3">
            <button ref={volumeButtonRef} onClick={toggleVolume} className="flex items-center gap-3 bg-[#0A6068] border border-white rounded-lg px-5 py-2 hover:bg-[#084d52] transition-colors">
              <span className="text-white font-['Inter',_sans-serif] font-semibold text-base">Volume</span>
              <svg className="w-5 h-5" viewBox="0 0 24 24" fill="white">
                <path d="M3 9v6h4l5 5V4L7 9H3zm13.5 3c0-1.77-1.02-3.29-2.5-4.03v8.05c1.48-.73 2.5-2.25 2.5-4.02zM14 3.23v2.06c2.89.86 5 3.54 5 6.71s-2.11 5.85-5 6.71v2.06c4.01-.91 7-4.49 7-8.77s-2.99-7.86-7-8.77z"/>
              </svg>
            </button>
            <button 
              className="flex items-center gap-2 bg-[#0A6068] border border-white rounded-lg px-5 py-2 hover:bg-[#084d52] transition-colors"
              onClick={() => {
                setShowModule1Question17(false);
                setShowModule1Question16(true);
              }}
            >
              <svg className="w-4 h-4" viewBox="0 0 24 24" fill="white">
                <path d="M15.41 7.41L14 6l-6 6 6 6 1.41-1.41L10.83 12z"/>
              </svg>
              <span className="text-white font-['Inter',_sans-serif] font-semibold text-base">Back</span>
            </button>
            <button 
              className="flex items-center gap-2 bg-white border-2 border-[#0A6068] rounded-lg px-5 py-2 hover:bg-gray-100 transition-colors"
              onClick={() => {
                setShowModule1Question17(false);
                setShowModule1Question18(true);
              }}
            >
              <span className="text-[#0A6068] font-['Inter',_sans-serif] font-semibold text-base">Next</span>
              <svg className="w-4 h-4" viewBox="0 0 24 24" fill="#0A6068">
                <path d="M8.59 16.59L10 18l6-6-6-6-1.41 1.41L13.17 12z"/>
              </svg>
            </button>
          </div>
        </div>

        <div className="bg-white border-b border-gray-300">
          <div className="px-8 py-3">
            <div className="flex gap-8">
              <div className="text-gray-700 font-['Inter',_sans-serif] font-bold border-b-2 border-[#1e6b73] pb-2">
                Reading
              </div>
              <div className="text-gray-500 text-sm font-['Inter',_sans-serif] font-medium self-end pb-2">
                Question 17 of 20
              </div>
            </div>
          </div>
        </div>

        <div className="flex-1 p-2 md:p-4 lg:p-8 overflow-auto bg-white border border-black">
          <div className="max-w-7xl mx-auto pl-0">
            <h2 className="text-base sm:text-lg md:text-2xl lg:text-3xl font-['Inter',_sans-serif] font-bold text-center mb-2 md:mb-4 lg:mb-8">{parsedAC17?.title || cmsAcQ17?.passageTitle || "The Mirror Test"}</h2>
            <ResizableReadingLayout
              zoom={zoom17}
              onWheel={handleWheel17}
              leftContent={
                <>
                  {/* CMS PRIORITY: render passage from CMS if available */}
                  {parsedAC17?.passage ? (
                    <div className="text-black font-['Inter',_sans-serif] leading-relaxed text-base lg:text-lg whitespace-pre-wrap">
                      {parsedAC17!.passage}
                    </div>
                  ) : (
                    <div className="space-y-2 md:space-y-3 lg:space-y-4 text-black font-['Inter',_sans-serif] leading-relaxed text-base lg:text-lg">
                      <p>Very young children cannot recognize themselves in a mirror; they usually achieve this milestone around 18 months of age. The ability to recognize oneself in the mirror is considered to be a key component of self-awareness and consciousness for humans. But what about animals?</p>
                      <p>For many years, scientists have known that members of the great ape family could recognize themselves in mirrors. They measured this by the "mirror test," which involved putting a colored mark on an ape's body, and then showing the ape its reflection in a mirror. If the ape tried to remove the mark on its own body, the scientists knew that the ape was recognizing its reflection.</p>
                      <p>Apes are close relatives of humans, but in recent years, scientists have discovered that other animals also pass the "mirror test." Elephants and dolphins have shown signs of self-recognition. These, like apes, are highly intelligent animals. But in a more recent experiment, a type of fish called the cleaner fish tried to scrape a mark off its body when it saw itself in the mirror. This suggests that even less intelligent animals may possess more self-awareness than previously suspected.</p>
                    </div>
                  )}
                </>
              }
              rightContent={
                <>
                  <h3 className="text-base sm:text-lg md:text-xl font-['Inter',_sans-serif] font-bold text-black mb-4 md:mb-6 lg:mb-8 mt-3 md:mt-6">{cmsAcQ17?.questionText || cmsQItem17?.questionText || "According to the passage, what is true about the mirror test?"}</h3>
                
                  <div className="space-y-3 md:space-y-4 lg:space-y-5">
                    {answerOptions.map((option: any, index: number) => (
                      <RadioOption
                        key={index}
                        id={`module1-q17-option-${index}`}
                        name="module1-q17"
                        value={option}
                        checked={selectedAnswer17 === option}
                        onChange={() => { setSelectedAnswer17(option); if (typeof window !== 'undefined') (window as any).__moduleAnswers = { ...((window as any).__moduleAnswers || {}), 17: option }; }}
                        label={option.replace(/^[A-D]\.\s*/, '')}
                        size="sm"
                      />
                    ))}
                  </div>
                </>
              }
            />
          </div>
        </div>
        
        <MobileQuestionNav 
          onBack={() => {
            setShowModule1Question17(false);
            setShowModule1Question16(true);
          }}
          onHome={() => {
            setShowModule1Question17(false);
            setShowModule1Question16(false);
            setShowSocialMediaTest3(false);
            setShowSocialMediaTest2(false);
            setShowSocialMediaTest(false);
            setShowReadNoticeTest2(false);
            setShowReadNoticeTest(false);
            setShowFillBlanksTest(false);
            setShowReadingSection(false);
            setShowToeflTest(false);
            if (testBankType === 'tpo') {
              handleTabChange('TPO');
            } else {
              handleTabChange('Test');
            }
          }}
          onNext={() => {
            setShowModule1Question17(false);
            setShowModule1Question18(true);
          }}
        />
      </div>
    );
  };

  // Module 1 - Question 18
  const Module1Question18Screen = () => {
    const [selectedAnswer18, setSelectedAnswer18] = useState<string | null>(null);
    const [zoom18, setZoom18] = useState(1);
    // CMS PRIORITY: 3rd Academic Passage question in Module 1 (position-based)
    const sectionDataQ18 = getCurrentSectionData('Reading');
    const cmsAcQ18 = getAcademicPassageQuestionByIndex('Reading', 1, 2);

    let parsedAC18: any = null;
    if (cmsAcQ18?.passageText) {
      try { parsedAC18 = JSON.parse(cmsAcQ18!.passageText!); }
      catch { parsedAC18 = { passage: cmsAcQ18!.passageText }; }
    }
    const cmsQItem18 = parsedAC18?.questions?.[2];

    const answerOptions =
      (cmsAcQ18?.options && cmsAcQ18!.options!.length > 0 ? cmsAcQ18!.options! : null) ||
      cmsQItem18?.options ||
      [
      "Great apes only",
      "Elephants and dolphins",
      "Cleaner fish",
      "Young children"
    ];
    const correctAnswer =
      (cmsAcQ18?.correctAnswer as string | undefined) ||
      cmsQItem18?.correctAnswer ||
      "Elephants and dolphins";

    const handleWheel18 = (e: React.WheelEvent) => {
      if (e.ctrlKey) {
        e.preventDefault();
        const delta = e.deltaY > 0 ? -0.1 : 0.1;
        setZoom18(prev => Math.min(Math.max(prev + delta, 0.5), 2));
      }
    };

    return (
      <div className="fixed inset-0 bg-white z-50 flex flex-col">
        <div className="bg-[#1e6b73] h-16 flex items-center justify-between px-8 shadow-lg">
          <div className="flex items-center">
            <div 
              className="text-white text-2xl font-['Inter',_sans-serif] font-bold tracking-wide cursor-pointer hover:opacity-80 transition-opacity flex items-center gap-1.5"
              onClick={() => {
                setShowModule1Question18(false);
                if (testBankType === 'tpo') {
                  handleTabChange('TPO');
                } else {
                  handleTabChange('Test');
                }
              }}
             title="홈으로 이동" role="button" aria-label="홈으로 이동"><svg className="w-4 h-4 md:w-5 md:h-5 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M3 11.5L12 4l9 7.5"/><path d="M5.5 10.5V20h13v-9.5"/><path d="M10 20v-5.5h4V20"/></svg><span>*toefl ibt</span></div>
          </div>
          <div className="flex items-center gap-3">
            <button ref={volumeButtonRef} onClick={toggleVolume} className="flex items-center gap-3 bg-[#0A6068] border border-white rounded-lg px-5 py-2 hover:bg-[#084d52] transition-colors">
              <span className="text-white font-['Inter',_sans-serif] font-semibold text-base">Volume</span>
              <svg className="w-5 h-5" viewBox="0 0 24 24" fill="white">
                <path d="M3 9v6h4l5 5V4L7 9H3zm13.5 3c0-1.77-1.02-3.29-2.5-4.03v8.05c1.48-.73 2.5-2.25 2.5-4.02zM14 3.23v2.06c2.89.86 5 3.54 5 6.71s-2.11 5.85-5 6.71v2.06c4.01-.91 7-4.49 7-8.77s-2.99-7.86-7-8.77z"/>
              </svg>
            </button>
            <button 
              className="flex items-center gap-2 bg-[#0A6068] border border-white rounded-lg px-5 py-2 hover:bg-[#084d52] transition-colors"
              onClick={() => {
                setShowModule1Question18(false);
                setShowModule1Question17(true);
              }}
            >
              <svg className="w-4 h-4" viewBox="0 0 24 24" fill="white">
                <path d="M15.41 7.41L14 6l-6 6 6 6 1.41-1.41L10.83 12z"/>
              </svg>
              <span className="text-white font-['Inter',_sans-serif] font-semibold text-base">Back</span>
            </button>
            <button 
              className="flex items-center gap-2 bg-white border-2 border-[#0A6068] rounded-lg px-5 py-2 hover:bg-gray-100 transition-colors"
              onClick={() => {
                setShowModule1Question18(false);
                setShowModule1Question19(true);
              }}
            >
              <span className="text-[#0A6068] font-['Inter',_sans-serif] font-semibold text-base">Next</span>
              <svg className="w-4 h-4" viewBox="0 0 24 24" fill="#0A6068">
                <path d="M8.59 16.59L10 18l6-6-6-6-1.41 1.41L13.17 12z"/>
              </svg>
            </button>
          </div>
        </div>

        <div className="bg-white border-b border-gray-300">
          <div className="px-8 py-3">
            <div className="flex gap-8">
              <div className="text-gray-700 font-['Inter',_sans-serif] font-bold border-b-2 border-[#1e6b73] pb-2">
                Reading
              </div>
              <div className="text-gray-500 text-sm font-['Inter',_sans-serif] font-medium self-end pb-2">
                Question 18 of 20
              </div>
            </div>
          </div>
        </div>

        <div className="flex-1 p-2 md:p-4 lg:p-8 overflow-auto bg-white border border-black">
          <div className="max-w-7xl mx-auto pl-0">
            <h2 className="text-base sm:text-lg md:text-2xl lg:text-3xl font-['Inter',_sans-serif] font-bold text-center mb-2 md:mb-4 lg:mb-8">{parsedAC18?.title || cmsAcQ18?.passageTitle || "The Mirror Test"}</h2>
            <ResizableReadingLayout
              zoom={zoom18}
              onWheel={handleWheel18}
              leftContent={
                <>
                  {/* CMS PRIORITY: render passage from CMS if available */}
                  {parsedAC18?.passage ? (
                    <div className="text-black font-['Inter',_sans-serif] leading-relaxed text-base lg:text-lg whitespace-pre-wrap">
                      {parsedAC18!.passage}
                    </div>
                  ) : (
                    <div className="space-y-2 md:space-y-3 lg:space-y-4 text-black font-['Inter',_sans-serif] leading-relaxed text-base lg:text-lg">
                      <p>Very young children cannot recognize themselves in a mirror; they usually achieve this milestone around 18 months of age. The ability to recognize oneself in the mirror is considered to be a key component of self-awareness and consciousness for humans. But what about animals?</p>
                      <p>For many years, scientists have known that members of the great ape family could recognize themselves in mirrors. They measured this by the "mirror test," which involved putting a colored mark on an ape's body, and then showing the ape its reflection in a mirror. If the ape tried to remove the mark on its own body, the scientists knew that the ape was recognizing its reflection.</p>
                      <p>Apes are close relatives of humans, but in recent years, scientists have discovered that other animals also pass the "mirror test." Elephants and dolphins have shown signs of self-recognition. These, like apes, are highly intelligent animals. But in a more recent experiment, a type of fish called the cleaner fish tried to scrape a mark off its body when it saw itself in the mirror. This suggests that even less intelligent animals may possess more self-awareness than previously suspected.</p>
                    </div>
                  )}
                </>
              }
              rightContent={
                <>
                  <h3 className="text-base sm:text-lg md:text-xl font-['Inter',_sans-serif] font-bold text-black mb-4 md:mb-6 lg:mb-8 mt-3 md:mt-6">{cmsAcQ18?.questionText || cmsQItem18?.questionText || "Which animals besides great apes have shown signs of self-recognition?"}</h3>
                
                  <div className="space-y-3 md:space-y-4 lg:space-y-5">
                    {answerOptions.map((option: any, index: number) => (
                      <RadioOption
                        key={index}
                        id={`module1-q18-option-${index}`}
                        name="module1-q18"
                        value={option}
                        checked={selectedAnswer18 === option}
                        onChange={() => { setSelectedAnswer18(option); if (typeof window !== 'undefined') (window as any).__moduleAnswers = { ...((window as any).__moduleAnswers || {}), 18: option }; }}
                        label={option.replace(/^[A-D]\.\s*/, '')}
                        size="sm"
                      />
                    ))}
                  </div>
                </>
              }
            />
          </div>
        </div>
        
        <MobileQuestionNav 
          onBack={() => {
            setShowModule1Question18(false);
            setShowModule1Question17(true);
          }}
          onHome={() => {
            setShowModule1Question18(false);
            setShowModule1Question17(false);
            setShowModule1Question16(false);
            setShowSocialMediaTest3(false);
            setShowSocialMediaTest2(false);
            setShowSocialMediaTest(false);
            setShowReadNoticeTest2(false);
            setShowReadNoticeTest(false);
            setShowFillBlanksTest(false);
            setShowReadingSection(false);
            setShowToeflTest(false);
            if (testBankType === 'tpo') {
              handleTabChange('TPO');
            } else {
              handleTabChange('Test');
            }
          }}
          onNext={() => {
            setShowModule1Question18(false);
            setShowModule1Question19(true);
          }}
        />
      </div>
    );
  };

  // Module 1 - Question 19
  const Module1Question19Screen = () => {
    const [selectedAnswer19, setSelectedAnswer19] = useState<string | null>(null);
    const [zoom19, setZoom19] = useState(1);
    // CMS PRIORITY: 4th Academic Passage question in Module 1 (position-based)
    const sectionDataQ19 = getCurrentSectionData('Reading');
    const cmsAcQ19 = getAcademicPassageQuestionByIndex('Reading', 1, 3);

    let parsedAC19: any = null;
    if (cmsAcQ19?.passageText) {
      try { parsedAC19 = JSON.parse(cmsAcQ19!.passageText!); }
      catch { parsedAC19 = { passage: cmsAcQ19!.passageText }; }
    }
    const cmsQItem19 = parsedAC19?.questions?.[3];

    const answerOptions =
      (cmsAcQ19?.options && cmsAcQ19!.options!.length > 0 ? cmsAcQ19!.options! : null) ||
      cmsQItem19?.options ||
      [
      "It proves that fish are highly intelligent.",
      "It suggests that self-awareness may be more widespread than previously thought.",
      "It demonstrates that the mirror test is flawed.",
      "It shows that only ocean animals have self-awareness."
    ];
    const correctAnswer =
      (cmsAcQ19?.correctAnswer as string | undefined) ||
      cmsQItem19?.correctAnswer ||
      "It suggests that self-awareness may be more widespread than previously thought.";

    const handleWheel19 = (e: React.WheelEvent) => {
      if (e.ctrlKey) {
        e.preventDefault();
        const delta = e.deltaY > 0 ? -0.1 : 0.1;
        setZoom19(prev => Math.min(Math.max(prev + delta, 0.5), 2));
      }
    };

    return (
      <div className="fixed inset-0 bg-white z-50 flex flex-col">
        <div className="bg-[#1e6b73] h-16 flex items-center justify-between px-8 shadow-lg">
          <div className="flex items-center">
            <div 
              className="text-white text-2xl font-['Inter',_sans-serif] font-bold tracking-wide cursor-pointer hover:opacity-80 transition-opacity flex items-center gap-1.5"
              onClick={() => {
                setShowModule1Question19(false);
                if (testBankType === 'tpo') {
                  handleTabChange('TPO');
                } else {
                  handleTabChange('Test');
                }
              }}
             title="홈으로 이동" role="button" aria-label="홈으로 이동"><svg className="w-4 h-4 md:w-5 md:h-5 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M3 11.5L12 4l9 7.5"/><path d="M5.5 10.5V20h13v-9.5"/><path d="M10 20v-5.5h4V20"/></svg><span>*toefl ibt</span></div>
          </div>
          <div className="flex items-center gap-3">
            <button ref={volumeButtonRef} onClick={toggleVolume} className="flex items-center gap-3 bg-[#0A6068] border border-white rounded-lg px-5 py-2 hover:bg-[#084d52] transition-colors">
              <span className="text-white font-['Inter',_sans-serif] font-semibold text-base">Volume</span>
              <svg className="w-5 h-5" viewBox="0 0 24 24" fill="white">
                <path d="M3 9v6h4l5 5V4L7 9H3zm13.5 3c0-1.77-1.02-3.29-2.5-4.03v8.05c1.48-.73 2.5-2.25 2.5-4.02zM14 3.23v2.06c2.89.86 5 3.54 5 6.71s-2.11 5.85-5 6.71v2.06c4.01-.91 7-4.49 7-8.77s-2.99-7.86-7-8.77z"/>
              </svg>
            </button>
            <button 
              className="flex items-center gap-2 bg-[#0A6068] border border-white rounded-lg px-5 py-2 hover:bg-[#084d52] transition-colors"
              onClick={() => {
                setShowModule1Question19(false);
                setShowModule1Question18(true);
              }}
            >
              <svg className="w-4 h-4" viewBox="0 0 24 24" fill="white">
                <path d="M15.41 7.41L14 6l-6 6 6 6 1.41-1.41L10.83 12z"/>
              </svg>
              <span className="text-white font-['Inter',_sans-serif] font-semibold text-base">Back</span>
            </button>
            <button 
              className="flex items-center gap-2 bg-white border-2 border-[#0A6068] rounded-lg px-5 py-2 hover:bg-gray-100 transition-colors"
              onClick={() => {
                setShowModule1Question19(false);
                setShowModule1Question20(true);
              }}
            >
              <span className="text-[#0A6068] font-['Inter',_sans-serif] font-semibold text-base">Next</span>
              <svg className="w-4 h-4" viewBox="0 0 24 24" fill="#0A6068">
                <path d="M8.59 16.59L10 18l6-6-6-6-1.41 1.41L13.17 12z"/>
              </svg>
            </button>
          </div>
        </div>

        <div className="bg-white border-b border-gray-300">
          <div className="px-8 py-3">
            <div className="flex gap-8">
              <div className="text-gray-700 font-['Inter',_sans-serif] font-bold border-b-2 border-[#1e6b73] pb-2">
                Reading
              </div>
              <div className="text-gray-500 text-sm font-['Inter',_sans-serif] font-medium self-end pb-2">
                Question 19 of 20
              </div>
            </div>
          </div>
        </div>

        <div className="flex-1 p-2 md:p-4 lg:p-8 overflow-auto bg-white border border-black">
          <div className="max-w-7xl mx-auto pl-0">
            <h2 className="text-base sm:text-lg md:text-2xl lg:text-3xl font-['Inter',_sans-serif] font-bold text-center mb-2 md:mb-4 lg:mb-8">{parsedAC19?.title || cmsAcQ19?.passageTitle || "The Mirror Test"}</h2>
            <ResizableReadingLayout
              zoom={zoom19}
              onWheel={handleWheel19}
              leftContent={
                <>
                  {/* CMS PRIORITY: render passage from CMS if available */}
                  {parsedAC19?.passage ? (
                    <div className="text-black font-['Inter',_sans-serif] leading-relaxed text-base lg:text-lg whitespace-pre-wrap">
                      {parsedAC19!.passage}
                    </div>
                  ) : (
                    <div className="space-y-2 md:space-y-3 lg:space-y-4 text-black font-['Inter',_sans-serif] leading-relaxed text-base lg:text-lg">
                      <p>Very young children cannot recognize themselves in a mirror; they usually achieve this milestone around 18 months of age. The ability to recognize oneself in the mirror is considered to be a key component of self-awareness and consciousness for humans. But what about animals?</p>
                      <p>For many years, scientists have known that members of the great ape family could recognize themselves in mirrors. They measured this by the "mirror test," which involved putting a colored mark on an ape's body, and then showing the ape its reflection in a mirror. If the ape tried to remove the mark on its own body, the scientists knew that the ape was recognizing its reflection.</p>
                      <p>Apes are close relatives of humans, but in recent years, scientists have discovered that other animals also pass the "mirror test." Elephants and dolphins have shown signs of self-recognition. These, like apes, are highly intelligent animals. But in a more recent experiment, a type of fish called the cleaner fish tried to scrape a mark off its body when it saw itself in the mirror. This suggests that even less intelligent animals may possess more self-awareness than previously suspected.</p>
                    </div>
                  )}
                </>
              }
              rightContent={
                <>
                  <h3 className="text-base sm:text-lg md:text-xl font-['Inter',_sans-serif] font-bold text-black mb-4 md:mb-6 lg:mb-8 mt-3 md:mt-6">{cmsAcQ19?.questionText || cmsQItem19?.questionText || "What is the significance of the cleaner fish experiment?"}</h3>
                
                  <div className="space-y-3 md:space-y-4 lg:space-y-5">
                    {answerOptions.map((option: any, index: number) => (
                      <RadioOption
                        key={index}
                        id={`module1-q19-option-${index}`}
                        name="module1-q19"
                        value={option}
                        checked={selectedAnswer19 === option}
                        onChange={() => { setSelectedAnswer19(option); if (typeof window !== 'undefined') (window as any).__moduleAnswers = { ...((window as any).__moduleAnswers || {}), 19: option }; }}
                        label={option.replace(/^[A-D]\.\s*/, '')}
                        size="sm"
                      />
                    ))}
                  </div>
                </>
              }
            />
          </div>
        </div>
        
        <MobileQuestionNav 
          onBack={() => {
            setShowModule1Question19(false);
            setShowModule1Question18(true);
          }}
          onHome={() => {
            setShowModule1Question19(false);
            setShowModule1Question18(false);
            setShowModule1Question17(false);
            setShowModule1Question16(false);
            setShowSocialMediaTest3(false);
            setShowSocialMediaTest2(false);
            setShowSocialMediaTest(false);
            setShowReadNoticeTest2(false);
            setShowReadNoticeTest(false);
            setShowFillBlanksTest(false);
            setShowReadingSection(false);
            setShowToeflTest(false);
            if (testBankType === 'tpo') {
              handleTabChange('TPO');
            } else {
              handleTabChange('Test');
            }
          }}
          onNext={() => {
            setShowModule1Question19(false);
            setShowModule1Question20(true);
          }}
        />
      </div>
    );
  };

  // Module 1 - Question 20
  const Module1Question20Screen = () => {
    const [selectedAnswer20, setSelectedAnswer20] = useState<string | null>(null);
    const [zoom20, setZoom20] = useState(1);
    // CMS PRIORITY: 5th Academic Passage question in Module 1 (position-based)
    const sectionDataQ20 = getCurrentSectionData('Reading');
    const cmsAcQ20 = getAcademicPassageQuestionByIndex('Reading', 1, 4);

    let parsedAC20: any = null;
    if (cmsAcQ20?.passageText) {
      try { parsedAC20 = JSON.parse(cmsAcQ20!.passageText!); }
      catch { parsedAC20 = { passage: cmsAcQ20!.passageText }; }
    }
    const cmsQItem20 = parsedAC20?.questions?.[4];

    const answerOptions =
      (cmsAcQ20?.options && cmsAcQ20!.options!.length > 0 ? cmsAcQ20!.options! : null) ||
      cmsQItem20?.options ||
      [
      "At birth",
      "Around 6 months of age",
      "Around 18 months of age",
      "At 3 years of age"
    ];
    const correctAnswer =
      (cmsAcQ20?.correctAnswer as string | undefined) ||
      cmsQItem20?.correctAnswer ||
      "Around 18 months of age";

    const handleWheel20 = (e: React.WheelEvent) => {
      if (e.ctrlKey) {
        e.preventDefault();
        const delta = e.deltaY > 0 ? -0.1 : 0.1;
        setZoom20(prev => Math.min(Math.max(prev + delta, 0.5), 2));
      }
    };

    return (
      <div className="fixed inset-0 bg-white z-50 flex flex-col">
        <div className="bg-[#1e6b73] h-16 flex items-center justify-between px-8 shadow-lg">
          <div className="flex items-center">
            <div 
              className="text-white text-2xl font-['Inter',_sans-serif] font-bold tracking-wide cursor-pointer hover:opacity-80 transition-opacity flex items-center gap-1.5"
              onClick={() => {
                setShowModule1Question20(false);
                if (testBankType === 'tpo') {
                  handleTabChange('TPO');
                } else {
                  handleTabChange('Test');
                }
              }}
             title="홈으로 이동" role="button" aria-label="홈으로 이동"><svg className="w-4 h-4 md:w-5 md:h-5 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M3 11.5L12 4l9 7.5"/><path d="M5.5 10.5V20h13v-9.5"/><path d="M10 20v-5.5h4V20"/></svg><span>*toefl ibt</span></div>
          </div>
          <div className="flex items-center gap-3">
            <button ref={volumeButtonRef} onClick={toggleVolume} className="flex items-center gap-3 bg-[#0A6068] border border-white rounded-lg px-5 py-2 hover:bg-[#084d52] transition-colors">
              <span className="text-white font-['Inter',_sans-serif] font-semibold text-base">Volume</span>
              <svg className="w-5 h-5" viewBox="0 0 24 24" fill="white">
                <path d="M3 9v6h4l5 5V4L7 9H3zm13.5 3c0-1.77-1.02-3.29-2.5-4.03v8.05c1.48-.73 2.5-2.25 2.5-4.02zM14 3.23v2.06c2.89.86 5 3.54 5 6.71s-2.11 5.85-5 6.71v2.06c4.01-.91 7-4.49 7-8.77s-2.99-7.86-7-8.77z"/>
              </svg>
            </button>
            <button 
              className="flex items-center gap-2 bg-[#0A6068] border border-white rounded-lg px-5 py-2 hover:bg-[#084d52] transition-colors"
              onClick={() => {
                setShowModule1Question20(false);
                setShowModule1Question19(true);
              }}
            >
              <svg className="w-4 h-4" viewBox="0 0 24 24" fill="white">
                <path d="M15.41 7.41L14 6l-6 6 6 6 1.41-1.41L10.83 12z"/>
              </svg>
              <span className="text-white font-['Inter',_sans-serif] font-semibold text-base">Back</span>
            </button>
            <button 
              className="flex items-center gap-2 bg-white border-2 border-[#0A6068] rounded-lg px-5 py-2 hover:bg-gray-100 transition-colors"
              onClick={() => {
                setShowModule1Question20(false);
                setShowEndModule1(true);
              }}
            >
              <span className="text-[#0A6068] font-['Inter',_sans-serif] font-semibold text-base">Next</span>
              <svg className="w-4 h-4" viewBox="0 0 24 24" fill="#0A6068">
                <path d="M8.59 16.59L10 18l6-6-6-6-1.41 1.41L13.17 12z"/>
              </svg>
            </button>
          </div>
        </div>

        <div className="bg-white border-b border-gray-300">
          <div className="px-8 py-3">
            <div className="flex gap-8">
              <div className="text-gray-700 font-['Inter',_sans-serif] font-bold border-b-2 border-[#1e6b73] pb-2">
                Reading
              </div>
              <div className="text-gray-500 text-sm font-['Inter',_sans-serif] font-medium self-end pb-2">
                Question 20 of 20
              </div>
            </div>
          </div>
        </div>

        <div className="flex-1 p-2 md:p-4 lg:p-8 overflow-auto bg-white border border-black">
          <div className="max-w-7xl mx-auto pl-0">
            <h2 className="text-base sm:text-lg md:text-2xl lg:text-3xl font-['Inter',_sans-serif] font-bold text-center mb-2 md:mb-4 lg:mb-8">{parsedAC20?.title || cmsAcQ20?.passageTitle || "The Mirror Test"}</h2>
            <ResizableReadingLayout
              zoom={zoom20}
              onWheel={handleWheel20}
              leftContent={
                <>
                  {/* CMS PRIORITY: render passage from CMS if available */}
                  {parsedAC20?.passage ? (
                    <div className="text-black font-['Inter',_sans-serif] leading-relaxed text-base lg:text-lg whitespace-pre-wrap">
                      {parsedAC20!.passage}
                    </div>
                  ) : (
                    <div className="space-y-2 md:space-y-3 lg:space-y-4 text-black font-['Inter',_sans-serif] leading-relaxed text-base lg:text-lg">
                      <p>Very young children cannot recognize themselves in a mirror; they usually achieve this milestone around 18 months of age. The ability to recognize oneself in the mirror is considered to be a key component of self-awareness and consciousness for humans. But what about animals?</p>
                      <p>For many years, scientists have known that members of the great ape family could recognize themselves in mirrors. They measured this by the "mirror test," which involved putting a colored mark on an ape's body, and then showing the ape its reflection in a mirror. If the ape tried to remove the mark on its own body, the scientists knew that the ape was recognizing its reflection.</p>
                      <p>Apes are close relatives of humans, but in recent years, scientists have discovered that other animals also pass the "mirror test." Elephants and dolphins have shown signs of self-recognition. These, like apes, are highly intelligent animals. But in a more recent experiment, a type of fish called the cleaner fish tried to scrape a mark off its body when it saw itself in the mirror. This suggests that even less intelligent animals may possess more self-awareness than previously suspected.</p>
                    </div>
                  )}
                </>
              }
              rightContent={
                <>
                  <h3 className="text-base sm:text-lg md:text-xl font-['Inter',_sans-serif] font-bold text-black mb-4 md:mb-6 lg:mb-8 mt-3 md:mt-6">{cmsAcQ20?.questionText || cmsQItem20?.questionText || "According to the passage, when do children typically recognize themselves in a mirror?"}</h3>
                
                  <div className="space-y-3 md:space-y-4 lg:space-y-5">
                    {answerOptions.map((option: any, index: number) => (
                      <RadioOption
                        key={index}
                        id={`module1-q20-option-${index}`}
                        name="module1-q20"
                        value={option}
                        checked={selectedAnswer20 === option}
                        onChange={() => { setSelectedAnswer20(option); if (typeof window !== 'undefined') (window as any).__moduleAnswers = { ...((window as any).__moduleAnswers || {}), 20: option }; }}
                        label={option.replace(/^[A-D]\.\s*/, '')}
                        size="sm"
                      />
                    ))}
                  </div>
                </>
              }
            />
          </div>
        </div>
        
        <MobileQuestionNav 
          onBack={() => {
            setShowModule1Question20(false);
            setShowModule1Question19(true);
          }}
          onHome={() => {
            setShowModule1Question20(false);
            setShowModule1Question19(false);
            setShowModule1Question18(false);
            setShowModule1Question17(false);
            setShowModule1Question16(false);
            setShowSocialMediaTest3(false);
            setShowSocialMediaTest2(false);
            setShowSocialMediaTest(false);
            setShowReadNoticeTest2(false);
            setShowReadNoticeTest(false);
            setShowFillBlanksTest(false);
            setShowReadingSection(false);
            setShowToeflTest(false);
            if (testBankType === 'tpo') {
              handleTabChange('TPO');
            } else {
              handleTabChange('Test');
            }
          }}
          onNext={() => {
            setShowModule1Question20(false);
            setShowEndModule1(true);
          }}
        />
      </div>
    );
  };

  // Module 2 Screen
  const Module2Screen = () => {
    return (
      <div className="fixed inset-0 bg-white z-50 flex flex-col">
        {/* Header */}
        <div className="bg-[#1e6b73] h-16 flex items-center justify-between px-8 shadow-lg">
          <div className="flex items-center">
            <div 
              className="text-white text-2xl font-['Inter',_sans-serif] font-bold tracking-wide cursor-pointer hover:opacity-80 transition-opacity flex items-center gap-1.5"
              onClick={() => {
                setShowModule2(false);
                if (testBankType === 'tpo') {
                  handleTabChange('TPO');
                } else {
                  handleTabChange('Test');
                }
              }}
             title="홈으로 이동" role="button" aria-label="홈으로 이동"><svg className="w-4 h-4 md:w-5 md:h-5 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M3 11.5L12 4l9 7.5"/><path d="M5.5 10.5V20h13v-9.5"/><path d="M10 20v-5.5h4V20"/></svg><span>*toefl ibt</span></div>
          </div>
          <div className="flex items-center gap-3">
            {/* Volume Button */}
            <button ref={volumeButtonRef} onClick={toggleVolume} className="flex items-center gap-3 bg-[#0A6068] border border-white rounded-lg px-5 py-2 hover:bg-[#084d52] transition-colors">
              <span className="text-white font-['Inter',_sans-serif] font-semibold text-base">Volume</span>
              <svg className="w-5 h-5" viewBox="0 0 24 24" fill="white">
                <path d="M3 9v6h4l5 5V4L7 9H3zm13.5 3c0-1.77-1.02-3.29-2.5-4.03v8.05c1.48-.73 2.5-2.25 2.5-4.02zM14 3.23v2.06c2.89.86 5 3.54 5 6.71s-2.11 5.85-5 6.71v2.06c4.01-.91 7-4.49 7-8.77s-2.99-7.86-7-8.77z"/>
              </svg>
            </button>
            
            {/* Begin Button */}
            <button 
              className="flex items-center gap-2 bg-white border-2 border-[#0A6068] rounded-lg px-5 py-2 hover:bg-gray-100 transition-colors"
              onClick={() => {
                setShowModule2(false);
                setModule2LegacyKey(undefined);
                setShowModule2ReadingEngine(true);
              }}
            >
              <span className="text-[#0A6068] font-['Inter',_sans-serif] font-semibold text-base">Begin</span>
              <svg className="w-4 h-4" viewBox="0 0 24 24" fill="#0A6068">
                <path d="M8.59 16.59L10 18l6-6-6-6-1.41 1.41L13.17 12z"/>
              </svg>
            </button>
          </div>
        </div>

        {/* Tab */}
        <div className="bg-white border-b border-gray-300">
          <div className="px-8 py-3">
            <div className="text-gray-700 font-['Inter',_sans-serif] font-bold">
              Reading
            </div>
          </div>
        </div>

        {/* Main content */}
        <div className="flex-1 p-12 overflow-auto bg-white flex items-center justify-center">
          <div className="max-w-3xl mx-auto text-center">
            <h1 className="text-4xl font-['Inter',_sans-serif] font-bold text-black mb-8">Module 2</h1>
            <p className="text-lg font-['Inter',_sans-serif] text-gray-700">
              In an actual test, the clock will show you how much time you have to complete Module 2.
            </p>
          </div>
        </div>
        
        <MobileQuestionNav 
          onBack={() => {
            setShowModule2(false);
            setShowEndModule1(true);
          }}
          onHome={() => {
            setShowModule2(false);
            if (testBankType === 'tpo') {
              handleTabChange('TPO');
            } else {
              handleTabChange('Test');
            }
          }}
          onNext={() => {
            setShowModule2(false);
            setModule2LegacyKey(undefined);
            setShowModule2ReadingEngine(true);
          }}
        />
      </div>
    );
  };

  // Module 2 - Fill in the Blanks (Questions 1-10)
  const Module2FillBlanksScreen = () => {
    const [m2InputValues, setM2InputValues] = React.useState<Record<number, string>>({});
    const [m2FilledInputs, setM2FilledInputs] = React.useState<Record<number, boolean>>({});
    const { isOpen: isM2FBVolumeOpen, buttonRef: m2FBVolumeButtonRef, toggleVolume: toggleM2FBVolume, closeVolume: closeM2FBVolume } = useVolumeControl();

    const CHAR_UNIT_WIDTH = 20;
    const isMobileM2FB = typeof window !== 'undefined' && window.innerWidth < 640;

    // CMS PRIORITY: parse Module 2 fill-blanks through the shared Complete Words normalizer.
    // Only use a Module 2 grouped block here when it is explicitly numbered 1-10;
    // Q11-20 Complete Words is rendered by the Q11 route below.
    const m2SectionData = getCurrentSectionData('Reading');
    const m2FillBlanksQuestion = findCompleteWordsQuestionForNumber(m2SectionData, 1, 2);

    let m2Inputs: {id:number;maxLength:number;answer?:string}[];
    let m2NormalizedPassage = '';

    const rawM2Passage = m2FillBlanksQuestion?.passageText || '';
    const parsedM2CompleteWords = normalizeCompleteWordsPassage(rawM2Passage, m2FillBlanksQuestion?.blanks);

    if (parsedM2CompleteWords.blanks.length > 0 && parsedM2CompleteWords.normalizedPassage) {
      m2Inputs = parsedM2CompleteWords.blanks.map(blank => ({
        id: blank.id,
        maxLength: blank.maxLength,
        answer: blank.answer,
      }));
      m2NormalizedPassage = parsedM2CompleteWords.normalizedPassage;
    } else {
      m2Inputs = [
        { id: 0, maxLength: 1 },  // is
        { id: 1, maxLength: 2 },  // into
        { id: 2, maxLength: 4 },  // regions
        { id: 3, maxLength: 2 },  // with
        { id: 4, maxLength: 3 },  // roles
        { id: 5, maxLength: 2 },  // its
        { id: 6, maxLength: 2 },  // part
        { id: 7, maxLength: 4 },  // involved
        { id: 8, maxLength: 5 },  // cognitive
        { id: 9, maxLength: 2 },  // such
      ];
    }

    React.useEffect(() => {
      if (typeof window !== 'undefined') {
        (window as any).__fillBlanksAnswers = m2InputValues;
        if (m2FillBlanksQuestion) {
          const questionKey = String(m2FillBlanksQuestion.id || m2FillBlanksQuestion.questionNumber || 'module2-complete-words');
          (window as any).__completeWordsAnswers = {
            ...((window as any).__completeWordsAnswers || {}),
            [questionKey]: m2InputValues,
          };
        }
      }
    }, [m2InputValues, m2FillBlanksQuestion]);

    const handleM2InputChange = (id: number, value: string) => {
      setM2InputValues(prev => ({ ...prev, [id]: value }));
      if (value.length >= m2Inputs[id].maxLength) {
        setM2FilledInputs(prev => ({ ...prev, [id]: true }));
      } else {
        setM2FilledInputs(prev => ({ ...prev, [id]: false }));
      }
      if (value.length === m2Inputs[id].maxLength) {
        const nextId = id + 1;
        if (nextId < m2Inputs.length) {
          setTimeout(() => {
            const nextInput = document.querySelector(`input[data-input-id="m2-${nextId}"]`) as HTMLInputElement;
            if (nextInput) nextInput.focus();
          }, 0);
        }
      }
    };

    const handleM2Focus = (id: number) => {
      const value = m2InputValues[id] || '';
      if (value.length < m2Inputs[id].maxLength) {
        setM2FilledInputs(prev => ({ ...prev, [id]: false }));
      }
    };

    const handleM2Blur = (id: number) => {
      if (m2InputValues[id] && m2InputValues[id].length > 0) {
        setM2FilledInputs(prev => ({ ...prev, [id]: true }));
      }
    };

    const handleM2KeyPress = (e: React.KeyboardEvent, id: number) => {
      if (e.key === 'Enter') {
        (e.target as HTMLInputElement).blur();
      }
    };

    const getM2TextWidth = (text: string): number => {
      const canvas = document.createElement('canvas');
      const context = canvas.getContext('2d');
      if (!context) return text.length * 14;
      context.font = "1.25rem 'Inter', sans-serif";
      const metrics = context.measureText(text);
      return Math.ceil(metrics.width) + 4;
    };

    const getM2InputWidth = (id: number): string => {
      const value = m2InputValues[id] || '';
      const maxLen = m2Inputs[id].maxLength;
      if (value.length >= maxLen) {
        return `${getM2TextWidth(value)}px`;
      }
      const mobileOffset = isMobileM2FB ? CHAR_UNIT_WIDTH : 0;
      return `${maxLen * CHAR_UNIT_WIDTH - mobileOffset}px`;
    };

    return (
      <div className="fixed inset-0 bg-white z-50 flex flex-col">
        <div className="flex-1 flex flex-col overflow-auto">
          {/* Header */}
          <div className="bg-[#1e6b73] h-12 sm:h-14 flex items-center justify-between px-3 sm:px-8 shrink-0 relative">
            <div className="flex items-center min-w-0 shrink">
              <div 
                className="text-white text-lg sm:text-2xl font-['Inter',_sans-serif] font-bold tracking-wide cursor-pointer hover:opacity-80 transition-opacity truncate flex items-center gap-1.5"
                onClick={() => {
                  setShowModule2FillBlanks(false);
                  if (testBankType === 'tpo') {
                    handleTabChange('TPO');
                  } else {
                    handleTabChange('Test');
                  }
                }}
               title="홈으로 이동" role="button" aria-label="홈으로 이동"><svg className="w-4 h-4 md:w-5 md:h-5 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M3 11.5L12 4l9 7.5"/><path d="M5.5 10.5V20h13v-9.5"/><path d="M10 20v-5.5h4V20"/></svg><span>*toefl ibt</span></div>
            </div>
            <div className="flex items-center gap-2 sm:gap-3 shrink-0">
              <button 
                ref={m2FBVolumeButtonRef as React.RefObject<HTMLButtonElement>}
                className={`flex items-center gap-1.5 sm:gap-3 border rounded-lg px-3 sm:px-5 py-1.5 sm:py-2 transition-colors ${
                  isM2FBVolumeOpen 
                    ? 'bg-white border-white text-[#1e6b73]' 
                    : 'bg-[#0A6068] border-white text-white hover:bg-[#084d52]'
                }`}
                onClick={toggleM2FBVolume}
              >
                <span className="font-['Inter',_sans-serif] font-semibold text-sm sm:text-base">Volume</span>
                <svg className="w-4 h-4 sm:w-5 sm:h-5" viewBox="0 0 24 24" fill={isM2FBVolumeOpen ? '#1e6b73' : 'white'}>
                  <path d="M3 9v6h4l5 5V4L7 9H3zm13.5 3c0-1.77-1.02-3.29-2.5-4.03v8.05c1.48-.73 2.5-2.25 2.5-4.02zM14 3.23v2.06c2.89.86 5 3.54 5 6.71s-2.11 5.85-5 6.71v2.06c4.01-.91 7-4.49 7-8.77s-2.99-7.86-7-8.77z"/>
                </svg>
              </button>
              <button 
                className="flex items-center gap-1.5 sm:gap-2 bg-white border-2 border-[#0A6068] rounded-lg px-3 sm:px-5 py-1.5 sm:py-2 hover:bg-gray-100 transition-colors"
                onClick={() => {
                  setShowModule2FillBlanks(false);
                  setShowModule2Question11(true);
                }}
              >
                <span className="text-[#0A6068] font-['Inter',_sans-serif] font-semibold text-sm sm:text-base">Next</span>
                <svg className="w-3.5 h-3.5 sm:w-4 sm:h-4" viewBox="0 0 24 24" fill="#0A6068">
                  <path d="M8.59 16.59L10 18l6-6-6-6-1.41 1.41L13.17 12z"/>
                </svg>
              </button>
            </div>
          </div>

          {/* Navigation tabs */}
          <div className="bg-white border-b border-gray-300 shrink-0">
            <div className="px-3 sm:px-8 py-2 sm:py-3">
              <div className="flex gap-4 sm:gap-8">
                <div className="text-gray-700 font-['Inter',_sans-serif] text-sm sm:text-base font-bold border-b-2 border-[#1e6b73] pb-2">
                  Reading
                </div>
                <div className="text-gray-500 text-xs sm:text-sm font-['Inter',_sans-serif] font-medium self-end pb-2">
                  Question 1-10
                </div>
              </div>
            </div>
          </div>

          {/* Main content */}
          <div className="flex-1 bg-white overflow-auto">
            <div className="p-4 sm:p-5 md:p-12 pt-8 sm:pt-16 md:pt-24 flex flex-col items-center">
              <h1 className="mb-10 sm:mb-12 md:mb-14 text-xl sm:text-2xl md:text-[1.75rem] text-black font-bold font-['Inter',_sans-serif] text-center px-2">
                Fill in the missing letters in the paragraph.
              </h1>

              <div className="max-w-[900px] w-full text-lg sm:text-lg md:text-[1.25rem] leading-[1.8] sm:leading-relaxed md:leading-[1.8] text-black font-['Inter',_sans-serif] px-1 sm:px-4" style={{ wordWrap: 'break-word', overflowWrap: 'break-word' }}>
                {/* CMS PRIORITY: dynamic passage renderer */}
                {m2NormalizedPassage ? (() => {
                  const parts: React.ReactNode[] = [];
                  let key = 0;
                  const regex = /\[(\d+)\]/g;
                  let lastIndex = 0;
                  let match;
                  while ((match = regex.exec(m2NormalizedPassage)) !== null) {
                    const id = parseInt(match[1]);
                    const before = m2NormalizedPassage.substring(lastIndex, match.index);
                    if (before) parts.push(<span key={`t${key++}`}>{before}</span>);
                    parts.push(
                      <input key={`i${id}`} type="text" data-input-id={`m2-${id}`}
                        className={`m2-gap-input ${m2FilledInputs[id] ? 'filled' : ''}`}
                        maxLength={m2Inputs[id]?.maxLength || 5}
                        value={m2InputValues[id] || ''}
                        onChange={(e) => handleM2InputChange(id, e.target.value)}
                        onFocus={() => handleM2Focus(id)} onBlur={() => handleM2Blur(id)}
                        onKeyPress={(e) => handleM2KeyPress(e, id)}
                        style={{ width: getM2InputWidth(id) }} />
                    );
                    lastIndex = match.index + match[0].length;
                  }
                  if (lastIndex < m2NormalizedPassage.length) parts.push(<span key={`t${key++}`}>{m2NormalizedPassage.substring(lastIndex)}</span>);
                  return parts;
                })() : (
                  <>
                The human brain is a complex organ responsible for controlling all bodily functions and enabling thought, emotion, and memory. It i<input
                  type="text" data-input-id="m2-0"
                  className={`m2-gap-input ${m2FilledInputs[0] ? 'filled' : ''}`}
                  maxLength={m2Inputs[0].maxLength} value={m2InputValues[0] || ''}
                  onChange={(e) => handleM2InputChange(0, e.target.value)}
                  onFocus={() => handleM2Focus(0)} onBlur={() => handleM2Blur(0)}
                  onKeyPress={(e) => handleM2KeyPress(e, 0)} style={{ width: getM2InputWidth(0) }}
                /> divided in<input
                  type="text" data-input-id="m2-1"
                  className={`m2-gap-input ${m2FilledInputs[1] ? 'filled' : ''}`}
                  maxLength={m2Inputs[1].maxLength} value={m2InputValues[1] || ''}
                  onChange={(e) => handleM2InputChange(1, e.target.value)}
                  onFocus={() => handleM2Focus(1)} onBlur={() => handleM2Blur(1)}
                  onKeyPress={(e) => handleM2KeyPress(e, 1)} style={{ width: getM2InputWidth(1) }}
                /> several reg<input
                  type="text" data-input-id="m2-2"
                  className={`m2-gap-input ${m2FilledInputs[2] ? 'filled' : ''}`}
                  maxLength={m2Inputs[2].maxLength} value={m2InputValues[2] || ''}
                  onChange={(e) => handleM2InputChange(2, e.target.value)}
                  onFocus={() => handleM2Focus(2)} onBlur={() => handleM2Blur(2)}
                  onKeyPress={(e) => handleM2KeyPress(e, 2)} style={{ width: getM2InputWidth(2) }}
                />, each wi<input
                  type="text" data-input-id="m2-3"
                  className={`m2-gap-input ${m2FilledInputs[3] ? 'filled' : ''}`}
                  maxLength={m2Inputs[3].maxLength} value={m2InputValues[3] || ''}
                  onChange={(e) => handleM2InputChange(3, e.target.value)}
                  onFocus={() => handleM2Focus(3)} onBlur={() => handleM2Blur(3)}
                  onKeyPress={(e) => handleM2KeyPress(e, 3)} style={{ width: getM2InputWidth(3) }}
                /> specific ro<input
                  type="text" data-input-id="m2-4"
                  className={`m2-gap-input ${m2FilledInputs[4] ? 'filled' : ''}`}
                  maxLength={m2Inputs[4].maxLength} value={m2InputValues[4] || ''}
                  onChange={(e) => handleM2InputChange(4, e.target.value)}
                  onFocus={() => handleM2Focus(4)} onBlur={() => handleM2Blur(4)}
                  onKeyPress={(e) => handleM2KeyPress(e, 4)} style={{ width: getM2InputWidth(4) }}
                />. The cerebrum, i<input
                  type="text" data-input-id="m2-5"
                  className={`m2-gap-input ${m2FilledInputs[5] ? 'filled' : ''}`}
                  maxLength={m2Inputs[5].maxLength} value={m2InputValues[5] || ''}
                  onChange={(e) => handleM2InputChange(5, e.target.value)}
                  onFocus={() => handleM2Focus(5)} onBlur={() => handleM2Blur(5)}
                  onKeyPress={(e) => handleM2KeyPress(e, 5)} style={{ width: getM2InputWidth(5) }}
                /> largest pa<input
                  type="text" data-input-id="m2-6"
                  className={`m2-gap-input ${m2FilledInputs[6] ? 'filled' : ''}`}
                  maxLength={m2Inputs[6].maxLength} value={m2InputValues[6] || ''}
                  onChange={(e) => handleM2InputChange(6, e.target.value)}
                  onFocus={() => handleM2Focus(6)} onBlur={() => handleM2Blur(6)}
                  onKeyPress={(e) => handleM2KeyPress(e, 6)} style={{ width: getM2InputWidth(6) }}
                />, is invo<input
                  type="text" data-input-id="m2-7"
                  className={`m2-gap-input ${m2FilledInputs[7] ? 'filled' : ''}`}
                  maxLength={m2Inputs[7].maxLength} value={m2InputValues[7] || ''}
                  onChange={(e) => handleM2InputChange(7, e.target.value)}
                  onFocus={() => handleM2Focus(7)} onBlur={() => handleM2Blur(7)}
                  onKeyPress={(e) => handleM2KeyPress(e, 7)} style={{ width: getM2InputWidth(7) }}
                /> in higher cogn<input
                  type="text" data-input-id="m2-8"
                  className={`m2-gap-input ${m2FilledInputs[8] ? 'filled' : ''}`}
                  maxLength={m2Inputs[8].maxLength} value={m2InputValues[8] || ''}
                  onChange={(e) => handleM2InputChange(8, e.target.value)}
                  onFocus={() => handleM2Focus(8)} onBlur={() => handleM2Blur(8)}
                  onKeyPress={(e) => handleM2KeyPress(e, 8)} style={{ width: getM2InputWidth(8) }}
                /> functions su<input
                  type="text" data-input-id="m2-9"
                  className={`m2-gap-input ${m2FilledInputs[9] ? 'filled' : ''}`}
                  maxLength={m2Inputs[9].maxLength} value={m2InputValues[9] || ''}
                  onChange={(e) => handleM2InputChange(9, e.target.value)}
                  onFocus={() => handleM2Focus(9)} onBlur={() => handleM2Blur(9)}
                  onKeyPress={(e) => handleM2KeyPress(e, 9)} style={{ width: getM2InputWidth(9) }}
                /> as reasoning, planning, and language. The cerebellum coordinates movement and balance, while the brainstem controls vital bodily functions like breathing and heart rate. Together, they enable the brain to perform its various tasks.
                  </>
                )}
              </div>
            </div>
          </div>
        </div>
        
        <VolumeControl isOpen={isM2FBVolumeOpen} onClose={closeM2FBVolume} buttonRef={m2FBVolumeButtonRef as any} />
        
        <MobileQuestionNav 
          onBack={() => {
            setShowModule2FillBlanks(false);
            setShowModule2(true);
          }}
          onHome={() => {
            setShowModule2FillBlanks(false);
            if (testBankType === 'tpo') {
              handleTabChange('TPO');
            } else {
              handleTabChange('Test');
            }
          }}
          onNext={() => {
            setShowModule2FillBlanks(false);
            setShowModule2Question11(true);
          }}
        />
      </div>
    );
  };

  // Module 2 - Question 11 (Email - Art Workshop Date)
  const Module2Question11Screen = () => {
    const [selectedAnswer11, setSelectedAnswer11] = useState<string | null>(null);
    const correctAnswer = "September 12th";

    const answerOptions = [
      "September 10th",
      "September 12th",
      "September 20th",
      "September 30th"
    ];

    // CMS PRIORITY: 1st Academic Passage question in Module 2 (position-based)
    const cmsSection11 = getCurrentSectionData('Reading');
    const cmsDailyQ11 = getAcademicPassageQuestionByIndex('Reading', 2, 0);

    const cmsPassageText11 = cmsDailyQ11?.passageText || null;
    const cmsPassageTitle11 = cmsDailyQ11?.passageTitle || null;
    const cmsQuestionText11 = cmsDailyQ11?.questionText || null;
    const cmsAnswerOptions11 = (cmsDailyQ11?.options && cmsDailyQ11!.options!.length > 0)
      ? cmsDailyQ11!.options! : null;
    const cmsCorrectAnswer11 = cmsDailyQ11?.correctAnswer as string | null || null;


    return (
      <div className="fixed inset-0 bg-white z-50 flex flex-col">
        {/* Header */}
        <div className="flex bg-[#1e6b73] h-12 sm:h-16 items-center justify-between px-2 sm:px-8 shadow-lg">
          <div className="flex items-center shrink-0">
            <div className="text-white text-sm sm:text-2xl font-['Inter',_sans-serif] font-bold tracking-wide cursor-pointer hover:opacity-80 transition-opacity leading-tight flex items-center gap-1.5" onClick={() => { setShowModule2Question11(false); if (testBankType === 'tpo') { handleTabChange('TPO'); } else { handleTabChange('Test'); } }} title="홈으로 이동" role="button" aria-label="홈으로 이동"><svg className="w-4 h-4 md:w-5 md:h-5 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M3 11.5L12 4l9 7.5"/><path d="M5.5 10.5V20h13v-9.5"/><path d="M10 20v-5.5h4V20"/></svg><span>*toefl ibt</span></div>
          </div>
          <div className="flex items-center gap-1.5 sm:gap-3">
            <button ref={volumeButtonRef} onClick={toggleVolume} className="flex items-center gap-1 sm:gap-3 bg-[#0A6068] border border-white rounded-lg px-2 sm:px-5 py-1.5 sm:py-2 hover:bg-[#084d52] transition-colors">
              <span className="text-white font-['Inter',_sans-serif] font-semibold text-xs sm:text-base">Volume</span>
              <svg className="w-4 h-4 sm:w-5 sm:h-5" viewBox="0 0 24 24" fill="white"><path d="M3 9v6h4l5 5V4L7 9H3zm13.5 3c0-1.77-1.02-3.29-2.5-4.03v8.05c1.48-.73 2.5-2.25 2.5-4.02zM14 3.23v2.06c2.89.86 5 3.54 5 6.71s-2.11 5.85-5 6.71v2.06c4.01-.91 7-4.49 7-8.77s-2.99-7.86-7-8.77z"/></svg>
            </button>
            <button className="flex items-center gap-1 sm:gap-2 bg-[#0A6068] border border-white rounded-lg px-2 sm:px-5 py-1.5 sm:py-2 hover:bg-[#084d52] transition-colors" onClick={() => { setShowModule2Question11(false); setShowModule2FillBlanks(true); }}>
              <svg className="w-3.5 h-3.5 sm:w-4 sm:h-4" viewBox="0 0 24 24" fill="white"><path d="M15.41 7.41L14 6l-6 6 6 6 1.41-1.41L10.83 12z"/></svg>
              <span className="text-white font-['Inter',_sans-serif] font-semibold text-xs sm:text-base">Back</span>
            </button>
            <button className="flex items-center gap-1 sm:gap-2 bg-white border-2 border-[#0A6068] rounded-lg px-2 sm:px-5 py-1.5 sm:py-2 hover:bg-gray-100 transition-colors" onClick={() => { setShowModule2Question11(false); setShowModule2Question12(true); }}>
              <span className="text-[#0A6068] font-['Inter',_sans-serif] font-semibold text-xs sm:text-base">Next</span>
              <svg className="w-3.5 h-3.5 sm:w-4 sm:h-4" viewBox="0 0 24 24" fill="#0A6068"><path d="M8.59 16.59L10 18l6-6-6-6-1.41 1.41L13.17 12z"/></svg>
            </button>
          </div>
        </div>

        {/* Navigation tabs */}
        <div className="bg-white border-b border-gray-300">
          <div className="px-3 sm:px-8 py-2 sm:py-3">
            <div className="flex gap-4 sm:gap-8">
              <div className="text-gray-700 font-['Inter',_sans-serif] text-sm sm:text-base font-bold border-b-2 border-[#1e6b73] pb-2">Reading</div>
              <div className="text-gray-500 text-xs sm:text-sm font-['Inter',_sans-serif] font-medium self-end pb-2">Question 11 of 20</div>
            </div>
          </div>
        </div>

        {/* Main content */}
        <div className="flex-1 overflow-auto bg-white border border-black">
          <h1 className="hidden sm:block text-xl md:text-2xl lg:text-3xl font-['Inter',_sans-serif] font-bold text-black py-6 lg:py-8 text-center">{getDailyLifePageTitle(cmsPassageTitle11, cmsPassageText11)}</h1>
          
          <ResizableReadingLayout
            passageTitle={getDailyLifePageTitle(null, cmsPassageText11)}
            passageSummary={<><strong>Art Workshop Reservation Confirmation</strong><br/>From: artforeveryone@dmail.com</>}
            questionInfo="1/2"
            onBack={() => { setShowModule2Question11(false); setShowModule2FillBlanks(true); }}
            onNext={() => { setShowModule2Question11(false); setShowModule2Question12(true); }}
            onSubmit={() => { setShowModule2Question11(false); setShowModule2Question12(true); }}
            leftContent={
              <div className="relative w-full">
                {/* CMS PRIORITY: render template from CMS passageText JSON */}
                {cmsPassageText11
                  ? (renderDailyLifePassage(cmsPassageText11) ?? (
                      <div className="border-2 border-gray-200 rounded-lg p-4">
                        <p className="font-[\'Inter\',_sans-serif] text-sm whitespace-pre-wrap">{cmsPassageText11}</p>
                      </div>
                    ))
                  : (
              <div className="relative w-full">
                <div className="border-2 md:border-4 border-[#1e6b73] rounded-lg overflow-hidden bg-white" style={{ color: '#1e6b73' }}>
                  <div className="bg-white">
                    <div className="flex border-b-2 border-[#1e6b73]">
                      <div className="bg-[#1e6b73] text-white font-['Inter',_sans-serif] font-bold px-2 sm:px-4 py-1 sm:py-1.5 w-20 sm:w-[104px] text-sm sm:text-base">To:</div>
                      <div className="flex-1 bg-white px-2 sm:px-4 py-1 sm:py-1.5 font-['Inter',_sans-serif] text-sm sm:text-base">edward56L@dmail.com</div>
                    </div>
                    <div className="flex border-b-2 border-[#1e6b73]">
                      <div className="bg-[#1e6b73] text-white font-['Inter',_sans-serif] font-bold px-2 sm:px-4 py-1 sm:py-1.5 w-20 sm:w-[104px] text-sm sm:text-base">From:</div>
                      <div className="flex-1 bg-white px-2 sm:px-4 py-1 sm:py-1.5 font-['Inter',_sans-serif] text-sm sm:text-base">artforeveryone@dmail.com</div>
                    </div>
                    <div className="flex border-b-2 border-[#1e6b73]">
                      <div className="bg-[#1e6b73] text-white font-['Inter',_sans-serif] font-bold px-2 sm:px-4 py-1 sm:py-1.5 w-20 sm:w-[104px] text-sm sm:text-base">Date:</div>
                      <div className="flex-1 bg-white px-2 sm:px-4 py-1 sm:py-1.5 font-['Inter',_sans-serif] text-sm sm:text-base">10/09/2025</div>
                    </div>
                    <div className="flex border-b-2 border-[#1e6b73]">
                      <div className="bg-[#1e6b73] text-white font-['Inter',_sans-serif] font-bold px-2 sm:px-4 py-1 sm:py-1.5 w-20 sm:w-[104px] text-sm sm:text-base">Subject:</div>
                      <div className="flex-1 bg-white px-2 sm:px-4 py-1 sm:py-1.5 font-['Inter',_sans-serif] text-sm sm:text-base">Art Workshop Reservation Confirmation</div>
                    </div>
                  </div>
                  <div className="p-3 sm:p-6 bg-white border-2 sm:border-4 border-current m-1 sm:m-2 max-h-[400px] overflow-y-auto text-sm sm:text-base">
                    <p className="font-['Inter',_sans-serif] mb-4 text-sm sm:text-base">Dear Ms. Edwards,</p>
                    <p className="font-['Inter',_sans-serif] mb-4 text-sm sm:text-base">
                      The reservation for the art workshop that you made on September 10th has been confirmed. The workshop will take place on September 20th at 3:00 PM. All necessary arts supplies will be provided, but please bring your own apron or smock.
                    </p>
                    <p className="font-['Inter',_sans-serif] mb-4 text-sm sm:text-base">Best regards,</p>
                    <p className="font-['Inter',_sans-serif] text-sm sm:text-base">Laura Bennett</p>
                  </div>
                </div>
              </div>
                  )
                }
              </div>
            }
            rightContent={
              <>
                <h3 className="text-base sm:text-lg md:text-xl font-['Inter',_sans-serif] font-bold text-black mb-4 md:mb-8 lg:mb-10">{cmsQuestionText11 || "When is the date of the art workshop?"}</h3>
                <div className="space-y-3 md:space-y-4 lg:space-y-6">
                  {(cmsAnswerOptions11 || answerOptions).map((option, index) => (
                    <RadioOption
                      key={index}
                      id={`module2-q11-option-${index}`}
                      name="module2-q11"
                      value={option}
                      checked={selectedAnswer11 === option}
                      onChange={() => { setSelectedAnswer11(option); if (typeof window !== 'undefined') (window as any).__moduleAnswers = { ...((window as any).__moduleAnswers || {}), 11: option }; }}
                      label={option.replace(/^[A-D]\.\s*/, '')}
                      size="sm"
                    />
                  ))}
                </div>
              </>
            }
          />
        </div>
        
        <MobileQuestionNav 
          onBack={() => {
            setShowModule2Question11(false);
            setShowModule2FillBlanks(true);
          }}
          onHome={() => {
            setShowModule2Question11(false);
            if (testBankType === 'tpo') {
              handleTabChange('TPO');
            } else {
              handleTabChange('Test');
            }
          }}
          onNext={() => {
            setShowModule2Question11(false);
            setShowModule2Question12(true);
          }}
        />
      </div>
    );
  };

  // Module 2 - Question 12 (Email - What to bring)
  const Module2Question12Screen = () => {
    const [selectedAnswer12, setSelectedAnswer12] = useState<string | null>(null);
    const correctAnswer = "A protective garment";

    const answerOptions = [
      "A payment method",
      "Extra paint",
      "A protective garment",
      "Proof of reservation"
    ];

    // CMS PRIORITY: 2nd Academic Passage question in Module 2 (position-based)
    const cmsSection12 = getCurrentSectionData('Reading');
    const cmsDailyQ12 = getAcademicPassageQuestionByIndex('Reading', 2, 1);

    const cmsPassageText12 = cmsDailyQ12?.passageText || null;
    const cmsPassageTitle12 = cmsDailyQ12?.passageTitle || null;
    const cmsQuestionText12 = cmsDailyQ12?.questionText || null;
    const cmsAnswerOptions12 = (cmsDailyQ12?.options && cmsDailyQ12!.options!.length > 0)
      ? cmsDailyQ12!.options! : null;
    const cmsCorrectAnswer12 = cmsDailyQ12?.correctAnswer as string | null || null;


    return (
      <div className="fixed inset-0 bg-white z-50 flex flex-col">
        {/* Header */}
        <div className="bg-[#1e6b73] h-16 flex items-center justify-between px-8 shadow-lg">
          <div className="flex items-center">
            <div 
              className="text-white text-2xl font-['Inter',_sans-serif] font-bold tracking-wide cursor-pointer hover:opacity-80 transition-opacity flex items-center gap-1.5"
              onClick={() => {
                setShowModule2Question12(false);
                if (testBankType === 'tpo') {
                  handleTabChange('TPO');
                } else {
                  handleTabChange('Test');
                }
              }}
             title="홈으로 이동" role="button" aria-label="홈으로 이동"><svg className="w-4 h-4 md:w-5 md:h-5 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M3 11.5L12 4l9 7.5"/><path d="M5.5 10.5V20h13v-9.5"/><path d="M10 20v-5.5h4V20"/></svg><span>*toefl ibt</span></div>
          </div>
          <div className="flex items-center gap-3">
            {/* Volume Button */}
            <button ref={volumeButtonRef} onClick={toggleVolume} className="flex items-center gap-3 bg-[#0A6068] border border-white rounded-lg px-5 py-2 hover:bg-[#084d52] transition-colors">
              <span className="text-white font-['Inter',_sans-serif] font-semibold text-base">Volume</span>
              <svg className="w-5 h-5" viewBox="0 0 24 24" fill="white">
                <path d="M3 9v6h4l5 5V4L7 9H3zm13.5 3c0-1.77-1.02-3.29-2.5-4.03v8.05c1.48-.73 2.5-2.25 2.5-4.02zM14 3.23v2.06c2.89.86 5 3.54 5 6.71s-2.11 5.85-5 6.71v2.06c4.01-.91 7-4.49 7-8.77s-2.99-7.86-7-8.77z"/>
              </svg>
            </button>
            
            {/* Back Button */}
            <button 
              className="flex items-center gap-2 bg-[#0A6068] border border-white rounded-lg px-5 py-2 hover:bg-[#084d52] transition-colors"
              onClick={() => {
                setShowModule2Question12(false);
                setShowModule2Question11(true);
              }}
            >
              <svg className="w-4 h-4" viewBox="0 0 24 24" fill="white">
                <path d="M15.41 7.41L14 6l-6 6 6 6 1.41-1.41L10.83 12z"/>
              </svg>
              <span className="text-white font-['Inter',_sans-serif] font-semibold text-base">Back</span>
            </button>
            
            {/* Next Button */}
            <button 
              className="flex items-center gap-2 bg-white border-2 border-[#0A6068] rounded-lg px-5 py-2 hover:bg-gray-100 transition-colors"
              onClick={() => {
                setShowModule2Question12(false);
                setShowModule2Question13(true);
              }}
            >
              <span className="text-[#0A6068] font-['Inter',_sans-serif] font-semibold text-base">Next</span>
              <svg className="w-4 h-4" viewBox="0 0 24 24" fill="#0A6068">
                <path d="M8.59 16.59L10 18l6-6-6-6-1.41 1.41L13.17 12z"/>
              </svg>
            </button>
          </div>
        </div>

        {/* Navigation tabs */}
        <div className="bg-white border-b border-gray-300">
          <div className="px-3 md:px-8 py-3">
            <div className="flex gap-4 md:gap-8">
              <div className="text-gray-700 font-['Inter',_sans-serif] font-bold border-b-2 border-[#1e6b73] pb-2">
                Reading
              </div>
              <div className="text-gray-500 text-sm font-['Inter',_sans-serif] font-medium self-end pb-2">
                Question 12 of 20
              </div>
            </div>
          </div>
        </div>

        {/* Main content */}
        <div className="flex-1 overflow-auto bg-white border border-black">
          <h1 className="hidden sm:block text-xl md:text-2xl lg:text-3xl font-['Inter',_sans-serif] font-bold text-black py-6 lg:py-8 text-center">{getDailyLifePageTitle(cmsPassageTitle12, cmsPassageText12)}</h1>
          
          <ResizableReadingLayout
            passageTitle={getDailyLifePageTitle(null, cmsPassageText12)}
            passageSummary={<><strong>Art Workshop Reservation Confirmation</strong><br/>From: artforeveryone@dmail.com</>}
            questionInfo="2/2"
            onBack={() => { setShowModule2Question12(false); setShowModule2Question11(true); }}
            onPrev={() => { setShowModule2Question12(false); setShowModule2Question11(true); }}
            onNext={() => { setShowModule2Question12(false); setShowModule2Question13(true); }}
            onSubmit={() => { setShowModule2Question12(false); setShowModule2Question13(true); }}
            leftContent={
              <div className="relative w-full">
                {/* CMS PRIORITY */}
                {cmsPassageText12
                  ? (renderDailyLifePassage(cmsPassageText12) ?? (
                      <div className="border-2 border-gray-200 rounded-lg p-4">
                        <p className="font-[\'Inter\',_sans-serif] text-sm whitespace-pre-wrap">{cmsPassageText12}</p>
                      </div>
                    ))
                  : (
                    <div className="relative w-full">
                <div className="border-2 md:border-4 border-[#1e6b73] rounded-lg overflow-hidden bg-white" style={{ color: '#1e6b73' }}>
                  {/* Email Header Fields */}
                  <div className="bg-white">
                    <div className="flex border-b-2 border-[#1e6b73]">
                      <div className="bg-[#1e6b73] text-white font-['Inter',_sans-serif] font-bold px-2 sm:px-4 py-1 sm:py-1.5 w-20 sm:w-[104px] text-sm sm:text-base">To:</div>
                      <div className="flex-1 bg-white px-2 sm:px-4 py-1 sm:py-1.5 font-['Inter',_sans-serif] text-sm sm:text-base">edward56L@dmail.com</div>
                    </div>
                    <div className="flex border-b-2 border-[#1e6b73]">
                      <div className="bg-[#1e6b73] text-white font-['Inter',_sans-serif] font-bold px-2 sm:px-4 py-1 sm:py-1.5 w-20 sm:w-[104px] text-sm sm:text-base">From:</div>
                      <div className="flex-1 bg-white px-2 sm:px-4 py-1 sm:py-1.5 font-['Inter',_sans-serif] text-sm sm:text-base">artforeveryone@dmail.com</div>
                    </div>
                    <div className="flex border-b-2 border-[#1e6b73]">
                      <div className="bg-[#1e6b73] text-white font-['Inter',_sans-serif] font-bold px-2 sm:px-4 py-1 sm:py-1.5 w-20 sm:w-[104px] text-sm sm:text-base">Date:</div>
                      <div className="flex-1 bg-white px-2 sm:px-4 py-1 sm:py-1.5 font-['Inter',_sans-serif] text-sm sm:text-base">10/09/2025</div>
                    </div>
                    <div className="flex border-b-2 border-[#1e6b73]">
                      <div className="bg-[#1e6b73] text-white font-['Inter',_sans-serif] font-bold px-2 sm:px-4 py-1 sm:py-1.5 w-20 sm:w-[104px] text-sm sm:text-base">Subject:</div>
                      <div className="flex-1 bg-white px-2 sm:px-4 py-1 sm:py-1.5 font-['Inter',_sans-serif] text-sm sm:text-base">Art Workshop Reservation Confirmation</div>
                    </div>
                  </div>
                  
                  {/* Email Body */}
                  <div className="p-3 sm:p-6 bg-white border-2 sm:border-4 border-current m-1 sm:m-2 max-h-[400px] overflow-y-auto text-sm sm:text-base">
                    <p className="font-['Inter',_sans-serif] mb-4 text-sm sm:text-base">Dear Ms. Edwards,</p>
                    <p className="font-['Inter',_sans-serif] mb-4 text-sm sm:text-base">
                      The reservation for the art workshop that you made on September 10th has been confirmed. The workshop will take place on September 20th at 3:00 PM. All necessary arts supplies will be provided, but please bring your own apron or smock.
                    </p>
                    <p className="font-['Inter',_sans-serif] mb-4 text-sm sm:text-base">Best regards,</p>
                    <p className="font-['Inter',_sans-serif] text-sm sm:text-base">Laura Bennett</p>
                  </div>
                </div>

                    </div>
                  )
                }
              </div>
            }
            rightContent={
              <>
                <h3 className="text-base sm:text-lg md:text-xl font-['Inter',_sans-serif] font-bold text-black mb-4 md:mb-8 lg:mb-10">{cmsQuestionText12 || "What should Ms. Edwards bring to the workshop?"}</h3>
                
                <div className="space-y-3 md:space-y-4 lg:space-y-6">
                  {(cmsAnswerOptions12 || answerOptions).map((option, index) => (
                    <RadioOption
                      key={index}
                      id={`module2-q12-option-${index}`}
                      name="module2-q12"
                      value={option}
                      checked={selectedAnswer12 === option}
                      onChange={() => { setSelectedAnswer12(option); if (typeof window !== 'undefined') (window as any).__moduleAnswers = { ...((window as any).__moduleAnswers || {}), 12: option }; }}
                      label={option.replace(/^[A-D]\.\s*/, '')}
                      size="sm"
                    />
                  ))}
                </div>
              </>
            }
          />
        </div>
        
        <MobileQuestionNav 
          onBack={() => {
            setShowModule2Question12(false);
            setShowModule2Question11(true);
          }}
          onHome={() => {
            setShowModule2Question12(false);
            if (testBankType === 'tpo') {
              handleTabChange('TPO');
            } else {
              handleTabChange('Test');
            }
          }}
          onNext={() => {
            setShowModule2Question12(false);
            setShowModule2Question13(true);
          }}
        />
      </div>
    );
  };

  // Module 2 - Question 13 (Email - Main Purpose)
  const Module2Question13Screen = () => {
    const [selectedAnswer13, setSelectedAnswer13] = useState<string | null>(null);
    const correctAnswer = "To announce a discount available to fitness-center members";

    const answerOptions = [
      "To attract customers to a new fitness center",
      "To provide Ms. Nguyen with an opportunity to provide expert personal training",
      "To celebrate Ms. Nguyen's achievements in wellness",
      "To announce a discount available to fitness-center members"
    ];

    // CMS PRIORITY: 3rd Academic Passage question in Module 2 (position-based)
    const cmsSection13 = getCurrentSectionData('Reading');
    const cmsDailyQ13 = getAcademicPassageQuestionByIndex('Reading', 2, 2);

    const cmsPassageText13 = cmsDailyQ13?.passageText || null;
    const cmsPassageTitle13 = cmsDailyQ13?.passageTitle || null;
    const cmsQuestionText13 = cmsDailyQ13?.questionText || null;
    const cmsAnswerOptions13 = (cmsDailyQ13?.options && cmsDailyQ13!.options!.length > 0)
      ? cmsDailyQ13!.options! : null;
    const cmsCorrectAnswer13 = cmsDailyQ13?.correctAnswer as string | null || null;


    return (
      <div className="fixed inset-0 bg-white z-50 flex flex-col">
        {/* Header */}
        <div className="bg-[#1e6b73] h-16 flex items-center justify-between px-8 shadow-lg">
          <div className="flex items-center">
            <div 
              className="text-white text-2xl font-['Inter',_sans-serif] font-bold tracking-wide cursor-pointer hover:opacity-80 transition-opacity flex items-center gap-1.5"
              onClick={() => {
                setShowModule2Question13(false);
                if (testBankType === 'tpo') {
                  handleTabChange('TPO');
                } else {
                  handleTabChange('Test');
                }
              }}
             title="홈으로 이동" role="button" aria-label="홈으로 이동"><svg className="w-4 h-4 md:w-5 md:h-5 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M3 11.5L12 4l9 7.5"/><path d="M5.5 10.5V20h13v-9.5"/><path d="M10 20v-5.5h4V20"/></svg><span>*toefl ibt</span></div>
          </div>
          <div className="flex items-center gap-3">
            {/* Volume Button */}
            <button ref={volumeButtonRef} onClick={toggleVolume} className="flex items-center gap-3 bg-[#0A6068] border border-white rounded-lg px-5 py-2 hover:bg-[#084d52] transition-colors">
              <span className="text-white font-['Inter',_sans-serif] font-semibold text-base">Volume</span>
              <svg className="w-5 h-5" viewBox="0 0 24 24" fill="white">
                <path d="M3 9v6h4l5 5V4L7 9H3zm13.5 3c0-1.77-1.02-3.29-2.5-4.03v8.05c1.48-.73 2.5-2.25 2.5-4.02zM14 3.23v2.06c2.89.86 5 3.54 5 6.71s-2.11 5.85-5 6.71v2.06c4.01-.91 7-4.49 7-8.77s-2.99-7.86-7-8.77z"/>
              </svg>
            </button>
            
            {/* Back Button */}
            <button 
              className="flex items-center gap-2 bg-[#0A6068] border border-white rounded-lg px-5 py-2 hover:bg-[#084d52] transition-colors"
              onClick={() => {
                setShowModule2Question13(false);
                setShowModule2Question12(true);
              }}
            >
              <svg className="w-4 h-4" viewBox="0 0 24 24" fill="white">
                <path d="M15.41 7.41L14 6l-6 6 6 6 1.41-1.41L10.83 12z"/>
              </svg>
              <span className="text-white font-['Inter',_sans-serif] font-semibold text-base">Back</span>
            </button>
            
            {/* Next Button */}
            <button 
              className="flex items-center gap-2 bg-white border-2 border-[#0A6068] rounded-lg px-5 py-2 hover:bg-gray-100 transition-colors"
              onClick={() => {
                setShowModule2Question13(false);
                setShowModule2Question14(true);
              }}
            >
              <span className="text-[#0A6068] font-['Inter',_sans-serif] font-semibold text-base">Next</span>
              <svg className="w-4 h-4" viewBox="0 0 24 24" fill="#0A6068">
                <path d="M8.59 16.59L10 18l6-6-6-6-1.41 1.41L13.17 12z"/>
              </svg>
            </button>
          </div>
        </div>

        {/* Navigation tabs */}
        <div className="bg-white border-b border-gray-300">
          <div className="px-3 md:px-8 py-3">
            <div className="flex gap-4 md:gap-8">
              <div className="text-gray-700 font-['Inter',_sans-serif] font-bold border-b-2 border-[#1e6b73] pb-2">
                Reading
              </div>
              <div className="text-gray-500 text-sm font-['Inter',_sans-serif] font-medium self-end pb-2">
                Question 13 of 20
              </div>
            </div>
          </div>
        </div>

        {/* Main content */}
        <div className="flex-1 overflow-auto bg-white border border-black">
          <h1 className="text-lg sm:text-xl md:text-2xl lg:text-3xl font-['Inter',_sans-serif] font-bold text-black py-3 md:py-6 lg:py-8 text-center">{getDailyLifePageTitle(cmsPassageTitle13, cmsPassageText13)}</h1>
          
          <ResizableReadingLayout
            passageTitle={getDailyLifePageTitle(null, cmsPassageText13)}
            passageSummary={<><strong>Grand Opening Invitation</strong><br/>From: part.gymworkers@dmail.com</>}
            questionInfo="1/3"
            onBack={() => { setShowModule2Question13(false); setShowModule2Question12(true); }}
            onPrev={() => { setShowModule2Question13(false); setShowModule2Question12(true); }}
            onNext={() => { setShowModule2Question13(false); setShowModule2Question14(true); }}
            onSubmit={() => { setShowModule2Question13(false); setShowModule2Question14(true); }}
            leftContent={
              <div className="relative w-full">
                {/* CMS PRIORITY: render template from CMS passageText JSON */}
                {cmsPassageText13
                  ? (renderDailyLifePassage(cmsPassageText13) ?? (
                      <div className="border-2 border-gray-200 rounded-lg p-4">
                        <p className="font-[\'Inter\',_sans-serif] text-sm whitespace-pre-wrap">{cmsPassageText13}</p>
                      </div>
                    ))
                  : (
              <div className="relative w-full">
                {/* CMS PRIORITY: render template from CMS passageText JSON */}
                {cmsPassageText13
                  ? (renderDailyLifePassage(cmsPassageText13) ?? (
                      <div className="border-2 border-gray-200 rounded-lg p-4">
                        <p className="font-[\'Inter\',_sans-serif] text-sm whitespace-pre-wrap">{cmsPassageText13}</p>
                      </div>
                    ))
                  : (
              <div className="relative w-full">
                <div className="border-2 md:border-4 border-[#9d5a2f] rounded-lg overflow-hidden bg-white">
                  {/* Email Header Fields */}
                  <div className="bg-white">
                    <div className="flex border-b-2 border-[#9d5a2f]">
                      <div className="bg-[#9d5a2f] text-white font-['Inter',_sans-serif] font-bold px-2 sm:px-4 py-1 sm:py-1.5 w-20 sm:w-[104px] text-sm sm:text-base">To:</div>
                      <div className="flex-1 bg-white px-2 sm:px-4 py-1 sm:py-1.5 font-['Inter',_sans-serif] text-sm sm:text-base">nguyenbooklover@dmail.com</div>
                    </div>
                    <div className="flex border-b-2 border-[#9d5a2f]">
                      <div className="bg-[#9d5a2f] text-white font-['Inter',_sans-serif] font-bold px-2 sm:px-4 py-1 sm:py-1.5 w-20 sm:w-[104px] text-sm sm:text-base">From:</div>
                      <div className="flex-1 bg-white px-2 sm:px-4 py-1 sm:py-1.5 font-['Inter',_sans-serif] text-sm sm:text-base">part.gymworkers@dmail.com</div>
                    </div>
                    <div className="flex border-b-2 border-[#9d5a2f]">
                      <div className="bg-[#9d5a2f] text-white font-['Inter',_sans-serif] font-bold px-2 sm:px-4 py-1 sm:py-1.5 w-20 sm:w-[104px] text-sm sm:text-base">Subject:</div>
                      <div className="flex-1 bg-white px-2 sm:px-4 py-1 sm:py-1.5 font-['Inter',_sans-serif] text-sm sm:text-base">You're Invited – Bring Friends & Family to Our Grand Opening!</div>
                    </div>
                  </div>
                  
                  {/* Email Body */}
                  <div className="p-3 md:p-5 bg-white border-2 md:border-4 border-[#9d5a2f] m-1 md:m-2 max-h-[450px] overflow-y-auto text-sm md:text-base">
                    <p className="font-['Inter',_sans-serif] mb-3">Dear Ms. Nguyen,</p>
                    <p className="font-['Inter',_sans-serif] mb-3">
                      We're excited to invite you—and your friends and family—to the grand opening of our new branch at 25 Orchid Street, happening next Monday. This event is a great opportunity to explore our state-of-the-art facility, featuring top-tier equipment, energizing group classes, and expert personal training.
                    </p>
                    <p className="font-['Inter',_sans-serif] mb-3">
                      This celebration, exclusively for our valued members and their guests, will include guided tours, live fitness demonstrations, and complimentary refreshments. It's the perfect chance to experience our community-focused approach to wellness and introduce others to a space designed for all fitness levels.
                    </p>
                    <p className="font-['Inter',_sans-serif] mb-3">
                      Bring your friends and family! We're offering a special one-day-only discount on memberships for all attendees.
                    </p>
                    <p className="font-['Inter',_sans-serif] mb-3">
                      For questions or to RSVP, contact our customer service team at 555-1234.
                    </p>
                    <p className="font-['Inter',_sans-serif] mb-2">Warm regards,</p>
                    <p className="font-['Inter',_sans-serif]">John Parker</p>
                  </div>
                </div>
              </div>
                  )
                }
              </div>
                  )
                }
              </div>
            }
            rightContent={
              <>
                <h3 className="text-base sm:text-lg md:text-xl font-['Inter',_sans-serif] font-bold text-black mb-4 md:mb-8 lg:mb-10">{cmsQuestionText13 || "What is the main purpose of the email?"}</h3>
                
                <div className="space-y-3 md:space-y-4 lg:space-y-6">
                  {(cmsAnswerOptions13 || answerOptions).map((option, index) => (
                    <RadioOption
                      key={index}
                      id={`module2-q13-option-${index}`}
                      name="module2-q13"
                      value={option}
                      checked={selectedAnswer13 === option}
                      onChange={() => { setSelectedAnswer13(option); if (typeof window !== 'undefined') (window as any).__moduleAnswers = { ...((window as any).__moduleAnswers || {}), 13: option }; }}
                      label={option.replace(/^[A-D]\.\s*/, '')}
                      size="sm"
                    />
                  ))}
                </div>
              </>
            }
          />
        </div>
        
        <MobileQuestionNav 
          onBack={() => {
            setShowModule2Question13(false);
            setShowModule2Question12(true);
          }}
          onHome={() => {
            setShowModule2Question13(false);
            if (testBankType === 'tpo') {
              handleTabChange('TPO');
            } else {
              handleTabChange('Test');
            }
          }}
          onNext={() => {
            setShowModule2Question13(false);
            setShowModule2Question14(true);
          }}
        />
      </div>
    );
  };

  // Module 2 - Question 14 (Email - Relationship inference)
  const Module2Question14Screen = () => {
    const [selectedAnswer14, setSelectedAnswer14] = useState<string | null>(null);
    const correctAnswer = "She is a member at one of the fitness center's other locations.";

    const answerOptions = [
      "She helps the fitness center to organize activities.",
      "She has already explored the new facility.",
      "She is a member at one of the fitness center's other locations.",
      "She is new to using fitness centers and exercise equipment."
    ];

    // CMS PRIORITY: 4th Academic Passage question in Module 2 (position-based)
    const cmsSection14 = getCurrentSectionData('Reading');
    const cmsDailyQ14 = getAcademicPassageQuestionByIndex('Reading', 2, 3);

    const cmsPassageText14 = cmsDailyQ14?.passageText || null;
    const cmsPassageTitle14 = cmsDailyQ14?.passageTitle || null;
    const cmsQuestionText14 = cmsDailyQ14?.questionText || null;
    const cmsAnswerOptions14 = (cmsDailyQ14?.options && cmsDailyQ14!.options!.length > 0)
      ? cmsDailyQ14!.options! : null;
    const cmsCorrectAnswer14 = cmsDailyQ14?.correctAnswer as string | null || null;


    return (
      <div className="fixed inset-0 bg-white z-50 flex flex-col">
        {/* Header */}
        <div className="bg-[#1e6b73] h-16 flex items-center justify-between px-8 shadow-lg">
          <div className="flex items-center">
            <div 
              className="text-white text-2xl font-['Inter',_sans-serif] font-bold tracking-wide cursor-pointer hover:opacity-80 transition-opacity flex items-center gap-1.5"
              onClick={() => {
                setShowModule2Question14(false);
                if (testBankType === 'tpo') {
                  handleTabChange('TPO');
                } else {
                  handleTabChange('Test');
                }
              }}
             title="홈으로 이동" role="button" aria-label="홈으로 이동"><svg className="w-4 h-4 md:w-5 md:h-5 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M3 11.5L12 4l9 7.5"/><path d="M5.5 10.5V20h13v-9.5"/><path d="M10 20v-5.5h4V20"/></svg><span>*toefl ibt</span></div>
          </div>
          <div className="flex items-center gap-3">
            {/* Volume Button */}
            <button ref={volumeButtonRef} onClick={toggleVolume} className="flex items-center gap-3 bg-[#0A6068] border border-white rounded-lg px-5 py-2 hover:bg-[#084d52] transition-colors">
              <span className="text-white font-['Inter',_sans-serif] font-semibold text-base">Volume</span>
              <svg className="w-5 h-5" viewBox="0 0 24 24" fill="white">
                <path d="M3 9v6h4l5 5V4L7 9H3zm13.5 3c0-1.77-1.02-3.29-2.5-4.03v8.05c1.48-.73 2.5-2.25 2.5-4.02zM14 3.23v2.06c2.89.86 5 3.54 5 6.71s-2.11 5.85-5 6.71v2.06c4.01-.91 7-4.49 7-8.77s-2.99-7.86-7-8.77z"/>
              </svg>
            </button>
            
            {/* Back Button */}
            <button 
              className="flex items-center gap-2 bg-[#0A6068] border border-white rounded-lg px-5 py-2 hover:bg-[#084d52] transition-colors"
              onClick={() => {
                setShowModule2Question14(false);
                setShowModule2Question13(true);
              }}
            >
              <svg className="w-4 h-4" viewBox="0 0 24 24" fill="white">
                <path d="M15.41 7.41L14 6l-6 6 6 6 1.41-1.41L10.83 12z"/>
              </svg>
              <span className="text-white font-['Inter',_sans-serif] font-semibold text-base">Back</span>
            </button>
            
            {/* Next Button */}
            <button 
              className="flex items-center gap-2 bg-white border-2 border-[#0A6068] rounded-lg px-5 py-2 hover:bg-gray-100 transition-colors"
              onClick={() => {
                setShowModule2Question14(false);
                setShowModule2Question15(true);
              }}
            >
              <span className="text-[#0A6068] font-['Inter',_sans-serif] font-semibold text-base">Next</span>
              <svg className="w-4 h-4" viewBox="0 0 24 24" fill="#0A6068">
                <path d="M8.59 16.59L10 18l6-6-6-6-1.41 1.41L13.17 12z"/>
              </svg>
            </button>
          </div>
        </div>

        {/* Navigation tabs */}
        <div className="bg-white border-b border-gray-300">
          <div className="px-3 md:px-8 py-3">
            <div className="flex gap-4 md:gap-8">
              <div className="text-gray-700 font-['Inter',_sans-serif] font-bold border-b-2 border-[#1e6b73] pb-2">
                Reading
              </div>
              <div className="text-gray-500 text-sm font-['Inter',_sans-serif] font-medium self-end pb-2">
                Question 14 of 20
              </div>
            </div>
          </div>
        </div>

        {/* Main content */}
        <div className="flex-1 overflow-auto bg-white border border-black">
          <h1 className="text-lg sm:text-xl md:text-2xl lg:text-3xl font-['Inter',_sans-serif] font-bold text-black py-3 md:py-6 lg:py-8 text-center">{getDailyLifePageTitle(cmsPassageTitle14, cmsPassageText14)}</h1>
          
          <ResizableReadingLayout
            passageTitle={getDailyLifePageTitle(null, cmsPassageText14)}
            passageSummary={<><strong>Grand Opening Invitation</strong><br/>From: part.gymworkers@dmail.com</>}
            questionInfo="2/3"
            onBack={() => { setShowModule2Question14(false); setShowModule2Question13(true); }}
            onPrev={() => { setShowModule2Question14(false); setShowModule2Question13(true); }}
            onNext={() => { setShowModule2Question14(false); setShowModule2Question15(true); }}
            onSubmit={() => { setShowModule2Question14(false); setShowModule2Question15(true); }}
            leftContent={
              <div className="relative w-full">
                {/* CMS PRIORITY */}
                {cmsPassageText14
                  ? (renderDailyLifePassage(cmsPassageText14) ?? (
                      <div className="border-2 border-gray-200 rounded-lg p-4">
                        <p className="font-[\'Inter\',_sans-serif] text-sm whitespace-pre-wrap">{cmsPassageText14}</p>
                      </div>
                    ))
                  : (
                    <div className="relative w-full">
                <div className="border-2 md:border-4 border-[#9d5a2f] rounded-lg overflow-hidden bg-white">
                  {/* Email Header Fields */}
                  <div className="bg-white">
                    <div className="flex border-b-2 border-[#9d5a2f]">
                      <div className="bg-[#9d5a2f] text-white font-['Inter',_sans-serif] font-bold px-2 sm:px-4 py-1 sm:py-1.5 w-20 sm:w-[104px] text-sm sm:text-base">To:</div>
                      <div className="flex-1 bg-white px-2 sm:px-4 py-1 sm:py-1.5 font-['Inter',_sans-serif] text-sm sm:text-base">nguyenbooklover@dmail.com</div>
                    </div>
                    <div className="flex border-b-2 border-[#9d5a2f]">
                      <div className="bg-[#9d5a2f] text-white font-['Inter',_sans-serif] font-bold px-2 sm:px-4 py-1 sm:py-1.5 w-20 sm:w-[104px] text-sm sm:text-base">From:</div>
                      <div className="flex-1 bg-white px-2 sm:px-4 py-1 sm:py-1.5 font-['Inter',_sans-serif] text-sm sm:text-base">part.gymworkers@dmail.com</div>
                    </div>
                    <div className="flex border-b-2 border-[#9d5a2f]">
                      <div className="bg-[#9d5a2f] text-white font-['Inter',_sans-serif] font-bold px-2 sm:px-4 py-1 sm:py-1.5 w-20 sm:w-[104px] text-sm sm:text-base">Subject:</div>
                      <div className="flex-1 bg-white px-2 sm:px-4 py-1 sm:py-1.5 font-['Inter',_sans-serif] text-sm sm:text-base">You're Invited – Bring Friends & Family to Our Grand Opening!</div>
                    </div>
                  </div>
                  
                  {/* Email Body */}
                  <div className="p-3 md:p-5 bg-white border-2 md:border-4 border-[#9d5a2f] m-1 md:m-2 max-h-[450px] overflow-y-auto text-sm md:text-base">
                    <p className="font-['Inter',_sans-serif] mb-3">Dear Ms. Nguyen,</p>
                    <p className="font-['Inter',_sans-serif] mb-3">
                      We're excited to invite you—and your friends and family—to the grand opening of our new branch at 25 Orchid Street, happening next Monday. This event is a great opportunity to explore our state-of-the-art facility, featuring top-tier equipment, energizing group classes, and expert personal training.
                    </p>
                    <p className="font-['Inter',_sans-serif] mb-3">
                      This celebration, exclusively for our valued members and their guests, will include guided tours, live fitness demonstrations, and complimentary refreshments. It's the perfect chance to experience our community-focused approach to wellness and introduce others to a space designed for all fitness levels.
                    </p>
                    <p className="font-['Inter',_sans-serif] mb-3">
                      Bring your friends and family! We're offering a special one-day-only discount on memberships for all attendees.
                    </p>
                    <p className="font-['Inter',_sans-serif] mb-3">
                      For questions or to RSVP, contact our customer service team at 555-1234.
                    </p>
                    <p className="font-['Inter',_sans-serif] mb-2">Warm regards,</p>
                    <p className="font-['Inter',_sans-serif]">John Parker</p>
                  </div>
                </div>

                    </div>
                  )
                }
              </div>
            }
            rightContent={
              <>
                <h3 className="text-base sm:text-lg md:text-xl font-['Inter',_sans-serif] font-bold text-black mb-4 md:mb-8 lg:mb-10">{cmsQuestionText14 || "What can be inferred about Ms. Nguyen's relationship with the fitness center?"}</h3>
                
                <div className="space-y-3 md:space-y-4 lg:space-y-6">
                  {(cmsAnswerOptions14 || answerOptions).map((option, index) => (
                    <RadioOption
                      key={index}
                      id={`module2-q14-option-${index}`}
                      name="module2-q14"
                      value={option}
                      checked={selectedAnswer14 === option}
                      onChange={() => { setSelectedAnswer14(option); if (typeof window !== 'undefined') (window as any).__moduleAnswers = { ...((window as any).__moduleAnswers || {}), 14: option }; }}
                      label={option.replace(/^[A-D]\.\s*/, '')}
                      size="sm"
                    />
                  ))}
                </div>
              </>
            }
          />
        </div>
        
        <MobileQuestionNav 
          onBack={() => {
            setShowModule2Question14(false);
            setShowModule2Question13(true);
          }}
          onHome={() => {
            setShowModule2Question14(false);
            if (testBankType === 'tpo') {
              handleTabChange('TPO');
            } else {
              handleTabChange('Test');
            }
          }}
          onNext={() => {
            setShowModule2Question14(false);
            setShowModule2Question15(true);
          }}
        />
      </div>
    );
  };

  // Module 2 - Question 15 (Email - Bakery stall question duplicate of Module 1 Q15)
  const Module2Question15Screen = () => {
    const [selectedAnswer15, setSelectedAnswer15] = useState<string | null>(null);
    const correctAnswer = "To get freshly baked bread and pastries before they are gone";

    const answerOptions = [
      "To get the free samples given in mornings",
      "To get freshly baked bread and pastries before they are gone",
      "To meet the famous baker",
      "To take advantage of early morning discounts"
    ];

    // CMS PRIORITY: 5th Academic Passage question in Module 2 (position-based)
    const cmsSection15 = getCurrentSectionData('Reading');
    const cmsDailyQ15 = getAcademicPassageQuestionByIndex('Reading', 2, 4);

    const cmsPassageText15 = cmsDailyQ15?.passageText || null;
    const cmsPassageTitle15 = cmsDailyQ15?.passageTitle || null;
    const cmsQuestionText15 = cmsDailyQ15?.questionText || null;
    const cmsAnswerOptions15 = (cmsDailyQ15?.options && cmsDailyQ15!.options!.length > 0)
      ? cmsDailyQ15!.options! : null;
    const cmsCorrectAnswer15 = cmsDailyQ15?.correctAnswer as string | null || null;


    return (
      <div className="fixed inset-0 bg-white z-50 flex flex-col">
        {/* Header */}
        <div className="bg-[#1e6b73] h-16 flex items-center justify-between px-8 shadow-lg">
          <div className="flex items-center">
            <div 
              className="text-white text-2xl font-['Inter',_sans-serif] font-bold tracking-wide cursor-pointer hover:opacity-80 transition-opacity flex items-center gap-1.5"
              onClick={() => {
                setShowModule2Question15(false);
                if (testBankType === 'tpo') {
                  handleTabChange('TPO');
                } else {
                  handleTabChange('Test');
                }
              }}
             title="홈으로 이동" role="button" aria-label="홈으로 이동"><svg className="w-4 h-4 md:w-5 md:h-5 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M3 11.5L12 4l9 7.5"/><path d="M5.5 10.5V20h13v-9.5"/><path d="M10 20v-5.5h4V20"/></svg><span>*toefl ibt</span></div>
          </div>
          <div className="flex items-center gap-3">
            {/* Volume Button */}
            <button ref={volumeButtonRef} onClick={toggleVolume} className="flex items-center gap-3 bg-[#0A6068] border border-white rounded-lg px-5 py-2 hover:bg-[#084d52] transition-colors">
              <span className="text-white font-['Inter',_sans-serif] font-semibold text-base">Volume</span>
              <svg className="w-5 h-5" viewBox="0 0 24 24" fill="white">
                <path d="M3 9v6h4l5 5V4L7 9H3zm13.5 3c0-1.77-1.02-3.29-2.5-4.03v8.05c1.48-.73 2.5-2.25 2.5-4.02zM14 3.23v2.06c2.89.86 5 3.54 5 6.71s-2.11 5.85-5 6.71v2.06c4.01-.91 7-4.49 7-8.77s-2.99-7.86-7-8.77z"/>
              </svg>
            </button>
            
            {/* Back Button */}
            <button 
              className="flex items-center gap-2 bg-[#0A6068] border border-white rounded-lg px-5 py-2 hover:bg-[#084d52] transition-colors"
              onClick={() => {
                setShowModule2Question15(false);
                setShowModule2Question14(true);
              }}
            >
              <svg className="w-4 h-4" viewBox="0 0 24 24" fill="white">
                <path d="M15.41 7.41L14 6l-6 6 6 6 1.41-1.41L10.83 12z"/>
              </svg>
              <span className="text-white font-['Inter',_sans-serif] font-semibold text-base">Back</span>
            </button>
            
            {/* Next Button */}
            <button 
              className="flex items-center gap-2 bg-white border-2 border-[#0A6068] rounded-lg px-5 py-2 hover:bg-gray-100 transition-colors"
              onClick={() => {
                setShowModule2Question15(false);
                setShowModule2Question16(true);
              }}
            >
              <span className="text-[#0A6068] font-['Inter',_sans-serif] font-semibold text-base">Next</span>
              <svg className="w-4 h-4" viewBox="0 0 24 24" fill="#0A6068">
                <path d="M8.59 16.59L10 18l6-6-6-6-1.41 1.41L13.17 12z"/>
              </svg>
            </button>
          </div>
        </div>

        {/* Navigation tabs */}
        <div className="bg-white border-b border-gray-300">
          <div className="px-3 md:px-8 py-3">
            <div className="flex gap-4 md:gap-8">
              <div className="text-gray-700 font-['Inter',_sans-serif] font-bold border-b-2 border-[#1e6b73] pb-2">
                Reading
              </div>
              <div className="text-gray-500 text-sm font-['Inter',_sans-serif] font-medium self-end pb-2">
                Question 15 of 20
              </div>
            </div>
          </div>
        </div>

        {/* Main content */}
        <div className="flex-1 overflow-auto bg-white border border-black">
          <h1 className="text-lg sm:text-xl md:text-2xl lg:text-3xl font-['Inter',_sans-serif] font-bold text-black py-3 md:py-6 lg:py-8 text-center">{getDailyLifePageTitle(cmsPassageTitle15, cmsPassageText15)}</h1>
          
          <ResizableReadingLayout
            passageTitle={getDailyLifePageTitle(null, cmsPassageText15)}
            passageSummary={<><strong>Grand Opening Invitation</strong><br/>From: part.gymworkers@dmail.com</>}
            questionInfo="3/3"
            onBack={() => { setShowModule2Question15(false); setShowModule2Question14(true); }}
            onPrev={() => { setShowModule2Question15(false); setShowModule2Question14(true); }}
            onNext={() => { setShowModule2Question15(false); setShowModule2Question16(true); }}
            onSubmit={() => { setShowModule2Question15(false); setShowModule2Question16(true); }}
            leftContent={
              <div className="relative w-full">
                {/* CMS PRIORITY */}
                {cmsPassageText15
                  ? (renderDailyLifePassage(cmsPassageText15) ?? (
                      <div className="border-2 border-gray-200 rounded-lg p-4">
                        <p className="font-['Inter',_sans-serif] text-sm sm:text-base whitespace-pre-wrap">{cmsPassageText15}</p>
                      </div>
                    ))
                  : (
                <div className="relative w-full">
                  <div className="border-2 md:border-4 border-[#9d5a2f] rounded-lg overflow-hidden bg-white">
                  {/* Email Header Fields */}
                  <div className="bg-white">
                    <div className="flex border-b-2 border-[#9d5a2f]">
                      <div className="bg-[#9d5a2f] text-white font-['Inter',_sans-serif] font-bold px-2 sm:px-4 py-1 sm:py-1.5 w-20 sm:w-[104px] text-sm sm:text-base">To:</div>
                      <div className="flex-1 bg-white px-2 sm:px-4 py-1 sm:py-1.5 font-['Inter',_sans-serif] text-sm sm:text-base">nguyenbooklover@dmail.com</div>
                    </div>
                    <div className="flex border-b-2 border-[#9d5a2f]">
                      <div className="bg-[#9d5a2f] text-white font-['Inter',_sans-serif] font-bold px-2 sm:px-4 py-1 sm:py-1.5 w-20 sm:w-[104px] text-sm sm:text-base">From:</div>
                      <div className="flex-1 bg-white px-2 sm:px-4 py-1 sm:py-1.5 font-['Inter',_sans-serif] text-sm sm:text-base">part.gymworkers@dmail.com</div>
                    </div>
                    <div className="flex border-b-2 border-[#9d5a2f]">
                      <div className="bg-[#9d5a2f] text-white font-['Inter',_sans-serif] font-bold px-2 sm:px-4 py-1 sm:py-1.5 w-20 sm:w-[104px] text-sm sm:text-base">Subject:</div>
                      <div className="flex-1 bg-white px-2 sm:px-4 py-1 sm:py-1.5 font-['Inter',_sans-serif] text-sm sm:text-base">You're Invited – Bring Friends & Family to Our Grand Opening!</div>
                    </div>
                  </div>
                  
                  {/* Email Body */}
                  <div className="p-3 md:p-5 bg-white border-2 md:border-4 border-[#9d5a2f] m-1 md:m-2 max-h-[450px] overflow-y-auto text-sm md:text-base">
                    <p className="font-['Inter',_sans-serif] mb-3">Dear Ms. Nguyen,</p>
                    <p className="font-['Inter',_sans-serif] mb-3">
                      We're excited to invite you—and your friends and family—to the grand opening of our new branch at 25 Orchid Street, happening next Monday. This event is a great opportunity to explore our state-of-the-art facility, featuring top-tier equipment, energizing group classes, and expert personal training.
                    </p>
                    <p className="font-['Inter',_sans-serif] mb-3">
                      This celebration, exclusively for our valued members and their guests, will include guided tours, live fitness demonstrations, and complimentary refreshments. It's the perfect chance to experience our community-focused approach to wellness and introduce others to a space designed for all fitness levels.
                    </p>
                    <p className="font-['Inter',_sans-serif] mb-3">
                      Bring your friends and family! We're offering a special one-day-only discount on memberships for all attendees.
                    </p>
                    <p className="font-['Inter',_sans-serif] mb-3">
                      For questions or to RSVP, contact our customer service team at 555-1234.
                    </p>
                    <p className="font-['Inter',_sans-serif] mb-2">Warm regards,</p>
                    <p className="font-['Inter',_sans-serif]">John Parker</p>
                  </div>
                </div>
                </div>
                  )}
              </div>
            }
            rightContent={
              <>
                <h3 className="text-base sm:text-lg md:text-xl font-['Inter',_sans-serif] font-bold text-black mb-4 md:mb-8 lg:mb-10">{cmsQuestionText15 || "Why do customers go to the bakery stall early?"}</h3>
                
                <div className="space-y-3 md:space-y-4 lg:space-y-6">
                  {(cmsAnswerOptions15 || answerOptions).map((option, index) => (
                    <RadioOption
                      key={index}
                      id={`module2-q15-option-${index}`}
                      name="module2-q15"
                      value={option}
                      checked={selectedAnswer15 === option}
                      onChange={() => { setSelectedAnswer15(option); if (typeof window !== 'undefined') (window as any).__moduleAnswers = { ...((window as any).__moduleAnswers || {}), 15: option }; }}
                      label={option.replace(/^[A-D]\.\s*/, '')}
                      size="sm"
                    />
                  ))}
                </div>
              </>
            }
          />
        </div>
        
        <MobileQuestionNav 
          onBack={() => {
            setShowModule2Question15(false);
            setShowModule2Question14(true);
          }}
          onHome={() => {
            setShowModule2Question15(false);
            if (testBankType === 'tpo') {
              handleTabChange('TPO');
            } else {
              handleTabChange('Test');
            }
          }}
          onNext={() => {
            setShowModule2Question15(false);
            setShowModule2Question16(true);
          }}
        />
      </div>
    );
  };

  // Module 2 - Question 16 (The Paradox of Choice - Main Idea)
  const Module2Question16Screen = () => {
    const [selectedAnswer16, setSelectedAnswer16] = useState<string | null>(null);
    const [zoom16, setZoom16] = useState(1);

    // Real CMS content only has 5 Academic Passage questions per module (matches TPO2).
    // If there's no 6th one, skip straight to End of Module 2 instead of showing
    // hardcoded fallback content.
    const cmsQ16 = getAcademicPassageQuestionByIndex('Reading', 2, 5);
    useEffect(() => {
      if (!cmsQ16) {
        setShowModule2Question16(false);
        setShowEndModule2(true);
      }
    }, [cmsQ16]);

    const correctAnswer = cmsQ16?.correctAnswer || "Limiting consumer choices can lead to higher satisfaction.";

    const answerOptions = (cmsQ16?.options && cmsQ16.options.length > 0) ? cmsQ16.options : [
      "Effective marketing strategies focus on increasing product options.",
      "Modern consumer culture is driven by a demand for fewer products.",
      "Individualism enhances consumer contentment.",
      "Limiting consumer choices can lead to higher satisfaction."
    ];

    if (!cmsQ16) return null;

    const handleWheel16 = (e: React.WheelEvent) => {
      if (e.ctrlKey) {
        e.preventDefault();
        const delta = e.deltaY > 0 ? -0.1 : 0.1;
        setZoom16(prev => Math.min(Math.max(prev + delta, 0.5), 2));
      }
    };

    return (
      <div className="fixed inset-0 bg-white z-50 flex flex-col">
        {/* Header */}
        <div className="bg-[#1e6b73] h-16 flex items-center justify-between px-8 shadow-lg">
          <div className="flex items-center">
            <div 
              className="text-white text-2xl font-['Inter',_sans-serif] font-bold tracking-wide cursor-pointer hover:opacity-80 transition-opacity flex items-center gap-1.5"
              onClick={() => {
                setShowModule2Question16(false);
                if (testBankType === 'tpo') {
                  handleTabChange('TPO');
                } else {
                  handleTabChange('Test');
                }
              }}
             title="홈으로 이동" role="button" aria-label="홈으로 이동"><svg className="w-4 h-4 md:w-5 md:h-5 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M3 11.5L12 4l9 7.5"/><path d="M5.5 10.5V20h13v-9.5"/><path d="M10 20v-5.5h4V20"/></svg><span>*toefl ibt</span></div>
          </div>
          <div className="flex items-center gap-3">
            {/* Volume Button */}
            <button ref={volumeButtonRef} onClick={toggleVolume} className="flex items-center gap-3 bg-[#0A6068] border border-white rounded-lg px-5 py-2 hover:bg-[#084d52] transition-colors">
              <span className="text-white font-['Inter',_sans-serif] font-semibold text-base">Volume</span>
              <svg className="w-5 h-5" viewBox="0 0 24 24" fill="white">
                <path d="M3 9v6h4l5 5V4L7 9H3zm13.5 3c0-1.77-1.02-3.29-2.5-4.03v8.05c1.48-.73 2.5-2.25 2.5-4.02zM14 3.23v2.06c2.89.86 5 3.54 5 6.71s-2.11 5.85-5 6.71v2.06c4.01-.91 7-4.49 7-8.77s-2.99-7.86-7-8.77z"/>
              </svg>
            </button>
            
            {/* Back Button */}
            <button 
              className="flex items-center gap-2 bg-[#0A6068] border border-white rounded-lg px-5 py-2 hover:bg-[#084d52] transition-colors"
              onClick={() => {
                setShowModule2Question16(false);
                setShowModule2Question15(true);
              }}
            >
              <svg className="w-4 h-4" viewBox="0 0 24 24" fill="white">
                <path d="M15.41 7.41L14 6l-6 6 6 6 1.41-1.41L10.83 12z"/>
              </svg>
              <span className="text-white font-['Inter',_sans-serif] font-semibold text-base">Back</span>
            </button>
            
            {/* Next Button */}
            <button 
              className="flex items-center gap-2 bg-white border-2 border-[#0A6068] rounded-lg px-5 py-2 hover:bg-gray-100 transition-colors"
              onClick={() => {
                setShowModule2Question16(false);
                setShowModule2Question17(true);
              }}
            >
              <span className="text-[#0A6068] font-['Inter',_sans-serif] font-semibold text-base">Next</span>
              <svg className="w-4 h-4" viewBox="0 0 24 24" fill="#0A6068">
                <path d="M8.59 16.59L10 18l6-6-6-6-1.41 1.41L13.17 12z"/>
              </svg>
            </button>
          </div>
        </div>

        {/* Navigation tabs */}
        <div className="bg-white border-b border-gray-300">
          <div className="px-8 py-3">
            <div className="flex gap-8">
              <div className="text-gray-700 font-['Inter',_sans-serif] font-bold border-b-2 border-[#1e6b73] pb-2">
                Reading
              </div>
              <div className="text-gray-500 text-sm font-['Inter',_sans-serif] font-medium self-end pb-2">
                Question 16 of 20
              </div>
            </div>
          </div>
        </div>

        {/* Main content */}
        <div className="flex-1 p-2 md:p-4 lg:p-8 overflow-auto bg-white border border-black">
          <div className="max-w-7xl mx-auto pl-0">
            <h2 className="text-base sm:text-lg md:text-2xl lg:text-3xl font-['Inter',_sans-serif] font-bold text-center mb-2 md:mb-4 lg:mb-8">{cmsQ16.passageTitle || 'The Paradox of Choice'}</h2>
            <ResizableReadingLayout
              zoom={zoom16}
              onWheel={handleWheel16}
              passageTitle={cmsQ16.passageTitle || 'The Paradox of Choice'}
              passageSummary={<><strong>{cmsQ16.passageTitle || 'The Paradox of Choice'}</strong></>}
              questionInfo="1/5"
              onBack={() => { setShowModule2Question16(false); setShowModule2Question15(true); }}
              onPrev={() => { setShowModule2Question16(false); setShowModule2Question15(true); }}
              onNext={() => { setShowModule2Question16(false); setShowModule2Question17(true); }}
              onSubmit={() => { setShowModule2Question16(false); setShowModule2Question17(true); }}
              leftContent={
                <>
                  <div className="space-y-2 md:space-y-3 lg:space-y-4 text-black font-['Inter',_sans-serif] leading-relaxed text-base lg:text-lg whitespace-pre-wrap">
                    {cmsQ16.passageText || ''}
                  </div>
                </>
              }
              rightContent={
                <>
                  <h3 className="text-xl font-['Inter',_sans-serif] font-bold text-black mb-8 mt-3">{cmsQ16.questionText || 'Which of the following best states a main idea of the passage?'}</h3>
                
                  <div className="space-y-5">
                    {answerOptions.map((option, index) => (
                      <RadioOption
                        key={index}
                        id={`module2-q16-option-${index}`}
                        name="module2-q16"
                        value={option}
                        checked={selectedAnswer16 === option}
                        onChange={() => { setSelectedAnswer16(option); if (typeof window !== 'undefined') (window as any).__moduleAnswers = { ...((window as any).__moduleAnswers || {}), 16: option }; }}
                        label={option.replace(/^[A-D]\.\s*/, '')}
                      />
                    ))}
                  </div>
                </>
              }
            />
          </div>
        </div>
        
        <MobileQuestionNav 
          onBack={() => {
            setShowModule2Question16(false);
            setShowModule2Question15(true);
          }}
          onHome={() => {
            setShowModule2Question16(false);
            if (testBankType === 'tpo') {
              handleTabChange('TPO');
            } else {
              handleTabChange('Test');
            }
          }}
          onNext={() => {
            setShowModule2Question16(false);
            setShowModule2Question17(true);
          }}
        />
      </div>
    );
  };

  // Module 2 - Question 17 (The Paradox of Choice - Decision Fatigue Effect)
  const Module2Question17Screen = () => {
    const [selectedAnswer17, setSelectedAnswer17] = useState<string | null>(null);

    // Real CMS content only has 5 Academic Passage questions per module (matches TPO2).
    const cmsQ17 = getAcademicPassageQuestionByIndex('Reading', 2, 6);
    useEffect(() => {
      if (!cmsQ17) {
        setShowModule2Question17(false);
        setShowEndModule2(true);
      }
    }, [cmsQ17]);

    const correctAnswer = cmsQ17?.correctAnswer || "Anxiety about making the wrong choice";

    const answerOptions = (cmsQ17?.options && cmsQ17.options.length > 0) ? cmsQ17.options : [
      "Desire to make the same choices as other consumers",
      "Anxiety about making the wrong choice",
      "Preference for consumer cultures",
      "Enhanced freedom to choose"
    ];

    if (!cmsQ17) return null;

    return (
      <div className="fixed inset-0 bg-white z-50 flex flex-col">
        {/* Header */}
        <div className="bg-[#1e6b73] h-16 flex items-center justify-between px-8 shadow-lg">
          <div className="flex items-center">
            <div 
              className="text-white text-2xl font-['Inter',_sans-serif] font-bold tracking-wide cursor-pointer hover:opacity-80 transition-opacity flex items-center gap-1.5"
              onClick={() => {
                setShowModule2Question17(false);
                if (testBankType === 'tpo') {
                  handleTabChange('TPO');
                } else {
                  handleTabChange('Test');
                }
              }}
             title="홈으로 이동" role="button" aria-label="홈으로 이동"><svg className="w-4 h-4 md:w-5 md:h-5 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M3 11.5L12 4l9 7.5"/><path d="M5.5 10.5V20h13v-9.5"/><path d="M10 20v-5.5h4V20"/></svg><span>*toefl ibt</span></div>
          </div>
          <div className="flex items-center gap-3">
            {/* Volume Button */}
            <button ref={volumeButtonRef} onClick={toggleVolume} className="flex items-center gap-3 bg-[#0A6068] border border-white rounded-lg px-5 py-2 hover:bg-[#084d52] transition-colors">
              <span className="text-white font-['Inter',_sans-serif] font-semibold text-base">Volume</span>
              <svg className="w-5 h-5" viewBox="0 0 24 24" fill="white">
                <path d="M3 9v6h4l5 5V4L7 9H3zm13.5 3c0-1.77-1.02-3.29-2.5-4.03v8.05c1.48-.73 2.5-2.25 2.5-4.02zM14 3.23v2.06c2.89.86 5 3.54 5 6.71s-2.11 5.85-5 6.71v2.06c4.01-.91 7-4.49 7-8.77s-2.99-7.86-7-8.77z"/>
              </svg>
            </button>
            
            {/* Back Button */}
            <button 
              className="flex items-center gap-2 bg-[#0A6068] border border-white rounded-lg px-5 py-2 hover:bg-[#084d52] transition-colors"
              onClick={() => {
                setShowModule2Question17(false);
                setShowModule2Question16(true);
              }}
            >
              <svg className="w-4 h-4" viewBox="0 0 24 24" fill="white">
                <path d="M15.41 7.41L14 6l-6 6 6 6 1.41-1.41L10.83 12z"/>
              </svg>
              <span className="text-white font-['Inter',_sans-serif] font-semibold text-base">Back</span>
            </button>
            
            {/* Next Button */}
            <button 
              className="flex items-center gap-2 bg-white border-2 border-[#0A6068] rounded-lg px-5 py-2 hover:bg-gray-100 transition-colors"
              onClick={() => {
                setShowModule2Question17(false);
                setShowModule2Question18(true);
              }}
            >
              <span className="text-[#0A6068] font-['Inter',_sans-serif] font-semibold text-base">Next</span>
              <svg className="w-4 h-4" viewBox="0 0 24 24" fill="#0A6068">
                <path d="M8.59 16.59L10 18l6-6-6-6-1.41 1.41L13.17 12z"/>
              </svg>
            </button>
          </div>
        </div>

        {/* Navigation tabs */}
        <div className="bg-white">
          <div className="px-8 py-3">
            <div className="flex gap-8">
              <div className="text-gray-700 font-['Inter',_sans-serif] font-bold border-b-2 border-[#1e6b73] pb-2">
                Reading
              </div>
              <div className="text-gray-500 text-sm font-['Inter',_sans-serif] font-medium self-end pb-2">
                Question 17 of 20
              </div>
            </div>
          </div>
        </div>

        {/* Main content */}
        <div className="flex-1 p-2 md:p-4 lg:p-8 overflow-auto bg-white border border-black">
          <div className="max-w-7xl mx-auto pl-0">
            <h2 className="text-base sm:text-lg md:text-2xl lg:text-3xl font-['Inter',_sans-serif] font-bold text-center mb-2 md:mb-4 lg:mb-8">The Paradox of Choice</h2>
            <ResizableReadingLayout
              passageTitle="The Paradox of Choice"
              passageSummary={<><strong>The Paradox of Choice</strong><br/>More options can lead to less satisfaction.</>}
              questionInfo="2/5"
              onBack={() => { setShowModule2Question17(false); setShowModule2Question16(true); }}
              onPrev={() => { setShowModule2Question17(false); setShowModule2Question16(true); }}
              onNext={() => { setShowModule2Question17(false); setShowModule2Question18(true); }}
              onSubmit={() => { setShowModule2Question17(false); setShowModule2Question18(true); }}
              leftContent={
                <>
                  <div className="space-y-2 md:space-y-3 lg:space-y-4 text-black font-['Inter',_sans-serif] leading-relaxed text-base lg:text-lg">
                  <p>
                    The paradox of choice, a concept popularized by psychologist Barry Schwartz, suggests that more options can lead to less satisfaction. While the freedom to choose is fundamental to consumer culture, an overabundance of choices—from groceries to electronics—can overwhelm individuals, causing anxiety and decision fatigue. This paradox implies that the vast array of possibilities available today might actually diminish consumer contentment, as the fear of making the wrong choice looms large.
                  </p>
                  
                  <p>
                    Research supports this notion. In an experiment, psychologist Sheena Iyengar found that shoppers were more likely to purchase jam when offered 6 varieties instead of 24. The limited selection eased the decision process, reducing the pressure to find the 'perfect' option and making the experience more enjoyable. This phenomenon reveals that fewer choices can sometimes make consumers happier, which is a valuable insight for marketers and retailers aiming to boost satisfaction by curating their offerings.
                  </p>
                  
                  <p>
                    The paradox also has broader implications. In individualistic cultures, where personal choice is highly valued, the burden of decision-making can be significant. Conversely, collectivist cultures, which often provide fewer choices, report higher levels of contentment. This dynamic suggests that understanding cultural differences in consumer psychology can help businesses optimize their product strategies and enhance overall well-being.
                  </p>
                </div>
              </>
            }
            rightContent={
              <div className="flex-1 max-w-xl">
                <h3 className="text-xl font-['Inter',_sans-serif] font-bold text-black mb-8 mt-3">What is one effect of decision fatigue as mentioned in the passage?</h3>
                
                <div className="space-y-5">
                  {answerOptions.map((option, index) => (
                    <RadioOption
                      key={index}
                      id={`module2-q17-option-${index}`}
                      name="module2-q17"
                      value={option}
                      checked={selectedAnswer17 === option}
                      onChange={() => { setSelectedAnswer17(option); if (typeof window !== 'undefined') (window as any).__moduleAnswers = { ...((window as any).__moduleAnswers || {}), 17: option }; }}
                      label={option.replace(/^[A-D]\.\s*/, '')}
                    />
                  ))}
                </div>
              </div>
            }
            />
          </div>
        </div>
        
        <MobileQuestionNav 
          onBack={() => {
            setShowModule2Question17(false);
            setShowModule2Question16(true);
          }}
          onHome={() => {
            setShowModule2Question17(false);
            if (testBankType === 'tpo') {
              handleTabChange('TPO');
            } else {
              handleTabChange('Test');
            }
          }}
          onNext={() => {
            setShowModule2Question17(false);
            setShowModule2Question18(true);
          }}
        />
      </div>
    );
  };

  // Module 2 - Question 18 (The Paradox of Choice - Iyengar's Experiment)
  const Module2Question18Screen = () => {
    const [selectedAnswer18, setSelectedAnswer18] = useState<string | null>(null);

    const cmsQ18 = getAcademicPassageQuestionByIndex('Reading', 2, 7);
    useEffect(() => {
      if (!cmsQ18) {
        setShowModule2Question18(false);
        setShowEndModule2(true);
      }
    }, [cmsQ18]);

    const correctAnswer = cmsQ18?.correctAnswer || "To provide evidence supporting the paradox of choice";

    const answerOptions = (cmsQ18?.options && cmsQ18.options.length > 0) ? cmsQ18.options : [
      "To highlight the effectiveness of marketing strategies",
      "To explain the methodology used in consumer psychology",
      "To provide evidence supporting the paradox of choice",
      "To criticize the abundance of products in modern markets"
    ];

    if (!cmsQ18) return null;

    return (
      <div className="fixed inset-0 bg-white z-50 flex flex-col">
        {/* Header */}
        <div className="bg-[#1e6b73] h-16 flex items-center justify-between px-8 shadow-lg">
          <div className="flex items-center">
            <div 
              className="text-white text-2xl font-['Inter',_sans-serif] font-bold tracking-wide cursor-pointer hover:opacity-80 transition-opacity flex items-center gap-1.5"
              onClick={() => {
                setShowModule2Question18(false);
                if (testBankType === 'tpo') {
                  handleTabChange('TPO');
                } else {
                  handleTabChange('Test');
                }
              }}
             title="홈으로 이동" role="button" aria-label="홈으로 이동"><svg className="w-4 h-4 md:w-5 md:h-5 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M3 11.5L12 4l9 7.5"/><path d="M5.5 10.5V20h13v-9.5"/><path d="M10 20v-5.5h4V20"/></svg><span>*toefl ibt</span></div>
          </div>
          <div className="flex items-center gap-3">
            {/* Volume Button */}
            <button ref={volumeButtonRef} onClick={toggleVolume} className="flex items-center gap-3 bg-[#0A6068] border border-white rounded-lg px-5 py-2 hover:bg-[#084d52] transition-colors">
              <span className="text-white font-['Inter',_sans-serif] font-semibold text-base">Volume</span>
              <svg className="w-5 h-5" viewBox="0 0 24 24" fill="white">
                <path d="M3 9v6h4l5 5V4L7 9H3zm13.5 3c0-1.77-1.02-3.29-2.5-4.03v8.05c1.48-.73 2.5-2.25 2.5-4.02zM14 3.23v2.06c2.89.86 5 3.54 5 6.71s-2.11 5.85-5 6.71v2.06c4.01-.91 7-4.49 7-8.77s-2.99-7.86-7-8.77z"/>
              </svg>
            </button>
            
            {/* Back Button */}
            <button 
              className="flex items-center gap-2 bg-[#0A6068] border border-white rounded-lg px-5 py-2 hover:bg-[#084d52] transition-colors"
              onClick={() => {
                setShowModule2Question18(false);
                setShowModule2Question17(true);
              }}
            >
              <svg className="w-4 h-4" viewBox="0 0 24 24" fill="white">
                <path d="M15.41 7.41L14 6l-6 6 6 6 1.41-1.41L10.83 12z"/>
              </svg>
              <span className="text-white font-['Inter',_sans-serif] font-semibold text-base">Back</span>
            </button>
            
            {/* Next Button */}
            <button 
              className="flex items-center gap-2 bg-white border-2 border-[#0A6068] rounded-lg px-5 py-2 hover:bg-gray-100 transition-colors"
              onClick={() => {
                setShowModule2Question18(false);
                setShowModule2Question19(true);
              }}
            >
              <span className="text-[#0A6068] font-['Inter',_sans-serif] font-semibold text-base">Next</span>
              <svg className="w-4 h-4" viewBox="0 0 24 24" fill="#0A6068">
                <path d="M8.59 16.59L10 18l6-6-6-6-1.41 1.41L13.17 12z"/>
              </svg>
            </button>
          </div>
        </div>

        {/* Navigation tabs */}
        <div className="bg-white">
          <div className="px-8 py-3">
            <div className="flex gap-8">
              <div className="text-gray-700 font-['Inter',_sans-serif] font-bold border-b-2 border-[#1e6b73] pb-2">
                Reading
              </div>
              <div className="text-gray-500 text-sm font-['Inter',_sans-serif] font-medium self-end pb-2">
                Question 18 of 20
              </div>
            </div>
          </div>
        </div>

        {/* Main content */}
        <div className="flex-1 p-2 md:p-4 lg:p-8 overflow-auto bg-white border border-black">
          <div className="max-w-7xl mx-auto pl-0">
            <h2 className="text-base sm:text-lg md:text-2xl lg:text-3xl font-['Inter',_sans-serif] font-bold text-center mb-2 md:mb-4 lg:mb-8">The Paradox of Choice</h2>
            <ResizableReadingLayout
              passageTitle="The Paradox of Choice"
              passageSummary={<><strong>The Paradox of Choice</strong><br/>More options can lead to less satisfaction.</>}
              questionInfo="3/5"
              onBack={() => { setShowModule2Question18(false); setShowModule2Question17(true); }}
              onPrev={() => { setShowModule2Question18(false); setShowModule2Question17(true); }}
              onNext={() => { setShowModule2Question18(false); setShowModule2Question19(true); }}
              onSubmit={() => { setShowModule2Question18(false); setShowModule2Question19(true); }}
              leftContent={
                <>
                  <div className="space-y-2 md:space-y-3 lg:space-y-4 text-black font-['Inter',_sans-serif] leading-relaxed text-base lg:text-lg">
                  <p>
                    The paradox of choice, a concept popularized by psychologist Barry Schwartz, suggests that more options can lead to less satisfaction. While the freedom to choose is fundamental to consumer culture, an overabundance of choices—from groceries to electronics—can overwhelm individuals, causing anxiety and decision fatigue. This paradox implies that the vast array of possibilities available today might actually diminish consumer contentment, as the fear of making the wrong choice looms large.
                  </p>
                  
                  <p>
                    Research supports this notion. In an experiment, psychologist Sheena Iyengar found that shoppers were more likely to purchase jam when offered 6 varieties instead of 24. The limited selection eased the decision process, reducing the pressure to find the 'perfect' option and making the experience more enjoyable. This phenomenon reveals that fewer choices can sometimes make consumers happier, which is a valuable insight for marketers and retailers aiming to boost satisfaction by curating their offerings.
                  </p>
                  
                  <p>
                    The paradox also has broader implications. In individualistic cultures, where personal choice is highly valued, the burden of decision-making can be significant. Conversely, collectivist cultures, which often provide fewer choices, report higher levels of contentment. This dynamic suggests that understanding cultural differences in consumer psychology can help businesses optimize their product strategies and enhance overall well-being.
                  </p>
                </div>
              </>
            }
            rightContent={
              <div className="flex-1 max-w-xl">
                <h3 className="text-xl font-['Inter',_sans-serif] font-bold text-black mb-8 mt-3">Why does the author mention Sheena Iyengar's experiment?</h3>
                
                <div className="space-y-5">
                  {answerOptions.map((option, index) => (
                    <RadioOption
                      key={index}
                      id={`module2-q18-option-${index}`}
                      name="module2-q18"
                      value={option}
                      checked={selectedAnswer18 === option}
                      onChange={() => { setSelectedAnswer18(option); if (typeof window !== 'undefined') (window as any).__moduleAnswers = { ...((window as any).__moduleAnswers || {}), 18: option }; }}
                      label={option.replace(/^[A-D]\.\s*/, '')}
                    />
                  ))}
                </div>
              </div>
            }
            />
          </div>
        </div>
        
        <MobileQuestionNav 
          onBack={() => {
            setShowModule2Question18(false);
            setShowModule2Question17(true);
          }}
          onHome={() => {
            setShowModule2Question18(false);
            if (testBankType === 'tpo') {
              handleTabChange('TPO');
            } else {
              handleTabChange('Test');
            }
          }}
          onNext={() => {
            setShowModule2Question18(false);
            setShowModule2Question19(true);
          }}
        />
      </div>
    );
  };

  // Module 2 - Question 19 (Vocabulary - "curating")
  const Module2Question19Screen = () => {
    const [selectedAnswer19, setSelectedAnswer19] = useState<string | null>(null);

    const cmsQ19 = getAcademicPassageQuestionByIndex('Reading', 2, 8);
    useEffect(() => {
      if (!cmsQ19) {
        setShowModule2Question19(false);
        setShowEndModule2(true);
      }
    }, [cmsQ19]);

    const correctAnswer = cmsQ19?.correctAnswer || "organizing";

    const answerOptions = (cmsQ19?.options && cmsQ19.options.length > 0) ? cmsQ19.options : [
      "eliminating",
      "organizing",
      "increasing",
      "changing"
    ];

    if (!cmsQ19) return null;

    return (
      <div className="fixed inset-0 bg-white z-50 flex flex-col">
        {/* Header */}
        <div className="bg-[#1e6b73] h-16 flex items-center justify-between px-8 shadow-lg">
          <div className="flex items-center">
            <div 
              className="text-white text-2xl font-['Inter',_sans-serif] font-bold tracking-wide cursor-pointer hover:opacity-80 transition-opacity flex items-center gap-1.5"
              onClick={() => {
                setShowModule2Question19(false);
                if (testBankType === 'tpo') {
                  handleTabChange('TPO');
                } else {
                  handleTabChange('Test');
                }
              }}
             title="홈으로 이동" role="button" aria-label="홈으로 이동"><svg className="w-4 h-4 md:w-5 md:h-5 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M3 11.5L12 4l9 7.5"/><path d="M5.5 10.5V20h13v-9.5"/><path d="M10 20v-5.5h4V20"/></svg><span>*toefl ibt</span></div>
          </div>
          <div className="flex items-center gap-3">
            {/* Volume Button */}
            <button ref={volumeButtonRef} onClick={toggleVolume} className="flex items-center gap-3 bg-[#0A6068] border border-white rounded-lg px-5 py-2 hover:bg-[#084d52] transition-colors">
              <span className="text-white font-['Inter',_sans-serif] font-semibold text-base">Volume</span>
              <svg className="w-5 h-5" viewBox="0 0 24 24" fill="white">
                <path d="M3 9v6h4l5 5V4L7 9H3zm13.5 3c0-1.77-1.02-3.29-2.5-4.03v8.05c1.48-.73 2.5-2.25 2.5-4.02zM14 3.23v2.06c2.89.86 5 3.54 5 6.71s-2.11 5.85-5 6.71v2.06c4.01-.91 7-4.49 7-8.77s-2.99-7.86-7-8.77z"/>
              </svg>
            </button>
            
            {/* Back Button */}
            <button 
              className="flex items-center gap-2 bg-[#0A6068] border border-white rounded-lg px-5 py-2 hover:bg-[#084d52] transition-colors"
              onClick={() => {
                setShowModule2Question19(false);
                setShowModule2Question18(true);
              }}
            >
              <svg className="w-4 h-4" viewBox="0 0 24 24" fill="white">
                <path d="M15.41 7.41L14 6l-6 6 6 6 1.41-1.41L10.83 12z"/>
              </svg>
              <span className="text-white font-['Inter',_sans-serif] font-semibold text-base">Back</span>
            </button>
            
            {/* Next Button */}
            <button 
              className="flex items-center gap-2 bg-white border-2 border-[#0A6068] rounded-lg px-5 py-2 hover:bg-gray-100 transition-colors"
              onClick={() => {
                setShowModule2Question19(false);
                setShowModule2Question20(true);
              }}
            >
              <span className="text-[#0A6068] font-['Inter',_sans-serif] font-semibold text-base">Next</span>
              <svg className="w-4 h-4" viewBox="0 0 24 24" fill="#0A6068">
                <path d="M8.59 16.59L10 18l6-6-6-6-1.41 1.41L13.17 12z"/>
              </svg>
            </button>
          </div>
        </div>

        {/* Navigation tabs */}
        <div className="bg-white">
          <div className="px-8 py-3">
            <div className="flex gap-8">
              <div className="text-gray-700 font-['Inter',_sans-serif] font-bold border-b-2 border-[#1e6b73] pb-2">
                Reading
              </div>
              <div className="text-gray-500 text-sm font-['Inter',_sans-serif] font-medium self-end pb-2">
                Question 19 of 20
              </div>
            </div>
          </div>
        </div>

        {/* Main content */}
        <div className="flex-1 p-2 md:p-4 lg:p-8 overflow-auto bg-white border border-black">
          <div className="max-w-7xl mx-auto pl-0">
            <h2 className="text-base sm:text-lg md:text-2xl lg:text-3xl font-['Inter',_sans-serif] font-bold text-center mb-2 md:mb-4 lg:mb-8">The Paradox of Choice</h2>
            <ResizableReadingLayout
              passageTitle="The Paradox of Choice"
              passageSummary={<><strong>The Paradox of Choice</strong><br/>More options can lead to less satisfaction.</>}
              questionInfo="4/5"
              onBack={() => { setShowModule2Question19(false); setShowModule2Question18(true); }}
              onPrev={() => { setShowModule2Question19(false); setShowModule2Question18(true); }}
              onNext={() => { setShowModule2Question19(false); setShowModule2Question20(true); }}
              onSubmit={() => { setShowModule2Question19(false); setShowModule2Question20(true); }}
              leftContent={
                <>
                  <div className="space-y-2 md:space-y-3 lg:space-y-4 text-black font-['Inter',_sans-serif] leading-relaxed text-base lg:text-lg">
                  <p>
                    The paradox of choice, a concept popularized by psychologist Barry Schwartz, suggests that more options can lead to less satisfaction. While the freedom to choose is fundamental to consumer culture, an overabundance of choices—from groceries to electronics—can overwhelm individuals, causing anxiety and decision fatigue. This paradox implies that the vast array of possibilities available today might actually diminish consumer contentment, as the fear of making the wrong choice looms large.
                  </p>
                  
                  <p>
                    Research supports this notion. In an experiment, psychologist Sheena Iyengar found that shoppers were more likely to purchase jam when offered 6 varieties instead of 24. The limited selection eased the decision process, reducing the pressure to find the 'perfect' option and making the experience more enjoyable. This phenomenon reveals that fewer choices can sometimes make consumers happier, which is a valuable insight for marketers and retailers aiming to boost satisfaction by <span className="bg-[#2D9DA7] text-white px-1">curating</span> their offerings.
                  </p>
                  
                  <p>
                    The paradox also has broader implications. In individualistic cultures, where personal choice is highly valued, the burden of decision-making can be significant. Conversely, collectivist cultures, which often provide fewer choices, report higher levels of contentment. This dynamic suggests that understanding cultural differences in consumer psychology can help businesses optimize their product strategies and enhance overall well-being.
                  </p>
                </div>
              </>
            }
            rightContent={
              <div className="flex-1 max-w-xl">
                <h3 className="text-xl font-['Inter',_sans-serif] font-bold text-black mb-8 mt-3">The word "curating" in the passage is closest in meaning to</h3>
                
                <div className="space-y-5">
                  {answerOptions.map((option, index) => (
                    <RadioOption
                      key={index}
                      id={`module2-q19-option-${index}`}
                      name="module2-q19"
                      value={option}
                      checked={selectedAnswer19 === option}
                      onChange={() => { setSelectedAnswer19(option); if (typeof window !== 'undefined') (window as any).__moduleAnswers = { ...((window as any).__moduleAnswers || {}), 19: option }; }}
                      label={option.replace(/^[A-D]\.\s*/, '')}
                    />
                  ))}
                </div>
              </div>
            }
            />
          </div>
        </div>
        
        <MobileQuestionNav 
          onBack={() => {
            setShowModule2Question19(false);
            setShowModule2Question18(true);
          }}
          onHome={() => {
            setShowModule2Question19(false);
            if (testBankType === 'tpo') {
              handleTabChange('TPO');
            } else {
              handleTabChange('Test');
            }
          }}
          onNext={() => {
            setShowModule2Question19(false);
            setShowModule2Question20(true);
          }}
        />
      </div>
    );
  };

  // Module 2 - Question 20 (Inference - Collectivist Cultures)
  const Module2Question20Screen = () => {
    const [selectedAnswer20, setSelectedAnswer20] = useState<string | null>(null);

    const cmsQ20 = getAcademicPassageQuestionByIndex('Reading', 2, 9);
    useEffect(() => {
      if (!cmsQ20) {
        setShowModule2Question20(false);
        setShowEndModule2(true);
      }
    }, [cmsQ20]);

    const correctAnswer = cmsQ20?.correctAnswer || "They generally have fewer choices available.";

    const answerOptions = (cmsQ20?.options && cmsQ20.options.length > 0) ? cmsQ20.options : [
      "They tend to report lower levels of satisfaction.",
      "They are more affected by the paradox of choice.",
      "They generally have fewer choices available.",
      "They prefer individual decision-making."
    ];

    if (!cmsQ20) return null;

    return (
      <div className="fixed inset-0 bg-white z-50 flex flex-col">
        {/* Header */}
        <div className="bg-[#1e6b73] h-16 flex items-center justify-between px-8 shadow-lg">
          <div className="flex items-center">
            <div 
              className="text-white text-2xl font-['Inter',_sans-serif] font-bold tracking-wide cursor-pointer hover:opacity-80 transition-opacity flex items-center gap-1.5"
              onClick={() => {
                setShowModule2Question20(false);
                if (testBankType === 'tpo') {
                  handleTabChange('TPO');
                } else {
                  handleTabChange('Test');
                }
              }}
             title="홈으로 이동" role="button" aria-label="홈으로 이동"><svg className="w-4 h-4 md:w-5 md:h-5 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M3 11.5L12 4l9 7.5"/><path d="M5.5 10.5V20h13v-9.5"/><path d="M10 20v-5.5h4V20"/></svg><span>*toefl ibt</span></div>
          </div>
          <div className="flex items-center gap-3">
            {/* Volume Button */}
            <button ref={volumeButtonRef} onClick={toggleVolume} className="flex items-center gap-3 bg-[#0A6068] border border-white rounded-lg px-5 py-2 hover:bg-[#084d52] transition-colors">
              <span className="text-white font-['Inter',_sans-serif] font-semibold text-base">Volume</span>
              <svg className="w-5 h-5" viewBox="0 0 24 24" fill="white">
                <path d="M3 9v6h4l5 5V4L7 9H3zm13.5 3c0-1.77-1.02-3.29-2.5-4.03v8.05c1.48-.73 2.5-2.25 2.5-4.02zM14 3.23v2.06c2.89.86 5 3.54 5 6.71s-2.11 5.85-5 6.71v2.06c4.01-.91 7-4.49 7-8.77s-2.99-7.86-7-8.77z"/>
              </svg>
            </button>
            
            {/* Back Button */}
            <button 
              className="flex items-center gap-2 bg-[#0A6068] border border-white rounded-lg px-5 py-2 hover:bg-[#084d52] transition-colors"
              onClick={() => {
                setShowModule2Question20(false);
                setShowModule2Question19(true);
              }}
            >
              <svg className="w-4 h-4" viewBox="0 0 24 24" fill="white">
                <path d="M15.41 7.41L14 6l-6 6 6 6 1.41-1.41L10.83 12z"/>
              </svg>
              <span className="text-white font-['Inter',_sans-serif] font-semibold text-base">Back</span>
            </button>
            
            {/* Next Button */}
            <button 
              className="flex items-center gap-2 bg-white border-2 border-[#0A6068] rounded-lg px-5 py-2 hover:bg-gray-100 transition-colors"
              onClick={() => {
                setShowModule2Question20(false);
                // Save reading result to history
                { const rr = saveSectionResultToHistory('Reading', 20, 2); setSectionScores(prev => ({ ...prev, reading: rr as any })); }
                clearReadingProgress();
                setShowEndModule2(true);
              }}
            >
              <span className="text-[#0A6068] font-['Inter',_sans-serif] font-semibold text-base">Submit</span>
              <svg className="w-4 h-4" viewBox="0 0 24 24" fill="#0A6068">
                <path d="M8.59 16.59L10 18l6-6-6-6-1.41 1.41L13.17 12z"/>
              </svg>
            </button>
          </div>
        </div>

        {/* Navigation tabs */}
        <div className="bg-white">
          <div className="px-8 py-3">
            <div className="flex gap-8">
              <div className="text-gray-700 font-['Inter',_sans-serif] font-bold border-b-2 border-[#1e6b73] pb-2">
                Reading
              </div>
              <div className="text-gray-500 text-sm font-['Inter',_sans-serif] font-medium self-end pb-2">
                Question 20 of 20
              </div>
            </div>
          </div>
        </div>

        {/* Main content */}
        <div className="flex-1 p-2 md:p-4 lg:p-8 overflow-auto bg-white border border-black">
          <div className="max-w-7xl mx-auto pl-0">
            <h2 className="text-base sm:text-lg md:text-2xl lg:text-3xl font-['Inter',_sans-serif] font-bold text-center mb-2 md:mb-4 lg:mb-8">The Paradox of Choice</h2>
            <ResizableReadingLayout
              passageTitle="The Paradox of Choice"
              passageSummary={<><strong>The Paradox of Choice</strong><br/>More options can lead to less satisfaction.</>}
              questionInfo="5/5"
              onBack={() => { setShowModule2Question20(false); setShowModule2Question19(true); }}
              onPrev={() => { setShowModule2Question20(false); setShowModule2Question19(true); }}
              onNext={() => { setShowModule2Question20(false); { const rr = saveSectionResultToHistory('Reading', 20, 2); setSectionScores(prev => ({ ...prev, reading: rr as any })); } clearReadingProgress(); setShowEndModule2(true); }}
              onSubmit={() => { setShowModule2Question20(false); { const rr = saveSectionResultToHistory('Reading', 20, 2); setSectionScores(prev => ({ ...prev, reading: rr as any })); } clearReadingProgress(); setShowEndModule2(true); }}
              leftContent={
                <>
                  <div className="space-y-2 md:space-y-3 lg:space-y-4 text-black font-['Inter',_sans-serif] leading-relaxed text-base lg:text-lg">
                  <p>
                    The paradox of choice, a concept popularized by psychologist Barry Schwartz, suggests that more options can lead to less satisfaction. While the freedom to choose is fundamental to consumer culture, an overabundance of choices—from groceries to electronics—can overwhelm individuals, causing anxiety and decision fatigue. This paradox implies that the vast array of possibilities available today might actually diminish consumer contentment, as the fear of making the wrong choice looms large.
                  </p>
                  
                  <p>
                    Research supports this notion. In an experiment, psychologist Sheena Iyengar found that shoppers were more likely to purchase jam when offered 6 varieties instead of 24. The limited selection eased the decision process, reducing the pressure to find the 'perfect' option and making the experience more enjoyable. This phenomenon reveals that fewer choices can sometimes make consumers happier, which is a valuable insight for marketers and retailers aiming to boost satisfaction by curating their offerings.
                  </p>
                  
                  <p>
                    The paradox also has broader implications. In individualistic cultures, where personal choice is highly valued, the burden of decision-making can be significant. Conversely, collectivist cultures, which often provide fewer choices, report higher levels of contentment. This dynamic suggests that understanding cultural differences in consumer psychology can help businesses optimize their product strategies and enhance overall well-being.
                  </p>
                </div>
              </>
            }
            rightContent={
              <div className="flex-1 max-w-xl">
                <h3 className="text-xl font-['Inter',_sans-serif] font-bold text-black mb-8 mt-3">What can be inferred about consumers in collectivist cultures?</h3>
                
                <div className="space-y-5">
                  {answerOptions.map((option, index) => (
                    <RadioOption
                      key={index}
                      id={`module2-q20-option-${index}`}
                      name="module2-q20"
                      value={option}
                      checked={selectedAnswer20 === option}
                      onChange={() => { setSelectedAnswer20(option); if (typeof window !== 'undefined') (window as any).__moduleAnswers = { ...((window as any).__moduleAnswers || {}), 20: option }; }}
                      label={option.replace(/^[A-D]\.\s*/, '')}
                    />
                  ))}
                </div>
              </div>
            }
            />
          </div>
        </div>
        
        <MobileQuestionNav 
          onBack={() => {
            setShowModule2Question20(false);
            setShowModule2Question19(true);
          }}
          onHome={() => {
            setShowModule2Question20(false);
            if (testBankType === 'tpo') {
              handleTabChange('TPO');
            } else {
              handleTabChange('Test');
            }
          }}
          onNext={() => {
            setShowModule2Question20(false);
                { const rr = saveSectionResultToHistory('Reading', 20, 2); setSectionScores(prev => ({ ...prev, reading: rr as any })); }
            clearReadingProgress();
            setShowEndModule2(true);
          }}
        />
      </div>
    );
  };

  // [EXTRACTED] Listening M1 screens → /components/ListeningM1Screens.tsx
  // [Dead block 2 fully removed - Listening M1 inline screens deleted, now in /components/ListeningM1Screens.tsx]

  // Volume Modal Component
  const VolumeModal = () => {
    // Calculate the number of bars based on volume (20 bars total)
    const totalBars = 20;
    const activeBars = Math.round((volume / 100) * totalBars);

    return (
      <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/30">
        <div className="bg-white rounded-3xl shadow-2xl p-8 w-[450px] relative">
          {/* Close Button */}
          <button 
            onClick={() => setShowVolumeModal(false)}
            className="absolute top-4 right-4 text-gray-400 hover:text-gray-600 transition-colors"
          >
            <svg className="w-6 h-6" viewBox="0 0 24 24" fill="currentColor">
              <path d="M19 6.41L17.59 5 12 10.59 6.41 5 5 6.41 10.59 12 5 17.59 6.41 19 12 13.41 17.59 19 19 17.59 13.41 12z"/>
            </svg>
          </button>

          {/* Volume Bars */}
          <div className="flex items-end justify-center gap-1.5 h-32 mb-8">
            {Array.from({ length: totalBars }).map((_, index) => {
              const barHeight = 20 + (index * 4); // Progressive height
              const isActive = index < activeBars;
              return (
                <div
                  key={index}
                  className={`w-4 rounded-full transition-all duration-200 ${
                    isActive ? 'bg-[#1e6b73]' : 'bg-gray-300'
                  }`}
                  style={{ height: `${barHeight}px` }}
                />
              );
            })}
          </div>

          {/* Volume Slider */}
          <div className="relative">
            <input
              type="range"
              min="0"
              max="100"
              value={volume}
              onChange={(e) => setVolume(Number(e.target.value))}
              className="w-full h-2 bg-gray-200 rounded-lg appearance-none cursor-pointer slider-thumb"
              style={{
                background: `linear-gradient(to right, #e5e7eb 0%, #e5e7eb ${volume}%, #e5e7eb ${volume}%, #e5e7eb 100%)`
              }}
            />
            <style>{`
              .slider-thumb::-webkit-slider-thumb {
                appearance: none;
                width: 28px;
                height: 28px;
                border-radius: 50%;
                background: #1e6b73;
                cursor: pointer;
                box-shadow: 0 2px 4px rgba(0,0,0,0.2);
              }
              .slider-thumb::-moz-range-thumb {
                width: 28px;
                height: 28px;
                border-radius: 50%;
                background: #1e6b73;
                cursor: pointer;
                border: none;
                box-shadow: 0 2px 4px rgba(0,0,0,0.2);
              }
            `}</style>
          </div>
        </div>
      </div>
    );
  };


  // Helper: derive page title from CMS passageTitle or template structure
  const getDailyLifePageTitle = (passageTitle: string | null, passageText: string | null): string => {
    if (passageTitle) return passageTitle;
    if (!passageText) return 'Read a notice.';
    try {
      const parsed = JSON.parse(passageText);
      const structureMap: Record<string, string> = {
        email: 'Read an email.',
        notice: 'Read a notice.',
        social_media: 'Read a social media post.',
        advertisement: 'Read an advertisement.',
        article: 'Read a news article.',
        form: 'Read a form.',
        review: 'Read a review.',
        text_message: 'Read a text-message chain.',
      };
      return structureMap[parsed.structure] || 'Read a notice.';
    } catch {
      return 'Read a notice.';
    }
  };

  const CompleteWordsRangeScreen = ({
    question,
    inputPrefix,
    fallbackStart,
    onBack,
    onNext,
    onHome,
  }: {
    question: any;
    inputPrefix: string;
    fallbackStart: number;
    onBack: () => void;
    onNext: () => void;
    onHome: () => void;
  }) => {
    const [inputValues, setInputValues] = React.useState<Record<number, string>>({});
    const [filledInputs, setFilledInputs] = React.useState<Record<number, boolean>>({});
    const { isOpen, buttonRef, toggleVolume, closeVolume } = useVolumeControl();

    const charUnitWidth = 20;
    const isMobileCompleteWords = typeof window !== 'undefined' && window.innerWidth < 640;
    const parsed = normalizeCompleteWordsPassage(question?.passageText || '', question?.blanks);
    const inputs = parsed.blanks.length > 0
      ? parsed.blanks.map(blank => ({ id: blank.id, maxLength: blank.maxLength, answer: blank.answer }))
      : Array.from({ length: Math.max(1, (parseQuestionRange(question?.questionNumber)?.end || fallbackStart) - fallbackStart + 1) }, (_, i) => ({ id: i, maxLength: 5, answer: '' }));
    const passageText = parsed.normalizedPassage || question?.passageText || '';
    const questionLabel = question ? getQuestionRangeLabel(question, fallbackStart) : `Question ${fallbackStart}-${fallbackStart + inputs.length - 1}`;
    const questionKey = String(question?.id || question?.questionNumber || `complete-words-${fallbackStart}`);

    React.useEffect(() => {
      if (typeof window !== 'undefined') {
        (window as any).__completeWordsAnswers = {
          ...((window as any).__completeWordsAnswers || {}),
          [questionKey]: inputValues,
        };
      }
    }, [inputValues, questionKey]);

    const getTextWidth = (text: string): number => {
      const canvas = document.createElement('canvas');
      const context = canvas.getContext('2d');
      if (!context) return text.length * 14;
      context.font = "1.25rem 'Inter', sans-serif";
      return Math.ceil(context.measureText(text).width) + 4;
    };

    const getInputWidth = (id: number): string => {
      const value = inputValues[id] || '';
      const maxLen = inputs[id]?.maxLength || 5;
      if (value.length >= maxLen) return `${getTextWidth(value)}px`;
      const mobileOffset = isMobileCompleteWords ? charUnitWidth : 0;
      return `${maxLen * charUnitWidth - mobileOffset}px`;
    };

    const handleInputChange = (id: number, value: string) => {
      setInputValues(prev => ({ ...prev, [id]: value }));
      const maxLen = inputs[id]?.maxLength || 5;
      setFilledInputs(prev => ({ ...prev, [id]: value.length >= maxLen }));
      if (value.length === maxLen) {
        const nextId = id + 1;
        if (nextId < inputs.length) {
          setTimeout(() => {
            const nextInput = document.querySelector(`input[data-input-id="${inputPrefix}-${nextId}"]`) as HTMLInputElement;
            if (nextInput) nextInput.focus();
          }, 0);
        }
      }
    };

    const renderPassageWithInputs = () => {
      if (!passageText) return null;
      const parts: React.ReactNode[] = [];
      const regex = /\[(\d+)\]/g;
      let lastIndex = 0;
      let key = 0;
      let match;
      while ((match = regex.exec(passageText)) !== null) {
        const inputId = parseInt(match[1], 10);
        const beforeText = passageText.substring(lastIndex, match.index);
        if (beforeText) parts.push(<span key={`text-${key++}`}>{beforeText}</span>);
        parts.push(
          <input
            key={`input-${inputId}`}
            type="text"
            data-input-id={`${inputPrefix}-${inputId}`}
            className={`gap-input ${filledInputs[inputId] ? 'filled' : ''}`}
            maxLength={inputs[inputId]?.maxLength || 5}
            value={inputValues[inputId] || ''}
            onChange={(e) => handleInputChange(inputId, e.target.value)}
            onFocus={() => setFilledInputs(prev => ({ ...prev, [inputId]: false }))}
            onBlur={() => {
              if ((inputValues[inputId] || '').length > 0) {
                setFilledInputs(prev => ({ ...prev, [inputId]: true }));
              }
            }}
            onKeyPress={(e) => { if (e.key === 'Enter') (e.target as HTMLInputElement).blur(); }}
            style={{ width: getInputWidth(inputId) }}
          />
        );
        lastIndex = match.index + match[0].length;
      }
      if (lastIndex < passageText.length) parts.push(<span key={`text-${key++}`}>{passageText.substring(lastIndex)}</span>);
      return parts;
    };

    return (
      <div className="fixed inset-0 bg-white z-50 flex flex-col">
        <div className="flex-1 flex flex-col overflow-auto">
          <div className="bg-[#1e6b73] h-12 sm:h-14 flex items-center justify-between px-3 sm:px-8 shrink-0 relative">
            <div className="flex items-center min-w-0 shrink">
              <div className="text-white text-lg sm:text-2xl font-['Inter',_sans-serif] font-bold tracking-wide cursor-pointer hover:opacity-80 transition-opacity truncate flex items-center gap-1.5" onClick={onHome} title="홈으로 이동" role="button" aria-label="홈으로 이동"><svg className="w-4 h-4 md:w-5 md:h-5 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M3 11.5L12 4l9 7.5"/><path d="M5.5 10.5V20h13v-9.5"/><path d="M10 20v-5.5h4V20"/></svg><span>*toefl ibt</span></div>
            </div>
            <div className="flex items-center gap-2 sm:gap-3 shrink-0">
              <button
                ref={buttonRef as React.RefObject<HTMLButtonElement>}
                className={`flex items-center gap-1.5 sm:gap-3 border rounded-lg px-3 sm:px-5 py-1.5 sm:py-2 transition-colors ${isOpen ? 'bg-white border-white text-[#1e6b73]' : 'bg-[#0A6068] border-white text-white hover:bg-[#084d52]'}`}
                onClick={toggleVolume}
              >
                <span className="font-['Inter',_sans-serif] font-semibold text-sm sm:text-base">Volume</span>
                <svg className="w-4 h-4 sm:w-5 sm:h-5" viewBox="0 0 24 24" fill={isOpen ? '#1e6b73' : 'white'}>
                  <path d="M3 9v6h4l5 5V4L7 9H3zm13.5 3c0-1.77-1.02-3.29-2.5-4.03v8.05c1.48-.73 2.5-2.25 2.5-4.02zM14 3.23v2.06c2.89.86 5 3.54 5 6.71s-2.11 5.85-5 6.71v2.06c4.01-.91 7-4.49 7-8.77s-2.99-7.86-7-8.77z"/>
                </svg>
              </button>
              <button className="flex items-center gap-1.5 sm:gap-2 bg-white border-2 border-[#0A6068] rounded-lg px-3 sm:px-5 py-1.5 sm:py-2 hover:bg-gray-100 transition-colors" onClick={onNext}>
                <span className="text-[#0A6068] font-['Inter',_sans-serif] font-semibold text-sm sm:text-base">Next</span>
                <svg className="w-3.5 h-3.5 sm:w-4 sm:h-4" viewBox="0 0 24 24" fill="#0A6068">
                  <path d="M8.59 16.59L10 18l6-6-6-6-1.41 1.41L13.17 12z"/>
                </svg>
              </button>
            </div>
          </div>

          <div className="bg-white border-b border-gray-300 shrink-0">
            <div className="px-3 sm:px-8 py-2 sm:py-3">
              <div className="flex gap-4 sm:gap-8">
                <div className="text-gray-700 font-['Inter',_sans-serif] text-sm sm:text-base font-bold border-b-2 border-[#1e6b73] pb-2">Reading</div>
                <div className="text-gray-500 text-xs sm:text-sm font-['Inter',_sans-serif] font-medium self-end pb-2">{questionLabel}</div>
              </div>
            </div>
          </div>

          <div className="flex-1 bg-white overflow-auto">
            <div className="p-4 sm:p-5 md:p-12 pt-8 sm:pt-16 md:pt-24 flex flex-col items-center">
              <h1 className="mb-10 sm:mb-12 md:mb-14 text-xl sm:text-2xl md:text-[1.75rem] text-black font-bold font-['Inter',_sans-serif] text-center px-2">
                {question?.questionText || 'Fill in the missing letters in the paragraph.'}
              </h1>
              <div className="max-w-[900px] w-full text-lg sm:text-lg md:text-[1.25rem] leading-[1.8] sm:leading-relaxed md:leading-[1.8] text-black font-['Inter',_sans-serif] px-1 sm:px-4" style={{ wordWrap: 'break-word', overflowWrap: 'break-word' }}>
                {renderPassageWithInputs()}
              </div>
            </div>
          </div>
        </div>

        <VolumeControl isOpen={isOpen} onClose={closeVolume} buttonRef={buttonRef as any} />
        <MobileQuestionNav onBack={onBack} onHome={onHome} onNext={onNext} />
      </div>
    );
  };

  // Read Notice Test Screen Component
  const ReadNoticeTestScreen = () => {
    // Get dynamic question data from CMS
    // CMS PRIORITY: flexible type matching (case-insensitive, multiple keywords)
    const sectionData = getCurrentSectionData('Reading');
    // CMS PRIORITY: 번호로 먼저 찾기 (Q11) → 없으면 타입으로 찾기
    const dailyLifeQuestion = sectionData?.questions.find(q =>
      String(q.questionNumber) === '11' || q.questionNumber === 11
    ) || sectionData?.questions.find(q => {
      const t = (q.questionType || '').toLowerCase();
      return (
        t.includes('daily life') ||
        t.includes('read in daily life') ||
        t.includes('practical reading') ||
        t.includes('functional text') ||
        t.includes('notice') ||
        t.includes('실용문')
      );
    });

    // CMS PRIORITY: direct fields first, then hardcoded fallback
    const correctAnswer =
      (dailyLifeQuestion?.correctAnswer as string) || "A bank";
    const answerOptions =
      (dailyLifeQuestion?.options && dailyLifeQuestion.options.length > 0
        ? dailyLifeQuestion.options
        : null) || [
      "An Internet provider",
      "A computer company",
      "A paper company",
      "A bank"
    ];
    // CMS passage fields for the notice content (used in JSX below if available)
    const cmsNoticeTitle = dailyLifeQuestion?.passageTitle || null;
    const cmsNoticeText = dailyLifeQuestion?.passageText || null;
    const cmsQuestionText = dailyLifeQuestion?.questionText || null;


    // Apply CMS overrides
    const finalAnswerOptions = (dailyLifeQuestion?.options && dailyLifeQuestion.options.length > 0)
      ? dailyLifeQuestion.options : answerOptions;
    const finalCorrectAnswer = (dailyLifeQuestion?.correctAnswer as string) || correctAnswer;
    const [selectedAnswer11Local, setSelectedAnswer11Local] = React.useState<string | null>(null);
    const handleAnswerSelect = (answer: string) => {
      setSelectedAnswer11Local(answer);
      if (typeof window !== 'undefined') {
        (window as any).__moduleAnswers = { ...((window as any).__moduleAnswers || {}), 11: answer };
      }
    };

    const completeWordsQuestion11 = findCompleteWordsQuestionForNumber(sectionData, 11);
    if (completeWordsQuestion11) {
      return (
        <CompleteWordsRangeScreen
          question={completeWordsQuestion11}
          inputPrefix="q11-complete-words"
          fallbackStart={11}
          onBack={() => { setShowReadNoticeTest(false); setShowFillBlanksTest(true); }}
          onNext={() => { setShowReadNoticeTest(false); setShowEndModule1(true); }}
          onHome={() => {
            setShowReadNoticeTest(false);
            setShowFillBlanksTest(false);
            setShowReadingSection(false);
            setShowToeflTest(false);
            if (testBankType === 'tpo') { handleTabChange('TPO'); } else { handleTabChange('Test'); }
          }}
        />
      );
    }

    return (
      <div className="fixed inset-0 bg-gray-50 z-50 flex flex-col">
        {/* Header */}
        <div className="flex bg-[#1e6b73] h-12 sm:h-16 items-center justify-between px-2 sm:px-8 shadow-lg">
          <div className="flex items-center shrink-0">
            <div 
              className="text-white text-sm sm:text-2xl font-['Inter',_sans-serif] font-bold tracking-wide cursor-pointer hover:opacity-80 transition-opacity leading-tight flex items-center gap-1.5"
              onClick={() => {
                setShowReadNoticeTest(false);
                setShowFillBlanksTest(false);
                setShowReadingSection(false);
                setShowToeflTest(false);
                if (testBankType === 'tpo') { handleTabChange('TPO'); } else { handleTabChange('Test'); }
              }}
             title="홈으로 이동" role="button" aria-label="홈으로 이동"><svg className="w-4 h-4 md:w-5 md:h-5 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M3 11.5L12 4l9 7.5"/><path d="M5.5 10.5V20h13v-9.5"/><path d="M10 20v-5.5h4V20"/></svg><span>*toefl ibt</span></div>
          </div>
          <div className="flex items-center gap-1.5 sm:gap-3">
            <button ref={volumeButtonRef} onClick={toggleVolume} className="flex items-center gap-1 sm:gap-3 bg-[#0A6068] border border-white rounded-lg px-2 sm:px-5 py-1.5 sm:py-2 hover:bg-[#084d52] transition-colors">
              <span className="text-white font-['Inter',_sans-serif] font-semibold text-xs sm:text-base">Volume</span>
              <svg className="w-4 h-4 sm:w-5 sm:h-5" viewBox="0 0 24 24" fill="white"><path d="M3 9v6h4l5 5V4L7 9H3zm13.5 3c0-1.77-1.02-3.29-2.5-4.03v8.05c1.48-.73 2.5-2.25 2.5-4.02zM14 3.23v2.06c2.89.86 5 3.54 5 6.71s-2.11 5.85-5 6.71v2.06c4.01-.91 7-4.49 7-8.77s-2.99-7.86-7-8.77z"/></svg>
            </button>
            <button className="hidden sm:flex items-center gap-2 bg-[#0A6068] border border-white rounded-lg px-5 py-2 hover:bg-[#084d52] transition-colors" onClick={() => { setShowReadNoticeTest(false); setShowFillBlanksTest(true); }}>
              <svg className="w-4 h-4" viewBox="0 0 24 24" fill="white"><path d="M15.41 7.41L14 6l-6 6 6 6 1.41-1.41L10.83 12z"/></svg>
              <span className="text-white font-['Inter',_sans-serif] font-semibold text-base">Back</span>
            </button>
            <button className="flex items-center gap-1 sm:gap-2 bg-white border-2 border-[#0A6068] rounded-lg px-2 sm:px-5 py-1.5 sm:py-2 hover:bg-gray-100 transition-colors" onClick={() => { setShowReadNoticeTest(false); setShowReadNoticeTest2(true); }}>
              <span className="text-[#0A6068] font-['Inter',_sans-serif] font-semibold text-xs sm:text-base">Next</span>
              <svg className="w-3.5 h-3.5 sm:w-4 sm:h-4" viewBox="0 0 24 24" fill="#0A6068"><path d="M8.59 16.59L10 18l6-6-6-6-1.41 1.41L13.17 12z"/></svg>
            </button>
          </div>
        </div>

        {/* Navigation tabs */}
        <div className="bg-white border-b border-gray-300">
          <div className="px-3 sm:px-8 py-2 sm:py-3">
            <div className="flex gap-4 sm:gap-8">
              <div className="text-gray-700 font-['Inter',_sans-serif] text-sm sm:text-base font-bold border-b-2 border-[#1e6b73] pb-2">Reading</div>
              <div className="text-gray-500 text-xs sm:text-sm font-['Inter',_sans-serif] font-medium self-end pb-2">Question 11 of 20</div>
            </div>
          </div>
        </div>

        {/* Main content */}
        <div className="flex-1 overflow-auto bg-white border border-black">
          <h1 className="hidden sm:block text-xl md:text-2xl lg:text-3xl font-['Inter',_sans-serif] font-bold text-black py-6 lg:py-8 text-center">
            {getDailyLifePageTitle(cmsNoticeTitle, cmsNoticeText)}
          </h1>
          
          <ResizableReadingLayout
            passageTitle={getDailyLifePageTitle(cmsNoticeTitle, cmsNoticeText)}
            passageSummary={cmsNoticeTitle
              ? <><strong>{cmsNoticeTitle}</strong></>
              : <><strong>Municipal Charter</strong><br/>Sign up for paperless billing statements today.</>}
            questionInfo="1/1"
            onBack={() => { setShowReadNoticeTest(false); setShowFillBlanksTest(true); }}
            onNext={() => { setShowReadNoticeTest(false); setShowReadNoticeTest2(true); }}
            onSubmit={() => { setShowReadNoticeTest(false); setShowReadNoticeTest2(true); }}
            leftContent={
              <div className="ml-0 md:ml-4 lg:ml-12">
                {/* CMS PRIORITY: parse JSON template and render correct visual format */}
                {cmsNoticeText
                  ? (renderDailyLifePassage(cmsNoticeText) ?? (
                      // Plain text fallback (not a JSON template)
                      <div className="border-[1px] md:border-[2px] lg:border-[3px] border-black p-2 md:p-4 lg:p-6">
                        <div className="border-[1px] md:border-2 border-black p-2 md:p-4 lg:p-6">
                          <p className="text-base font-['Inter',_sans-serif] leading-relaxed whitespace-pre-line">{cmsNoticeText}</p>
                        </div>
                      </div>
                    ))
                  : (
                    // Hardcoded fallback (no CMS data)
                    <div className="border-[1px] md:border-[2px] lg:border-[3px] border-black p-2 md:p-4 lg:p-6">
                      <div className="border-[1px] md:border-2 border-black p-2 md:p-4 lg:p-6">
                        <h2 className="text-lg md:text-xl lg:text-2xl font-['Inter',_sans-serif] font-bold text-center mb-2 md:mb-4 lg:mb-6">Municipal Charter</h2>
                        <p className="text-base md:text-base text-center font-['Inter',_sans-serif] font-medium mb-2 md:mb-4 lg:mb-6">Sign up for paperless billing statements today.</p>
                        <p className="text-base md:text-base font-['Inter',_sans-serif] leading-relaxed">
                          Safe, convenient, easy. Enroll in paperless billing to receive 
                          monthly savings account statements in an electronic PDF 
                          document. Access your Municipal Charter account through 
                          the mobile app and select account preferences in the upper 
                          right-hand corner to enroll.
                        </p>
                      </div>
                    </div>
                  )
                }
              </div>
            }
            rightContent={
              <>
                {/* CMS PRIORITY: use CMS question text if available */}
                <h3 className="text-lg sm:text-2xl font-['Inter',_sans-serif] font-bold text-black mb-6 sm:mb-10">
                  {cmsQuestionText || "What type of business issued the notice?"}
                </h3>
                <div className="space-y-5 sm:space-y-6">
                  {finalAnswerOptions.map((option, index) => (
                    <RadioOption
                      key={index}
                      id={`option-${index}`}
                      name="business-type"
                      value={option}
                      checked={selectedAnswer11Local === option}
                      onChange={() => handleAnswerSelect(option)}
                      label={option.replace(/^[A-D]\.\s*/, '')}
                    />
                  ))}
                </div>
              </>
            }
          />
        </div>
        
        <MobileQuestionNav 
          onBack={() => {
            setShowReadNoticeTest(false);
            setShowFillBlanksTest(true);
          }}
          onHome={() => {
            setShowReadNoticeTest(false);
            setShowFillBlanksTest(false);
            setShowReadingSection(false);
            setShowToeflTest(false);
            if (testBankType === 'tpo') {
              handleTabChange('TPO');
            } else {
              handleTabChange('Test');
            }
          }}
          onNext={() => {
            setShowReadNoticeTest(false);
            setShowReadNoticeTest2(true);
          }}
        />
      </div>
    );
  };






  const RealTestCard = ({ number }: { number: number }) => {
    const [hoveredSection, setHoveredSection] = useState<string | null>(null);

    const handleStartTest = (section: string) => {
      launchSection(number, section, 'test', 'start');
    };

    const handleContinueTest = (section: string) => {
      const saved = localStorage.getItem(`tpo_progress_real_${number}_${section}`);
      if (!saved) {
        alert('저장된 진행 상황이 없습니다. Start를 눌러 새로 시작하세요.');
        return;
      }
      setCurrentTest({ tpoNumber: number, section });
      setTestBankType('test');
      setShowToeflTest(true);
    };

    const hasSavedProgress = (section: string) => !!localStorage.getItem(`tpo_progress_real_${number}_${section}`);

    const hoverBgClass = 'bg-gradient-to-r from-[#e3f2fd] to-[#bbdefb] shadow-md';
    const defaultBgClass = 'bg-white hover:bg-gradient-to-r hover:from-blue-50 hover:to-blue-100';
    const buttonHoverClass = 'bg-gradient-to-r from-[#2563eb] to-[#3b82f6] text-white shadow-md transform scale-105';
    const continueHoverClass = 'bg-gradient-to-r from-[#0D9488] to-[#14B8A6] text-white shadow-md transform scale-105';

    const renderSectionRow = (sectionName: string, sectionType: string, isLast = false) => (
      <div
        className={`h-20 relative ${isLast ? 'rounded-b-[12px]' : 'rounded-[8px]'} shrink-0 w-full cursor-pointer transition-all duration-300 ${
          hoveredSection === sectionName.toLowerCase() ? hoverBgClass : defaultBgClass
        }`}
        onMouseEnter={() => setHoveredSection(sectionName.toLowerCase())}
        onMouseLeave={() => setHoveredSection(null)}
      >
        <div className="relative size-full">
          <div className="box-border flex h-20 items-center justify-between px-4 relative w-full">
            <div className="flex flex-col font-['Inter',_sans-serif] font-bold justify-center text-[#1a2832] text-[16px] tracking-wide">
              <p>{sectionName}</p>
            </div>
            <div className="flex items-center gap-1.5">
              {hasSavedProgress(sectionType) && (
                <div
                  className={`flex items-center justify-center h-[28px] rounded-[14px] px-3 transition-all duration-300 cursor-pointer shadow-sm ${
                    hoveredSection === sectionName.toLowerCase() ? continueHoverClass : 'bg-[#E6F7F5] text-[#0D9488] hover:bg-[#CCEFEC]'
                  }`}
                  onClick={() => handleContinueTest(sectionType)}
                >
                  <p className="font-['Inter',_sans-serif] font-bold text-[11px] text-center">Continue</p>
                </div>
              )}
              <div
                className={`flex items-center justify-center h-[28px] rounded-[14px] px-3 transition-all duration-300 cursor-pointer shadow-sm ${
                  hoveredSection === sectionName.toLowerCase() ? buttonHoverClass : 'bg-[rgba(0,0,0,0.05)] text-[#374151] hover:bg-[rgba(0,0,0,0.1)]'
                }`}
                onClick={() => handleStartTest(sectionType)}
              >
                <p className="font-['Inter',_sans-serif] font-bold text-[11px] text-center">Start</p>
              </div>
            </div>
            {!isLast && <div className="absolute bg-[#e5e7eb] bottom-0 h-[0.5px] left-3 right-3" />}
          </div>
        </div>
      </div>
    );

    return (
      <div className="bg-white rounded-[12px] shadow-lg border border-gray-200 w-full max-w-[268px] transition-all duration-300 transform hover:scale-105 hover:shadow-xl">
        <div className="bg-gradient-to-r from-[#2d7a7c] to-[#3d8a8c] h-16 relative rounded-t-[12px] shadow-md">
          <div className="absolute box-border content-stretch flex items-center justify-start left-0 px-4 py-0 right-0 top-0">
            <div className="basis-0 content-stretch flex flex-col grow h-16 items-start justify-start min-h-px min-w-px relative shrink-0">
              <div className="flex flex-col font-['Inter',_sans-serif] font-bold justify-center leading-[0] not-italic relative shrink-0 text-[24px] text-white w-full tracking-wide">
                <p className="leading-[64px]">Real Test {number}</p>
              </div>
            </div>
          </div>
        </div>
        {renderSectionRow('Reading', 'Reading')}
        {renderSectionRow('Listening', 'Listening')}
        {renderSectionRow('Writing', 'Writing')}
        {renderSectionRow('Speaking', 'Speaking', true)}
      </div>
    );
  };


  return (
    // 모바일 하단 네비(h-16, fixed)가 콘텐츠를 가리지 않도록 패딩 확보 (문제 풀이 중엔 네비 숨김 → 패딩 불필요)
    <div className={`min-h-screen bg-[#f5f5f5] ${isMobile && !isInQuestionMode ? 'pb-16' : ''}`}>
      <Toaster position="top-right" richColors />
      {/* 오프라인 모드 표시 */}
      {!isOnline && (
        <div className="fixed top-0 left-0 right-0 z-[9999] bg-amber-500 text-white text-center text-sm py-1.5 font-medium shadow-md">
          오프라인 모드 — 캐시된 데이터를 사용 중입니다
        </div>
      )}
      {/* Electron 업데이트 발견 — 수동 다운로드 (자동 다운로드 비활성화) */}
      {updateVersion && !updateDownloaded && (
        <div className="fixed bottom-4 right-4 z-[9999] bg-blue-600 text-white rounded-lg shadow-xl p-4 max-w-sm">
          <p className="font-semibold text-sm mb-2">📦 새 버전 {updateVersion} 발견</p>
          <button
            onClick={async () => {
              await (window as any).electronAPI?.downloadUpdate?.();
            }}
            className="text-xs bg-white text-blue-700 px-3 py-1.5 rounded font-medium hover:bg-blue-50"
          >
            다운로드
          </button>
        </div>
      )}
      {/* Electron 수동 업데이트 확인 버튼 (Electron 환경에서만 표시) */}
      {(window as any).electronAPI?.isElectron && !updateVersion && !updateDownloaded && (
        <button
          onClick={async () => {
            const v = await (window as any).electronAPI?.checkUpdate?.();
            if (v) setUpdateVersion(v);
          }}
          className="fixed bottom-4 right-4 z-[9999] bg-gray-600 text-white rounded-lg shadow-lg p-2 text-xs font-medium hover:bg-gray-700"
          title="새 버전 확인"
        >
          업데이트 확인
        </button>
      )}
      {/* Electron 업데이트 다운로드 완료 알림 */}
      {updateDownloaded && (
        <div className="fixed bottom-4 right-4 z-[9999] bg-green-600 text-white rounded-lg shadow-xl p-4 max-w-sm">
          <p className="font-semibold text-sm mb-2">✅ 새 버전 {updateDownloaded} 다운로드 완료</p>
          <button
            onClick={() => (window as any).electronAPI?.installUpdate?.()}
            className="text-xs bg-white text-green-700 px-3 py-1.5 rounded font-medium hover:bg-green-50"
          >
            지금 재시작하여 업데이트
          </button>
        </div>
      )}
      {/* Reading Section Intro */}
      {showReadingIntro && (
        <ReadingIntroScreen
          setShowReadingIntro={setShowReadingIntro}
          testBankType={testBankType}
          handleTabChange={handleTabChange}
          setShowModule1Intro={setShowModule1Intro}
        />
      )}

      {/* Reading Progress Restore Modal — 최상위에서 렌더링 (리스닝과 동일한 방식) */}
      {showReadingRestoreModal && readingSavedProgress && (
        <TestProgressRestoreModal
          savedProgress={readingSavedProgress}
          themeColor="#1e6b73"
          onRestore={() => {
            restoreReadingProgress();
            if (readingSavedProgress.currentScreen) {
              restoreReadingScreen(readingSavedProgress.currentScreen);
            }
          }}
          onStartFresh={() => {
            startReadingFresh();
            clearReadingProgress();
          }}
        />
      )}
      {showReadingSection && (
        <Suspense fallback={<div className="fixed inset-0 bg-white flex items-center justify-center text-gray-400">Loading...</div>}>
        <ReadingSectionScreen
          testBankType={testBankType}
          onBackToHome={() => {
            setShowReadingSection(false);
            setShowToeflTest(false);
            if (testBankType === 'tpo') {
              handleTabChange('TPO');
            } else {
              handleTabChange('Test');
            }
          }}
          onBegin={() => {
            setShowReadingSection(false);
            setShowModule1Intro(true);
          }}
        />
        </Suspense>
      )}
      
      {/* Module 1 Intro Screen */}
      {showModule1Intro && (
        <Module1IntroScreen
          setShowModule1Intro={setShowModule1Intro}
          setShowReadingSection={setShowReadingSection}
          setShowToeflTest={setShowToeflTest}
          testBankType={testBankType}
          handleTabChange={handleTabChange}
          setShowFillBlanksTest={((value: boolean) => {
            if (value) {
              setModule1LegacyKey(undefined);
              setShowModule1ReadingEngine(true);
            } else {
              setShowFillBlanksTest(false);
            }
          }) as any}
          setShowReadingIntro={setShowReadingIntro}
        />
      )}
      
      {/* Module 1 Details Screen */}
      {showModule1Details && (
        <Module1DetailsScreen
          setShowModule1Details={setShowModule1Details}
          setShowModule1Intro={setShowModule1Intro}
          setShowReadingSection={setShowReadingSection}
          setShowToeflTest={setShowToeflTest}
          testBankType={testBankType}
          handleTabChange={handleTabChange}
          setShowFillBlanksTest={((value: boolean) => {
            if (value) {
              setModule1LegacyKey(undefined);
              setShowModule1ReadingEngine(true);
            } else {
              setShowFillBlanksTest(false);
            }
          }) as any}
        />
      )}
      
      {/* Module 1 — new flexible, data-driven Reading engine */}
      {showModule1ReadingEngine && (
        <ReadingTestEngine
          sectionData={getCurrentSectionData('Reading')}
          module={1}
          initialLegacyKey={module1LegacyKey}
          onSegmentChange={setModule1LegacyKey}
          currentTest={currentTest}
          testBankType={testBankType}
          handleTabChange={handleTabChange}
          isReviewMode={isReviewMode}
          onModuleEnd={() => {
            setShowModule1ReadingEngine(false);
            setShowEndModule1(true);
          }}
          onExitBack={() => {
            setShowModule1ReadingEngine(false);
            setShowModule1Details(true);
          }}
          onHome={() => {
            setShowModule1ReadingEngine(false);
            setShowReadingSection(false);
            setShowToeflTest(false);
            if (testBankType === 'tpo') {
              handleTabChange('TPO');
            } else {
              handleTabChange('Test');
            }
          }}
        />
      )}

      {/* Module 2 — new flexible, data-driven Reading engine */}
      {showModule2ReadingEngine && (
        <ReadingTestEngine
          sectionData={getCurrentSectionData('Reading')}
          module={2}
          initialLegacyKey={module2LegacyKey}
          onSegmentChange={setModule2LegacyKey}
          currentTest={currentTest}
          testBankType={testBankType}
          handleTabChange={handleTabChange}
          isReviewMode={isReviewMode}
          onModuleEnd={() => {
            setShowModule2ReadingEngine(false);
            { const rr = saveSectionResultToHistory('Reading', 20, 2); setSectionScores(prev => ({ ...prev, reading: rr as any })); }
            clearReadingProgress();
            setShowEndModule2(true);
          }}
          onExitBack={() => {
            setShowModule2ReadingEngine(false);
            setShowModule2(true);
          }}
          onHome={() => {
            setShowModule2ReadingEngine(false);
            setShowReadingSection(false);
            setShowToeflTest(false);
            if (testBankType === 'tpo') {
              handleTabChange('TPO');
            } else {
              handleTabChange('Test');
            }
          }}
        />
      )}

      {/* Fill Blanks Test Screen (Question 10) */}
      {showFillBlanksTest && (
        <FillBlanksTestScreen
          setShowFillBlanksTest={setShowFillBlanksTest}
          setShowReadingSection={setShowReadingSection}
          setShowToeflTest={setShowToeflTest}
          testBankType={testBankType}
          handleTabChange={handleTabChange}
          setShowReadNoticeTest={setShowReadNoticeTest}
          setShowModule1Details={setShowModule1Details}
          currentTest={currentTest}
          getCurrentSectionData={getCurrentSectionData as any}
        />
      )}
      
      {/* Read Notice Test Screen (Question 11) */}
      {showReadNoticeTest && <ReadNoticeTestScreen />}
      
      {/* Read Notice Test Screen 2 (Question 12) */}
      {showReadNoticeTest2 && <ReadNoticeTestScreen2 />}
      
      {/* Social Media Test Screen (Question 13) */}
      {showSocialMediaTest && <ReadSocialMediaTestScreen />}
      
      {/* Social Media Test Screen 2 (Question 14) */}
      {showSocialMediaTest2 && <ReadSocialMediaTest2Screen />}
      
      {/* Social Media Test Screen 3 (Question 15) */}
      {showSocialMediaTest3 && <ReadSocialMediaTest3Screen />}
      
      {/* Module 1 Questions 16-20 */}
      {showModule1Question16 && <Module1Question16Screen />}
      {showModule1Question17 && <Module1Question17Screen />}
      {showModule1Question18 && <Module1Question18Screen />}
      {showModule1Question19 && <Module1Question19Screen />}
      {showModule1Question20 && <Module1Question20Screen />}
      
      {/* End of Module 1 Screen */}
      {showEndModule1 && (
        <EndModule1Screen
          setShowEndModule1={setShowEndModule1}
          testBankType={testBankType}
          handleTabChange={handleTabChange}
          saveSectionResultToHistory={saveSectionResultToHistory}
          setShowModule2={setShowModule2}
          setShowModule1Question20={setShowModule1Question20}
        />
      )}
      
      {/* Module 2 Screen */}
      {showModule2 && <Module2Screen />}
      
      {/* Module 2 Questions */}
      {showModule2FillBlanks && <Module2FillBlanksScreen />}
      {showModule2Question11 && <Module2Question11Screen />}
      {showModule2Question12 && <Module2Question12Screen />}
      {showModule2Question13 && <Module2Question13Screen />}
      {showModule2Question14 && <Module2Question14Screen />}
      {showModule2Question15 && <Module2Question15Screen />}
      {showModule2Question16 && <Module2Question16Screen />}
      {showModule2Question17 && <Module2Question17Screen />}
      {showModule2Question18 && <Module2Question18Screen />}
      {showModule2Question19 && <Module2Question19Screen />}
      {showModule2Question20 && <Module2Question20Screen />}
      
      {/* End of Module 2 / Reading Complete Screen */}
      {showEndModule2 && (
        <EndModule2Screen
          setShowEndModule2={setShowEndModule2}
          testBankType={testBankType}
          handleTabChange={handleTabChange}
          setActiveTab={setActiveTab}
          setActiveListeningM1Screen={setActiveListeningM1Screen}
          setShowModule2Question20={setShowModule2Question20}
          readingScore={sectionScores.reading as any}
        />
      )}
      
      {/* End of Listening Screen */}
      {showEndListening && (
        <Suspense fallback={<div className="fixed inset-0 bg-white flex items-center justify-center text-gray-400">Loading...</div>}>
        <EndListeningScreen
          setShowEndListening={setShowEndListening}
          testBankType={testBankType}
          handleTabChange={handleTabChange}
          setActiveTab={setActiveTab}
          setActiveWritingScreen={setActiveWritingScreen}
          listeningScore={sectionScores.listening}
          testData={getCurrentTestData()}
        />
        </Suspense>
      )}
      
      {/* Listening Section - M1 Engine (CMS-driven, flexible) */}
      {activeListeningM1Screen && (
        <ListeningTestEngine
          sectionData={getCurrentSectionData('Listening')}
          module={1}
          initialLegacyKey={activeListeningM1Screen !== 'intro' && activeListeningM1Screen !== 'm1-intro' ? activeListeningM1Screen : undefined}
          onSegmentChange={setCurrentListeningReviewScreen}
          currentTest={currentTest}
          testBankType={testBankType}
          handleTabChange={handleTabChange}
          isReviewMode={isReviewMode}
          onModuleEnd={() => {
            setActiveListeningM1Screen(null);
            // Listening Module 1 채점 결과를 History에 개별 저장 —
            // Module 2로 넘어가기 전에 M1 답안이 __moduleAnswers에 남아있을 때
            // 저장해야 슬롯 매핑이 정확하다. totalQuestions는 saveSectionResultToHistory
            // 안에서 M1 슬롯 수로 재계산된다.
            // start·review 모두 저장 — review 도 History 에 노출되도록.
            saveSectionResultToHistory('Listening', 0, 1);
            setActiveListeningM2Screen('q1');
          }}
          onExitBack={() => {
            setActiveListeningM1Screen(null);
            clearReviewContext();
            setIsReviewMode(false);
            if (testBankType === 'tpo') {
              handleTabChange('TPO');
            } else {
              handleTabChange('Test');
            }
          }}
          onHome={() => {
            setActiveListeningM1Screen(null);
            clearReviewContext();
            setIsReviewMode(false);
            if (testBankType === 'tpo') {
              handleTabChange('TPO');
            } else {
              handleTabChange('Test');
            }
          }}
        />
      )}
      {/* Listening Section - M2 Engine (CMS-driven, flexible) */}
      {activeListeningM2Screen && (
        <ListeningTestEngine
          sectionData={getCurrentSectionData('Listening')}
          module={2}
          initialLegacyKey={(activeListeningM2Screen as string) !== 'intro' ? activeListeningM2Screen : undefined}
          onSegmentChange={setCurrentListeningReviewScreen}
          currentTest={currentTest}
          isReviewMode={isReviewMode}
          testBankType={testBankType}
          handleTabChange={handleTabChange}
          onModuleEnd={() => {
            setActiveListeningM2Screen(null);
            clearReviewContext();
            setIsReviewMode(false);
            // start·review 모두 저장 — review 도 History 에 노출되도록.
            // 여러 번 시행해 중복이 생기더라도 HistorySection 이 M1·M2 슬롯을
            // 각각 최신본으로 병합해 카드는 항상 한 장만 보인다.
            const result = saveSectionResultToHistory('Listening', 0, 2);
            setSectionScores(prev => ({ ...prev, listening: result }));
            setShowEndListening(true);
          }}
          onExitBack={() => {
            setActiveListeningM2Screen(null);
            setShowModule2(true);
          }}
          onHome={() => {
            setActiveListeningM2Screen(null);
            clearReviewContext();
            setIsReviewMode(false);
            if (testBankType === 'tpo') {
              handleTabChange('TPO');
            } else {
              handleTabChange('Test');
            }
          }}
        />
      )}

      {/* Writing Section Wrapper */}
      {activeWritingScreen && (
        <Suspense fallback={<div className="fixed inset-0 bg-white flex items-center justify-center text-gray-400">Loading...</div>}>
        <WritingSectionWrapper
          initialScreen={activeWritingScreen}
          onScreenChange={setCurrentWritingReviewScreen}
          isReviewMode={isReviewMode}
          writingQuestions={(() => {
            // Pull Writing questions from the active CMS bank
            const tpoNum = currentTest?.tpoNumber;
            let bank: any[] = [];
            if (testBankType === 'tpo') bank = tpoTests;
            else if (testBankType === 'test') bank = testTests;
            else if (testBankType === 'training') bank = trainingTests;
            const t = bank.find((b: any) => b.testNumber === tpoNum);
            const sec = t?.sections?.find((s: any) => s.sectionType === 'Writing');
            return sec?.questions || [];
          })()}
          onHome={() => {
            setActiveWritingScreen(null);
            clearReviewContext();
            setIsReviewMode(false);
            if (testBankType === 'tpo') {
              handleTabChange('TPO');
            } else {
              handleTabChange('Test');
            }
          }}
          onComplete={() => {
            setActiveWritingScreen(null);
            clearReviewContext();
            setIsReviewMode(false);
            const result = saveSectionResultToHistory('Writing', 12);
            setSectionScores(prev => ({ ...prev, writing: { score: Math.round((result.correct / result.total) * 30) } }));
            setShowEndWriting(true);
          }}
        />
        </Suspense>
      )}

      {/* Speaking Section Wrapper */}
      {activeSpeakingScreen && (
        <Suspense fallback={<div className="fixed inset-0 bg-white flex items-center justify-center text-gray-400">Loading...</div>}>
        <SpeakingSectionWrapper
          initialScreen={activeSpeakingScreen}
          onScreenChange={setCurrentSpeakingReviewScreen}
          questions={getCurrentSectionData('Speaking')?.questions || []}
          testData={getCurrentTestData()}
          isReviewMode={isReviewMode}
          onHome={() => {
            setActiveSpeakingScreen(null);
            clearReviewContext();
            setIsReviewMode(false);
          }}
          onComplete={() => {
            setActiveSpeakingScreen(null);
            clearReviewContext();
            setIsReviewMode(false);
            const result = saveSectionResultToHistory('Speaking', 11);
            setSectionScores(prev => ({ ...prev, speaking: { score: Math.round((result.correct / result.total) * 30) } }));
            setShowEndSpeaking(true);
          }}
        />
        </Suspense>
      )}

      {/* End of Writing Screen */}
      {showEndWriting && (
        <Suspense fallback={<div className="fixed inset-0 bg-white flex items-center justify-center text-gray-400">Loading...</div>}>
        <EndWritingScreen
          setShowEndWriting={setShowEndWriting}
          testBankType={testBankType}
          handleTabChange={handleTabChange}
          setActiveTab={setActiveTab}
          setActiveSpeakingScreen={setActiveSpeakingScreen}
          writingScore={sectionScores.writing}
          onAiScore={handleSaveAiScore}
          writingQuestions={(() => {
            // CMS Writing 뱅크에서 문항 배열 전달 (AI 채점용 — modelAnswer + 문제 컨텍스트)
            const tpoNum = currentTest?.tpoNumber;
            let bank: any[] = [];
            if (testBankType === 'tpo') bank = tpoTests;
            else if (testBankType === 'test') bank = testTests;
            else if (testBankType === 'training') bank = trainingTests;
            const t = bank.find((b: any) => b.testNumber === tpoNum);
            const sec = t?.sections?.find((s: any) => s.sectionType === 'Writing');
            return (sec?.questions || []) as any[];
          })()}
          modelAnswers={(() => {
            // CMS Writing 뱅크에서 modelAnswer가 있는 문항만 추출
            const tpoNum = currentTest?.tpoNumber;
            let bank: any[] = [];
            if (testBankType === 'tpo') bank = tpoTests;
            else if (testBankType === 'test') bank = testTests;
            else if (testBankType === 'training') bank = trainingTests;
            const t = bank.find((b: any) => b.testNumber === tpoNum);
            const sec = t?.sections?.find((s: any) => s.sectionType === 'Writing');
            const qs: any[] = sec?.questions || [];
            return qs
              .filter(q => q && typeof q.modelAnswer === 'string' && q.modelAnswer.trim())
              .map(q => ({
                questionNumber: q.questionNumber ?? 0,
                questionType: q.questionType ?? 'Writing',
                modelAnswer: String(q.modelAnswer).trim(),
              } satisfies WritingModelAnswerItem));
          })()}
        />
        </Suspense>
      )}

      {/* End of Speaking Screen */}
      {showEndSpeaking && (
        <Suspense fallback={<div className="fixed inset-0 bg-white flex items-center justify-center text-gray-400">Loading...</div>}>
        <EndSpeakingScreen
          setShowEndSpeaking={setShowEndSpeaking}
          testBankType={testBankType}
          handleTabChange={handleTabChange}
          setActiveTab={setActiveTab}
          speakingScore={{ ...sectionScores.speaking, total: 30 } as any}
          onAiScore={handleSaveAiScore}
          speakingQuestions={(() => {
            // CMS Speaking 뱅크에서 문항 배열 전달 (AI 채점용 — scriptText 원본 + Interview 프롬프트)
            const tpoNum = currentTest?.tpoNumber;
            let bank: any[] = [];
            if (testBankType === 'tpo') bank = tpoTests;
            else if (testBankType === 'test') bank = testTests;
            else if (testBankType === 'training') bank = trainingTests;
            const t = bank.find((b: any) => b.testNumber === tpoNum);
            const sec = t?.sections?.find((s: any) => s.sectionType === 'Speaking');
            return (sec?.questions || []) as any[];
          })()}
          onAllSectionsComplete={(scores) => {
            setSectionScores(prev => ({ ...prev, ...scores }));
            setShowFinalResult(true);
          }}
        />
        </Suspense>
      )}

      {/* Final Result Screen (TOEFL 0-120) */}
      {showFinalResult && (
        <Suspense fallback={<div className="fixed inset-0 bg-white flex items-center justify-center text-gray-400">Loading...</div>}>
        <FinalResultScreen
          setShowFinalResult={setShowFinalResult}
          testBankType={testBankType}
          handleTabChange={handleTabChange}
          setActiveTab={setActiveTab}
          sectionScores={sectionScores}
        />
        </Suspense>
      )}

      {activeReviewPanel && !reviewTrainingRequest && (
        <Suspense fallback={<div className="fixed inset-0 bg-white flex items-center justify-center text-gray-400">Loading...</div>}>
        <ReviewAssistantPanel
          section={activeReviewPanel.section}
          variant={activeReviewPanel.variant}
          contentKey={activeReviewPanel.contentKey}
          questionType={activeReviewPanel.questionType}
          currentDifficulty={activeReviewPanel.difficulty}
          onStartTraining={setReviewTrainingRequest}
          onOpenAiTutor={() => setIsAiTutorOpen(true)}
          translationNote={activeReviewPanel.translationNote}
          analysisNote={activeReviewPanel.analysisNote}
          vocabularyNote={activeReviewPanel.vocabularyNote}
          audioUrl={activeReviewPanel.audioUrl}
          scriptText={activeReviewPanel.scriptText}
          sentenceTimestamps={activeReviewPanel.sentenceTimestamps}
        />
        </Suspense>
      )}

      {/* AI 튜터 위젯 — ReviewAssistantPanel의 오른쪽 통합 아이콘 바에서 열림 */}
      {activeReviewPanel && !reviewTrainingRequest && (
        <ToeflAiWidget
          position="right"
          zIndex={86}
          showFab={false}
          open={isAiTutorOpen}
          onOpenChange={setIsAiTutorOpen}
          pinnable
          contextLabel={`${activeReviewPanel.section}${activeReviewPanel.questionType ? ' · ' + activeReviewPanel.questionType : ''}`}
          questionData={activeReviewPanel.questionData}
          suggestedQuestions={(() => {
            const qType = (activeReviewPanel.questionType || '').toLowerCase();
            const section = (activeReviewPanel.section || '').toLowerCase();

            // ── READING ──────────────────────────────────────
            if (qType.includes('complete words') || qType.includes('fill')) return [
              '🔍 이 빈칸 앞뒤 문맥에서 정답 단서가 뭐야?',
              '📝 이 단어가 정답인 이유를 문법적으로 설명해줘',
              '❌ 나머지 보기가 왜 안 되는지 하나씩 알려줘',
              '📚 이 단어의 뜻과 동의어 2개 알려줘',
              '✏️ 이 단어를 사용한 예문을 하나 만들어줘',
            ];
            if (qType.includes('daily life') || qType.includes('email') || qType.includes('notice') || qType.includes('review') || qType.includes('text message')) return [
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
            if (qType.includes('campus conversation') || qType.includes('short conversation')) return [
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
          })()}
        />
      )}

      {activeReviewPanel && reviewTrainingRequest && (
        <Suspense fallback={<div className="fixed inset-0 bg-white flex items-center justify-center text-gray-400">Loading...</div>}>
        <ReviewTrainingOverlay
          section={activeReviewPanel.section}
          title={reviewTrainingRequest.title}
          questionType={reviewTrainingRequest.questionType || activeReviewPanel.questionType}
          difficulty={reviewTrainingRequest.difficulty || activeReviewPanel.difficulty}
          trainingTests={[...tpoTests, ...testTests]}
          onClose={() => setReviewTrainingRequest(null)}
        />
        </Suspense>
      )}
      
      {/* Volume Control */}
      <VolumeControl isOpen={isVolumeOpen} onClose={closeVolume} buttonRef={volumeButtonRef as any} />
      
      {/* TOEFL Test Screen Overlay */}
      {showToelfTest && !showReadingSection && !showFillBlanksTest && !showReadNoticeTest && !showReadNoticeTest2 && (
        <Suspense fallback={<div className="fixed inset-0 bg-white flex items-center justify-center text-gray-400">Loading...</div>}>
        <ToeflTestScreen
          testBankType={testBankType}
          currentTest={currentTest}
          onBackToHome={() => {
            setShowToeflTest(false);
            setShowReadingSection(false);
            if (testBankType === 'tpo') {
              handleTabChange('TPO');
            } else {
              handleTabChange('Test');
            }
          }}
          onContinue={() => {
            setShowToeflTest(false);
            setModule1LegacyKey(undefined);
            setShowModule1ReadingEngine(true);
          }}
        />
        </Suspense>
      )}
      {/* Header — 모바일 노치/상태바 안전영역만큼 상단 여백 확보 (viewport-fit=cover)
          padding-top으로 safe-area 만큼 확보하고 base height는 유지. inline style로
          Tailwind arbitrary value 파서 회피 (env(...) 안 쉼표 이슈). */}
      <div
        className="bg-white box-border content-stretch flex flex-col md:h-[80px] items-center justify-center relative md:shadow-[0px_0px_12px_0px_rgba(0,0,0,0.15)] shrink-0 w-full"
        style={{
          paddingTop: 'env(safe-area-inset-top, 0px)',
          minHeight: 'calc(48px + env(safe-area-inset-top, 0px))',
        }}
      >
        <div className="content-stretch flex items-center justify-between relative shrink-0 w-full max-w-[1200px] px-2 md:px-8">
          {/* Logo */}
          <div className="flex items-center">
            <div 
              className="flex items-center gap-1.5 md:gap-2 cursor-pointer hover:opacity-80 transition-opacity"
              onClick={() => {
                // Always go to LMS page
                setShowLandingPage(false);
                setShowLoginForm(false);
                handleTabChange('TOEFL Prep');
              }}
            >
              <div className="flex items-center justify-center w-7 h-7 md:w-9 md:h-9 rounded-lg shadow-md" style={{ backgroundColor: '#00bcd4' }}>
                <Zap className="w-4 h-4 md:w-6 md:h-6 text-white fill-white" strokeWidth={0} />
              </div>
              <span className="hidden md:inline text-xl md:text-2xl font-extrabold tracking-tight" style={{ color: '#005f61' }}>
                AllMyExam<span style={{ color: '#00bcd4' }}>-TOEFL</span>
              </span>
              <span className="md:hidden text-sm font-extrabold tracking-tight" style={{ color: '#005f61' }}>
                AME<span style={{ color: '#00bcd4' }}>-T</span>
              </span>
            </div>
          </div>
          
          {/* Navigation - Hidden on mobile */}
          <div className="content-stretch hidden md:flex items-center justify-center relative shrink-0 overflow-x-auto scrollbar-hide">
            <div className="content-stretch flex h-[70px] md:h-[80px] items-start justify-start relative shrink-0 min-w-max">
              {tabs.map((tab, index) => (
                <div 
                  key={tab}
                  className={`content-stretch flex flex-col h-full items-center justify-center relative shrink-0 px-2 md:px-6 cursor-pointer transition-all duration-300 transform hover:scale-105 ${
                    activeTab === tab ? 'text-[#005f61]' : 'text-[#1a1a1a] hover:text-[#005f61]'
                  }`}
                  onClick={() => {
                    handleTabChange(tab);
                  }}
                >
                  <div className={`flex flex-col font-['Inter',_sans-serif] justify-center leading-[0] not-italic relative shrink-0 text-[10px] md:text-[16px] text-center font-bold tracking-wide ${
                    activeTab === tab ? 'text-[#005f61]' : 'text-[#1a1a1a]'
                  }`}>
                    <p className="leading-[70px] md:leading-[80px] whitespace-nowrap">
                      <span className="hidden md:inline">{tab}</span>
                      <span className="md:hidden">{tab === 'Question Types' ? 'Q Types' : tab === 'Training' ? 'Train' : tab}</span>
                    </p>
                  </div>
                  {activeTab === tab && (
                    <div className="absolute bg-gradient-to-r from-[#005f61] to-[#0891b2] bottom-2 md:bottom-4 h-0.5 md:h-1 left-1/2 transform -translate-x-1/2 rounded-full w-6 md:w-8 shadow-sm" />
                  )}
                </div>
              ))}
            </div>
          </div>
          
          {/* Right side - Login, Join */}
          <div className="flex items-center gap-1.5 md:gap-4">
            {/* History Button - Visible on mobile */}
            <button
              onClick={() => {
                handleTabChange('History');
              }}
              className={`md:hidden px-2.5 py-1 rounded-lg font-['Inter',_sans-serif] font-bold text-[11px] transition-colors ${
                activeTab === 'History'
                  ? 'bg-[#005f61] text-white'
                  : 'bg-[#005f61]/10 text-[#005f61] hover:bg-[#005f61]/20'
              }`}
            >
              History
            </button>

            {/* Board Button - Visible on mobile (옆 자리) */}
            <button
              onClick={() => {
                handleTabChange('Board');
              }}
              className={`md:hidden px-2.5 py-1 rounded-lg font-['Inter',_sans-serif] font-bold text-[11px] transition-colors ${
                activeTab === 'Board'
                  ? 'bg-[#005f61] text-white'
                  : 'bg-[#005f61]/10 text-[#005f61] hover:bg-[#005f61]/20'
              }`}
            >
              Board
            </button>

            {/* Login Button or User Greeting */}
            {!isLoggedIn ? (
              <button 
                onClick={() => {
                  setShowLoginForm(true);
                  setLoginFormKey(prev => prev + 1);
                }}
                className={`px-2 md:px-6 py-1.5 md:py-3 rounded-lg font-['Inter',_sans-serif] font-bold text-[11px] md:text-base transition-all duration-300 transform hover:scale-105 shadow-sm ${
                  showLoginForm 
                    ? 'bg-[#005f61] text-white hover:bg-[#004d56]' 
                    : 'bg-[#005f61]/10 text-[#005f61] hover:bg-[#005f61]/20'
                }`}
              >
                Login
              </button>
            ) : (
              <div className="flex items-center gap-1.5 md:gap-3">
                <div className="hidden md:flex items-center gap-1">
                  <span className="text-base font-['Inter',_sans-serif] font-bold text-[#005f61]">
                    Hello!
                  </span>
                  <span className="text-base font-['Inter',_sans-serif] font-bold text-[#e67e22]">
                    {loggedInUserName}
                  </span>
                </div>
                <span className="md:hidden text-[11px] font-['Inter',_sans-serif] font-bold text-[#e67e22] max-w-[80px] truncate">
                  {loggedInUserName}
                </span>
                <button
                  onClick={() => setShowChangePassword(true)}
                  title="비밀번호 변경"
                  aria-label="비밀번호 변경"
                  className="p-1.5 md:p-2.5 rounded-lg transition-colors bg-[#005f61]/10 text-[#005f61] hover:bg-[#005f61]/20"
                >
                  <KeyRound className="w-3.5 h-3.5 md:w-4 md:h-4" />
                </button>
                <button
                  onClick={async () => {
                    await supabase.auth.signOut();
                    setIsLoggedIn(false);
                    setLoggedInUserName('');
                    setShowLoginForm(false);
                    try {
                      localStorage.removeItem('amx_isLoggedIn');
                      localStorage.removeItem('amx_userName');
                    } catch {}
                    setShowLoginForm(true);
                    setLoginFormKey(prev => prev + 1);
                  }}
                  className="px-2.5 md:px-4 py-1 md:py-2.5 rounded-lg font-['Inter',_sans-serif] font-bold text-[11px] md:text-sm transition-colors bg-[#005f61]/10 text-[#005f61] hover:bg-[#005f61]/20"
                >
                  Logout
                </button>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Login Form Below Navigation */}
      {showChangePassword && <ChangePasswordModal onClose={() => setShowChangePassword(false)} />}

      {showLoginForm && (
        <div
          className="fixed inset-0 z-[70] flex items-center justify-center p-4 overflow-y-auto"
          style={{ backgroundColor: 'rgba(10, 15, 20, 0.72)' }}
        >
          <div className="my-8">
            <LoginForm
              key={loginFormKey}
              onClose={() => setShowLoginForm(false)}
              onLoginSuccess={(username) => {
                setIsLoggedIn(true);
                setLoggedInUserName(username);
                setShowLoginForm(false);
                try {
                  localStorage.setItem('amx_isLoggedIn', 'true');
                  localStorage.setItem('amx_userName', username);
                } catch {}
                // 로그인 전에 유료 테스트(TPO 3+, Test 3+) 클릭이 대기 중이었다면
                // 로그인 완료 직후 자동으로 수강증(활성화 코드) 모달로 진행
                const pending = pendingPaidTest;
                if (pending) {
                  setPendingPaidTest(null);
                  // 다음 틱에서 launchSection 재호출 — isLoggedIn 상태가 true로 확정된 후
                  setTimeout(() => {
                    launchSection(pending.testNumber, pending.section, pending.bankType, pending.mode);
                  }, 0);
                }
              }}
            />
          </div>
        </div>
      )}

      {/* Activation Modal — 유료 콘텐츠 접근 시 라이선스 확인 */}
      <ActivationModal
        isOpen={showActivationModal}
        reason={activationReason}
        onClose={() => {
          setShowActivationModal(false);
          setPendingPaidTest(null);
        }}
        onSuccess={() => {
          // 활성화로 접근 상태가 바뀌었으니 캐시를 버리고 새 기준으로 다시 예열
          invalidateAccessCache();
          prewarmAccess();
          // 활성화 성공 시 pending 테스트 진입
          if (pendingPaidTest) {
            proceedLaunch(pendingPaidTest.testNumber, pendingPaidTest.section, pendingPaidTest.bankType, pendingPaidTest.mode);
            setPendingPaidTest(null);
          }
        }}
      />

      {/* Banner — 모바일 ~68px 세련 버전 / 데스크탑 기존 큰 히어로 */}
      {!showLoginForm && !isInTrainingMode && (
        <>
          {/* 모바일: 직사각형, 상단 네비와 밀착 */}
          <div className="md:hidden h-[64px] bg-gradient-to-br from-[#2d7a7c] via-[#1e6b73] to-[#1e6b73] relative shrink-0 w-full overflow-hidden">
            {/* 은은한 장식 */}
            <div className="absolute -top-4 -left-6 w-16 h-16 bg-white/[0.06] rounded-full"></div>
            <div className="absolute -bottom-6 -right-4 w-20 h-20 bg-white/[0.05] rounded-full"></div>
            <div className="absolute top-1/2 right-1/3 w-3 h-3 bg-white/[0.08] rounded-full"></div>

            <div className="relative h-full flex flex-col items-center justify-center text-center px-4">
              <h1 className="text-[18px] font-['Inter',_sans-serif] font-bold text-white tracking-[0.01em] leading-none">
                TOEFL Preparation
              </h1>
              <p className="text-[10.5px] text-white/85 mt-1 font-['Inter',_sans-serif] font-medium tracking-[0.08em] leading-none">
                Your Path to Success
              </p>
            </div>
          </div>
          {/* 데스크탑 기존 히어로 유지 */}
          <div className="hidden md:block h-[140px] bg-gradient-to-r from-[#2d7a7c] to-[#1e6b73] relative shrink-0 w-full shadow-lg">
            <div className="absolute inset-0 flex items-center justify-center">
              <div className="text-center">
                <h1 className="text-4xl font-['Inter',_sans-serif] font-bold text-white tracking-wide">
                  TOEFL Preparation
                </h1>
                <p className="text-lg text-white/90 mt-2 font-['Inter',_sans-serif] font-medium">
                  Your Path to Success
                </p>
              </div>
            </div>
            <div className="absolute top-4 left-8 w-16 h-16 bg-white/10 rounded-full"></div>
            <div className="absolute bottom-4 right-12 w-12 h-12 bg-white/10 rounded-full"></div>
            <div className="absolute top-1/2 right-1/4 w-8 h-8 bg-white/5 rounded-full"></div>
          </div>
        </>
      )}

      {/* Main Content */}
      {!showLoginForm && activeTab === 'Question Types' && (
        <QuestionTypesSection 
          activeSkill={activeSkill}
          setActiveSkill={setActiveSkill}
          lmsContents={lmsContents}
          onTrainingStateChange={setIsInTrainingMode}
          advertisements={advertisements}
          onSaveResult={handleAddQuestionTypesResult}
          savedConfig={questionTypesConfig}
          onSaveConfig={setQuestionTypesConfig}
          practiceResults={questionTypesResults}
        />
      )}

      {!showLoginForm && (activeTab as string) === 'Question Types-old' && (
        <div className="bg-gradient-to-b from-white to-gray-50 relative shrink-0 w-full shadow-sm">
          {/* Skills Navigation */}
          <div className="border-b border-gray-200 bg-white">
            <div className="max-w-7xl mx-auto px-8 py-6">
              <h2 className="text-2xl font-bold text-[#2d5a5d] mb-4">TOEFL Question Types</h2>
              <div className="flex gap-3">
                {skills.map((skill) => (
                  <button
                    key={skill}
                    className={`px-6 py-3 rounded-lg font-bold text-sm transition-all duration-300 transform hover:scale-105 shadow-md ${
                      activeSkill === skill
                        ? 'bg-gradient-to-r from-[#e67e22] to-[#f39c12] text-white hover:from-[#d35400] hover:to-[#e67e22]'
                        : 'bg-white text-gray-700 border border-gray-300 hover:bg-gray-50 hover:border-gray-400 shadow-sm'
                    }`}
                    onClick={() => setActiveSkill(skill)}
                  >
                    {skill}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Skill Content Section */}
          <div className="max-w-7xl mx-auto px-3 md:px-8 py-4 md:py-8">
            <div className="bg-white rounded-xl shadow-lg p-4 md:p-8 border border-gray-200">
              {activeSkill === 'Reading' && (
                <div>
                  <h3 className="text-2xl md:text-3xl text-[#2d5a5d] mb-3 md:mb-4">Reading Question Types</h3>
                  <p className="text-gray-700 mb-4 md:mb-6 leading-relaxed text-sm md:text-base">
                    학술적 지문 이해 능력 평가
                  </p>
                  
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
                    <div className="bg-gradient-to-br from-gray-100 to-gray-200 rounded-2xl p-6 shadow-md hover:shadow-xl transition-all duration-300 flex flex-col items-center text-center">
                      <div className="w-16 h-16 bg-[#2d7a7c] rounded-full flex items-center justify-center mb-4 shadow-md">
                        <svg className="w-8 h-8 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253" />
                        </svg>
                      </div>
                      <h4 className="text-[#2d5a5d] mb-2">Vocabulary Questions</h4>
                      <p className="text-xs text-gray-600 mb-4">문맥 속 단어 의미</p>
                      <button className="w-full bg-[#3b5998] text-white py-2.5 px-4 rounded-lg hover:bg-[#2d4373] transition-colors">
                        훈련 시작
                      </button>
                    </div>

                    <div className="bg-gradient-to-br from-gray-100 to-gray-200 rounded-2xl p-6 shadow-md hover:shadow-xl transition-all duration-300 flex flex-col items-center text-center">
                      <div className="w-16 h-16 bg-[#2d7a7c] rounded-full flex items-center justify-center mb-4 shadow-md">
                        <svg className="w-8 h-8 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                        </svg>
                      </div>
                      <h4 className="text-[#2d5a5d] mb-2">Factual Information</h4>
                      <p className="text-xs text-gray-600 mb-4">사실 정보 찾기</p>
                      <button className="w-full bg-[#3b5998] text-white py-2.5 px-4 rounded-lg hover:bg-[#2d4373] transition-colors">
                        훈련 시작
                      </button>
                    </div>

                    <div className="bg-gradient-to-br from-gray-100 to-gray-200 rounded-2xl p-6 shadow-md hover:shadow-xl transition-all duration-300 flex flex-col items-center text-center">
                      <div className="w-16 h-16 bg-[#2d7a7c] rounded-full flex items-center justify-center mb-4 shadow-md">
                        <svg className="w-8 h-8 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253" />
                        </svg>
                      </div>
                      <h4 className="text-[#2d5a5d] mb-2">Inference Questions</h4>
                      <p className="text-xs text-gray-600 mb-4">내용 추론</p>
                      <button className="w-full bg-[#3b5998] text-white py-2.5 px-4 rounded-lg hover:bg-[#2d4373] transition-colors">
                        훈��� 시작
                      </button>
                    </div>

                    <div className="bg-gradient-to-br from-gray-100 to-gray-200 rounded-2xl p-6 shadow-md hover:shadow-xl transition-all duration-300 flex flex-col items-center text-center">
                      <div className="w-16 h-16 bg-[#2d7a7c] rounded-full flex items-center justify-center mb-4 shadow-md">
                        <svg className="w-8 h-8 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                        </svg>
                      </div>
                      <h4 className="text-[#2d5a5d] mb-2">Summary Questions</h4>
                      <p className="text-xs text-gray-600 mb-4">전체 내용을 요약하는 문제입니다.</p>
                      <button className="w-full bg-[#3b5998] text-white py-2.5 px-4 rounded-lg hover:bg-[#2d4373] transition-colors">
                        훈련 시작
                      </button>
                    </div>
                  </div>
                </div>
              )}

              {activeSkill === 'Listening' && (
                <div>
                  <h3 className="text-3xl text-[#2d5a5d] mb-4">Listening Question Types</h3>
                  <p className="text-gray-700 mb-6 leading-relaxed">
                    TOEFL Listening 섹션은 강의와 대화를 듣고 이해하는 능력을 평가합니다. 주요 아이디어 파악, 세부 정보 이해, 화자의 의도 파악 등을 테스트합니다.
                  </p>
                  
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
                    <div className="bg-gradient-to-br from-gray-100 to-gray-200 rounded-2xl p-6 shadow-md hover:shadow-xl transition-all duration-300 flex flex-col items-center text-center">
                      <div className="w-16 h-16 bg-[#2d7a7c] rounded-full flex items-center justify-center mb-4 shadow-md">
                        <svg className="w-8 h-8 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 19V6l12-3v13M9 19c0 1.105-1.343 2-3 2s-3-.895-3-2 1.343-2 3-2 3 .895 3 2zm12-3c0 1.105-1.343 2-3 2s-3-.895-3-2 1.343-2 3-2 3 .895 3 2zM9 10l12-3" />
                        </svg>
                      </div>
                      <h4 className="text-[#2d5a5d] mb-2">Main Idea Questions</h4>
                      <p className="text-xs text-gray-600 mb-4">대화나 강의의 주요 아이디어를 파악하는 문제입니다.</p>
                      <button className="w-full bg-[#3b5998] text-white py-2.5 px-4 rounded-lg hover:bg-[#2d4373] transition-colors">
                        훈련 시작
                      </button>
                    </div>

                    <div className="bg-gradient-to-br from-gray-100 to-gray-200 rounded-2xl p-6 shadow-md hover:shadow-xl transition-all duration-300 flex flex-col items-center text-center">
                      <div className="w-16 h-16 bg-[#2d7a7c] rounded-full flex items-center justify-center mb-4 shadow-md">
                        <svg className="w-8 h-8 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
                        </svg>
                      </div>
                      <h4 className="text-[#2d5a5d] mb-2">Detail Questions</h4>
                      <p className="text-xs text-gray-600 mb-4">특정 세부 정보�� 듣고 이해하는 문제입니다.</p>
                      <button className="w-full bg-[#3b5998] text-white py-2.5 px-4 rounded-lg hover:bg-[#2d4373] transition-colors">
                        훈련 시작
                      </button>
                    </div>

                    <div className="bg-gradient-to-br from-gray-100 to-gray-200 rounded-2xl p-6 shadow-md hover:shadow-xl transition-all duration-300 flex flex-col items-center text-center">
                      <div className="w-16 h-16 bg-[#2d7a7c] rounded-full flex items-center justify-center mb-4 shadow-md">
                        <svg className="w-8 h-8 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 10h.01M12 10h.01M16 10h.01M9 16H5a2 2 0 01-2-2V6a2 2 0 012-2h14a2 2 0 012 2v8a2 2 0 01-2 2h-5l-5 5v-5z" />
                        </svg>
                      </div>
                      <h4 className="text-[#2d5a5d] mb-2">Function Questions</h4>
                      <p className="text-xs text-gray-600 mb-4">화자가 말한 내용의 기능을 파악하는 문제입니다.</p>
                      <button className="w-full bg-[#3b5998] text-white py-2.5 px-4 rounded-lg hover:bg-[#2d4373] transition-colors">
                        훈련 시작
                      </button>
                    </div>

                    <div className="bg-gradient-to-br from-gray-100 to-gray-200 rounded-2xl p-6 shadow-md hover:shadow-xl transition-all duration-300 flex flex-col items-center text-center">
                      <div className="w-16 h-16 bg-[#2d7a7c] rounded-full flex items-center justify-center mb-4 shadow-md">
                        <svg className="w-8 h-8 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M14.828 14.828a4 4 0 01-5.656 0M9 10h.01M15 10h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                        </svg>
                      </div>
                      <h4 className="text-[#2d5a5d] mb-2">Attitude Questions</h4>
                      <p className="text-xs text-gray-600 mb-4">화자의 태도나 의견을 파악하는 문제입니다.</p>
                      <button className="w-full bg-[#3b5998] text-white py-2.5 px-4 rounded-lg hover:bg-[#2d4373] transition-colors">
                        훈련 시작
                      </button>
                    </div>
                  </div>
                </div>
              )}

              {activeSkill === 'Speaking' && (
                <div>
                  <h3 className="text-3xl text-[#2d5a5d] mb-4">Speaking Question Types</h3>
                  <p className="text-gray-700 mb-6 leading-relaxed">
                    TOEFL Speaking 섹션은 영어로 효과적으로 말하는 능력을 평가합니다. ��립형과 통합형 과제를 통해 다양한 주제에 대해 명확하게 의사를 전달하는 능력을 테스트합니다.
                  </p>
                  
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
                    <div className="bg-gradient-to-br from-gray-100 to-gray-200 rounded-2xl p-6 shadow-md hover:shadow-xl transition-all duration-300 flex flex-col items-center text-center">
                      <div className="w-16 h-16 bg-[#2d7a7c] rounded-full flex items-center justify-center mb-4 shadow-md">
                        <svg className="w-8 h-8 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
                        </svg>
                      </div>
                      <h4 className="text-[#2d5a5d] mb-2">Independent Task</h4>
                      <p className="text-xs text-gray-600 mb-4">개인적인 경험이나 의견을 바탕으로 답변하는 문제입니다.</p>
                      <button className="w-full bg-[#3b5998] text-white py-2.5 px-4 rounded-lg hover:bg-[#2d4373] transition-colors">
                        훈련 시작
                      </button>
                    </div>

                    <div className="bg-gradient-to-br from-gray-100 to-gray-200 rounded-2xl p-6 shadow-md hover:shadow-xl transition-all duration-300 flex flex-col items-center text-center">
                      <div className="w-16 h-16 bg-[#2d7a7c] rounded-full flex items-center justify-center mb-4 shadow-md">
                        <svg className="w-8 h-8 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 11a7 7 0 01-7 7m0 0a7 7 0 01-7-7m7 7v4m0 0H8m4 0h4m-4-8a3 3 0 01-3-3V5a3 3 0 116 0v6a3 3 0 01-3 3z" />
                        </svg>
                      </div>
                      <h4 className="text-[#2d5a5d] mb-2">Integrated Task</h4>
                      <p className="text-xs text-gray-600 mb-4">읽기와 듣기 자료를 통합하여 답변하는 ��제입니다.</p>
                      <button className="w-full bg-[#3b5998] text-white py-2.5 px-4 rounded-lg hover:bg-[#2d4373] transition-colors">
                        훈련 시작
                      </button>
                    </div>

                    <div className="bg-gradient-to-br from-gray-100 to-gray-200 rounded-2xl p-6 shadow-md hover:shadow-xl transition-all duration-300 flex flex-col items-center text-center">
                      <div className="w-16 h-16 bg-[#2d7a7c] rounded-full flex items-center justify-center mb-4 shadow-md">
                        <svg className="w-8 h-8 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4" />
                        </svg>
                      </div>
                      <h4 className="text-[#2d5a5d] mb-2">Campus Situation</h4>
                      <p className="text-xs text-gray-600 mb-4">캠퍼스 상황에 대한 대화를 듣고 요약하는 문제입니다.</p>
                      <button className="w-full bg-[#3b5998] text-white py-2.5 px-4 rounded-lg hover:bg-[#2d4373] transition-colors">
                        훈련 시작
                      </button>
                    </div>

                    <div className="bg-gradient-to-br from-gray-100 to-gray-200 rounded-2xl p-6 shadow-md hover:shadow-xl transition-all duration-300 flex flex-col items-center text-center">
                      <div className="w-16 h-16 bg-[#2d7a7c] rounded-full flex items-center justify-center mb-4 shadow-md">
                        <svg className="w-8 h-8 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253" />
                        </svg>
                      </div>
                      <h4 className="text-[#2d5a5d] mb-2">Academic Course</h4>
                      <p className="text-xs text-gray-600 mb-4">학술 강의를 듣고 요약하는 문제입니다.</p>
                      <button className="w-full bg-[#3b5998] text-white py-2.5 px-4 rounded-lg hover:bg-[#2d4373] transition-colors">
                        훈련 시작
                      </button>
                    </div>
                  </div>
                </div>
              )}

              {activeSkill === 'Writing' && (
                <div>
                  <h3 className="text-3xl text-[#2d5a5d] mb-4">Writing Question Types</h3>
                  <p className="text-gray-700 mb-6 leading-relaxed">
                    TOEFL Writing 섹션은 학술적 글쓰기 능력을 평가합니다. 통합형 쓰기와 독립형 쓰기를 통해 정보를 종합하고 논리적으로 표현하는 능력을 테스트합니다.
                  </p>
                  
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
                    <div className="bg-gradient-to-br from-gray-100 to-gray-200 rounded-2xl p-6 shadow-md hover:shadow-xl transition-all duration-300 flex flex-col items-center text-center">
                      <div className="w-16 h-16 bg-[#2d7a7c] rounded-full flex items-center justify-center mb-4 shadow-md">
                        <svg className="w-8 h-8 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                        </svg>
                      </div>
                      <h4 className="text-[#2d5a5d] mb-2">Integrated Writing Task</h4>
                      <p className="text-xs text-gray-600 mb-4">읽기 자료와 강의를 듣고 요약 및 비교하는 ��세이를 작성합니다.</p>
                      <button className="w-full bg-[#3b5998] text-white py-2.5 px-4 rounded-lg hover:bg-[#2d4373] transition-colors">
                        훈련 시작
                      </button>
                    </div>

                    <div className="bg-gradient-to-br from-gray-100 to-gray-200 rounded-2xl p-6 shadow-md hover:shadow-xl transition-all duration-300 flex flex-col items-center text-center">
                      <div className="w-16 h-16 bg-[#2d7a7c] rounded-full flex items-center justify-center mb-4 shadow-md">
                        <svg className="w-8 h-8 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
                        </svg>
                      </div>
                      <h4 className="text-[#2d5a5d] mb-2">Independent Writing Task</h4>
                      <p className="text-xs text-gray-600 mb-4">주어진 주제에 대한 자신의 의견을 논리적으로 전���하는 에세이를 작성합니다.</p>
                      <button className="w-full bg-[#3b5998] text-white py-2.5 px-4 rounded-lg hover:bg-[#2d4373] transition-colors">
                        훈련 시작
                      </button>
                    </div>

                    <div className="bg-gradient-to-br from-gray-100 to-gray-200 rounded-2xl p-6 shadow-md hover:shadow-xl transition-all duration-300 flex flex-col items-center text-center">
                      <div className="w-16 h-16 bg-[#2d7a7c] rounded-full flex items-center justify-center mb-4 shadow-md">
                        <svg className="w-8 h-8 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 5a1 1 0 011-1h14a1 1 0 011 1v2a1 1 0 01-1 1H5a1 1 0 01-1-1V5zM4 13a1 1 0 011-1h6a1 1 0 011 1v6a1 1 0 01-1 1H5a1 1 0 01-1-1v-6zM16 13a1 1 0 011-1h2a1 1 0 011 1v6a1 1 0 01-1 1h-2a1 1 0 01-1-1v-6z" />
                        </svg>
                      </div>
                      <h4 className="text-[#2d5a5d] mb-2">Organization & Development</h4>
                      <p className="text-xs text-gray-600 mb-4">논리적인 구조와 충분한 내용 전개가 평가됩니다.</p>
                      <button className="w-full bg-[#3b5998] text-white py-2.5 px-4 rounded-lg hover:bg-[#2d4373] transition-colors">
                        훈련 시작
                      </button>
                    </div>

                    <div className="bg-gradient-to-br from-gray-100 to-gray-200 rounded-2xl p-6 shadow-md hover:shadow-xl transition-all duration-300 flex flex-col items-center text-center">
                      <div className="w-16 h-16 bg-[#2d7a7c] rounded-full flex items-center justify-center mb-4 shadow-md">
                        <svg className="w-8 h-8 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 8h10M7 12h4m1 8l-4-4H5a2 2 0 01-2-2V6a2 2 0 012-2h14a2 2 0 012 2v8a2 2 0 01-2 2h-3l-4 4z" />
                        </svg>
                      </div>
                      <h4 className="text-[#2d5a5d] mb-2">Language Use</h4>
                      <p className="text-xs text-gray-600 mb-4">어휘 사용, 문법, ���현의 정확성이 평가됩니다.</p>
                      <button className="w-full bg-[#3b5998] text-white py-2.5 px-4 rounded-lg hover:bg-[#2d4373] transition-colors">
                        훈련 시작
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {!showLoginForm && activeTab === 'TPO' && (
        <Suspense fallback={<div className="min-h-screen bg-white flex items-center justify-center text-gray-400">Loading TPO...</div>}>
        <TPOPage
          isMobile={isMobile}
          isLoading={isLoadingData && tpoTests.length === 0}
          activeTestSetRange={activeTestSetRange}
          setActiveTestSetRange={setActiveTestSetRange}
          tpoTests={tpoTests}
          isContentLocked={isContentLocked}
          setActiveTab={setActiveTab}
          setCurrentTest={setCurrentTest}
          setTestBankType={setTestBankType}
          setShowListeningIntro={(v: any) => { if (v) { clearReviewContext(); setIsReviewMode(false); setActiveListeningM1Screen('intro'); } }}
          setShowReadingIntro={(v: boolean) => { if (v) { clearReviewContext(); setIsReviewMode(false); } setShowReadingIntro(v); }}
          setShowWritingIntro={(v: any) => { if (v) { clearReviewContext(); setIsReviewMode(false); setActiveWritingScreen('intro'); } }}
          setShowSpeakingIntro={(v: any) => { if (v) { clearReviewContext(); setIsReviewMode(false); setActiveSpeakingScreen('intro'); } }}
          setShowToeflTest={setShowToeflTest}
          onStartTest={(number: number, section: string) => launchSection(number, section, 'tpo', 'start')}
          onReviewTest={(number, section) => launchSection(number, section, 'tpo', 'review')}
          TPOCard={TPOCard}
          TestCard={TestCard}
          advertisements={advertisements}
          testResults={testResults}
        />
        </Suspense>
      )}

      {!showLoginForm && activeTab === 'Test' && (
        <Suspense fallback={<div className="min-h-screen bg-white flex items-center justify-center text-gray-400">Loading Test...</div>}>
        <TestPage
          isMobile={isMobile}
          isLoading={isLoadingData && testTests.length === 0}
          activeTestSetRange={activeTestSetRange}
          setActiveTestSetRange={setActiveTestSetRange}
          testTests={testTests}
          isContentLocked={isContentLocked}
          setActiveTab={setActiveTab}
          setCurrentTest={setCurrentTest}
          setTestBankType={setTestBankType}
          setShowListeningIntro={(v: any) => { if (v) { clearReviewContext(); setIsReviewMode(false); setActiveListeningM1Screen('intro'); } }}
          setShowReadingIntro={(v: boolean) => { if (v) { clearReviewContext(); setIsReviewMode(false); } setShowReadingIntro(v); }}
          setShowWritingIntro={(v: any) => { if (v) { clearReviewContext(); setIsReviewMode(false); setActiveWritingScreen('intro'); } }}
          setShowSpeakingIntro={(v: any) => { if (v) { clearReviewContext(); setIsReviewMode(false); setActiveSpeakingScreen('intro'); } }}
          setShowToeflTest={setShowToeflTest}
          onStartTest={(number: number, section: string) => launchSection(number, section, 'test', 'start')}
          onReviewTest={(number, section) => launchSection(number, section, 'test', 'review')}
          TestCard={TestCard}
          advertisements={advertisements}
          testResults={testResults}
        />
        </Suspense>
      )}

      {activeTab === 'Training' && (
        <Suspense fallback={<div className="p-6 text-center text-gray-500">Loading training...</div>}>
          <TrainingSection
            uploadedFiles={[]}
            onStartTest={(testInfo) => {
              testStartTimeRef.current = Date.now(); // 트레이닝 시작 시간 기록
              console.log('Training started:', testInfo?.title);
            }}
            setActiveTab={handleTabChange}
            lmsContents={lmsContents}
            tpoTests={[...tpoTests, ...testTests]}
            advertisements={advertisements}
            onSaveResult={handleAddTrainingResult}
            savedConfig={trainingConfig}
            onSaveConfig={setTrainingConfig}
            practiceResults={trainingResults}
          />
        </Suspense>
      )}

      {activeTab === 'History' && (
        <Suspense fallback={<div className="p-6 text-center text-gray-500">Loading history...</div>}>
          <HistorySection
            themeColor="#005f61"
            results={testResults}
            tpoTests={[...tpoTests, ...testTests, ...trainingTests]}
            onRetryWrongAnswers={(result) => {
              handleRetryWrongAnswers(result);
            }}
            pendingReviewResult={pendingReviewResult}
            onClearPendingReview={() => setPendingReviewResult(null)}
            onRestartTest={(result, startFresh) => {
              console.log(`Restart test: ${result.testName}, startFresh: ${startFresh}`);

              // Parse test number and section from result
              if (result.type === 'Training') {
                const subject = result.category || 'Reading';

                if (startFresh) {
                  // Reading 은 TPO 번호를 붙인 test_progress_reading_tpo_1 형태로
                  // 저장되므로 prefix 로 스캔해서 지운다. 정확 매치만 지우면
                  // "처음부터" 후에도 옛 진행상태가 남아 저장 위치로 복원됨.
                  const prefixes = [
                    'test_progress_reading',
                    'test_progress_listening_m1',
                    'test_progress_listening_m2',
                    'test_progress_writing',
                    'test_progress_speaking',
                  ];
                  const toRemove: string[] = [];
                  for (let i = 0; i < localStorage.length; i++) {
                    const k = localStorage.key(i);
                    if (!k) continue;
                    if (prefixes.some((p) => k === p || k.startsWith(p + '_'))) {
                      toRemove.push(k);
                    }
                  }
                  toRemove.forEach((k) => localStorage.removeItem(k));
                }

                handleTabChange('Training');
                const trainingRoutes: Record<string, string> = {
                  Reading: '/specialized-training/reading',
                  Listening: '/specialized-training/listening',
                  Writing: '/specialized-training/writing',
                  Speaking: '/specialized-training/speaking'
                };
                navigate(trainingRoutes[subject] || '/specialized-training');
                toast.success(startFresh ? '트레이닝을 처음부터 다시 시작합니다!' : '트레이닝으로 이동합니다!');
                return;
              }

              const tpoMatch = result.testName.match(/TPO\s+(\d+)/i);
              const testMatch = result.testName.match(/Test\s+(\d+)/i);
              const tpoNumber = result.testNumber ?? (tpoMatch ? parseInt(tpoMatch[1]) : testMatch ? parseInt(testMatch[1]) : null);

              if (!tpoNumber) {
                console.error('Could not parse test number from:', result.testName);
                toast.error('테스트 번호를 찾을 수 없습니다.');
                return;
              }

              const section = result.category || 'Reading';
              const testType = result.type === 'TPO' ? 'tpo' : 'test';

              // Clear progress if starting fresh
              if (startFresh) {
                localStorage.removeItem('test_progress_reading');
                localStorage.removeItem('test_progress_listening_m1');
                localStorage.removeItem('test_progress_listening_m2');
                localStorage.removeItem('test_progress_writing');
                localStorage.removeItem('test_progress_speaking');
              }

              // Set current test and navigate to the appropriate section
              setCurrentTest({ tpoNumber, section });
              setTestBankType(testType);

              // Navigate to the appropriate screen based on section
              if (section === 'Reading') {
                setShowReadingIntro(true);
              } else if (section === 'Listening') {
                setActiveListeningM1Screen('intro');
              } else if (section === 'Writing') {
                setActiveWritingScreen('intro');
              } else if (section === 'Speaking') {
                setActiveSpeakingScreen('intro');
              }

              // Switch to Test tab to show the test
              handleTabChange(result.type === 'TPO' ? 'TPO' : 'Test');

              toast.success(startFresh ? '처음부터 새로 시작합니다!' : '저장된 위치에서 계속 진행합니다!');
            }}
            onViewDetail={() => {
              // Logic to view detail
            }}
            shareConfig={shareConfig}
            onShareConfigChange={setShareConfig}
            studentName={loggedInUserName || 'Student'}
            advertisements={advertisements}
            isLoggedIn={isLoggedIn}
            onRequestLogin={() => {
              setShowLoginForm(true);
              setLoginFormKey(prev => prev + 1);
            }}
            onDeleteResult={(resultId) => {
              setTestResults(prev => prev.filter(r => r.id !== resultId));
              toast.success('기록이 삭제되었습니다.');
            }}
            isAdmin={isPasswordCorrect}
          />
        </Suspense>
      )}

      {activeTab === 'Board' && (
        <Suspense fallback={<div className="p-6 text-center text-gray-500">Loading board...</div>}>
          <BoardSection
            themeColor="#005f61"
            isAdmin={isPasswordCorrect}
            isLoggedIn={isLoggedIn}
            studentName={loggedInUserName || undefined}
            onRequestLogin={() => {
              setShowLoginForm(true);
              setLoginFormKey(prev => prev + 1);
            }}
          />
        </Suspense>
      )}

      {activeTab === 'TOEFL Prep' && (
        <Suspense fallback={<div className="p-6 text-center text-gray-500">Loading admin...</div>}>
          <LMSSection
            contents={lmsContents}
            onAddContent={handleAddLMSContent}
            onUpdateContent={handleUpdateLMSContent}
            onDeleteContent={handleDeleteLMSContent}
            tpoTests={[...tpoTests, ...testTests, ...trainingTests]}
            onAddTest={handleAddTest}
            onUpdateTest={handleUpdateTest}
            onDeleteTest={handleDeleteTest}
            vocabularyWords={vocabularyWords}
            vocabularyDays={vocabularyDays}
            onAddWord={handleAddWord}
            onUpdateWord={handleUpdateWord}
            onDeleteWord={handleDeleteWord}
            onAddDay={handleAddDay}
            onUpdateDay={handleUpdateDay}
            onDeleteDay={handleDeleteDay}
            students={students}
            onAddStudent={handleAddStudent}
            onUpdateStudent={handleUpdateStudent}
            onDeleteStudent={handleDeleteStudent}
            vocabularyScores={vocabularyScores}
            onAddVocabularyScore={handleAddVocabularyScore}
            onUpdateVocabularyScore={handleUpdateVocabularyScore}
            onDeleteVocabularyScore={handleDeleteVocabularyScore}
            shareConfig={shareConfig}
            onShareConfigChange={setShareConfig}
          />
        </Suspense>
      )}

      {/* Bottom Navigation - Mobile */}
      {isMobile && !isInQuestionMode && (
        <div className="fixed bottom-0 left-0 right-0 bg-white border-t border-gray-200 z-50 shadow-lg">
          <div className="grid grid-cols-5 h-16">
            <button
              onClick={() => handleTabChange('TPO')}
              className={`flex flex-col items-center justify-center gap-0.5 transition-all ${
                activeTab === 'TPO' 
                  ? 'text-[#005f61]' 
                  : 'text-gray-500'
              }`}
            >
              <BookOpen className={`w-5 h-5 ${activeTab === 'TPO' ? 'text-[#005f61]' : 'text-gray-500'}`} />
              <span className="text-[10px] font-medium">TPO</span>
            </button>

            <button
              onClick={() => handleTabChange('Test')}
              className={`flex flex-col items-center justify-center gap-0.5 transition-all ${
                activeTab === 'Test' 
                  ? 'text-[#005f61]' 
                  : 'text-gray-500'
              }`}
            >
              <ClipboardCheck className={`w-5 h-5 ${activeTab === 'Test' ? 'text-[#005f61]' : 'text-gray-500'}`} />
              <span className="text-[10px] font-medium">Test</span>
            </button>

            <button
              onClick={() => handleTabChange('Question Types')}
              className={`flex flex-col items-center justify-center gap-0.5 transition-all ${
                activeTab === 'Question Types' 
                  ? 'text-[#005f61]' 
                  : 'text-gray-500'
              }`}
            >
              <LayoutGrid className={`w-5 h-5 ${activeTab === 'Question Types' ? 'text-[#005f61]' : 'text-gray-500'}`} />
              <span className="text-[10px] font-medium">Types</span>
            </button>

            <button
              onClick={() => handleTabChange('Training')}
              className={`flex flex-col items-center justify-center gap-0.5 transition-all ${
                activeTab === 'Training'
                  ? 'text-[#005f61]'
                  : 'text-gray-500'
              }`}
            >
              <GraduationCap className={`w-5 h-5 ${activeTab === 'Training' ? 'text-[#005f61]' : 'text-gray-500'}`} />
              <span className="text-[10px] font-medium">Train</span>
            </button>

            <button
              onClick={() => handleTabChange('History')}
              className={`flex flex-col items-center justify-center gap-0.5 transition-all ${
                activeTab === 'History' 
                  ? 'text-[#005f61]' 
                  : 'text-gray-500'
              }`}
            >
              <Clock className={`w-5 h-5 ${activeTab === 'History' ? 'text-[#005f61]' : 'text-gray-500'}`} />
              <span className="text-[10px] font-medium">History</span>
            </button>
          </div>
        </div>
      )}

      {/* Password Modal for TOEFL Prep */}
      {showPasswordModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-[9999] p-4">
          <div className="bg-white rounded-lg shadow-xl max-w-md w-full p-6">
            <h2 className="text-2xl font-bold text-[#2d5a5d] mb-4">TOEFL Prep 접근</h2>
            <p className="text-gray-600 mb-6">관리자 비밀번호를 입력해주세요.</p>
            <input
              type="password"
              value={passwordInput}
              onChange={(e) => setPasswordInput(e.target.value)}
              onKeyPress={(e) => e.key === 'Enter' && handlePasswordSubmit()}
              placeholder="비밀번호 입력"
              className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#2d7a7c] mb-4"
              autoFocus
            />
            <div className="flex gap-3">
              <Button
                onClick={() => {
                  setShowPasswordModal(false);
                  setPasswordInput('');
                }}
                className="flex-1 bg-gray-200 text-gray-700 hover:bg-gray-300"
              >
                취소
              </Button>
              <Button
                onClick={handlePasswordSubmit}
                className="flex-1 bg-[#2d7a7c] text-white hover:bg-[#1e6b73]"
              >
                확인
              </Button>
            </div>
          </div>
        </div>
      )}

      <Toaster />
    </div>
  );
}

// Wrap AppContent with HashRouter (Electron file:// protocol compatible)
// Force rebuild - cache fix
export default function App() {
  return (
    <HashRouter>
      <AppContent />
    </HashRouter>
  );
}
