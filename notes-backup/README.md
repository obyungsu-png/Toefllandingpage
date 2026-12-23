# 해설 · 분석 · 단어 · 전문해석 백업

문제은행(qbank) 세트용으로 직접 쓴 메모 파일입니다. 일부는 아직 사이트 DB(`review-notes:<세트 id>`)에 저장되지 않았습니다.
저장할 때: `node putbatch.cjs bank_bNN` (scratchpad의 원래 폴더 구조에서 실행. 세트마다 기존 내용과 합쳐 저장하므로 다시 돌려도 안전).

- notes/   : 쓴 메모 (bank_bNN.partK.txt, reuse 파일, tpo_N 파일)
- issues/  : 쓰다가 발견한 문제·정답 의심 목록
- sheets/  : putbatch 가 쓰는 세트 목록(meta)

## 작업 도구 (tools/)
- sheet.cjs / bsheet.cjs : TPO · 문제은행 세트를 읽어 쓸 문항 목록(sheets/)을 만든다
- export-notes.cjs : 쓴 메모 가운데 DB에 아직 없는 것만 모아 올리기 파일을 만든다
  (main 의 scripts/upload-review-notes.cjs 로 올린다)
- count.cjs / empties.cjs : 진행 상황 세기
경로는 클라우드 작업 폴더 기준이라, 다른 곳에서 쓰려면 앞부분의 경로만 바꾸면 된다.
