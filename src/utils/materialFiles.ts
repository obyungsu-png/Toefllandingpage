/**
 * materialFiles.ts — 자료방 분류 규칙 + 파일 업로드/HTML 실행 도우미
 * ---------------------------------------------------------------
 * 분류는 study_materials.category 한 칸에 "TPO/Writing/27" 형식으로 저장한다
 * (테이블 변경 없음). 예전 값("reading" 등)은 '기타'로 읽는다.
 */
import { SERVER_BASE_URL, getServerHeaders } from './apiConfig';

export const MATERIAL_SECTIONS = ['TPO', 'Test', 'Training', 'Vocabulary', '기타'] as const;
export const MATERIAL_SKILLS = ['Reading', 'Listening', 'Writing', 'Speaking'] as const;
export type MaterialSection = (typeof MATERIAL_SECTIONS)[number];
export type MaterialSkill = (typeof MATERIAL_SKILLS)[number];

export interface MaterialPlace {
  section: MaterialSection;
  skill: MaterialSkill | null;
  /** 시험 번호(27) 또는 단원 이름(Day 3) */
  unit: string;
}

export const hasSkills = (s: MaterialSection) => s !== 'Vocabulary' && s !== '기타';

export function parsePlace(category: string | null): MaterialPlace {
  const [a = '', b = '', ...rest] = (category || '').split('/').map((x) => x.trim());
  const skillOf = (v: string) => MATERIAL_SKILLS.find((s) => s.toLowerCase() === v.toLowerCase()) ?? null;
  const section = MATERIAL_SECTIONS.find((s) => s.toLowerCase() === a.toLowerCase());
  if (!section) return { section: '기타', skill: skillOf(a), unit: '' };
  return { section, skill: skillOf(b), unit: rest.join('/') };
}

export function formatPlace(p: MaterialPlace): string {
  return `${p.section}/${p.skill ?? ''}/${p.unit.trim()}`.replace(/\/+$/, '');
}

export function unitLabel(p: MaterialPlace): string {
  if (!p.unit) return '공통 자료';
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

/** 파일 이름에서 시험 번호 추측 — "TPO27_writing.html" → 27 */
export function guessUnit(fileName: string): string {
  const m = fileName.match(/(?:tpo|test)[\s_\-]*0*(\d{1,3})/i);
  return m ? m[1] : '';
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

const storeKey = (id: string) => `amx_material_${id}`;
export const STORAGE_MESSAGE = 'amx-material-storage';

export function saveMaterialState(id: string, state: unknown) {
  try {
    const json = JSON.stringify(state);
    if (json.length < 500_000) localStorage.setItem(storeKey(id), json);
  } catch { /* 저장 공간 부족 — 무시 */ }
}

/**
 * HTML 자료는 로그인 정보에 접근하지 못하도록 격리된 창에서 실행한다.
 * 격리된 창에서는 localStorage 가 막히므로, 대신 쓸 저장소를 넣고
 * 내용은 바깥 창이 자료별로 보관한다 (작성한 답이 닫아도 남음).
 */
export function withStorageShim(html: string, id: string): string {
  let saved = '{}';
  try { saved = localStorage.getItem(storeKey(id)) || '{}'; } catch { /* 무시 */ }
  const shim = `<script>(function(){var d=${saved.replace(/</g, '\\u003c')};function mk(d,s){var send=function(){if(s)parent.postMessage({type:'${STORAGE_MESSAGE}',state:d},'*')};return{getItem:function(k){return Object.prototype.hasOwnProperty.call(d,k)?d[k]:null},setItem:function(k,v){d[k]=String(v);send()},removeItem:function(k){delete d[k];send()},clear:function(){for(var k in d)delete d[k];send()},key:function(i){return Object.keys(d)[i]||null},get length(){return Object.keys(d).length}}}
Object.defineProperty(window,'localStorage',{value:mk(d,true)});Object.defineProperty(window,'sessionStorage',{value:mk({},false)});})();</script>`;
  if (/<head[^>]*>/i.test(html)) return html.replace(/<head[^>]*>/i, (m) => m + shim);
  if (/<html[^>]*>/i.test(html)) return html.replace(/<html[^>]*>/i, (m) => m + shim);
  return shim + html;
}
