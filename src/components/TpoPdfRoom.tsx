/**
 * TpoPdfRoom.tsx — Board → PDF 탭
 * 시험을 고르고 문제지 · 해설지 · 단어 시험지를 PDF로 받는다.
 * 이용 권한은 App 의 TPO 시작 버튼과 같은 검사(requestAccess)를 거친다.
 */
import { useMemo, useState } from 'react';
import { FileText, Loader2, BookOpen, Download } from 'lucide-react';
import type { TPOTest } from './ContentManagement';
import { loadChunk } from '../utils/loadChunk';
import { computeChronoDisplayNumbers, effectiveDay } from '../utils/testLabel';

const SECTIONS = ['Reading', 'Listening', 'Writing', 'Speaking'] as const;
type Section = typeof SECTIONS[number];
const LEVELS = ['ALL', '수능', '토플', '토익'] as const;
type VocabMode = 'question' | 'answer' | 'multiple-choice' | 'multiple-choice-answer';
const VOCAB: { mode: VocabMode; name: string; note: string }[] = [
  { mode: 'question', name: '주관식 문제', note: '영단어를 보고 뜻 쓰기' },
  { mode: 'answer', name: '주관식 정답', note: '영단어와 뜻' },
  { mode: 'multiple-choice', name: '객관식 문제', note: '보기 4개 중 고르기' },
  { mode: 'multiple-choice-answer', name: '객관식 정답', note: '정답 표시' },
];

export interface TpoPdfRoomProps {
  themeColor: string;
  tests: TPOTest[];
  loading: boolean;
  /** 받을 수 있으면 true. 아니면 로그인 · 코드 창을 띄우고 false */
  requestAccess: (testNumber: number) => Promise<boolean>;
}

/** 앱과 같은 규칙으로 영역을 고른다: 대문자 이름이 있으면 그것, 없으면 소문자로 저장된 예전 것 */
function tidy(test: TPOTest): TPOTest {
  const sections = SECTIONS.flatMap(name => {
    const s = test.sections.find(x => x.sectionType === name)
      || test.sections.find(x => String(x.sectionType).toLowerCase() === name.toLowerCase());
    return s?.questions?.length ? [{ ...s, sectionType: name }] : [];
  });
  return { ...test, sections };
}

const chip = (on: boolean) =>
  `min-h-[40px] rounded-lg border px-3.5 py-1.5 text-sm md:text-base font-semibold transition-colors ${on ? 'text-white' : 'border-gray-200 bg-white text-gray-700 hover:bg-gray-50'}`;

export function TpoPdfRoom({ themeColor, tests, loading, requestAccess }: TpoPdfRoomProps) {
  const [month, setMonth] = useState<string | null>(null);
  const [picked, setPicked] = useState<number | null>(null);
  const [withAnswers, setWithAnswers] = useState(false);
  const [level, setLevel] = useState<typeof LEVELS[number]>('ALL');
  const [busy, setBusy] = useState<string | null>(null);

  const list = useMemo(() => {
    const numbers = computeChronoDisplayNumbers(tests, 'TPO');
    return tests
      .filter(t => t.testType === 'TPO' && t.testNumber > 0)
      .map(t => ({
        test: { ...tidy(t), displayNumber: numbers.get(t.testNumber) ?? t.testNumber },
        month: t.year && t.month ? `${t.year}-${String(t.month).padStart(2, '0')}` : '',
        date: t.month ? `${t.month}/${effectiveDay(t) ?? '?'}` : '날짜 없음',
      }))
      .filter(x => x.test.sections.length)
      .sort((a, b) => a.test.displayNumber - b.test.displayNumber);
  }, [tests]);
  const months = useMemo(() => [...new Set(list.map(x => x.month))], [list]);
  const manyYears = new Set(months.filter(Boolean).map(m => m.slice(0, 4))).size > 1;
  const monthName = (m: string) => (m ? `${manyYears ? `${m.slice(0, 4)}년 ` : ''}${Number(m.slice(5))}월` : '날짜 없음');

  const nowMonth = month !== null && months.includes(month) ? month : months[0];
  const shown = list.filter(x => x.month === nowMonth);
  const test = (shown.find(x => x.test.testNumber === picked) || shown[0])?.test;

  const run = async (key: string, job: () => Promise<void>) => {
    if (busy || !test) return;
    setBusy(key);
    try {
      if (await requestAccess(test.testNumber)) await job();
    } catch (e) {
      console.error('[TpoPdfRoom]', e); // 만들기 실패 안내는 generateTestPdf 가 띄운다
    } finally {
      setBusy(null);
    }
  };
  const savePaper = (section?: Section) => run(section || 'all', async () => {
    const { generateTestPdf } = await loadChunk(() => import('../utils/generateTestPdf'));
    await generateTestPdf(test!, withAnswers ? 'annotated' : 'standard', section);
  });
  const saveVocab = (mode: VocabMode) => run(mode, async () => {
    const [{ extractVocabFromTest }, { generateVocabPdf }] = await Promise.all([
      loadChunk(() => import('../utils/extractVocab')),
      loadChunk(() => import('../utils/generateVocabPdf')),
    ]);
    const vocab = extractVocabFromTest(test!, { maxWords: 60, minFrequency: 1 });
    if (!vocab.length) { alert('이 시험에서 뽑을 단어가 없어요.'); return; }
    generateVocabPdf(vocab, mode, { testData: { testType: test!.testType, testNumber: test!.displayNumber! }, level });
  });

  if (!test) return (
    <div className="p-10 text-center text-gray-500">
      {loading ? <><Loader2 className="w-6 h-6 mx-auto animate-spin mb-2" />시험 불러오는 중…</> : '받을 수 있는 시험이 없어요.'}
    </div>
  );

  const on = { background: themeColor, borderColor: themeColor };
  const saveButton = (key: string, name: string, note: string, onClick: () => void, off = false) => (
    <button key={key} type="button" disabled={off || !!busy} onClick={onClick}
      className="flex items-center justify-between gap-3 rounded-xl border border-gray-200 bg-white px-4 py-3 text-left transition-colors hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-50">
      <span><span className="block text-base font-bold text-gray-800">{name}</span><span className="block text-sm text-gray-500">{note}</span></span>
      {busy === key ? <Loader2 className="w-5 h-5 shrink-0 animate-spin" style={{ color: themeColor }} /> : <Download className="w-5 h-5 shrink-0" style={{ color: themeColor }} />}
    </button>
  );

  return (
    <div className="grid gap-4 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] items-start">
      <section className="rounded-xl border border-gray-200 bg-white p-4 md:p-5" aria-label="시험 고르기">
        <h3 className="mb-3 text-lg font-bold text-gray-800">시험 고르기</h3>
        <div className="mb-4 flex flex-wrap gap-1.5">
          {months.map(m => (
            <button key={m} type="button" aria-pressed={m === nowMonth} onClick={() => setMonth(m)} className={chip(m === nowMonth)} style={m === nowMonth ? on : {}}>{monthName(m)}</button>
          ))}
        </div>
        <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
          {shown.map(x => {
            const active = x.test.testNumber === test.testNumber;
            return (
              <button key={x.test.testNumber} type="button" aria-pressed={active} onClick={() => setPicked(x.test.testNumber)}
                className={`rounded-lg border px-2 py-2 text-center transition-colors ${active ? 'text-white' : 'border-gray-200 bg-white text-gray-800 hover:bg-gray-50'}`} style={active ? on : {}}>
                <span className="block text-base font-bold whitespace-nowrap">TPO {x.test.displayNumber}</span>
                <span className={`block text-sm ${active ? 'text-white' : 'text-gray-500'}`}>{x.date}</span>
              </button>
            );
          })}
        </div>
      </section>

      <div className="space-y-4">
        <section className="rounded-xl border border-gray-200 bg-white p-4 md:p-5" aria-label="시험지">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <h3 className="flex items-center gap-2 text-lg font-bold text-gray-800"><FileText className="w-5 h-5" style={{ color: themeColor }} />TPO {test.displayNumber} 시험지</h3>
            <div className="flex gap-1.5">
              <button type="button" aria-pressed={!withAnswers} onClick={() => setWithAnswers(false)} className={chip(!withAnswers)} style={!withAnswers ? on : {}}>문제만</button>
              <button type="button" aria-pressed={withAnswers} onClick={() => setWithAnswers(true)} className={chip(withAnswers)} style={withAnswers ? on : {}}>정답·해설 포함</button>
            </div>
          </div>
          <div className="grid gap-2 sm:grid-cols-2">
            <div className="grid sm:col-span-2">{saveButton('all', '전체', '모든 영역을 한 파일로 · 20초쯤 걸려요', () => savePaper())}</div>
            {SECTIONS.map(name => {
              const count = test.sections.find(s => s.sectionType === name)?.questions.length || 0;
              return saveButton(name, name, count ? '이 영역만' : '문제 없음', () => savePaper(name), !count);
            })}
          </div>
        </section>

        <section className="rounded-xl border border-gray-200 bg-white p-4 md:p-5" aria-label="단어 시험지">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <h3 className="flex items-center gap-2 text-lg font-bold text-gray-800"><BookOpen className="w-5 h-5" style={{ color: themeColor }} />TPO {test.displayNumber} 단어 시험지</h3>
            <div className="flex flex-wrap gap-1.5">
              {LEVELS.map(l => <button key={l} type="button" aria-pressed={level === l} onClick={() => setLevel(l)} className={chip(level === l)} style={level === l ? on : {}}>{l === 'ALL' ? '전체' : l}</button>)}
            </div>
          </div>
          <div className="grid gap-2 sm:grid-cols-2">
            {VOCAB.map(v => saveButton(v.mode, v.name, v.note, () => saveVocab(v.mode)))}
          </div>
        </section>
      </div>
    </div>
  );
}
