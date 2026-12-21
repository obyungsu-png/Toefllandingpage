import { useMemo, useState } from 'react';
import { Wand2, Users, AlertTriangle, Check } from 'lucide-react';
import { callAi, safeJsonParse } from '../utils/aiClient';

/**
 * 리스닝 스크립트 화자 지정 도우미 (CMS).
 *
 * TTS 생성기(scripts/tpo-to-tts.cjs)는 줄 머리의 "Narrator:/Man:/Woman:/Professor:/
 * Lecturer:/Announcer:" 라벨로 목소리를 나눈다. 여기서
 *   1) 🪄 자동 나누기 — 라벨 없는 스크립트를 AI 가 화자별 줄로 나누고 라벨을 붙임
 *   2) 줄별 화자 칩 — 클릭해서 화자를 바꾸면 스크립트 텍스트에 바로 반영
 * 원문 단어는 절대 바꾸지 않는다(자동 나누기 결과가 원문과 다르면 적용 거부).
 */

export const SPEAKERS = ['Narrator', 'Man', 'Woman', 'Professor', 'Lecturer', 'Announcer'] as const;
type Speaker = (typeof SPEAKERS)[number];

const SPEAKER_STYLE: Record<Speaker, string> = {
  Narrator: 'bg-slate-100 text-slate-700 border-slate-200',
  Man: 'bg-sky-50 text-sky-700 border-sky-200',
  Woman: 'bg-rose-50 text-rose-700 border-rose-200',
  Professor: 'bg-amber-50 text-amber-700 border-amber-200',
  Lecturer: 'bg-orange-50 text-orange-700 border-orange-200',
  Announcer: 'bg-violet-50 text-violet-700 border-violet-200',
};

const LABEL_RE = new RegExp(`^(${SPEAKERS.join('|')})\\s*:\\s*`, 'i');

interface Line { speaker: Speaker | null; text: string }

function parseLines(script: string): Line[] {
  return script.split('\n').map((raw) => raw.trim()).filter(Boolean).map((line) => {
    const m = line.match(LABEL_RE);
    if (!m) return { speaker: null, text: line };
    const sp = SPEAKERS.find((s) => s.toLowerCase() === m[1].toLowerCase()) ?? null;
    return { speaker: sp, text: line.slice(m[0].length) };
  });
}

function serialize(lines: Line[]): string {
  return lines.map((l) => (l.speaker ? `${l.speaker}: ${l.text}` : l.text)).join('\n');
}

/** 비교용 — 라벨 제거 후 단어만 */
function words(s: string): string[] {
  return s.split('\n').map((l) => l.replace(LABEL_RE, '')).join(' ')
    .toLowerCase().replace(/[^a-z0-9'’]+/g, ' ').trim().split(/\s+/).filter(Boolean);
}

const SYSTEM_PROMPT = `You split TOEFL listening scripts into speaker turns.
Return ONLY JSON: {"lines":[{"speaker":"Narrator|Man|Woman|Professor|Lecturer|Announcer","text":"..."}]}
Rules:
- Copy the original words EXACTLY. Never add, remove, fix or reorder words. Only decide where each speaker's turn starts.
- Intro/direction sentences such as "Listen to a conversation..." or "Listen to part of a lecture..." are "Narrator".
- Two-person campus conversations: alternate "Man" and "Woman" by turn (guess gender from names/pronouns; if unknown start with "Woman").
- A lecture or talk by one teacher: "Professor". A school/radio/event announcement: "Announcer".
- One line per turn; keep consecutive sentences by the same speaker in one line.
- A turn often has SEVERAL sentences: a reply, then extra details, then a follow-up question — all by the SAME speaker.
  Change speaker only where the other person clearly responds (e.g. answers the previous question, or reacts with "Sounds perfect!", "Great!", "Really?", "Sure.").
  A question normally ENDS a turn; the next sentence after a question is usually the other speaker.
Example input: "Are you going to the fair? Yes! I love crafts. When does it open? It opens at nine. There will be food too. Perfect, see you there."
Example output lines: Woman "Are you going to the fair?" / Man "Yes! I love crafts. When does it open?" / Woman "It opens at nine. There will be food too." / Man "Perfect, see you there."`;

export function ScriptSpeakerEditor({
  value,
  onChange,
  questionType,
}: {
  value: string;
  onChange: (next: string) => void;
  questionType?: string;
}) {
  const lines = useMemo(() => parseLines(value || ''), [value]);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [open, setOpen] = useState(true);

  if (!value?.trim()) return null;

  const unlabeled = lines.filter((l) => !l.speaker).length;
  const isSingleSentence = lines.length === 1 && /listen and (response|choose)/i.test(questionType || '');

  const setSpeaker = (idx: number, sp: Speaker | null) => {
    const next = lines.map((l, i) => (i === idx ? { ...l, speaker: sp } : l));
    onChange(serialize(next));
  };

  // 이 줄부터 끝까지 Man ↔ Woman 뒤바꾸기 — 대화 차례가 한 칸 밀렸을 때 한 번에 수정
  const swapFrom = (idx: number) => {
    const flip = (s: Speaker | null): Speaker | null => (s === 'Man' ? 'Woman' : s === 'Woman' ? 'Man' : s);
    const next = lines.map((l, i) => (i >= idx ? { ...l, speaker: flip(l.speaker) } : l));
    onChange(serialize(next));
  };
  const hasDialog = lines.some((l) => l.speaker === 'Man' || l.speaker === 'Woman');

  const autoSplit = async () => {
    setMsg(null);
    setBusy(true);
    try {
      const hint = questionType ? `Question type: ${questionType}\n` : '';
      const userPrompt = `${hint}Script:\n${value}`;
      let raw = '';
      // 정확도 우선 Claude, 실패 시 GLM
      try { raw = await callAi(SYSTEM_PROMPT, userPrompt, 'claude', 3000, 0); }
      catch { raw = await callAi(SYSTEM_PROMPT, userPrompt, 'glm', 3000, 0.1); }
      const json = safeJsonParse(raw);
      const out: Line[] = Array.isArray(json?.lines)
        ? json.lines
            .map((l: any) => ({
              speaker: SPEAKERS.find((s) => s.toLowerCase() === String(l?.speaker || '').toLowerCase()) ?? null,
              text: String(l?.text || '').trim(),
            }))
            .filter((l: Line) => l.text)
        : [];
      if (!out.length) { setMsg({ ok: false, text: 'AI 응답을 읽지 못했어요. 다시 눌러 주세요.' }); return; }
      // 같은 화자가 연속된 줄은 한 차례로 합침
      for (let i = out.length - 1; i > 0; i--) {
        if (out[i].speaker && out[i].speaker === out[i - 1].speaker) {
          out[i - 1] = { ...out[i - 1], text: `${out[i - 1].text} ${out[i].text}` };
          out.splice(i, 1);
        }
      }

      // 원문 보존 검사 — 단어가 하나라도 달라지면 적용하지 않음
      const before = words(value).join(' ');
      const after = words(serialize(out)).join(' ');
      if (before !== after) {
        setMsg({ ok: false, text: 'AI가 원문 단어를 바꿔서 적용하지 않았어요. 다시 누르거나, 아래 칩으로 직접 지정해 주세요.' });
        return;
      }
      onChange(serialize(out));
      setMsg({ ok: true, text: `${out.length}줄로 나눴어요. 화자가 틀린 줄은 칩을 눌러 바꿔 주세요.` });
      setOpen(true);
    } catch (e: any) {
      setMsg({ ok: false, text: '자동 나누기 실패: ' + (e?.message || '알 수 없는 오류') });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="rounded-lg border border-gray-200 bg-gray-50/60 p-3 space-y-2">
      <div className="flex flex-wrap items-center gap-2">
        <span className="flex items-center gap-1 text-xs font-bold text-gray-600">
          <Users className="w-3.5 h-3.5" /> TTS 화자
        </span>
        {unlabeled > 0 && !isSingleSentence ? (
          <span className="flex items-center gap-1 text-[11px] font-medium text-amber-700 bg-amber-50 border border-amber-200 rounded-full px-2 py-0.5">
            <AlertTriangle className="w-3 h-3" /> 화자 없는 줄 {unlabeled}개
          </span>
        ) : (
          <span className="flex items-center gap-1 text-[11px] font-medium text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-full px-2 py-0.5">
            <Check className="w-3 h-3" /> {isSingleSentence ? '한 문장 — 화자 지정 불필요' : '모든 줄 화자 지정됨'}
          </span>
        )}
        <div className="ml-auto flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setOpen((o) => !o)}
            className="px-2.5 py-1 text-[11px] font-semibold text-gray-500 rounded-md hover:bg-gray-100"
          >
            {open ? '줄 숨기기' : `줄 보기 (${lines.length})`}
          </button>
          <button
            type="button"
            onClick={autoSplit}
            disabled={busy}
            className="flex items-center gap-1 px-3 py-1 text-xs font-bold text-white rounded-md bg-[#2d7a7c] hover:bg-[#256668] disabled:opacity-60"
          >
            <Wand2 className="w-3.5 h-3.5" /> {busy ? '나누는 중…' : '자동 나누기'}
          </button>
        </div>
      </div>

      {msg && <p className={`text-xs font-medium ${msg.ok ? 'text-emerald-600' : 'text-rose-600'}`}>{msg.text}</p>}

      {open && (
        <div className="space-y-1 max-h-64 overflow-y-auto pr-1">
          {lines.map((l, i) => (
            <div key={i} className="flex items-start gap-2 bg-white rounded-md border border-gray-100 px-2 py-1.5">
              <select
                value={l.speaker ?? ''}
                onChange={(e) => setSpeaker(i, (e.target.value || null) as Speaker | null)}
                className={`shrink-0 text-[11px] font-bold rounded-full border px-2 py-0.5 outline-none cursor-pointer ${
                  l.speaker ? SPEAKER_STYLE[l.speaker] : 'bg-white text-gray-400 border-dashed border-gray-300'
                }`}
                title="화자 선택"
              >
                <option value="">화자 없음</option>
                {SPEAKERS.map((s) => <option key={s} value={s}>{s}</option>)}
              </select>
              <span className="flex-1 text-xs text-gray-700 leading-5">{l.text}</span>
              {hasDialog && (l.speaker === 'Man' || l.speaker === 'Woman') && (
                <button
                  type="button"
                  onClick={() => swapFrom(i)}
                  title="이 줄부터 끝까지 Man ↔ Woman 바꾸기"
                  className="shrink-0 text-[10px] font-semibold text-gray-400 hover:text-[#2d7a7c] px-1.5 py-0.5 rounded hover:bg-gray-100"
                >
                  ⇅ 여기부터
                </button>
              )}
            </div>
          ))}
        </div>
      )}
      <p className="text-[10px] text-gray-400">
        자동 나누기는 글만 보고 추측해요 — 꼭 한 번 확인하세요. 대화 차례가 밀렸으면 그 줄의 ⇅ 를 누르면 아래까지 한 번에 바뀌어요.
        줄을 나누거나 합치려면 위 스크립트 칸에서 직접 줄바꿈을 고치면 돼요.
      </p>
    </div>
  );
}
