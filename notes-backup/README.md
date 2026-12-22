# 해설 · 분석 · 단어 · 전문해석 백업

문제은행(qbank) 세트용으로 직접 쓴 메모 파일입니다. 일부는 아직 사이트 DB(`review-notes:<세트 id>`)에 저장되지 않았습니다.
저장할 때: `node putbatch.cjs bank_bNN` (scratchpad의 원래 폴더 구조에서 실행. 세트마다 기존 내용과 합쳐 저장하므로 다시 돌려도 안전).

- notes/   : 쓴 메모 (bank_bNN.partK.txt, reuse 파일, tpo_N 파일)
- issues/  : 쓰다가 발견한 문제·정답 의심 목록
- sheets/  : putbatch 가 쓰는 세트 목록(meta)
