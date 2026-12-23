import { useEffect, useRef, useState } from 'react';
import { VolumeControl } from './VolumeControl';
import { MobileSectionHeader } from './MobileSectionHeader';
import { speakWithBritishFemaleVoice } from '../utils/tts';
import { createCachedAudioSync } from '../utils/mediaCache';

interface SpeakingInterviewIntroProps {
  onNext: () => void;
  onHome?: () => void;
  onVolumeClick?: () => void;
  imageUrl?: string;      // CMS intro image (overrides hardcoded researcher)
  introAudioUrl?: string; // CMS intro audio (replaces TTS)
  introText?: string;     // CMS intro text (shown above image; falls back to questionText)
  questionText?: string;  // CMS heading text
  isReviewMode?: boolean;
}

export function SpeakingInterviewIntro({
  onNext,
  onHome,
  imageUrl,
  introAudioUrl,
  introText,
  questionText,
  isReviewMode = false,
}: SpeakingInterviewIntroProps) {
  const [showVolumeControl, setShowVolumeControl] = useState(false);
  const [isAudioPlaying, setIsAudioPlaying] = useState(false);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const stopTtsRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    // ── Real audio from CMS ──────────────────────────────────────────────────
    if (introAudioUrl) {
      const audio = createCachedAudioSync(introAudioUrl);
      audioRef.current = audio;

      audio.onplay  = () => setIsAudioPlaying(true);
      audio.onended = () => {
        setIsAudioPlaying(false);
        if (!isReviewMode) setTimeout(() => onNext(), 500);
      };
      audio.onerror = () => { setIsAudioPlaying(false); if (!isReviewMode) onNext(); };

      const t = setTimeout(() => audio.play().catch(() => { if (!isReviewMode) onNext(); }), 500);
      return () => {
        clearTimeout(t);
        audio.pause();
        audio.src = '';
      };
    }

    // ── TTS fallback ─────────────────────────────────────────────────────────
    const textToRead = introText || questionText ||
      `You have volunteered for a research study at your university about exercise programs. You will have a short online interview with a researcher. The researcher will ask you some questions.`;

    const stop = speakWithBritishFemaleVoice({
      text: textToRead,
      onstart: () => setIsAudioPlaying(true),
      onend: () => {
        setIsAudioPlaying(false);
        if (!isReviewMode) setTimeout(() => onNext(), 500);
      },
    });
    stopTtsRef.current = stop;
    return stop;
  }, []); // eslint-disable-line react-hooks/exhaustive-deps -- play once on mount

  const displayText = introText || questionText ||
    'You have volunteered for a research study at your university about exercise programs. You will have a short online interview with a researcher. The researcher will ask you some questions.';

  return (
    <div className="fixed inset-0 bg-white z-50 flex flex-col">
      <MobileSectionHeader
        sectionLabel="Speaking"
        onBack={onHome}
        onNext={() => { audioRef.current?.pause(); stopTtsRef.current?.(); onNext(); }}
        showNext
        showVolume={true}
        onVolumeClick={() => setShowVolumeControl(true)}
      />
      <div className="hidden md:block">
      {/* Header */}
      <div className="bg-[#1e6b73] h-14 flex items-center justify-between px-8 shadow-lg">
        <div
          className="text-white text-base md:text-2xl font-['Inter',_sans-serif] font-bold tracking-wide cursor-pointer hover:opacity-80 transition-opacity flex items-center gap-1.5"
          onClick={onHome}
         title="홈으로 이동" role="button" aria-label="홈으로 이동"><svg className="w-4 h-4 md:w-5 md:h-5 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M3 11.5L12 4l9 7.5"/><path d="M5.5 10.5V20h13v-9.5"/><path d="M10 20v-5.5h4V20"/></svg><span>*toefl ibt</span></div>
        <div className="flex items-center gap-1.5 md:gap-3">
          <button
            className="flex items-center gap-3 bg-[#0A6068] border-2 border-[#0A6068] rounded-lg px-5 py-2 hover:bg-[#084d52] transition-colors"
            onClick={() => setShowVolumeControl(true)}
          >
            <span className="text-white font-['Inter',_sans-serif] font-semibold text-xs md:text-base">Volume</span>
            <svg className="w-5 h-5" viewBox="0 0 24 24" fill="white">
              <path d="M3 9v6h4l5 5V4L7 9H3zm13.5 3c0-1.77-1.02-3.29-2.5-4.03v8.05c1.48-.73 2.5-2.25 2.5-4.02zM14 3.23v2.06c2.89.86 5 3.54 5 6.71s-2.11 5.85-5 6.71v2.06c4.01-.91 7-4.49 7-8.77s-2.99-7.86-7-8.77z"/>
            </svg>
          </button>
          <button
            onClick={() => {
              audioRef.current?.pause();
              stopTtsRef.current?.();
              onNext();
            }}
            className="flex items-center gap-1 md:gap-2 bg-white border-2 border-[#0A6068] rounded-lg px-2.5 py-1.5 md:px-5 md:py-2 hover:bg-gray-100 transition-colors"
          >
            <span className="text-[#0A6068] font-['Inter',_sans-serif] font-semibold text-xs md:text-base">Next</span>
            <svg className="w-4 h-4" viewBox="0 0 24 24" fill="#0A6068">
              <path d="M8.59 16.59L10 18l6-6-6-6-1.41 1.41L13.17 12z"/>
            </svg>
          </button>
        </div>
      </div>

      {/* Tab */}
      <div className="bg-white border-b border-gray-300">
        <div className="px-8 py-3">
          <div className="flex gap-8">
            <div className="text-gray-700 font-['Inter',_sans-serif] font-bold border-b-2 border-[#1e6b73] pb-2">
              Speaking
            </div>
          </div>
        </div>
      </div>
      </div>

      {/* Main Content */}
      <div className="flex-1 flex flex-col items-center justify-start bg-white p-4 md:p-12 pt-4 md:pt-16 overflow-auto">
        <div className="max-w-4xl w-full">
          <p className="text-sm md:text-2xl text-gray-900 mb-4 md:mb-12 leading-snug md:leading-relaxed text-center whitespace-pre-wrap">
            {displayText}
          </p>

          <div className="flex justify-center">
            <div className="w-[260px] h-[260px] md:w-[300px] md:h-[300px] lg:w-[380px] lg:h-[380px] rounded-lg overflow-hidden border border-gray-300 bg-gray-50 flex items-center justify-center flex-shrink-0">
              {imageUrl ? (
                <img src={imageUrl} alt="Interviewer" className="w-full h-full object-cover"
                  onError={(e) => { (e.currentTarget as HTMLImageElement).style.display='none'; }} />
              ) : (
                <svg className="w-24 h-24 text-gray-300" viewBox="0 0 24 24" fill="currentColor">
                  <path d="M12 12c2.7 0 4.8-2.1 4.8-4.8S14.7 2.4 12 2.4 7.2 4.5 7.2 7.2 9.3 12 12 12zm0 2.4c-3.2 0-9.6 1.6-9.6 4.8v2.4h19.2v-2.4c0-3.2-6.4-4.8-9.6-4.8z"/>
                </svg>
              )}
            </div>
          </div>
        </div>
      </div>

      {showVolumeControl && (
        <VolumeControl onClose={() => setShowVolumeControl(false)} />
      )}
    </div>
  );
}
