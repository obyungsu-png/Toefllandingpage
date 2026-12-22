import { useState, useEffect, useRef } from 'react';
import { VolumeControl, useVolumeControl } from './VolumeControl';
import { ImageWithFallback } from './figma/ImageWithFallback';
import { SpeakingStopOverlay } from './SpeakingStopOverlay';
import { SpeakingResponseTimer } from './SpeakingResponseTimer';
import { useAudioRecorder } from './useAudioRecorder';
import { playBeep } from '../utils/beep';
import { uploadRecording } from '../utils/uploadRecording';
import { MobileSectionHeader } from './MobileSectionHeader';
import { createCachedAudioSync } from '../utils/mediaCache';
import { repeatSeconds, resolveStopDelayMs } from '../utils/speakingTiming';

interface SpeakingQ1RecordProps {
  onNext: () => void;
  onHome: () => void;
  imageUrl?: string; // CMS-managed image URL
  questionText?: string;  // text shown above the image
  responseDelay?: number; // seconds before recording starts (default 3)
  stopDuration?: number;  // seconds for stop overlay (default 2.5)
  duration?: number; // seconds for recording countdown
  audioUrl?: string;
  isReviewMode?: boolean;
  questionNumber?: number;
  totalQuestions?: number;
}

export function SpeakingQ1Record({ onNext, onHome, imageUrl, audioUrl, questionText, responseDelay, stopDuration, duration, isReviewMode = false, questionNumber, totalQuestions }: SpeakingQ1RecordProps) {
  const { isOpen, buttonRef, toggleVolume, closeVolume } = useVolumeControl();
  const questionLabel = `Question ${questionNumber ?? 1} of ${totalQuestions ?? 11}`;
  // CMS 에 적힌 시간이 없으면 문장 길이에 따라 8 · 10 · 12초
  const limit = duration || repeatSeconds(questionText);
  const [timeRemaining, setTimeRemaining] = useState(limit);
  const [isRecording, setIsRecording] = useState(false);
  const [showStopOverlay, setShowStopOverlay] = useState(false);
  // 질문 오디오 재생이 끝났는지 — true 가 되면 RESPONSE TIME 카드가 화면에 등장한다.
  // 오디오가 없는 문제는 처음부터 true (즉시 카드 표시).
  const [audioFinished, setAudioFinished] = useState<boolean>(!audioUrl);
  const recorder = useAudioRecorder();
  const uploadedRef = useRef(false);
  const promptAudioRef = useRef<HTMLAudioElement | null>(null);
  const startedRef = useRef(false); // 자동 녹음 시작을 한 번만 (beep/녹음 중복 방지)
  const onNextRef = useRef(onNext);
  useEffect(() => { onNextRef.current = onNext; }, [onNext]);

  // Play the prompt audio first, THEN wait 0.5s, THEN beep
  useEffect(() => {
    let startTimer: ReturnType<typeof setTimeout>;
    let playTimer: ReturnType<typeof setTimeout>;

    const markFinished = () => setAudioFinished(true);

    const startDelayAndBeep = () => {
      if (startedRef.current) return; // 이미 예약됨 — 중복 호출 무시
      startedRef.current = true;
      // CMS가 responseDelay를 지정하면 500ms를 줄이고, 기본값은 즉시 시작한다.
      const delay = Math.max(0, (responseDelay ?? 0.5) * 1000 - 500);
      startTimer = setTimeout(async () => {
        await playBeep();
        setIsRecording(true);
        recorder.startRecording();
      }, delay);
    };

    if (audioUrl) {
      // 녹음 화면 진입 → 2초 준비 시간 후 질문 오디오 재생.
      // 질문이 재생되는 동안 RESPONSE TIME 카드는 숨긴다 (audioFinished=false).
      // 재생이 끝나면 카드를 표시하고 0.5초 뒤 삐 + 자동 녹음 (Start 모드).
      // Review 모드에선 자동 녹음 대신 수동 Record 버튼으로 시작.
      const audio = createCachedAudioSync(audioUrl);
      promptAudioRef.current = audio;
      audio.onended = () => {
        markFinished();
        if (!isReviewMode) startDelayAndBeep();
      };
      audio.onerror = () => {
        markFinished();
        if (!isReviewMode) startDelayAndBeep();
      };
      playTimer = setTimeout(() => {
        audio.play().catch(() => {
          markFinished();
          if (!isReviewMode) startDelayAndBeep();
        });
      }, isReviewMode ? 500 : 2000);
    } else if (!isReviewMode) {
      // 오디오 없음 — RESPONSE TIME 카드는 이미 보임 (audioFinished=true 초기값).
      // 0.5초 대기 후 삐 → 녹음 시작.
      startDelayAndBeep();
    }

    return () => {
      clearTimeout(startTimer);
      if (playTimer) clearTimeout(playTimer);
      if (promptAudioRef.current) {
        promptAudioRef.current.pause();
        promptAudioRef.current.src = '';
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Review mode only: manual record start on button press
  const handleManualRecord = async () => {
    if (startedRef.current || isRecording) return;
    startedRef.current = true;
    uploadedRef.current = false;
    setShowStopOverlay(false);
    setTimeRemaining(limit);
    await playBeep();
    setIsRecording(true);
    recorder.startRecording();
  };

  // 카운트다운 — interval 은 숫자만 줄이고, 녹음 종료는 effect 본문에서 처리.
  // setState 업데이터 안에서 setTimeout 을 걸면 React 가 업데이터를 재실행·폐기할 때
  // 다음 화면 전환이 유실되거나 중복돼 Stop Speaking 화면에 멈출 수 있다.
  useEffect(() => {
    if (!isRecording) return;
    if (timeRemaining <= 0) {
      setIsRecording(false);
      recorder.stopRecording();
      setShowStopOverlay(true);
      return;
    }
    const timer = setInterval(() => setTimeRemaining(prev => (prev > 0 ? prev - 1 : 0)), 1000);
    return () => clearInterval(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isRecording, timeRemaining]);

  // Stop 오버레이가 뜨면 다음 화면으로. Review 모드는 잠깐 보여준 뒤 숨기고 다시 녹음 가능.
  useEffect(() => {
    if (!showStopOverlay) return;
    if (isReviewMode) {
      const hide = setTimeout(() => { setShowStopOverlay(false); startedRef.current = false; }, 1800);
      return () => clearTimeout(hide);
    }
    const advance = setTimeout(() => onNextRef.current(), resolveStopDelayMs(stopDuration));
    return () => clearTimeout(advance);
  }, [showStopOverlay, isReviewMode, stopDuration]);

  // Upload recording when blob is ready after stop
  useEffect(() => {
    if (showStopOverlay && recorder.audioBlob && !uploadedRef.current) {
      uploadedRef.current = true;
      uploadRecording(recorder.audioBlob, questionNumber ?? 1).catch(() => {});
    }
  }, [showStopOverlay, recorder.audioBlob]);

  return (
    <div className="fixed inset-0 bg-white z-50 flex flex-col">
      <MobileSectionHeader
        sectionLabel="Speaking"
        questionLabel={questionLabel}
        onBack={onHome}
        onNext={onNext}
        showNext={isReviewMode}
        showVolume={true}
        onVolumeClick={toggleVolume}
      />
      <div className="hidden md:block">
      {/* Header */}
      <div className="bg-[#1e6b73] h-14 flex items-center justify-between px-8 shadow-lg">
        <div className="flex items-center">
          <div 
            className="text-white text-base md:text-2xl font-['Inter',_sans-serif] font-bold tracking-wide cursor-pointer hover:opacity-80 transition-opacity flex items-center gap-1.5"
            onClick={onHome}
           title="홈으로 이동" role="button" aria-label="홈으로 이동"><svg className="w-4 h-4 md:w-5 md:h-5 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M3 11.5L12 4l9 7.5"/><path d="M5.5 10.5V20h13v-9.5"/><path d="M10 20v-5.5h4V20"/></svg><span>*toefl ibt</span></div>
        </div>
        
        <div className="flex items-center gap-1.5 md:gap-3">
          <button 
            className="flex items-center gap-1.5 md:gap-3 bg-[#0A6068] border border-white rounded-lg px-2.5 py-1.5 md:px-5 md:py-2 hover:bg-[#084d52] transition-colors"
            ref={buttonRef}
            onClick={toggleVolume}
          >
            <span className="text-white font-['Inter',_sans-serif] font-semibold text-xs md:text-base">Volume</span>
            <svg className="w-5 h-5" viewBox="0 0 24 24" fill="white">
              <path d="M3 9v6h4l5 5V4L7 9H3zm13.5 3c0-1.77-1.02-3.29-2.5-4.03v8.05c1.48-.73 2.5-2.25 2.5-4.02zM14 3.23v2.06c2.89.86 5 3.54 5 6.71s-2.11 5.85-5 6.71v2.06c4.01-.91 7-4.49 7-8.77s-2.99-7.86-7-8.77z"/>
            </svg>
          </button>
          
          {isReviewMode && (
            <button 
              onClick={onNext}
              className="flex items-center gap-1 md:gap-2 bg-white border-2 border-[#0A6068] rounded-lg px-2.5 py-1.5 md:px-5 md:py-2 hover:bg-gray-100 transition-colors"
            >
              <span className="text-[#0A6068] font-['Inter',_sans-serif] font-semibold text-xs md:text-base">Next</span>
              <svg className="w-4 h-4" viewBox="0 0 24 24" fill="#0A6068">
                <path d="M8.59 16.59L10 18l6-6-6-6-1.41 1.41L13.17 12z"/>
              </svg>
            </button>
          )}
        </div>
      </div>

      {/* Navigation tabs */}
      <div className="bg-white border-b border-gray-300">
        <div className="px-8 py-3">
          <div className="flex gap-8">
            <div className="text-gray-700 font-['Inter',_sans-serif] font-bold border-b-2 border-[#1e6b73] pb-2">
              Speaking
            </div>
            <div className="text-gray-500 text-sm font-['Inter',_sans-serif] font-medium self-end pb-2">
              {questionLabel}
            </div>
          </div>
        </div>
      </div>

      </div>
      {/* Main Content */}
      <div className="flex-1 flex flex-col bg-white overflow-y-auto">
        {/* 실제 TOEFL처럼: Start/Review 모두 동일한 고정 안내 문구를 사진 위에 표시.
            따라 말한 문장 자체는 노출하지 않음. */}
        <div className="pt-6 md:pt-8 pb-3 md:pb-6 flex-shrink-0">
          <h1 className="text-lg md:text-2xl font-bold text-gray-900 text-center">Listen and repeat only once.</h1>
        </div>
        <div className="flex justify-center mb-4 md:mb-8 flex-shrink-0">
          <div className="w-80 h-80 md:w-[460px] md:h-[460px] rounded-lg overflow-hidden border border-gray-300 bg-gray-50">
            <ImageWithFallback
              src={imageUrl}
              alt="Speaking scene"
              className="w-full h-full object-cover"
            />
          </div>
        </div>
        
        {/* 질문 오디오 재생 중엔 RESPONSE TIME 카드 숨김 — 재생이 끝나면 등장. */}
        {audioFinished && (
          !isReviewMode ? (
            <div className="flex justify-center">
              <SpeakingResponseTimer timeRemaining={timeRemaining} totalDuration={limit} isRecording={isRecording} />
            </div>
          ) : (
            <div className="flex justify-center">
              <SpeakingResponseTimer
                timeRemaining={timeRemaining}
                totalDuration={limit}
                isRecording={isRecording}
                onRecordClick={!isRecording ? handleManualRecord : undefined}
                recordLabel={uploadedRef.current ? 'Re-record' : 'Record'}
              />
            </div>
          )
        )}
      </div>

      {/* Hidden prompt audio (the voice student listens to) */}
      {audioUrl && <audio ref={promptAudioRef} src={audioUrl} preload="auto" />}

      {/* Volume Control Dropdown */}
      <VolumeControl isOpen={isOpen} onClose={closeVolume} buttonRef={buttonRef} />
      <SpeakingStopOverlay isOpen={showStopOverlay} />
    </div>
  );
}
