/**
 * 스피킹 Take an Interview 사진 — 남자·여자로 나눠 올리고, 문제에 넣을 사진을 고른다.
 * CMS 스피킹 화면(관리)과 문제 추가·편집 창(고르기)이 함께 쓴다.
 *
 * 목록은 리스닝 사진과 같은 listening_images 표에 저장한다.
 * 이 표는 추가만 되므로 빼거나 성별을 바꿀 때도 새 줄을 넣고, 사진마다 가장 최근 줄을 따른다.
 */
import { useEffect, useRef, useState } from 'react';
import { supabase } from '../utils/supabase/client';

type Gender = 'man' | 'woman';
interface Photo { url: string; label: string; gender: Gender; builtin?: boolean }

const CATEGORY: Record<Gender, string> = { man: '🎤 Take an Interview (남자)', woman: '🎤 Take an Interview (여자)' };
const REMOVED = '🎤 Take an Interview (뺌)';
const GROUPS: [Gender, string][] = [['woman', '여자'], ['man', '남자']];
const other = (g: Gender): Gender => (g === 'man' ? 'woman' : 'man');

/** 사이트에 함께 들어 있는 사진 */
const BUILTIN: Photo[] = [
  { url: '/interview-photos/fashion-researcher.webp', label: '연구원 (주황 셔츠)', gender: 'woman', builtin: true },
  { url: '/interview-photos/dining-researcher.webp', label: '연구원 (흰 셔츠)', gender: 'man', builtin: true },
  { url: '/interview-photos/music-researcher.webp', label: '연구원 (회색 셔츠)', gender: 'man', builtin: true },
];

async function loadPhotos(): Promise<Photo[]> {
  const { data, error } = await supabase.from('listening_images').select('url,category,label')
    .in('category', [CATEGORY.man, CATEGORY.woman, REMOVED]).order('created_at', { ascending: true });
  if (error) throw error;
  const latest = new Map<string, { url: string; category: string; label: string }>();
  for (const row of data || []) latest.set(row.url, row);
  return [...latest.values()].filter(r => r.category !== REMOVED)
    .map(r => ({ url: r.url, label: r.label, gender: r.category === CATEGORY.man ? 'man' : 'woman' }));
}
async function record(url: string, category: string, label: string) {
  const { error } = await supabase.from('listening_images').insert([{ url, category, label }]);
  if (error) throw error;
}

interface Props {
  /** 사진 파일을 저장소에 올리고 주소를 돌려준다 */
  upload: (file: File) => Promise<string>;
  /** 주면 사진을 눌러 고를 수 있다 */
  onSelect?: (url: string) => void;
  selectedUrl?: string;
}

export function InterviewPhotoGallery({ upload, onSelect, selectedUrl }: Props) {
  const [photos, setPhotos] = useState<Photo[]>([]);
  const [busy, setBusy] = useState('');
  const [note, setNote] = useState('');
  const [over, setOver] = useState<Gender | null>(null);
  const inputs = useRef<Partial<Record<Gender, HTMLInputElement | null>>>({});

  useEffect(() => {
    let gone = false;
    loadPhotos().then(list => { if (!gone) setPhotos(list); })
      .catch(e => { console.error('[InterviewPhotoGallery] 목록 불러오기 실패:', e); if (!gone) setNote('올려 둔 사진 목록을 불러오지 못했어요. 새로고침해 주세요.'); });
    return () => { gone = true; };
  }, []);

  const add = async (gender: Gender, files: File[]) => {
    const list = files.filter(f => f.type.startsWith('image/'));
    if (!list.length || busy) return;
    setNote('');
    const failed: string[] = [];
    let last = '';
    for (const [i, file] of list.entries()) {
      setBusy(`${i + 1} / ${list.length}장 올리는 중`);
      try {
        const url = await upload(file);
        const label = file.name.replace(/\.[^.]+$/, '') || '추가한 사진';
        await record(url, CATEGORY[gender], label);
        setPhotos(p => [...p, { url, label, gender }]);
        last = url;
      } catch (e) {
        console.error('[InterviewPhotoGallery] 사진 올리기 실패:', file.name, e);
        failed.push(file.name);
      }
    }
    setBusy('');
    const done = list.length - failed.length;
    setNote(failed.length ? `${done}장을 올렸고, ${failed.length}장은 올리지 못했어요. 다시 올려 주세요: ${failed.join(', ')}` : `${done}장을 올렸어요.`);
    if (list.length === 1 && last) onSelect?.(last);
  };

  const change = async (p: Photo, to: Gender | null) => {
    if (busy) return;
    if (!to && !window.confirm('이 사진을 목록에서 뺄까요? 이미 이 사진을 쓰는 문제에는 그대로 남아요.')) return;
    setBusy('저장하는 중');
    try {
      await record(p.url, to ? CATEGORY[to] : REMOVED, p.label);
      setPhotos(list => (to ? list.map(x => (x.url === p.url ? { ...x, gender: to } : x)) : list.filter(x => x.url !== p.url)));
      setNote('');
    } catch (e) {
      console.error('[InterviewPhotoGallery] 목록 저장 실패:', e);
      setNote('저장하지 못했어요. 다시 시도해 주세요.');
    } finally { setBusy(''); }
  };

  return (
    <div className="space-y-3">
      {GROUPS.map(([gender, name]) => {
        const list = [...BUILTIN, ...photos].filter(p => p.gender === gender);
        return (
          <div key={gender}
            onDragOver={e => { e.preventDefault(); setOver(gender); }}
            onDragLeave={e => { if (!e.currentTarget.contains(e.relatedTarget as Node)) setOver(null); }}
            onDrop={e => { e.preventDefault(); setOver(null); void add(gender, [...e.dataTransfer.files]); }}
            className={`p-3 rounded-lg border ${over === gender ? 'border-rose-500 bg-rose-100' : 'border-rose-200 bg-white'}`}>
            <div className="flex items-center gap-2 mb-2">
              <span className="text-sm font-bold text-gray-800">{name} <span className="font-normal text-gray-500">{list.length}장</span></span>
              <button type="button" disabled={!!busy} onClick={() => inputs.current[gender]?.click()}
                className="px-3 py-1.5 rounded-lg bg-rose-600 text-white text-xs font-semibold hover:bg-rose-700 disabled:opacity-50">
                + {name} 사진 올리기
              </button>
              <input ref={el => { inputs.current[gender] = el; }} type="file" accept="image/*" multiple className="hidden" aria-label={`${name} 인터뷰 사진 파일`}
                onChange={e => { const f = [...(e.target.files || [])]; e.target.value = ''; void add(gender, f); }} />
            </div>
            <div className="flex flex-wrap gap-3">
              {list.map(p => {
                const on = !!onSelect && selectedUrl === p.url;
                const img = <img src={p.url} alt={p.label} loading="lazy" className="w-full h-full object-cover" />;
                const box = `block w-24 h-24 rounded-lg overflow-hidden border-2 ${on ? 'border-rose-600 ring-2 ring-rose-300' : 'border-gray-200'}`;
                return (
                  <div key={p.url} className="w-24">
                    {onSelect
                      ? <button type="button" title={p.label} aria-pressed={on} onClick={() => onSelect(p.url)} className={`${box} hover:border-rose-400`}>{img}</button>
                      : <div title={p.label} className={box}>{img}</div>}
                    {p.builtin ? <p className="mt-1 text-[11px] text-gray-500 text-center">기본 제공</p> : (
                      <div className="mt-1 flex justify-between text-[11px]">
                        <button type="button" disabled={!!busy} onClick={() => void change(p, other(gender))} className="text-gray-600 underline hover:text-gray-900 disabled:opacity-50">{gender === 'man' ? '여자로' : '남자로'}</button>
                        <button type="button" disabled={!!busy} onClick={() => void change(p, null)} className="text-red-600 underline hover:text-red-800 disabled:opacity-50">빼기</button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        );
      })}
      <p className="text-xs text-gray-600" role="status">{busy || note || '여러 장을 한꺼번에 고르거나, 사진을 칸 위로 끌어다 놓아도 돼요.'}</p>
    </div>
  );
}
