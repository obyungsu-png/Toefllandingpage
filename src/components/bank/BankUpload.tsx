/** 관리자용: 자료 올리기, 제목 · 날짜 고치기, 지우기 */
import { useEffect, useRef, useState } from 'react';
import { Download, FolderOpen, FileText, ImagePlus, ListPlus, Loader2 } from 'lucide-react';
import { Modal } from '../review/TpoReview';
import type { SectionName } from '../review/reviewModel';
import { countOf, editMeta, loadSet, removeSet, saveSet, TYPES, uploadMedia, type BankMeta, type BankSet } from './bankStore';
import { SentenceEditor } from './SentenceEditor';
import { filesFromDrop, mediaCount, parseFiles, sampleCsv, saveDraft, type Parsed, type Picked } from './bankImport';

const today = () => new Date().toLocaleDateString('sv');
const picked = (list: FileList | null): Picked[] => [...(list || [])].map(file => ({ file, path: (file as any).webkitRelativePath || file.name }));

export function BankUpload({ section, onClose, onSaved }: { section: SectionName; onClose: () => void; onSaved: (first: BankMeta) => void }) {
  const [date, setDate] = useState(today), [files, setFiles] = useState<Picked[]>([]);
  const [plan, setPlan] = useState<Parsed | null>(null), [busy, setBusy] = useState(false), [over, setOver] = useState(false);
  const [state, setState] = useState<{ done: number; failed: { title: string; why: string }[] } | null>(null);
  const folder = useRef<HTMLInputElement>(null), file = useRef<HTMLInputElement>(null);

  const take = async (list: Picked[], day = date) => {
    if (!list.length) return;
    setBusy(true); setState(null); setFiles(list);
    try { setPlan(await parseFiles(list, day)); } catch (e: any) { setPlan({ drafts: [], warnings: [`읽지 못했어요. ${e?.message || ''}`] }); }
    setBusy(false);
  };
  const save = async () => {
    if (!plan?.drafts.length) return;
    setBusy(true);
    const queue = [...plan.drafts], left: typeof queue = [], failed: { title: string; why: string }[] = [];
    let done = 0, first: BankMeta | undefined;
    setState({ done, failed });
    await Promise.all([0, 1, 2].map(async () => {
      for (let d = queue.shift(); d; d = queue.shift()) {
        try { const m = await saveDraft(d); if (d === plan.drafts[0] || !first) first = m; done++; }
        catch (e: any) { left.push(d); failed.push({ title: d.meta.title, why: e?.message || '알 수 없는 문제' }); }
        setState({ done, failed: [...failed] });
      }
    }));
    setBusy(false);
    setPlan({ drafts: left, warnings: [] });
    if (first) onSaved(first);
    if (first && !left.length) onClose();
  };
  const sample = () => {
    const a = document.createElement('a'), url = URL.createObjectURL(new Blob([sampleCsv(section, date)], { type: 'text/csv;charset=utf-8' }));
    a.href = url; a.download = `${section.toLowerCase()}_sample.csv`; a.click(); URL.revokeObjectURL(url);
  };
  const all = plan?.drafts.length || 0;
  const [typing, setTyping] = useState(false);
  if (typing) return <SentenceEditor date={date} onClose={() => setTyping(false)} onSaved={m => { onSaved(m); onClose(); }} />;

  return (
    <Modal title="자료 올리기" onClose={() => { if (!busy) onClose(); }}>
      {section === 'Writing' && <div className="qb-direct">
        <p><b>Build a Sentence</b>는 파일 없이 한 문장씩 직접 넣을 수 있어요.</p>
        <button type="button" className="tr-btn" disabled={busy} onClick={() => setTyping(true)}><ListPlus size={16} />한 문장씩 넣기</button>
      </div>}
      <div className={`qb-drop${over ? ' over' : ''}`} onDragOver={e => { e.preventDefault(); setOver(true); }} onDragLeave={() => setOver(false)}
        onDrop={e => { e.preventDefault(); setOver(false); if (!busy) void filesFromDrop(e.dataTransfer).then(l => take(l)); }}>
        <p>폴더나 CSV 파일을 여기에 놓으세요.</p>
        <div className="tr-row">
          <button type="button" className="tr-btn" disabled={busy} onClick={() => folder.current?.click()}><FolderOpen size={16} />폴더 고르기</button>
          <button type="button" className="tr-btn" disabled={busy} onClick={() => file.current?.click()}><FileText size={16} />파일 고르기</button>
          <button type="button" className="tr-btn" onClick={sample}><Download size={16} />{section} CSV 예시</button>
        </div>
        <input ref={folder} type="file" hidden multiple {...{ webkitdirectory: '' }} onChange={e => { void take(picked(e.target.files)); e.target.value = ''; }} />
        <input ref={file} type="file" hidden multiple accept=".csv,audio/*,image/*" onChange={e => { void take(picked(e.target.files)); e.target.value = ''; }} />
      </div>
      <ul className="tr-lines qb-help">
        <li>스피킹과 리스닝은 음원이 든 폴더째 올리면 폴더 이름의 날짜와 제목으로 묶음이 만들어져요.</li>
        <li>리딩과 라이팅은 CSV로 올려요. 유형을 보고 알맞은 영역에 넣어요.</li>
        <li>날짜, 유형, 제목이 같은 자료를 다시 올리면 합쳐져요. 음원을 먼저 올리고 문제는 나중에 올려도 돼요.</li>
      </ul>
      <label className="qb-field">날짜가 없는 자료에 넣을 날짜
        <input type="date" value={date} disabled={busy} onChange={e => { if (!e.target.value) return; setDate(e.target.value); if (plan) void take(files, e.target.value); }} />
      </label>
      {plan && <>
        {!!all && <div className="tr-block"><h3>올릴 묶음 {all}개</h3>
          <div className="qb-plan"><table className="tr-words"><thead><tr><th>날짜</th><th>유형</th><th>제목</th><th>문제</th><th>파일</th></tr></thead><tbody>
            {plan.drafts.slice(0, 300).map(d => <tr key={d.meta.id}><td>{d.meta.date}</td><td>{d.meta.type}</td><td>{d.meta.title}</td><td>{d.questions[0]?.placeholder ? '음원만' : countOf(d as unknown as BankSet)}</td><td>{mediaCount(d)}</td></tr>)}
          </tbody></table></div>
          {all > 300 && <p className="tr-note">앞의 300개만 보여요. 저장은 모두 해요.</p>}</div>}
        {!all && !state && <p className="tr-result bad">올릴 수 있는 문제를 찾지 못했어요.</p>}
        {!!plan.warnings.length && <ul className="tr-lines qb-warn">{plan.warnings.slice(0, 12).map((w, i) => <li key={i}>{w}</li>)}{plan.warnings.length > 12 && <li>그 밖에 {plan.warnings.length - 12}건</li>}</ul>}
      </>}
      {!!state?.failed.length && <div role="alert"><p className="tr-result bad">{state.failed.length}개를 올리지 못했어요. 다시 누르면 남은 것만 올려요.</p><ul className="tr-lines">{state.failed.slice(0, 8).map((f, i) => <li key={i}>{f.title}: {f.why}</li>)}</ul></div>}
      <div className="tr-row">
        <button type="button" className="tr-btn primary" disabled={busy || !all} onClick={save}>{busy && <Loader2 size={16} className="animate-spin" />}{busy ? (state ? `올리는 중 ${state.done + state.failed.length}/${all}` : '읽는 중') : `${all || ''}${all ? '개 ' : ''}올리기`}</button>
        <button type="button" className="tr-btn" disabled={busy} onClick={onClose}>닫기</button>
      </div>
    </Modal>
  );
}

/** 묶음 사진. 묶음의 모든 문제에 보이고, 말하기 · 듣기 화면에서는 실제 시험처럼 왼쪽에 크게 나온다 */
function PhotoField({ meta, onChange }: { meta: BankMeta; onChange: (m: BankMeta) => void }) {
  const [set, setSet] = useState<BankSet | null>(null), [busy, setBusy] = useState(false), [error, setError] = useState('');
  const pick = useRef<HTMLInputElement>(null);
  useEffect(() => { loadSet(meta.id).then(setSet).catch(() => setError('사진 정보를 불러오지 못했어요.')); }, [meta.id]);
  const put = async (file: File | null) => {
    if (!set) return;
    setBusy(true); setError('');
    try {
      const imageUrl = file ? await uploadMedia(file) : undefined;
      const saved = await saveSet({ ...set, imageUrl });
      setSet(saved); onChange(saved.meta);
    } catch (e: any) { setError(e?.message || '사진을 올리지 못했어요.'); }
    setBusy(false);
  };
  const own = set?.questions.filter(q => q.imageUrl || q.passageImageUrl).length || 0;
  return (
    <div className="qb-field qb-photo-edit">묶음 사진
      {set?.imageUrl ? <img src={set.imageUrl} alt="지금 올린 사진" /> : <span className="tr-note">{set ? '아직 사진이 없어요.' : '불러오는 중이에요.'}</span>}
      <div className="tr-row">
        <button type="button" className="tr-btn" disabled={busy || !set} onClick={() => pick.current?.click()}>{busy ? <Loader2 size={16} className="animate-spin" /> : <ImagePlus size={16} />}{set?.imageUrl ? '사진 바꾸기' : '사진 올리기'}</button>
        {set?.imageUrl && <button type="button" className="tr-btn" disabled={busy} onClick={() => put(null)}>사진 빼기</button>}
      </div>
      <input ref={pick} type="file" hidden accept="image/png,image/jpeg,image/webp,image/gif" onChange={e => { const f = e.target.files?.[0]; e.target.value = ''; if (f) void put(f); }} />
      <span className="tr-note">묶음의 모든 문제에 보여요.{own ? ` 사진이 따로 있는 문제 ${own}개는 그 사진을 써요.` : ''}</span>
      {error && <span className="tr-result bad" role="alert">{error}</span>}
    </div>
  );
}

export function BankEdit({ meta, onClose, onSaved }: { meta: BankMeta; onClose: () => void; onSaved: (m: BankMeta | null) => void }) {
  const [title, setTitle] = useState(meta.title), [date, setDate] = useState(meta.date), [type, setType] = useState(meta.type), [seen, setSeen] = useState(meta.seen ? String(meta.seen) : '');
  const [busy, setBusy] = useState(false), [error, setError] = useState(''), [sure, setSure] = useState(false);
  /** 사진을 바꾸면 닫을 때 목록과 문제 화면을 새로 읽는다 */
  const [changed, setChanged] = useState<BankMeta | null>(null), [typing, setTyping] = useState(false);
  const run = async (job: () => Promise<BankMeta | null>) => {
    setBusy(true); setError('');
    try { onSaved(await job()); } catch (e: any) { setError(e?.message || '잠시 뒤 다시 시도해 주세요.'); setBusy(false); }
  };
  const close = () => { if (busy) return; if (changed) onSaved(changed); else onClose(); };
  if (typing) return <SentenceEditor meta={changed || meta} onClose={() => setTyping(false)} onSaved={m => onSaved(m)} />;
  return (
    <Modal title="묶음 고치기" onClose={close}>
      <label className="qb-field">제목<input value={title} onChange={e => setTitle(e.target.value)} /></label>
      <label className="qb-field">날짜<input type="date" value={date} onChange={e => setDate(e.target.value)} /></label>
      <label className="qb-field">유형<select value={type} onChange={e => setType(e.target.value)}>{TYPES[meta.section].map(t => <option key={t}>{t}</option>)}</select></label>
      <label className="qb-field">시험에 나온 횟수<input type="number" min={1} value={seen} placeholder="비워 두면 자동으로 세요" onChange={e => setSeen(e.target.value)} /></label>
      {meta.type === 'Build a Sentence'
        ? <div className="qb-direct"><p>문장을 하나씩 고치거나 더하고, 고정할 단어를 고를 수 있어요.</p><button type="button" className="tr-btn" disabled={busy} onClick={() => setTyping(true)}><ListPlus size={16} />문장 하나씩 고치기</button></div>
        : <p className="tr-note">문제 내용은 같은 날짜, 유형, 제목으로 CSV를 다시 올리면 바뀌어요.</p>}
      {(meta.section === 'Speaking' || meta.section === 'Listening') && <PhotoField meta={meta} onChange={setChanged} />}
      {error && <p className="tr-result bad" role="alert">{error}</p>}
      <div className="tr-row">
        <button type="button" className="tr-btn primary" disabled={busy || !title.trim() || !date} onClick={() => run(() => editMeta(meta, { title: title.trim(), date, type, seen: Number(seen) > 0 ? Number(seen) : undefined }))}>저장</button>
        {sure ? <button type="button" className="tr-btn qb-danger" disabled={busy} onClick={() => run(async () => { await removeSet(meta.id); return null; })}>되돌릴 수 없어요. 정말 지우기</button>
          : <button type="button" className="tr-btn" disabled={busy} onClick={() => setSure(true)}>이 묶음 지우기</button>}
        <button type="button" className="tr-btn" disabled={busy} onClick={close}>닫기</button>
      </div>
    </Modal>
  );
}
