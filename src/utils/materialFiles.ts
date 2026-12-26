/**
 * materialFiles.ts — 자료방 분류 규칙 + 파일 업로드/HTML 실행 도우미
 * ---------------------------------------------------------------
 * 분류는 study_materials.category 한 칸에 "Test/Speaking/Take an Interview/Week 2"
 * (탭/영역/유형/주차·번호) 형식으로 저장한다. 유형은 비울 수 있다 (테이블 변경 없음). 예전 값("reading" 등)은 '기타'로 읽는다.
 */
import { penCursor } from '../components/pen/penCursor';
import { SERVER_BASE_URL, getServerHeaders } from './apiConfig';
import { TYPES } from '../components/bank/bankStore';

export const MATERIAL_SECTIONS = ['TPO', 'Test', 'Training', 'Vocabulary', '기타'] as const;
export const MATERIAL_SKILLS = ['Reading', 'Listening', 'Writing', 'Speaking'] as const;
export type MaterialSection = (typeof MATERIAL_SECTIONS)[number];
export type MaterialSkill = (typeof MATERIAL_SKILLS)[number];

export interface MaterialPlace {
  section: MaterialSection;
  skill: MaterialSkill | null;
  /** 문제 유형 (Test 탭과 같은 이름). 여러 유형이 섞인 자료는 빈칸 */
  type: string;
  /** 시험 번호(27) 또는 단원 이름(Day 3) */
  unit: string;
}

export const typesOf = (skill: MaterialSkill | null) => (skill ? TYPES[skill] : []);
export const hasSkills = (s: MaterialSection) => s !== 'Vocabulary' && s !== '기타';

export function parsePlace(category: string | null): MaterialPlace {
  const [a = '', b = '', ...rest] = (category || '').split('/').map((x) => x.trim());
  const skillOf = (v: string) => MATERIAL_SKILLS.find((s) => s.toLowerCase() === v.toLowerCase()) ?? null;
  const section = MATERIAL_SECTIONS.find((s) => s.toLowerCase() === a.toLowerCase());
  if (!section) return { section: '기타', skill: skillOf(a), type: '', unit: '' };
  const skill = skillOf(b);
  const type = typesOf(skill).find((t) => t.toLowerCase() === (rest[0] || '').toLowerCase()) || '';
  return { section, skill, type, unit: (type ? rest.slice(1) : rest).join('/') };
}

export function formatPlace(p: MaterialPlace): string {
  return `${p.section}/${p.skill ?? ''}/${p.type ? `${p.type}/` : ''}${p.unit.trim()}`.replace(/\/+$/, '');
}

export function unitLabel(p: MaterialPlace): string {
  if (!p.unit) return '';
  return /^\d+$/.test(p.unit) && (p.section === 'TPO' || p.section === 'Test') ? `${p.section} ${p.unit}` : p.unit;
}

// ── 자료 날짜 ─────────────────────────────────────────────────────
// 표에 날짜 칸이 없어 설명 맨 앞에 [2026-02-04] 또는 [2026-02-04~2026-10-14] 로 넣는다.
// 화면에는 날짜와 나머지 설명을 나눠서 보여 준다.
const DATE_TAG = /^\[(\d{4}-\d{2}-\d{2})(?:~(\d{4}-\d{2}-\d{2}))?\]\s*/;

export interface MaterialDate { from: string; to: string; text: string }

export function splitMaterialDate(description: string | null): MaterialDate {
  const d = description || '';
  const m = DATE_TAG.exec(d);
  return m ? { from: m[1], to: m[2] || '', text: d.slice(m[0].length) } : { from: '', to: '', text: d };
}

export function joinMaterialDate(from: string, to: string, text: string): string | null {
  const t = text.trim();
  if (!from) return t || null;
  const end = to && to > from ? `~${to}` : '';
  return `[${from}${end}]${t ? ` ${t}` : ''}`;
}

/** 2026-02-04 → 2026.02.04, 범위면 2026.02.04 ~ 10.14 */
export function formatMaterialDate(from: string, to = ''): string {
  const f = (v: string) => v.replace(/-/g, '.');
  if (!to) return f(from);
  return from.slice(0, 4) === to.slice(0, 4) ? `${f(from)} ~ ${f(to).slice(5)}` : `${f(from)} ~ ${f(to)}`;
}

/** 오늘 날짜 (이 기기 시간대) YYYY-MM-DD */
export const todayIso = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

// ── 올릴 파일을 읽고 분류를 미리 채우기 ───────────────────────────
export interface MaterialGuess { title: string; place: MaterialPlace; from: string; to: string; text: string }

const DAY = String.raw`(20\d{2})\s*[년.\-/]\s*(\d{1,2})\s*[월.\-/]\s*(\d{1,2})\s*일?`;
const iso = (y: string, m: string, d: string) => `${y}-${m.padStart(2, '0')}-${d.padStart(2, '0')}`;
const UNIT = /(week|day|unit|chapter|lesson)[\s_\-]*0*(\d{1,3})/i;

/** 파일 이름과 (HTML 이면) 내용에서 제목 · 유형 · 주차 · 기출 날짜 · 다루는 주제를 찾는다 */
export async function guessMaterial(file: File, fallback: MaterialPlace): Promise<MaterialGuess> {
  const name = file.name.replace(/\.[^.]+$/, '').replace(/_+/g, ' ').trim();
  let title = name, head = '', topics: string[] = [];
  if (/\.html?$/i.test(file.name)) {
    const buf = await file.arrayBuffer();
    let html: string;
    try { html = new TextDecoder('utf-8', { fatal: true }).decode(buf); } catch { html = new TextDecoder('euc-kr').decode(buf); }
    const doc = new DOMParser().parseFromString(html, 'text/html');
    doc.querySelectorAll('script,style').forEach((n) => n.remove());
    title = (doc.querySelector('title')?.textContent || doc.querySelector('h1')?.textContent || name).replace(/\s+/g, ' ').trim() || name;
    head = (doc.body?.textContent || '').replace(/\s+/g, ' ').slice(0, 2500);
    // 한 파일에 레슨이 여러 개면 레슨 제목들을 설명에 넣어 검색되게 한다
    const heads = [...doc.querySelectorAll('h1')].slice(1).map((h) => (h.querySelector('small') || h).textContent?.replace(/\s+/g, ' ').trim() || '');
    topics = [...new Set(heads.filter((t) => t && t.length <= 40))].slice(0, 12);
  }
  const all = `${name} ${title} ${head}`.toLowerCase();
  // 가장 먼저 나오는 유형 이름, 없으면 영역 이름
  const first = (words: readonly string[]) => words.map((w) => [all.indexOf(w.toLowerCase()), w] as const).filter(([i]) => i >= 0).sort((a, b) => a[0] - b[0])[0]?.[1];
  const type = first(MATERIAL_SKILLS.flatMap((s) => TYPES[s])) || '';
  const skill = MATERIAL_SKILLS.find((s) => TYPES[s].includes(type)) ?? (first(MATERIAL_SKILLS) as MaterialSkill | undefined) ?? null;

  const label = `${title} ${name}`;
  const u = UNIT.exec(label), numbered = /\b(tpo|test)[\s_\-]*0*(\d{1,3})/i.exec(label), ju = /(\d{1,2})\s*주차/.exec(label);
  const unit = numbered ? numbered[2] : u ? `${u[1][0].toUpperCase()}${u[1].slice(1).toLowerCase()} ${u[2]}` : ju ? `Week ${ju[1]}` : fallback.unit;
  const section: MaterialSection = numbered ? (/tpo/i.test(numbered[1]) ? 'TPO' : 'Test') : fallback.section;
  // 번호는 따로 보이므로 제목 앞에서는 뺀다
  const bare = title.replace(/^\s*(?:(?:week|day|unit|chapter|lesson)[\s_\-]*\d{1,3}|\d{1,2}\s*주차)[\s·:|.\-–—_]*/i, '').trim();

  const range = new RegExp(`${DAY}\\s*[~∼–-]\\s*${DAY}`).exec(head), one = new RegExp(`기출\\s*${DAY}`).exec(head);
  const from = range ? iso(range[1], range[2], range[3]) : one ? iso(one[1], one[2], one[3]) : '';
  return {
    title: bare || title,
    place: hasSkills(section) ? { section, skill: skill ?? fallback.skill, type: type || (skill && skill !== fallback.skill ? '' : fallback.type), unit } : { section, skill: null, type: '', unit },
    from, to: range ? iso(range[4], range[5], range[6]) : '', text: topics.join(' · '),
  };
}

export const isHtmlUrl = (url: string) => /\.html?(\?|#|$)/i.test(url || '');

/** 우리 저장소에 올린 파일인지 (외부 링크와 구분) */
export const isStoredFile = (url: string) => /\/storage\/v1\/object\/public\//.test(url || '');

/** "www.google.com" 처럼 http 가 빠진 링크 보정. 웹 주소가 아니면 열지 않음 */
export function safeHref(url: string): string {
  const u = (url || '').trim();
  if (/^https?:\/\//i.test(u)) return u;
  return /^[a-z][a-z0-9+.\-]*:/i.test(u) ? '#' : `https://${u}`;
}

export const MAX_FILE_MB = 20;

const MIME: Record<string, string> = {
  html: 'text/html', htm: 'text/html', pdf: 'application/pdf', mp3: 'audio/mpeg', m4a: 'audio/mp4',
  png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', zip: 'application/zip',
  docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
};
export const ACCEPT_FILES = Object.keys(MIME).map((e) => `.${e}`).join(',');

export async function uploadMaterialFile(file: File): Promise<string> {
  const ext = (file.name.split('.').pop() || '').toLowerCase();
  if (!MIME[ext]) throw new Error(`올릴 수 없는 형식이에요 (.${ext})`);
  if (file.size > MAX_FILE_MB * 1024 * 1024) throw new Error(`${MAX_FILE_MB}MB보다 큰 파일이에요`);
  const fileData = await new Promise<string>((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(String(r.result));
    r.onerror = () => reject(new Error('파일을 읽지 못했어요'));
    r.readAsDataURL(file);
  });
  const res = await fetch(`${SERVER_BASE_URL}/upload-image`, {
    method: 'POST',
    headers: { ...getServerHeaders(), 'Content-Type': 'application/json' },
    body: JSON.stringify({ fileData, fileName: `material.${ext}`, bucket: 'study-materials', contentType: MIME[ext] }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data.success || !data.imageUrl) throw new Error(data.error || `업로드 실패 (${res.status})`);
  return data.imageUrl as string;
}

export async function fetchFile(url: string): Promise<Blob> {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`파일을 불러오지 못했어요 (${res.status})`);
  return res.blob();
}

/** HTML 글자 읽기 — UTF-8 이 아니면 한글 EUC-KR 로 다시 읽음 */
export async function fetchHtmlText(url: string): Promise<string> {
  const buf = await (await fetchFile(url)).arrayBuffer();
  try { return new TextDecoder('utf-8', { fatal: true }).decode(buf); }
  catch { return new TextDecoder('euc-kr').decode(buf); }
}

/** 내려받을 파일. HTML 자료는 사이트에서 열 때처럼 펜을 줄여서 준다 */
export async function fetchDownload(url: string): Promise<Blob> {
  if (!isHtmlUrl(url)) return fetchFile(url);
  // 맨 앞의 BOM 은 원본이 EUC-KR 로 적혀 있어도 UTF-8 로 읽히게 한다
  return new Blob(['\ufeff', tidyPenBar(await fetchHtmlText(url))], { type: 'text/html' });
}

const storeKey = (id: string) => `amx_material_${id}`;
export const STORAGE_MESSAGE = 'amx-material-storage';

export function saveMaterialState(id: string, state: unknown) {
  try {
    const json = JSON.stringify(state);
    if (json.length < 500_000) localStorage.setItem(storeKey(id), json);
  } catch { /* 저장 공간 부족 — 무시 */ }
}

/** 자료 안에 들어 있는 펜 막대를 사이트의 펜과 같은 크기로 줄이고, 맨 위에 마우스(필기 끄기) 버튼을 넣는다 */
const PEN_STYLE = `<style>
.fab .tab{width:44px;height:44px;gap:0;border-radius:12px;font-size:11px;line-height:1.2}.fab .tab svg{width:18px;height:18px}
.pbar2{right:calc(100% + 8px);gap:1px;padding:3px;border-radius:10px}.pbar2 .pt{width:30px;height:30px;border-radius:7px}.pbar2 .pt svg{width:16px;height:16px}
.psep{margin:2px 3px}.pdot{width:14px;height:14px;box-sizing:border-box}
</style>`;
/**
 * 자료 안의 펜도 사이트와 같은 색 점 커서로 — 펜 막대를 쓰고 캔버스로 돌아올 때마다 고른 색 · 굵기로 다시 만든다.
 * 자료마다 펜 변수(pc · pw · pmode)가 가려져 있기도 해서, 그때는 색은 막대의 색 표시에서, 굵기 · 종류는 누른 버튼에서 읽는다.
 */
const PEN_CURSOR = `<style>#ink[style*="crosshair"],#ink[style*="cell"]{cursor:var(--pen-cursor,crosshair)!important}</style>
<script>(function(){var make=${penCursor.toString()},picked={w:2,m:'pen'};
document.addEventListener('click',function(e){var b=e.target.closest&&e.target.closest('[data-pw],[data-pm]');if(b){if(b.dataset.pw)picked.w=+b.dataset.pw;if(b.dataset.pm)picked.m=b.dataset.pm}},true);
document.addEventListener('pointerover',function(e){var ink=e.target;if(!ink||ink.id!=='ink')return;
var dot=document.getElementById('pdot'),color=dot&&dot.style.background||'#D32F2F',width=picked.w,kind=picked.m;try{color=pc;width=pw;kind=pmode}catch(x){}
if(ink.style.cursor==='cell')kind='eraser';ink.style.setProperty('--pen-cursor',make(kind,color,width))},true)})();</script>`;
const MOUSE_BUTTON = '<button class="pt" type="button" data-tool="none" title="마우스 (필기 끄기)" aria-label="마우스"><svg viewBox="0 0 24 24"><path d="M6 3l13 7.5-6 1.5-2.5 6z"/></svg></button>\n ';
function tidyPenBar(html: string): string {
  if (!html.includes('class="pbar2"')) return html;
  const dotted = html.replace(/<\/head>/i, (m) => PEN_CURSOR + m);
  if (html.includes('data-tool="none"')) return dotted;
  return dotted
    .replace('<button class="pt" type="button" data-tool="draw"', (m) => MOUSE_BUTTON + m)
    .replace('if(tool===t && t!=="eraser")', 'if(tool===t && t!=="eraser" && t!=="none")') // 마우스를 두 번 눌러도 색 창이 뜨지 않게
    .replace(/<\/head>/i, (m) => PEN_STYLE + m);
}

/**
 * HTML 자료는 로그인 정보에 접근하지 못하도록 격리된 창에서 실행한다.
 * 격리된 창에서는 localStorage 가 막히므로, 대신 쓸 저장소를 넣고
 * 내용은 바깥 창이 자료별로 보관한다 (작성한 답이 닫아도 남음).
 * 문서 안 이동 링크(#lesson2)도 그냥 두면 바깥 사이트 주소로 넘어가 빈 화면이 되므로 직접 처리한다.
 */
export function withStorageShim(source: string, id: string): string {
  const html = tidyPenBar(source);
  let saved = '{}';
  try { saved = localStorage.getItem(storeKey(id)) || '{}'; } catch { /* 무시 */ }
  const shim = `<script>(function(){var d=${saved.replace(/</g, '\\u003c')};function mk(d,s){var send=function(){if(s)parent.postMessage({type:'${STORAGE_MESSAGE}',state:d},'*')};return{getItem:function(k){return Object.prototype.hasOwnProperty.call(d,k)?d[k]:null},setItem:function(k,v){d[k]=String(v);send()},removeItem:function(k){delete d[k];send()},clear:function(){for(var k in d)delete d[k];send()},key:function(i){return Object.keys(d)[i]||null},get length(){return Object.keys(d).length}}}
Object.defineProperty(window,'localStorage',{value:mk(d,true)});Object.defineProperty(window,'sessionStorage',{value:mk({},false)});
window.addEventListener('click',function(e){var a=e.target&&e.target.closest&&e.target.closest('a[href^="#"]');if(!a||e.defaultPrevented)return;e.preventDefault();var h=a.getAttribute('href');if(location.hash===h){var t=document.getElementById(decodeURIComponent(h.slice(1)));if(t)t.scrollIntoView()}else location.hash=h});})();</script>`;
  if (/<head[^>]*>/i.test(html)) return html.replace(/<head[^>]*>/i, (m) => m + shim);
  if (/<html[^>]*>/i.test(html)) return html.replace(/<html[^>]*>/i, (m) => m + shim);
  return shim + html;
}
