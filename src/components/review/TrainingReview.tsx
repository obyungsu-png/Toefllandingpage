/** 전문훈련의 복습 모드 — 고른 문제들을 TPO 복습과 같은 화면(TpoReview)에서 푼다. */
import { useCallback, useMemo, useRef } from 'react';
import type { TPOQuestion, TPOTest } from '../ContentManagement';
import { solvedKey, type TrainingQuestion } from '../bank/bankTraining';
import type { TrainingLog, TrainingOutcome } from '../../utils/trainingLog';
import { isOpen, rightCount, type Rec, type ReviewItem, type SectionName } from './reviewModel';
import { TpoReview } from './TpoReview';

interface Props {
  section: SectionName;
  typeName: string;
  difficulty: string;
  questions: TPOQuestion[];
  log: TrainingLog;
  onSolved?: (solved: [key: string, outcome: TrainingOutcome][]) => void;
  onExit: () => void;
}

/** 답하지 않고 정답만 본 문제는 푼 것으로 남기지 않는다 */
const answered = (it: ReviewItem, r: Rec) => isOpen(it) || r.pick != null || !!r.slots?.length || Object.values(r.blanks || {}).some(v => v.trim());

export function TrainingReview({ section, typeName, difficulty, questions, log, onSolved, onExit }: Props) {
  // 문항 열쇠를 문제 내용으로 만들어 두면 다음에 같은 문제가 나왔을 때 필기가 이어진다
  const test = useMemo(() => ({
    testNumber: 0, testType: 'Training',
    sections: [{
      sectionType: section,
      questions: questions.map((q: TrainingQuestion) => ({ ...q, id: solvedKey(q), questionType: typeName, words: q.sourceWords || q.words })),
    }],
  }) as unknown as TPOTest, [section, typeName, questions]);
  const scopes = useMemo(() => [...new Set(questions.map((q: TrainingQuestion) => q.noteScope || (q.id?.startsWith('qbank:') ? q.id.split('#')[0] : '')).filter(Boolean))], [questions]);

  // 지금 푼 것이 '지난번'으로 바뀌어 보이지 않게 시작할 때의 기록을 쓴다
  const before = useRef(log).current;
  const past = (it: ReviewItem) => {
    const entry = before[it.q.id];
    return entry ? `${entry[0] + 1}번째${[' · 지난번 틀림', ' · 지난번 맞음', ''][entry[1]]}` : '';
  };

  // 한 문제는 이번 훈련에서 처음 답한 결과만 남긴다
  const saved = useRef(new Set<string>());
  const report = useRef(onSolved); report.current = onSolved;
  const onItemDone = useCallback((it: ReviewItem, r: Rec) => {
    if (saved.current.has(it.key)) return;
    saved.current.add(it.key);
    if (!answered(it, r)) return;
    const n = isOpen(it) ? null : rightCount(it, r);
    report.current?.([[it.q.id, n == null ? 2 : n === it.count ? 1 : 0]]);
  }, []);

  return <TpoReview test={test} title={`${typeName} · ${difficulty}`} bank="training" initialSection={section} onExit={onExit} training={{ scopes, past, onItemDone }} />;
}
