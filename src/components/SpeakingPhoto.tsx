import { ImageWithFallback } from './figma/ImageWithFallback';

interface SpeakingPhotoProps {
  src?: string;
  alt: string;
}

/** 따라 말하기 그림. 가로는 모든 그림이 같고(휴대폰 260, 태블릿 300, PC 380 — 리스닝 문제 사진과 같은 크기) 세로만 그림 비율을 따라가 잘리거나 여백이 생기지 않는다. */
export function SpeakingPhoto({ src, alt }: SpeakingPhotoProps) {
  return (
    <div className={`w-[260px] md:w-[300px] lg:w-[380px] ${src ? '' : 'h-[260px] md:h-[300px] lg:h-[380px]'} rounded-lg overflow-hidden border border-gray-300 bg-gray-50 flex-shrink-0`}>
      {src && <ImageWithFallback src={src} alt={alt} loading="eager" className="block w-full h-auto" />}
    </div>
  );
}
