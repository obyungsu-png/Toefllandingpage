import { useEffect, useState } from 'react';
import { supabase } from '../../utils/supabase/client';
import { hashOf, noteItemHash, noteSourceOf, type ReviewItem } from './reviewModel';

/**
 * AI가 미리 써 둔 전문해석 · 선택지별 판단 · 문장 구조 · 근거·분석 메모.
 * 시험(tpo:3) · 문제 세트(qbank:...)마다 kv 'review-notes:{scope}' 하나에 담는다.
 * 문제 데이터와 따로 두어 CMS 에서 문제를 고쳐 저장해도 지워지지 않고, 문제가 바뀌면 열쇠가 달라져 저절로 빠진다.
 */
export interface ReviewNotes {
  passages?: Record<string, { translation?: string; outline?: string }>;
  items?: Record<string, { reason?: string; choices?: string; structure?: string; memo?: string; vocab?: string }>;
}

const cache = new Map<string, Promise<ReviewNotes | null>>();
function load(scope: string) {
  if (!cache.has(scope)) cache.set(scope, (async () => {
    try {
      const { data, error } = await supabase.from('kv_store_e46cd33a').select('value').eq('key', `review-notes:${scope}`).maybeSingle();
      if (error) throw error;
      return (data?.value as ReviewNotes) || null;
    } catch { cache.delete(scope); return null; } // 받지 못한 것은 기억하지 않고 다음에 다시 받는다
  })());
  return cache.get(scope)!;
}

/** 받는 중이면 undefined, 없으면 null. 여러 시험에서 모은 문제는 출처를 모두 넘긴다. 열쇠가 문제 내용이라 한데 합쳐도 섞이지 않는다 */
export function useReviewNotes(scopes: string | string[] | null) {
  const scope = Array.isArray(scopes) ? scopes.join('\n') : scopes;
  const [notes, setNotes] = useState<ReviewNotes | null | undefined>(scope ? undefined : null);
  useEffect(() => {
    let live = true;
    setNotes(scope ? undefined : null);
    if (scope) Promise.all(scope.split('\n').map(load)).then(all => {
      if (!live) return;
      const found = all.filter((n): n is ReviewNotes => !!n);
      setNotes(found.length < 2 ? found[0] || null : { passages: Object.assign({}, ...found.map(n => n.passages)), items: Object.assign({}, ...found.map(n => n.items)) });
    });
    return () => { live = false; };
  }, [scope]);
  return notes;
}

/** 등록된 내용이 우선이고, 빈 칸만 미리 써 둔 AI 내용으로 채운다 */
export function applyNotes(it: ReviewItem, notes: ReviewNotes | null | undefined): ReviewItem {
  if (!notes) return it;
  const src = noteSourceOf(it);
  const p = src ? notes.passages?.[hashOf(src)] : undefined;
  const n = notes.items?.[noteItemHash(it)];
  if (!p && !n) return it;
  const q = { ...it.q };
  if (p?.translation && !q.translationNote) { q.translationNote = p.translation; q.aiTranslation = true; }
  if (p?.outline && !q.organization) q.organization = p.outline;
  if (n?.memo && !q.analysisNote) q.analysisNote = n.memo;
  if (n?.choices) q.aiChoices = n.choices;
  if (n?.structure) q.aiStructure = n.structure;
  if (n?.reason) q.aiReason = n.reason;
  if (n?.vocab && !String(q.vocabularyNote || '').trim()) q.vocabularyNote = n.vocab;
  return { ...it, q };
}
