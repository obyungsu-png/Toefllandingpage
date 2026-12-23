import { lazy as reactLazy, type ComponentType } from 'react';

/**
 * 화면 파일을 필요할 때 받아 오되, 실패하면 스스로 다시 시도한다.
 * - 연결이 끊김: 화면을 새로 열지 않고 기다렸다가, 연결되면 이어서 연다 (풀던 답이 남는다).
 * - 새 버전이 올라와 예전 파일이 사라짐: 다시 시도해도 소용없으므로 페이지를 새로 연다.
 */
const RELOAD_KEY = 'toefl_chunk_reload_at';
const RELOAD_GAP_MS = 60_000;
const NOTICE_ID = 'chunk-retry-notice';
const MAX_REACHABLE_FAILURES = 3;

/** 1분에 한 번만 새로 연다 (새로고침이 끝없이 반복되지 않게). */
export function reloadOnce(): boolean {
  try {
    if (Date.now() - Number(sessionStorage.getItem(RELOAD_KEY) || 0) < RELOAD_GAP_MS) return false;
    sessionStorage.setItem(RELOAD_KEY, String(Date.now()));
  } catch {
    return false;
  }
  window.location.reload();
  return true;
}

const entryName = (text: string) => text.match(/assets\/index-[\w-]+\.js/)?.[0];

async function siteState(): Promise<'offline' | 'same' | 'updated'> {
  const abort = new AbortController();
  const timer = setTimeout(() => abort.abort(), 8000);
  try {
    const res = await fetch('/', { cache: 'no-store', signal: abort.signal });
    if (!res.ok) return 'offline';
    const live = entryName(await res.text());
    const current = [...document.scripts].map(s => entryName(s.src)).find(Boolean);
    return live && current && live !== current ? 'updated' : 'same';
  } catch {
    return 'offline';
  } finally {
    clearTimeout(timer);
  }
}

/** 잠시 쉬되, 인터넷이 다시 연결되면 바로 깨어난다. */
const pause = (ms: number) =>
  new Promise<void>(resolve => {
    const done = () => {
      clearTimeout(timer);
      window.removeEventListener('online', done);
      resolve();
    };
    const timer = setTimeout(done, ms);
    window.addEventListener('online', done);
  });

// 받지 못한 CSS 를 기록해 둔다. (실패한 link 도 .sheet 가 있어서 나중에는 구별할 수 없다)
const failedStyles = new Set<HTMLLinkElement>();
window.addEventListener('error', event => {
  const el = event.target;
  if (el instanceof HTMLLinkElement && el.rel === 'stylesheet' && el.href.includes('/assets/')) failedStyles.add(el);
}, true);

/** Vite 는 한 번 실패한 CSS 를 다시 받지 않는다. 화면이 꾸밈 없이 열리지 않게 직접 다시 받는다. */
async function reloadFailedStyles() {
  await Promise.all([...failedStyles].map(old => new Promise<void>((resolve, reject) => {
    failedStyles.delete(old);
    const link = document.createElement('link');
    link.rel = 'stylesheet';
    link.href = old.href;
    link.onload = () => resolve();
    link.onerror = () => reject(new Error('style failed'));
    old.replaceWith(link);
  })));
}

let waiting = 0;

function showNotice() {
  if (document.getElementById(NOTICE_ID)) return;
  const box = document.createElement('div');
  box.id = NOTICE_ID;
  box.setAttribute('role', 'status');
  box.style.cssText =
    'position:fixed;left:50%;bottom:88px;transform:translateX(-50%);z-index:99999;display:flex;align-items:center;gap:12px;' +
    'width:max-content;max-width:calc(100vw - 32px);padding:12px 16px;border-radius:12px;background:#1f2937;color:#fff;' +
    'font-size:14px;line-height:1.5;box-shadow:0 8px 24px rgba(0,0,0,.25)';
  const text = document.createElement('span');
  text.textContent = '인터넷 연결이 불안정해요. 연결되면 자동으로 열려요.';
  const button = document.createElement('button');
  button.type = 'button';
  button.textContent = '새로고침';
  button.style.cssText =
    'flex-shrink:0;padding:6px 12px;border:0;border-radius:8px;background:#fff;color:#1f2937;font-weight:600;cursor:pointer';
  button.onclick = () => window.location.reload();
  box.append(text, button);
  document.body.appendChild(box);
}

async function retry<T>(load: () => Promise<T>): Promise<T> {
  waiting++;
  let reachableFailures = 0;
  try {
    for (let attempt = 0; ; attempt++) {
      if (attempt > 0) showNotice();
      await pause(Math.min(500 * 2 ** attempt, 5000));
      const state = await siteState();
      if (state === 'offline') continue;
      if (state === 'updated' && reloadOnce()) return await new Promise<T>(() => {});
      try {
        await reloadFailedStyles();
        return await load();
      } catch {
        // 사이트는 열리는데 파일만 계속 실패하면 (실패를 기억하는 브라우저 등) 새로 여는 수밖에 없다
        if (++reachableFailures >= MAX_REACHABLE_FAILURES && reloadOnce()) return await new Promise<T>(() => {});
      }
    }
  } finally {
    if (--waiting === 0) document.getElementById(NOTICE_ID)?.remove();
  }
}

export const loadChunk = <T,>(load: () => Promise<T>): Promise<T> => load().catch(() => retry(load));

/** React.lazy 대신 쓴다. 사용법은 같다. */
export const lazy = <T extends ComponentType<any>>(load: () => Promise<{ default: T }>) =>
  reactLazy(() => loadChunk(load));
