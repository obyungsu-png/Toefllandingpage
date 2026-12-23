#!/usr/bin/env node
/**
 * 복습 화면 해설 메모(review-notes:*) 올리기.
 *
 *   node scripts/upload-review-notes.cjs                    # scripts/review-notes/bank-notes.json 을 올림
 *   node scripts/upload-review-notes.cjs 파일.json --dry     # 올리지 않고 몇 세트가 바뀌는지만 봄
 *
 * 파일 형식: { "review-notes:<세트 id>": { passages: {...}, items: {...} } }
 * 이미 저장된 메모와 합쳐서 저장하므로(새로 쓴 칸만 바뀜) 여러 번 돌려도 안전하다.
 *
 * 저장 권한 (위에서부터 먼저 있는 것을 쓴다. 값은 화면에 찍지 않는다):
 *   1) SUPABASE_SERVICE_ROLE_KEY            — 서비스 키 (예전 service_role 키나 새 sb_secret_ 키)
 *   2) ADMIN_EMAIL + ADMIN_PASSWORD         — 사이트 관리자 계정으로 로그인
 *   3) 없으면 공개 키 (지금은 DB가 로그인하지 않은 저장을 막아 실패한다)
 * 환경 변수나 저장소의 .env.local 에서 읽는다.
 */
const fs = require('fs');
const path = require('path');

const root = path.resolve(__dirname, '..');
const args = process.argv.slice(2);
const dry = args.includes('--dry');
const file = path.resolve(args.find(a => !a.startsWith('--')) || path.join(__dirname, 'review-notes', 'bank-notes.json'));

// .env.local (있으면) — 이미 설정된 환경 변수는 덮지 않는다
try {
  for (const line of fs.readFileSync(path.join(root, '.env.local'), 'utf8').split(/\r?\n/)) {
    const m = /^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/.exec(line);
    if (m && !(m[1] in process.env)) process.env[m[1]] = m[2].replace(/^(['"])(.*)\1$/, '$2');
  }
} catch { /* .env.local 없음 */ }

const info = fs.readFileSync(path.join(root, 'src/utils/supabase/info.tsx'), 'utf8');
const URL_BASE = `https://${info.match(/projectId\s*=\s*"([^"]+)"/)[1]}.supabase.co`;
const ANON = info.match(/publicAnonKey\s*=\s*"([^"]+)"/)[1];
const TABLE = 'kv_store_e46cd33a';

async function credentials() {
  const service = process.env.SUPABASE_SERVICE_ROLE_KEY;
  // 예전 service_role 키(eyJ…)는 두 머리글에, 새 비밀 키(sb_secret_…)는 apikey 에만 넣는다
  if (service) return { how: '서비스 키', headers: service.startsWith('eyJ') ? { apikey: service, Authorization: `Bearer ${service}` } : { apikey: service } };
  const email = process.env.ADMIN_EMAIL, password = process.env.ADMIN_PASSWORD;
  if (email && password) {
    const r = await fetch(`${URL_BASE}/auth/v1/token?grant_type=password`, {
      method: 'POST', headers: { apikey: ANON, 'Content-Type': 'application/json' }, body: JSON.stringify({ email, password }),
    });
    const j = await r.json().catch(() => ({}));
    if (!r.ok || !j.access_token) throw new Error(`관리자 로그인 실패 (${r.status}): ${j.error_description || j.msg || '이메일·비밀번호를 확인하세요'}`);
    return { how: '관리자 로그인', headers: { apikey: ANON, Authorization: `Bearer ${j.access_token}` } };
  }
  return { how: '공개 키', headers: { apikey: ANON, Authorization: `Bearer ${ANON}` } };
}

const merge = (old, add) => {
  const out = { v: 1, updatedAt: new Date().toISOString(), passages: { ...(old?.passages || {}) }, items: { ...(old?.items || {}) } };
  for (const [h, p] of Object.entries(add.passages || {})) out.passages[h] = { ...out.passages[h], ...p };
  for (const [h, it] of Object.entries(add.items || {})) out.items[h] = { ...out.items[h], ...it };
  return out;
};

(async () => {
  const bundle = JSON.parse(fs.readFileSync(file, 'utf8'));
  const keys = Object.keys(bundle).filter(k => k.startsWith('review-notes:'));
  const { how, headers } = await credentials();
  console.log(`${path.relative(root, file)}: ${keys.length}세트 · 저장 권한: ${how}${dry ? ' · 미리 보기(--dry)' : ''}`);

  let ok = 0, stop = '';
  const failed = [];
  const one = async (key) => {
    if (stop) return;
    for (let attempt = 0; attempt < 3; attempt++) {
      try {
        const got = await fetch(`${URL_BASE}/rest/v1/${TABLE}?select=value&key=eq.${encodeURIComponent(key)}`, { headers });
        if (!got.ok) throw new Error(`읽기 ${got.status}`);
        const value = merge((await got.json())[0]?.value, bundle[key]);
        if (dry) { ok++; return; }
        const r = await fetch(`${URL_BASE}/rest/v1/${TABLE}?on_conflict=key`, {
          method: 'POST',
          headers: { ...headers, 'Content-Type': 'application/json', Prefer: 'resolution=merge-duplicates,return=minimal' },
          body: JSON.stringify({ key, value }),
        });
        if (r.ok) { ok++; return; }
        const text = await r.text();
        // 권한 문제는 다시 해도 같으므로 바로 멈춘다
        if (r.status === 401 || r.status === 403) { stop = `저장 권한이 없어요 (${r.status}): ${text.slice(0, 160)}`; return; }
        throw new Error(`저장 ${r.status} ${text.slice(0, 120)}`);
      } catch (e) {
        if (attempt === 2) failed.push(`${key} — ${e.message}`);
        else await new Promise(res => setTimeout(res, 800 * (attempt + 1)));
      }
    }
  };
  for (let i = 0; i < keys.length && !stop; i += 6) await Promise.all(keys.slice(i, i + 6).map(one));

  console.log(`${dry ? '합칠 수 있음' : '저장됨'}: ${ok}세트${failed.length ? ` · 실패 ${failed.length}세트` : ''}`);
  for (const f of failed.slice(0, 10)) console.log('  ' + f);
  if (stop) {
    console.log(stop);
    console.log('→ SUPABASE_SERVICE_ROLE_KEY 를 넣거나, ADMIN_EMAIL · ADMIN_PASSWORD 로 관리자 계정을 알려 주고 다시 실행하세요.');
  }
  process.exit(stop || failed.length ? 1 : 0);
})().catch(e => { console.error(e.message); process.exit(1); });
