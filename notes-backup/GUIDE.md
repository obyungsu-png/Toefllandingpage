# Writing review notes for the TOEFL app (해설 · 분석 · 단어 · 전문해석)

You write study content for Korean TOEFL students, by hand, as an expert TOEFL teacher.
Never call another AI or any API to write it for you. Work only inside
`/tmp/claude-0/s/290081423685/scratchpad/t2/fill/`. Do not touch the git repository or any other files.

## Your inputs
- `sheets/<base>.txt`: the worksheet for one test or question set. `<base>` is the scope with
  non-alphanumerics replaced by `_` (scope `tpo:3` → `tpo_3`).
  - `== P <hash> [Section/Type]` + the passage or script text. `NEED-OUTLINE` means write a flow note for it.
  - `-- Q <hash> #<label> Section/Type/kind P=<passage hash> NEED=...` + the question, options
    (`<정답>` marks the answer key), and `기존 해설` (the existing explanation, if any).
- Reference: `notes/tpo_1.txt` and `notes/tpo_1.trans.txt` are finished examples. Read them first and
  match their style, depth and length.

## Your outputs (plain text, UTF-8)
Write `notes/<base>.txt` (notes) and `notes/<base>.trans.txt` (translations). You may split into more
files named `notes/<base>.<anything>.txt` if that is easier. Blocks:

```
@Q <item hash>          ← choice question: NEED has choices,structure,memo (and maybe reason)
[보기별]
A (오답): ...
B (정답): ...
C (오답): ...
D (오답): ...
[근거]
근거 문장: <one sentence copied exactly from the passage/script>
구조: <주어 ... / 동사 ... / 목적어 · 보어 ... / 수식어·절 ...>
해석: <natural Korean translation of that sentence>
[메모]
<2–3 sentences>
[정답 이유]              ← only when NEED includes reason
<1–2 sentences>

@S <item hash>          ← Build a Sentence: NEED=structure
<1–2 sentences on the grammar / word order of the answer sentence>

@V <item hash>          ← NEED includes vocab
word or phrase: 한국어 뜻
...

@P <passage hash>       ← passages marked NEED-OUTLINE
<English note-style outline>

@T <passage hash>       ← EVERY passage (== P line) needs a translation
<full Korean translation>
```

Every `NEED` item and every passage must be covered. Use the hashes exactly as written in the sheet.

## Rules for each part
- Language: easy, natural Korean in 존댓말 (~입니다/합니다). No markdown symbols (no **, #, bullets
  other than the formats above). Never use Chinese characters. Keep English words/quotes as English.
- 보기별: one line per option, in order, letters A, B, C, ... exactly as `X (정답):` / `X (오답):`.
  Exactly one (정답) and it must be the option marked `<정답>`. Never contradict the answer key.
  Each line ≤ 2 sentences: why the wrong option is wrong (not mentioned / opposite / wrong speaker /
  only a detail / word trap ...), why the answer is right, pointing to the passage.
- 근거: pick the ONE sentence that best supports the answer, copied verbatim. 구조 breaks it into
  주어 / 동사 / 목적어·보어 / 수식어·절 with short Korean labels (see examples). 해석 is natural Korean.
  For Listen and Response items the 근거 sentence is the prompt question itself.
- 메모: 2–3 sentences: where the evidence is (paragraph/speaker/first sentence ...), how the passage
  wording was paraphrased in the answer, and the most tempting wrong option's trap. Do not just repeat
  the existing explanation (기존 해설).
- 정답 이유: 1–2 sentences quoting the key evidence.
- @S: name the grammar point a Korean student gets wrong (어순, 간접의문문 평서문 어순, if/whether,
  to부정사, 관계절, 수동태, 비교급, 전치사구 순서 ...). Keep to 1–2 sentences.
- @V: 4–6 entries per item, the words a Korean student would actually need for that question
  (question, options and the passage part it relies on). Format `word: 뜻` (phrases allowed:
  `keep an eye on: ~을 지켜보다`). Skip very basic words. Avoid repeating the same word for other
  questions of the same passage.
- @P: English notes like the examples: first line `Topic: ...`, then numbered points with indented
  `- ` details and `→` for results. 4–10 lines.
- @T: translate the whole passage faithfully and completely into natural Korean. Keep paragraph breaks.
  - Conversations: one line per turn with `남자:` / `여자:` (work out who is who from the questions;
    if you cannot tell, use `A:` / `B:`). Lectures/talks: plain paragraphs.
  - Emails/notices/texts given as JSON (`{"templateId":...,"fields":{...}}`): translate only the
    human-readable content (e.g. `날짜:`, `제목:`, then the body; text messages as
    `이름 (시간): 메시지`). Never output the JSON.
  - Listen and Response passages are one short line: translate that line.
  - Passages with blanks have been filled in already; translate the full text.
- If an answer key looks wrong, still explain the marked answer, and append one line describing the
  problem to `issues/<base>.txt` (create the folder if needed).

## Check and save
1. `cd /tmp/claude-0/s/290081423685/scratchpad/t2/fill && node put.cjs <scope> --dry`
   It prints `problems` (format errors, must be 0) and `missing` (uncovered needs, must be 0).
   Fix and re-run until both are 0.
2. Then `node put.cjs <scope>` (without --dry) saves it. It must print `upsert ... 201 ok`.
3. Move to your next scope.

## Bank batches (Test tab question bank)
A bank batch sheet `sheets/bank_bNN.txt` bundles many small question sets. Each set starts with a
`######## SET <id>` line; inside it the `== P` / `-- Q` blocks work exactly as above. Write your blocks
into `notes/bank_bNN.txt` (split into `notes/bank_bNN.part1.txt`, `...part2.txt`, `...trans.txt`
as you like). You do not need to repeat the SET lines: blocks are matched by hash. If the same hash
appears in more than one set, write it once.

Check with `node putbatch.cjs bank_bNN --dry` (problems and missing must be 0), then save with
`node putbatch.cjs bank_bNN` (it must print `upsert bank_bNN <n> sets ok` with no FAILED).

Vocabulary (@V) for the other item kinds:
- Listen and Repeat (`speak`, one sentence): 2–4 entries from that sentence (skip it only if every word
  is basic; then give the 2 most useful words anyway).
- Take an Interview (`speak`, the interviewer's question): 3–5 entries from the question that a
  student needs to understand it and answer well.
- Write an Email / Academic Discussion (`essay`): 5–8 entries from the scenario, the professor's
  question and the students' posts, plus 1–2 useful expressions for writing the answer
  (e.g. `I'm writing to ~: ~하려고 연락드립니다`).
- Complete the Words (`blanks`): 5–8 entries from the passage, prioritising the words in the blanks.
- Build a Sentence (`sentence`): 2–4 entries from the answer sentence or its prompt.
Speed matters in the bank: keep every block as short as the rules allow, but never skip a NEED.
